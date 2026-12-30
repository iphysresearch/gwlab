"""Pair and validate the two files of one local NR28 vacuum CPU checkpoint.

The binary readers are intentionally restricted to the tested little-endian,
double-precision, 3-D TwoPunctures case with two tracked objects and 4 ghosts.
"""
from pathlib import Path
import argparse, hashlib, json, math, os, re, shutil, struct, subprocess, tempfile

def require(ok,msg):
    if not ok: raise ValueError(msg)

def sha(p,offset=0):
    h=hashlib.sha256()
    with p.open('rb') as fp:
        fp.seek(offset)
        for b in iter(lambda:fp.read(1<<20), b''):h.update(b)
    return h.hexdigest()

def native(file):
    with file.open('rb') as fp:
        prefix=fp.read(1<<16)
        offset=prefix.index(b'<par_end>\n')+10
        params=prefix[:offset].decode()
        blocks,=struct.unpack_from('<i',prefix,offset)
        t,dt,cycle=struct.unpack_from('<ddi',prefix,offset+232)
        def value(block,key):
            part=params.split('<'+block+'>',1)[1].split('<',1)[0]
            return int(re.search(r'^'+key+r'\s*=\s*(\d+)',part,re.M)[1])
        side=value('meshblock','nx1')
        require(value('mesh','nghost')==4 and all(value('meshblock','nx'+str(j))==side for j in [2,3]),'incompatible mesh')
        maxblocks=value('mesh_refinement','max_nmb_per_rank')
        require(0<blocks<=maxblocks and cycle>0 and math.isfinite(t) and t>0,'bad header')
        start=offset+316+20*blocks
        fp.seek(start-8)
        nbytes,=struct.unpack('<Q',fp.read(8))
        require(nbytes==8*22*(side+8)**3 and file.stat().st_size==start+blocks*nbytes,'truncated or unsupported RST')
    return dict(blocks=blocks,time=t,cycle=cycle,step=dt,fieldOffset=start,side=side,maxBlocks=maxblocks)

def pair(rst,state):
    info=native(rst)
    with state.open('rb') as fp:
        magic,cycle,n,values,pending,t=struct.unpack('<5qd',fp.read(48))
        require(magic==280001 and (n,t,cycle)==(info['blocks'],info['time'],info['cycle']),'cycle, time or block count differs')
        require(pending in [0,1] and values==22*info['maxBlocks']*(info['side']//2+8)**3,'bad coarse dimensions or phase')
        require(state.stat().st_size==48+4*n+8*values,'truncated state')
        age=struct.unpack(f'<{n}i',fp.read(4*n))
        require(0<=min(age)<=max(age)<=cycle,'invalid block ages')
    require(rst.parent==state.parent,'both files must be in the same checkpoint directory')
    return dict(schema='gwlab.checkpoint/1',**info,pending=bool(pending),ageRange=[min(age),max(age)],
        components=[dict(name=p.name,bytes=p.stat().st_size,sha256=sha(p)) for p in (rst,state)])

def seal(rst,state,exe):
    rst,state,exe=[Path(p).resolve() for p in (rst,state,exe)]
    record=pair(rst,state)
    record['executable']=sha(exe)
    out=state.with_suffix('.json')
    if out.exists():
        require(record==json.loads(out.read_text()),'sealed pair changed')
        return out
    with tempfile.NamedTemporaryFile(mode='w',dir=out.parent,delete=False) as fp:
        json.dump(record,fp,indent=2,allow_nan=False)
        fp.flush();os.fsync(fp.fileno())
    os.replace(fp.name,out)
    return out

def verify(record,exe):
    data=json.loads(record.read_bytes())
    files=[record.parent/item['name'] for item in data['components']]
    require(len(files)==2 and all(p.parent==record.parent and not p.is_symlink() for p in files),'invalid component paths')
    actual=pair(*files)
    actual['executable']=sha(exe)
    require(actual==data,'checkpoint or executable changed')
    return data,files

def resume(exe,record,out,until,threads,free_gb=8.):
    exe,record,out=[Path(p).resolve() for p in (exe,record,out)]
    meta,(rst,state)=verify(record,exe)
    require(0<threads<=os.cpu_count() and meta['cycle']<until,'invalid thread count or cycle range')
    require(shutil.disk_usage(out.parent).free>=free_gb*1e9,'checkpoint storage reserve')
    out.mkdir(exist_ok=False)
    env=dict(os.environ,OMP_NUM_THREADS=str(threads),OMP_PROC_BIND='false',GWLAB_AMR_STATE=str(state))
    with (out/'run.log').open('wb') as fp:
        subprocess.run([str(exe),'-r',str(rst),'time/nlim='+str(until)],env=env,cwd=out,stdout=fp,stderr=subprocess.STDOUT,check=True)
    latest=sorted((out/'rst').glob('*.rst'))[-1]
    require(native(latest)['cycle']==until,'run stopped early')
    return seal(latest,out/f'rst/gw28-{until}-post.state',exe)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    s=p.add_subparsers(dest='mode',required=True)
    for op in ('seal','verify','resume'):
        c=s.add_parser(op)
        c.add_argument('exe',type=Path)
        if op=='seal':
            c.add_argument('rst',type=Path);c.add_argument('state',type=Path)
        else:c.add_argument('manifest',type=Path)
        if op=='resume':
            c.add_argument('output',type=Path)
            c.add_argument('--until',type=int,required=True)
            c.add_argument('--threads',type=int,default=6)
    a=p.parse_args()
    if a.mode=='seal':print(seal(a.rst,a.state,a.exe))
    elif a.mode=='verify':print(json.dumps(verify(a.manifest,a.exe)[0]))
    else:print(resume(a.exe,a.manifest,a.output,a.until,a.threads))
