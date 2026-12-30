"""Offline self-check of the published summary; no native dumps needed."""
from pathlib import Path
import json
import math
import hashlib
from input import config
from orbit import orbit
base=Path(__file__).resolve().parent

def check():
    report=json.loads((base/'results.json').read_bytes())
    assert report['schema']=='gwlab-amr-27/1' and not report['partial']
    assert [x['id'] for x in report['runs']]==['by24','by32','orbit']
    for run in [*report['runs'],report['stress']]:
        name=run['id']
        wide=name=='orbit'
        text=orbit(18) if wide else config(int(name[2:]),16)
        assert hashlib.sha256((text+'\n').encode()).hexdigest()==run['inputSha']
        frames=run['frames']
        assert len(frames)==(19 if wide else 33)
        assert frames[0]['t']==0 and frames[-1]['t']==(18 if wide else 16)
        assert all(a['t']<b['t'] and a['cycle']<b['cycle'] for a,b in zip(frames,frames[1:]))
        assert len(set(f['blocks'] for f in frames))>1
        assert all(f['minBuffer']>0 and len(f['sha256'])==64 for f in frames)
        if wide:
            assert all(f['mots'] is None for f in frames)
            continue
        assert run['initialSeparation']==2.8
        assert frames[0]['fineBlocks']==128 and frames[-1]['fineBlocks']==64
        audit=next((base/'audit').glob(name+'.*.json'))
        points=json.loads(audit.read_bytes())
        assert len(points)==25 and frames[-1]['mots']
        for i,item in enumerate(points,8):
            f=frames[i]
            assert f['sha256']==item['sha256'] and f['t']==item['t'] and item['i']==i
            if 'area' in item:
                assert item['area']==f['mots']['area']>0
                assert item['rms']<=.02 and item['checkRms']<=.08
                assert item['inward']['nonnegativeFraction']==f['mots']['inward']
            else:assert f['mots'] is None and 'rejection' in item
    for mask in ['comparison','sensitivity040']:
        data=report[mask]
        assert [d['t'] for d in data]==list(range(17))
        for row in data:
            assert row['count']>0
            for name in ['by24','by32','static24','static32']:
                for q in ['H90','M90']:
                    v=row[name][q]
                    assert math.isfinite(v) and v>=0
        for name in ['by24','by32','static24','static32']:
            end=json.loads(next((base/'audit').glob(name+'.*.json')).read_bytes())[-1]
            assert end['area']==data[-1][name]['area'] and end['t']==16
    restart=json.loads((base/'restart.json').read_bytes())
    assert restart['uninterruptedSHA256']==report['runs'][2]['frames'][17]['sha256']
    r6,r8=restart['replays']
    assert r6['sha256']==r8['sha256'] and r6['changed']==r8['changed']>0
    assert 0<r6['componentMaxAbs']['Theta']<.006
    print('Documented restart mismatch reproduced by both thread counts')
    print('PASS: four AMR inputs, 118 snapshots, 125 candidate searches, two 17-time comparisons')
if __name__=='__main__':check()
