"""Check, convert and seal CPU Z4c / MPI-IO checkpoint pairs, then resume in a new directory."""
import argparse, json, math, os, re, shutil, struct, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from run28.checkpoint import require, sha, pair as old_pair


def inspect(rst, state):
    """Only the pinned two-object vacuum configuration on little-endian CPUs."""
    with rst.open('rb') as f:
        data = f.read(65536)
        head = data.index(b'<par_end>\n') + 10
        params = data[:head].decode()

        def value(group, key):
            part = params.split('<' + group + '>', 1)[1].split('<', 1)[0]
            return int(re.search(r'^' + key + r'\s*=\s*(\d+)', part, re.M)[1])

        side = value('meshblock', 'nx1')
        require(value('mesh', 'nghost') == 4 and side >= 6 and side % 2 == 0 and
                all(value('meshblock', k) == side for k in ('nx2','nx3')), 'incompatible mesh')
        n, = struct.unpack_from('<i', data, head)
        t, dt, cycle = struct.unpack_from('<ddi', data, head+232)
        require(n > 0 and cycle > 0 and 0 < t < math.inf and 0 < dt < math.inf, 'bad header')
        start = head + 316 + 20*n
        f.seek(start-8)
        stride = 8*22*(side+8)**3
        require(f.read(8) == struct.pack('<Q', stride) and rst.stat().st_size == start + n*stride,
                'unsupported or truncated RST')
    with state.open('rb') as f:
        magic, step, count, values, phase, time = struct.unpack('<5qd', f.read(48))
        require((magic, step, count, time) == (290001, cycle, n, t), 'checkpoint mismatch')
        require(phase in (0,1) and values == n*22*(side//2+8)**3, 'invalid coarse header')
        require(state.stat().st_size == 48 + 4*n + 8*values, 'invalid coarse size')
        age = struct.unpack(f'<{n}i', f.read(4*n))
        require(0 <= min(age) <= max(age) <= cycle, 'invalid ages')
    return dict(blocks=n, t=t, cycle=cycle, side=side, pending=bool(phase),
                fieldOffset=start, maxBlocks=value('mesh_refinement', 'max_nmb_per_rank'))


def record(exe, rst, state, ranks):
    require(rst.parent == state.parent and not any(f.is_symlink() for f in (rst,state)),
            'need two local files')
    info = inspect(rst,state)
    require(0 < ranks <= info['blocks'] <= ranks*info['maxBlocks'], 'incompatible ranks')
    components = [dict(name=f.name, bytes=f.stat().st_size, sha256=sha(f)) for f in (rst,state)]
    return dict(schema='gwlab.checkpoint/2', **info, components=components, ranks=ranks, engine=sha(exe))


def seal(exe, rst, state, ranks):
    data = record(exe, rst, state, ranks)
    out = state.with_suffix('.json')
    if out.exists():
        require(json.loads(out.read_bytes()) == data, 'sealed pair changed')
        return out
    with tempfile.NamedTemporaryFile(mode='w', dir=out.parent, delete=False) as f:
        json.dump(data, f, indent=2, allow_nan=False)
        f.flush()
        os.fsync(f.fileno())
    try:
        os.link(f.name, out)  # Never overwrite an existing seal.
    finally:
        os.unlink(f.name)
    return out


def verify(exe, manifest):
    data = json.loads(manifest.read_bytes())
    files = [manifest.parent / x['name'] for x in data['components']]
    require(len(files)==2 and all(f.parent == manifest.parent for f in files), 'bad paths')
    require(record(exe, *files, data['ranks']) == data, 'engine or checkpoint changed')
    return data, files


def convert(exe, rst, state, dest):
    """Use the NR28 reader, discarding inactive preallocated slots."""
    info = old_pair(rst,state)
    dest.mkdir(exist_ok=False)
    target, companion = dest/'input.rst', dest/'input.state'
    shutil.copyfile(rst,target)
    with state.open('rb') as a, companion.open('xb') as b:
        _, cycle, n, size, phase, t = struct.unpack('<5qd',a.read(48))
        count = size*n//info['maxBlocks']
        b.write(struct.pack('<5qd',290001,cycle,n,count,phase,t))
        todo = 4*n+8*count
        while todo:
            chunk = a.read(min(1<<20,todo))
            require(chunk,'short read')
            b.write(chunk)
            todo -= len(chunk)
    require(sha(target) == info['components'][0]['sha256'], 'copy mismatch')
    return seal(exe,target,companion,1)


def preflight(meta,ranks,cap,per_rank_gb,free,allow_change):
    n, b = meta['blocks'], meta['side']
    require(0 < ranks <= n <= ranks*cap, 'invalid block or rank capacity')
    require(ranks == meta['ranks'] or allow_change, 'changed decomposition requires --experiment')
    fine, coarse = (b+8)**3, (b//2+8)**3
    floor = cap*8*(88*fine+24*coarse)
    pair_size = ranks*cap*8*22*(fine+coarse)
    require(0 < per_rank_gb < math.inf and per_rank_gb*1e9 >= 1.5*floor,
            'allow at least 1.5 times the array floor per rank')
    require(free >= 3*pair_size+8e9, 'below reserve for three checkpoint payloads + 8 GB')
    return dict(rankArrayBytes=floor, pairBytes=pair_size, availableBytes=free)


def resume(args):
    exe = args.exe.resolve()
    meta, (rst,state) = verify(exe, args.manifest.resolve())
    ranks, dest = args.ranks, args.output.resolve()
    cap = args.cap or meta['maxBlocks']
    budget = preflight(meta,ranks,cap,args.gb,shutil.disk_usage(dest.parent).free,args.experiment)
    require(meta['cycle'] < args.until and meta['t'] < args.tlim < math.inf, 'invalid stop')
    if args.slurm:
        require(int(os.environ['SLURM_NTASKS']) == ranks, 'rank allocation mismatch')
    cmd = ['srun' if args.slurm else 'mpiexec','-n',str(ranks),str(exe),'-r',str(rst),
           f'time/tlim={args.tlim}', f'time/nlim={args.until}', f'mesh_refinement/max_nmb_per_rank={cap}']
    if args.dry_run:
        return dict(command=cmd,**budget)
    dest.mkdir(exist_ok=False)
    env = dict(os.environ, OMP_NUM_THREADS='1', GWLAB_AMR_STATE=str(state))
    with (dest/'run.log').open('wb') as f:
        subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT,check=True,env=env,cwd=dest)
    log = (dest/'run.log').read_text()
    require(f'Number of parallel ranks = {ranks}\n' in log and
            f'GW29 save {args.until} ' in log, 'process count or cycle mismatch')
    rst = sorted((dest/'rst').glob('*.rst'))[-1]
    state = dest/f'rst/gw29-{args.until}-post.state'
    require(not inspect(rst,state)['pending'], 'unexpected pre-AMR stop')
    return seal(exe,rst,state,ranks)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest='mode', required=True)
    for mode in ('seal','convert','verify','resume'):
        p = modes.add_parser(mode)
        p.add_argument('exe', type=Path)
        for key in (('rst','state') if mode in ('convert','seal') else ('manifest',)):
            p.add_argument(key,type=Path)
        if mode in ('convert','resume'):
            p.add_argument('output', type=Path)
        if mode in ('seal','resume'):
            p.add_argument('--ranks',type=int,required=True)
        if mode=='resume':
            p.add_argument('--until',type=int,required=True)
            p.add_argument('--tlim',type=float,required=True)
            p.add_argument('--gb',type=float,required=True,help='allocated GB per rank')
            p.add_argument('--cap',type=int)
            for flag in ('experiment','slurm','dry-run'):
                p.add_argument('--'+flag,action='store_true')
    a = parser.parse_args()
    if a.mode=='seal': print(seal(a.exe,a.rst,a.state,a.ranks))
    if a.mode=='convert': print(convert(a.exe,a.rst,a.state,a.output))
    if a.mode=='verify': print(json.dumps(verify(a.exe,a.manifest)[0],indent=2))
    if a.mode=='resume': print(resume(a))
