"""Offline flux and orbit checks for GWLab, using NumPy and SciPy.
Use python tests/emri-reference.py > tests/emri-reference.json from the repo root.
This is an independent spline and ODE comparison, not validation against FEW strain.
"""
import json
from pathlib import Path
import numpy as np
from scipy.special import ellipk, roots_legendre
from scipy.interpolate import RectBivariateSpline
from scipy.integrate import solve_ivp

data=np.loadtxt(Path(__file__).resolve().parents[1]/'static/emri/FluxNewMinusPNScaled_fixed_y_order.dat')
xs,es=map(np.unique,data.T[:2])
grids=[RectBivariateSpline(es,xs,q.reshape(len(es),len(xs))) for q in data.T[2:]]
nodes,weights=roots_legendre(192)
def orbit(p,e):
    # Gauss-Legendre integration of one half-cycle, complete elliptic azimuth.
    u=e*np.cos((nodes+1)*np.pi/2)
    dt=p**2/((1+u)**2*(p-2-2*u)) * np.sqrt(((p-2)**2-4*e**2)/(p-6-2*u))
    period=np.pi*np.sum(weights*dt)
    azimuth=4*np.sqrt(p/(p-6-2*e))*ellipk(-4*e/(p-6-2*e))
    return period,azimuth
def constants(p,e):
    r=p/(1+e)
    L=p/np.sqrt(p-3-e**2)
    return np.array([np.sqrt((1-2/r)*(1+(L/r)**2)),L])
def ode(p,y):
    e=y[0]
    ge,gl=(g.ev(e,np.log(p-2*e-2.1)) for g in grids)
    t,f=orbit(p,e)
    v=(f/t)**(1/3)
    edot=-ge*v**12-32/5*v**10*(1+73/24*e**2+37/96*e**4)/(1-e**2)**3.5
    ldot=-gl*v**9-32/5*v**7*(1+7/8*e**2)/(1-e**2)**2
    A=np.array([constants(p+1e-25j,e),constants(p,e+1e-25j)]).imag.T*1e25
    P,E=np.linalg.solve(A,[edot,ldot])
    return [E/P,1/P]
def end(p,y): return p-6.25-2*y[0]
end.terminal=True
def solve(p,e):
    per,phi=orbit(p,e)
    s=solve_ivp(ode,(p,6.25),[e,0],method="DOP853",events=end,max_step=.05,rtol=2e-11,atol=1e-13)
    assert s.status==1
    return dict(p=p,e=e,period=per,advance=phi,eEnd=s.y[0,-1],slowTime=s.y[1,-1])
print(json.dumps([solve(p,e) for p,e in [(10,.55),(7.75,.61),(22,.41),(25,.05),(7.75,.65),(6.55,.05)]],indent=2))
