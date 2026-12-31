// Four independent heterodyned windows coupled by one confusion spectrum.
// Same A/E, instrument-normalized baseband and polarization convention as blind.md.
import {DAY} from './model.mjs'
import {detectors,directions,geometry,noiseMatrix} from './covariance33.mjs'
import {foregroundFor} from './evolution34.mjs'
import {instrument,factor,synth,template,polar,scan,optimize,associate,simulate,
        challenge,N,W,H,carrier,choices as blind} from './blind-model.mjs'
import {budget} from './science32.mjs'

const {sqrt,PI,sin,cos,abs,log,exp,max,min}=Math
const clamp=(x,a,b)=>max(a,min(b,x)), vec=n=>new Float64Array(n)
const length=12*N, pivot=2, maxRounds=6
export const frequencies=[.0018,.0024,.003,.0036]
export const choices={
 days:blind.days,scene:['field','crowded','sparse','empty'],tilt:[-1,0,1],
 background:blind.background,seed:blind.seed,mode:['shared','free','fixed'],threshold:blind.threshold
}
export const settings=(o={})=>Object.fromEntries(Object.entries(choices).map(([k,list])=>[k,list.find(x=>String(x)===String(o[k]))??list[0]]))
const counts={field:[2,3,4,2],crowded:[4,4,5,3],sparse:[0,1,1,0],empty:[0,0,0,0]}
export const multiplier=(f,A,beta)=>A*(f/carrier)**beta
export function baseASD(f){return budget('taiji',f,{foreground:1}).foregroundAsd}

// Only the carrier changes between the four narrow-band response operators.
export function receiver(index,days){
 if(!blind.days.includes(days)||!Number.isInteger(index)||!frequencies[index])throw RangeError('Invalid receiver')
 const f=frequencies[index]
 if(index===pivot)return instrument(days)
 const T=days*DAY,dt=T/N,D=detectors({frequency:f},{},1)
 const links=[],gain=D.map(d=>1e-22*sqrt(dt)/d.instrumentAsd)
 const noise=noiseMatrix(D,directions(foregroundFor(f,1).nodes))
 const R=vec(36*N),I=vec(36*N)
 for(let i=0;i<N;i++){
  const t=dt*(i+.5),q=noise(t)
  links.push(geometry(D,t))
  for(let a=0;a<6;a++)for(let b=0;b<=a;b++){
   const k=6*a+b
   R[36*i+k]=q.re[k]-(a===b?1:0)
   I[36*i+k]=q.im[k]
  }
 }
 return {T,days,links,gain,R,I,bound:Math.floor(T*2e-6)/2}
}

