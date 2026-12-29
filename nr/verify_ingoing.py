"""Check ingoing null expansion on already-fitted star-shaped MOTS candidates.

This extra sign test diagnoses future marginally trapped surfaces. It does
not impose an additional criterion on the definition Theta_+ = 0 of a MOTS.
"""
from mots import *
def measure(system,jets,geometry):
    # With l_out=n+s and l_in=n-s, Theta_in(K)=-Theta_out(-K).
    # Negate only the extrinsic-curvature contribution, then reverse
    # the full expansion. The field values used in the fit are untouched.
    plus,da=system.independent(jets,geometry)
    geometry.K=-geometry.K
    minus=-system.independent(jets,geometry)[0]
    dA=da*system.w
    return dict(outRms=float(np.sqrt(system.w@(plus*plus))),min=float(minus.min()),max=float(minus.max()),
                nonnegativeFraction=float((minus>=0)@dA/dA.sum()))
def audit(src,path,L):
    reports=[]
    for e in json.loads(path.read_bytes()):
        if 'c' not in e:continue
        raw=src/'bin'/f'binary.z4c.{e["i"]:05d}.bin'
        assert hashlib.sha256(raw.read_bytes()).hexdigest()==e['hash']
        fields,origin,_=read_slice(src,e['i'])
        assert abs(fields.time-e['t'])<1e-7 and np.max(abs(origin-e['center']))<1e-7
        system=System(fields,origin,L,2*L+5,.63)
        jets=system.B@np.array(e['c'])
        xyz=origin+system.fr[:,0]*jets[0,:,None]
        main=measure(system,jets,fields.evaluate(xyz))
        alternate=measure(system,jets,fields.evaluate(xyz,True))
        assert abs(main['outRms']-e['rms'])<1e-7 and abs(alternate['outRms']-e['checkRms'])<1e-7
        reports.append(dict(i=e['i'],t=e['t'],main=main,alternate=alternate))
    return reports
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    p.add_argument('--run',nargs=3,action='append',required=True,metavar=('LABEL','DUMP_DIR','AUDIT_JSON'))
    p.add_argument('--degree',type=int,default=16)
    args=p.parse_args()
    d={}
    for label,src,audit_path in args.run:
        report=d[label]=audit(Path(src),Path(audit_path),args.degree)
        print(label,len(report),'nonnegative',[(r['i'],r['t']) for r in report if max(r['main']['max'],r['alternate']['max'])>=0],flush=True)
    args.output.write_text(json.dumps(d,indent=1,allow_nan=False)+'\n')
if __name__=='__main__':main()
