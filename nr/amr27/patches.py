"""Cartesian extraction from moving nested boxes at a resolution of 2/15 or 1/10."""
from inspect_grid import np,curvature
from sample import _cubic,_linear
from scipy.ndimage import spline_filter1d
from mots import Fields

def level(b,lev,n):
    width=b['v'].shape[-1]
    bb=b[b['logical'][:,3]==lev]
    h=np.ptp(b['bounds'])/(4*width*2**lev)
    out=np.full((22,n,n,n),np.nan,dtype=np.float64)
    for row in bb:
        x,y,z=np.rint(row['bounds'][::2]/h+n/2).astype(int)
        assert np.allclose(row['bounds'][::2]/h+n/2,[x,y,z])
        if min(x,y,z)<0 or max(x,y,z)>n-width:continue
        out[:,z:z+width,y:y+width,x:x+width]=row['v']
    return out,h

def by_center(b):
    n=b['v'].shape[-1]*4
    u,h=level(b,4,n)
    assert np.isfinite(u).all() and np.all(u[0]>0)
    return u,h

def diagnostics(u,h,p):
    # Native fourth-order derivatives first; no coarse-fine reconstruction.
    g=u[1:7]/u[0]
    k=u[8:14]/u[0]+(u[7]+2*u[17])*g/3
    c=curvature(g,k,h)
    sample=np.stack((u[18],abs(c['H']),c['momentum'],u[18]>=.27))
    return _linear(sample,p)

def sphere(radius=1.2):
    # Covers the two-derivative-cell safety margin even at dx=2/15.
    p=(np.indices((13,25,25)).reshape(3,-1)-np.array([[0],[12],[12]]))*.1
    return p[:,np.sum(p**2,axis=0)<=radius**2+1.e-10]

def BYdiagnostics(b):
    u,h=by_center(b)
    p=sphere(min(1.2,1.6-2.51*h))
    return diagnostics(u,h,p/h+(u.shape[-1]-1)/2)

def collar(b):
    # Recreate actual fine support, then prolong only missing points.
    # Restriction per fully occupied sibling octet is cubic in each axis.
    m=b['v'].shape[-1]
    n=4*m
    fine,h=level(b,4,n*2)
    coarse,H=level(b,3,n)
    assert np.isclose(H,2*h)
    sub=slice(m,3*m)
    restrict=lambda a:_cubic(a,.5+2*np.arange(a.shape[-1]//2))
    coarse[:,sub,sub,sub]=restrict(fine[:,2*m:6*m,2*m:6*m,2*m:6*m])
    for z,y,x in np.argwhere(~np.isfinite(coarse[0,::m,::m,::m]))*m:
        patch=fine[:,2*z:2*z+2*m,2*y:2*y+2*m,2*x:2*x+2*m]
        assert np.isfinite(patch).all()
        coarse[:,z:z+m,y:y+m,x:x+m]=restrict(patch)
    assert np.isfinite(coarse).all()
    pad=min((n-n//2)-4,round(1.4/h))
    sl=slice(n//2-pad,n//2+n+pad)
    v=_cubic(coarse,n/2-.5+.5*(np.arange(n+2*pad)-((n-1)/2+pad)))
    sub=fine[:,sl,sl,sl]
    vals=np.where(np.isfinite(sub),sub,v)
    assert np.isfinite(vals).all()
    return vals[list(range(14))+[17]],h,n*h/2

class MobileFields(Fields):
    def __init__(self,b,t,cycle):
        self.time,self.cycle=t,cycle
        self.v,self.h,self.edge=collar(b)
        self.center=(self.v.shape[-1]-1)*.5
        self.spl=self.v.copy()
        for axis in (1,2,3):spline_filter1d(self.spl,axis=axis,order=3,output=self.spl,mode='mirror')
        self.d=None
