'use strict'
// node tests/emri-inclined-model.cjs [--save] after emri-inclined-check.py
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const baseline=require('./emri-inclined-reference.json')
const rms=(a,b)=>Math.sqrt(a.reduce((v,x,i)=>v+(x-b[i])**2,0)/b.reduce((v,x)=>v+x*x,0))
const maximum=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])))
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
;(async()=>{
 const {prepare,presets,position,strain,measure,defaults,span}=await import('../static/emri/inclined.mjs')
 const {ephemeris,D}=await import('../static/tdi/model.mjs')
 const eph=ephemeris(fs.readFileSync('static/tdi/orbit.bin').buffer)
 const report={schema:'gwlab-kerr-inclined-validation/1',code:'pybhpt 1.1.1',
  method:'https://arxiv.org/abs/2102.02713',reproduction:'https://github.com/iphysresearch/gwlab/blob/main/tests/emri-inclined-check.py',
  convention:'Detector-frame masses. Coordinate-time angular frequencies in inverse M. No fit of amplitude, phase or time.',
  checks:'Each orbit at days 0, 31.71 and 89.75. Independent geodesic, signed mode and angular solves at the interpolated parameters. Frequencies integrated by independent quadrature of the same interpolant. Orbit tested at 101 points on each frozen geodesic.',
  truncation:'Local series with 241 points. Compare (7,11,16) against (8,13,19) at 512 samples, holding the starting phases fixed. Response comparison uses a 4 s and a 2 s rendering grid with identical links.',
  warning:'At retrograde day 89.75 the high-resolution reference solve warned about the infinity boundary for m=0,k=9,n=-14 near zero frequency. AUTO and MST checks gave mode amplitude below 1e-25. The browser tables prune mode pairs only below 1e-8 across all knots.',
  limits:'First-order, adiabatic and nonresonant. The local checks do not bound cumulative phase or detector errors over 90 days. No post-adiabatic phase, plunge or instrument noise.',
  cases:{}}
 for(const key of ['pro','retro']){
  const bytes=fs.readFileSync('static/emri/inclined-'+key+'.json')
  assert.equal(digest(bytes),presets[key])
  const source=JSON.parse(bytes),s=prepare(source)
  const rec=report.cases[key]={sha256:digest(bytes),pairs:s.modes.length,days:s.days,cut:s.cut,residual:s.residual,
   initial:s.params(0),final:s.params(s.duration),cycles:s.phases(s.duration).map(v=>v/(2*Math.PI)),checks:[],channels:{}}
  for(const row of baseline[key]){
   const t=row.day*D,angles=s.phases(t),direct=strain(s,t,1,0,1000)
   const h=[direct.plus[0]/direct.scale,direct.cross[0]/direct.scale]
   const a={day:row.day,maxPhaseRad:maximum(angles,row.phase),maxFrequency:maximum(s.frequencies(t),row.omega),
    strainRelativeError:rms(h,row.h),higherTruncationRMS:row.higherRMS,rateTruncationDifference:rms(row.rates,row.higherRates),maxCoordinateDifference:0}
   for(let i=0;i<row.orbit[0].length;i++){
    const xyz=position(s,t,row.omega.map(w=>w*row.orbit[0][i]))
    a.maxCoordinateDifference=Math.max(a.maxCoordinateDifference,maximum(xyz,row.orbit.slice(1).map(v=>v[i])))
   }
   rec.checks.push(a)
   assert(a.maxPhaseRad<1e-8&&a.maxFrequency<1e-9&&a.maxCoordinateDifference<1e-6&&a.strainRelativeError<3e-6&&a.higherTruncationRMS<.003,JSON.stringify(a))
  }
  for(const [i,channel] of ['12','A','E','T'].entries()){
   const t=[span,15*D,60*D,s.duration-span][i],settings={...defaults,channel}
   const a=measure(s,eph,settings,t-256,256),b=measure(s,eph,settings,t,256),c=measure(s,eph,settings,t,256,2)
   for(const k of ['phase','plus','cross']) assert.equal(a[k].at(-1),b[k][0])
   const err=rms(b.phase,c.phase.filter((_,i)=>i%2===0))
   assert(err<1e-4,channel+' '+err)
   rec.channels[channel]={time:t,jump:0,responseStepRMS:err}
  }
  for(const edit of [x=>x.mass=1,x=>x.modes[1]=x.modes[0],x=>x.a=2,x=>x.omega[0][0]=NaN,x=>x.residual=.5]){
   const m=structuredClone(source);edit(m);assert.throws(()=>prepare(m))
  }
 }
 if(process.argv.includes('--save'))fs.writeFileSync('static/emri/inclined-validation.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report))
})().catch(e=>{console.error(e);process.exitCode=1})
