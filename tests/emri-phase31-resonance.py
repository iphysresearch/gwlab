"""Audit the low-frequency radial boundary diagnostics from the RK solves."""
import math,json,sys
from pathlib import Path
import numpy as np
from pybhpt.geo import KerrGeodesic
from pybhpt.flux import FluxMode
from pybhpt.teuk import TeukolskyMode

def replay(data):
    records=[]
    for name,run in data.items():
        L,K,N=run['cut']
        modes=np.array([(m,k,n) for m in range(L+1)
                        for k in range(-K,K+1) for n in range(-N,N+1) if (m,k,n)>(0,0,0)])
        for i,stage in enumerate(run['stages']):
            g=KerrGeodesic(run['initial'][0],*stage['y'],run['samples'])
            for m,k,n in modes[np.abs(modes@g.frequencies[::-1])<4e-6].tolist():
                w=m*g.frequencies[2]+k*g.frequencies[1]+n*g.frequencies[0]
                for l in range(max(m,2),L+1):
                    values=[]
                    for method in ['AUTO','MST']:
                        t=TeukolskyMode(-2,l,m,k,n,g)
                        t.solve(g,method=method)
                        values.append(np.asarray(FluxMode(g,t).totalfluxes))
                    rel=np.max(np.abs(2*(values[0]-values[1])/stage['flux']))
                    size=np.max(np.abs(2*np.array(values)/stage['flux']))
                    if not math.isfinite(rel+size):
                        raise ValueError('Nonfinite flux')
                    records.append([name,i,l,m,k,n,w,size,rel])
    return records

if __name__=='__main__':
    d=json.loads(Path(sys.argv[1]).read_bytes())
    r=replay(d)
    Path(sys.argv[2]).write_text(json.dumps(r,indent=1,allow_nan=False)+'\n')
    print(len(r),max((row[-2] for row in r),default=None),max((row[-1] for row in r),default=None))
