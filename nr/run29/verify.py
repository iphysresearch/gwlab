"""Audit published metadata with stdlib only. Optionally rebuild from both run directories."""
import json, math, re, sys
from pathlib import Path
from guard import preflight
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from run28.capacity import budget

def digest(x):
    assert re.fullmatch('[0-9a-f]{64}',x)

def audit(d):
    assert d['schema']=='gwlab-nr29/1' and d['ranks']==6 and d['dx']==.15
    digest(d['engineSHA256'])
    checks={r['label']:r for r in d['runs']}
    assert len(checks)==len(d['runs'])==5
    for label,(rank,start,end,exact) in {
        'serial':(1,167,188,True),'split':(2,167,188,False),
        'same':(2,188,209,True),'change':(4,188,209,False),'long':(6,542,605,False)
    }.items():
        row=checks[label]
        assert (row['ranks'],row['start'],row['end'],row['exact'])==(rank,start,end,exact)
        assert row['values']==row['blocks']*22*6**3
        assert 0<=row['changed']<=row['values']
        assert exact==(row['changed']==row['maxAbs']==row['trackerWorstM']==0)
        assert 0 <= row['rms'] <= row['maxAbs'] and row['wallSec']>0
        digest(row['sha256']);digest(row['referenceSHA256'])
        if label in ('same','change'):
            for key in ('fine','coarse'):
                a,b=row[key]
                digest(a);digest(b)
                assert (a==b)==row[key+'Exact']==exact
    h=d['handoff']
    assert h['cycle']==188 and h['fineExact'] and h['coarseExact']
    assert h['split']==h['handoff']
    for x in h['split'].values():digest(x)
    assert [x['cycle'] for x in d['diagnostics']]==[189,190]
    for row in d['diagnostics']:
        for key,b in [('fine',6),('coarse',3)]:
            a=row[key]
            assert a['interior']==row['blocks']*22*b**3
            assert a['ghost']+a['interior']==row['blocks']*22*(b+8)**3
            assert 0<a['ghostChanged']<=a['ghost'] and 0<=a['interiorChanged']<=a['interior']
            assert (a['interiorChanged']==0)==(a['maxInterior']==0)==(row['cycle']==189)
            for x in a['sha256']:digest(x)
    frames=d['frames']
    assert frames[0]['cycle']==542
    assert checks['long']['sha256']==next(x['sha256'] for x in frames if x['cycle']==605)
    last=0
    for x in frames:
        assert x['cycle']>last and math.isclose(x['t'],.048*x['cycle'],abs_tol=1e-7)
        last=x['cycle']
        digest(x['sha256'])
        assert len(x['points'])==2 and all(len(pt)==3 for pt in x['points'])
        assert 0<x['fineBlocks']<=x['blocks'] and x['minBuffer']>=0
        assert math.isclose(math.dist(*x['points']),x['separation'],abs_tol=1e-10)
    parts=d['partition']
    assert parts[0]['cycle']==542
    for p in parts:
        assert len(p['loads'])==6 and sum(p['loads'])==p['blocks']
    if not d['preview']:
        c=d['completion']
        assert c['engine']==d['engineSHA256'] and c['ranks']==6 and not c['pending']
        assert c['cycle']==last==parts[-1]['cycle']==876
        assert c['blocks']==frames[-1]['blocks']==parts[-1]['blocks']
        assert math.isclose(c['t'],d['tEnd']) and d['tEnd']==frames[-1]['t']==42.048
        for item in c['components']:digest(item['sha256'])
    mesh=json.loads((here.parent/'amr27/long-mesh.json').read_bytes())
    assert len(d['capacity'])==2
    for row,base in zip(d['capacity'],budget(mesh)):
        assert all(row[k]==base[k] for k in ('n','blocks','dx','workingGB','archiveGB','checkpointGB','inputSHA256'))
        assert len(row['loads'])==row['ranks'] and sum(row['loads'])==row['blocks']
        assert max(row['loads'])==row['maxBlocks']
        assert math.isclose(row['balancedGB'],row['workingGB']*row['maxBlocks']/row['blocks'])
        digest(row['meshSHA256'])

def test_guards():
    meta=dict(ranks=2,blocks=806,side=6)
    preflight(meta,2,800,8,20e9,False)
    for config in [(4,400,8,20e9,False),(2,400,8,20e9,False),(2,800,.1,20e9,False),(2,800,8,0,False)]:
        try:preflight(meta,*config)
        except ValueError:continue
        raise AssertionError('preflight accepted invalid inputs')

if __name__=='__main__':
    if not __debug__:raise RuntimeError('enable assertions')
    data=json.loads((here/'results.json').read_bytes())
    assert not data['preview']
    audit(data)
    test_guards()
    if len(sys.argv)>1:
        from report import generate
        rebuilt=generate(*map(Path,sys.argv[1:]),False)
        assert data==rebuilt
    print('NR29 verified:',len(data['frames']),'frames,',data['tEnd'],'M')
