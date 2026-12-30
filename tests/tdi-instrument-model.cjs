// node tests/tdi-instrument-model.cjs
// Independent algebra on individual synthetic photoreceiver samples, plus
// end-to-end checks across all retarded combinations and samples.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const buf=fs.readFileSync(path.join(__dirname,'../static/tdi/orbit.bin'))
const bytes=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length)
;(async()=>{
 const {instrument,ports,types,stages,channels}=await import('../static/tdi/instrument-model.mjs')
 const {dt,N,C,experiment,rms}=await import('../static/tdi/model.mjs')
 const report={raw:0,delayed:0,rawError:0,delayError:0,transformError:0,phaseError:0,naiveError:0,passed:false}
 function eq(x,y,key,tol=1e-8){
  const err=Math.abs(x-y)
  assert.ok(err<=tol,key+' '+x+' vs '+y+' error '+err)
  report[key]=Math.max(err,report[key])
 }
 const sum=a=>a.reduce((s,v)=>s+v,0)
 for(const [name,o] of [['motion',{}],['ranging',{vertex:3,bias:30,day:75.97}],['static',{geometry:'frozen',day:0}],['equal',{geometry:'equal',day:363}],['clock',{correction:100,geometry:'orbit'}]]){
  const r=instrument(bytes,o),v=r.compute(),simple=experiment(bytes,o)
  const {isi,xi,eta}=v.data
  report[name]={laser:rms(eta.A.laser),clock:rms(eta.A.clock),bench:rms(eta.A.bench),gw:rms(eta.A.gw)}
  assert(rms(isi.A.bench)>.01&&rms(isi.A.laser)>10)
  assert(rms(xi.A.laser)>10&&rms(eta.A.tm)>0&&rms(eta.A.read)>0)
  assert(o.correction?rms(eta.A.clock)===0:rms(eta.A.clock)>1e-7)
  if(o.bias)assert(rms(eta.A.bench)>0&&rms(eta.A.laser)>1e-7)
  else{
   assert.equal(rms(eta.A.bench),0)
   if(o.geometry&&o.geometry!=='orbit')assert.equal(rms(eta.A.laser),0)
   else assert(rms(eta.A.laser)<1e-8)
  }
  // Rebuild both intermediate variables from the readouts only. No use of
  // any laser or injected component in this reconstruction.
  for(const k of [0,89,513,1050,2047]){
   const t=512+dt*k
   for(const id of ports){
    const [i,j]=id.split('').map(Number),h=6-i-j
    const a=r.read(id,t),b=r.read(''+j+i,t,a.use)
    const xi=sum(a.isi)-(sum(a.tmi)-sum(a.rfi)+sum(b.tmi)-sum(b.rfi))/2
    const eta=xi+(j===i%3+1?(sum(b.rfi)-sum(r.read(''+j+h,t,a.use).rfi)):(sum(r.read(''+i+h,t).rfi)-sum(a.rfi)))/2
    for(const f of ['isi','rfi','tmi'])eq(sum(a[f]),v.raw[id][f][k],'rawError')
    eq(xi,v.raw[id].xi[k],'rawError');eq(eta,v.raw[id].eta[k],'rawError')
    eq(a.use,a.tau+(id===v.bias?(o.bias||0)/C:0),'rawError')
    report.raw+=3
   }
   for(let vertex=0;vertex<3;vertex++){
    const s=r.mic(t,vertex,true)
    assert.equal(s.legs.length,16)
    for(const type of stages){
     const m=s.legs.reduce((acc,l)=>acc+l.sign*sum(l[type]),0)
     eq(m,v.data[type][channels[vertex]].total[k],'delayError')
     report.delayed+=16
    }
   }
  }
  // Both models share their wave and light times. The 18-reader version
  // must not change the GW response through either preprocessing stage.
  for(let k=0;k<N;k++){
   for(const s of stages){
    const table=v.data[s]
    eq(table[channels[(o.vertex||1)-1]].gw[k],simple.channels[2].gw[k],'phaseError',1e-14)
    for(const type of types){
     const [x,y,z,a,e,t]=channels.map(id=>table[id][type][k])
     const power=x*x+y*y+z*z
     eq(power/(power||1),(a*a+e*e+t*t)/(power||1),'transformError',1e-12)
    }
   }
  }
  report.naiveError=Math.max(report.naiveError,v.difference)
  assert(v.difference<1e-8)
 }
 const source={kind:'mbhb',k:[0,0,1],p:[1,0,0],q:[0,1,0],inc:35,phase:.9,duration:2800,cursor0:512,tc:3100,sec:1024}
 const r=instrument(bytes,{source,f:1,h:34,day:65.9875}).compute()
 const valid=r.data.eta.A.gw.filter(Number.isFinite).length
 assert(valid>1000&&valid<1600)
 assert(!Number.isFinite(r.data.eta.A.total[0])&&!Number.isFinite(r.data.eta.A.total.at(-1)))
 assert(r.data.eta.A.laser.every(Number.isFinite))
 // Six lasers are distinct and their frequency noise has the requested RMS.
 const lasers=instrument(bytes).P
 assert.equal(new Set(ports.map(id=>lasers[id](10,0))).size,6)
 for(const id of ports){
  const freq=Float64Array.from({length:N},(_,j)=>lasers[id](j*dt,-.001,.001)/(.002*2*Math.PI))
  assert(Math.abs(rms(freq)-30)<1e-5)
 }
 report.finiteInspiral=valid;report.passed=true
 console.log(JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
