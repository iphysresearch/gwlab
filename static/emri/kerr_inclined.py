"""First-order, nonresonant adiabatic Kerr tracks and radiative harmonics.

Requires numpy, scipy and pybhpt==1.1.1. Run outside the browser.
python3 kerr_inclined.py --a .7 --p 9 --e .22 --x .7 --workers 4 --work cache --output inclined.json
The inclination parameter x is signed sin(theta_min). The viewing polar angle
is separate and fixed in each radiation table. Source phases initially zero.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
import hashlib
import json
import math
from pathlib import Path
import time

import numpy as np
from numpy.polynomial import chebyshev as ch
from pybhpt.geo import KerrGeodesic
from pybhpt.flux import FluxMode
from pybhpt.teuk import TeukolskyMode
from pybhpt.swsh import SpinWeightedSpheroidalHarmonic as S

T_SUN = 1.3271244e20/299792458**3
D = 86400.


def geodesic(a, y, N):
    p, e, x = y
    if not (.03 <= a <= .95 and 5 <= p <= 22 and .025 <= e <= .5 and .15 <= abs(x) <= .99):
        raise ValueError('Orbit outside configured domain')
    g = KerrGeodesic(a, p, e, x, N)
    if not (np.isfinite(g.frequencies).all() and g.radialroots[1] > g.radialroots[2]+.3 and
            min(g.frequencies[:2]) > 0 and g.frequencies[2]*x > 0 and
            abs(g.radialroots[1] - p/(1+e)) < 1e-8):
        raise ValueError('Require a stable, bound geodesic away from plunge')
    return g


def rates(a, y, flux):
    # Fourth-order centered Jacobian of (specific E, Lz, Q) w.r.t. (p,e,x).
    def inv(v):
        return np.asarray(KerrGeodesic(a, *v, 128).orbitalconstants)
    h = 1.e-4
    J = np.column_stack([(inv(y-2*dv)-8*inv(y-dv)+8*inv(y+dv)-inv(y+2*dv))/(12*h)
                         for dv in np.eye(3)*h])
    return np.linalg.solve(J, -flux)


def half(L, K, R):
    for m in range(L+1):
        for k in range(-K, K+1):
            for n in range(-R, R+1):
                if (m, k, n) > (0, 0, 0):
                    yield m, k, n


def flux_at(args):
    a, y, N, cut, work = args
    code = hashlib.sha256(repr((a, y.tolist(), N, cut)).encode()).hexdigest()
    file = work/(code + '.npy')
    if file.exists():
        return np.load(file)
    g = geodesic(a, y, N)
    total = np.zeros(3)
    L = cut[0]
    for m,k,n in half(*cut):
        if abs(np.dot(g.frequencies,[n,k,m])) < 1.e-14:
            continue
        for l in range(max(2, m), L+1):
            mode = TeukolskyMode(-2,l,m,k,n,g)
            mode.solve(g)
            # Include the horizon and infinity. The partner contributes equally.
            total += 2*np.array(FluxMode(g, mode).totalfluxes)
    dy = rates(a,y,total)
    if not np.isfinite(dy).all() or not total[0]>0 or dy[0]>=0:
        raise ValueError('Nonphysical flux')
    r = np.r_[dy,total]
    np.save(file,r)
    return r


def integral(v):
    c = ch.chebint(v,axis=0)
    c[0] -= ch.chebval(-1,c)
    return c


def fit(u, values):
    shape = values.shape
    return ch.chebfit(u,values.reshape(len(u),-1),len(u)-1).reshape(shape)


def track(pool, o):
    # Picard iteration in slow time (mu/M)*t/M. Cluster knots towards the
    # endpoints, integrate the Chebyshev interpolant instead of interpolating h.
    u = -np.cos(np.pi*np.arange(o.nodes)/(o.nodes-1))
    y0 = np.asarray([o.p,o.e,o.x])
    span = (o.days*D+2*o.pad)*o.mu/(T_SUN*o.mass**2)
    # Input parameters refer to time zero, not the start of the guard.
    start = 2*o.pad/(o.days*D+2*o.pad)-1
    def values(y,cut):
        jobs = [(o.a,z,o.N,cut,o.work) for z in y]
        return np.array(list(pool.map(flux_at,jobs)))
    def step(r):
        c = integral(fit(u,r[:,:3]))*(span/2)
        return y0 + ch.chebval(u,c).T-ch.chebval(start,c)
    cut = (o.L,o.K,o.R)
    y = np.tile(y0,(len(u),1))
    history = []
    for it in range(16):
        trunc = (4,5,8) if it<2 else cut
        if it==0:
            r = np.repeat(values(y[:1],trunc),len(u),axis=0)
        else:
            r = values(y,trunc)
        new = step(r)
        residual = float(np.max(np.abs(new-y)))
        history.append(residual)
        print('iterate',it,cut,residual,new[-1],time.strftime('%H:%M:%S'),flush=True)
        if it>=3 and residual<5.e-10:
            np.savez(o.work/'solution.npz', u=u,y=y,r=r,history=history)
            return u,y,r,history
        y = new
    raise ValueError('Nonconvergence. Reduce duration or mass ratio.')


def radiation(args):
    a, y, N, cut, view, both = args
    g = geodesic(a, y, N)
    omega = g.frequencies
    theta = np.array([np.deg2rad(view)])
    modes = []
    for m,k,n in half(*cut):
        pair = np.zeros(2,complex)
        w = np.dot(omega,[n,k,m])
        if abs(w)>1.e-14:
            for l in range(max(2,m),cut[0]+1):
                mode=TeukolskyMode(-2,l,m,k,n,g)
                mode.solve(g)
                z=-2*mode.amplitude('Up')/w**2
                if both:
                    negative=TeukolskyMode(-2,l,-m,-k,-n,g)
                    negative.solve(g)
                    v=-2*negative.amplitude('Up')/w**2
                else:
                    v=(-1)**(l+k)*z.conjugate()
                pair[0]+=z*S(-2,l,m,a*w)(theta)[0]
                pair[1]+=v*S(-2,l,-m,-a*w)(theta)[0]
        modes.append(pair)
    return np.asarray(modes)


def motion(g):
    # Integrals of the periodic Mino-time contributions to BL time, phases
    # and azimuth. Keep the declining tail up to the solver's own precision.
    def table(r):
        j = np.arange(1,min(len(r),65))
        return (r[j]/j).tolist()
    return [table(r) for r in (g.timeradialfourier,g.timepolarfourier,g.radialfourier,
                               g.polarfourier,g.azimuthalradialfourier,g.azimuthalpolarfourier)]


def assemble(o,pool,u,y,r,history):
    cut = o.L,o.K,o.R
    geo=[geodesic(o.a,z,o.N) for z in y]
    omega=fit(u, np.array([g.frequencies for g in geo]))
    angles=[motion(g) for g in geo]
    def spectral(list_of_terms):
        z = np.zeros((len(u),max(map(len,list_of_terms))))
        for j,row in enumerate(list_of_terms):
            z[j,:len(row)] = row
        return fit(u,z).T.tolist()
    orbit=[spectral(terms) for terms in zip(*angles)]
    print('radiation', cut, flush=True)
    jobs=[(o.a,z,o.N,cut,o.view,False) for z in y]
    values=np.array(list(pool.map(radiation,jobs)))
    if not np.isfinite(values).all():
        raise ValueError('Nonfinite Teukolsky amplitudes')
    # Discard pairs only if both signs are tiny at every node. Record the
    # maximum of the sum of dropped amplitudes at the knots.
    mask = np.max(abs(values),axis=(0,2))>=1.e-8
    dropped=float(abs(values[:,~mask]).sum(axis=(1,2)).max())
    abc=fit(u,values[:,mask])
    keys=np.asarray(list(half(*cut)))[mask]
    modes=[]
    for (m,k,n),coeff in zip(keys.tolist(),abc.transpose(1,0,2)):
        A,B=coeff.T
        modes.append([m,k,n,*[(z).tolist() for z in (A.real+B.real,A.imag-B.imag,-A.imag-B.imag,A.real-B.real)]])
    out=dict(schema='gwlab-kerr-inclined/1',code='pybhpt 1.1.1',a=o.a,p=o.p,e=o.e,x=o.x,
             mass=o.mass,mu=o.mu,days=o.days,pad=o.pad,view=o.view,N=o.N,nodes=o.nodes,
             cut=cut,drop=dropped,residual=history[-1],elements=fit(u,y).T.tolist(),omega=omega.T.tolist(),
             rates=fit(u,r[:,:3]).T.tolist(),orbit=orbit,modes=modes)
    o.output.write_text(json.dumps(out,allow_nan=False,separators=(',',':'))+'\n')
    print('saved',o.output,len(modes),dropped,hashlib.sha256(o.output.read_bytes()).hexdigest(),flush=True)


if __name__=='__main__':
    p = argparse.ArgumentParser(description=__doc__)
    for key,value in [('a',.7),('p',9.),('e',.22),('x',.7),('mass',1.e6),('mu',10.),
                      ('days',90.),('view',43.),('pad',2048.),('nodes',9),('workers',2),
                      ('N',256),('L',7),('K',11),('R',16)]:
        p.add_argument('--'+key, type=type(value), default=value)
    p.add_argument('--work',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    o=p.parse_args()
    o.work.mkdir(exist_ok=True,parents=True)
    geodesic(o.a,[o.p,o.e,o.x],o.N)
    if not (1<=o.days<=180 and 2e5<=o.mass<=5e6 and 1<=o.mu<=30 and 2<=o.view<=178 and
            5<=o.nodes<=21 and o.pad==2048 and o.N in (256,512,1024) and 4<=o.L<=10 and
            4<=o.K<=20 and 8<=o.R<=40):
        raise ValueError('Invalid duration, masses, viewing angle or truncation')
    with ProcessPoolExecutor(o.workers) as pool:
        u,y,r,history=track(pool,o)
        assemble(o,pool,u,y,r,history)
