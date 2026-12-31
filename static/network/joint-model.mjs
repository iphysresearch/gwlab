// Joint sky and frequency quadrature for an isolated monochromatic candidate.
// See joint.md for the narrow-band approximation and calibration protocol.
import {IDS,YEAR,DAY} from './model.mjs'
import {logMarginal} from './bayes-model.mjs'
import {basis,ellipse} from './forecast.mjs'
import {sourceFor} from './population33.mjs'
import {chooseNodes} from './bands34.mjs'
import {detectors,directions,geometry,noiseMatrix,makeWhitener,channels,scheduled,polarizations} from './covariance33.mjs'

const {PI,exp,sin,cos,asin,sqrt,log,max,min,abs}=Math
const rad=PI/180,tau=2*PI,vec=n=>new Float64Array(n)
const centers={
 // Search fields fixed before injecting a signal. [longitude, latitude, east half width, north half width, strain unit]
 sdss0651:[101,6,3.5,5,3e-22],ztf2243:[13,54,1.5,1.5,2.5e-22],
 ztf1539:[205,66,1,1,2e-22],ztf0538:[85,-3.5,4,6,3e-22],'j1239-2041':[197,-15,6,8,3e-22]
}
export const targets=Object.keys(centers)
export const defaults={source:'sdss0651',network:'all',days:365.25,foreground:1,seasonal:true,seed:35,
  offset:.125,noise:true,fine:false}
