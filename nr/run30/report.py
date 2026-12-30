"""Read native checkpoints, tracker files, MPI logs and 22-field volume dumps."""
import sys
import json
import re
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent/'run29'))
from guard import inspect, require, sha
from run29.report import records, trackers, read, np, frame


def stopped(folder, cycle):
    rst = sorted((folder/'rst').glob('*.rst'))[-1]
    state = folder/f'rst/gw29-{cycle}-post.state'
    meta = inspect(rst, state)
    require(not meta['pending'] and meta['cycle'] == cycle, 'invalid final pair')
    return rst,state,meta


def regrids(folder):
    log = (folder/'run.log').read_text()
    return [dict(cycle=int(i),blocks=int(n),moved=int(k))
            for i,n,k in re.findall(r'GW30 regrid (\d+) (\d+) (\d+)',log)]


def compare(label, start, cycle, ref, jobs, ranks=4):
    dirs = [ref,jobs[-1]]
    pairs = [stopped(f,cycle) for f in dirs]
    n, side = (pairs[0][2][k] for k in ('blocks','side'))
    require(all(p[2]['blocks']==n and p[2]['side']==side for p in pairs), 'mesh mismatch')
    def region(coarse):
        b = (side//2 if coarse else side)+8
        fields, sums = [], []
        for rst,state,meta in pairs:
            offset = 48+4*n if coarse else meta['fieldOffset']
            path = state if coarse else rst
            fields.append(np.memmap(path,'<f8',mode='r',offset=offset,shape=(n,22,b,b,b)))
            sums.append(sha(path,offset))
        a,c = fields
        require(np.isfinite(a).all() and np.isfinite(c).all(), 'nonfinite fields')
        bits = a.view('<u8') != c.view('<u8')
        active = np.s_[:,:,4:-4,4:-4,4:-4]
        internal = int(np.count_nonzero(bits[active]))
        return dict(interiorChanged=internal, ghostChanged=int(np.count_nonzero(bits))-internal,
                    interior=a[active].size, ghost=a.size-a[active].size,
                    maxInterior=float(np.abs(a[active]-c[active]).max()), sha256=sums)
    fine,coarse = region(False),region(True)
    age = [sha(s) for r,s,m in pairs]
    a,b = [read(dict(records(f))[cycle])[0] for f in dirs]
    require(all(np.array_equal(a[k],b[k]) for k in ('logical','bounds','ijk')), 'layout mismatch')
    values = a['v']
    changed = int(np.count_nonzero(values.view('<u4') != b['v'].view('<u4')))
    delta = values.astype('f8')-b['v']
    def track(folders):
        raw = np.concatenate([np.asarray(trackers(f)) for f in folders], axis=1)
        out = raw[:,(raw[0,:,0]>=start)&(raw[0,:,0]<cycle)]
        require(np.isfinite(out).all() and np.all(out[:,:,0]==np.arange(start,cycle)) and
                out.shape==(2,cycle-start,8), 'tracker gap')
        return out
    x,y = track([ref]),track(jobs)
    worst = float(np.linalg.norm(x[:,:,2:5]-y[:,:,2:5],axis=2).max())
    for f in jobs:
        require(f'Number of parallel ranks = {ranks}\n' in (f/'run.log').read_text(), 'rank mismatch')
    exact = all(z[0]==z[1] for z in (fine['sha256'],coarse['sha256'],age))
    return dict(id=label,start=start,cycle=cycle,side=side,blocks=n,fromRanks=2,ranks=ranks,
                fine=fine,coarse=coarse,stateSHA256=age,fp32Changed=changed,values=values.size,
                maxAbs=float(np.abs(delta).max()),trackerMax=worst,trackerSteps=cycle-start,
                regrids=[r for f in jobs for r in regrids(f)],tcp=label=='trace',
                exact=bool(exact and not changed and np.array_equal(x,y)))


def generate(v,prev):
    old = json.loads((here.parent/'run29/results.json').read_text())
    tests = [compare(label,188,c,v/(label+'2'),[v/(label+'4')]) for label,c in [('probe',189),('trace',190)]]
    tests += [compare('replay',188,209,v/'fixed2',[v/'fixed4']),
              compare('restart',190,209,v/'fixed2',[v/'restart/cycle-200',v/'restart/cycle-209']),
              compare('wide',5,8,v/'wide2',[v/'wide4']),
              compare('stress',5,9,v/'stress2',[v/'stress4'])]
    tests[-1]['co0RefinementRadius']=2.1
    baseline = compare('methodChange',188,209,prev/'same',[v/'fixed2'],2)
    tcp = json.loads((v/'transport.json').read_text())
    tcp['normal'] = json.loads((v/'normal.json').read_text())
    tcp['connections'] = (v/'trace4/run.log').read_text().count('event FI_CONNECTED')
    history = json.loads((v/'restart/verified.json').read_text())
    for row in history:
        require(sha(v/'restart'/row['output'])==row['sealSHA256'], 'seal mismatch')
    pilot = v/'pilot'
    log = (pilot/'run.log').read_text()
    rst,state,meta = stopped(pilot,1042)
    require('GW29 restore 876 904 0 6 ' in log and 'GW29 save 1042 ' in log,'pilot mismatch')
    # An output cadence crossing and the final stop can emit the same cycle.
    unique = {}
    for i,f in records(pilot):
        if i in unique:
            require(np.array_equal(read(f)[0],read(unique[i])[0]), 'conflicting repeated cycle')
        unique[i] = f
    frames = [old['frames'][-1]]+[frame(pilot,i,f) for i,f in unique.items()]
    return dict(schema='gwlab-nr30/1',preview=False,ranks=6,dx=old['dx'],tEnd=frames[-1]['t'],
                frames=frames,tests=tests,methodChange=baseline,transport=tcp,segments=history,
                engineSHA256=sha(v/'athena'),patchSHA256=sha(here/'patch.py'),oldSHA256=sha(here.parent/'run29/results.json'),
                completion=dict(start=876,cycle=1042,t=meta['t'],blocks=meta['blocks'],
                                regrids=regrids(pilot),wallSec=float(re.search(r'([.\d]+) real\s+',log)[1]),
                                stateSHA256=sha(state),rstSHA256=sha(rst)),
                resources=[dict(n=r['n'],ranks=r['ranks'],blocks=r['blocks'],dx=r['dx'],
                                checkpointGB=r['checkpointGB']) for r in old['capacity']])


if __name__=='__main__':
    print(json.dumps(generate(*map(Path,sys.argv[1:])),indent=2,allow_nan=False))
