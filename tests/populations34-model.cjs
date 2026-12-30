const assert=require('node:assert/strict')
;(async()=>{
 const {verify}=await import('../static/events/gwtc3-model.mjs')
 const {events}=verify(require('../static/events/gwtc3.json'))
 const {value,axes,scale,norm,distribution,select,quantile,params,fromParams}=await import('../static/events/populations-model.mjs')
 const defaults=fromParams(new URLSearchParams())
 let bins=0
 for(const k in axes){
  const list=distribution(events,k)
  const unique=new Set(list.flatMap(b=>b.events))
  assert.equal(unique.size,90)
  for(const e of events){
   const v=value(e,k)
   assert(Math.abs(scale(norm(v,k),k)-v)<1e-10)
  }
  for(const b of list){
   const state={...defaults,mass:['z','spin'].includes(k)?'primary':k,ranges:{[k]:[b.lo,b.hi]}}
   assert.deepEqual(select(events,state),b.events)
   assert.deepEqual(fromParams(params(state)),state)
   bins++
  }
 }
 const medians=['primary','spin','z'].map(k=>quantile(events,k,.5))
 ;[34.95,.055,.295].forEach((x,i)=>assert(Math.abs(medians[i]-x)<1e-10))
 const traces=select(events,{...defaults,wave:true})
 assert.equal(traces.length,14)
 assert.equal(traces.filter(e=>e.run==='O3a').length,6)
 assert.equal(traces.filter(e=>e.run==='O3b').length,8)
 assert.equal(traces.filter(e=>e.strain.product==='BayesWave').length,11)
 const streams=traces.reduce((n,e)=>n+Object.keys(e.strain.files).length,0)
 assert.equal(streams,20)
 assert.deepEqual(fromParams(new URLSearchParams('mass=abcd&run=O4&snr=bad&z=1,0&spin=0,NaN')),defaults)
 console.log(JSON.stringify({passed:true,events:events.length,bins,medians,traces:traces.length,streams}))
})().catch(e=>{console.error(e);process.exitCode=1})
