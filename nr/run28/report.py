"""Build the compact audit from local AthenaK outputs. Run without python -O."""
import json, re, sys
from pathlib import Path
from capacity import budget
from checkpoint import native, sha, seal
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base.parent/'amr27'))
from inspect_grid import read, trackers, info, points, np, _NAMES

def file_at(folder,cycle):
    for f in sorted((folder/'bin').glob('binary.z4c.*.bin')):
        with f.open('rb') as fp:
            if int(re.search(rb'  cycle=(\d+)',fp.read(160))[1])==cycle:return f
    raise ValueError(f'{folder} missing dump at {cycle}')

def state(folder,cycle):
    for f in sorted((folder/'rst').glob('*.rst'),reverse=True):
        if native(f)['cycle']==cycle:return sha(f,native(f)['fieldOffset'])
    raise ValueError(f'{folder} missing final cycle')

def compare(ref,job,start,cycle,label,threads,compare_native=False):
    left,right=[file_at(folder,cycle) for folder in (ref,job)]
    a,t,n=read(left)
    b,u,m=read(right)
    assert (t,n)==(u,m)==(t,cycle) and len(a)==len(b)
    for k in ['logical','bounds','ijk']:assert np.array_equal(a[k],b[k])
    def positions(folder):
        out=[]
        for rows in trackers(folder):
            x=rows[(rows[:,0]>=start)&(rows[:,0]<cycle)]
            assert np.array_equal(x[:,0],np.arange(start,cycle))
            out.append(x)
        return np.array(out)
    pa,pb=positions(ref),positions(job)
    assert np.array_equal(pa[:,:,:2],pb[:,:,:2])
    dpos=np.linalg.norm(pa[:,:,2:5]-pb[:,:,2:5],axis=2)
    diff=abs(a['v'].astype('f8')-b['v'])
    row=dict(label=label,threads=threads,tStart=round(float(pa[0,0,1]),9),tEnd=round(t,9),
             startCycle=start,cycle=cycle,blocks=len(a),values=diff.size,
             changed=int(np.count_nonzero(diff)),maxAbs=float(diff.max()),
             trackerDeltaM=float(dpos[:,-1].max()),trackerWorstM=float(dpos.max()),
             exact=bool(a['v'].tobytes()==b['v'].tobytes() and not dpos.any()),
             refSHA256=sha(left),sha256=sha(right))
    if compare_native:
        row['fineSHA256']=[state(folder,cycle) for folder in (ref,job)]
        row['exact'] &= len(set(row['fineSHA256']))==1
    return row

def companion(ref,job,trial):
    # Compare the 960 blocks present in the native RST independently of
    # previously-used slots in the max_nmb_per_rank allocation.
    n=trial['blocks']
    def load(folder):
        p=folder/'rst'/f"gw28-{trial['cycle']}-post.state"
        age=np.fromfile(p,'<i4',offset=48,count=n)
        coarse=np.memmap(p,'<u8',mode='r',offset=48+4*n)
        return age,coarse.reshape(-1,22*11**3)
    age,a=load(ref)
    restored,b=load(job)
    trial['ageChanged']=int(np.count_nonzero(age!=restored))
    trial['activeCoarseChanged']=int(np.count_nonzero(a[:n]!=b[:n]))
    trial['inactiveSlotsDifferent']=int(np.count_nonzero(np.any(a[n:]!=b[n:],axis=1)))
    trial['exact'] &= not (trial['ageChanged'] or trial['activeCoarseChanged'])

def ablation(root):
    return [compare(d/'short',d/'cont',336,338,k,4,True)
            for d,k in [(root/'v1','ghost'),(root/'v2','coarse')]]

def old():
    doc=json.loads((base.parent/'amr27/restart.json').read_bytes())
    a=doc['replays'][0]
    return dict(label='nr27',threads=a['threads'],tStart=16.032,tEnd=doc['timeM'],startCycle=334,
                cycle=doc['cycle'],blocks=doc['blocks'],values=a['values'],changed=a['changed'],
                maxAbs=max(a['componentMaxAbs'].values()),trackerDeltaM=max(a['trackerDeltaM']),
                exact=False,refSHA256=doc['uninterruptedSHA256'],sha256=a['sha256'])

