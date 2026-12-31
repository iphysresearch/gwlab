// Narrow-band, coherent A/E binary search. Frequencies use bins relative to
// the carrier, angular coordinates use radians, complex samples alternate Re/Im.
// See blind.md for conventions, the foreground update and scope.
import {DAY} from './model.mjs'
import {detectors,directions,geometry,noiseMatrix,polarizations} from './covariance33.mjs'
import {foregroundFor} from './evolution34.mjs'

const {cos,sin,sqrt,hypot,PI,abs,max,min,asin,atan2}=Math
const turn=2*PI,rad=PI/180,unit=1e-22
export const carrier=.003,N=512,W=32,H=15
export const choices=Object.freeze({
 days:[365.25,180,90],count:[4,0,1,2,3,5],spacing:[1,.5,.25],seed:[35,71,106,238,529],
 threshold:[7,5,9,14],background:[1,0,2],mode:['update','fixed']
})
export const settings=(cfg={})=>Object.fromEntries(Object.entries(choices).map(([k,range])=>
 [k,range.find(x=>String(x)===String(cfg[k]))??range[0]]))
const vec=n=>new Float64Array(n),size=N*12,limit=7
function dot(a,b){
 let d=0
 for(let i=0;i<a.length;i++)d+=a[i]*b[i]
 return d
}
const norm=a=>sqrt(dot(a,a))
function axpy(y,x,w){
 for(let k=0;k<y.length;k++)y[k]+=x[k]*w
 return y
}
function timesI(x){
 const z=vec(size)
 for(let i=0;i<size;i+=2){z[i]=-x[i+1];z[i+1]=x[i]}
 return z
}
function sky(l,b){
 const u=cos(l),v=sin(l),p=cos(b),z=sin(b)
 return {x:p*u,y:p*v,z,nx:-z*u,ny:-z*v,nz:p,ex:-v,ey:u}
}
export function separation(a,b){
 const p=sky(a.l,a.b),q=sky(b.l,b.b)
 return Math.acos(max(-1,min(1,p.x*q.x+p.y*q.y+p.z*q.z)))/rad
}
// Exchangeable data contract. This part has no reference to any injection.
export function instrument(days){
 if(!choices.days.includes(days))throw RangeError('Unsupported duration')
 const T=days*DAY,dt=T/N,D=detectors({frequency:carrier},{},1)
 const links=[],gain=D.map(d=>unit*sqrt(dt)/d.instrumentAsd)
 const moments=noiseMatrix(D,directions(foregroundFor(carrier,1).nodes))
 const R=vec(36*N),I=vec(36*N)
 let trace=0,trace2=0
 for(let t=0;t<N;t++){
  const time=dt*(t+.5)
  links.push(geometry(D,time))
  const cov=moments(time)
  for(let i=0;i<6;i++)for(let j=0;j<=i;j++){
   const k=6*i+j,h=36*t+k
   R[h]=cov.re[k]-(i===j?1:0);I[h]=cov.im[k]
   if(i===j)trace+=R[h]
   trace2+=(i===j?1:2)*(R[h]**2+I[h]**2)
  }
 }
 return {days,T,links,gain,R,I,trace,trace2,bound:Math.floor(1e-6*T*2)/2}
}
export function estimate(m,y){
 let v=0
 for(let t=0;t<N;t++)for(let i=0;i<6;i++)for(let j=0;j<=i;j++){
  const k=36*t+6*i+j,a=12*t+2*i,b=12*t+2*j
  v+=(i===j?1:2)*(m.R[k]*(y[a]*y[b]+y[a+1]*y[b+1])+m.I[k]*(y[a+1]*y[b]-y[a]*y[b+1]))
 }
 return max(0,(v*.5-m.trace)/m.trace2)
}
// At each epoch C = I + alpha H = L L*. Instrument noise is the unit floor.
export function factor(m,alpha){
 const R=vec(36*N),I=vec(36*N)
 for(let t=0;t<N;t++)for(let i=0;i<6;i++)for(let j=0;j<=i;j++){
  const a=36*t+i*6,b=36*t+j*6
  let u=alpha*m.R[a+j]+(i===j?1:0),v=alpha*m.I[a+j]
  for(let d=0;d<j;d++){
   u-=R[a+d]*R[b+d]+I[a+d]*I[b+d]
   v-=I[a+d]*R[b+d]-R[a+d]*I[b+d]
  }
  if(i===j){
   if(!(u>0))throw RangeError('Invalid covariance')
   R[a+j]=sqrt(u)
  }else{
   R[a+j]=u/R[b+j];I[a+j]=v/R[b+j]
  }
 }
 const whiten=(x,y=vec(size))=>{
  for(let t=0;t<N;t++)for(let i=0;i<6;i++){
   const a=36*t+i*6,o=t*12,p=o+2*i
   let r=x[p],q=x[p+1]
   for(let j=0;j<i;j++){
    const k=o+2*j
    r-=R[a+j]*y[k]-I[a+j]*y[k+1];q-=R[a+j]*y[k+1]+I[a+j]*y[k]
   }
   y[p]=r/R[a+i];y[p+1]=q/R[a+i]
  }
  return y
 }
 const color=x=>{
  const y=vec(size)
  for(let t=0;t<N;t++)for(let i=0;i<6;i++)for(let j=0;j<=i;j++){
   const k=36*t+6*i+j,a=t*12+2*i,b=t*12+2*j
   y[a]+=R[k]*x[b]-I[k]*x[b+1];y[a+1]+=R[k]*x[b+1]+I[k]*x[b]
  }
  return y
 }
 // Complex log det(C) = twice the sum over the Cholesky diagonal.
 let logDet=0
 for(let i=0;i<N;i++)for(let j=0;j<6;j++)logDet+=2*Math.log(R[i*36+7*j])
 return {alpha,whiten,color,logDet}
}
export function template(m,{l,b,f=0}){
 const dir=sky(l,b),q=vec(24),x=vec(size),y=vec(size)
 for(let t=0;t<N;t++){
  polarizations(m.links[t],dir,q)
  const u=turn*((t+.5)/N-.5)*f,c=cos(u),s=sin(u)
  for(let j=0;j<6;j++){
   const k=12*t+2*j,a=4*j,g=m.gain[j>>1]
   x[k]=g*(q[a]*c-q[a+1]*s);x[k+1]=g*(q[a]*s+q[a+1]*c)
   y[k]=g*(q[a+2]*c-q[a+3]*s);y[k+1]=g*(q[a+2]*s+q[a+3]*c)
  }
 }
 return [x,y]
}
function project([x,y],[u,v,a,b]){
 const z=vec(size)
 for(let k=0;k<size;k+=2){
  z[k]=u*x[k]-v*x[k+1]+a*y[k]-b*y[k+1]
  z[k+1]=u*x[k+1]+v*x[k]+a*y[k+1]+b*y[k]
 }
 return z
}
export const synth=(m,s)=>project(template(m,s),s.amp)
export function polar(amp){
 const [a,b,c,d]=amp,p=sqrt(hypot(a-d,b+c)),q=sqrt(hypot(a+d,b-c))
 return {h0:unit*(p+q)**2/2,cosI:(p-q)/(p+q||1),
   phi:(atan2(b+c,a-d)+atan2(b-c,a+d))/2,psi:(atan2(b+c,a-d)-atan2(b-c,a+d))/4}
}
export function simulate(m,config={}){
 const cfg=settings(config)
 let seed=cfg.seed
 const u=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)+.5)/4294967296
 const z=vec(size)
 for(let k=0;k<size;k+=2){
  const a=sqrt(-2*Math.log(u())),b=turn*u()
  z[k]=a*cos(b);z[k+1]=a*sin(b)
 }
 const noise=factor(m,cfg.background).color(z),signal=vec(size),truth=[]
 // Off-grid tones with distinct sky positions, inclinations and polarizations.
 // The seed also moves the tones within their local neighbourhoods.
 const demo=[[-.473,102,3,2.4,.57],[.144,270,-13,2.15,-.37],[.186,49,27,1.45,.71],[.707,329,-36,1.46,.26],[-.818,188,51,.73,-.58]]
 for(const [f,lon,lat,h,i] of demo.slice(0,cfg.count)){
  const psi=PI*u(),phi=turn*u(),ci=i+.2*(u()-.5),hp=(1+ci*ci)/2
  const c=cos(2*psi),s=sin(2*psi),r=h*cos(phi),v=h*sin(phi)
  const amp=[r*hp*c-v*ci*s,r*ci*s+v*hp*c,r*hp*s+v*ci*c,v*hp*s-r*ci*c]
  const p={l:(lon+8*(u()-.5))*rad,b:(lat+8*(u()-.5))*rad,
           f:(f+.014*(u()-.5))*cfg.spacing*m.T*1e-6,amp,...polar(amp)}
  truth.push(p);axpy(signal,synth(m,p),1)
 }
 return {data:axpy(noise.slice(),signal,1),signal,noise,truth}
}

