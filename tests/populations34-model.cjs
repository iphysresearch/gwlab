const assert=require('node:assert/strict')
;(async()=>{
 const {verify}=await import('../static/events/gwtc3-model.mjs')
 const {events}=verify(require('../static/events/gwtc3.json'))
 const {value,axes,scale,norm,distribution,select,quantile,params,fromParams,compare,curvesCSV,networks,groups}=await import('../static/events/populations-model.mjs')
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
 assert.equal(traces.length,40)
 assert.equal(traces.filter(e=>e.run==='O3a').length,16)
 assert.equal(traces.filter(e=>e.run==='O3b').length,14)
 assert.equal(traces.filter(e=>e.strain.product==='BayesWave').length,11)
 const streams=traces.reduce((n,e)=>n+Object.keys(e.strain.files).length,0)
 assert.equal(streams,74)
 const counts={},coefficients={}
 for(const site of networks){
  const state={...defaults,site,metric:'z',split:'wave'}
  counts[site]=select(events,state).length
  assert.deepEqual(fromParams(params(state)),state)
 }
 assert.deepEqual(counts,{any:90,H1:27,L1:31,V1:16,'H1+L1':19,'H1+L1+V1':9,GWOSC:29,BayesWave:11})
 for(const kind of groups){
  coefficients[kind]={}
  for(const k in axes){
   const d=compare(events,kind,k),{rows,peak}=d
   const parts={
    O3:['O3a','O3b'].map(r=>events.filter(e=>e.run===r)),
    epoch:[events.slice(0,11),events.slice(11)],
    wave:[events.filter(e=>!e.strain),traces],
    loud:[events.filter(e=>e.fields[5][0]<12),events.filter(e=>e.fields[5][0]>=12)]
   }[kind]
   assert.deepEqual(d.counts,parts.map(a=>a.length))
   assert.equal(rows.length,new Set(parts.flat().map(e=>value(e,k))).size)
   for(const row of rows){
    const n=parts.map(a=>a.filter(e=>value(e,k)<=row.x).length)
    assert.deepEqual(row.n,n)
    assert.deepEqual(row.f,n.map((m,i)=>m/parts[i].length))
    assert.equal(row.gap,Math.abs(row.f[0]-row.f[1]))
   }
   assert.deepEqual(rows.at(-1).f,[1,1])
   assert.equal(peak.gap,Math.max(...rows.map(r=>r.gap)))
   assert.equal(curvesCSV(d).trim().split('\n').length,rows.length+1)
   coefficients[kind][k]=peak.gap
  }
 }
 const tie=compare(['O3b','O3a','O3a'].map(run=>({...events[0],run})),'O3','spin')
 assert.equal(tie.rows.length,1);assert.equal(tie.peak.gap,0)
 const empty=compare(traces,'wave','spin')
 assert.equal(empty.peak,null);assert(empty.rows.every(r=>r.gap==null&&r.f[0]===null))
 assert(!/NaN|Infinity|null/.test(curvesCSV(empty)))
 assert.deepEqual(compare([],'O3','spin').rows,[])
 assert.deepEqual(fromParams(new URLSearchParams('site=bad&metric=bad&split=bad&mass=abcd&run=O4&snr=bad&z=1,0&spin=0,NaN')),defaults)
 console.log(JSON.stringify({passed:true,events:events.length,bins,medians,traces:traces.length,streams,counts,coefficients}))
})().catch(e=>{console.error(e);process.exitCode=1})
