// Run without external data. tests/evolution34-build.py independently
// checks the compressed controls against the original public HDF5.
'use strict'
const assert=require('node:assert/strict')
function close(x,y,t=2e-9){
 assert(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=t*Math.max(1,Math.abs(y)),x+' vs '+y)
}
;(async()=>{
 const {foregroundFor,availableBandHz}=await import('../static/network/evolution34.mjs')
 const {templates}=await import('../static/network/evolution34-data.mjs')
 const {evolution,detectors,directions,noiseMatrix}=await import('../static/network/covariance33.mjs')
 const {confusion}=await import('../static/network/science32.mjs')
 const {sourceFor}=await import('../static/network/population33.mjs')
 const source=sourceFor('sdss0651')
 assert.deepEqual(availableBandHz,[.0001,.004])
 assert.equal(templates.length,4)
 for(const year of templates){
   assert.equal(year.length,31)
   for(const row of year){
     assert(row.length>5&&(row.length-5)%3===0)
     assert(row.every(Number.isFinite))
     let total=0
     for(let k=5;k<row.length;k+=3){
       assert(row[k]>=0&&row[k]<=360&&Math.abs(row[k+1])<=90&&row[k+2]>0)
       total+=row[k+2]
     }
     close(total,1,1e-10)
   }
 }
 for(const f of [-1,0,NaN,Infinity,1e-6,.101,'0.001',null])
   assert.throws(()=>foregroundFor(f,1),RangeError)
 for(const t of [-1,.25,1.5,Infinity,'2',null])assert.throws(()=>foregroundFor(.001,t),RangeError)
 const quiet=foregroundFor(.002,0)
 assert.equal(quiet.nodes.length,0);assert.equal(quiet.remaining,null)
 // Independent HDF5 calculation with scipy.interpolate.BSpline, not a
 // measurement of the real sky. Three separate frequencies probe the
 // interpolated plane-mask fraction and its dependence on the horizon.
 const reference=[
   [.65198119,.77722915,.77550990],[.65194788,.78610730,.81096213],
   [.69288104,.78549713,.77220409],[.70519674,.79775871,.78228590]
 ]
 const checks=[],bands=[.5,1,2,4],counts=[225,548,683,1705]
 let cases=0
 for(const [i,t] of bands.entries()){
   const at=f=>foregroundFor(f,t)
   for(let j=0;j<=180;j++){
     const f=.0001*40**(j/180),a=at(f)
     assert.equal(a.years,t);assert.equal(a.removed,counts[i]);assert.equal(a.remaining+a.removed,795503)
     assert(!a.clamped&&a.usedHz===f&&a.frequencyHz===f)
     assert(a.nodes.length>0&&a.nodes.length<=675)
     assert(a.nodes.every(p=>p.weight>0))
     close(a.nodes.reduce((s,p)=>s+p.weight,0),1,1e-12)
     assert(a.planeFraction>0&&a.planeFraction<1&&a.meanHz>=.0001&&a.meanHz<.007)
     assert(a.effectiveSources>1&&a.effectiveSources<a.remaining)
     cases++
   }
   // Continuity of the template and its first derivative at every join.
   for(let j=.5;j<30;j++){
     const f=.0001*40**(j/30),eps=1e-6
     const [a,b,c]=[-1,0,1].map(z=>at(f*Math.exp(z*eps)))
     for(const k of ['planeFraction','effectiveSources','meanHz']){
       assert(Math.abs((a[k]+c[k]-2*b[k])/b[k])<1e-8)
     }
   }
   const high=at(.008)
   assert(high.clamped&&high.usedHz===.004&&high.frequencyHz===.008)
   assert.deepEqual(high.nodes,at(.004).nodes)
   for(const [j,f] of [.00084,source.frequency,.004].entries())close(at(f).planeFraction,reference[i][j],1e-8)
   const a=at(source.frequency)
   close(a.effectiveSources,[430.292257,556.527109,994.788738,1404.066588][i],1e-8)
   const sensor=detectors(source,{},t)
   const cov=noiseMatrix(sensor,directions(a.nodes))
   for(const p of sensor)close(p.foregroundAsd**2/confusion(source.frequency,t),1,1e-12)
   const m=cov(0).re[0],n=cov(7200000).re[0]
   assert(Math.abs(m-n)>1e-10)
   const r=evolution(source,{days:180},{steps:12,foreground:t},a.nodes)
   assert.equal(r.info.nodes,a.nodes.length)
   const {network}=r.frames.at(-1)
   assert(network.snr>0&&network.status==='ok'&&network.area>0)
   checks.push({years:t,removed:a.removed,planeFraction:a.planeFraction,
     effectiveSources:a.effectiveSources,meanHz:a.meanHz,snr:network.snr,area:network.area})
 }
 assert.equal(new Set(checks.map(x=>x.planeFraction.toFixed(6))).size,4)
 console.log(JSON.stringify({passed:true,cases,source:'sdss0651',days:180,checks}))
})().catch(err=>{console.error(err);process.exitCode=1})