// C=I+alpha H. Diagonalize the real representation of H once per epoch.
// A real vector alternates real and imaginary parts of the six complex channels.
// Jacobi rotations keep the determinant term and inter-site correlations exact.
export function eigenbasis(m){
 const lambda=vec(length),U=vec(144*N),a=vec(144)
 for(let t=0;t<N;t++){
  const off=t*144
  for(let i=0;i<12;i++){
   U[off+13*i]=1
   for(let j=0;j<=i;j++){
    const k=36*t+6*(i>>1)+(j>>1)
    a[12*i+j]=a[12*j+i]=(i^j)&1 ? (i&1?1:-1)*m.I[k] : m.R[k]
   }
  }
  for(let sweep=0;sweep<16;sweep++){
   let changed=false
   for(let i=0;i<12;i++)for(let j=0;j<i;j++){
    const h=12*i+j,x=a[h]
    if(abs(x)<1e-13)continue
    changed=true
    const tau=(a[13*j]-a[13*i])/(2*x)
    const tan=(tau<0?-1:1)/(abs(tau)+sqrt(1+tau*tau))
    const c=1/sqrt(1+tan*tan),s=c*tan
    a[13*i]-=tan*x;a[13*j]+=tan*x;a[h]=a[12*j+i]=0
    for(let k=0;k<12;k++){
     if(k!==i&&k!==j){
      const u=a[12*i+k],v=a[12*j+k]
      a[12*i+k]=a[12*k+i]=c*u-s*v
      a[12*j+k]=a[12*k+j]=s*u+c*v
     }
     const u=U[off+12*i+k],v=U[off+12*j+k]
     U[off+12*i+k]=c*u-s*v;U[off+12*j+k]=s*u+c*v
    }
   }
   if(!changed)break
   if(sweep===15)throw Error('Eigensolver iteration limit')
  }
  for(let i=0;i<12;i++){
   if(a[13*i]<-1e-10)throw Error('Non-positive covariance')
   lambda[12*t+i]=max(0,a[13*i])
  }
 }
 return {lambda,U}
}
export function project({U,lambda},residual){
 const power=vec(length)
 for(let i=0;i<length;i++){
  const b=12*i,a=i-i%12
  let x=0
  for(let j=0;j<12;j++)x+=U[b+j]*residual[a+j]
  power[i]=x*x
 }
 return {power,lambda}
}
// Real Gaussian negative log likelihood ignoring only the common log(2 pi).
export function cost({power,lambda},w){
 let loss=0,score=0,info=0,chi=0
 for(let i=0;i<length;i++){
  const x=w*lambda[i],v=1/(1+x),u=power[i]*v,q=lambda[i]*v
  loss+=Math.log1p(x)+u;score+=q*(1-u);info+=q*q;chi+=u
 }
 return {loss:loss/2,score:score/2,info:info/2,chi}
}
// Per-band reference ML fits act as diagnostics and initialize the shared fit.
function localFit(d){
 let w=1,a=cost(d,w),iterations=0
 for(;iterations<22;iterations++){
  const step=-a.score/a.info
  if(abs(step)<1e-8*(1+w)||(!w&&step<0))break
  let h=1,b
  for(let pass=0;pass<12;pass++,h*=.5){
   const trial=max(0,w+h*step)
   b=cost(d,trial)
   if(b.loss<a.loss){w=trial;a=b;break}
  }
  if(b.loss>a.loss)break
 }
 const zero=cost(d,0)
 return zero.loss<a.loss ? {w:0,...zero} : {w,...a}
}
const axes=frequencies.map(f=>log(f/carrier))
function evaluate(data,A,beta){
 let loss=0,g=0,h=0,u=0,v=0,w=0
 const scales=[],terms=[]
 for(let i=0;i<4;i++){
  const x=axes[i],a=exp(beta*x),b=x*A*a
  scales.push(A*a)
  const t=cost(data[i],A*a)
  terms.push(t)
  loss+=t.loss
  g+=a*t.score;h+=b*t.score
  u+=a*a*t.info;v+=a*b*t.info;w+=b*b*t.info
 }
 return {A,beta,scales,loss,terms,g,h,u,v,w}
}
export function reconstruct(data,mode='shared'){
 if(!choices.mode.includes(mode)||data.length!==4)throw RangeError('Invalid spectrum model')
 const local=data.map(localFit),raw=local.map(x=>x.w)
 if(mode==='free')return {scales:raw,loss:local.reduce((s,t)=>s+t.loss,0),terms:local,raw}
 let best=evaluate(data,1,0)
 if(mode==='shared'){
  const mean=raw.reduce((s,x)=>s+x,0)/4
  // A=0 has an unidentified tilt. Include that boundary explicitly.
  const zero=evaluate(data,0,0)
  for(const beta of [-3,0,3]){
   const A=mean*4/axes.reduce((s,x)=>s+exp(beta*x),0)
   const q=evaluate(data,A,beta)
   if(q.loss<best.loss)best=q
  }
  for(let i=0;i<25;i++){
   const {A,beta,g,h,u,v,w,loss}=best,det=u*w-v*v
   if(!(A>0&&det>0))break
   let db=clamp((v*g-u*h)/det,max(-1,-3-beta),min(1,3-beta))
   // Recalculate amplitude step after clamping tilt.
   const da=-(g+v*db)/u
   if(abs(da)/(1+A)+abs(db)<1e-7)break
   for(let step=1;step>1e-4;step*=.5){
    const trial=evaluate(data,max(0,A+step*da),beta+step*db)
    if(trial.loss<best.loss){best=trial;break}
   }
   if(best.loss>=loss-1e-9)break
  }
  if(zero.loss<=best.loss)best=zero
 }
 const {A,beta,scales,loss,terms}=best
 return {A,beta:A?beta:null,scales,loss,terms,raw}
}

