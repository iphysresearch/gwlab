"""Rebuild the optional CEb60 sample and quadrature from the public HDF5.

Run from the repository root with Python, NumPy, SciPy, h5py and Node.
The website build uses checked-in numeric arrays and requires no Python packages.
"""
from pathlib import Path
from hashlib import sha256
import argparse, json, subprocess
import numpy as np
import h5py

ROOT = Path(__file__).resolve().parents[1]
HASH = '20fbd16742cca34b1b5cffd403e10a5f7ba2621b4ad35c3629e496becf9f8a62'
KEY = 'CEb60-m12i/lisa_band'
SEED = 3301539
YEAR = 365.25 * 86400
C = 299792458.
M = 4.9254909476412675e-6
KPC = 3.085677581491367e19


def asd(f):
    """Exact v3.2 LISA A+E design sensitivity with a four-year residual."""
    code = """
import {budget} from './static/network/science32.mjs'
import fs from 'node:fs'
const buf=fs.readFileSync(0)
const data=new Float64Array(buf.buffer,buf.byteOffset,buf.length/8)
for(let i=0;i<data.length;i++){
 const b=budget('lisa',data[i],{foreground:4})
 if(!b.valid)throw Error('A/E response null')
 data[i]=b.asd
}
process.stdout.write(buf)
"""
    raw=subprocess.run(['node','--input-type=module','-e',code],input=f.astype('=f8').tobytes(),
                       stdout=subprocess.PIPE,check=True,cwd=ROOT).stdout
    a=np.frombuffer(raw,dtype='=f8')
    assert a.shape==f.shape and np.all(np.isfinite(a)&(a>0))
    return a


def load(path, output):
    if sha256(path.read_bytes()).hexdigest()!=HASH:
        raise ValueError('Expected the CEb60 m12i-000 LISA HDF5 from Zenodo 13872540')
    with h5py.File(path,'r') as hf:
        g=hf[KEY]
        rows={k:g[k][:] for k in ['longitude','colatitude','dist','mass_1','mass_2','f_gw',
                                     'h0','inc','pol','ref','porb_evolved','kstar_1','kstar_2']}
    f=rows['f_gw']
    d=rows['dist']
    m1,m2=rows['mass_1'],rows['mass_2']
    mc=(m1*m2)**.6/(m1+m2)**.2
    h=4*(M*mc)**(5/3)*(np.pi*f)**(2/3)*C/(d*KPC)
    assert np.allclose(rows['h0']/h,np.sqrt(.8),atol=1e-13,rtol=0)
    assert np.max(np.abs(f*rows['porb_evolved']-2))<1e-12
    assert np.all(np.isfinite(list(rows.values())))
    assert np.all((.0001<=f)&(f<=.1)&(d>0)&(m1>0)&(m2>0))
    rows['lon']=np.degrees(rows['longitude'])%360
    rows['lat']=90-np.degrees(rows['colatitude'])
    snr=np.sqrt(4*YEAR*.8)*h/asd(f)
    weak=(d<=30)&(snr<7)
    loud=(d<=30)&(snr>=7)
    lon=rows['lon'][weak]
    lat=rows['lat'][weak]
    weight=h[weak]**2
    weight/=weight.sum()
    print('all/local/weak/template eligible',len(f),np.count_nonzero(d<=30),len(lon),loud.sum(),flush=True)
    print('weight max, ESS',weight.max(),1/np.dot(weight,weight),flush=True)
    if output:
        np.savez(output,lon=lon,lat=lat,weight=weight)
    return rows,np.flatnonzero(loud),lon,lat,weight


