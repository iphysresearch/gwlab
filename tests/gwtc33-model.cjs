'use strict'
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto')
const read=(file,sha)=>{
 const data=fs.readFileSync(path.join(__dirname,'../static/events',file))
 if(sha)assert.equal(crypto.createHash('sha256').update(data).digest('hex'),sha)
 return JSON.parse(data)
}
;(async()=>{
 const {verify,filter,summarize,checkPE,csvEvents,csvGrid,periods}=await import('../static/events/gwtc3-model.mjs')
 const {check,power,rangeMS,csv}=await import('../static/events/model.mjs')
 const c=verify(read('gwtc3.json'))
 const runs=Object.fromEntries(periods.map(k=>[k,filter(c.events,k).length]))
 assert.deepEqual(runs,{O1:3,O2:8,O3a:44,O3b:35})
 assert.equal(csvEvents(c.events).trim().split('\n').length,91)
 let files=0,draws=0,grids=0,levels=0,streams=0
 const rejected=[],inputs=read('../../tests/gwtc35-inputs.json')
 const detectors={H1:0,L1:0,V1:0}
 let reused=0,added=0
 for(const e of c.events){
   if(e.pe){
     const p=checkPE(read('records/'+e.name+'-pe.json',e.pe.sha256),e)
     files++;draws+=p.count
     for(const [j,g] of p.pairs.entries()){
       grids++
       const [a,b]=[50,90].map(level=>{
         const s=summarize(g,level)
         assert.equal(s.total,p.count)
         assert(s.selected>=s.total*level/100)
         assert.equal(s.selected,g.counts.reduce((sum,v,k)=>sum+(s.mask[k]?v:0),0))
         const above=g.counts.filter(v=>v>s.limit).reduce((sum,v)=>sum+v,0)
         assert(above<s.total*level/100)
         for(const arr of [s.mx,s.my])assert.equal(arr.reduce((sum,v)=>sum+v,0),p.count)
         levels++
         return s
       })
       assert(a.mask.every((v,k)=>!v||b.mask[k]))
       if(e.name==='GW200311_115853'){
         const rows=csvGrid(e,g,j,90).trim().split('\n').slice(1)
         assert.equal(rows.length,g.n*g.n)
         assert(Math.abs(rows.reduce((s,r)=>s+Number(r.split(',')[9]),0)-1)<1e-10)
       }
     }
     const bad=structuredClone(p)
     bad.pairs[0].counts[0]++
     assert.throws(()=>checkPE(bad,e))
   }else assert.equal(e.name,'GW170817')
   if(!e.strain)continue
   const s=e.strain
   const row=check(read((s.legacy?'':'records/')+e.name+'.json',s.sha256),s)
   assert.deepEqual(Object.keys(row.streams),Object.keys(s.files))
   assert.equal(s.gps,e.gps)
   assert(Math.abs((+s.gps-s.start)*4096-s.zero)<.501)
   if(s.legacy){
     assert.equal(s.key,read('catalog.json').events.find(x=>x.name===e.name).key)
     assert.notEqual(e.key,s.key);reused++
   }
   if(inputs[e.name]){
     assert.deepEqual(inputs[e.name].unavailable,s.unavailable)
     assert.deepEqual(Object.keys(inputs[e.name].files),Object.keys(s.files))
     assert.equal(s.key,e.name==='GW190521'?'GW190521-v2':e.key)
   }
   for(const site of Object.keys(s.omitted))rejected.push(e.name+'-'+site)
   for(const [site,series] of Object.entries(row.streams)){
     const f=s.files[site]
     detectors[site]++
     if(inputs[e.name]){
       const ref=inputs[e.name].files[site]
       assert.equal(f.url,ref.url);assert.equal(f.sha256,ref.sha256)
       assert(f.url.endsWith('-'+s.start+'-32.hdf5'));added++
     }
     if(s.product==='BayesWave'){
       assert.equal(f.channel,site+':DCS-CALIB_STRAIN_CLEAN_SUB60HZ_C01_T1700406_v4')
       assert(f.rate===16384&&f.relativeSubtractionError<1e-6)
       assert(f.url.endsWith(f.file)&&f.md5.length===32&&f.sha256.length===64)
     }else if(s.gwpy){
       assert(!f.dqMask&&!f.injMask)
       assert.equal(f.x0+f.offset,s.start+s.phase/4096)
       assert.equal(f.sha256,read('../../tests/gwtc36-inputs.json')[e.name][site].sha256)
     }else{
       assert(f.dqMask.every(v=>(v&7)===7))
       assert(f.injMask.every(v=>v&1))
     }
     assert(power(series,0).every(Number.isFinite))
     const [lo,hi]=rangeMS([-300,150])
     const lines=csv([{series,event:s,site}],[-300,150]).trim().split('\n')
     assert.equal(lines.length,hi-lo+2)
     streams++
   }
 }
 assert.equal(files,89);assert.equal(draws,1932995)
 assert.equal(reused,5);assert.equal(added,29)
 assert.equal(Object.keys(inputs).length,15)
 const damaged=structuredClone(c)
 damaged.events.find(e=>e.strain).strain.gps='1000000000'
 assert.throws(()=>verify(damaged))
 assert.deepEqual(detectors,{H1:27,L1:31,V1:16})
 assert.equal(streams,74);assert.deepEqual(rejected,['GW200129_065458-L1'])
 console.log(JSON.stringify({passed:true,runs,files,draws,grids,levels,streams,reused,added,detectors,rejected}))
})().catch(e=>{console.error(e);process.exitCode=1})
