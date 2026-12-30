"""Search joint MOTS on BY25 trajectories, preserving native fine blocks."""
from inspect_grid import Path,sys,read,points,trackers,np,hashlib,json
import mots,verify_ingoing
from patches import MobileFields

def run(src,first=8,last=32):
    track=trackers(src)
    data=[]
    for i in range(first,last+1):
        path=src/'bin'/f'binary.z4c.{i:05}.bin'
        b,t,cycle=read(path)
        if len(b)==288 and b['v'].shape[-1]>=6:
            fields=mots.Fields(path)
        else:
            fields=MobileFields(b,t,cycle)
        pts=points(track,t)
        origin=pts.mean(axis=0);origin[2]=0
        entry=dict(i=i,t=round(t,9),cycle=cycle,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                   center=mots.compact(origin,11),points=mots.compact(pts,11))
        try:
            measures,c,r=mots.choose(fields,origin,pts,16)
            system=mots.System(fields,origin,16,37,.63)
            jets=system.B@c
            xyz=origin+system.fr[:,0]*jets[0,:,None]
            inner=verify_ingoing.measure(system,jets,fields.evaluate(xyz))
            other=verify_ingoing.measure(system,jets,fields.evaluate(xyz,True))
            entry.update(**measures,seed=r,c=mots.compact(c,15),inward=inner,altInward=other)
        except ValueError as e:
            entry['rejection']=str(e)
        print(i,round(t,4),entry.get('area'),entry.get('checkRms'),entry.get('rejection',''),flush=True)
        data.append(entry)
    return data
if __name__=='__main__':
    records=run(Path(sys.argv[1]),*map(int,sys.argv[3:]))
    Path(sys.argv[2]).write_text(json.dumps(records,indent=1,allow_nan=False))
