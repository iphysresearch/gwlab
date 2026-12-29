"""Bundle the finite domain as time-differenced, channel-major int16 planes."""
import hashlib,json,sys,gzip
import numpy as np
from pathlib import Path
from sample import sample
src,out=map(Path,sys.argv[1:3])
name=sys.argv[3] if len(sys.argv)>3 else 'base'
nodes=49 if name=='fine' else 41
limit=int(sys.argv[4]) if len(sys.argv)>4 else 45
assert 2<=limit<=(50 if nodes==49 else 84)
initial=src/'initial.json' if name=='target' else (Path(sys.argv[5]) if len(sys.argv)>5 else src.parent/'initial.json')
out.mkdir(exist_ok=True,parents=True)
def sha(b):return hashlib.sha256(b).hexdigest()
snapshots=[];frames=[]
for i in range(limit):
 path=src/'bin'/f'binary.z4c.{i:05d}.bin'
 blob=path.read_bytes()
 t=float(blob.split(b'\n',3)[2].split(b'=')[1])
 a,d=sample(path,nodes=nodes)
 assert np.isfinite(a).all() and a.shape==(11,nodes//2+1,nodes,nodes)
 assert np.max(np.abs(a[:10]))<3.9999
 b=np.rint(a*8192)
 b[10]=np.where(a[10]<-15.99,-32768,np.rint(a[10].clip(-15,15)*2048))
 b=b.astype('<i2')
 # Check positive definite inverse metric throughout the exterior, including after rounding.
 xx,xy,xz,yy,yz,zz=b[4:10].astype(float)/8192.
 det=xx*yy*zz+2*xy*xz*yz-xx*yz**2-yy*xz**2-zz*xy**2
 visible=(b[0]>=.27*8192)
 assert np.all(((xx>0)&(xx*yy>xy**2)&(det>0))|~visible)
 d.update(t=t,sha256=sha(blob),minDet=float(det[visible].min()),valid=int((b[10]!=-32768).sum()))
 frames.append(d)
 snapshots.append(b)
 print(i,t,d['valid'],round(d['minDet'],5),flush=True)
A=np.stack(snapshots)
step=np.diff(A,axis=0,prepend=np.zeros_like(A[:1]))
# Split low and high bytes to preserve runs of high-order zeros.
byteplanes=step.view('u1').reshape(len(A),11,-1,2).transpose(3,0,1,2).tobytes()
payload=gzip.compress(byteplanes,compresslevel=6,mtime=0)
file=('by-' if name=='base' else name+'-')+sha(payload)[:12]+'.bin'
(out/file).write_bytes(payload)
def wave(radius):
 t,r=np.loadtxt(src/f'waveforms/rpsi4_real_{radius:04d}.txt',usecols=(0,5)).T
 _,i=np.loadtxt(src/f'waveforms/rpsi4_imag_{radius:04d}.txt',usecols=(0,5)).T
 sel=t<= (frames[-1]['t'] if name=='target' else 23.8)
 return np.stack([t[sel],r[sel],i[sel]],-1)
w={str(r):wave(r) for r in (5,8)}
def peak(p):
 t,r,i=p.T
 return float(t[np.hypot(r,i).argmax()])
m=dict(version='Z4c-BY-25',sha256=sha(payload),file=file,bytes=len(payload),times=[f['t'] for f in frames],peaks={r:peak(p) for r,p in w.items()})
if name!='base':
 m.update(version='Z4c-'+name+'-26',nodes=nodes)
 if name=='target' and len(sys.argv)>6:
    # Lock to the peak in a stated search window, excluding early transients.
    for r,p in w.items():
        a,b=map(float,sys.argv[6].split(','))
        m['peaks'][r]=peak(p[(p[:,0]>=a)&(p[:,0]<=b)])
    m['peakWindow']=[a,b]
print(m)
(out/'clock.json').write_text(json.dumps(m))
(out/'audit.json').write_text(json.dumps(dict(initial=json.loads(initial.read_text()),frames=frames,waves={r:p.tolist() for r,p in w.items()},clock=m),indent=2,allow_nan=False))
