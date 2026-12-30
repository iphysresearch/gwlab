"""Constraint control on three small, fixed-hierarchy Z4c runs."""
from pathlib import Path
import os,sys,re
os.environ['GW_CURV_THREADS']='1'
from cce31 import HERE,sha,json,np
from input import make
sys.path.insert(0,str(HERE.parent/'amr27'))
from inspect_grid import read,curvature,trackers
from scipy.ndimage import map_coordinates

def one(folder):
    n=int(folder.name[1:])
    h=14.4/n
    log=(folder/'run.log').read_text()
    assert 'Number of parallel ranks = 8' in log and 'Terminating on' in log
    assert '0 MeshBlocks created, 0 deleted by AMR' in log and 'FATAL' not in log
    assert (folder/'input').read_text()==make(n,12.)
    wall=float(re.search(r'([.\d]+) real +',log)[1])
    tr=trackers(folder)
    rows=[]
    for path in sorted((folder/'bin').glob('binary.z4c.*.bin')):
        b,t,it=read(path)
        levels=b['logical'][:,3]
        assert len(b)==120 and set(levels)=={0,1}
        fine=b[levels==1]
        assert len(fine)==64
        side=n//4
        # Assemble the central uniform cube directly from native cells.
        # No ghost or coarse-grid data are used in the curvature operator.
        pad=int(np.ceil(2/h+.5))+2
        v=np.full((22,2*pad,2*pad,2*pad),np.nan)
        for row in fine:
            lo=row['bounds'][::2]
            assert np.allclose(row['bounds'][1::2]-lo,h*side)
            origin=lo[::-1]/h+pad
            assert np.allclose(origin,np.rint(origin))
            start=np.rint(origin).astype(int)
            a=np.maximum(start,0)
            z=np.minimum(start+side,pad*2)
            if np.any(a>=z): continue
            v[(slice(None),*map(slice,a,z))]=row['v'][(slice(None),*map(slice,a-start,z-start))]
        assert np.isfinite(v).all() and np.min(v[0])>0
        g=v[1:7]/v[0]
        k=v[8:14]/v[0]+(v[7]+2*v[17])*g/3
        fields=curvature(g,k,h)
        # Trilinear interpolation of squares avoids cancellation by the
        # sampling operation. Every active stencil is centered.
        offsets=(np.indices((9,9,9))-4)*.5/h+pad-.5
        assert offsets.min()>=2 and offsets.max()<=2*pad-3
        def residual(key):
            q=fields[key]
            sampled=map_coordinates(q*q,offsets,order=1,mode='constant',cval=np.nan)
            assert np.isfinite(sampled).all()
            return float(np.sqrt(sampled.mean()))
        if it==0:
            xyz=np.array([[5.5192,0.,0.],[-6.7308,0.,0.]])
        else:
            xyz=np.array([x[x[:,0]==it-1,2:5][0] for x in tr])
            assert it==len(tr[0]) or abs(tr[0][it,1]-t)<1e-8
        assert np.min(abs(xyz[:,0]))>pad*h
        item=dict(t=t,cycle=it,points=xyz.tolist(),
             separation=float(np.linalg.norm(xyz[0]-xyz[1])),
             constraint=residual('H'),momentum=residual('momentum'),
             sha256=sha(path),file=path.name)
        if rows and rows[-1]['t']==t:
            assert all(item[k]==rows[-1][k] for k in ('cycle','constraint','momentum','separation'))
            continue
        rows.append(item)
    assert rows[0]['t']==0 and abs(rows[-1]['t']-12)<1e-9
    times=np.r_[tr[0][1:,1],12.]
    extents=np.max(np.abs(np.stack([x[:,2:5] for x in tr])),axis=(0,2))
    outside=times[extents>7.2]
    return dict(n=n,dx=h,wallSec=wall,
        minFineMargin=float(7.2-extents.max()),
        firstOffFine=float(outside[0]) if len(outside) else None,
        hashes={f:sha(folder/f) for f in ('input','binary.co_0.txt','binary.co_1.txt')},native=rows)

def local(folder):
    runs=[one(folder/f'N{n}') for n in [40,48,56]]
    times=np.arange(13,dtype=float)
    cols={}
    for key in ['separation','constraint','momentum']:
        a=[]
        for r in runs:
            x=np.array([q['t'] for q in r['native']])
            q=np.array([q[key] for q in r['native']])
            assert np.all(np.diff(x)>0) and x[-1]>=times[-1]-1e-12
            a.append(np.interp(times,x,q) if key=='separation' else np.sqrt(np.interp(times,x,q*q)))
        cols[key]=np.asarray(a)
    rows=[dict(t=float(t),**{k:q[:,i].tolist() for k,q in cols.items()}) for i,t in enumerate(times)]
    stats={}
    for key,c in cols.items():
        stats[key]=dict(rms=np.sqrt(np.mean(c**2,axis=1)).tolist(),
            adjacentRms=np.sqrt(np.mean(np.diff(c,axis=0)**2,axis=1)).tolist(),
            decreasing=int(np.all(np.diff(c,axis=0)<0,axis=0).sum()))
    return dict(grids=[r['n'] for r in runs],dx=[r['dx'] for r in runs],
           end=12.,ranks=8,rows=rows,runs=runs,stats=stats,
           earlyEnd=8.,commonSamples=729,halfWidth=2.,domainHalf=14.4,blocks=120,
           reference=sha(HERE.parent/'run30/results.json'))
if __name__=='__main__':
    for path in sys.argv[1:]:
        result=one(Path(path))
        print(path,[(e['t'],e['constraint'],e['momentum'],e['separation']) for e in result['native']])
