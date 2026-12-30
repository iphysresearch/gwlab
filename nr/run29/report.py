"""Regenerate numerical evidence from native CPU Z4c files, never from sampled curves."""
from pathlib import Path
import json,re,sys,struct
from guard import inspect, record
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'run28'))
from capacity import budget
from checkpoint import sha
sys.path.insert(0,str(root/'amr27'))
from inspect_grid import read,trackers,np,info

def records(folder):
    for f in sorted((folder/'bin').glob('*.bin')):
        with f.open('rb') as fp:
            yield int(re.search(rb'  cycle=(\d+)',fp.read(160))[1]),f

def frame(folder,cycle,f):
    a,t,n=read(f)
    assert n==cycle
    xy=np.array([x[x[:,0]==cycle-1,2:5][0] for x in trackers(folder)])
    metrics=info(a,t,cycle,xy)
    return dict(cycle=cycle,t=round(t,8),blocks=len(a),fineBlocks=metrics['fineBlocks'],
                minBuffer=metrics['minBuffer'],separation=float(np.linalg.norm(xy[0]-xy[1])),
                points=xy.tolist(),sha256=sha(f),bytes=f.stat().st_size)

def native(folder,cycle):
    for f in (folder/'rst').glob('*.rst'):
        with f.open('rb') as fp:buf=fp.read(65536)
        p=buf.index(b'<par_end>\n')+10
        blocks,=struct.unpack_from('<i',buf,p)
        if struct.unpack_from('<i',buf,p+248)[0]!=cycle:continue
        start=p+316+20*blocks
        assert f.stat().st_size==start+22*8*14**3*blocks
        return sha(f,start)

def stopped(folder,cycle):
    state=folder/f'rst/gw29-{cycle}-post.state'
    rst=sorted((folder/'rst').glob('*.rst'))[-1]
    meta=inspect(rst,state)
    assert not meta['pending'] and meta['cycle']==cycle and meta['side']==6
    return rst,state,meta

def diagnostics(v,case,end):
    test=compare(v/(case+'2'),v/(case+'4'),188,end,case,4,2,'MPI-2')
    n=test['blocks']
    pairs=[stopped(v/(case+str(r)),end) for r in (2,4)]
    def region(coarse):
        b=11 if coarse else 14
        fields=[]
        checksums=[]
        for rst,state,meta in pairs:
            assert meta['blocks']==n
            offset=48+4*n if coarse else meta['fieldOffset']
            f=state if coarse else rst
            fields.append(np.memmap(f,'<f8',mode='r',offset=offset,shape=(n,22,b,b,b)))
            checksums.append(sha(f,offset))
        a,c=fields
        assert np.isfinite(a).all() and np.isfinite(c).all()
        changed=int(np.count_nonzero(a!=c))
        active=np.s_[:,:,4:-4,4:-4,4:-4]
        internal=int(np.count_nonzero(a[active]!=c[active]))
        return dict(interiorChanged=internal,ghostChanged=changed-internal,
                    interior=a[active].size,ghost=a.size-a[active].size,
                    maxInterior=float(np.max(np.abs(a[active]-c[active]))),sha256=checksums)
    return dict(cycle=end,blocks=n,fine=region(False),coarse=region(True),fp32=test)

def compare(ref,job,start,end,label,ranks,fromRanks,baseline):
    f=dict(records(ref))[end];g=dict(records(job))[end]
    a,t,n=read(f);b,u,k=read(g)
    assert n==k==end and t==u
    for key in ['ijk','logical','bounds']:assert np.array_equal(a[key],b[key])
    def track(folder):
        pair=[]
        for x in trackers(folder):
            y=x[(x[:,0]>=start)&(x[:,0]<end)]
            assert np.array_equal(y[:,0],np.arange(start,end))
            pair.append(y)
        return np.array(pair)
    x,y=track(ref),track(job)
    assert np.array_equal(x[:,:,:2],y[:,:,:2])
    delta=np.linalg.norm(x[:,:,2:5]-y[:,:,2:5],axis=2)
    a=a['v'];b=b['v']
    bits=(a.view('<u4')!=b.view('<u4'))
    diff=np.abs(a.astype('f8')-b.astype('f8'))
    changed=int(np.count_nonzero(bits))
    fine=[native(folder,end) for folder in (ref,job)]
    fineExact=None if None in fine else fine[0]==fine[1]
    if label in ('same','change'):
        assert native(ref,end) and native(job,end)
        coarse=[sha(stopped(folder,end)[1]) for folder in (ref,job)]
    else:
        coarse=[None,None]
    log=(job/'run.log').read_text()
    wall=re.search(r'([.\d]+) real\s+',log)
    clocks=re.findall(r'elapsed=([0-9.e+\-]+) cycle=(\d+)',log)
    done=bool(wall)
    wallSec=float(wall[1]) if done else float(next(s for s,c in clocks if int(c)>=end))
    assert f'Number of parallel ranks = {ranks}\n' in log
    return dict(coarse=coarse,coarseExact=None if not coarse[0] else coarse[0]==coarse[1],label=label,ranks=ranks,fromRanks=fromRanks,start=start,end=end,tStart=round(float(x[0,0,1]),9),
           tEnd=round(t,9),blocks=len(a),wallSec=wallSec,wholeJob=done,values=bits.size,changed=changed,
           maxAbs=float(diff.max()),rms=float(np.sqrt(np.mean(diff**2))),trackerWorstM=float(delta.max()),
           exact=not changed and np.array_equal(x,y) and fineExact!=False and coarse[0]==coarse[1],fineExact=fineExact,
           reference=baseline,sha256=sha(g),referenceSHA256=sha(f),fine=fine)