function generate(m,index,cfg){
 const count=counts[cfg.scene][index],f=frequencies[index]
 if(index===pivot)return simulate(m,{...cfg,count,spacing:cfg.scene==='crowded'?.25:1})
 const alpha=multiplier(f,cfg.background,cfg.tilt)
 let seed=(cfg.seed^Math.imul(index+3,0x9e3779b1))>>>0
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+.5)/4294967296
 const z=vec(length)
 for(let i=0;i<length;i+=2){
  const r=sqrt(-2*log(rand())),phi=2*PI*rand()
  z[i]=r*cos(phi);z[i+1]=r*sin(phi)
 }
 const noise=factor(m,alpha).color(z),data=noise.slice(),truth=[]
 for(let i=0;i<count;i++){
  // Different bright populations per window. Nominal amplitudes are illustrative.
  const lon=[254,80,328,205][i]+19*index+18*(rand()-.5)
  const lat=[-17,44,16,-50][i]+16*(rand()-.5)
  const df=[[-.34,.42,.46,-.77],[-.73,.21,.61,.25],[],[.31,-.53,.35]][index][i]+.015*(rand()-.5)
  const h=[8.2,4.3,0,1][index]*[1,.82,.71,.56][i]
  const ci=[.43,-.78,.28,-.51][i]+.2*(rand()-.5),hp=(1+ci*ci)/2
  const p=2*PI*rand(),a=2*PI*rand(),u=cos(p),v=sin(p),x=h*cos(a),y=h*sin(a)
  const amp=[x*hp*u-y*ci*v,x*ci*v+y*hp*u,x*hp*v+y*ci*u,y*hp*v-x*ci*u]
  const star={l:lon%360*PI/180,b:lat*PI/180,f:df*1e-6*m.T,amp,...polar(amp)}
  const signal=synth(m,star)
  for(let j=0;j<length;j++)data[j]+=signal[j]
  truth.push(star)
 }
 return {data,truth,noise}
}

export function encode({days,data}){
 return {schema:'gwlab.dwd-multiband/v1',days,N,bands:frequencies.map((f,i)=>({carrier_Hz:f,data:Array.from(data[i])}))}
}
export function centerFile({days,data}){
 return challenge({T:days*DAY,data:data[pivot]})
}
function invalid(){throw RangeError('Invalid multiband data')}
export function decode(file){
 if(!file||Object.keys(file).sort().join(',')!=='N,bands,days,schema'||
    file.schema!=='gwlab.dwd-multiband/v1'||!choices.days.includes(file.days)||file.N!==N||
    !Array.isArray(file.bands)||file.bands.length!==4)invalid()
 const data=frequencies.map((f,i)=>{
  const band=file.bands[i]
  if(!band||Object.keys(band).sort().join(',')!=='carrier_Hz,data'||band.carrier_Hz!==f||
   !Array.isArray(band.data)||band.data.length!==length||!band.data.every(x=>Number.isFinite(x)&&abs(x)<=1e4))invalid()
  return Float64Array.from(band.data)
 })
 return {days:file.days,data}
}

// Cache coarse-search templates in Float32. All covariance operations,
// nonlinear refinement and exported parameters use double precision.
function bank(m,index){
 const n=index<2?24:W,h=index<2?11:H,rows=[]
 for(let j=0;j<h;j++)for(let i=0;i<n;i++){
  const l=2*PI*(i+.5)/n,b=PI*((j+.5)/h-.5)
  rows.push({l,b,basis:template(m,{l,b}).map(a=>Float32Array.from(a))})
 }
 return rows
}
function measure(parts,fits,mode){
 return reconstruct(parts.map(({eig},i)=>project(eig,fits[i].residual)),mode)
}

