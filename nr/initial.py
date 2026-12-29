"""Bowen-York CTT vacuum binary, free-space Poisson integral via padded FFT.
Units = sum of initial internal ADM end masses. An independent short plunge.
"""
import json, numpy as np
from scipy.fft import rfftn, irfftn, fftfreq
from scipy.ndimage import map_coordinates
from pathlib import Path
N=160; h=.06
bodies=np.array([[1.26,-.078,.103,.33*.55**2],[-1.54,.078,-.103,-.44*.45**2]])
m=np.array([.55,.45]);bare=np.array([.49,.39])
a=fftfreq(2*N,1/(2*N))*h
z,y,x=np.ix_(a,a,a)
r=np.sqrt(x*x+y*y+z*z)
# Cell-averaged 1/r at the source of the Green kernel.
r[0,0,0]=h/2.38007736
kernel=rfftn((h**3/(32*np.pi))/r,workers=8)
del r
q=np.arange(-N//2,N//2)*h
z,y,x=np.ix_(q,q,q)
phi=[];A=np.zeros((6,N,N,N))
for cx,px,py,S in bodies:
 R=np.maximum(np.sqrt((x-cx)**2+y*y+z*z),1e-10)
 n=[(x-cx)/R,y/R,z/R]
 P=[px,py,0];B=[-S*n[1],S*n[0],0];dot=P[0]*n[0]+P[1]*n[1]
 for a,(i,j) in enumerate([(0,0),(0,1),(0,2),(1,1),(1,2),(2,2)]):
  A[a]+=1.5/R**2*(P[i]*n[j]+P[j]*n[i]-((i==j)-n[i]*n[j])*dot)+3/R**3*(B[i]*n[j]+B[j]*n[i])
 phi.append(.5/R)
A2=np.einsum('i...,i...,i->...',A,A,[1,2,2,1,2,1]);del A
s=np.s_[N//2:N*3//2,N//2:N*3//2,N//2:N*3//2]
u=0.;buf=np.zeros((N*2,)*3)
for k in range(30):
 buf[s]=A2*(1+bare[0]*phi[0]+bare[1]*phi[1]+u)**-7
 res=irfftn(rfftn(buf,workers=8)*kernel,workers=8)
 new=res[s]
 U=map_coordinates(new,(np.repeat(N/2,2),np.repeat(N/2,2),N/2+bodies[:,0]/h),order=3)
 mass=bare*(1+U+bare[::-1]/(2*(bodies[0,0]-bodies[1,0])))
 err=float(max(abs(new-u).max(),abs(mass-m).max()))
 print(k,err,mass,flush=True)
 if err<2e-8:break
 bare+=.85*(m-mass);u=.85*new+.15*u
assert err<2e-7
charge=buf.sum()*h**3/(32*np.pi)
p=dict(bodies=bodies.tolist(),bare=bare.tolist(),target=m.tolist(),mass=mass.tolist(),error=err,charge=charge,ADM_truncated=bare.sum()+2*charge,N=N,h=h)
Path('initial.json').write_text(json.dumps(p,indent=2))
with open('correction.bin','wb') as f:
 np.r_[h,charge,bare,bodies.ravel()].astype('f8').tofile(f)
 res.tofile(f)
