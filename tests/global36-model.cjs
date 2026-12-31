'use strict'
const assert=require('node:assert/strict')

;(async()=>{
 const global=await import('../static/network/global-model.mjs')
 const blind=await import('../static/network/blind-model.mjs')
 const close=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<tol,x+' != '+y)
 const run=global.solve(),last=run.frames.at(-1),file=global.encode(run)
 assert.equal(run.frames.length,5)
 const counts=run.frames.map(r=>r.bands.reduce((a,b)=>a+b.components.length,0))
 assert.deepEqual(counts,[0,4,8,10,11])
 assert.equal(last.stop,'threshold')
 assert.deepEqual(last.bands.map(b=>b.matches.length),[2,3,4,2])
 assert(last.bands.every(b=>b.peak.snr<run.threshold&&b.rms>.9&&b.rms<1.1))
 close(last.spectrum.A,1,.12)
 close(last.spectrum.beta,-1,.15)
 assert(last.spectrum.loss<run.frames[0].spectrum.loss)
 const m=global.frequencies.map((_,i)=>global.receiver(i,run.days))
 assert.deepEqual(global.decode(file).data,run.data)
 assert.deepEqual(blind.decode(global.centerFile(run)).data,run.data[2])
 assert.deepEqual(blind.simulate(blind.instrument(run.days)).data,run.data[2])
 assert.deepEqual(Object.keys(file).sort(),['N','bands','days','schema'])
 for(const change of [{days:91},{seed:35},{truth:[]},{N:100},{bands:file.bands.slice(1)},
  {bands:[...file.bands].reverse()}])assert.throws(()=>global.decode({...file,...change}))
 for(const x of [NaN,Infinity,1e7,'0',null]){
  const corrupted=structuredClone(file)
  corrupted.bands[2].data[0]=x
  assert.throws(()=>global.decode(corrupted))
 }
 const eig=m.map(global.eigenbasis)
 let previous=Infinity,maxError=0
 for(const frame of run.frames){
  const fit=frame.spectrum
  assert(fit.loss<previous)
  previous=fit.loss
  assert(frame.gap<.0005)
  const data=frame.bands.map((b,i)=>{
   const w=fit.scales[i],q=blind.factor(m[i],w)
   const x=global.project(eig[i],b.residual),c=global.cost(x,w),z=1e-5
   const norm=q.whiten(b.residual).reduce((s,v)=>s+v*v,0)
   maxError=Math.max(maxError,Math.abs(c.loss-(norm/2+q.logDet)))
   close(c.loss,norm/2+q.logDet)
   close(c.chi,norm)
   close(c.score,(global.cost(x,w+z).loss-global.cost(x,w-z).loss)/(2*z),1e-4)
   const residual=run.data[i].slice()
   for(const star of b.components){
    const signal=blind.synth(m[i],star)
    signal.forEach((v,j)=>residual[j]-=v)
   }
   assert.deepEqual(residual,b.residual)
   return x
  })
  assert(global.reconstruct(data,'free').loss<=fit.loss+1e-8)
  assert(global.reconstruct(data,'fixed').loss>=fit.loss-1e-8)
 }
 const zero=global.reconstruct(eig.map(e=>global.project(e,new Float64Array(6144))))
 assert.equal(zero.A,0);assert.equal(zero.beta,null)
 // Same observations, intentionally unrelated simulation controls.
 const replay=global.solve({scene:'empty',days:90,background:0,seed:71},JSON.parse(JSON.stringify(file)))
 assert.equal(replay.truth,null)
 assert.equal(replay.days,run.days)
 for(const [i,frame] of run.frames.entries()){
  const repeat=replay.frames[i]
  close(frame.spectrum.loss,repeat.spectrum.loss,1e-10)
  frame.bands.forEach((b,j)=>assert.deepEqual(b.components,repeat.bands[j].components))
 }
 const blank=global.solve({scene:'empty',seed:71})
 assert.equal(blank.frames.length,1)
 assert.equal(blank.frames[0].stop,'threshold')
 console.log(JSON.stringify({passed:true,counts,A:last.spectrum.A,beta:last.spectrum.beta,
  losses:run.frames.map(d=>d.spectrum.loss),maxCholeskyError:maxError,
  replayLoss:previous,noInjectionsMaxPeak:Math.max(...blank.frames[0].bands.map(b=>b.peak.snr))}))
})().catch(e=>{console.error(e);process.exitCode=1})
