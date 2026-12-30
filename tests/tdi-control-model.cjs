// Test the measurement-only inverse, actual loop trajectory and propagated errors.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const buf=fs.readFileSync(path.join(__dirname,'../static/tdi/orbit.bin'))
const bytes=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length)
;(async()=>{
 const {instrument,ports,stages,channels}=await import('../static/tdi/instrument-model.mjs')
 const {estimateClocks,poles,stepResponse,tree}=await import('../static/tdi/control.mjs')
 const {N,rms}=await import('../static/tdi/model.mjs')
 const report={passed:false,sidePairs:0,clockRecovery:0,closure:0,servoMismatch:0,waveChange:0,beforeMismatch:0}
 const clean={calibrate:'sideband',sideRead:0,modulation:0}
 const pure=instrument(bytes,clean)
 // Rebuild the inverse using only differential beats and delays.
 const rows={}
 for(const id of ports){
  const {delta,refDelta,tau,remoteHz,upper,lower,refUpper,refLower}=pure.side[id]
  rows[id]={delta,refDelta,tau,remoteHz}
  const i=+id[0],j=+id[1]
  for(let n=0;n<N;n++){
   const t=512+2*n
   assert.equal((upper[n]-lower[n])/2,delta[n])
   assert(Math.abs(delta[n]/(2*Math.PI*remoteHz)-(pure.Q[j](t,tau[n])-pure.Q[i](t,0)))<2e-21)
   assert.equal((refUpper[n]-refLower[n])/2,refDelta[n])
   assert.equal(refDelta[n],0)
   report.sidePairs+=2
  }
 }
 const inverse=estimateClocks(rows)
 for(const i of [1,2,3]){
  const err=rms(inverse.q[i].map((v,k)=>v-pure.Q[i](512+2*k,0)))
  report.clockRecovery=Math.max(report.clockRecovery,err)
  assert(err<2e-21)
 }
 report.closure=inverse.closure[2]
 assert(inverse.closure[2]<inverse.closure[0]&&inverse.closure[2]<2e-21)
 const base=instrument(bytes).compute()
 const measured=instrument(bytes,{calibrate:'sideband'}).compute()
 const treeOn=instrument(bytes,{locking:'tree',calibrate:'sideband'}).compute()
 const uncal=instrument(bytes,{locking:'tree'}).compute()
 for(const m of [measured,treeOn]){
  const a=m.data.eta.A.clock
  assert(rms(a)>1e-9&&rms(a)<rms(base.data.eta.A.clock)/100)
  for(const key of channels){
   const d=m.data.eta[key]
   const difference=d.gw.map((v,j)=>v-base.data.eta[key].gw[j])
   report.waveChange=Math.max(report.waveChange,rms(difference))
   assert(rms(difference)<1e-12&&rms(d.laser)<5e-8)
   for(const stage of stages){
    const expected=m===measured?base:uncal
    const err=m.uncorrected[stage][key].map((v,j)=>v-expected.data[stage][key].clock[j])
    report.beforeMismatch=Math.max(report.beforeMismatch,rms(err))
    assert(rms(err)<1e-15)
   }
  }
 }
 assert.equal(Object.keys(treeOn.pll.loops).length,5)
 for(const id of ports.filter(p=>tree[p])){
  const v=treeOn.pll.loops[id]
  const m=uncal.raw[id][v.remote?'isi':'rfi']
  const e=v.error.map((x,j)=>x-m[j])
  report.servoMismatch=Math.max(report.servoMismatch,rms(e))
  assert(rms(e)<1e-9)
  assert(v.peak<Math.PI/2&&v.errRms>0&&v.errRms<.1)
  assert.deepEqual(v.error,uncal.pll.loops[id].error)
 }
 // A separate recurrence for a unit step verifies the pole placement.
 for(const [f,z] of [[.5,.8],[3,.8],[4,1.2],[8,.5],[8,1.2]]){
  const {kp,ki,stable,radius}=poles(f,z),s=stepResponse(f,z)
  assert.equal(stable,ki>0&&4-2*kp+ki>0&&kp>ki)
  assert.equal(stable,radius<1)
  for(let j=2;j<s.length&&isFinite(s[j]);j++)
   assert(Math.abs(s[j]-((2-kp)*s[j-1]-(1-kp+ki)*s[j-2]+ki))<2e-12)
  if(f===3)assert(Math.abs(s.at(-1)-1)<1e-10)
 }
 const rejected=instrument(bytes,{locking:'tree',natural:8,damping:.5})
 assert(!rejected.pll.closed&&!rejected.pll.stable)
 const impaired=instrument(bytes,{locking:'tree',natural:.5})
 assert(impaired.pll.stable&&impaired.pll.loops['21'].peak>Math.PI/2)
 const remote=instrument(bytes,{...clean,geometry:'frozen',day:363.94,locking:'tree',bias:30}).compute()
 assert(rms(remote.data.eta.A.laser)>1e-7)
 const source={kind:'mbhb',k:[0,0,1],p:[1,0,0],q:[0,1,0],inc:35,phase:.9,duration:2800,cursor0:512,tc:3100,sec:1024}
 const finite=instrument(bytes,{source,f:1,h:34,day:65.9875,locking:'tree',calibrate:'sideband'}).compute()
 const count=finite.data.eta.A.gw.filter(Number.isFinite).length
 assert(count>1000&&count<1400&&finite.data.eta.A.clock.every(Number.isFinite))
 Object.assign(report,{before:rms(base.data.eta.A.clock),after:rms(measured.data.eta.A.clock),closed:rms(treeOn.data.eta.A.clock),pole:treeOn.pll.radius,count,passed:true})
 console.log(JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
