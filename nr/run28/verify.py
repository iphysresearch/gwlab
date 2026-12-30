"""Portable checks for the published summary. Use report.py for full field readback."""
import json, re, sys
from pathlib import Path
from capacity import budget
from checkpoint import verify, pair, require

base=Path(__file__).resolve().parent
def check(data):
    require(data['schema']=='gwlab-nr28/1' and len(data['fields'])==22,'schema')
    require(data['capacity']==budget(json.loads((base.parent/'amr27/long-mesh.json').read_bytes())),'budget mismatch')
    run=data['run']
    frames=run['frames']
    require(run['tEnd']==frames[-1]['t']==30 and frames[0]['cycle']==0 and len(frames)==31,'duration')
    require(all(a['cycle']<b['cycle'] and a['t']<b['t'] for a,b in zip(frames,frames[1:])),'frame order')
    require(all(f['minBuffer']>0 and len(f['points'])==2 and
                re.fullmatch('[0-9a-f]{64}',f['sha256']) for f in frames),'pilot frames')
    require(run['sparseBytes']==sum(x['bytes'] for x in frames if x['file'] in run['sparse']),'archive bytes')
    require(run['sparseBytes']<run['denseBytes'] and data['resources']['wallSec']>0,'resources')
    trials=data['replays']
    require([x['label'] for x in trials]==['nr27','remesh','chain','cpu6','cpu8'],'replays')
    require(trials[0]['changed']==4179285 and not trials[0]['exact'],'prior negative control')
    require([x['changed'] for x in data['ablation']]==[3030118,0],'scratch ablation')
    for x in trials[1:]+[data['control'],data['ablation'][1]]:
        require(x['exact'] and x['values']==x['blocks']*22*6**3 and
                x['changed']==x['maxAbs']==x['trackerDeltaM']==x['trackerWorstM']==0,'nonidentical fields')
        if x['label'] in ('cpu6','cpu8','coarse'):
            require(len(set(x['fineSHA256']))==1,'fine grid payload')
    require([x['threads'] for x in trials[-2:]]==[6,8],'threads')
    for x in trials[-2:]:require(x['activeCoarseChanged']==x['ageChanged']==0,'active AMR state')
    rec=data['checkpoints']
    require([x['cycle'] for x in rec]==[167,188,209,334,355,355,355],'seal chain')
    require([x['pending'] for x in rec]==[True,False,False,True,False,False,False],'AMR phase')
    require(all(x['executable']==data['executableSHA256'] and len(x['components'])==2 for x in rec),'pair')
    require(rec[0]['blocks']!=rec[1]['blocks'] and trials[1]['cycle']==trials[2]['startCycle'],'AMR change')

def reject(fn):
    try:fn()
    except ValueError:return
    raise RuntimeError('negative control accepted')

def local(d):
    ref=d/'v3/ref/rst'
    exe=d/'v3/athena-tp'
    manifest=ref/'gw28-167-pre.json'
    meta,(rst,state)=verify(manifest,exe)
    require(meta['cycle']==167,'cycle')
    reject(lambda:verify(manifest,d/'v1/athena-tp'))
    reject(lambda:pair(d/'v3/across/rst/binary.00002.rst',state))
    reject(lambda:pair(rst,d/'v3/next/rst/gw28-209-post.state'))

if __name__=='__main__':
    check(json.loads((base/'results.json').read_bytes()))
    if len(sys.argv)>1:local(Path(sys.argv[1]))
    print('NR28 summary checks passed'+(' and deliberately mismatched pairs rejected' if len(sys.argv)>1 else ''))
