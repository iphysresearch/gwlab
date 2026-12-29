"""Spectral candidate common MOTS from AthenaK Z4c binary time slices.

Convention: K_ij=-1/2 L_n gamma_ij, Theta+=(gamma^ij-s^i s^j)(D_i s_j-K_ij).
No lapse-based seed, surface, mask or stopping test. Equatorial parity.
"""
import os
for k in ('VECLIB_MAXIMUM_THREADS','OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS'):os.environ[k]='1'
import numpy as np, json, math, hashlib, sys, argparse
from pathlib import Path
from functools import lru_cache
from scipy.special import sph_harm_y
from scipy.ndimage import spline_filter1d, map_coordinates
from scipy.linalg import solve
import warnings
E=np.einsum
def norm(v):return np.sqrt(np.mean(v*v))
CC=[(0,0),(0,1),(0,2),(1,1),(1,2),(2,2)]
def sym(a):return a[...,np.array([[0,1,2],[1,3,4],[2,4,5]])]
from sample import _read, _cubic
def grid(b):
    # Build a uniform fine patch plus a collar from the next coarse level.
    # Missing interior coarse cells are restricted from the fine grid.
    nb=b['v'].shape[-1]
    top=b['logical'][:,3].max()
    def layer(l):
        blocks=b[b['logical'][:,3]==l]
        edge=blocks['bounds'].max()
        h=(blocks['bounds'][0,1]-blocks['bounds'][0,0])/nb
        n=round(2*edge/h)
        arr=np.full((15,n,n,n),np.nan)
        for blk in blocks:
            x,y,z=np.rint((blk['bounds'][::2]+edge)/h).astype(int)
            arr[:,z:z+nb,y:y+nb,x:x+nb]=blk['v'][list(range(14))+[17]]
        return arr,h,n
    fine,h,n=layer(top)
    coarse,H,N=layer(top-1)
    assert not np.isnan(fine).any() and np.isclose(H,2*h) and n%4==0
    sub=slice(N//2-n//4,N//2+n//4)
    coarse[:,sub,sub,sub]=_cubic(fine,.5+2*np.arange(n//2))
    assert np.isfinite(coarse).all()
    pad=min((N-n//2)-4, round(1.4/h))
    assert pad>=4
    v=_cubic(coarse,N/2-.5+.5*(np.arange(n+2*pad)-((n-1)/2+pad)))
    v[:,pad:-pad,pad:-pad,pad:-pad]=fine
    return v,h,n*h/2
class Fields:
    def __init__(self,source):
        b,self.time,self.cycle=_read(source)
        self.v,self.h,self.edge=grid(b)
        self.center=(self.v.shape[-1]-1)*.5
        self.spl=self.v.copy()
        for axis in (1,2,3):spline_filter1d(self.spl,axis=axis,order=3,output=self.spl,mode='mirror')
        self.d=None
    def evaluate(self,x,other=False):
        # Primary method: derivatives of cubic B-spline interpolants. Independent
        # check: fourth-order centred grid differences interpolated trilinearly.
        h=self.h
        pos=x.T[::-1]/h+self.center
        if np.max(abs(x))/h>self.center-2.2:raise ValueError('outside patch')
        def evalarr(v,offset=0.,order=3):
            return np.stack([map_coordinates(a,pos+offset,order=order,prefilter=False) for a in v],axis=-1)
        if not other:
            u=evalarr(self.spl)
            eps=.0002*h
            deriv=np.stack([(evalarr(self.spl[:7],o)-evalarr(self.spl[:7],-o))/(2*eps)
                    for o in np.eye(3)[::-1,:,None]*(eps/h)],axis=1)
        else:
            if self.d is None:
                a=self.v[:7]
                self.d=[(np.roll(a,2,axis)-8*np.roll(a,1,axis)+8*np.roll(a,-1,axis)-np.roll(a,-2,axis))/(12*h)
                    for axis in (3,2,1)]
            u=evalarr(self.v,order=1)
            deriv=np.stack([evalarr(d,order=1) for d in self.d],axis=1)
        if u[:,0].min()<=1.e-5:raise ValueError('too near puncture')
        return Geometry(u,deriv)
class Geometry:
    def __init__(self,u,d):
        self.g=sym(u[:,1:7])/u[:,0,None,None]
        dg=(sym(d[:,:,1:7])-self.g[:,None]*d[:,:,0,None,None])/u[:,0,None,None,None]
        self.K=sym(u[:,8:14])/u[:,0,None,None]+self.g*(u[:,7]+2*u[:,14])[:,None,None]/3
        self.gi=np.linalg.inv(self.g)
        self.gamma=.5*E('nkl,nijl->nijk',self.gi,dg+dg.swapaxes(1,2)-dg.transpose(0,2,3,1))
        self.det=np.linalg.det(self.g)
def basis(theta,phi,L):
    # harmonics symmetric about z=0, m>0 is cos, m<0 is sin
    ell,m=np.array([(l,m) for l in range(L+1) for m in range(-l,l+1) if (l+m)%2==0]).T
    fac=np.where(m==0,1.,np.sqrt(2.))*np.sqrt(4*np.pi)
    def real(v):return np.where(m[None,:]>=0,v.real,v.imag)*fac
    v,d,d2=sph_harm_y(ell[None,:],np.abs(m)[None,:],theta[:,None],phi[:,None],diff_n=2)
    s=np.sin(theta)[:,None];cot=np.cos(theta)[:,None]/s
    return np.stack([real(v),real(d[...,0]),real(d[...,1])/s,real(d2[...,0,0]),
                     (real(d2[...,0,1])-cot*real(d[...,1]))/s,real(d2[...,1,1])/s**2+cot*real(d[...,0])])
@lru_cache(8)
def quadrature(L,N,offset):
    x,w=np.polynomial.legendre.leggauss(N)
    theta=np.repeat(np.arccos(x),2*N)
    phi=np.tile((np.arange(2*N)+offset)*np.pi/N,N)
    w=np.repeat(w/(4*N),2*N)
    s,c=np.sin(theta),np.cos(theta);q,p=np.cos(phi),np.sin(phi)
    frame=np.stack([np.stack([s*q,s*p,c],1),np.stack([c*q,c*p,-s],1),np.stack([-p,q,0*p],1)],1)
    return frame,basis(theta,phi,L),w
class System:
    def __init__(self,fields,origin,L=6,N=None,offset=.17):
        self.fields,self.origin=fields,np.array(origin)
        self.fr,self.B,self.w=quadrature(L,N or L+4,offset)
        self.P=self.B[0].T*self.w
        self.L=L
    def expand(self,jets,geom):
        # F=r-h(n). Derivatives in the flat orthonormal spherical frame.
        h,a,b,A,B,C=jets
        Fx=np.stack([np.ones_like(h),-a/h,-b/h],axis=1)
        Fxx=sym(np.stack([0*h,a,b,h-A,-B,h-C],axis=1))/h[:,None,None]**2
        grad=E('nai,na->ni',self.fr,Fx)
        hess=E('nai,nab,nbj->nij',self.fr,Fxx,self.fr)
        q=E('nij,nj->ni',geom.gi,grad)
        size=np.sqrt(E('ni,ni->n',q,grad))
        s=q/size[:,None]
        Q=geom.gi-s[:,:,None]*s[:,None,:]
        ddf=hess-E('nijk,nk->nij',geom.gamma,grad)
        expansion=E('nij,nij->n',Q,ddf/size[:,None,None]-geom.K)
        area=h**2*np.sqrt(geom.det)*size
        return expansion,area
    def independent(self,jets,geom):
        # A second (embedding) computation, independent of the level-set
        # Hessian. u_A are derivatives of X=h n in the orthonormal sphere
        # frame. X_AB are covariant derivatives with the sphere connection.
        h,a,b,A,B,C=jets
        n,t,p=self.fr.transpose(1,0,2)
        col=lambda v:v[:,None]
        u=np.stack((col(a)*n+col(h)*t,col(b)*n+col(h)*p),1)
        uu=E('nai,nij,nbj->nab',u,geom.g,u)
        normal=np.cross(u[:,0],u[:,1])
        normal/=np.sqrt(E('ni,nij,nj->n',normal,geom.gi,normal))[:,None]
        xtp=col(B)*n+col(a)*p+col(b)*t
        x2=np.stack([col(A-h)*n+2*col(a)*t,xtp,xtp,col(C-h)*n+2*col(b)*p],axis=1).reshape(-1,2,2,3)
        C=E('nijk,nk->nij',geom.gamma,normal)
        II=-E('nabi,ni->nab',x2,normal)-E('nai,nij,nbj->nab',u,C+geom.K,u)
        return E('nab,nab->n',np.linalg.inv(uu),II),np.sqrt(np.linalg.det(uu))
    def measure(self,c,other=False):
        jets=self.B@c
        if jets[0].min()<.15:raise ValueError('too small')
        geom=self.fields.evaluate(self.origin+self.fr[:,0]*jets[0,:,None],other)
        exp,da=self.independent(jets,geom)
        if not other:
            a,b=self.expand(jets,geom)
            assert np.max(abs(a-exp))<1e-8 and np.max(abs(b-da))<1e-8
        return dict(rms=float(np.sqrt(self.w@(exp*exp))),max=float(abs(exp).max()),area=float(4*np.pi*(self.w@da)),
                    rMin=float(jets[0].min()),rMax=float(jets[0].max()),mode=float(np.linalg.norm(self.P@exp)),
                    support=float(abs(self.origin+self.fr[:,0]*jets[0,:,None]).max()))
    def residual(self,c,jacobian=False):
        jets=self.B@c
        h=jets[0]
        if h.min()<.15:raise ValueError('too small')
        x=self.origin+self.fr[:,0]*h[:,None]
        g=self.fields.evaluate(x)
        exp,_=self.expand(jets,g)
        if not jacobian:return self.P@exp,None
        # Local chain rule: perturb all angles' radius uniformly to include
        # spatial derivatives of the geometry, then angular jets at fixed x.
        de=[]
        eps=1.e-5
        for m in range(6):
            y=jets.copy();y[m]+=eps
            gm=self.fields.evaluate(x+eps*self.fr[:,0]) if m==0 else g
            de.append((self.expand(y,gm)[0]-exp)/eps)
        return self.P@exp,self.P@E('in,ink->nk',np.stack(de),self.B)
    def solve(self,seed=.8,tol=1.e-8,maxiter=20,debug=False):
        c=np.zeros(self.B.shape[2])
        if np.isscalar(seed):c[0]=seed
        else:c[:len(seed)]=seed
        for i in range(maxiter):
            r,j=self.residual(c,True);res=np.linalg.norm(r)
            if debug:print('step',i,'radius',c[0],res,flush=True)
            if res<tol:return c
            dc=solve(j,-r)
            for n in range(8):
                v=c+2.**(-n)*dc
                if v[0]>.15 and v[0]<1.8:
                    try:e,_=self.residual(v)
                    except ValueError:continue
                    if np.linalg.norm(e)<res:break
            else:return None
            c=v
        return None
def read_slice(src,i):
    fields=Fields(src/'bin'/f'binary.z4c.{i:05d}.bin')
    pts=[]
    for id in [0,1]:
        a=np.loadtxt(src/f'binary.co_{id}.txt')
        pts.append([np.interp(fields.time,a[:,1],p) for p in a[:,2:5].T])
    center=np.mean(pts,axis=0);center[2]=0
    return fields,center,np.array(pts)
@lru_cache(4)
def visual_basis(L,nTheta=24,nPhi=48):
    theta=np.repeat(np.arange(nTheta+1)*(np.pi/nTheta),nPhi)
    phi=np.tile(np.arange(nPhi)*(2*np.pi/nPhi),nTheta+1)
    return values(theta,phi,L)
def values(theta,phi,L):
    ell,m=np.array([(l,m) for l in range(L+1) for m in range(-l,l+1) if (l+m)%2==0]).T
    z=sph_harm_y(ell[None,:],np.abs(m)[None,:],theta[:,None],phi[:,None])
    return np.where(m[None,:]>=0,z.real,z.imag)*np.where(m==0,1.,np.sqrt(2.))*np.sqrt(4*np.pi)
def assess(fields,o,pts,L=16,start=.83):
    system=System(fields,o,L)
    with warnings.catch_warnings():
        warnings.simplefilter('error')
        c=system.solve(start)
    if c is None:raise ValueError('did not converge')
    res,jac=system.residual(c,True); ev=np.linalg.eigvals(jac)
    first=ev[np.argmin(ev.real)]
    dense=System(fields,o,L,N=2*L+5,offset=.63)
    main,check=dense.measure(c),dense.measure(c,True)
    delta=pts-o;rr=np.linalg.norm(delta,axis=1)
    theta=np.arccos(delta[:,2]/rr)
    phi=np.arctan2(delta[:,1],delta[:,0])
    clearance=float(np.min(values(theta,phi,L)@c-rr))
    return dict(area=main['area'],rms=main['rms'],max=main['max'],rMin=main['rMin'],rMax=main['rMax'],
                margin=clearance,checkRms=check['rms'],checkMax=check['max'],checkArea=check['area'],
                lowMode=float(np.linalg.norm(res)),eigenMin=float(first.real),eigenIm=float(first.imag),
                crossesLevel=bool(main['support']>fields.edge-.5*fields.h)),c
def choose(fields,o,pts,L):
    # Initial-radius scans do not prove that this branch is outermost.
    failed=[]
    for radius in (.83,1.08,.68):
        try:
            m,c=assess(fields,o,pts,L,radius)
        except (ArithmeticError,ValueError,np.linalg.LinAlgError,Warning) as e:
            failed.append(str(e)); continue
        if m['margin']<=0 or m['eigenMin']<=0 or abs(m['eigenIm'])>1.e-6:
            failed.append('failed common or branch check');continue
        if m['rms']>.02 or m['checkRms']>.08:
            failed.append('RMS gate');continue
        return m,c,radius
    raise ValueError('; '.join(failed))
def compact(a,nd=8):return np.round(a,nd).tolist()
def dump(args):
    src=args.source
    raw=sorted((src/'bin').glob('binary.z4c.*.bin'))
    if not raw:raise SystemExit('No input slices')
    result=dict(nTheta=24,nPhi=48,L=args.degree,method='common-MOTS candidate',
                areaUnit='M^2',radiusUnit='M',thetaUnit='1/M',frames=[],rejected=[])
    audit=[]
    for i in range(args.first,1+(args.last if args.last is not None else len(raw)-1)):
        f,o,pts=read_slice(src,i)
        result['spacing']=round(f.h,8)
        result['edge']=round(f.edge,8)
        entry=dict(i=i,t=round(f.time,8),center=compact(o))
        meta=dict(**entry,points=compact(pts,10),hash=hashlib.sha256((src/'bin'/f'binary.z4c.{i:05d}.bin').read_bytes()).hexdigest())
        try:
            measures,c,radius=choose(f,o,pts,args.degree)
        except ValueError as e:
            result['rejected'].append(dict(i=i,t=entry['t']))
            audit.append(dict(**meta,error=str(e)))
            print(i,entry['t'],'rejected',str(e),flush=True)
            continue
        metrics={k:round(v,9) if isinstance(v,float) else v for k,v in measures.items()}
        rr=visual_basis(args.degree)@c
        result['frames'].append(dict(**entry,**metrics,r=compact(rr,6)))
        audit.append(dict(**meta,**measures,seed=radius,c=compact(c,15)))
        print(i,entry['t'],*(round(measures[k],6) for k in ('area','rms','max','checkRms','eigenMin')),measures['crossesLevel'],flush=True)
    args.out.write_text(json.dumps(result,allow_nan=False,separators=(',',':'))+'\n')
    args.out.with_suffix('.audit.json').write_text(json.dumps(audit,allow_nan=False,indent=1)+'\n')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path,help='directory containing bin/ and binary.co_*.txt')
    p.add_argument('out',type=Path,help='output .json, with detailed raw coefficients in .audit.json')
    p.add_argument('--first',type=int,default=18)
    p.add_argument('--last',type=int)
    p.add_argument('--degree',type=int,default=16)
    args=p.parse_args()
    if not 2<=args.degree<=20:raise SystemExit('degree must be between 2 and 20')
    dump(args)