// Zero-padded complex FFT. Only the Doppler and finite-arm response at the
// carrier is cached. The FFT accounts for the trial tone's phase evolution.
const M=2*N
const twiddle=Float64Array.from({length:2*M},(_,k)=>k%2?-sin(turn*(k>>1)/M):cos(turn*(k>>1)/M))
export function fft(z){
 for(let i=1,j=0;i<M;i++){
  let p=M>>1
  for(;j&p;p>>=1)j^=p
  j^=p
  if(i>=j)continue
  const a=2*i,b=2*j,r=z[a],v=z[a+1]
  z[a]=z[b];z[a+1]=z[b+1];z[b]=r;z[b+1]=v
 }
 for(let h=1;h<M;h*=2){
  for(let i=0;i<M;i+=2*h)for(let j=0;j<h;j++){
   const a=2*(i+j),b=a+2*h,p=j*M/h,r=twiddle[p],v=twiddle[p+1]
   const x=r*z[b]-v*z[b+1],y=v*z[b]+r*z[b+1]
   z[b]=z[a]-x;z[b+1]=z[a+1]-y;z[a]+=x;z[a+1]+=y
  }
 }
 return z
}
export function dictionary(m){
 const bank=[]
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const p={l:turn*(i+.5)/W,b:PI*((j+.5)/H-.5)}
  bank.push({...p,basis:template(m,p)})
 }
 return bank
}
export function scan(m,bank,weight,residual){
 const d=weight.whiten(residual),x=vec(size),y=vec(size),a=vec(2*M),b=vec(2*M)
 const sky=vec(bank.length),frequency=vec(bank.length),spectrum=vec(4*m.bound+1)
 let best=-1,pick
 for(let r=0;r<bank.length;r++){
  const p=bank[r]
  weight.whiten(p.basis[0],x);weight.whiten(p.basis[1],y)
  let xx=0,yy=0,u=0,v=0
  a.fill(0);b.fill(0)
  for(let t=0;t<N;t++){
   let ar=0,ai=0,br=0,bi=0
   for(let j=t*12;j<t*12+12;j+=2){
    const l=x[j],n=x[j+1],w=y[j],q=y[j+1],g=d[j],h=d[j+1]
    xx+=l*l+n*n;yy+=w*w+q*q;u+=l*w+n*q;v+=l*q-n*w
    ar+=l*g+n*h;ai+=l*h-n*g;br+=w*g+q*h;bi+=w*h-q*g
   }
   a[2*t]=ar;a[2*t+1]=ai;b[2*t]=br;b[2*t+1]=bi
  }
  fft(a);fft(b)
  const det=xx*yy-u*u-v*v
  if(det<1e-12*xx*yy)continue
  for(let k=-2*m.bound;k<=2*m.bound;k++){
   const i=2*((k+M)%M),l=a[i],n=a[i+1],w=b[i],q=b[i+1]
   const score=sqrt(max(0,(yy*(l*l+n*n)+xx*(w*w+q*q)-2*(l*(u*w-v*q)+n*(u*q+v*w)))/det))
   if(score>spectrum[k+2*m.bound])spectrum[k+2*m.bound]=score
   if(score>sky[r]){sky[r]=score;frequency[r]=k/2}
   if(score>best){best=score;pick={l:p.l,b:p.b,f:k/2}}
  }
 }
 return {sky,frequency,spectrum,pick,best}
}

