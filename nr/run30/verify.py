"""Validate public evidence with the standard library. --native DIR NR29_DIR rereads raw files."""
import argparse
import json
import math
from pathlib import Path
from launch import budget, require, sha

HERE = Path(__file__).resolve().parent


def verify(d):
    old = HERE.parent/'run29/results.json'
    require(d['schema']=='gwlab-nr30/1' and d['preview'] is False and
            d['patchSHA256']==sha(HERE/'patch.py') and d['oldSHA256']==sha(old),'provenance')
    require(d['ranks']==6 and d['dx']==0.15 and d['tEnd']==50.016,'pilot configuration')
    frames = d['frames']
    require(frames[0]==json.loads(old.read_text())['frames'][-1] and
            [f['cycle'] for f in frames]==[876,917,938,959,980,1000,1021,1042], 'volume cadence')
    for f in frames:
        require(math.isclose(f['cycle']*.048,f['t']) and
                math.isclose(math.dist(*f['points']), f['separation']) and
                len(f['sha256'])==64 and f['blocks']>0 and f['minBuffer']>0,'invalid snapshot')
    end = d['completion']
    require(end['start']==876 and end['cycle']==1042 and math.isclose(end['t'],d['tEnd']) and
            end['blocks']==frames[-1]['blocks']==932 and end['wallSec']>0 and
            [r['cycle'] for r in end['regrids']]==[966,990,997,1027], 'pilot incomplete')
    tcp = d['transport']
    require(tcp['correct'] and tcp['hosts']==1 and tcp['ranks']==4 and
            tcp['sharedMax']==tcp['sharedMin']==1 and tcp['normal']['sharedMin']==4 and
            tcp['connections']>0, 'transport')
    tests = {r['id']:r for r in d['tests']}
    require(set(tests)=={'probe','trace','replay','restart','wide','stress'},'missing test')
    for name,start,cycle,b in [('probe',188,189,6),('trace',188,190,6),('replay',188,209,6),
                               ('restart',190,209,6),('wide',5,8,8),('stress',5,9,8)]:
        r = tests[name]
        require((r['start'],r['cycle'],r['side'],r['ranks'],r['fromRanks'])==(start,cycle,b,4,2),
                name+' configuration')
        require(r['exact'] and r['fp32Changed']==r['trackerMax']==r['maxAbs']==0 and
                r['trackerSteps']==cycle-start and r['values']==r['blocks']*22*b**3 and
                len(set(r['stateSHA256']))==1, name+' endpoint')
        for level,side in [('fine',b),('coarse',b//2)]:
            z=r[level]
            require(z['interiorChanged']==z['ghostChanged']==z['maxInterior']==0 and
                    z['interior']==r['blocks']*22*side**3 and
                    z['interior']+z['ghost']==r['blocks']*22*(side+8)**3 and
                    len(set(z['sha256']))==1 and len(z['sha256'])==2, name+' '+level)
    require(tests['trace']['tcp'] and [r['moved'] for r in tests['replay']['regrids']]==[7,9]
            and tests['stress']['regrids'][0]['blocks']==1492,'regrid coverage')
    require(d['methodChange']['fp32Changed']>0 and not d['methodChange']['exact'],'method comparison')
    a,b=d['segments']
    require((a['start'],a['end'],b['start'],b['end'])==(190,200,200,209) and
            a['sealSHA256']==b['inputSHA256'],'restart chain')
    meta=dict(blocks=792,side=6,ranks=2)
    for ranks,gb,experiment in [(4,3,False),(4,.1,True),(2,3,True)]:
        try:
            budget(meta,ranks,256,gb,100e9,experiment)
        except ValueError:
            continue
        raise ValueError('guard accepted invalid request')
    budget(meta,4,400,3,100e9,True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--file',type=Path,default=HERE/'results.json')
    p.add_argument('--native',nargs=2,type=Path)
    args=p.parse_args()
    d=json.loads(args.file.read_bytes())
    verify(d)
    if args.native:
        from run30.report import generate, stopped
        _,prev=args.native
        old=json.loads((HERE.parent/'run29/results.json').read_text())
        rst,state,meta=stopped(prev/'split',188)
        require(old['handoff']['split']==dict(fine=sha(rst,meta['fieldOffset']),coarse=sha(state)),
                'cycle 188 seed mismatch')
        for component in old['completion']['components']:
            require(sha(prev/'long'/'rst'/component['name'])==component['sha256'],
                    'cycle 876 seed mismatch')
        require(d==generate(*args.native),'native regeneration mismatch')
    print('NR30 verified',len(d['tests']),'comparisons,',len(d['frames']),'unique snapshots')