def pilot(folder,archive=None):
    track=trackers(folder)
    nrows=len(track[0])
    for a in track:
        assert np.array_equal(a[:,0],np.arange(nrows)) and np.isfinite(a).all()
    files=sorted((folder/'bin').glob('binary.z4c.*.bin'))
    frames=[]
    sparse=[]
    total=0
    for i,f in enumerate(files):
        b,t,n=read(f)
        xyz=points(track,0.) if n==0 else np.array([a[n-1,2:5] for a in track])
        row=info(b,t,n,xyz)
        for key in ['H90','M90','mots']:del row[key]
        row.update(sha256=sha(f),file=f.name,minAlpha=float(b['v'][:,_NAMES.index('alpha')].min()),
                   maxAbsTheta=float(abs(b['v'][:,_NAMES.index('Theta')]).max()),
                   separation=float(np.linalg.norm(xyz[0]-xyz[1])),bytes=f.stat().st_size)
        total+=row['bytes']
        if i==len(files)-1 or i%8==0:
            sparse.append(row)
            if archive:
                import shutil
                archive.mkdir(parents=True,exist_ok=True)
                dest=archive/f.name
                if not dest.exists():shutil.copy2(f,dest)
                if sha(dest)!=row['sha256']:raise ValueError('archive readback mismatch')
        frames.append(row)
    if len(frames)>1 and frames[-1]['t']==frames[-2]['t']:
        frames.pop(-2) # sub-roundoff remainder in last capped time step
    assert all(a['t']<b['t'] for a,b in zip(frames,frames[1:]))
    dx=float(np.min(b['bounds'][:,1]-b['bounds'][:,0]))/b['v'].shape[-1]
    return dict(frames=frames,tEnd=frames[-1]['t'],cycles=n,dx=round(dx,10),
                inputSHA256=sha(folder/'input'),threads=8,denseBytes=total,
                sparseBytes=sum(x['bytes'] for x in sparse),sparse=[x['file'] for x in sparse])

def resources(folder):
    log=(folder/'run.log').read_text()
    assert 'Terminating on time limit' in log
    return dict(wallSec=float(re.search(r'([.\d]+) real\s+',log)[1]),
                rssGB=int(re.search(r'(\d+)\s+maximum resident set size',log)[1])*(1024 if 'size KiB' in log else 1)/1e9,
                blockCycles=int(re.search(r'MeshBlock-cycles = (\d+)',log)[1]),
                logSHA256=sha(folder/'run.log'))

def generate(root,archive=None):
    d=root/'v3'
    ref=d/'ref'
    exe=d/'athena-tp'
    records=[]
    for folder,n,phase,seq in [('ref',167,'pre',1),('across',188,'post',2),('next',209,'post',3),
                               ('ref',334,'pre',2),('ref',355,'post',3),
                               ('end6',355,'post',3),('end8',355,'post',3)]:
        path=d/folder/'rst'
        record=seal(path/f'binary.{seq:05d}.rst',path/f'gw28-{n}-{phase}.state',exe)
        records.append(dict(run=folder,manifest=sha(record),**json.loads(record.read_bytes())))
    trials=[old(),compare(ref,d/'across',167,188,'remesh',6),compare(ref,d/'next',188,209,'chain',6)]
    trials.extend(compare(ref,d/f'end{thr}',334,355,f'cpu{thr}',thr,True) for thr in [6,8])
    for trial in trials[-2:]:companion(ref,d/("end"+str(trial["threads"])),trial)
    control=compare(ref,root/'primary',0,355,'continuous',8)
    run=pilot(root/'primary',archive)
    assert run['tEnd']==30 and len(run['frames'])==31
    mesh=json.loads((root/'long-mesh.json').read_bytes())
    return dict(schema='gwlab-nr28/1',run=run,capacity=budget(mesh),resources=resources(root/'primary'),
                replays=trials,ablation=ablation(root),control=control,checkpoints=records,
                fields=_NAMES,patchSHA256=sha(base/'patch.py'),executableSHA256=sha(exe))

if __name__=='__main__':
    if not __debug__:raise RuntimeError('validation requires assertions')
    result=generate(Path(sys.argv[1]),Path(sys.argv[2]) if len(sys.argv)>2 else None)
    print(json.dumps(result,allow_nan=False,separators=(',',':')))
