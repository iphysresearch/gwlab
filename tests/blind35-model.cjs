'use strict'
const assert=require('node:assert/strict')
;(async()=>{
 const {N,carrier,fft,instrument,template,simulate,experiment,search,settings,challenge,decode,solve,
   associate,separation,estimate,factor,synth,W,H,scan}=await import('../static/network/blind-model.mjs')
 const near=(a,b,t=1e-8)=>assert(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),[a,b].join(' vs '))
 const maxDifference=(x,y)=>x.reduce((v,q,i)=>Math.max(v,Math.abs(q-y[i])),0)
 const norm=x=>Math.sqrt(x.reduce((a,b)=>a+b*b,0))
 const sum=(x,y,k=1)=>x.map((v,i)=>v+k*y[i])
 const m=instrument(365.25)
 const sim=simulate(m)
 const r=experiment(),first=r.frames[0],last=r.frames.at(-1)
 assert.equal(last.pairs.length,4);assert.equal(last.components.length,4)
 assert.equal(last.stop,'threshold');assert(last.peak.snr<7)
 assert(first.alpha>3&&last.alpha>1&&last.alpha<1.1)
 assert(last.mismatch<.004&&last.rms>.98&&last.rms<1.01)
 let residualError=0,maxAngle=0,maxFrequency=0,maxAmplitude=0
 for(const [i,frame] of r.frames.entries()){
  assert.equal(frame.components.length,i)
  assert.equal(frame.sky.length,W*H);assert.equal(frame.spectrum.length,4*m.bound+1)
  near(frame.best,Math.max(...frame.sky));near(frame.best,Math.max(...frame.spectrum))
  const residual=frame.components.reduce((v,c)=>sum(v,synth(m,c),-1),sim.data)
  residualError=Math.max(residualError,maxDifference(residual,frame.residual))
  assert(residualError<1e-11)
  assert(Math.abs(estimate(m,residual)-frame.alpha)<.00051)
  assert(frame.peak.snr+1e-7>=frame.best)
  const f=factor(m,frame.alpha)
  assert(maxDifference(f.color(f.whiten(residual)),residual)<1e-11)
  near(norm(f.whiten(residual))/Math.sqrt(12*N),frame.rms)
  for(const s of frame.components){
   const z=synth(m,s),x=f.whiten(z),v=f.whiten(residual)
   near(norm(x),s.snr)
   near(x.reduce((a,q,j)=>a+q*v[j],0),0,1e-8)
  }
 }
 for(const [i,j] of last.pairs){
  const p=last.components[i],t=r.truth[j]
  maxAngle=Math.max(maxAngle,separation(p,t))
  maxFrequency=Math.max(maxFrequency,1e9*Math.abs(p.f-t.f)/m.T)
  maxAmplitude=Math.max(maxAmplitude,Math.abs(p.h0/t.h0-1))
 }
 assert(maxAngle<1&&maxFrequency<.7&&maxAmplitude<.09)
 const wire=JSON.parse(JSON.stringify(challenge(r)))
 assert.deepEqual(Object.keys(wire).sort(),['N','carrier_Hz','data','days','schema'])
 const independent=solve({count:0,seed:71,background:0},wire)
 assert.equal(independent.truth,null);assert.equal(independent.frames.length,r.frames.length)
 assert.deepEqual(independent.frames.at(-1).components,last.components)
 for(const item of [null,{...wire,seed:35},{...wire,truth:[]},{...wire,days:3},
    {...wire,carrier_Hz:carrier*2},{...wire,data:[1]}, {...wire,data:wire.data.map((q,i)=>i===4?NaN:q)}]){
  assert.throws(()=>decode(item))
 }
 assert.throws(()=>search(new Float64Array(N),365.25))
 // Two off-grid sources outside the simulator's scenario bank, including
 // both high ecliptic latitudes, projected without using the scene generator.
 const other=instrument(180)
 const independentSky=[
  {l:4.51,b:-1.28,f:-4.27,amp:[1.34,.21,2.03,.75]},
  {l:5.34,b:1.31,f:2.835,amp:[.77,-.4,1.37,-.95]}]
 const mix=independentSky.map(s=>synth(other,s)).reduce((x,v)=>sum(x,v))
 const alternate=search(mix,other.days).frames.at(-1)
 assert.equal(alternate.components.length,2)
 assert(alternate.rms<1e-5)
 for(const s of independentSky){
  const p=alternate.components.find(v=>separation(s,v)<.001)
  near(s.f,p.f,1e-6)
  const h=p.h0*1e22,c=p.cosI,B=(1+c*c)/2
  const u=Math.cos(p.phi)*h,v=Math.sin(p.phi)*h,w=Math.cos(2*p.psi),z=Math.sin(2*p.psi)
  const amp=[u*B*w-v*c*z,u*c*z+v*B*w,u*B*z+v*c*w,v*B*z-u*c*w]
  assert(maxDifference(amp,s.amp)<1e-5)
 }
 const empty=experiment({count:0})
 assert.equal(empty.frames.length,1);assert.equal(empty.frames[0].mismatch,null)
 const fixed=experiment({days:90,count:2,mode:'fixed'})
 assert(fixed.frames.length>1&&fixed.frames.every((f,i)=>f.alpha===1&&f.cycles===Number(i>0)))
 const clean=search(sim.signal,m.days)
 assert(associate(clean.frames.at(-1).components,sim.truth).length===4)
 assert(norm(clean.frames.at(-1).residual)/norm(sim.signal)<1e-5)
 assert.deepEqual(settings({threshold:NaN,mode:'other',days:-1}),settings())
 // Check signs and bin convention by explicitly summing complex exponentials.
 const z=Float64Array.from({length:4*N},(_,j)=>Math.sin(.151*j)+Math.cos(.03*j)),ft=fft(z.slice())
 let fftError=0
 for(let k=-63;k<=63;k++){
  let x=0,y=0
  for(let j=0;j<2*N;j++){
   const a=-Math.PI*k*j/N,c=Math.cos(a),s=Math.sin(a)
   x+=z[2*j]*c-z[2*j+1]*s;y+=z[2*j]*s+z[2*j+1]*c
  }
  const i=2*((k+2*N)%(2*N))
  fftError=Math.max(fftError,Math.abs(ft[i]-x),Math.abs(ft[i+1]-y))
 }
 assert(fftError<1e-9)
 // A synthetic, exactly on-bin source tests all four quadratures and their
 // complex inner product against direct whitening, independently of detection.
 const p={l:1.24,b:.17,f:3.5,amp:[.8,-1,1.2,.12]},h=synth(m,p),weight=factor(m,.8)
 const map=scan(m,[{l:p.l,b:p.b,basis:template(m,{...p,f:0})}],weight,h)
 near(map.best,norm(weight.whiten(h)));near(map.pick.f,p.f)
 console.log(JSON.stringify({passed:true,grid:[W,H,first.spectrum.length],matches:last.pairs.length,fftError,residualError,maxAngle,maxFrequency,maxAmplitude,
   alternateRMS:alternate.rms,initial:first.alpha,final:last.alpha,remaining:last.mismatch,cleanResidual:norm(clean.frames.at(-1).residual)/norm(sim.signal)}))
})().catch(e=>{console.error(e);process.exitCode=1})
