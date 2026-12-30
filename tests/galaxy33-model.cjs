'use strict'
const assert=require('node:assert/strict')
;(async()=>{
 const get=k=>import('../static/network/'+k+'.mjs')
 const {vec,dot,lift,ellipseOffsets,track,density,closest}=await get('galaxy-geometry')
 const {read,params,seriesCSV,matrixCSV,steps,selectWindow,catalogCSV,cadenceCSV}=await get('galaxy-io')
 const {catalog,nodes}=await get('population33')
 const {evolution}=await get('covariance33')
 const {camera}=await get('globe32')
 const eps=1e-10,rad=Math.PI/180
 const a=read(new URLSearchParams()),run=evolution(a.s,a.plan,a.settings,nodes)
 assert.deepEqual(read(params(a)),a)
 let maxError=0,count=0
 for(const lon of [0,13,161,359.999])for(const lat of [-90,-87,0,45,90])for(const angle of [0,39,90,175]){
   const center=vec(lon,lat),offsets=ellipseOffsets({status:'ok',major:21,minor:.5,angle})
   const basis=camera(lon,lat),curve=lift({lon,lat},offsets)
   for(const [j,p] of curve.entries()){
     const [e,n]=offsets[j],r=Math.hypot(e,n)
     maxError=Math.max(maxError,Math.abs(dot(center,p)-Math.cos(r*rad)),Math.abs(dot(p,p)-1),
       Math.abs(dot(p,basis.west)+e/r*Math.sin(r*rad)),Math.abs(dot(p,basis.down)+n/r*Math.sin(r*rad)))
     count++
   }
 }
 assert(maxError<eps)
 const {frames,highCadence:h}=run
 assert.equal(frames.length,97)
 assert.equal(h.time.length,2977)
 for(const [j,f] of frames.entries()){
   const t=track(frames,j,'network')
   assert.equal(!!t.length,f.network.status==='ok')
   if(t.length)assert.equal(t.at(-1).index,j)
   assert(t.every(v=>v.index<=j))
   assert.deepEqual(h.modulation[j*31],f.modulation)
   assert.deepEqual(h.correlations[j*31],f.correlations)
   const [l,r]=selectWindow({...a,index:j,window:10},run)
   assert(l>=0&&r<h.time.length&&l<=j*31&&r>=j*31)
 }
 const stars=catalog.map(p=>({...p,v:vec(p.lon,p.lat)}))
 for(const p of stars)assert.equal(closest(stars,p.lon,p.lat).id,p.id)
 assert.equal(density(stars).rgba.length,224*112*4)
 const first=frames.find(f=>f.network.area)
 assert(first.network.area>frames.at(-1).network.area)
 assert.equal(a.id,'sdss0651')
 assert(Math.abs(frames.at(-1).network.snr-24.39472721157516)<1e-5)
 const mal=read(new URLSearchParams('source=unknown&days=999&season=1&frequency=Infinity&lon=500&lat=-91&amplitude=0&fg=9&mode=clean&against=clean&frame=999'))
 assert.equal(mal.id,'custom');assert.equal(mal.index,steps);assert.equal(mal.s.lat,-90);assert.equal(mal.s.amplitude,1e-23)
 assert.deepEqual(read(params(mal)),mal)
 const stats={}
 for(const [key,raw,size] of [['evolution',seriesCSV(a,frames),97],['matrix',matrixCSV(a,frames),3492],['catalog',catalogCSV(catalog),1718],['cadence',cadenceCSV(a,h),2977]]){
   assert(!/undefined|NaN|Infinity/.test(raw))
   const rows=raw.trim().split('\n').map(r=>r.split(','))
   assert(rows.every(r=>r.length===rows[0].length))
   assert.equal(rows.length,size+1)
   stats[key]=[size,rows[0].length]
 }
 console.log(JSON.stringify({passed:true,maxError,count,stats,first:first.day,final:frames.at(-1).network}))
})().catch(e=>{console.error(e);process.exitCode=1})
