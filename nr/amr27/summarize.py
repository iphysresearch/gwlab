"""Synchronous Z4c mesh comparison. See README.md for gauge and phase limits."""
import argparse,hashlib
from inspect_grid import Path,sys,read,points,trackers,np,json,info
from patches import BYdiagnostics

def mix(values,t,mode='array'):
    ts=np.array([x[0] for x in values])
    if t<ts[0]-1e-8 or t>ts[-1]+1e-8:return None
    i=int(np.argmin(abs(ts-t)))
    if abs(ts[i]-t)<1.e-8:return values[i][1]
    i=np.searchsorted(ts,t)
    if ts[i]-ts[i-1]>.56:return None
    a,b=values[i-1][1],values[i][1]
    if a is None or b is None:return None
    q=(t-ts[i-1])/(ts[i]-ts[i-1])
    d=a+(b-a)*q
    if mode=='array':
        # Both contributing native slices must independently meet the mask.
        d[0]=np.minimum(a[0],b[0])
        d[3]=np.minimum(a[3],b[3])
    return d

def mask(v,alpha=.35):
    return (v[0]>=alpha)&(v[3]>1-1.e-9)
def quantiles(v,keep):
    assert np.count_nonzero(keep)>0
    a,b=np.quantile(v[1:3,keep],.9,axis=1)
    return dict(H90=float(a),M90=float(b))

def crossing(m):
    return {k:m[k] for k in ['area','rms','max','checkArea','checkRms','checkMax','eigenMin','crossesLevel']} | dict(
       inward=m['inward']['nonnegativeFraction'],inwardAlt=m['altInward']['nonnegativeFraction'])

def summarize(src,key,path,limit):
    co=trackers(src)
    common={} if path is None else {x['i']:x for x in json.loads(path.read_bytes())}
    frames=[];values=[];areas=[]
    snapshots=sorted((src/'bin').glob('binary.z4c.*.bin'))[:limit]
    for i,file in enumerate(snapshots):
        assert file.name==f'binary.z4c.{i:05d}.bin'
        b,t,j=read(file)
        m=info(b,t,j,points(co,t))
        m.update(sha256=hashlib.sha256(file.read_bytes()).hexdigest())
        if path:
            v=BYdiagnostics(b)
            m.update(quantiles(v,mask(v)),count=int(mask(v).sum()))
            values.append((t,v))
            if i>=8 and i in common:
                assert common[i]['sha256']==m['sha256']
                if 'area' in common[i]:
                    m['mots']=crossing(common[i])
            else:m['searched']=False
            areas.append((t,m['mots']['area'] if m['mots'] else None))
        frames.append(m)
    extent=float(np.ptp(b['bounds']))/2
    dx=extent/(2*b['v'].shape[-1]*2**int(b['logical'][:,3].max()))
    p=np.array(frames[0]['points'])
    run=dict(id=key,dx=round(dx,10),extent=extent,initialSeparation=round(float(np.linalg.norm(p[0]-p[1])),8),
             inputSha=hashlib.sha256((src/'input').read_bytes()).hexdigest(),frames=frames)
    return run,values,areas

def comparisons(p,end,alpha=.35):
    result=[]
    for t in range(end+1):
        cols={k:mix(v[1],t) for k,v in p.items() if len(v[1])}
        keep=np.logical_and.reduce([mask(v,alpha) for v in cols.values()])
        tmp={'t':t,'count':int(keep.sum())}
        for k,v in cols.items():
            tmp[k]=quantiles(v,keep)|dict(area=mix(p[k][2],t,'scalar'))
        result.append(tmp)
    return result
def extra(root):
    """Third deliberately coarse run tests the MOTS search, outside the 4-way constraint mask."""
    src=root/'by16'
    from inspect_grid import basic
    record=basic(src,33)
    rows=json.loads((root/'by16.mots.json').read_bytes())
    assert len(rows)==25 and len(record['frames'])==33 and record['frames'][-1]['t']==16.
    record.update(inputSha=hashlib.sha256((src/'input').read_bytes()).hexdigest())
    for i,frame in enumerate(record['frames']):
        frame.pop('rects')
        frame.update(searched=i>=8)
        if i<8:continue
        m=rows[i-8]
        assert m['i']==i and frame['sha256']==m['sha256']
        if 'area' in m:frame['mots']=crossing(m)
    return record

def run(root,coarse,medium,out,partial=False):
    ds={}
    for k,src in [('by24',root/'by24'),('by32',root/'by32'),('static24',coarse),('static32',medium),('orbit',root/'orbit')]:
        full=19 if k=='orbit' else 33
        limit=min(full,len(list((src/'bin').glob('binary.z4c.*.bin')))-1) if partial else full
        if partial and k=='by32':limit=min(limit,16)
        path=None if k=='orbit' else root/(k+('.refined.json' if k!='by32' or partial else '.mots.json'))
        item=ds[k]=summarize(src,k,path,limit)
        if not partial:
            assert len(item[0]['frames'])==full
            assert abs(item[0]['frames'][-1]['t']-(18 if k=='orbit' else 16))<1e-7
            if k!='orbit':assert len(json.loads(path.read_bytes()))==25
        print(k,len(item[0]['frames']),item[0]['frames'][-1]['t'],flush=True)
    end=int(min(v[0]['frames'][-1]['t'] for k,v in ds.items() if k!='orbit'))
    result=dict(schema="gwlab-amr-27/1",partial=partial,
       units=dict(length="M",time="M",motsArea="M²",H90="M⁻²",M90="M⁻²",rms="M⁻¹",
                  M="初始穿刺点两端 ADM 质量之和为 BY 单位。长距先导按公开算例的标度，输入为裸质量。"),
       mask="r ≤ 1.2 M、z ≥ 0 的 0.1 M 网格。各时刻 α ≥ 0.35 且参与插值的网点 α ≥ 0.27，整时刻对照采用四组共同有效点。",
       runs=[ds[k][0] for k in ('by24','by32','orbit')],
       comparison=comparisons(ds,end),
       sensitivity040=comparisons(ds,end,.40))
    if not partial:result['stress']=extra(root)
    out.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n')
    print(result['comparison'][-1])

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('base',type=Path);p.add_argument('coarse',type=Path)
    p.add_argument('medium',type=Path);p.add_argument('output',type=Path);p.add_argument('--partial',action='store_true')
    a=p.parse_args();run(a.base,a.coarse,a.medium,a.output,a.partial)
