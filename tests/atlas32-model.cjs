'use strict'
const assert=require('node:assert/strict')
;(async()=>{
 const {invert,project,center,width,calculator,metrics,layers,mapCSV,buildGrid}=await import('../static/network/atlas32.mjs')
 const {defaults,IDS}=await import('../static/network/model.mjs')
 const {spectra,noiseCSV}=await import('../static/network/sky-charts.mjs')
 const {createSurvey}=await import('../static/network/science32.mjs')
 const all=Object.fromEntries(IDS.map(k=>[k,1]))
 const job={s:{...defaults},plan:{days:30,start:0,selected:IDS,duty:all,seasonal:true},nx:36,
   options:{kind:'tone',foreground:1,mass:26,ecc:.25,acc:all,oms:all}}
 const n=job.nx**2/2,run=calculator(job),packed=run(0,n)
 assert.deepEqual(packed.slice(101*width,160*width),run(101,160))
 let spatial=0,delta=0
 for(let i=0;i<n;i++){
   const [a,b]=center(i,job.nx),[u,v]=invert(...project(a,b))
   spatial=Math.max(spatial,Math.abs(u-a),Math.abs(v-b))
 }
 assert(spatial<1e-10)
 assert.equal(invert(1,.1),null)
 assert.deepEqual(invert(0,1),[180,90])
 const full=createSurvey(job.s,job.plan,{...job.options,quality:'full'})
 for(let i=0;i<n;i+=31){
   const p=full.point(...center(i,job.nx))
   for(const [j,id] of layers.entries()){
     const x=packed[width*i+4*j]
     delta=Math.max(delta,Math.abs(p[id].snr/x-1))
   }
 }
 assert(delta<.001)
 for(const layer of layers)for(const metric of metrics){
   const g=buildGrid(job,packed,metric,layer)
   assert(g.valid>0||metric==='area')
   if(g.valid&&!g.flat)assert.equal(g.scale(g.min),+(metric==='area'))
   assert.equal(g.valid,g.rgba.filter((v,i)=>i%4===3&&v===255).length)
   if(metric==='gain')assert(g.max<=Math.sqrt(3)+1e-10&&g.min>=1-1e-10)
 }
 const lines=mapCSV(job,packed).trim().split('\n').map(r=>r.split(','))
 assert.equal(lines.length,n+1)
 assert(lines.every(r=>r.length===lines[0].length&&!r.includes('NaN')))
 assert(Math.abs(+lines[1][2]*n-4*Math.PI)<1e-10)
 const spec=spectra(job.options)
 assert.equal(spec.length,601)
 assert(spec[200].det[0].asd>spec[200].det[0].instrumentAsd)
 assert.equal(noiseCSV(spec,job.options).trim().split('\n').length,602)
 const absent=buildGrid(job,new Float64Array(packed.length).fill(NaN),'area','network')
 assert.equal(absent.valid,0)
 assert(!absent.rgba.some(Boolean))
 console.log(JSON.stringify({passed:true,n,spatial,delta,columns:lines[0].length}))
})().catch(e=>{console.error(e);process.exitCode=1})
