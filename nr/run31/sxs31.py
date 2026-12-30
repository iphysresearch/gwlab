"""Late, common-time remnant observables of the seven released SXS:BBH:0305 levels."""
from cce31 import HERE, sha, np, h5py, json, Path, sys

def remnant(folder):
    old=json.loads((HERE.parent/'long27/long.json').read_text())
    start,end=4355.,4455.
    assert end<=min(r['tLast'] for r in old['stats'])<end+1
    levels=list(range(7))
    u=np.linspace(start,end,401)
    a=[];b=[];identity=[];sources=[]
    for n in levels:
        name=folder/f'Lev{n}.h5'
        digest=sha(name)
        assert digest==old['inputs'][n]['Horizons.h5']['sha256']
        sources.append(digest)
        with h5py.File(name) as f:
            h=f['AhC.dir']
            t,irr=h['ArealMass.dat'][:].T
            tm,m=h['ChristodoulouMass.dat'][:].T
            tj,j=h['DimensionfulInertialSpinMag.dat'][:].T
        assert np.array_equal(t,tm) and np.array_equal(t,tj)
        assert t[0]<start and t[-1]>end and np.all(np.diff(t)>0)
        diff=np.max(abs(np.sqrt(irr**2+j**2/(4*irr**2))-m))
        assert diff<1e-9
        identity.append(float(diff))
        a.append(np.interp(u,t,m))
        b.append(np.interp(u,t,j/m**2))
    d=dict(start=start,end=end,step=.25,levels=levels,source=old['source'],
           doi=old['doi'],license=old['license'],sha256=sources,identityMax=max(identity))
    for key,series in [('mass',a),('spin',b)]:
        # Time average with trapezoid weights on the same time grid.
        m=np.asarray(series)
        avg=np.mean((m[:,:-1]+m[:,1:])/2,axis=1)
        diff=np.abs(np.diff(avg))
        d[key]=avg.tolist()
        d[key+'Range']=np.ptp(m,axis=1).tolist()
        d[key+'Gaps']=diff.tolist()
        d[key+'Monotone']=bool(np.all(np.diff(diff)<0))
    return d

if __name__=='__main__':
    result=remnant(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(result,allow_nan=False)+'\n')
    print({k:v for k,v in result.items() if k not in ['sha256','massRange','spinRange']})