// Refit against each original six-channel record, alternating with a joint
// covariance update across all four residuals. The signal problem is block
// diagonal for fixed noise parameters and disjoint bands.
function refit(parts,previous,stars,mode){
 let {spectrum}=previous,groups=stars,output
 for(let pass=0;pass<5;pass++){
  const fits=parts.map(({m,data},i)=>groups[i].length?
   optimize(m,data,factor(m,spectrum.scales[i]),groups[i],pass===0?7:3):
   {components:[],residual:data})
  if(fits.some(x=>!x))return null
  const next=measure(parts,fits,mode)
  const gap=max(...next.scales.map((x,i)=>abs(x-spectrum.scales[i])/(1+x)))
  output={fits,spectrum:next,previousScales:spectrum.scales,cycles:pass+1,gap}
  if(gap<.0005)break
  groups=fits.map(f=>f.components);spectrum=next
 }
 return output
}

// Only observations and solver options enter here. No simulation metadata.
export function* fitBands({days,data},threshold=7,mode='shared'){
 if(!Array.isArray(data)||data.length!==4||!choices.threshold.includes(threshold)||
    !choices.mode.includes(mode)||!choices.days.includes(days))invalid()
 const parts=[]
 for(let i=0;i<4;i++){
  if(!(data[i] instanceof Float64Array)||data[i].length!==length||!data[i].every(x=>Number.isFinite(x)&&abs(x)<=1e4))invalid()
  yield {stage:'templates',band:i}
  const m=receiver(i,days)
  parts.push({m,eig:eigenbasis(m),data:data[i],bank:bank(m,i)})
 }
 const frames=[],fits=data.map(residual=>({components:[],residual}))
 let now={fits,spectrum:measure(parts,fits,mode),cycles:0,gap:0}
 for(let round=0;round<=maxRounds;round++){
  const {fits,spectrum,previousScales,cycles,gap}=now
  const frame={spectrum,previousScales,cycles,gap,bands:[],stop:''}
  const stars=[]
  for(let i=0;i<4;i++){
   yield {stage:'scan',round,band:i}
   const {m,bank}=parts[i],{components,residual}=fits[i]
   const weight=factor(m,spectrum.scales[i])
   const result=scan(m,bank,weight,residual)
   const peak=optimize(m,residual,weight,[result.pick],7)?.components[0]
   const accepted=peak&&peak.snr>=threshold
   const rms=sqrt(spectrum.terms[i].chi/length)
   frame.bands.push({components,residual,peak,rms,scores:result.spectrum})
   stars.push(accepted?[...components,peak]:components)
  }
  frames.push(frame)
  if(frame.bands.some(r=>!r.peak)){frame.stop='singular';break}
  if(stars.every((v,i)=>v.length===fits[i].components.length)){frame.stop='threshold';break}
  if(round===maxRounds){frame.stop='limit';break}
  yield {stage:'refit',round}
  const next=refit(parts,now,stars,mode)
  if(!next){frame.stop='singular';break}
  if(next.spectrum.loss>now.spectrum.loss+1e-6){frame.stop='increase';break}
  now=next
 }
 return frames
}
export function* experiment(input={},file=null){
 const cfg=settings(input)
 let streams,truth=null
 if(file){
  streams=decode(file)
 }else{
  const bands=[]
  for(let i=0;i<4;i++){
   yield {stage:'simulate',band:i}
   bands.push(generate(receiver(i,cfg.days),i,cfg))
  }
  streams={days:cfg.days,data:bands.map(x=>x.data)}
  truth=bands.map(x=>x.truth)
 }
 const frames=yield* fitBands(streams,cfg.threshold,cfg.mode)
 if(truth)for(const frame of frames)frame.bands.forEach((b,i)=>{b.matches=associate(b.components,truth[i])})
 return {...streams,T:streams.days*DAY,mode:cfg.mode,threshold:cfg.threshold,truth,frames}
}
export function solve(input={},file=null,progress=()=>{}){
 const it=experiment(input,file)
 let r
 while(!(r=it.next()).done)progress(r.value)
 return r.value
}
