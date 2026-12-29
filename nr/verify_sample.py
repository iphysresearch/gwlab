"""Local, nonpublishing all-slice audit + independent AthenaK reader comparisons."""
import sys, json, hashlib
from pathlib import Path
from time import monotonic
import numpy as np
root=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root/'nr'),str(root/'run/athenak/vis/python')]
from sample import sample, _read
import bin_convert as bc
source=root/'run/plunge/bin'
def independent_check(path,a):
    v=bc.read_binary(str(path))
    raw,t,cycle=_read(path)
    assert float(v['time'])==t
    for i,name in enumerate(v['var_names']):
        assert np.array_equal(raw['v'][:,i],v['mb_data'][name])
    assert np.array_equal(v['mb_logical'],raw['logical'])
    assert np.array_equal(v['mb_geometry'],raw['bounds'])
    # Independent interpolation in small mesh blocks, ignoring cross-block
    # points. Verify physical coordinates, shell selection, z parity and
    # inverse metric conventions using numpy's LAPACK.
    points=np.array([[1,1,1],[4,2,3],[2,7,-5],[8,-1,1],[17,9,-1],[3,14,2],[0,0,0]])
    errors=[]
    for z,y,x in points:
        for sign in (-1,1):
            xyz=np.array([x,y,sign*z])*.3
            if z==0: continue
            box=v['mb_geometry']
            m=np.where(np.all((xyz>=box[:,::2])&(xyz<box[:,1::2]),axis=1))[0].item()
            h=(box[m,1::2]-box[m,::2])/8.
            ijk=(xyz-box[m,::2])/h-.5
            j0=np.floor(ijk+1.e-12).astype(int)
            if np.any(j0<0) or np.any(j0>6): continue
            test=np.zeros(10)
            for offset in np.ndindex((2,2,2)):
                i,j,k=j0+offset
                w=np.prod(1-abs(ijk-[i,j,k]))
                row=np.array([v['mb_data'][s][m][k,j,i] for s in v['var_names']],float)
                ginv=row[0]*np.linalg.inv(row[[[1,2,3],[2,4,5],[3,5,6]]])
                test+=w*np.r_[row[18:22],ginv[np.triu_indices(3)]]
            test[[3,6,8]]*=sign
            errors.append(np.max(abs(test-a[:10,z,y+20,x+20])))
    assert len(errors)>3
    return dict(positiveZError=float(max(errors[1::2])),mirrorZError=float(max(errors[::2])),checks=len(errors))

rows=[]
for i,path in enumerate(sorted(source.glob('binary.z4c.*.bin'))):
    t0=monotonic()
    a,d=sample(path)
    d['duration']=monotonic()-t0
    assert np.isfinite(a).all() and a.shape==(11,21,41,41) and a.dtype==np.float64
    assert np.max(abs(a[:10]))<3.999 and np.min(a[0])>0
    assert not np.any(a[[3,6,8],0])
    assert np.all(a[10,a[0]<.27]==-20.)
    assert d['masked']==np.sum(a[10]==-20.)
    assert not rows or d['time']>rows[-1]['time']
    rnd=np.rint(a[:10]*8192)/8192
    xx,xy,xz,yy,yz,zz=rnd[4:10]
    det=xx*yy*zz+2*xy*xz*yz-xx*yz**2-yy*xz**2-zz*xy**2
    assert np.all((xx>0)&(xx*yy>xy**2)&(det>0))
    d.update(frame=i,minDet=float(det.min()),maxRound=float(abs(a[:10]-rnd).max()))
    if i in (0,8,16,24,32,44,60,80):
        d.update(independent_check(path,a))
        assert d["positiveZError"]<1.e-12 and d['mirrorZError']<1.e-4
        print(i,d,flush=True)
    rows.append(d)
Path('sample-audit.json').write_text(json.dumps(rows,allow_nan=False,indent=2))
for r in (rows[:45],rows):
    print(len(r),r[0]['time'],r[-1]['time'])
    for key in ('minAlpha','maxAlpha','minDet','maxRound','H_median','H_p90','Hrel_median','Hrel_p90','masked','planeOddMax','positiveZError','mirrorZError','duration'):
        a=[d[key] for d in r if key in d]
        print(key,min(a),np.median(a),max(a))
