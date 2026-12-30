"""Read native AthenaK adaptive binary dumps; no imputed blocks."""
import json,hashlib,re,sys,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("GW_CURV_THREADS","1")
import numpy as np
from sample import _NAMES
from curvature import curvature

def read(path):
    with open(path,'rb') as f:
        assert f.readline().strip()==b'Athena binary output version=1.1'
        def value():return f.readline().strip().split(b'=')[-1]
        header=dict(line.strip().split(b'=') for line in (f.readline() for i in range(int(value())-1)))
        assert int(value())==22
        assert f.readline().decode().split()[1:]==['z4c_'+k for k in _NAMES]
        params=f.read(int(value())).decode()
        assert 'chi_psi_power=-4' in ''.join(params.split())
        size = re.search(r'<meshblock>(.*?)(?:<|$)', params, re.S)[1]
        n1,n2,n3=[int(re.search(r'nx'+str(i)+r'\s*=\s*(\d+)', size)[1]) for i in (1,2,3)]
        assert n1==n2==n3 and n1>=4
        ds,dv=int(header[b'size of location']),int(header[b'size of variable'])
        assert ds in [4,8] and dv in [4,8]
        dt=np.dtype([('ijk','<i4',6),('logical','<i4',4),('bounds',f'<f{ds}',6),
                     ('v',f'<f{dv}',(22,n3,n2,n1))])
        b=np.fromfile(f,dt)
        assert not f.read(1) and np.all(b['ijk'][:,1::2]-b['ijk'][:,::2]==n1-1)
        widths=b['bounds'][:,1::2]-b['bounds'][:,::2]
        assert np.allclose(widths,widths[:,0:1]) and np.isclose(np.sum(widths[:,0]**3),np.ptp(b['bounds'])**3)
        assert np.all(np.isfinite(b['v']))
        assert len(np.unique(b['logical'],axis=0))==len(b)
        return b,float(header[b'time']),int(header[b'cycle'])

def trackers(src):
    return [np.loadtxt(src/f'binary.co_{k}.txt',ndmin=2) for k in [0,1]]
def points(track,t):
    # The row labelled cycle i is written after updating its position to i+1.
    xyz=[]
    for a in track:
        assert a[0,1]==0 and np.all(np.diff(a[:,1])>0)
        if t==0:
            xyz.append(a[0,2:5]-a[0,5:8]*a[1,1])
        else:
            j=np.searchsorted(a[:,1],t-1e-9)
            assert j<=len(a) and j>0
            if j<len(a): assert abs(a[j,1]-t)<1e-6
            xyz.append(a[j-1,2:5])
    return np.array(xyz)

def info(b,t,cycle,p):
    level=b['logical'][:,3].max()
    fine=b[b['logical'][:,3]==level]['bounds']
    other=b[b['logical'][:,3]<level]['bounds']
    rects=fine[(fine[:,4]>=-1e-7)&(fine[:,4]<=1.e-7),:4]
    # nearest non-top-level AABB. Euclidean, all three dimensions
    distances=[]
    for pt in p:
        assert np.any(((fine[:,::2]-1e-10<=pt)&(fine[:,1::2]+1e-10>=pt)).all(axis=1))
        d=np.maximum(0,np.maximum(other[:,::2]-pt,pt-other[:,1::2]))
        distances.append(float(np.linalg.norm(d,axis=1).min()))
    return dict(t=round(t,9),cycle=cycle,blocks=len(b),fineBlocks=len(fine),minBuffer=round(min(distances),8),
                points=np.round(p,9).tolist(),rects=np.round(rects,7).tolist(),H90=None,M90=None,mots=None)
def basic(src,limit=None):
    track=trackers(src)
    files=sorted((src/'bin').glob('binary.z4c.*.bin'))
    frames=[]
    for i,path in enumerate(files[:limit]):
        b,t,cycle=read(path)
        a=info(b,t,cycle,points(track,t))
        a.update(sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        frames.append(a)
    extent=float(np.ptp(b['bounds']))/2
    spacing=2*extent/(4*b['v'].shape[-1]*2**int(b['logical'][:,3].max()))
    p0=np.array(frames[0]['points'])
    return dict(id=src.name,dx=round(spacing,10),extent=extent,
                initialSeparation=float(np.linalg.norm(p0[0]-p0[1])),frames=frames)
if __name__=='__main__':print(json.dumps(basic(Path(sys.argv[1]),int(sys.argv[2]))))
