'use strict'
const assert=require('node:assert/strict'),path=require('node:path')
const root=path.join(__dirname,'../static/events')
const catalog=require(root+'/catalog.json')
const bg=require(root+'/timing-background.json')
;(async()=>{
 const {check,anchor,stepMS,gps}=await import('../static/events/model.mjs')
 const {windows,lightTime,compute,closure,correlate,lagCSV,rawCSV}=await import('../static/events/timing-model.mjs')
 const close=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<tol,[a,b].join(' ≠ '))
 const quantile=(a,p)=>{
   const values=a.slice().sort((x,y)=>x-y),i=p*(a.length-1),j=Math.floor(i)
   return values[j]+(i-j)*(values[j+1]-values[j])
 }
 const w=Float64Array.from({length:300},(_,i)=>Math.sin(i*i*.078)+Math.cos(i*.112))
 const y=Float64Array.from(w,(_,i)=>i<9?0:5-2*w[i-9])
 const known=correlate(w,y,200,20,135)
 assert.equal(known.peak,9);close(known.coefficient,-1)
 assert.equal(correlate(y,w,200,20,135).peak,-9)
 assert.throws(()=>correlate(w,new Float64Array(300),200,20,135),RangeError)
 assert.throws(()=>correlate(w,y,220,60,135),RangeError)
 assert.throws(()=>correlate(w,y,201,20,135),RangeError)
 close(lightTime(bg.vertices,'H1','L1'),10.013,1e-3)
 close(lightTime(bg.vertices,'H1','V1'),27.29,.02)
 close(lightTime(bg.vertices,'L1','V1'),26.45,.02)
 assert.deepEqual(bg.centers,Array.from({length:44},(_,j)=>((j<22?2.25:19.25)+(j%22)/2)*4096))
 const report={passed:false,curves:0,points:0,offSourceScans:0,streams:0,events:[]}
 for(const event of catalog.events){
   const {streams}=check(require(root+'/'+event.name+'.json'),event)
   report.streams+=Object.keys(streams).length
   const values={event:event.name}
   assert.throws(()=>compute({...event,sha256:'0'},streams,bg,820))
   assert.throws(()=>compute(event,streams,bg,400))
   for(const n of windows){
     const rows=compute(event,streams,bg,n)
     const exported=lagCSV(event,rows,n).trim().split('\n').slice(1)
     const white=rawCSV(event,streams,n).trim().split('\n').slice(1)
     assert.equal(rows.length,event.files.V1?3:1)
     assert.equal(white.length,n)
     assert.equal(white[0].split(',')[0],gps(event,-n/2))
     assert.equal(+white[n/2].split(',')[2],streams.H1.white[anchor])
     assert.equal(white[0].split(',').length,2+Object.keys(event.files).length)
     assert.equal(exported.length,rows.reduce((s,d)=>s+d.r.length,0))
     assert.equal(exported.filter(s=>s.endsWith(',1')).length,rows.length)
     if(n===820){
       values.peaks=rows.map(r=>[r.id,r.peak,r.coefficient,r.bg.p95])
       values.closureMs=closure(rows)
       if(event.name==='GW170814'){
         assert.deepEqual(rows.map(r=>r.peak),[-33,26,56])
         assert.equal(closure(rows),-3*stepMS)
       }
       if(event.name==='GW150914'){assert.equal(closure(rows),null);assert.equal(rows[0].peak,-30)}
     }
     for(const d of rows){
       assert.equal(d.bg.maxima.length,44)
       assert.equal(d.peak,d.bg.check[0])
       close(d.coefficient,d.bg.check[1],1e-12)
       assert(d.bound*stepMS<=d.ms&&(d.bound+1)*stepMS>d.ms)
       close(d.bg.p95,quantile(d.bg.maxima,.95),1e-6)
       close(d.bg.median,quantile(d.bg.maxima,.5),1e-6)
       const x=streams[d.a].white.slice(anchor-n/2,anchor+n/2)
       for(const [j,r] of d.r.entries()){
         const i=anchor-n/2+j-d.bound
         const yd=streams[d.b].white.slice(i,i+n)
         const mean=a=>a.reduce((u,v)=>u+v,0)/a.length
         const ax=mean(x),ay=mean(yd)
         const dot=(u,a,v,b)=>u.reduce((s,x,k)=>s+(x-a)*(v[k]-b),0)
         close(r,dot(x,ax,yd,ay)/Math.sqrt(dot(x,ax,x,ax)*dot(yd,ay,yd,ay)),1e-12)
         assert(d.bg.low[j]<d.bg.high[j]&&d.bg.low[j]>=-1&&d.bg.high[j]<=1)
         report.points++
       }
       report.curves++;report.offSourceScans+=d.bg.maxima.length
     }
   }
   report.events.push(values)
 }
 assert.equal(report.curves,33)
 assert.equal(report.offSourceScans,1452)
 assert.equal(report.streams,13)
 report.passed=true
 console.log(JSON.stringify(report))
})().catch(e=>{console.error(e);process.exitCode=1})
