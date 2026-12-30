"""Compare a 21-step checkpoint replay to the uninterrupted TwoPunctures pilot."""
from inspect_grid import read,trackers,Path,np,hashlib,sys,json,_NAMES

def evaluate(root):
    ref=root/'orbit'
    checkpoint=ref/'rst/binary.00002.rst'
    path=Path('bin/binary.z4c.00017.bin')
    src,t,n=read(ref/path)
    assert n==355 and np.isclose(t,17.04) and len(src)==960
    report=dict(checkpointSHA256=hashlib.sha256(checkpoint.read_bytes()).hexdigest(),
                uninterruptedSHA256=hashlib.sha256((ref/path).read_bytes()).hexdigest(),
                timeM=round(t,8),cycle=n,blocks=len(src),replays=[])
    for label,threads in [('restart-match',6),('restart-check',8)]:
        dest=root/label
        replay,u,k=read(dest/path)
        assert n==k and t==u and all(np.array_equal(src[x],replay[x]) for x in ['logical','ijk','bounds'])
        a=src['v'].astype('f8')
        error=np.abs(a-replay['v'])
        original,restarted=trackers(ref),trackers(dest)
        deltas=[]
        for x,y in zip(original,restarted):
            assert y[0,0]==334 and np.isclose(y[0,1],16.032)
            assert y[-1,0]==n-1 and x[n-1,0]==n-1
            deltas.append(float(np.linalg.norm(x[n-1,2:5]-y[-1,2:5])))
        report['replays'].append(dict(threads=threads,sha256=hashlib.sha256((dest/path).read_bytes()).hexdigest(),
                   values=int(error.size),changed=int(np.count_nonzero(error)),sameBlockLayout=True,
                   componentMaxAbs=dict(zip(_NAMES,error.max(axis=(0,2,3,4)).tolist())),
                   trackerDeltaM=deltas))
    return report

if __name__=='__main__':
    print(json.dumps(evaluate(Path(sys.argv[1])),indent=1,allow_nan=False))
