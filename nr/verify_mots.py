"""Analytic, grid, angular and multi-resolution checks for mots.py."""
from mots import *
from sample import _read
from scipy.optimize import brentq
from scipy.ndimage import spline_filter1d
class Exact:
    def __init__(self,kind='iso',mass=1.):
        self.kind=kind
        self.mass=mass
        self.edge=1e6
        self.h=1.
    def raw(self,x):
        # Time-symmetric isotropic Schwarzschild or stationary ingoing
        # Schwarzschild Kerr-Schild. The latter exercises the sign of K_ij.
        r=np.linalg.norm(x,axis=1)
        n=x/r[:,None]
        u=np.ones((len(r),15))*0
        d=np.zeros((len(r),3,7))
        u[:,[1,4,6]]=1
        if self.kind=='iso':
            psi=1+self.mass/(2*r)
            u[:,0]=psi**-4
            d[:,:,0]=n*(2*self.mass/psi**5/r**2)[:,None]
        else:
            # In a direct conformal split with chi=1 and Khat=0, storing g
            # and K instead of unimodular g and trace-free A is equivalent
            # for testing Geometry's physical expansion and exact input.
            h=2*self.mass/r
            u[:,0]=1.
            for k,(i,j) in enumerate(CC):
                nn=n[:,i]*n[:,j]
                u[:,k+1]+=h*nn
                u[:,k+8]=h/r/np.sqrt(1+h)*((i==j)-(2+h/2)*nn)
                for a in range(3):
                    d[:,a,k+1]=h/r*((a==i)*n[:,j]+(a==j)*n[:,i]-3*n[:,a]*nn)
        return u,d
    def evaluate(self,x,other=False):
        return Geometry(*self.raw(x))
def exact():
    result=[]
    for k,m,r,origin in [('flat',0.,.6,[0,0,0]),('iso',1.,.5,[0,0,0]),('KS',.3,.6,[0,0,0]),('iso',1.,.5,[.1,.05,0]),('KS',.3,.6,[.1,.05,0])]:
        fields=Exact(k,m)
        for L in ([6] if origin[0]==0 else [4,8,12]):
            sys=System(fields,origin,L)
            if k=='flat':
                c=np.zeros(sys.B.shape[-1]);c[0]=r
            else:
                c=sys.solve(.8,tol=1.e-11)
                assert c is not None
            dense=System(fields,origin,L,2*L+5,.63)
            a=dense.measure(c)
            expected=4*np.pi*r**2 if k=='flat' else 16*np.pi*m*m
            radii=np.linalg.norm(dense.fr[:,0]*(dense.B[0]@c)[:,None]+np.array(origin),axis=1)
            error=float(abs(radii-r).max())
            result.append(dict(model=k,m=m,origin=origin,L=L,area=a['area'],areaRelativeError=abs(a['area']/expected-1),
                      rms=a['rms'],maxTheta=a['max'],maxRadiusError=error))
            if k=='flat':assert abs(a['rms']-2/r)<1.e-10
            elif not origin[0] or L==12:assert a['max']<1.e-7 and error<1.e-9
            assert abs(a['area']/expected-1)<1.e-5
    return result
def grid_test(source):
    # Use actual block headers, replace fields only in memory. Seed is not
    # the analytic radius. Check spacetime extraction and angular solver jointly.
    b,_,_=_read(source/'bin/binary.z4c.00000.bin')
    n=b['v'].shape[-1]
    coord=np.stack(np.indices((n,n,n))[::-1],-1).reshape(-1,3)
    exact=Exact()
    for blk in b:
        start,end=blk['bounds'][::2],blk['bounds'][1::2]
        x=start+(coord+.5)*(end-start)/n
        y,_=exact.raw(x)
        blk['v'][:]=0.
        blk['v'][:14]=y[:,:14].T.reshape(14,n,n,n)
    f=Fields.__new__(Fields)
    f.v,f.h,f.edge=grid(b)
    f.center=(f.v.shape[-1]-1)*.5
    f.spl=f.v.copy()
    for axis in (1,2,3):spline_filter1d(f.spl,axis=axis,order=3,output=f.spl,mode='mirror')
    f.d=None
    sys=System(f,[0,0,0],12)
    c=sys.solve(.74)
    g=System(f,[0,0,0],12,29,.63)
    a=g.measure(c)
    b=g.measure(c,True)
    assert abs(a['area']/(16*np.pi)-1)<.01 and abs(c[0]-.5)<.01
    return dict(h=float(f.h),radius=float(c[0]),meanRadiusError=float(abs(c[0]-.5)),rms=a['rms'],
        alternateRms=b['rms'],areaRelativeError=abs(a['area']/(16*np.pi)-1))
def angular(source):
    results=[]
    for i in (22,28,32,38):
        f,o,p=read_slice(source,i)
        for L in (8,12,16):
            m,c=assess(f,o,p,L)
            results.append(dict(i=i,t=round(f.time,6),L=L,**m))
    return results
def apparent_order(values,h):
    # Fit a single power to three areas. A diagnostic only, not an estimate
    # of the continuum solution or a certification of an asymptotic regime.
    x,y=np.diff(values)
    if x*y<=0:return None
    u,v=np.log(h[0]/h[1]),np.log(h[2]/h[1])
    def residual(a):
        return (-u/v if abs(a)<1e-9 else -np.expm1(a*u)/np.expm1(a*v))-x/y
    if residual(-12)*residual(12)>0:return None
    return brentq(residual,-12,12)
def compare(sources):
    # Compare the measured area at equal coordinate times. Interpolate
    # linearly in T without crossing missing slices or extrapolating.
    docs=[json.loads(Path(s).read_text()) for s in sources]
    h=[doc['spacing'] for doc in docs]
    assert h[0]>h[1]>h[2]
    frames=[doc['frames'] for doc in docs]
    def at(rows,t,k):
        for x,y in zip(rows,rows[1:]):
            if x['t']<=t<=y['t'] and y['i']==x['i']+1:
                return float(np.interp(t,[x['t'],y['t']],[x[k],y[k]]))
        return None
    summary=[]
    for t in range(10,25):
        rows={k:[at(fr,t,k) for fr in frames] for k in ('area','rms','checkRms')}
        if None in rows['area']:continue
        a,b,c=rows['area']
        rows.update(t=t,apparentAreaOrder=apparent_order(rows['area'],h),coarseMedium=abs(a-b),mediumFine=abs(b-c),
                    areaRelativeSpread=(max(a,b,c)-min(a,b,c))/b,
                    monotone=bool((a-b)*(b-c)>0),shrinks=bool(abs(b-c)<abs(a-b)))
        summary.append(rows)
    assert summary
    return dict(h=h,first=[f[0]['t'] for f in frames],last=[f[-1]['t'] for f in frames],values=summary)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    for k in ['coarse','medium','fine']:p.add_argument('--'+k,type=Path)
    p.add_argument('--series',type=Path,nargs=3)
    args=p.parse_args()
    d={'analytic':exact()}
    print('analytic',d['analytic'][-1],flush=True)
    if args.medium:
        d['grid']=[grid_test(path) for path in [args.coarse,args.medium,args.fine] if path]
        print('grid',d['grid'],flush=True)
        d['angular']=angular(args.medium)
    if args.series:
        d['comparison']=compare(args.series)
        print('series',d['comparison']['first'],flush=True)
    args.output.write_text(json.dumps(d,indent=2,allow_nan=False)+'\n')
if __name__=='__main__':main()
