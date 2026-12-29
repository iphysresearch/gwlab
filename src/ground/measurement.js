// DC-normalized first order sensor. Drive is linear on each interval.
// h= input DARM strain, z' = 2π fp (h-z). Integrate this ODE exactly for a ramp.
function cavityFilter(a,dt,fp,initial=0){
 const z=new Float64Array(a.length),r=2*Math.PI*fp*dt
 const mix=-Math.expm1(-r),end=r<1e-4?r*(.5-r/6+r*r/24):1-mix/r
 z[0]=initial
 for(let j=1;j<a.length;j++)z[j]=z[j-1]+mix*(a[j-1]-z[j-1])+end*(a[j]-a[j-1])
 return z
}
// Deterministic Gaussian deviations for A/B comparisons. Site offsets use different streams.
function groundDeviates(count,seed,site){
 let state=(seed+(site==='H1'?0x51f2:0x137916))>>>0
 function random(){
   state=(state+0x6d2b79f5)>>>0
   let b=state;b=Math.imul(b^(b>>>15),b|1)
   b^=b+Math.imul(b^(b>>>7),b|61)
   return ((b^(b>>>14))>>>0)+.5
 }
 const x=new Float64Array(count)
 for(let i=0;i<count;i+=2){
   const r=Math.sqrt(-2*Math.log(random()/4294967296)),arg=2*Math.PI*random()/4294967296
   x[i]=r*Math.cos(arg);if(i+1<count)x[i+1]=r*Math.sin(arg)
 }
 return x
}
function buildSensing(model,b,s){
 const fp=s.pole==='arm'?42:(s.site==='L1'?390:335)
 const count=Math.ceil(model.duration*65536),step=model.duration/count
 const samples=Float64Array.from({length:count+1},(_,i)=>b.response(model.at(i*step)))
 // A steady-state monochromatic drive, transients for finite waveforms start from zero.
 const a=model.f0/fp
 const init=model.fixed?(samples[0]-a*b.response(model.at(.25/model.f0)))/(1+a*a):0
 const out=cavityFilter(samples,step,fp,init)
 const noise=groundDeviates(Math.ceil(model.duration*4096)+1,s.seed,s.site)
 const std=s.noise*1e-22,inject=s.inject
 function at(t){
   const k=clamp(t/step,0,count),j=Math.min(count-1,Math.floor(k)),u=k-j
   const optical=(1-u)*out[j]+u*out[j+1]
   const noiseSample=std*noise[clamp(Math.round(t*4096),0,noise.length-1)]
   return {optical,noise:noiseSample,readout:(inject?optical:0)+noiseSample}
 }
 return {fp,at,std,inject}
}
// Calibrated strain background. Do not send already calibrated GWOSC data through a sensor.
// 24 ms half-cosine taper at turn-on. 2 s pad, 0.5 s of left guard.
function buildInjection(model,b,s){
 const fs=eventData.fs,offset=fs/2,bg=eventData.bg[s.site],drive=new Float64Array(bg.length)
 for(let j=0;j<=Math.floor(model.duration*fs);j++){
   const t=j/fs
   drive[j+offset]=b.response(model.at(t))*(.5-.5*Math.cos(Math.PI*Math.min(1,t/.024)))
 }
 const band=bandEvent(drive),inject=s.inject
 function at(t){
   const v=clamp(offset+t*fs,0,bg.length-1),j=Math.min(bg.length-2,Math.floor(v)),f=v-j
   const optical=band[j]*(1-f)+band[j+1]*f,noise=bg[j]*(1-f)+bg[j+1]*f
   return {optical,noise,readout:noise+(inject?optical:0)}
 }
 return {at,inject,background:true,bgStart:eventData.bgGps+.5}
}

;