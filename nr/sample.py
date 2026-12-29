"""Sample a GWLab Z4c dump on z >= 0, retaining the equatorial plane.

All lengths in initial total mass M. Input is the fixed, nested, cell-centred
AthenaK mesh described by input25.py. Differentiate on each native level, never
on the packed data. Reconstruct missing cells and two ghost zones from adjacent
levels using tensor-product cubic interpolation of conformal variables. This
cannot recover the evolution code's own ghost values exactly. Constraint
diagnostics therefore include extraction as well as evolution errors.
"""
import numpy as np
from curvature import curvature

_NAMES = ('chi gxx gxy gxz gyy gyz gzz Khat Axx Axy Axz Ayy Ayz Azz '
          'Gamx Gamy Gamz Theta alpha betax betay betaz').split()
_ALPHA = .27
_MASK = -20.

def _read(path):
    with open(path,'rb') as f:
        if f.readline().strip() != b'Athena binary output version=1.1':
            raise ValueError('Expected binary AthenaK 1.1')
        def value():
            return f.readline().strip().split(b'=')[-1]
        count=int(value())
        header=dict(line.strip().split(b'=') for line in
                    (f.readline() for _ in range(count-1)))
        nf=int(value())
        names=f.readline().decode().split()[1:]
        if nf!=22 or names!=['z4c_'+name for name in _NAMES]:
            raise ValueError('Expected Z4c output fields, in native order')
        params=f.read(int(value())).decode()
        if 'chi_psi_power=-4' not in ''.join(params.split()):
            raise ValueError('Expected chi = psi^(-4)')
        ds,vs=int(header[b'size of location']),int(header[b'size of variable'])
        if ds not in (4,8) or vs not in (4,8):
            raise ValueError('Unsupported precision')
        dt=np.dtype([('ijk','<i4',6),('logical','<i4',4),('bounds',f'<f{ds}',6),
                     ('v',f'<f{vs}',(nf,8,8,8))])
        b=np.fromfile(f,dt)
        if len(b)!=288 or f.read(1) or not np.all(b['ijk'][:,1::2]-b['ijk'][:,::2]==7):
            raise ValueError('Incomplete dump or unexpected meshblock shape')
        return b, float(header[b'time']), int(header[b'cycle'])

def _cubic(v,p):
    """Separable four-point Lagrange interpolation at cell indices p."""
    i=np.clip(np.floor(p).astype(int)-1,0,v.shape[-1]-4)
    t=p-i
    weights=(-(t-1)*(t-2)*(t-3)/6,t*(t-2)*(t-3)/2,
             -t*(t-1)*(t-3)/2,t*(t-1)*(t-2)/6)
    for axis in (1,2,3):
        shape=[1]*4
        shape[axis]=len(i)
        v=sum(np.take(v,i+j,axis)*w.reshape(shape) for j,w in enumerate(weights))
    return v

def _levels(b):
    levels={}
    for lev in (4,3,2,1):
        h=1.6/2**lev
        here=b[b['logical'][:,3]==lev]
        v=np.full((22,32,32,32),np.nan)
        if lev<4:
            v[:,8:24,8:24,8:24]=_cubic(levels[lev+1],.5+2*np.arange(16))
        lower=here['bounds'][:,::2]
        ijk=np.rint((lower+16*h)/(8*h)).astype(int)
        if (not np.allclose((ijk*8-16)*h,lower)
                or not np.allclose(here['bounds'][:,1::2]-lower,8*h)
                or np.any((ijk<0)|(ijk>=4))):
            raise ValueError('Unexpected nested mesh geometry')
        for (x,y,z),sub in zip(ijk*8,here['v']):
            if np.isfinite(v[0,z,y,x]):
                raise ValueError('Repeated mesh block')
            v[:,z:z+8,y:y+8,x:x+8]=sub
        if not np.isfinite(v).all() or np.any(here['v'][:,0]<=0):
            raise ValueError('Bad Z4c data or block coverage')
        # Only restricted inner cells can overshoot the puncture floor.
        # These lie inside the finer level, not in the returned coarse shell.
        v[0]=np.maximum(v[0],1.e-6)
        levels[lev]=v
    return levels

