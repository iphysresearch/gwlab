"""RK4 reference for 90 day inclined tracks. Requires KerrGeoPy, pybhpt and numpy.
python3 tests/emri-phase31.py pro wide 8 --work out
"""
import math, json, time
from argparse import ArgumentParser
from pathlib import Path
import numpy as np
import kerrgeopy as kg
from kerrgeopy.constants import apex_from_constants
from pybhpt.geo import KerrGeodesic
from pybhpt.teuk import TeukolskyMode
from pybhpt.flux import FluxMode

def compute(key,cut,steps,work):
    initial=dict(pro=(.7,9.,.22,.7),retro=(.5,12.,.27,-.65))[key]
    L,K,N=dict(same=(7,11,16),wide=(8,13,19))[cut]
    s=np.r_[kg.constants_of_motion(*initial),np.zeros(3)]
    dt=90*86400/(1e6*1.3271244e20/299792458**3*steps)
    path,stages=[],[]
    dest=work/f'{key}-{cut}-{steps}.json'
    meta=dict(track=key,cut=[L,K,N],initial=initial,steps=steps,samples=256,days=90,mass=1e6,mu=10,path=path,stages=stages)
    start=time.monotonic()
    def elements(z):
        y=apex_from_constants(initial[0],*z[:3])
        if max(abs(kg.constants_of_motion(*y)-z[:3]))>2e-10 or not kg.is_stable(*y):
            raise ValueError('Check roots')
        return y
    def f(z):
        y=elements(z)
        freq=np.asarray(kg.fundamental_frequencies(*y))
        g=KerrGeodesic(*y,256)
        w=g.frequencies
        terms=[]
        for l in range(2,L+1):
            for m in range(l+1):
                for k in range(-K,K+1):
                    for n in range(-N,N+1):
                        if (m,k,n)<=(0,0,0) or abs(w[0]*n+w[1]*k+w[2]*m)<1.e-14:
                            continue
                        mode=TeukolskyMode(-2,l,m,k,n,g)
                        mode.solve(g)
                        flux=FluxMode(g,mode)
                        terms.extend([flux.horizonfluxes,flux.infinityfluxes])
        total=np.array([2*math.fsum(v) for v in zip(*terms)])
        if not np.isfinite(total).all() or total[0]<=0:
            raise ValueError('Invalid flux')
        stages.append(dict(y=y[1:],freq=freq.tolist(),flux=total.tolist(),geodesicDifference=float(abs(w-freq).max())))
        print(key,cut,len(stages),round(time.monotonic()-start,2),y[1],total,flush=True)
        return np.r_[-1e-5*total,freq]
    def save(i):
        path.append(dict(day=90*i/steps,C=s[:3].tolist(),y=elements(s)[1:],phase=s[3:].tolist()))
        dest.write_text(json.dumps(meta,indent=1,allow_nan=False)+'\n')
    save(0)
    for i in range(1,steps+1):
        a=dt*f(s)
        b=dt*f(s+.5*a)
        c=dt*f(s+.5*b)
        d=dt*f(s+c)
        s+=(a+2*b+2*c+d)/6
        save(i)

if __name__=='__main__':
    p=ArgumentParser()
    p.add_argument('key',choices=['pro','retro'])
    p.add_argument('cut',choices=['same','wide'])
    p.add_argument('steps',type=int)
    p.add_argument('--work',type=Path,required=True)
    args=p.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    compute(args.key,args.cut,args.steps,args.work)
