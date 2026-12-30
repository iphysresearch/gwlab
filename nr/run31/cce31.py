"""Reanalyse both published superrest CCE HDF5 files on their native knots."""
from pathlib import Path
import hashlib,json,sys
import h5py,numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize_scalar

HERE=Path(__file__).resolve().parent
sha=lambda f: hashlib.sha256(f.read_bytes()).hexdigest()

def integral(z,a,b):
    """Exact for the squared derivative of a cubic spline, up to floating point."""
    e=np.r_[a,z.x[(z.x>a)&(z.x<b)],b]
    x=(e[:-1]+e[1:])/2
    h=np.diff(e)/2
    c=np.sqrt(3./5.)
    return float(sum(np.sum(h*w*abs(z(x+t*h,1))**2) for t,w in
                     [(-c,5/9),(0.,8/9),(c,5/9)])/(16*np.pi))

def analyze(src):
    ref=json.loads((HERE.parent/'study/cce.json').read_text())
    a,b=200.,2369.
    u=np.arange(a,b+.01,.5)
    waves=[];grids=[];peaks=[];integrals=[];mode22=[];inputs=[];test=[]
    for item in ref['series']:
        file=src/item['file']
        digest=sha(file)
        assert digest==item['sha256'] and item['dx']==2/item['nx']
        grids.append(item['nx'])
        energy={}
        with h5py.File(file) as f:
            for l in range(2,6):
                for m in range(-l,l+1):
                    key=f'Y_l{l}_m{m}.dat'
                    t,r,i=f[key][:].T
                    assert t[0]<a and b<t[-1] and np.all(np.diff(t)>0)
                    z=CubicSpline(t,r+1j*i,extrapolate=False)
                    energy[key]=integral(z,a,b)
                    if (l,m)!=(2,2):continue
                    s=z(u)
                    assert len(t)==item['samples']
                    assert max(abs(s-(np.array(item['re'])+1j*np.array(item['im'])))) < 8e-10
                    waves.append(s)
                    p=u[np.argmax(abs(s))]
                    fit=minimize_scalar(lambda x:-abs(z(x)),bounds=(p-.51,p+.51),method='bounded')
                    assert fit.success and abs(fit.x-item['peak'])<5e-5
                    peaks.append(float(fit.x))
                    mode22.append(energy[key])
                    # Independent uniform-grid integral using first differences.
                    trial=np.arange(a,b+.01,.0625)
                    test.append(float(np.sum(abs(np.diff(z(trial)))**2)/.0625/(16*np.pi)))
        integrals.append(sum(energy.values()))
        inputs.append(dict(file=file.name,sha256=digest,dx=item['dx'],samples=item['samples'],
                           modeEnergy=energy))
    low,high=waves
    rel=np.minimum(abs(low)/max(abs(low)),abs(high)/max(abs(high)))
    stop=np.flatnonzero(rel<.01)[0]
    first_weak=float(u[stop])
    low,high,u,rel=(x[:stop] for x in [low,high,u,rel])
    phase=np.unwrap(np.angle(low/high))
    step=np.max(abs(np.diff(phase)))
    assert step < np.pi/2
    offset=float(phase[u<=300].mean())
    drift=phase-offset
    amp=abs(low)/abs(high)-1
    rows=[dict(t=float(t),phase=round(float(p),10),drift=round(float(z),10),
               amplitude=round(float(m),10),support=round(float(v),8))
          for t,p,z,m,v in zip(u,phase,drift,amp,rel)]
    clean=(u>=300)&(u<=peaks[1])
    return dict(start=a,end=float(u[-1]),energyEnd=b,step=.5,grids=grids,dx=[d['dx'] for d in inputs],peakTimes=peaks,
        deltaPeak=peaks[0]-peaks[1],offset=offset,
        phaseAtPeak=float(np.interp(peaks[1],u,drift)),
        maxStep=float(step),energy22=mode22,energy22Check=test,energyModes=integrals,
        prePeakMaxDrift=float(np.max(abs(drift[clean]))),
        prePeakAmplitudeRms=float(np.sqrt(np.mean(amp[clean]**2))),
        firstBelowOnePercent=first_weak,
        source=ref['source'],doi=ref['doi'],license=ref['license'],inputs=inputs,rows=rows)
if __name__=='__main__':
    data=analyze(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(data,separators=(',',':'),allow_nan=False)+'\n')
    print({k:v for k,v in data.items() if k not in ['inputs','rows']})
