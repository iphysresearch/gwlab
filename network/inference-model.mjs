// Variable-dimension mixture likelihood on the original six complex A/E streams.
// Coordinates are unit-cube longitude, sin(latitude), frequency. See inference.md.
import {N,carrier,decode,search,instrument,template,factor,polar} from './blind-model.mjs'

const {log,sqrt,sin,cos,PI,abs,min,max,asin,acos}=Math, tau=2*PI
const vec=n=>new Float64Array(n),wrap=x=>x-Math.floor(x)
export const alphas=[0,.25,.5,.75,1,1.25,1.5,2,3,4]
export const defaults={steps:512,seed:36,rate:3,maxK:7,scale:1,noise:'sample'}
export function settings(opts={}){
 const a={...defaults,...opts}
 if(!Number.isInteger(a.steps)||a.steps<40||a.steps>8000||!Number.isInteger(a.seed)||a.seed<0||a.seed>4294967295||
    !Number.isInteger(a.maxK)||a.maxK<1||a.maxK>7||![1,3,5].includes(a.rate)||![.5,1,2].includes(a.scale)||!['sample','fixed'].includes(a.noise))throw RangeError('sampler options')
 return a
}
export function random(seed){
 const u=()=>{
  let t=seed=(seed+0x6D2B79F5)>>>0
  t=Math.imul(t^t>>>15,t|1)
  t^=t+Math.imul(t^t>>>7,t|61)
  return ((t^t>>>14)>>>0)+.5
 }
 const uniform=()=>u()/4294967296
 return {uniform,normal:()=>sqrt(-2*log(uniform()))*cos(tau*uniform())}
}
const point=(m,[x,y,z])=>({l:tau*x,b:asin(2*y-1),f:(2*z-1)*m.bound})
const cube=(m,p)=>[wrap(p.l/tau),.5+.5*sin(p.b),.5+.5*p.f/m.bound]
const fold=x=>1-abs(1-2*wrap(x/2))
const clamp=x=>max(0,min(1,x))
const distance=(x,y)=>min(abs(x-y),1-abs(x-y))
function dot(x,y){
 let d=0
 for(let i=0;i<x.length;i++)d+=x[i]*y[i]
 return d
}
function cross(x,y){
 let d=0
 for(let i=0;i<x.length;i+=2)d+=x[i]*y[i+1]-x[i+1]*y[i]
 return d
}
// For real amplitudes (Re +, Im +, Re ×, Im ×), the realification of
// a complex Gram entry g equals [[Re g,-Im g],[Im g,Re g]].
export function likelihood(m,data,scale=1){
 const levels=new Map(),cache=new WeakMap()
 function prepare(alpha){
  if(!levels.has(alpha)){
   const weight=factor(m,alpha),y=weight.whiten(data)
   levels.set(alpha,{weight,y,base:-.5*dot(y,y)-weight.logDet})
  }
  return levels.get(alpha)
 }
 function columns(u,alpha,{weight,y}){
  if(!cache.has(u))cache.set(u,{raw:template(m,point(m,u)),byLevel:new Map()})
  const {raw,byLevel}=cache.get(u)
  if(!byLevel.has(alpha)){
   const h=raw.map(x=>weight.whiten(x))
   byLevel.set(alpha,{h,b:h.flatMap(x=>[dot(x,y),cross(x,y)]),products:new WeakMap()})
  }
  return byLevel.get(alpha)
 }
 return (stars,alpha)=>{
  const level=prepare(alpha),cols=stars.map(u=>columns(u,alpha,level))
  const n=4*stars.length,L=vec(n*n),z=vec(n)
  for(let i=0;i<cols.length;i++){
   const a=cols[i];z.set(a.b,i*4)
   for(let j=0;j<=i;j++){
    const b=cols[j]
    if(!a.products.has(b)){
     const block=vec(16)
     for(let h=0;h<2;h++)for(let k=0;k<2;k++){
      const r=dot(a.h[h],b.h[k]),v=cross(a.h[h],b.h[k]),p=h*8+2*k
      block[p]=block[p+5]=r;block[p+1]=-v;block[p+4]=v
     }
     a.products.set(b,block)
    }
    const block=a.products.get(b)
    for(let row=0;row<4;row++)for(let col=0;col<4;col++)
     L[(i*4+row)*n+j*4+col]=block[row*4+col]
   }
  }
  let logLike=level.base
  for(let i=0;i<n;i++){
   for(let j=0;j<=i;j++){
    let a=L[i*n+j]
    for(let k=0;k<j;k++)a-=L[i*n+k]*L[j*n+k]
    if(i===j){
     const diag=L[i*n+j]=sqrt(a+1/scale**2)
     z[i]/=diag;logLike+=.5*z[i]**2-log(diag*scale)
    }else{
     L[i*n+j]=a/L[j*n+j];z[i]-=z[j]*L[i*n+j]
    }
   }
  }
  if(!Number.isFinite(logLike))throw RangeError('nonfinite likelihood')
  function amplitudes(normal){
   const a=z.slice()
   for(let i=n-1;i>=0;i--){
    if(normal)a[i]+=normal()
    for(let k=i+1;k<n;k++)a[i]-=L[k*n+i]*a[k]
    a[i]/=L[i*n+i]
   }
   return Array.from(stars,(_,i)=>Array.from(a.subarray(4*i,4*i+4)))
  }
  return {stars,alpha,logLike,amplitudes}
 }
}
// A fixed, normalized mixture of proposal densities. Data enter the proposal,
// never the prior. The global term gives support even far from all blind peaks.
export function proposals(m,frames){
 const boxes=[]
 function box(c,h){
  const lo=c.map((x,i)=>i?clamp(x-h[i]):x-min(.5,h[i]))
  const hi=c.map((x,i)=>i?clamp(x+h[i]):x+min(.5,h[i]))
  const vol=(hi[0]-lo[0])*(hi[1]-lo[1])*(hi[2]-lo[2])
  boxes.push({lo,hi,c,vol})
 }
 for(const p of frames.at(-1).components){
  const c=cube(m,p),s=max(5,p.snr),w=min(.22,.27/s/max(.15,cos(p.b)))
  box(c,[w,.9/s,1.4/s/m.bound])
  box(c,[w*2.5,3/s,3/s/m.bound])
  box([c[0],1-c[1],c[2]],[.035,.09,.45/m.bound])
 }
 for(const frame of frames){
  const order=Array.from(frame.sky.keys()).sort((i,j)=>frame.sky[j]-frame.sky[i])
  const picked=[]
  for(const i of order){
   const c=[(i%32+.5)/32,.5+.5*sin(((i/32|0)+.5)*PI/15-PI/2),.5+.5*frame.frequency[i]/m.bound]
   if(picked.some(q=>distance(q[0],c[0])<.09&&abs(q[1]-c[1])<.16))continue
   box(c,[.04,.095,.44/m.bound]);picked.push(c)
   if(picked.length===3)break
  }
 }
 const global=boxes.length?.2:1
 return {
  density(u){
   let p=global
   for(const {lo,hi,c,vol} of boxes)if(distance(u[0],c[0])<=(hi[0]-lo[0])/2&&u[1]>=lo[1]&&u[1]<=hi[1]&&u[2]>=lo[2]&&u[2]<=hi[2])
    p+=(1-global)/(boxes.length*vol)
   return p
  },
  draw(r){
   if(r()<global)return [r(),r(),r()]
   const {lo,hi}=boxes[Math.floor(r()*boxes.length)]
   return [wrap(lo[0]+r()*(hi[0]-lo[0])),lo[1]+r()*(hi[1]-lo[1]),lo[2]+r()*(hi[2]-lo[2])]
  }
 }
}
// Independent Metropolis proposal using the fixed observed curvature at each
// blind fit. The nearest centre is state dependent, so evaluate both q's.
function localKernels(evaluate,init,alpha){
 if(!init.length)return null
 const base=evaluate(init,alpha).logLike
 const kernels=init.map((c,id)=>{
  const h=1e-5
  if(c.slice(1).some(x=>x<=h||x>=1-h))return null
  function score(i,a,j,b){
   const x=c.slice(),p=init.slice()
   x[i]+=a*h;x[j]+=b*h
   p[id]=x
   return evaluate(p,alpha).logLike
  }
  const H=vec(9)
  for(let i=0;i<3;i++)for(let j=0;j<=i;j++){
   H[3*i+j]=i===j?(2*base-score(i,1,j,0)-score(i,-1,j,0))/(h*h):
     (score(i,1,j,-1)+score(i,-1,j,1)-score(i,1,j,1)-score(i,-1,j,-1))/(4*h*h)
  }
  for(let i=0;i<3;i++)for(let j=0;j<=i;j++){
   let x=H[3*i+j]
   for(let k=0;k<j;k++)x-=H[3*i+k]*H[3*j+k]
   if(j===i&&!(x>0))return null
   H[3*i+j]=i===j?sqrt(x):x/H[3*j+j]
  }
  return {c,H,ld:log(H[0]*H[4]*H[8])}
 }).filter(Boolean)
 if(!kernels.length)return null
 function nearest(u){
  let best
  for(const kernel of kernels){
   const {c,H}=kernel
   const x=wrap(u[0]-c[0]+.5)-.5,y=u[1]-c[1],z=u[2]-c[2]
   const d=(H[0]*x+H[3]*y+H[6]*z)**2+(H[4]*y+H[7]*z)**2+(H[8]*z)**2
   if(!best||d<best.d)best={...kernel,d}
  }
  return best
 }
 function density({H,c,ld},u,beta){
  const x=wrap(u[0]-c[0]+.5)-.5,y=u[1]-c[1],z=u[2]-c[2]
  return ld-.5*beta*((H[0]*x+H[3]*y+H[6]*z)**2+(H[4]*y+H[7]*z)**2+(H[8]*z)**2)
 }
 return (u,g,beta)=>{
  const kernel=nearest(u),{c,H}=kernel
  const z=g()/sqrt(beta)/H[8],y=(g()/sqrt(beta)-H[7]*z)/H[4],x=(g()/sqrt(beta)-H[6]*z-H[3]*y)/H[0]
  const v=[wrap(c[0]+x),c[1]+y,c[2]+z]
  if(abs(x)>=.5||v[1]<=0||v[1]>=1||v[2]<=0||v[2]>=1)return
  return {v,ratio:density(nearest(v),u,beta)-density(kernel,v,beta)}
 }
}
export function logBirth(k,rate,q){return log(rate/(k+1))-log(q)}
export function propose(state,random,bank,cfg,m,beta=1){
 const {uniform:r,normal:g}=random
 const stars=state.stars.slice(),k=stars.length
 const coin=r(),j=Math.floor(r()*k)
 let alpha=state.alpha,ratio=0,type
 // Constant move probabilities including rejected boundary moves. Uniform
 // insertion and deletion probabilities cancel for the labelled vector.
 if(coin<.11){
  if(k===cfg.maxK)return
  type='birth'
  const u=bank.draw(r)
  stars.splice(Math.floor(r()*(k+1)),0,u)
  ratio=logBirth(k,cfg.rate,bank.density(u))
 }else if(coin<.22){
  if(!k)return
  type='death';ratio=-logBirth(k-1,cfg.rate,bank.density(stars[j]));stars.splice(j,1)
 }else if(coin<.32&&cfg.noise==='sample'){
  type='foreground'
  const id=alphas.indexOf(alpha)+(r()<.5?-1:1)
  if(id<0||id>=alphas.length)return
  alpha=alphas[id]
 }else{
  if(!k)return
  const u=stars[j]
  if(coin<.43){
   type='sky'
   const v=bank.draw(r);stars[j]=v;ratio=log(bank.density(u)/bank.density(v))
  }else if(coin<.49){
   type='reflect';stars[j]=[u[0],1-u[1],u[2]]
  }else if(coin<.84&&bank.local){
   const p=bank.local(u,g,beta)
   if(!p)return
   type='curvature';stars[j]=p.v;ratio=p.ratio
  }else{
   type='walk'
   const scale=[.002,.006,.018,.055][Math.floor(r()*4)]
   stars[j]=[wrap(u[0]+scale*.17*g()),fold(u[1]+scale*g()),fold(u[2]+scale*.68*g()/m.bound)]
  }
 }
 return {stars,alpha,ratio,type}
}
function sample(m,state,g){
 const amps=state.amplitudes(g)
 const sources=state.stars.map((u,i)=>{
  const {l,b,f}=point(m,u),amp=amps[i],{h0,cosI,phi,psi}=polar(amp)
  return {lon:l*360/tau,lat:b*360/tau,f_nHz:f*1e9/m.T,h0,inclination:acos(max(-1,min(1,cosI)))*360/tau,
   psi_rad:psi,phase_rad:phi,amp}
 })
 sources.sort((a,b)=>a.f_nHz-b.f_nHz)
 return {logLike:state.logLike,alpha:state.alpha,k:sources.length,sources}
}
export function* sampleMixture(file,options={}){
 const cfg=settings(options),{data,days}=decode(file),m=instrument(days)
 yield {stage:'search',step:0,total:cfg.steps}
 const {frames}=search(data,days,7,'update')
 const last=frames.at(-1),init=last.components.slice(0,cfg.maxK).map(p=>cube(m,p))
 const bank=proposals(m,frames),evaluate=likelihood(m,data,cfg.scale)
 const beta=[1,.22,.035],nearest=alphas.reduce((a,b)=>abs(b-last.alpha)<abs(a-last.alpha)?b:a,1)
 bank.local=localKernels(evaluate,init,cfg.noise==='fixed'?1:nearest)
 const burn=Math.floor(cfg.steps/4)
 const ensembles=[0,1].map(chain=>{
  const rng=random(cfg.seed+(chain+1)*0x27d4eb2d)
  const states=beta.map((_,t)=>{
   const stars=init.slice(0,max(0,init.length-(t===2?chain+1:0)))
   if(chain===1&&t===0&&stars.length)stars.push(bank.draw(rng.uniform))
   return evaluate(stars.slice(0,cfg.maxK),cfg.noise==='fixed'?1:chain?1:nearest)
  })
  return {rng,states,stats:{},draws:[]}
 })
 for(let step=0;step<cfg.steps;step++){
  for(const {rng,states,stats,draws} of ensembles){
   const r=rng.uniform
   const accept=(key,lr)=>{
    const s=stats[key]??=( {attempts:0,accepted:0} )
    s.attempts++
    if(log(r())<lr){s.accepted++;return true}
    return false
   }
   for(let t=0;t<beta.length;t++){
    const a=states[t],p=propose(a,rng,bank,cfg,m,beta[t])
    if(!p)continue
    const b=evaluate(p.stars,p.alpha)
    if(accept((t?'hot.':'')+p.type,beta[t]*(b.logLike-a.logLike)+p.ratio))states[t]=b
   }
   const j=step%2,k=j+1
   if(accept('swap'+j,(beta[j]-beta[k])*(states[k].logLike-states[j].logLike))) [states[j],states[k]]=[states[k],states[j]]
   if(step>=burn)draws.push(sample(m,states[0],rng.normal))
  }
  if(step%32===31)yield {stage:'chain',step:step+1,total:cfg.steps}
 }
 const chains=ensembles.map(e=>e.draws)
 return {schema:'gwlab.mixture-chain/v1',carrier_Hz:carrier,days,epochs:N,config:cfg,beta,burn,
  initialization:{k:init.length,alpha:last.alpha},chains,stats:ensembles.map(e=>e.stats),summary:summarize(chains,m.T)}
}

