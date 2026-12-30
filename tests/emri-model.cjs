// Offline EMRI numerical regression. The six comparison points are produced
// independently by tests/emri-reference.py. No Python runtime required here.
'use strict'
const assert=require('node:assert/strict')
const {readFileSync:read}=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
;(async()=>{
 const m=await import('../static/emri/model.mjs')
 const bytes=read(path.join(__dirname,'../static/emri',m.fluxFile))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),m.fluxSHA)
 const flux=m.table(bytes.toString())
 assert.throws(()=>m.geodesic(7,.5))
 assert.throws(()=>m.table('invalid'))
 assert.throws(()=>flux(60,.5))
 const summary={relPeriod:0,relAzimuth:0,relEndTime:0,absEndE:0}
 for(const v of require('./emri-reference.json')){
  const {p,e}=v,orb=m.geodesic(p,e)
  const end=m.inspiral(flux,p,e).at(-1)
  summary.relPeriod=Math.max(summary.relPeriod,Math.abs(orb.period/v.period-1))
  summary.relAzimuth=Math.max(summary.relAzimuth,Math.abs(orb.advance/v.advance-1))
  summary.relEndTime=Math.max(summary.relEndTime,Math.abs(end.time/v.slowTime-1))
  summary.absEndE=Math.max(summary.absEndE,Math.abs(end.e-v.eEnd))
  assert(Math.abs(end.p-6-2*end.e-m.cutoff)<1e-7)
  assert(Math.abs(orb.at(orb.period/2).r-orb.ra)<1e-9)
  const {Edot,Ldot,pdot,edot}=m.rates(flux,p,e)
  assert(Edot<0&&Ldot<0&&pdot<0&&Number.isFinite(edot))
 }
 assert(summary.relPeriod<1e-11&&summary.relAzimuth<1e-11)
 assert(summary.relEndTime<3e-9&&summary.absEndE<3e-8)
 const o=m.geodesic(12,0)
 assert(Math.abs(o.omega-1/12**1.5)<1e-14)
 assert(Math.abs(o.advance/m.tau-Math.sqrt(2))<1e-12)
 const h=m.polarizations(o,o.at(0),0,10,1000)
 assert(Math.abs(h.plus/(-4*10*m.tSun*m.light/(1000*m.mpc*12))-1)<1e-12)
 assert.equal(h.cross,0)
 // Finite-difference projected quadrupole as an independent sign/normalization check.
 let maxError=0
 const body=m.geodesic(10,.55),scale=10*m.tSun*m.light/(1000*m.mpc),i=.72
 const projected=t=>{
  const {r,phi}=body.at(t),x=r*Math.cos(phi)*Math.cos(i),y=r*Math.sin(phi)
  return [x*x-y*y,2*x*y]
 }
 for(let j=0;j<=32;j++){
  const t=j*body.period/32,dt=.04,a=projected(t),b=projected(t-dt),c=projected(t+dt)
  const {plus,cross}=m.polarizations(body,body.at(t),i,10,1000)
  for(const k of [0,1])maxError=Math.max(maxError,Math.abs((b[k]+c[k]-2*a[k])/dt**2-[plus,cross][k]/scale))
 }
 assert(maxError<3e-5)
 const fft=m.spectrum(Array.from({length:4097},(_,n)=>({plus:.23*Math.cos(m.tau*27*n/4096)})),'plus')
 assert(Math.abs(fft[27]-.23)<1e-12)
 console.log(JSON.stringify({...summary,maxScaledQuadrupoleError:maxError,passed:true}))
})().catch(e=>{console.error(e);process.exitCode=1})
