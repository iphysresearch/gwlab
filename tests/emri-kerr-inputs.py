"""Build two public NR28 data products using NumPy, scipy, h5py and pybhpt 1.1.1.
python3 tests/emri-kerr-inputs.py /path/to/KerrEccEqFluxData.h5 /tmp/products
FEW V2 original https://zenodo.org/records/15624459 (MIT, see static/emri/FEW-LICENSE.txt)
Truncated Teukolsky snapshot https://pybhpt.readthedocs.io/en/latest/notebooks/waveform.html
"""
from pathlib import Path
from hashlib import sha256
import sys,json
import numpy as np
import h5py
from scipy.interpolate import make_interp_spline
from pybhpt.geo import KerrGeodesic
from pybhpt.teuk import TeukolskyMode
from pybhpt.swsh import SpinWeightedSpheroidalHarmonic as S

def flux(f):
    assert sha256(f.read_bytes()).hexdigest()=='db332e617223a650eb9f890c610e928afd095edea1454b544ad06651c03a5014'
    with h5py.File(f) as h:
        for key in ('regionA','regionB'):
            g=h[key]
            vals=np.stack([g['Edot'][...],g['Ldot'][...]],axis=-1)
            u,w,z=np.meshgrid(*(np.linspace(0,1,n) for n in vals.shape[:3]),indexing='ij')
            a=1-(.1+z*(np.cbrt(1.999)-.1))**3
            e=w*(.25+.65*np.sqrt(z+(1-z)*u*u)) if key=='regionA' else w*.9
            lower,upper=1+e,12.
            for i in range(53):
                p=.5*(lower+upper)
                smaller=p*(6+2*e-p)-8*a*np.sqrt((1+e)*p)+a*a*(3+2*e-e*e)>0
                lower=np.where(smaller,p,lower);upper=np.where(smaller,upper,p)
            if key=='regionA': p=p+.001+9*np.expm1(u*u*np.log(2))
            else: p=p+((1-u)/3+u/np.sqrt(200-p))**-2
            pn=6.4*(1-e*e)**1.5
            vals[...,0]/=pn*p**-5*(1+73/24*e*e+37/96*e**4)
            vals[...,1]/=pn*p**-3.5*(1+7/8*e*e)
            for i,n in enumerate(vals.shape[:3]):
                coeff=make_interp_spline(np.arange(n),vals,axis=i).c
                vals=np.moveaxis(coeff,0,i)
            assert np.isfinite(vals).all()
            yield vals.astype('<f4').tobytes()

def perturbation(N,L,Nr,out):
    a,p,e=.7,8,.35
    g=KerrGeodesic(a,p,e,1,N)
    theta=np.pi*(1+np.cos(np.pi*(np.arange(25)+.5)/25))/2
    modes,peak=[],0
    sample=np.linspace(0,6*2*np.pi/g.frequencies[0],205)
    checks=np.zeros((5,len(sample)),dtype=complex)
    for m in range(L+1):
        for n in range(-Nr if m else 1,Nr+1):
            amp=np.zeros((2,len(theta)),dtype=complex)
            for j in range(max(2,m),L+1):
                x=TeukolskyMode(-2,j,m,0,n,g)
                x.solve(g)
                om=x.frequency
                z=-2*x.amplitude('Up')/om**2
                for h in (1,-1):
                    aa=z if h==1 else (-1)**j*np.conj(z)
                    angular=S(-2,j,h*m,h*a*om)
                    amp[int(h<0)]+=aa*angular(theta)
                    checks+=aa*angular(np.radians([0.,27.,42.,90.,180.]))[:,None]*np.exp(-1j*om*h*sample)
            if np.max(np.abs(amp))<1e-11:continue
            coef=np.polynomial.chebyshev.chebfit(theta*2/np.pi-1,amp.T,24).T
            modes.append([m,n,*[[float(f'{v:.14g}') for v in row] for row in [coef[0].real,coef[0].imag,coef[1].real,coef[1].imag]]])
    if out:
        obj=dict(code='pybhpt 1.1.1',a=a,p=p,e=e,N=N,lmax=L,nmax=Nr,omega=g.frequencies.tolist(),modes=modes)
        (out/'teukolsky.json').write_text(json.dumps(obj,separators=(',',':'),allow_nan=False)+'\n')
        v=dict(theta=[0,27,42,90,180],plus=checks.real.tolist(),cross=(-checks.imag).tolist())
        (out/'teuk-check.json').write_text(json.dumps(v,separators=(',',':'),allow_nan=False)+'\n')
    print(N,L,Nr,len(modes),np.max(np.abs(checks)),flush=True)
    return checks

if __name__=='__main__':
    src,dst=map(Path,sys.argv[1:3]);dst.mkdir(exist_ok=True)
    (dst/'kerr-flux.bin').write_bytes(b''.join(flux(src)))
    x=perturbation(512,5,20,dst)
    for args in [(1024,5,20),(512,6,25)]:
        y=perturbation(*args,None)
        print('relative RMS',np.linalg.norm(y-x)/np.linalg.norm(y),flush=True)
