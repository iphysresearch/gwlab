"""Run checkpointed MPI segments and publish only verified restart points."""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'run29'))
from guard import preflight, require, sha, inspect, seal, verify


def budget(meta, ranks, cap, gb, free, experiment):
    base = preflight(meta, ranks, cap, gb, free, experiment)
    temporary = 2 * base['pairBytes'] // ranks
    minimum = 1.5 * (base['rankArrayBytes'] + temporary)
    require(gb*1e9 >= minimum, 'insufficient rank budget including migration buffers')
    return dict(rankArrayBytes=base['rankArrayBytes'], migrationBytes=temporary,
                rankMinimumGB=minimum / 1e9, pairBytes=base['pairBytes'])


def checkpoint(path, data):
    tmp = path.with_suffix('.tmp')
    with tmp.open('x') as f:
        json.dump(data, f, indent=2, allow_nan=False)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def run(a):
    exe, probe, manifest, output = map(Path.resolve, (a.exe, a.probe, a.manifest, a.output))
    require(0 < a.nodes <= a.ranks and a.chunk > 0, 'invalid nodes, ranks or chunk')
    require(a.slurm or a.nodes == 1, 'use Slurm for multi-node runs')
    require(not output.exists() and output.parent.is_dir(), 'need fresh output under a shared parent')
    launcher = ['mpiexec', '-n', str(a.ranks)]
    if a.slurm:
        launcher = ['srun', '--kill-on-bad-exit=1', '-N', str(a.nodes), '-n', str(a.ranks)]
        if not a.dry_run:
            require(int(os.environ['SLURM_JOB_NUM_NODES']) == a.nodes and
                    int(os.environ['SLURM_NTASKS']) == a.ranks, 'allocation mismatch')
    probe_hash = sha(probe)
    history = []
    while True:
        meta, (rst,state) = verify(exe, manifest)
        start = meta['cycle']
        require(start < a.until and meta['t'] < a.tlim < math.inf, 'invalid stop')
        require(not meta['pending'], 'use a post-AMR seal')
        resources = budget(meta, a.ranks, a.cap, a.gb, shutil.disk_usage(output.parent).free, a.experiment)
        end = min(start + a.chunk, a.until)
        segment = output / f'cycle-{end}'
        command = launcher + [str(exe), '-r', str(rst), f'time/tlim={a.tlim}',
                              f'time/nlim={end}', f'mesh_refinement/max_nmb_per_rank={a.cap}']
        if a.dry_run:
            return dict(firstCommand=command, resources=resources, plannedSegments=math.ceil((a.until-start)/a.chunk))
        if not history:
            output.mkdir()
        segment.mkdir()
        env = dict(os.environ, OMP_NUM_THREADS='1', GWLAB_AMR_STATE=str(state))
        require(sha(probe) == probe_hash, 'transport probe changed')
        topology = json.loads(subprocess.check_output(launcher+[str(probe)], cwd=segment, env=env))
        require(topology['hosts'] == a.nodes and topology['ranks'] == a.ranks and
                topology['correct'], 'MPI host count or transport mismatch')
        if a.slurm:
            # Verify access and content on every allocated host, including the output directory.
            check = [sys.executable, '-B', str(Path(__file__).resolve()), '--check-shared',
                     str(exe), str(manifest), sha(manifest)]
            subprocess.run(['srun', '--kill-on-bad-exit=1', '-N', str(a.nodes),
                            '-n', str(a.nodes), '--ntasks-per-node=1', *check],
                           cwd=segment, env=env, check=True)
        with (segment/'run.log').open('xb') as log:
            subprocess.run(command, cwd=segment, env=env, stdout=log, stderr=subprocess.STDOUT, check=True)
        log = (segment/'run.log').read_text()
        require(f'Number of parallel ranks = {a.ranks}\n' in log and f'GW29 save {end} ' in log,
                'rank or cycle mismatch')
        new_rst = sorted((segment/'rst').glob('*.rst'))[-1]
        new_state = segment/f'rst/gw29-{end}-post.state'
        require(not inspect(new_rst,new_state)['pending'], 'unexpected pre-AMR output')
        updated = seal(exe,new_rst,new_state,a.ranks)
        new, _ = verify(exe, updated)
        require(new['engine']==meta['engine'] and new['t']>meta['t'] and new['cycle']==end,
                'failed segment validation')
        history.append(dict(start=start, end=end, topology=topology, resources=resources,
                            inputSHA256=sha(manifest), sealSHA256=sha(updated),
                            output=str(updated.relative_to(output)), t=new['t']))
        checkpoint(output/'verified.json', history)
        if end == a.until:
            return history
        manifest = updated


if __name__ == '__main__':
    if sys.argv[1:2] == ['--check-shared']:
        path = Path(sys.argv[3])
        require(sha(path) == sys.argv[4], 'inconsistent shared seal')
        verify(Path(sys.argv[2]), path)
        sys.exit(0)
    p = argparse.ArgumentParser(description=__doc__)
    for arg in ('exe','probe','manifest','output'):
        p.add_argument(arg,type=Path)
    for arg in ('until','ranks','nodes','chunk','cap','gb','tlim'):
        p.add_argument('--'+arg,type=float if arg in ('gb','tlim') else int, required=True)
    for arg in ('experiment','dry-run','slurm'):
        p.add_argument('--'+arg,action='store_true')
    print(json.dumps(run(p.parse_args()), indent=2))
