"""Lower bounds at initialization, in decimal GB. No run time extrapolation."""
import argparse, json, math
from pathlib import Path

def budget(mesh, duration=3000., cadence=50., copies=3):
    if not all(0<x<1e10 for x in (duration,cadence,copies)):
        raise ValueError('invalid storage request')
    rows=[]
    for name,item in mesh.items():
        n=int(name)
        b=n//2
        blocks=item['initialBlocks']
        fine=(b+8)**3
        coarse=(b//2+8)**3
        assert item['initialCells']==blocks*b**3 and item['status']=='mesh only'
        fieldGB=blocks*22*4*b**3/1e9
        assert fieldGB==item['rawBytesPerInitialZ4cDump']/1e9
        # z4c.cpp, z4c.hpp, adm.cpp: u0,u1,RHS + constraints,Weyl,ADM
        workingGB=blocks*8*((3*22+7+2+13)*fine+(22+2)*coarse)/1e9
        # Native RST plus saved coarse_u0, assumes no preallocated headroom.
        checkpointGB=blocks*8*22*(fine+coarse)/1e9
        dumps=math.ceil(duration/cadence)+1
        rows.append(dict(n=n,dx=item['dx'],blocks=blocks,fieldGB=fieldGB,workingGB=workingGB,
                         checkpointGB=checkpointGB,archiveGB=round(fieldGB*dumps+copies*checkpointGB,6),
                         dumps=dumps,copies=copies,duration=duration,cadence=cadence,
                         inputSHA256=item['inputSha256'],mode='mesh only'))
    return rows

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--mesh',type=Path,default=Path(__file__).resolve().parents[1]/'amr27/long-mesh.json')
    p.add_argument('--duration',type=float,default=3000.)
    p.add_argument('--cadence',type=float,default=50.)
    p.add_argument('--copies',type=int,default=3)
    a=p.parse_args()
    print(json.dumps(budget(json.loads(a.mesh.read_bytes()),a.duration,a.cadence,a.copies),indent=2))
