// Reference values in emri-kerr-reference.json:
// KerrGeoPy 0.9.3 with abs(a), x=sign(a) and positive |L|, |Ωφ|.
// FEW KerrEccEqFluxData.h5 raw grid A[40,22,49], A[95,40,31],
// B[10,11,17], B[24,10,28] with p_s supplied by KerrGeoPy.
// pybhpt 1.1.1 direct sum at every 17th sample in teuk-check.json,
// before angular interpolation. Rebuild with emri-kerr-inputs.py.
'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const ref=require('./emri-kerr-reference.json')
const load=(key,hash)=>{
 const b=fs.readFileSync(__dirname+'/../static/'+key)
 assert.equal(crypto.createHash('sha256').update(b).digest('hex'),hash)
 return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
}
;(async()=>{
 const {geodesic,inspiral,tau}=await import('../static/emri/model.mjs')
 const {teukSHA,kerrSHA,kerrFlux,separatrix,teukModes,teukSeries}=await import('../static/emri/kerr.mjs')
 const {C,D,lambda,ephemeris,orbitSHA,links}=await import('../static/tdi/model.mjs')
 const {sky,positionAt,incident,link,response}=await import('../static/emri/response.mjs')
 const {max,abs,hypot}=Math
 const errors={}
 function check(key,err,tol){
  assert(err<tol,key+' = '+err)
  errors[key]=max(err,errors[key]||0)
 }
 const flux=kerrFlux(load('emri/kerr-flux.bin',kerrSHA))
 const source=JSON.parse(new TextDecoder().decode(load('emri/teukolsky.json',teukSHA)))
 for(const [a,p,e,sep,E,L,wr,wp] of ref.geodesics){
  const o=geodesic(p,e,1024,a)
  for(const [i,x] of [separatrix(a,e),o.energy,o.angular,tau/o.period,o.omega].entries())
   check('relativeGeodesic',abs(x/[sep,E,L,wr,wp][i]-1),1e-11)
  const v=inspiral(flux,p,e,300,a).at(-1)
  check('absoluteStop',abs(v.p-separatrix(a,v.e)-.25),1e-8)
  assert(v.e>0&&v.e<e&&v.time>0)
 }
 for(const [p,e,a,E,L] of ref.flux){
  const [x,y]=flux(p,e,a)
  check('relativeFlux',max(abs(x/E-1),abs(y/L-1)),2e-7)
 }
 const orbit=geodesic(8,.35,1024,.7)
 assert.equal(source.modes.length,204)
 for(const [j,angle] of ref.theta.entries()){
  const wave=teukSeries(teukModes(source,angle),0,6*orbit.period/204,205,1)
  for(const [k,n] of ref.indices.entries())for(const field of ['plus','cross'])
    check('absoluteTeukolsky',abs(wave[field][n]-ref[field][j][k]),1e-9)
 }
 const basis={k:[0,0,1],p:[1,0,0],q:[0,1,0]},L=3e9,w=.15,delta=w*L/(2*C)
 for(const t of [0,2.408,100]){
  const v=link((t,i)=>[L*(i-1),0,0],basis,(x,A)=>A*Math.cos(x*w),1,2,t)
  const y=-Math.PI*L/lambda*Math.cos(t*w-delta)*Math.sin(delta)/delta
  check('relativeSinc',abs(v.phase/y-1),5e-8)
 }
 const position=ephemeris(load('tdi/orbit.bin',orbitSHA)),at=positionAt(position,120,150000)
 for(const t of [-81.1,0,13.15,4000,86401,144444])for(let i=1;i<=3;i++){
  const a=at(t,i),b=position(120*D+t,i)
  check('position_m',hypot(...a.map((x,i)=>x-b[i])),.001)
 }
 const wave=incident(orbit,{mass:1e6,mu:10,distance:1000,inclination:42},source)
 const settings={lon:133,lat:-32,psi:54,day:120}
 const {k,p,q}=sky(settings)
 for(let i=0;i<3;i++)check('basis',abs(p[(i+1)%3]*q[(i+2)%3]-p[(i+2)%3]*q[(i+1)%3]-k[i]),1e-12)
 const channels={}
 wave.data=wave.data.filter((_,i)=>i%256===0)
 for(const channel of [...links,...'XYZAET']){
  const s=response(wave,position,{...settings,channel})
  channels[channel]=s.map(v=>v.phase)
  assert(s.every(v=>Number.isFinite(v.phase)&&(!links.includes(channel)||v.tau>9&&v.tau<11)))
  assert(hypot(...channels[channel])>0)
 }
 const {X,Y,Z,A,E,T}=channels
 for(const i of X.keys())check('orthogonalPhase',abs(hypot(A[i],E[i],T[i])/hypot(X[i],Y[i],Z[i])-1),1e-13)
 assert.notDeepEqual(channels['12'],channels['21'])
 console.log(JSON.stringify({maxErrors:errors,validatedChannels:Object.keys(channels)}))
})().catch(e=>{console.error(e);process.exitCode=1})
