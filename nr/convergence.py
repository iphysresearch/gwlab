"""Co-locate three evolutions in coordinate space and time. No extrapolation.
Usage: python nr/convergence.py coarse/bin plunge/bin fine/bin -o comparison.json
"""
import argparse,hashlib,json
from pathlib import Path
import numpy as np
from scipy.optimize import brentq
from sample import sample
NAMES=['coarse','base','fine']
def series(root,end):
    rows=[]
    for path in sorted(Path(root).glob('binary.z4c.*.bin')):
        a,d,c=sample(path,True)
        rows.append((d['time'],np.stack([a[0],a[10],*c]),hashlib.sha256(path.read_bytes()).hexdigest(),d))
        if d['time']>=end-1e-9:break
    assert rows[0][0]==0 and np.all(np.diff([r[0] for r in rows])>0)
    return rows

def evaluate(rows,t):
    times=[v[0] for v in rows]
    if t>times[-1]+1e-9:raise ValueError('Insufficient data')
    i=min(max(1,np.searchsorted(times,t)),len(times)-1)
    t0,a=rows[i-1][:2];t1,b=rows[i][:2]
    u=np.clip((t-t0)/(t1-t0),0.,1.)
    data=a+(b-a)*u
    good=((a[1]>-19)|(u>=1-1e-8))&((b[1]>-19)|(u<=1e-8))
    return data,good & (data[0]>=.5)
def rms(v):return float(np.sqrt(np.mean(np.square(v))))
def order(x,y,h):
    # Q=(h0^p-h1^p)/(h1^p-h2^p), unequal refinement ratios.
    a,b,c=h
    def f(p):
        if abs(p)<1e-7:return np.log(a/b)/np.log(b/c)
        return np.expm1(np.log(a/b)*p)/(-np.expm1(np.log(c/b)*p))
    if not min(x,y)>0 or not f(-16)<x/y<f(16):return None
    return brentq(lambda p:f(p)-x/y,-16,16)
def compare(roots,end):
    samples=[series(root,end) for root in roots]
    h=[r[0][3]['dx'] for r in samples]
    assert np.allclose(h,[2/15,.10,.08])
    assert all(abs(r[0][3]['extent']-25.6)<1e-8 for r in samples)
    origin=np.array([[0],[20],[20]])
    radii=np.linalg.norm((np.indices((21,41,41)).reshape(3,-1)-origin)*.3,axis=0).reshape(21,41,41)
    frames=[]
    for t in range(end+1):
        vals,masks=zip(*(evaluate(series,t) for series in samples))
        mask=np.logical_and.reduce(masks)&(radii<=5.)
        a,b,c=np.asarray(vals)[:,:,mask]
        assert mask.sum()>5000
        row={'t':t,'count':int(mask.sum())}
        for k,label in enumerate(('alpha','logK')):
            x,y=a[k]-b[k],b[k]-c[k]
            L,R=rms(x),rms(y)
            corr=float(np.mean(x*y)/(L*R)) if L*R else None
            row[label]=dict(norms=[L,R],cos=corr,order=order(L,R,h))
        for k,label in [(2,'H'),(3,'Hrel'),(4,'momentum')]:
            arr=np.stack([a[k],b[k],c[k]])
            row[label]=dict(rms=[rms(v) for v in arr],p90=np.quantile(arr,.9,axis=1).tolist(),
                           median=np.median(arr,axis=1).tolist())
        frames.append(row)
        print(t,mask.sum(),row['alpha']['order'],row['alpha']['cos'],row['H']['p90'],flush=True)
    return dict(schema='gwlab-convergence/1',dx=h,frames=frames,mask='r<=5 M and all alpha>=0.5, valid K, z>=0',
                inputs={name:[dict(t=t,sha256=s) for t,a,s,d in track] for name,track in zip(NAMES,samples)})
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('bins',nargs=3);p.add_argument('--end',type=int,default=24)
    p.add_argument('-o',type=Path,required=True)
    args=p.parse_args()
    for k in [-2.,1.,2.,4.]:
        h=np.array([2/15,.1,.08]);x,y=abs(np.diff(h**k))
        assert abs(order(x,y,h)-k)<1e-7
    r=compare(args.bins,args.end)
    args.o.write_text(json.dumps(r,allow_nan=False,indent=1))
