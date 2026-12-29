'use strict'
// No libraries needed. Run from a clean checkout: node tests/tdi-model.cjs
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path'),vm=require('node:vm')
async function test(){
 const {experiment,rms,links,dt,D,N,spectrum,orbitSHA,ephemeris,geometry,defaults,C,signals}=await import('../static/tdi/model.mjs')
 const data=f=>fs.readFileSync(path.join(__dirname,'..',f))
 const bin=data('static/tdi/orbit.bin')
 assert(bin.equals(data('src/data/orbit.bin')))
 assert.equal(crypto.createHash('sha256').update(bin).digest('hex'),orbitSHA)
 const bytes=bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength)
 const legacy=data('src/ground/geometry.js.in').toString().split('const orbit3=')[1].split('})()')[0]+'})()'
 const old=vm.runInNewContext(legacy.replace('@@base64(data/orbit.bin)@@',bin.toString('base64')),{atob})
 const eph=ephemeris(bytes)
 let lightError=0,termsError=0,tests=0
 for(const day of [0,37,120,363]){
  const ge=geometry(eph,{...defaults,day})
  for(const id of links)for(const t of [423,784,2300,4606]){
   const a=+id[0],b=+id[1]
   const tau=old.delay(day+t/D,a-1,b-1)
   lightError=Math.max(lightError,Math.abs(tau-ge.leg(a,b,t).tau));tests++
  }
 }
 assert(lightError<2e-11,'Independent orbit comparison '+lightError)
 const report={tests,lightError,rms:[]}
 for(const opts of [{},{day:0,geometry:'equal'},{vertex:2,geometry:'frozen'},{vertex:3,bias:-10},{geometry:'frozen',bias:1},{laser:0},{h:0,secondary:0},{bias:10,day:363}]){
  const r=experiment(bytes,opts)
  const vals=r.channels.map(x=>rms(x.laser))
  report.rms.push([opts,vals])
  if(opts.geometry==='equal')assert.deepEqual(vals,[0,0,0])
  if(opts.geometry==='frozen'&&!opts.bias)assert(vals[0]>0&&vals[1]===0&&vals[2]===0)
  if(opts.bias)assert(vals[2]>1e-9)
  if(opts.laser===0)assert.deepEqual(vals,[0,0,0])
  if(opts.h===0)assert(r.channels.every(x=>rms(x.gw)===0&&rms(x.other)===0))
  if(!Object.keys(opts).length)assert(vals[0]>10&&vals[1]<.001&&vals[1]>1e-6&&vals[2]<1e-8&&vals[2]>1e-12&&rms(r.channels[2].gw)>1e-5)
  for(const j of [0,1,50,190,670,958,1550,2047]){
   const q=r.frame(j)
   for(let m=0;m<3;m++){
    const ch=r.channels[m]
    const [a,b]=q.steps.map(terms=>terms.slice(0,2<<m).reduce((x,y)=>x+y.total,0))
    termsError=Math.max(termsError,Math.abs((a-b)-ch.total[j]))
    assert(Math.abs(ch.total[j]-(ch.laser[j]+ch.gw[j]+ch.other[j]))<1e-15)
   }
  }
  for(const id of links)assert(r.raw[id].tau.every(x=>x>9&&x<11))
 }
 assert(termsError<1e-8,'Stable reduction vs naive '+termsError)
 const v=Float64Array.from({length:N},(_,j)=>.007*Math.sin(2*Math.PI*18*j/N))
 assert(Math.abs(spectrum(v)[18]-.007)<1e-14)
 const p=signals(defaults).P[1]
 const hz=Float64Array.from({length:N},(_,j)=>(p(j*dt+.001,0)-p(j*dt-.001,0))/(.002*2*Math.PI))
 assert(Math.abs(rms(hz)-defaults.laser)<1e-5)
 report.hz=rms(hz);report.termsError=termsError
 console.log(JSON.stringify(report,null,2))
}
test().catch(e=>{console.error(e);process.exitCode=1})
