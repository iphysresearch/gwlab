"""Flat, isotropic Schwarzschild and spinning Kerr-Schild analytic checks."""
import sys, json, time, hashlib, os
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parent
source=root/'curvature.py'
sys.path.insert(0,str(source.parent))
from curvature import curvature
result={'file':'curvature.py','sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'numpy':np.__version__}
def cov(g):
 return np.stack([g[...,a,b] for a,b in ((0,0),(0,1),(0,2),(1,1),(1,2),(2,2))])
def maxabs(x):return float(abs(x).max())
def flat():
 g=np.zeros((6,17,18,19))
 g[0]=g[3]=g[5]=1
 res=curvature(g,np.zeros_like(g),.2)
 assert all(not np.count_nonzero(a) for a in res.values())
 # nontrivial extrinsic curvature, nonvacuum trace residual = 6
 res=curvature(g,g,.2)
 assert np.all(res['H']==6) and np.all(res['E2']==0) and np.all(res['B2']==0)
 x=np.arange(19)*.2
 k=g*x
 res=curvature(g,k,.2)
 # M_i = -2 dx_i for K_ij=x delta_ij
 assert maxabs(res['momentum']-2)<1e-12 and maxabs(res['absKP'])<1e-24
 result['flat']={'maxError':0,'nonVacuumTrace':6,'momentumNorm':2}
def mesh(n):
 h=2/n
 z,y,x=np.meshgrid(np.linspace(-1,1,n+1),np.linspace(-1,1,n+1),np.linspace(-1,1,n+1),indexing='ij')
 return np.stack([x+3.0,y+1.1,z+.8],axis=-1),h
def iso(n):
 p,h=mesh(n)
 r=np.linalg.norm(p,axis=-1)
 psi=1+.5/r
 g=cov(psi[...,None,None]**4*np.eye(3))
 ref=48/(r*psi**2)**6
 res=curvature(g,np.zeros_like(g),h)
 return verify('Schwarzschild',h,res,ref)
def kerr(p,a):
 x,y,z=p[...,0],p[...,1],p[...,2]
 rho=x*x+y*y+z*z-a*a
 r=np.sqrt(.5*(rho+np.sqrt(rho*rho+4*a*a*z*z)))
 F=2*r**3/(r**4+a*a*z*z)
 l=np.stack([(r*x+a*y)/(r*r+a*a),(r*y-a*x)/(r*r+a*a),z/r],axis=-1)
 g=np.eye(3)+F[...,None,None]*l[...,None,:]*l[...,:,None]
 shift=F[...,None]*l
 lapse=1/np.sqrt(1+F)
 return g,shift,lapse,r
def spin(n,a=.71,change=False):
 p,h=mesh(n)
 S=np.array([[1.0,.1,.15],[-.21,.95,.0],[.04,.05,1.1]]) if change else np.eye(3)
 p=np.einsum('ij,...j->...i',S,p)
 g,shift,lapse,r=kerr(p,a)
 # Derivatives by complex step, independent of production FD stencils.
 dg=[];db=[];step=1e-28
 for e in np.eye(3):
  u,v,*_=kerr(p+1j*step*e,a)
  dg.append(u.imag/step)
  db.append(v.imag/step)
 d=np.stack(dg,axis=-3);b=np.stack(db,axis=-2)
 # d_ijk = d_i g_jk, b_ij = d_i shift_j
 L=.5*(d+np.swapaxes(d,-3,-2)-np.moveaxis(d,-3,-1))
 raised=np.einsum('...kl,...l->...k',np.linalg.inv(g),shift)
 k=(.5*(b+np.swapaxes(b,-2,-1))-np.einsum('...ijl,...l->...ij',L,raised))/lapse[...,None,None]
 if change:
  g=S.T@g@S;k=S.T@k@S
 res=curvature(cov(g),cov(k),h)
 ref=48/(r+1j*a*p[...,2]/r)**6
 return verify('Kerr',h,res,ref)
def verify(name,h,res,ref):
 mask=np.s_[2:-2,2:-2,2:-2]
 scale=maxabs(ref[mask])
 r={'case':name,'h':h,'H':maxabs(res['H'][mask]),'momentum':maxabs(res['momentum'][mask]),'absolute_modulus_error_over_peak':maxabs(res['absKP'][mask]-abs(ref[mask]))/scale,'K_error_over_peak':maxabs(res['Kretschmann'][mask]-ref.real[mask])/scale,'P_plus_error_over_peak':maxabs(res['Pontryagin'][mask]-ref.imag[mask])/scale,'P_minus_error_over_peak':maxabs(res['Pontryagin'][mask]+ref.imag[mask])/scale}
 pad=(len(ref)-1)//6;roi=np.s_[pad:-pad,pad:-pad,pad:-pad]
 r['fixed_box_absKP_max_error_over_peak']=maxabs(res['absKP'][roi]-abs(ref[roi]))/maxabs(ref[roi])
 r['fixed_box_absKP_L2_error']=float(np.linalg.norm(res['absKP'][roi]-abs(ref[roi]))/np.linalg.norm(ref[roi]))
 return r
flat()
for k,fn in [('isotropic',iso),('schwarzschildKs',lambda n:spin(n,0)),('spinningKs',spin),('rotatedSkewKs',lambda n:spin(n,change=True))]:
 rows=result[k]=[fn(n) for n in [12,24,48]]
 errs=[r['fixed_box_absKP_L2_error'] for r in rows]
 rows[-1]['convergence_order']=float(np.log2(errs[-2]/errs[-1]))
 print(k,rows[-1],flush=True)
 assert rows[-1]['convergence_order']>3.7
 assert max(rows[-1][key] for key in ['absolute_modulus_error_over_peak','K_error_over_peak','P_plus_error_over_peak','H','momentum']) < 1.5e-5
 assert errs[0]>errs[1]>errs[2]
 for key in ['H','momentum','K_error_over_peak','absolute_modulus_error_over_peak']:print(key,[r[key] for r in rows])
size=70
g=np.zeros((6,size,size,size));g[0]=g[3]=g[5]=1;g[1]=.01
k=g.copy()*.14
elapsed=[]
for t in range(4):
 t=time.perf_counter();a=curvature(g,k,.25);elapsed.append(time.perf_counter()-t)
result['benchmark_70_cube_s']=elapsed
print('70^3',elapsed)
result['ok']=True
(root/'curvature-audit.json').write_text(json.dumps(result,indent=2)+'\n')