def harmonics(lon,lat,L):
    """Real spherical harmonics times sqrt(4π), ordered by m then l."""
    import math
    u=np.sin(np.radians(lat))
    r=np.cos(np.radians(lat))
    phi=np.radians(lon)
    a=np.empty(((L+1)**2,len(u)))
    k=0
    diag=np.ones_like(u)
    for m in range(L+1):
        cs,sn=np.cos(m*phi),np.sin(m*phi)
        prev=0.
        p=diag
        for n in range(m,L+1):
            fac=np.sqrt((2*n+1)*math.factorial(n-m)/math.factorial(n+m))
            if m==0:
                a[k]=p*fac
                k+=1
            else:
                a[k]=p*(fac*np.sqrt(2))*cs
                a[k+1]=p*(fac*np.sqrt(2))*sn
                k+=2
            prev,p=p,((2*n+1)*u*p-(n+m)*prev)/(n-m+1)
        diag=-(2*m+1)*r*diag
    return a


def compress(lon,lat,weight,L):
    """Positive cubature on actual weak-source directions, by NNLS moment matching."""
    from scipy.optimize import nnls
    b=np.zeros((L+1)**2)
    for i in range(0,len(weight),16384):
        j=slice(i,i+16384)
        b+=harmonics(lon[j],lat[j],L)@weight[j]
    rng=np.random.default_rng(SEED)
    idx=rng.choice(len(weight),size=8000,replace=False,p=weight)
    a=harmonics(lon[idx],lat[idx],L)
    solution,residual=nnls(a,b)
    active=solution>0
    chosen=idx[active]
    w=solution[active].copy()
    w/=w.sum()
    residual=np.max(np.abs(harmonics(lon[chosen],lat[chosen],L)@w-b))
    print('nodes, residual',len(w),residual,flush=True)
    assert residual<1e-9 and len(w)<=(L+1)**2
    return np.stack([lon[chosen],lat[chosen],w],axis=-1)


def tables(rows,ids,quad):
    # 13 significant figures keep the frequency error below the inverse
    # mission duration and make the module compact enough for offline use.
    def emit(name,values,n):
        fmt='.'+str(n)+'g'
        strings=[','.join(format(value,fmt) for value in row) for row in values]
        return 'function '+name+'(){return [\n ['+'],\n ['.join(strings)+']\n]}\n'
    ids=ids[np.argsort(-rows['f_gw'][ids])]
    values=[ids]
    for k in ['lon','lat','f_gw','mass_1','mass_2','dist','inc','pol','ref','kstar_1','kstar_2']:
        array=rows[k][ids]
        values.append(np.degrees(array) if k in ('inc','pol','ref') else array)
    return emit('rows33',zip(*values),13)+emit('cubature33',quad,16)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('hdf5',type=Path)
    parser.add_argument('--npz',type=Path,help='Optionally save the uncompressed foreground')
    parser.add_argument('--write',action='store_true',help='Replace generated arrays')
    args=parser.parse_args()
    rows,ids,lon,lat,w=load(args.hdf5,args.npz)
    assert (len(ids),len(lon))==(1705,793798)
    module=ROOT/'static/network/population33.mjs'
    text=module.read_text()
    header,marker,previous=text.partition('// Generated tables (tests/population33-build.py)\n')
    assert marker
    quad=compress(lon,lat,w,14)
    regenerated=tables(rows,ids,quad)
    if args.write:
        module.write_text(header+marker+regenerated)
    else:
        # Different BLAS builds can select different equally valid NNLS atoms.
        # Test the actual delivered rule against all weak-source moments.
        def parse(fragment):
            return np.array(json.loads(fragment.split('return ',1)[1].split('}',1)[0]))
        published=previous.split('function cubature33()')[1]
        directions=parse(published)
        assert len(directions)==225 and np.all(directions[:,2]>0)
        b=harmonics(quad[:,0],quad[:,1],14)@quad[:,2]
        residual=np.max(abs(harmonics(directions[:,0],directions[:,1],14)@directions[:,2]-b))
        assert residual<1e-9
        np.testing.assert_allclose(parse(previous),parse(regenerated),rtol=2e-12,atol=1e-13)
        print('Published rule moment error',residual)
    print('OK',module.name)


if __name__=='__main__':
    main()