def _inverse(g):
    a,b,c,d,e,f=g
    adj=np.stack((d*f-e*e,c*e-b*f,b*e-c*d,a*f-c*c,b*c-a*e,a*d-b*b))
    det=a*adj[0]+b*adj[1]+c*adj[2]
    if np.any((det<=0)|(a<=0)|(adj[5]<=0)):
        raise ValueError('Spatial metric is not positive definite')
    return adj/det

def _linear(v,p):
    """Trilinear interpolation of all fields using identical weights."""
    ijk=np.floor(p).astype(int)
    t=p-ijk
    if np.min(ijk)<2 or np.max(ijk)>v.shape[-1]-4:
        raise ValueError('Insufficient support for centered stencils')
    out=0.
    for off in np.ndindex(2,2,2):
        d=np.array(off)[:,None]
        z,y,x=ijk+d
        out=out+v[:,z,y,x]*np.prod(np.where(d,t,1.-t),axis=0)
    return out

def sample(path):
    """Return float64 (11,21,41,41), z=0:6, x,y=-6:6, h=.3, plus diagnostics.

    Fields are alpha, beta^x,y,z, gamma^xx,xy,xz,yy,yz,zz, log10(M^4 |K+iP|).
    The last channel is -20 when a contributing native cell has alpha < .27,
    the invariant is zero, or support is missing. This is a coordinate mask,
    not a horizon finder. The grid and its mirrored half share z=0.
    """
    b,time,cycle=_read(path)
    levels=_levels(b)
    pos=(np.indices((21,41,41)).reshape(3,-1)-np.array([[0],[20],[20]]))*.3
    u=np.max(abs(pos),axis=0)
    out=np.full((15,len(u)),np.nan)
    for lev in (4,3,2):
        h=1.6/2**lev
        sel=(u<=15.5*h)&np.isnan(out[0])
        # In coarse cell indices: coarse midpoint 15.5, fine midpoint 17.5.
        v=_cubic(levels[lev-1],15.5+.5*(np.arange(36)-17.5))
        v[:,2:-2,2:-2,2:-2]=levels[lev]
        if np.any(v[0]<=0):
            raise ValueError('Nonpositive chi at coarse-fine interface')
        g=v[1:7]/v[0]
        k=v[8:14]/v[0]+(v[7]+2*v[17])*g/3
        c=curvature(g,k,h)
        support=(v[18]>=_ALPHA)&(c['absKP']>0)
        log=np.log10(c['absKP'],out=np.zeros_like(c['absKP']),where=support)
        fields=np.concatenate((v[18:22],_inverse(g),np.stack((
            log,support,abs(c['H']),c['Hrel'],c['momentum']))))
        out[:,sel]=_linear(fields,pos[:,sel]/h+17.5)
    if not np.isfinite(out).all():
        raise ValueError('Missing metric support')
    valid=(out[11]>1.-1e-10)&(out[0]>=_ALPHA)
    out[10,~valid]=_MASK
    ext=(out[0]>=.5)&valid
    if not np.any(ext):
        raise ValueError('No exterior points')
    diag=dict(time=time,cycle=cycle,minAlpha=float(out[0].min()),
              maxAlpha=float(out[0].max()),masked=int((~valid).sum()),
              exterior=int(ext.sum()),maxLogKP=float(out[10,valid].max()))
    for key,values in zip(('H','Hrel','momentum'),out[12:]):
        for label,q in [('median',.5),('p90',.9),('p99',.99)]:
            diag[key+'_'+label]=float(np.quantile(values[ext],q))
    a=out[:11].reshape(11,21,41,41)
    odd=[3,6,8]
    diag['planeOddMax']=float(np.abs(a[odd,0]).max())
    a[odd,0]=0.
    return a,diag
