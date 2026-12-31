const assert=require('node:assert/strict')
;(async()=>{
 const {verify}=await import('../static/events/gwtc3-model.mjs')
 const {verifySelection,selectBins,forecast,primary,readSettings,csv}=await import('../static/events/selection-model.mjs')
 const {events}=verify(require('../static/events/gwtc3.json'))
 const data=verifySelection(require('../static/events/selection36.json'),events)
 const close=(a,b,t=1e-11)=>assert(Math.abs(a-b)<t,[a,b])
 const defaults={early:10,late:1,alpha:2.3,bin:4}
 assert.deepEqual(readSettings(new URLSearchParams()),defaults)
 assert.deepEqual(readSettings(new URLSearchParams('early=9999&late=-1&alpha=n&bin=100')),defaults)
 assert.deepEqual(readSettings(new URLSearchParams('early=9&late=.1&alpha=-1.23&bin=0')),{early:9,late:.1,alpha:-1.23,bin:0})
 assert.throws(()=>selectBins(data,events,{...defaults,early:5}))
 for(const change of [m=>m.runs.o2[10][2][0]=-1,m=>m.runs.o3[1][0][2]=0,m=>m.runs.o1[9].pop(),m=>m.catalogFAR={}]){
  const copy=structuredClone(data);change(copy);assert.throws(()=>verifySelection(copy,events))
 }
 const sum=arr=>arr.reduce((s,x)=>s+x,0)
 for(const a of [-4,0,1-1e-13,1,2.3,6])close(sum(primary(a)),1)
 close(primary(1)[0],Math.log(1.5)/Math.log(7))
 close(primary(1+1e-13)[0],primary(1)[0])
 for(const p of primary(0))close(p,1/12)
 const results=[]
 for(const early of [9,10,11])for(const late of [.1,1,10]){
  const params={early,late}
  const sample=selectBins(data,events,params)
  const result=forecast(sample,2.3)
  const {rows,count,recovered,folded,naive,efficiency,ess}=result
  const names=rows.flatMap(b=>b.events)
  assert.equal(names.length,new Set(names).size)
  assert.equal(count,names.length)
  assert(ess>0&&ess<=recovered&&recovered<data.inDomain)
  assert(rows.every(r=>r.ess>500&&r.ess<=r.recovered&&r.efficiency>0&&r.efficiency<.15))
  for(const key of ['detected','intrinsic','observed'])close(sum(rows.map(r=>r[key])),1)
  for(const r of rows)close(r.detected,r.intrinsic*r.efficiency/efficiency)
  const score=(alpha,field)=>sum(forecast(sample,alpha).rows.map(r=>r.events.length*Math.log(r[field])))
  for(const [a,k] of [[folded,'detected'],[naive,'intrinsic']]){
    assert(score(a,k)>=score(a+.01,k)&&score(a,k)>=score(a-.01,k))
  }
  assert(folded>naive)
  if(early===10&&late===1){
    assert.deepEqual([count,recovered,naive,folded],[59,23576,.71,2.62])
    close(efficiency,0.0205387295788077)
    close(ess,19601.131127038116,1e-6)
    close(rows[0].efficiency,0.0051634954974096306)
    close(rows[11].efficiency,0.113707250345887)
    assert.throws(()=>forecast(sample,NaN))
    assert(rows[0].events.includes('GW151226'))
    assert(!rows[0].events.includes('GW170817'))
    const lines=csv(result,params).trim().split('\n')
    assert.equal(lines.length,13);assert(lines.every(l=>l.split(',').length===14))
  }
  results.push({early,late,count,recovered,naive,folded,efficiency,ess})
 }
 console.log(JSON.stringify({passed:true,retained:data.retained,inDomain:data.inDomain,results}))
})().catch(e=>{console.error(e);process.exitCode=1})
