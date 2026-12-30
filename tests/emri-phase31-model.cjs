'use strict'
// Verify RK4 stages without importing the Python solver or any online data.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const runs=require('./emri-phase31-reference.json')
const low=require('./emri-phase31-low.json')
const dir='static/emri/',digest=b=>crypto.createHash('sha256').update(b).digest('hex')
const near=(a,b,tol=1e-11)=>assert(Math.abs(a-b)<tol,a+' vs '+b)
const high=a=>Math.max(...a.map(Math.abs))
;(async()=>{
 const {prepare,measure,presets,defaults}=await import('../static/emri/inclined.mjs')
 const {comparison,csvPhases}=await import('../static/emri/phase31.mjs')
 const {ephemeris}=await import('../static/tdi/model.mjs')
 const {readouts}=await import('../static/emri/response.mjs')
 const eph=ephemeris(fs.readFileSync('static/tdi/orbit.bin').buffer)
 const report={schema:'gwlab.emri-phase31/1',code:'KerrGeoPy 0.9.3 and pybhpt 1.1.1',
  method:'RK4 on E, Lz, Q and the radial, polar, azimuthal coordinate-time phases. Absolute times, zero initial phases, no fit. Arrays contain day and 3 angles in rad.',
  repository:'https://github.com/iphysresearch/gwlab/blob/nr31/tests/emri-phase31.py',
  generatorSHA256:digest(fs.readFileSync('tests/emri-phase31.py')),
  stagesSHA256:digest(fs.readFileSync('tests/emri-phase31-reference.json')),
  domain:'90 days. Matched cutoff (7,11,16) on 4 and 8 uniform steps. Higher cutoff (8,13,19) on 8 steps. Both methods use the same Teukolsky backend and adiabatic approximation. No estimate of missing post-adiabatic terms.',
  warning:'Radial boundary diagnostics at low frequencies. Recomputed all |M omega| < 4e-6 with AUTO and MST. Values normalized componentwise to the net stage flux.',
  lowFrequency:{count:low.length,maxFraction:high(low.map(r=>r[7])),maxDifference:high(low.map(r=>r[8]))},cases:{}}
 assert(low.length>0&&report.lowFrequency.maxDifference<1e-11)
 for(const key of ['pro','retro']){
  const file=fs.readFileSync(dir+'inclined-'+key+'.json')
  const s=prepare(JSON.parse(file)),rec=report.cases[key]={sha256:digest(file)}
  assert.equal(rec.sha256,presets[key])
  for(const [name,cut,N] of [['coarse','same',4],['same','same',8],['wide','wide',8]]){
   const r=runs[key+'-'+cut+'-'+N]
   assert.equal(r.steps,N)
   assert.deepEqual(r.cut,cut==='same'?[7,11,16]:[8,13,19])
   assert.deepEqual(r.initial,[s.a,s.p,s.e,s.x])
   assert.deepEqual([r.days,r.mass,r.mu,r.samples],[s.days,s.mass,s.mu,256])
   assert.equal(r.stages.length,N*4)
   const step=r.days*86400/(r.mass*1.3271244e20/299792458**3*N)
   assert.deepEqual(r.path[0].phase,[0,0,0])
   for(let i=0;i<N;i++){
    const stages=r.stages.slice(4*i,4*i+4)
    assert(stages.every(t=>t.geodesicDifference<1e-12&&t.flux[0]>0))
    for(let j=0;j<3;j++){
     const sum=field=>stages.reduce((acc,t,l)=>acc+[1,2,2,1][l]*t[field][j],0)/6
     near(r.path[i].phase[j]+step*sum('freq'),r.path[i+1].phase[j],3e-10)
     near(r.path[i].C[j]-step*1e-5*sum('flux'),r.path[i+1].C[j])
    }
   }
   rec[name]=r.path.map(t=>[t.day,...t.phase])
  }
  const rows=comparison(report,key,s)
  const stats={matched:high(rows.same.flatMap(v=>v.delta)),wide:high(rows.wide.flatMap(v=>v.delta)),stepDifference:high(rows.rk.flat())}
  assert(stats.matched<.001&&stats.wide<.3&&stats.stepDifference<.002)
  assert.equal(csvPhases(rows).trim().split('\n').length,10)
  for(const t of [0,45*86400,90*86400-240]){
   const bank={}
   const p={...defaults,lat:-10,psi:38}
   measure(s,eph,p,t,240,4,bank)
   for(const channel of readouts){
    const v=measure(s,eph,{...p,channel},t,240)
    assert.deepEqual(bank[channel],v.phase)
    const tau=bank['tau'+channel]
    if(tau)assert(tau.every(z=>z>9&&z<11))
   }
   for(let i=0;i<bank.A.length;i++){
    const energy=(a,b,c)=>bank[a][i]**2+bank[b][i]**2+bank[c][i]**2
    near(energy('A','E','T')/energy('X','Y','Z'),1,1e-13)
   }
  }
  console.log(key,JSON.stringify(stats))
 }
 const filename=dir+'phase31.json'
 if(process.argv.includes('--save'))fs.writeFileSync(filename,JSON.stringify(report,null,2)+'\n')
 assert.deepEqual(JSON.parse(fs.readFileSync(filename)),report)
 console.log('Passed',report.lowFrequency)
})().catch(e=>{console.error(e);process.exitCode=1})
