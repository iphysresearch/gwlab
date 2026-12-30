"""CI verifies public records with Python's standard library. Native checks are opt-in."""
import argparse,cmath,hashlib,json,math,re,sys
from pathlib import Path
from input import make

HERE=Path(__file__).resolve().parent
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
read=lambda f:json.loads(f.read_bytes())

def require(check,tag):
    if not check:
        raise ValueError('NR31 verification failed: '+tag)

def close(x,y):
    return math.isclose(x,y,rel_tol=1e-9,abs_tol=1e-10)

def interp(t,rows,key):
    j=next(j for j,r in enumerate(rows) if r['t']+1e-10>=t)
    if not j:return rows[j][key]
    a,b=rows[j-1:j+1]
    u=(t-a['t'])/(b['t']-a['t'])
    p=2 if key in ('constraint','momentum') else 1
    return ((1-u)*a[key]**p+u*b[key]**p)**(1/p)

def verify(d,official=True):
    require(d['schema']=='gwlab-nr31/1' and d['preview'] is False,'schema')
    for k,h in d['scripts'].items():
        path=(HERE/k).resolve()
        require(HERE.parent in path.parents and sha(path)==h,'source hash '+k)
    ls=d['local']
    ref=HERE.parent/'run30/results.json'
    require(sha(ref)==ls['reference'],'base record')
    if official:require(read(ref)['engineSHA256']==d['engineSHA256'],'binary')
    require(ls['grids']==[40,48,56] and len(ls['runs'])==3 and ls['ranks']==8,'experiments')
    require(ls['end']==12 and [q['t'] for q in ls['rows']]==list(range(13)),'time sampler')
    require(ls['blocks']==120 and ls['commonSamples']==729 and ls['halfWidth']==2.,'domain')
    require(ls['runs'][0]['firstOffFine'] is None and ls['runs'][1]['firstOffFine'] is None
            and close(ls['runs'][2]['firstOffFine'],9.298285714285686),'fine coverage')
    for i,r in enumerate(ls['runs']):
        n=r['n']; points=r['native']
        require(n==ls['grids'][i] and close(r['dx'],14.4/n) and close(ls['dx'][i],r['dx']),'mesh')
        require(r['hashes']['input']==hashlib.sha256(make(n,12.).encode()).hexdigest(),'initial data')
        require(r['wallSec']>0 and points[0]['t']==0 and close(points[-1]['t'],12.),'time range')
        require(all(0<b['t']-a['t']<1.2 for a,b in zip(points,points[1:])),'native cadence')
        require(len(points)>=13 and points[-1]['cycle']==math.ceil(12/(r['dx']*.32)-1e-8),'steps')
        for a in points:
            require(math.isclose(math.dist(*a['points']),a['separation']),'tracker')
            require(re.fullmatch('[0-9a-f]{64}',a['sha256']),'dump hash')
            require(min(a['constraint'],a['momentum'])>0,'residuals')
        for a in ls['rows']:
            for k in ['constraint','momentum','separation']:
                require(close(a[k][i],interp(a['t'],points,k)),'time interpolation')
    for k in ['constraint','momentum','separation']:
        a=ls['rows']; stats=ls['stats'][k]
        require(sum(r[k][0]>r[k][1]>r[k][2] for r in a)==stats['decreasing'],'time ordering')
        for j in range(3):
            require(close(math.sqrt(sum(r[k][j]**2 for r in a)/len(a)),stats['rms'][j]),'rms')
            if j<2:
                val=math.sqrt(sum((r[k][j]-r[k][j+1])**2 for r in a)/len(a))
                require(close(val,stats['adjacentRms'][j]),'adjacent rms')
    c=d['cce']; rows=c['rows']; prior=read(HERE.parent/'study/cce.json')
    require(c['grids']==[128,192] and c['start']==200 and c['step']==.5 and c['energyEnd']==2369,'CCE')
    require(c['end']==rows[-1]['t'] and c['firstBelowOnePercent']==c['end']+.5,'mask')
    require(close(c['peakTimes'][0]-c['peakTimes'][1],c['deltaPeak']),'peak times')
    require(close(c['offset'],sum(q['phase'] for q in rows[:201])/201),'alignment')
    require(close(interp(c['peakTimes'][1],rows,'drift'),c['phaseAtPeak']),'phase at peak')
    require(c['maxStep']<math.pi/2,'unwrapping')
    waves=[]
    for i,r in enumerate(c['inputs']):
        old=prior['series'][i]
        require(old['sha256']==r['sha256'] and r['dx']==2/old['nx'],'CCE source')
        require(abs(old['peak']-c['peakTimes'][i])<.00005,'peak search')
        modes=r['modeEnergy']
        require(len(modes)==32 and all(v>=0 for v in modes.values()),'mode coverage')
        require(close(sum(modes.values()),c['energyModes'][i]),'flux sum')
        require(close(modes['Y_l2_m2.dat'],c['energy22'][i]),'22 flux')
        require(abs(c['energy22Check'][i]/c['energy22'][i]-1)<.0001,'energy quadrature')
        z=[complex(x,y) for x,y in zip(old['re'],old['im'])]
        # Energy from fourth-order centered differences on the archived 0.5 M table.
        a=[abs((z[j-2]-8*z[j-1]+8*z[j+1]-z[j+2])/6)**2/(16*math.pi) for j in range(2,len(z)-2)]
        require(abs(.5*(sum(a)-.5*(a[0]+a[-1]))/c['energy22'][i]-1)<.002,'sampled energy')
        waves.append(z)
    lo,hi=waves
    amp0,amp1=map(lambda ar:max(map(abs,ar)),waves)
    for j,q in enumerate(rows):
        require(q['t']==200+j*.5 and q['support']>=.01,'phase support')
        require(abs(min(abs(lo[j])/amp0,abs(hi[j])/amp1)-q['support'])<1e-7,'support value')
        require(abs(cmath.phase(lo[j]/hi[j])-q['phase'])<1e-6,'phase from complex modes')
        require(abs(abs(lo[j]/hi[j])-1-q['amplitude'])<1e-6,'amplitude ratio')
        require(close(q['phase']-c['offset'],q['drift']),'drift')
    j=len(rows)
    require(min(abs(lo[j])/amp0,abs(hi[j])/amp1)<.01,'first masked sample')
    x=d['sxs']; z=read(HERE.parent/'long27/long.json')
    require(x['levels']==list(range(7)) and (x['start'],x['end'])==(4355.,4455.),'common SXS interval')
    require(x['sha256']==[p['Horizons.h5']['sha256'] for p in z['inputs']],'SXS files')
    require(x['identityMax']<1e-9,'Christodoulou identity')
    for k in ['mass','spin']:
        target=x[k]
        require(len(target)==7 and all(0<p<1 for p in target),'remnant')
        gaps=[abs(a-b) for a,b in zip(target,target[1:])]
        require(gaps==x[k+'Gaps'] and all(a>b for a,b in zip(gaps,gaps[1:]))==x[k+'Monotone'],'level ordering')
    print('NR31 verified',len(ls['runs']),'local runs,',len(rows),'CCE pairs and',len(x['levels']),'SXS levels')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--record',type=Path)
    p.add_argument('--native',type=Path,nargs=4,metavar=('RUNS','CCE','SXS','ATHENA'))
    opt=p.parse_args()
    d=read(opt.record or HERE/'results.json')
    verify(d,opt.record is None)
    if opt.native:
        from generate import generate
        require(generate(*opt.native)==d,'native replay')
        print('NR31 native record is identical')
