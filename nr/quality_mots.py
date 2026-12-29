"""Finite-grid physical consistency diagnostics for the MOTS candidates.

Not an ADM flux calculation at spatial infinity or a test of a Penrose theorem.
Use only with the stated conformally flat Bowen-York initial data.
"""
import os
for k in ('VECLIB_MAXIMUM_THREADS','OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS'):os.environ[k]='1'
import numpy as np, json, hashlib, argparse, math
from pathlib import Path
from sample import _read
def fit_mass(path):
    # The generator matches the correction to charge/r for r >= 8.8 M.
    # Its initial exterior is an x-axis multipole expansion. Fit the monopole
    # of 2r(psi-1) directly to all exterior cells within the root sphere.
    b,t,_=_read(path)
    assert t==0.
    extent=b['bounds'][:,1].max()
    xvals=[];radial=[];yvals=[]
    n=b['v'].shape[-1]
    axis=(np.arange(n)+.5)/n
    for block in b:
        lower=block['bounds'][::2];upper=block['bounds'][1::2]
        xx,yy,zz=lower[:,None]+(upper-lower)[:,None]*axis
        z,y,x=np.ix_(zz,yy,xx)
        r=np.sqrt(x*x+y*y+z*z)
        ok=(r>=10)&(r<=.92*extent)
        if ok.any():
            radial.extend(r[ok]);xvals.extend((x/r)[ok])
            yvals.extend(2*r[ok]*(block['v'][0][ok].astype('f8')**(-.25)-1))
    r=np.array(radial)
    M=np.polynomial.legendre.legvander(np.array(xvals),8)*(10/r[:,None])**np.arange(9)
    c=np.linalg.lstsq(M,yvals,rcond=None)[0]
    return dict(inputSha256=hashlib.sha256(path.read_bytes()).hexdigest(),n=len(yvals),
                monopole=float(c[0]),scatter=float(np.std(M@c-yvals)))
def ranges(rows,predicate):
    out=[]
    for r in rows:
        if not predicate(r):continue
        if out and out[-1]['lastIndex']+1==r['i']:
            out[-1].update(lastIndex=r['i'],end=r['t'])
        else:out.append(dict(firstIndex=r['i'],start=r['t'],lastIndex=r['i'],end=r['t']))
    return out
def quality(source,surfaces,initial):
    path=source/'bin/binary.z4c.00000.bin'
    fit=fit_mass(path)
    m=float(json.loads(initial.read_bytes())['ADM_truncated'])
    fit['estimate']=m
    fit['absDifference']=abs(fit['monopole']-m)
    assert fit['absDifference']<5.e-6, 'initial and geometry belong to different evolutions'
    limit=16*math.pi*m*m
    data=json.loads(surfaces.read_bytes())
    frames=data['frames']
    vals=[dict(i=r['i'],t=r['t'],area=r['area'],ratio=math.sqrt(r['area']/limit),
               altRatio=math.sqrt(r['checkArea']/limit),crossesLevel=r['crossesLevel']) for r in frames]
    return dict(mass=fit,areaScale=limit,valid=ranges(vals,lambda x:True),
                notFound=ranges(data['rejected'],lambda x:True),
                exceeds=ranges(vals,lambda x:x['ratio']>1),bothExceed=ranges(vals,lambda x:min(x['ratio'],x['altRatio'])>1),
                coarseCollar=ranges(vals,lambda x:x['crossesLevel']),frames=vals)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('out',type=Path)
    p.add_argument('--run',nargs=4,action='append',required=True,metavar=('LABEL','DUMP_DIR','SURFACES','INITIAL'))
    args=p.parse_args()
    d={}
    for label,source,surfaces,initial in args.run:
        ans=d[label]=quality(Path(source),Path(surfaces),Path(initial))
        print(label,ans['mass'],ans['exceeds'],ans['bothExceed'])
    args.out.write_text(json.dumps(d,allow_nan=False,indent=1)+'\n')
if __name__=='__main__':main()
