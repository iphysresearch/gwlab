"""Repeat candidate solves at several angular orders on the same spacetime."""
from mots import *
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('snapshots',type=int,nargs='+')
    p.add_argument('--orders',type=int,nargs='+',default=[8,12,16,20])
    args=p.parse_args()
    data=[]
    for i in args.snapshots:
        f,o,pts=read_slice(args.source,i)
        for L in args.orders:
            row=dict(i=i,t=round(f.time,8),L=L)
            try:
                m,c,r=choose(f,o,pts,L)
                common=System(f,o,L,N=45,offset=.28)
                row.update(seed=r,**m,common=common.measure(c),commonAlt=common.measure(c,True))
            except ValueError as e:
                row['rejected']=str(e)
            print(i,row['t'],L,row.get('area'),row.get('rms'),row.get('checkRms'),row.get('rejected'),flush=True)
            data.append(row)
    args.output.write_text(json.dumps(data,indent=1,allow_nan=False)+'\n')
if __name__=='__main__':main()
