"""Independent origin/seed sensitivity checks, NOT an outermost-surface test."""
from mots import *
def sensitivity(src,i,L):
    f,o,p=read_slice(src,i)
    measure,base,_=choose(f,o,p,L)
    ntheta,nphi=24,48
    theta=np.repeat(np.linspace(0,np.pi,ntheta+1),nphi)
    phi=np.tile(np.arange(nphi)*(2*np.pi/nphi),ntheta+1)
    xyz=np.stack((np.sin(theta)*np.cos(phi),np.sin(theta)*np.sin(phi),np.cos(theta)),axis=1)
    points=xyz*(visual_basis(L)@base)[:,None]+o
    tests=[]
    for dx,dy,initial in [(0,0,1.0),(.03,0,.86),(-.03,0,.86),(0,.03,.86),(0,-.03,.86)]:
        shift=o+[dx,dy,0.]
        case=dict(dx=dx,dy=dy,seed=initial)
        try:
            m,c=assess(f,shift,p,L,initial)
            r=points-shift
            rho=np.linalg.norm(r,axis=1)
            t,ph=np.arccos(np.clip(r[:,2]/rho,-1,1)),np.arctan2(r[:,1],r[:,0])
            discrepancy=rho-values(t,ph,L)@c
            tests.append(dict(**case,area=m['area'],areaRelativeChange=abs(m['area']/measure['area']-1),
                              eigenMin=m['eigenMin'],thetaRMS=m['rms'],maxCoordinateDeviation=float(abs(discrepancy).max())))
        except ValueError as e:tests.append(dict(**case,rejected=str(e)))
    return dict(i=i,L=L,t=f.time,area=measure['area'],tests=tests)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('snapshots',type=int,nargs='+')
    args=p.parse_args()
    report=[sensitivity(args.source,i,16) for i in args.snapshots]
    args.output.write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    for line in report:
        a=[t for t in line['tests'] if 'area' in t]
        print(line['i'],len(a),max((t['maxCoordinateDeviation'] for t in a),default=None),max((t['areaRelativeChange'] for t in a),default=None))
if __name__=='__main__':main()