export function settings(options={}){
 const o={...defaults,...options}
 if(o.source==='candidate'){
   const {frequency:f,amplitude:h,lon:l,lat:b,inclination:i}=o
   if(![f,h,l,b,i].every(Number.isFinite)||f<.0001||f>.01||h<1e-24||h>1e-20||l<0||l>360||abs(b)>80||i<0||i>180)throw RangeError('candidate')
 }
 if(![...targets,'candidate'].includes(o.source)||!['all','solar',...IDS].includes(o.network)||![90,180,365.25].includes(o.days)||
   ![0,.5,1,2,4].includes(o.foreground)||!Number.isInteger(o.seed)||o.seed<0||o.seed>4294967295||
   !Number.isFinite(o.offset)||abs(o.offset)>.35||![o.noise,o.fine,o.seasonal].every(v=>typeof v==='boolean'))throw RangeError('joint settings')
 return o
}
// Mulberry32 with independent stream per trial. The offset and noise options
// affect single-source generation only, never priors or template placement.
export function generator(seed){
 let a=seed>>>0
 const uniform=()=>{
   let t=a=(a+0x6d2b79f5)>>>0
   t=Math.imul(t^(t>>>15),t|1)
   t^=t+Math.imul(t^(t>>>7),t|61)
   return (((t^(t>>>14))>>>0)+.5)/4294967296
 }
 const normal=()=>sqrt(-2*log(uniform()))*cos(tau*uniform())
 return {uniform,normal}
}
function target(o){
 if(o.source!=='candidate')return sourceFor(o.source)
 const {lon,lat,frequency,amplitude,inclination}=o
 return {lon,lat,frequency,amplitude,inclination,psi:0,phase:0}
}
const axis=(lower,upper,n)=>{
 const step=(upper-lower)/n
 return {lower,upper,step,n,points:Array.from({length:n},(_,i)=>lower+step*(i+.5))}
}
function unit(l,v){
 const c=cos(l),d=sin(l),a=sqrt(1-v*v)
 return {x:c*a,y:d*a,z:v,nx:-c*v,ny:-d*v,nz:a,ex:-d,ey:c}
}
// The common factor exp(i 2π Δf(t−T/2)) commutes with the noise whitener.
// The 6×6 covariance at the carrier is re-evaluated at every epoch.
export function instrument(options,epochs=96){
 if(!Number.isInteger(epochs)||epochs<8||epochs>1536)throw RangeError("epochs")
 const o=settings(options),s=target(o),T=DAY*o.days
 const [lon,lat,width,height,unitStrain]=centers[o.source]||[s.lon,s.lat,3.5,4,s.amplitude]
 const high=s.frequency>.0035, n=high?(o.fine?96:64):(o.fine?80:48)
 const h=width*rad/cos(lat*rad)
 const axes=[axis(lon*rad-h,lon*rad+h,n),axis(sin((lat-height)*rad),sin((lat+height)*rad),n),axis(-.4,.4,high?(o.fine?385:257):(o.fine?161:97))]
 const config={foreground:o.foreground,angular:'evolving'}
 const ds=detectors(s,config,o.foreground)
 const at=noiseMatrix(ds,o.foreground?directions(chooseNodes(s,config)):[])
 const white=makeWhitener(),columns={re:vec(48),im:vec(48)}
 for(let i=0;i<6;i++)columns.re[i*9]=1
 const groups=[]
 const cuts=Array.from({length:epochs+1},(_,i)=>i*T/epochs)
 if(o.seasonal&&['all','tianqin'].includes(o.network))for(let e=YEAR/4;e<T;e+=YEAR/4)if(!cuts.includes(e))cuts.push(e)
 cuts.sort((a,b)=>a-b)
 let rows=0
 for(let k=1;k<cuts.length;k++){
   const time=.5*(cuts[k]+cuts[k-1]),dt=cuts[k]-cuts[k-1]
   const mask=(o.network==='all'?7:o.network==='solar'?3:1<<IDS.indexOf(o.network))&(scheduled(time,2,o.seasonal)?7:3)
   if(!mask)continue
   const active=channels[mask],solve=white(active,at(time),columns)
   const mix=active.map((i,u)=>active.slice(0,u+1).map(j=>{
     const k=8*i+j,scale=sqrt(dt)*unitStrain/ds[j>>1].instrumentAsd
     return {offset:j*4,r:solve.re[k]*scale,i:solve.im[k]*scale}
   }))
   rows+=mix.length
   groups.push({links:geometry(ds,time),mix,t:tau*(time/T-.5)})
 }
 const tmp=vec(24)
 function H(l,v,out=vec(4*rows)){
   const dir=unit(l,v)
   let i=0
   for(const g of groups){
     polarizations(g.links,dir,tmp)
     for(const mix of g.mix){
       let a=0,b=0,c=0,d=0
       for(const {offset:j,r,i:q} of mix){
         a+=r*tmp[j]-q*tmp[j+1];b+=q*tmp[j]+r*tmp[j+1]
         c+=r*tmp[j+2]-q*tmp[j+3];d+=q*tmp[j+2]+r*tmp[j+3]
       }
       out[i++]=a;out[i++]=b;out[i++]=c;out[i++]=d
     }
   }
   return out
 }
 const model={axes,carrier:s.frequency,T,unitStrain,scale:.25,solid:axes[0].step*axes[1].step,rows,groups,H}
 return model
}
export function design(m,[l,v,z]){
 const h=m.H(l,v)
 let j=0
 for(const g of m.groups){
   const u=cos(z*g.t),w=sin(z*g.t)
   for(let i=0;i<2*g.mix.length;i++,j+=2){
     const a=h[j],b=h[j+1]
     h[j]=a*u-b*w;h[j+1]=b*u+a*w
   }
 }
 return h
}
function multiply(h,[a,b,c,d]){
 const out=vec(h.length/2)
 for(let j=0;j<h.length;j+=4){
   out[j/2]=h[j]*a-h[j+1]*b+h[j+2]*c-h[j+3]*d
   out[j/2+1]=h[j]*b+h[j+1]*a+h[j+2]*d+h[j+3]*c
 }
 return out
}
export function simulate(m,opt,fromPrior=false){
 const o=settings(opt),s=target(o),rng=generator(o.seed)
 let p,A
 if(fromPrior){
   p=m.axes.map(a=>a.lower+rng.uniform()*(a.upper-a.lower))
   A=Array.from({length:4},()=>m.scale*rng.normal())
 }else{
   p=[s.lon*rad,sin(s.lat*rad),o.offset]
   if(p.some((v,i)=>v<m.axes[i].lower||v>m.axes[i].upper))throw RangeError('injection outside prior')
   const {hp,hc}=basis(s),u=cos(2*s.psi*rad),v=sin(2*s.psi*rad)
   const x=cos(s.phase*rad),y=sin(s.phase*rad)
   A=[x*hp*u-y*hc*v,x*hc*v+y*hp*u,x*hp*v+y*hc*u,y*hp*v-x*hc*u].map(a=>a*s.amplitude/m.unitStrain)
 }
 const signal=multiply(design(m,p),A)
 const y=signal.map(h=>h+(fromPrior||o.noise?rng.normal():0))
 return {p,A,y,snr:sqrt(signal.reduce((s,x)=>s+x*x,0))}
}
// Collapse the live channels into two complex matched-filter sums per epoch.
// H†H is invariant under the common frequency phase. The determinant penalty
// belongs to the Gaussian integral over both complex polarization amplitudes.
function scanner(m,y){
 const nf=m.axes[2].n,r0=1/m.scale**2
 const scores=vec(nf),acc=vec(nf*4),tmp=vec(4*m.rows)
 const phase=m.groups.map(({t})=>{
   const q=vec(2*nf)
   for(let k=0;k<nf;k++){
     const f=t*m.axes[2].points[k]
     q[2*k]=cos(f);q[2*k+1]=sin(f)
   }
   return q
 })
 return (l,v)=>{
   const h=m.H(l,v,tmp)
   let u=r0,w=r0,x=0,z=0,j=0
   acc.fill(0)
   for(let t=0;t<m.groups.length;t++){
     const g=m.groups[t],ph=phase[t]
     let a=0,b=0,c=0,d=0
     for(let i=0;i<g.mix.length;i++,j+=4){
       const e=h[j],f=h[j+1],p=h[j+2],q=h[j+3],s=y[j/2],r=y[j/2+1]
       u+=e*e+f*f;w+=p*p+q*q;x+=e*p+f*q;z+=e*q-f*p
       a+=e*s+f*r;b+=e*r-f*s;c+=p*s+q*r;d+=p*r-q*s
     }
     for(let k=0;k<nf;k++){
       const t=ph[2*k],r=ph[2*k+1],o=4*k
       acc[o]+=t*a+r*b;acc[o+1]+=t*b-r*a
       acc[o+2]+=t*c+r*d;acc[o+3]+=t*d-r*c
     }
   }
   const det=u*w-x*x-z*z
   if(!(det>0))throw Error('precision')
   const prior=log(det/(r0*r0))
   for(let k=0;k<nf;k++){
     const j=4*k,a=acc[j],b=acc[j+1],c=acc[j+2],d=acc[j+3]
     scores[k]=.5*(w*(a*a+b*b)+u*(c*c+d*d)-2*(a*(x*c-z*d)+b*(z*c+x*d)))/det-prior
   }
   return scores
 }
}
function hpd(weights,level){
 const sorted=weights.slice().sort().reverse()
 let mass=0,count=0,cut=Infinity
 for(const w of sorted){
   if(mass>=level&&w<cut)break
   count++;mass+=w;cut=w
 }
 return {mass,count,cut}
}
export function quantile(axis,weights,p){
 let q=0
 for(let i=0;i<weights.length;i++){
   const a=weights[i]
   if(q+a>=p&&a>0)return axis.lower+axis.step*(i+(p-q)/a)
   q+=a
 }
 return axis.upper
}
function interval(a,w){
 const [lo,mid,hi]=[.05,.5,.95].map(p=>quantile(a,w,p))
 return {lo,mid,hi}
}
// No truth, catalog row or random seed is passed to the posterior solver.
export function* infer(m,y){
 if(y.length!==m.rows*2||!y.every(Number.isFinite))throw RangeError('data')
 const [X,Y,F]=m.axes,n=X.n,k=F.n,scan=scanner(m,y)
 const logSeries=vec(n*n*k)
 let peak=-Infinity,best=0
 for(let j=0;j<n;j++){
   for(let i=0;i<n;i++){
     const scores=scan(X.points[i],Y.points[j]),a=(j*n+i)*k
     logSeries.set(scores,a)
     for(let t=0;t<k;t++)if(scores[t]>peak){peak=scores[t];best=a+t}
   }
   if(j%4===3)yield (j+1)/n
 }
 let norm=0
 for(let i=0;i<logSeries.length;i++){logSeries[i]=exp(logSeries[i]-peak);norm+=logSeries[i]}
 if(!Number.isFinite(norm)||norm<=0)throw Error('normalization')
 const sky=vec(n*n),xf=vec(n*k),yf=vec(n*k),x=vec(n),v=vec(n),freq=vec(k)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const a=j*n+i
   for(let t=0;t<k;t++){
     const p=logSeries[a*k+t]/norm
     logSeries[a*k+t]=p
     sky[a]+=p;xf[t*n+i]+=p;yf[t*n+j]+=p
     freq[t]+=p;x[i]+=p;v[j]+=p
   }
 }
 const rank=(weights)=>[hpd(weights,.5),hpd(weights,.9)]
 const projection={[0]:sky,[1]:xf,[2]:yf}
 const marginals=[x,v,freq]
 const regions=Object.values(projection).map(rank)
 const intervals=marginals.map((w,i)=>interval(m.axes[i],w))
 let edge=0
 for(let i=0;i<n;i++){
   edge+=sky[i]+sky[(n-1)*n+i]
   if(i>0&&i<n-1)edge+=sky[i*n]+sky[i*n+n-1]
 }
 const mode=[X.points[Math.floor(best/k)%n],Y.points[Math.floor(best/k/n)],F.points[best%k]]
 const coarse=marginals.some(a=>max(...a)>.20)
 const boundary=edge>.025||freq[0]+freq.at(-1)>.01
 return {projection,marginals,intervals,regions,voxel:logSeries,peak,mode,coarse,boundary}
}
// Analytical derivative in phase offset z=Δf T. Numerical angular
// derivatives in radians east and north. No posterior prior in the Fisher.
export function fisher(m,{p,A,snr}){
 if(snr<8)return {status:'weak'}
 const h=design(m,p),signal=multiply(h,A),g=vec(49)
 const cols=Array.from({length:7},()=>vec(signal.length))
 for(let j=0;j<h.length;j+=4){
   for(let k=0;k<4;k+=2){
     cols[k][j/2]=cols[k+1][j/2+1]=h[j+k]
     cols[k][j/2+1]=h[j+k+1];cols[k+1][j/2]=-h[j+k+1]
   }
 }
 let k=0
 for(const group of m.groups)for(const row of group.mix){
   cols[4][k]=-group.t*signal[k+1];cols[4][k+1]=group.t*signal[k];k+=2
 }
 const step=1e-6,lat=asin(p[1])
 for(let j=0;j<2;j++){
   const at=d=>multiply(design(m,[p[0]+(j?0:d/cos(lat)),sin(lat+(j?d:0)),p[2]]),A)
   const a=at(step),b=at(-step)
   cols[5+j]=a.map((x,i)=>(x-b[i])/(2*step))
 }
 for(let i=0;i<7;i++)for(let j=i;j<7;j++){
   for(let k=0;k<signal.length;k++)g[7*i+j]+=cols[i][k]*cols[j][k]
   g[7*j+i]=g[7*i+j]
 }
 const area=ellipse(g)
 if(area.status!=='ok')return area
 // Inverting the same Gram matrix yields all three marginalized 2D contours.
 const d=Array.from({length:7},(_,i)=>sqrt(g[8*i]))
 const q=d.map((v,i)=>[...d.map((u,j)=>g[7*i+j]/(v*u)),...d.map((_,j)=>+(j===i))])
 for(let i=0;i<7;i++){
   const pivot=q[i][i]
   if(!(pivot>1e-10))return {status:'singular'}
   q[i]=q[i].map(x=>x/pivot)
   for(let j=0;j<7;j++)if(i!==j)q[j]=q[j].map((x,k)=>x-q[i][k]*q[j][i])
 }
 // Linearized transformation to (longitude, sin latitude, Δf T)
 const units=[1/cos(lat),cos(lat),1],ids=[5,6,4]
 const cov=ids.map((i,k)=>ids.map((j,l)=>q[i][j+7]*units[k]*units[l]/(d[i]*d[j])))
 return {...area,cov,sigma:sqrt(cov[2][2])}
}
function cdf(axis,weights,v){
 let s=0
 for(let i=0;i<weights.length;i++)s+=weights[i]*max(0,min(1,(v-axis.lower)/axis.step-i))
 return s
}
export function recovery(m,r,data){
 const {p,snr}=data
 // Evaluate the sky density at the continuous injection only after inference.
 const scores=scanner(m,data.y)(p[0],p[1])
 let peak=0
 for(const v of r.voxel)peak=max(peak,v)
 const den=scores.reduce((a,x)=>a+exp(min(60,x-r.peak))*peak,0)
 const sky=min(1,r.projection[0].reduce((s,x)=>s+(x>den?x:0),0))
 // Three-dimensional HPD rank for the same continuous draw. All voxels
 // have the same prior volume dλ d(sin β) dz, so their masses are comparable.
 const cutoff=peak*exp(min(60,logMarginal(design(m,p),data.y,m.scale)-r.peak))
 let joint=0
 for(let i=0;i<r.voxel.length;i++)if(r.voxel[i]>cutoff)joint+=r.voxel[i]
 joint=min(1,joint)
 const freq=min(1,abs(2*cdf(m.axes[2],r.marginals[2],p[2])-1))
 const midpoint=r.intervals.map(x=>x.mid)
 return {truth:p,snr,sky,freq,joint,midpoint,coarse:r.coarse,boundary:r.boundary,
   delta:(midpoint[2]-p[2])/m.T*1e9,
   offset:Math.acos(max(-1,min(1,cos(midpoint[0]-p[0])*sqrt((1-p[1]**2)*(1-midpoint[1]**2))+p[1]*midpoint[1])))/rad}
}
export function* solve(options){
 const o=settings(options),m=instrument(o),data=simulate(m,o)
 const r=yield* infer(m,data.y)
 const recovered=recovery(m,r,data),prediction=fisher(m,data),{axes,T,carrier,rows,solid,unitStrain,scale}=m
 return {...r,recovered,prediction,axes,T,carrier,rows,solid,unitStrain,scale}
}
export function proportion(k,n){
 if(!Number.isInteger(n)||n<1||!Number.isInteger(k)||k<0||k>n)throw RangeError('count')
 const z=1.95996398454,p=k/n,c=1+z*z/n
 const a=(p+z*z/(2*n))/c,w=z*sqrt(p*(1-p)/n+z*z/(4*n*n))/c
 return {k,n,p,lo:max(0,a-w),hi:min(1,a+w)}
}
export function coverage(trials){
 return [.1,.2,.3,.4,.5,.6,.7,.8,.9,.95].map(level=>{
   const group=key=>proportion(trials.filter(t=>t[key]<=level).length,trials.length)
   return {level,sky:group('sky'),freq:group('freq'),joint:group('joint')}
 })
}
export function* calibration(options,n){
 if(!Number.isInteger(n)||n<1||n>512)throw RangeError('trial count')
 const o=settings(options),m=instrument(o),trials=[]
 for(let i=0;i<n;i++){
   const seed=(o.seed+Math.imul(i+1,0x9e3779b1))>>>0
   const data=simulate(m,{...o,seed},true)
   const iter=infer(m,data.y)
   let result
   while(!(result=iter.next()).done){}
   trials.push({seed,...recovery(m,result.value,data),amplitudes:data.A})
   yield {done:trials.length,total:n}
 }
 return {trials,stats:coverage(trials)}
}
