"""Read-only progress report for local CPU segments. Never treats a log as a seal."""
from pathlib import Path
import argparse, json, re, shutil, time
from checkpoint import verify

def inspect(folder,exe):
    log=folder/'run.log'
    raw=log.read_text(errors='replace')
    samples=re.findall(r'elapsed=([\de.+-]+) cycle=(\d+) time=([\de.+-]+) dt=([\de.+-]+)',raw)
    last=re.findall(r'^time=([\de.+-]+) cycle=(\d+)',raw,re.M)
    failed=bool(re.search(r'FATAL ERROR|\b(?:nan|inf)\b',raw,re.I))
    samples=[(float(e),int(n),float(t),float(dt)) for e,n,t,dt in samples]
    rate=None
    if len(samples)>=2:
        a,b=samples[-6:][0],samples[-1]
        if b[1]>a[1]:rate=round((b[0]-a[0])/(b[1]-a[1]),3)
    cycle,t=(samples[-1][1:3] if samples else (0,0))
    if last:t,cycle=float(last[-1][0]),int(last[-1][1])
    path=folder/'rst'
    records=sorted(path.glob('gw28-*.json'),key=lambda p:int(p.stem.split('-')[1]))
    seals=[]
    for p in records:
        d=verify(p,exe)[0] if exe else json.loads(p.read_bytes())
        seals.append(dict(cycle=d['cycle'],pending=d['pending'],verified=bool(exe)))
    return dict(cycle=cycle,timeM=t,secondsPerStep=rate,failureInLog=failed,
        terminationInLog=bool(last),secondsSinceWrite=round(time.time()-log.stat().st_mtime,1),
        availableGB=round(shutil.disk_usage(folder).free/1e9,2),
        filesGB=round(sum(p.stat().st_size for p in folder.rglob('*') if p.is_file())/1e9,4),
        checkpoints=seals,partialFiles=[p.name for p in path.glob('*.partial')])

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('--verify-with',type=Path,help='read all sealed state pairs and check this executable')
    args=p.parse_args()
    d=inspect(args.folder,args.verify_with)
    print(json.dumps(d,indent=2))
    if d['failureInLog']:raise SystemExit(1)
