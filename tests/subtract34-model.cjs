// Full deterministic case, blind non-catalog injection, null controls,
// direct discrete Fourier sum, likelihood checks and independent time quadrature.
'use strict'
const assert=require('node:assert/strict')
;(async()=>{
 const {simulate,experiment,search}=await import('../static/network/subtract-model.mjs')
 const {sourceFor}=await import('../static/network/population33.mjs')
 const {forecast}=await import('../static/network/forecast.mjs')
 const report={passed:false,checks:0,fftError:0,orthogonality:0,normalization:0}
 const max=(name,q)=>report[name]=Math.max(report[name],Math.abs(q))
 const dot=(w,x,b)=>{
   let a=0,c=0
   for(let j=0;j<w.length;j++){
    const p=2*Math.PI*b*((j+.5)/w.length-.5)
    a+=w[j]*(x[2*j]*Math.cos(p)+x[2*j+1]*Math.sin(p))
    c+=w[j]*(x[2*j+1]*Math.cos(p)-x[2*j]*Math.sin(p))
   }
   return Math.hypot(a,c)
 }
 const check=x=>{
  const {frames,grid,weights:w}=x
  assert(Math.abs(w.reduce((s,v)=>s+v*v,0)-1)<1e-12)
  assert(frames.length>0&&frames.length<=9&&frames.at(-1).stop)
  for(const [k,f] of frames.entries()){
   assert.equal(k,f.components.length)
   assert(f.pick&&Number.isFinite(f.loss)&&Number.isFinite(f.rms))
   if(k)assert(f.loss<frames[k-1].loss)
   if(k<frames.length-1)assert(f.pick.score>=x.cfg.threshold)
   if(f.stop==='threshold')assert(f.pick.score<x.cfg.threshold)
   for(const q of f.components)max('orthogonality',dot(w,f.residual,q.bin))
   for(let j=0;j<grid.length;j+=73){
    max('fftError',f.scores[j]-dot(w,f.residual,grid[j]));report.checks++
   }
   max('fftError',f.pick.score-dot(w,f.residual,f.pick.bin))
   assert.equal(new Set(f.pairs.map(q=>q[1])).size,f.pairs.length)
   for(const [i,j] of f.pairs)assert(Math.abs(f.components[i].bin-x.truth[j].bin)<=.5)
  }
  return frames.at(-1)
 }
 const x=experiment(),f=check(x)
 assert.equal(f.pairs.length,5);assert.equal(f.components.length,5)
 assert(f.remaining<.01&&Math.abs(f.rms-1)<.01)
 assert(Math.abs(f.pick.score-3.71562905528677)<1e-5)
 report.default={samples:x.N,grid:x.grid.length,steps:x.frames.length-1,peaks:x.frames.map(v=>v.pick.score),rms:f.rms,remaining:f.remaining,matched:f.pairs.length}
 assert.equal(check(experiment({count:0})).components.length,0)
 assert(check(experiment({count:0,threshold:3})).components.length>0)
 assert(check(experiment({days:30})).pairs.length<5)
 assert(check(experiment({threshold:15})).components.length<5)
 for(const cfg of [{source:'ztf0538',spacing:.25},{source:'ztf1539',foreground:0,count:6},
    {detector:'lisa',days:90,seed:293},{detector:'tianqin',spacing:.5},{detector:'taiji',foreground:4}])check(experiment(cfg))
 for(const days of [365.25,180,90,30]){
  const s=sourceFor('sdss0651'),y=simulate({foreground:0,days})
  const reference=forecast(s,{days,seasonal:false}).network.snr
  max('normalization',y.norm*s.amplitude*1e22/reference-1)
 }
 // A custom tone absent from the synthetic mixture, noise free and off grid.
 const b=12.14159265,A=19.6,phase=.618,stream=new Float64Array(x.N*2)
 x.weights.forEach((w,j)=>{
  const a=2*Math.PI*b*((j+.5)/x.N-.5)+phase
  stream[2*j]=A*w*Math.cos(a);stream[2*j+1]=A*w*Math.sin(a)
 })
 const test=search(stream,x.weights,x.T,5).frames
 assert.equal(test.length,2)
 const z=test[1].components[0]
 assert(Math.abs(z.bin-b)<1e-7&&Math.abs(z.phase-phase)<1e-7&&Math.abs(z.snr-A)<1e-7)
 report.blindError=Math.abs(z.bin-b)
 assert(report.orthogonality<1e-8&&report.fftError<1e-8&&report.normalization<1e-7)
 report.passed=true
 console.log(JSON.stringify(report))
})().catch(e=>{console.error(e);process.exitCode=1})