// QR with column scaling and a second pass. Dependent directions stop
// the fit. The same four real quadratures are solved for each binary.
function regression(y,columns){
 const n=columns.length,q=[],r=vec(n*n),b=vec(n)
 for(let i=0;i<n;i++){
  const z=columns[i].slice(),base=norm(z)
  for(let pass=0;pass<2;pass++)for(let j=0;j<i;j++){
   const h=dot(q[j],z)
   r[j*n+i]+=h;axpy(z,q[j],-h)
  }
  const s=norm(z)
  if(!(s>base*1e-7))return null
  for(let k=0;k<size;k++)z[k]/=s
  q.push(z);b[i]=dot(z,y);r[n*i+i]=s
 }
 for(let i=n-1;i>=0;i--){
  for(let j=i+1;j<n;j++)b[i]-=r[n*i+j]*b[j]
  b[i]/=r[n*i+i]
 }
 return b
}
function linearFit(m,data,weight,y,stars){
 const columns=[],B=[]
 for(const star of stars){
  const basis=template(m,star)
  B.push(basis)
  for(const c of basis){
   const x=weight.whiten(c)
   columns.push(x,timesI(x))
  }
 }
 const solution=regression(y,columns)
 if(!solution)return null
 const residual=data.slice(),components=stars.map((s,i)=>{
  const amp=Array.from(solution.slice(4*i,4*i+4)),h=project(B[i],amp)
  axpy(residual,h,-1)
  return {l:s.l,b:s.b,f:s.f,amp,...polar(amp),snr:norm(weight.whiten(h))}
 })
 const r=weight.whiten(residual)
 return {components,residual,r,chi2:dot(r,r),columns}
}
// Variable projection. Include amplitude columns in each derivative solve,
// then solve amplitudes exactly at the trial sky positions and frequencies.
export function optimize(m,data,weight,stars,steps){
 const y=weight.whiten(data)
 let fit=linearFit(m,data,weight,y,stars)
 if(!fit)return null
 const delta=1e-5
 for(let i=0;i<steps;i++){
  const J=fit.columns.slice()
  for(const s of fit.components){
   for(const key of ['l','b','f']){
    const high=synth(m,{...s,[key]:s[key]+delta}),low=synth(m,{...s,[key]:s[key]-delta})
    for(let k=0;k<size;k++)high[k]=(high[k]-low[k])/(2*delta)
    J.push(weight.whiten(high))
   }
  }
  const update=regression(fit.r,J)
  if(!update)break
  let scale=1
  for(let j=fit.columns.length;j<update.length;j++){
   const maxStep=[.28,.13,.38][(j-fit.columns.length)%3]
   scale=min(scale,maxStep/(abs(update[j])||1e-12))
  }
  let test
  for(let tries=0;tries<5;tries++,scale/=2){
   const move=fit.components.map((s,i)=>{
    const a=fit.columns.length+3*i
    return {l:(s.l+scale*update[a]+turn)%turn,
     b:max(-PI/2+1e-5,min(PI/2-1e-5,s.b+scale*update[a+1])),
     f:max(-m.bound,min(m.bound,s.f+scale*update[a+2]))}
   })
   test=linearFit(m,data,weight,y,move)
   if(test&&test.chi2<fit.chi2-1e-7)break
   test=null
  }
  if(!test)break
  const gain=fit.chi2-test.chi2
  fit=test
  if(gain<1e-5)break
 }
 return fit
}
// Fit the whole mixture to the original data, estimate alpha on its residual,
// then re-whiten and refit. Bound the number of inner iterations and expose
// the final discrepancy instead of silently reporting convergence.
function refit(m,data,weight,stars,adaptive){
 let fit,estimateNext,gap
 for(let i=1;i<=6;i++){
  fit=optimize(m,data,weight,stars,i===1?6:3)
  if(!fit)return null
  estimateNext=estimate(m,fit.residual)
  gap=abs(estimateNext-weight.alpha)
  if(!adaptive||gap<=.0005||i===6)return {...fit,weight,estimateNext,gap,cycles:i}
  stars=fit.components
  weight=factor(m,estimateNext)
 }
}
// This boundary accepts only the six complex streams, their duration, a
// covariance mode and a threshold. No source count or truth parameters.
export function search(data,days,threshold=7,mode='update',progress=()=>{}){
 if(!(data instanceof Float64Array)||data.length!==size||!data.every(Number.isFinite)||
    !choices.threshold.includes(threshold)||!choices.mode.includes(mode))throw RangeError('Invalid data or search settings')
 const m=instrument(days),adaptive=mode==='update',alpha=estimate(m,data)
 const bank=dictionary(m),frames=[]
 let fit={weight:factor(m,adaptive?alpha:1),residual:data.slice(),components:[],cycles:0,estimateNext:alpha,gap:adaptive?0:abs(1-alpha)}
 for(let i=0;i<=limit;i++){
  const {weight,residual,components,cycles,estimateNext,gap}=fit
  const map=scan(m,bank,weight,residual)
  const peak=optimize(m,residual,weight,[map.pick],7)
  const best=peak?.components[0]
  const frame={...map,peak:best,alpha:weight.alpha,cycles,estimateNext,gap,
    rms:norm(weight.whiten(residual))/sqrt(size),components,residual,stop:''}
  frames.push(frame)
  progress(i)
  if(!best){frame.stop='singular';break}
  if(best.snr<threshold){frame.stop='threshold';break}
  if(i===limit){frame.stop='limit';break}
  const next=refit(m,data,weight,[...components,best],adaptive)
  if(!next){frame.stop='singular';break}
  fit=next
 }
 return {frames,T:m.T,bound:m.bound}
}
// Optimal one-to-one pairing by cardinality, then total scaled separation.
// This is exclusively a post-hoc diagnostic.
export function associate(components,truth){
 let best=[],value=Infinity
 function walk(i,mask,score,pairs){
  if(i===components.length){
   if(pairs.length>best.length||pairs.length===best.length&&score<value){best=pairs;value=score}
   return
  }
  walk(i+1,mask,score,pairs)
  for(let j=0;j<truth.length;j++)if(!(mask&(1<<j))){
   const s=components[i],q=truth[j],df=abs(q.f-s.f),a=separation(s,q)
   if(df<=.5&&a<=15)walk(i+1,mask|(1<<j),score+4*df*df+(a/15)**2,[...pairs,[i,j]])
  }
 }
 walk(0,0,0,[])
 return best
}
export function experiment(cfg={},progress=()=>{}){
 const config=settings(cfg),m=instrument(config.days),sim=simulate(m,config)
 const {frames,T,bound}=search(sim.data,config.days,config.threshold,config.mode,progress)
 for(const r of frames){
  r.pairs=associate(r.components,sim.truth)
  const error=axpy(r.residual.slice(),sim.noise,-1)
  r.mismatch=sim.truth.length?dot(error,error)/dot(sim.signal,sim.signal):null
 }
 return {config,T,bound,frames,data:sim.data,truth:sim.truth}
}

// A challenge file contains data only. Unknown fields (including planted
// templates, seeds or a putative source count) are rejected at this boundary.
export function challenge(run){
 return {schema:'gwlab.dwd-ae/v1',carrier_Hz:carrier,days:run.T/DAY,N,
  data:Array.from(run.data)}
}
export function decode(file){
 if(!file||Object.keys(file).sort().join(',')!=='N,carrier_Hz,data,days,schema'||
   file.schema!=='gwlab.dwd-ae/v1'||file.carrier_Hz!==carrier||file.N!==N||
   !choices.days.includes(file.days)||!Array.isArray(file.data)||file.data.length!==size||
   !file.data.every(x=>Number.isFinite(x)&&abs(x)<=10000))throw RangeError('Invalid A/E challenge')
 return {data:Float64Array.from(file.data),days:file.days}
}
export function solve(input,file,progress){
 if(!file)return experiment(input,progress)
 const {data,days}=decode(file),{threshold,mode}=settings(input)
 const solution=search(data,days,threshold,mode,progress)
 return {...solution,config:{days,threshold,mode},data,truth:null}
}
