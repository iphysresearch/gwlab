"""Independent numerical fixtures for GWLab network v3, using mpmath 1.3.
Run python3 tests/network3-reference.py > tmp.json from the project root,
then compare tmp.json to tests/network3-reference.json. No online input.
"""
import json
import os
from functools import lru_cache
from mpmath import mp

mp.dps = int(os.environ.get("NETWORK_DIGITS", 60))
step = mp.mpf(os.environ.get("NETWORK_STEP", "1e-15"))
AU, C = 149597870700, 299792458
year = 31557600
deg = mp.pi / 180
sqrt3 = mp.sqrt(3)
sin, cos, dot = mp.sin, mp.cos, mp.fdot
omega = mp.sqrt(mp.mpf("3.986004418e14")/10**24)
phi, theta = mp.mpf("120.5")*deg, mp.mpf("-4.7")*deg
length = dict(taiji=3*10**9, lisa=25*10**8, tianqin=sqrt3*10**8)


def position(det, n, t):
    # Direct local rotating frame rather than a Cartesian harmonic expansion.
    a = t*2*mp.pi/year + dict(taiji=20, lisa=-20, tianqin=0)[det]*deg
    x, y = cos(a), sin(a)
    beta = (n-1)*2*mp.pi/3
    if det == "tianqin":
        r = omega*t + beta
        u, v = cos(r), sin(r)
        dr = (-sin(phi)*u - sin(theta)*cos(phi)*v,
              cos(phi)*u - sin(theta)*sin(phi)*v, cos(theta)*v)
    else:
        u, v = cos(a-beta), sin(a-beta)
        dr = (-x*u/2 - y*v, -y*u/2 + x*v, -sqrt3*u/2)
    return tuple(AU*f + length[det]*d/sqrt3 for f, d in zip((x,y,0),dr))


def case(det, time, settings):
    # Reference calculation uses arbitrary precision and complex-step
    # differentiation of the accumulated PHASE on each optical path.
    s = {k:mp.mpf(str(v)) for k,v in settings.items()}
    a, b, u = s["lon"]*deg, s["lat"]*deg, s["psi"]*deg
    k = (-cos(a)*cos(b), -sin(a)*cos(b), -sin(b))
    north = (-sin(b)*cos(a), -sin(b)*sin(a), cos(b))
    east = (-sin(a), cos(a), 0)
    p = tuple(cos(u)*x+sin(u)*y for x,y in zip(north,east))
    q = tuple(cos(u)*y-sin(u)*x for x,y in zip(north,east))
    c = cos(s["inclination"]*deg)
    w, phase = 2*mp.pi*s["frequency"], s["phase"]*deg
    # Keep the perturbation tiny even when settings change. Solve for
    # its effect on retarded emission time by *implicit* iteration.
    scale = mp.mpf('1e-22')
    gain = s['amplitude']/scale
    t = mp.mpf(str(time)) + mp.j*step

    @lru_cache(None)
    def leg(i,j,r):
        receiver = position(det,j,r)

        def chord(dt):
            return tuple(x-y for x,y in zip(receiver,position(det,i,r-dt)))

        def null(dt):
            v = chord(dt)
            return mp.sqrt(dot(v,v))/C  # no complex conjugation

        tau = length[det]/C
        for _ in range(14):
            tau = null(tau)
        d = chord(tau)
        n = tuple(m/(tau*C) for m in d)
        nu, nv = dot(n,p), dot(n,q)
        a1, a2 = (nu**2-nv**2)*(1+c*c)/2, 2*nu*nv*c
        def primitive(evt):
            h = w*evt + phase
            return (a1*sin(h)-a2*cos(h))/w
        right = r - dot(k,receiver)/C
        left = r - tau - dot(k,position(det,i,r-tau))/C
        extra = scale*(primitive(right)-primitive(left))/(2*(1-dot(k,n)))
        perturbed = tau
        for _ in range(9):
            perturbed = null(perturbed) + extra
        return tau, (tau-perturbed)*gain

    data = {}
    for center in (1,2,3):
        a,b = {1:(2,3),2:(3,1),3:(1,2)}[center]
        for other in (a,b):
            tau,ph = leg(other,center,t)
            name = str(other)+str(center)
            data[name] = mp.im(ph)/step
            data['tau'+name] = mp.re(tau)
        def delayed(sequence):
            phase = 0
            reception = t
            for h in sequence:
                for i,j in [(h,center),(center,h)]:
                    tau,ph = leg(i,j,reception)
                    phase += ph
                    reception -= tau
            return phase
        data['XYZ'[center-1]] = mp.im(delayed([a,b,b,a])-delayed([b,a,a,b]))/step
    x,y,z = [data[key] for key in 'XYZ']
    data.update(A=(z-x)/mp.sqrt(2),E=(x+z-2*y)/mp.sqrt(6),T=(x+y+z)/sqrt3)
    return {key:float(value) for key,value in data.items()}


probes = [
    (0, .003, 1e-21, 120, 30, 20, 45, 0),
    (3457890.125, .0203, 4.3e-22, 11.32, -55, 121.5, 12, -17),
    (15973043, .00047, 2.7e-21, 120.5, -4.7, 56, 153, 66),
    (31557600, .076, 6e-22, 197, 71, 112, 90, 23)
]

if __name__ == '__main__':
    fixtures = []
    for time, *params in probes:
        s = dict(zip('frequency amplitude lon lat psi inclination phase'.split(),params))
        fixtures.append(dict(time=time,source=s,results={d:case(d,time,s) for d in length}))
    print(json.dumps(fixtures, indent=2))
