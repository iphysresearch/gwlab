"""Strictly assemble the verified compact scientific data for the offline browser."""
import json,hashlib,shutil
from pathlib import Path
base=Path(__file__).parent
def get(path):return json.loads((base/'study'/path).read_bytes())
def install(dest):
    out=dict(runs={},horizons={},comparison=get('comparison.json'),cce=get('cce.json'))
    audit=dest/'evidence'
    audit.mkdir()
    inward=get('ingoing.json')
    assert [x['t'] for x in out['comparison']['frames']]==list(range(25))
    assert [s['nx'] for s in out['cce']['series']]==[128,192]
    assert all(len(s['re'])==len(s['im'])==4339 for s in out['cce']['series'])
    for key,subdir,horizons in [('base','bundle','by25'),('coarse','study/coarse','coarse'),('fine','study/fine','fine'),('target','study/target','target')]:
        folder=base/subdir
        clock=json.loads((folder/'clock.json').read_bytes())
        assert len(clock['times'])==dict(base=45,coarse=49,fine=49,target=76)[key]
        assert abs(clock['times'][-1]-dict(base=22.016,coarse=24,fine=24,target=56)[key])<1e-6
        source=folder/clock['file']
        if hashlib.sha256(source.read_bytes()).hexdigest()!=clock['sha256'] or clock['bytes']!=source.stat().st_size:
            raise ValueError('Metric hash mismatch')
        log=json.loads((folder/'audit.json').read_bytes())
        assert log['clock']==clock and [f['t'] for f in log['frames']]==clock['times']
        assert all(t1>t0 for t0,t1 in zip(clock['times'],clock['times'][1:]))
        if key!='base':
            shutil.copyfile(source,dest/source.name)
            shutil.copyfile(folder/'audit.json',audit/(key+'.json'))
        out['runs'][key]=dict(**clock,adm=log['initial']['ADM_truncated'],diagnostics=[[r['H_p90'],r['momentum_p90'],r['Hrel_p90']] for r in log['frames']])
        surf=get(horizons+'.json')
        # Publish only surfaces supported by the metric window.
        surf['frames']=[s for s in surf['frames'] if s['t']<=clock['times'][-1]+1e-6]
        assert all(abs(s['t']-clock['times'][s['i']])<1e-6 and len(s['r'])==(surf['nTheta']+1)*surf['nPhi'] and min(s['r'])>0 for s in surf['frames'])
        checks={v['i']:v for v in inward[key]}
        raw={v['i']:v for v in get(horizons+'.audit.json')}
        for f in surf['frames']:
            i=f['i']
            assert raw[i]['hash']==log['frames'][i]['sha256']
            assert abs(f['area']-raw[i]['area'])<1e-6
            assert abs(checks[i]['t']-f['t'])<1e-6
            f['inward']=checks[i]['main']['nonnegativeFraction']
        assert len(surf['frames'])==dict(base=23,coarse=10,fine=31,target=45)[key]
        out['horizons'][key]=surf
        rays=base/'rays.json' if key=='base' else folder/'rays.json'
        verdict=json.loads(rays.read_bytes())
        assert verdict['metric']==clock['sha256'] and verdict['wasm']==hashlib.sha256((base/'dynamic.wasm').read_bytes()).hexdigest()
        shutil.copyfile(rays,audit/(key+'-rays.json'))
    for name in ('comparison.json','cce.json','quality.json','ingoing.json','mots-validation.json'):
        shutil.copyfile(base/'study'/name,audit/name)
    return json.dumps(out,separators=(',',':'),allow_nan=False)