def capacities(v,prev,ranks=(16,32)):
    rows=[]
    for item,npes in zip(budget(json.loads((root/'amr27/long-mesh.json').read_text())),ranks):
        k=item['blocks'];lo=(k+npes-1)//npes
        f=v/f"mesh{item['n']}"/'partition.log'
        assert sha(prev/'long'/f"N{item['n']}"/'input')==item['inputSHA256']
        parts=re.findall(r' Rank = (\d+): (\d+) MeshBlocks',f.read_text())
        assert [int(x) for x,_ in parts]==list(range(npes))
        loads=[int(x) for _,x in parts]
        assert sum(loads)==k and max(loads)==lo
        rows.append(dict(loads=loads,meshSHA256=sha(f),inputSHA256=item['inputSHA256'],n=item['n'],ranks=npes,blocks=k,maxBlocks=lo,workingGB=item['workingGB'],
                 balancedGB=lo*item['workingGB']/k,checkpointGB=item['checkpointGB'],
                 archiveGB=item['archiveGB'],dx=item['dx']))
    return rows

def generate(v,prev,preview):
    def done(k):
        p=v/k/'run.log'
        return p.exists() and ' real ' in p.read_text()
    runs=[]
    tests=[('split',prev/'v3/ref','split',167,188,2,1,'NR28-OMP'),
           ('serial',prev/'v3/ref','serial',167,188,1,1,'NR28-OMP'),
           ('same',v/'ref','same',188,209,2,2,'MPI-2'),
           ('change',v/'ref','change',188,209,4,2,'MPI-2'),
           ('long',prev/'primary','long',542,605,6,1,'NR28-OMP')]
    for name,ref,job,st,en,npes,orig,base in tests:
        if preview and ((name in ('same','change') and not done('ref')) or
                        (name!='long' and not done(job)) or
                        (name=='long' and 'cycle=610' not in (v/job/'run.log').read_text())):continue
        runs.append(compare(ref,v/job,st,en,name,npes,orig,base))
    frames=[frame(prev/'extension/replay',542,dict(records(prev/'extension/replay'))[542])]
    for cycle,f in records(v/'long'):
        frames.append(frame(v/'long',cycle,f))
    handoff={}
    for name in ('split','handoff'):
        folder=v/name
        handoff[name]=dict(fine=native(folder,188),coarse=sha(folder/'rst/gw29-188-post.state'))
    handoff.update(cycle=188,fromRanks=2,ranks=4,
                   fineExact=handoff['split']['fine']==handoff['handoff']['fine'],
                   coarseExact=handoff['split']['coarse']==handoff['handoff']['coarse'])
    evidence=[diagnostics(v,job,step) for job,step in [('probe',189),('trace',190)]]
    log=(v/'long'/'run.log').read_text()
    completion=None
    if not preview:
        assert done('long') and frames[-1]['cycle']==876
        rst,state,_=stopped(v/'long',876)
        completion=record(v/'athena',rst,state,6)
    events=[]
    for line in re.findall(r'^GW29 (restore|save) (.*)$',log,re.M):
        event,values=line
        cycle,n,phase,nr,*loads=map(int,values.split())
        assert nr==6 and len(loads)==nr and sum(loads)==n
        events.append(dict(action=event,cycle=cycle,blocks=n,pending=bool(phase),loads=loads))
    return dict(diagnostics=evidence,completion=completion,partition=events,handoff=handoff,schema='gwlab-nr29/1',preview=preview,capacity=capacities(v,prev),runs=runs,frames=frames,
                engineSHA256=sha(v/'athena'),ranks=6,dx=0.15,tEnd=frames[-1]['t'])
if __name__=='__main__':
    if not __debug__:raise RuntimeError('validation requires assertions')
    print(json.dumps(generate(Path(sys.argv[1]),Path(sys.argv[2]),'--preview' in sys.argv),allow_nan=False,indent=2,default=lambda v:v.item()))