function interval(a){
 const s=a.slice().sort((x,y)=>x-y)
 return [.05,.5,.95].map(q=>{
  const j=q*(s.length-1),k=j|0,d=j-k
  return s[k]*(1-d)+s[Math.ceil(j)]*d
 })
}
export function diagnostics(chains){
 const n=Math.floor(min(...chains.map(a=>a.length))/2)
 if(n<4)return {rhat:null,ess:null}
 const groups=chains.flatMap(x=>[x.slice(0,n),x.slice(-n)])
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
 const centered=groups.map(x=>{const v=mean(x);return x.map(a=>a-v)})
 const mu=groups.map(mean),avg=mean(mu),m=mu.length
 const W=mean(centered.map(x=>dot(x,x)/(n-1)))
 if(!(W>1e-18))return {rhat:null,ess:null}
 const varPlus=W*(n-1)/n+mu.reduce((s,x)=>s+(x-avg)**2,0)/(m-1)
 const rho=t=>{
  let cov=0
  for(const a of centered)for(let i=t;i<n;i++)cov+=a[i]*a[i-t]
  return 1-(W-cov/(m*n))/varPlus
 }
 let integrated=1
 for(let t=1;t+1<n;t+=2){
  const pair=rho(t)+rho(t+1)
  if(pair<=0)break
  integrated+=2*pair
 }
 return {rhat:sqrt(varPlus/W),ess:m*n/integrated}
}
export function angular(a,b){
 const p=PI/180
 return acos(max(-1,min(1,sin(p*a.lat)*sin(p*b.lat)+cos(p*a.lat)*cos(p*b.lat)*cos(p*(a.lon-b.lon)))))/p
}
// Group nearby visited regions independently of the sampling algorithm.
// These are empirical clusters, not a test for distinct physical sources.
export function regions(points,T){
 const groups=[]
 for(const p of points){
  const found=groups.find(g=>angular(g.center,p)<8&&abs(g.center.f_nHz-p.f_nHz)*T*1e-9<.3)
  if(found)found.n++
  else groups.push({center:{lon:p.lon,lat:p.lat,f_nHz:p.f_nHz},n:1})
 }
 return groups.sort((a,b)=>b.n-a.n).map(g=>({...g,p:g.n/points.length}))
}
export function summarize(chains,T,rankCount){
 const pool=chains.flat(),count=Array(8).fill(0)
 for(const a of pool)count[a.k]++
 const k=rankCount??count.indexOf(max(...count)),conditional=chains.map(c=>c.filter(s=>s.k===k)),all=conditional.flat()
 const source=Array.from({length:k},(_,i)=>{
  const pts=all.map(a=>a.sources[i]),r=regions(pts,T),origin=r[0].center.lon
  const lon=interval(pts.map(p=>origin+((p.lon-origin+540)%360)-180)).map(x=>(x+360)%360)
  const az=pts.map(p=>p.lon*PI/180)
  const diag=fn=>diagnostics(conditional.map(g=>g.map(a=>fn(a.sources[i]))))
  return {lon,lat:interval(pts.map(p=>p.lat)),f:interval(pts.map(p=>p.f_nHz)),h0:interval(pts.map(p=>p.h0)),
   inclination:interval(pts.map(p=>p.inclination)),regions:r,
   circularConcentration:Math.hypot(az.reduce((v,t)=>v+cos(t),0),az.reduce((v,t)=>v+sin(t),0))/az.length,
   diagnostics:{frequency:diag(p=>p.f_nHz),latitude:diag(p=>p.lat),
    east:diag(p=>cos(p.lon*PI/180)),north:diag(p=>sin(p.lon*PI/180))}}
 })
 return {k,n:pool.length,count,byChain:conditional.map(a=>a.length),source,foreground:interval(pool.map(p=>p.alpha)),
  logLike:diagnostics(chains.map(a=>a.map(t=>t.logLike))),number:diagnostics(chains.map(a=>a.map(t=>t.k)))}
}
