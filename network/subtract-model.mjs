// Narrow-band simulation of coherently projected A/E data. All model assumptions,
// units, thresholds and normalization are documented in subtract.md.
import {arms,c,DAY,IDS} from './model.mjs'
import {basis,receiver} from './forecast.mjs'
import {budget} from './science32.mjs'
import {sourceFor} from './population33.mjs'

const {cos,sin,sqrt,hypot,abs,PI}=Math
const tau=2*PI, unit=1e-22
export const options=Object.freeze({
 source:['sdss0651','ztf0538','ztf1539'],detector:['network',...IDS],
 days:[365.25,180,90,30],count:[5,0,1,2,3,4,6],spacing:[1,.5,.25],
 threshold:[5,3,7,10,15],foreground:[1,0,.5,2,4],seed:[34,71,293,567,989]
})
export function settings(input={}){
 return Object.fromEntries(Object.entries(options).map(([k,values])=>[
  k,values.find(v=>String(v)===String(input[k]))??values[0]
 ]))
}
function generator(seed){
 let z=seed
 return ()=>{
   z=(Math.imul(z,1664525)+1013904223)>>>0
   return (z+.5)/4294967296
 }
}
const array=n=>new Float64Array(n)
const power=v=>v.reduce((s,x)=>s+x*x,0)
function atom(weights,bin){
 const N=weights.length,x=array(2*N)
 for(let i=0;i<N;i++){
  const a=tau*((i+.5)/N-.5)*bin
  x[2*i]=weights[i]*cos(a);x[2*i+1]=weights[i]*sin(a)
 }
 return x
}
function add(x,v,r,i){
 for(let k=0;k<x.length;k+=2){
  x[k]+=r*v[k]-i*v[k+1];x[k+1]+=r*v[k+1]+i*v[k]
 }
}
function match(x,v){
 let a=0,b=0
 for(let k=0;k<x.length;k+=2){
  a+=x[k]*v[k]+x[k+1]*v[k+1]
  b+=x[k+1]*v[k]-x[k]*v[k+1]
 }
 return hypot(a,b)
}
// A fixed carrier, sky and orientation. Project all channels along their known
// complex response at every epoch. The perpendicular data contain pure noise.
export function simulate(input={},N=2048){
 const cfg=settings(input),s=sourceFor(cfg.source),f=s.frequency,F=basis(s)
 const T=cfg.days*DAY,dt=T/N,weights=array(N),random=generator(cfg.seed)
 const data=array(2*N),truth=[],reference=array(2*N)
 for(const id of IDS){
  if(cfg.detector!=='network'&&cfg.detector!==id)continue
  const scale=unit*PI*f*arms[id]/c*sqrt(dt/budget(id,f,{foreground:cfg.foreground}).reducedAe)
  const columns=receiver(id,F,T,T/2)
  for(let j=0;j<N;j++){
   const r=columns((j+.5)*dt,1,null)
   for(const k of [0,10]){
    const a=scale*(F.hp*r[k]+F.hc*r[k+3]),b=scale*(F.hp*r[k+1]-F.hc*r[k+2])
    weights[j]+=a*a+b*b
   }
  }
 }
 const norm=sqrt(weights.reduce((a,b)=>a+b,0))
 for(let j=0;j<N;j++){
  weights[j]=sqrt(weights[j])/norm
  const r=sqrt(-2*Math.log(random())),p=tau*random()
  data[2*j]=r*cos(p);data[2*j+1]=r*sin(p)
 }
 // Fixed benchmark population. Only frequencies, strains and phases are
 // unknown to the solver. Carrier source is a reference, not a detection.
 const benchmark=[[-.837,1.23,.73],[.247,1.07,-2.24],[.298,.78,1.59],
                  [-.324,.55,-.9],[.991,.36,2.64],[-1.258,.195,1.29]]
 for(const [offset,ratio,phase] of benchmark.slice(0,cfg.count)){
  const bin=offset*cfg.spacing*T*1e-6,amp=ratio*s.amplitude,expected=norm*amp/unit
  truth.push({bin,amp,phase,expected})
  add(reference,atom(weights,bin),expected*cos(phase),expected*sin(phase))
 }
 const noisePower=power(data)
 for(let j=0;j<2*N;j++)data[j]+=reference[j]
 return {cfg,T,dt,f,N,norm,weights,data,truth,reference,noisePower}
}

// Modified Gram-Schmidt with a second orthogonalization pass and back substitution.
// Solving the rectangular least squares problem avoids squaring its condition.
function inner(a,b){
 let sum=0
 for(let k=0;k<a.length;k++)sum+=a[k]*b[k]
 return sum
}
function leastSquares(columns,y){
 const n=columns.length,q=[],R=[],v=array(n)
 for(let j=0;j<n;j++){
  const col=columns[j].slice()
  R.push(array(n))
  for(let pass=0;pass<2;pass++)for(let i=0;i<j;i++){
   const z=inner(q[i],col)
   R[i][j]+=z
   for(let k=0;k<col.length;k++)col[k]-=z*q[i][k]
  }
  const len=sqrt(power(col))
  if(!(len>1e-10))return null
  R[j][j]=len
  for(let k=0;k<col.length;k++)col[k]/=len
  q.push(col);v[j]=inner(col,y)
 }
 for(let i=n-1;i>=0;i--){
  for(let j=i+1;j<n;j++)v[i]-=R[i][j]*v[j]
  v[i]/=R[i][i]
 }
 return v
}
function fit(y,w,bins){
 const basis=[]
 for(const b of bins){
  const h=atom(w,b),ih=array(y.length)
  for(let j=0;j<y.length;j+=2){ih[j]=-h[j+1];ih[j+1]=h[j]}
  basis.push(h,ih)
 }
 const coeff=leastSquares(basis,y)
 if(!coeff)return null
 const residual=y.slice()
 for(let k=0;k<bins.length;k++)add(residual,basis[2*k],-coeff[2*k],-coeff[2*k+1])
 return {basis,coeff,residual,loss:power(residual),bins}
}
function valid(bins,edge){
 return bins.every((x,i)=>abs(x)<=edge&&bins.slice(i+1).every(y=>abs(x-y)>.2))
}
// Joint Gauss–Newton correction. A step proposes only frequencies. Every
// accepted step re-solves all amplitudes on the original, unmodified stream.
function refine(y,w,bins,edge){
 let state=fit(y,w,bins)
 if(!state)return null
 for(let pass=0;pass<14;pass++){
  const {basis,coeff,residual}=state,cols=basis.slice()
  for(let l=0;l<bins.length;l++){
   const d=array(y.length)
   add(d,basis[2*l],-coeff[2*l+1],coeff[2*l])
   for(let j=0;j<d.length;j+=2){
    const scale=tau*((j+1)/d.length-.5)
    d[j]*=scale;d[j+1]*=scale
   }
   cols.push(d)
  }
  const delta=leastSquares(cols,residual)?.slice(2*bins.length)
  if(!delta)break
  const max=Math.max(...delta.map(abs))
  if(max<1e-7)break
  const start=state
  for(let a=Math.min(1,.35/max);a>1e-5;a*=.5){
   const trial=state.bins.map((x,i)=>Math.max(-edge,Math.min(edge,x+a*delta[i])))
   if(!valid(trial,edge))continue
   const f=fit(y,w,trial)
   if(f&&f.loss<state.loss){state=f;break}
  }
  if(start===state)break
 }
 return state
}
function scan(y,w,grid){
 // Complex Fourier transform of the weighted residual. Use an exact uniform
 // frequency grid and recurrence in time, reanchoring every 256 samples.
 const scores=array(grid.length),N=w.length
 for(let j=0;j<grid.length;j++){
  const d=tau*grid[j]/N,ca=cos(d),sa=sin(d)
  let c,s,u=0,v=0
  for(let k=0;k<N;k++){
   if(k%256===0){c=cos(d*(k+.5-N/2));s=sin(d*(k+.5-N/2))}
   u+=w[k]*(c*y[2*k]+s*y[2*k+1]);v+=w[k]*(c*y[2*k+1]-s*y[2*k])
   const r=c*ca-s*sa
   s=s*ca+c*sa;c=r
  }
  scores[j]=hypot(u,v)
 }
 return scores
}
function peak(grid,scores,y,w,bins,edge){
 let index=-1
 for(let j=0;j<scores.length;j++){
  if(index>=0&&scores[index]>=scores[j])continue
  if(valid([...bins,grid[j]],edge))index=j
 }
 if(index<0)return null
 let bin=grid[index],score=scores[index]
 const step=grid[1]-grid[0]
 // Golden-section interpolation inside the winning grid cell and its neighbours.
 let lo=Math.max(-edge,bin-step),hi=Math.min(edge,bin+step)
 function f(b){
  if(!valid([...bins,b],edge))return -1
  const q=match(y,atom(w,b))
  if(q>score){score=q;bin=b}
  return q
 }
 for(let i=0;i<21;i++){
  const l=hi-(hi-lo)*.61803398875,r=lo+(hi-lo)*.61803398875
  if(f(l)>f(r))hi=r
  else lo=l
 }
 return {index,score,bin}
}
export function search(data,weights,T,threshold){
 // No injection count, amplitudes, offsets or phases enter this routine.
 const edge=T*1.5e-6,M=Math.ceil(edge*12)
 const grid=Float64Array.from({length:2*M+1},(_,i)=>(i-M)*edge/M)
 const frames=[]
 let state=fit(data,weights,[])
 for(;;){
  const {bins,residual,coeff,loss}=state,scores=scan(residual,weights,grid)
  const pick=peak(grid,scores,residual,weights,bins,edge)
  const components=bins.map((bin,k)=>({bin,snr:hypot(coeff[2*k],coeff[2*k+1]),
      phase:Math.atan2(coeff[2*k+1],coeff[2*k])}))
  const frame={scores,pick,components,residual,loss}
  frames.push(frame)
  if(!pick||pick.score<threshold){frame.stop='threshold';break}
  if(bins.length===8){frame.stop='limit';break}
  const next=refine(data,weights,[...bins,pick.bin],edge)
  if(!next||next.loss>=loss-1e-8){frame.stop='singular';break}
  state=next
 }
 return {grid,frames}
}

// Order-preserving minimum absolute frequency error among maximum-cardinality
// one-to-one pairs within half a Fourier bin. Used strictly after the search.
function pair(sources,truth){
 const sorted=sources.map((p,i)=>({...p,i})).sort((a,b)=>a.bin-b.bin)
 const targets=truth.map((p,i)=>({...p,i})).sort((a,b)=>a.bin-b.bin)
 const best=(a,b)=>b.n>a.n||(b.n===a.n&&b.cost<a.cost)?b:a
 const cache=new Map()
 function step(i,j){
  if(i>=sorted.length||j>=targets.length)return {n:0,cost:0,list:[]}
  const key=i+':'+j
  if(cache.has(key))return cache.get(key)
  let hit=best(step(i+1,j),step(i,j+1))
  const delta=abs(sorted[i].bin-targets[j].bin)
  if(delta<=.5){
   const p=step(i+1,j+1)
   hit=best(hit,{n:p.n+1,cost:p.cost+delta,list:[[sorted[i].i,targets[j].i],...p.list]})
  }
  cache.set(key,hit);return hit
 }
 return step(0,0).list
}
export function experiment(input={}){
 const data=simulate(input)
 const {cfg,weights,T,norm,truth,reference}=data
 const {grid,frames}=search(data.data,weights,T,cfg.threshold)
 for(const f of frames){
  for(const q of f.components)q.amp=q.snr*unit/norm
  f.pairs=pair(f.components,truth)
  let error=0
  for(let k=0;k<reference.length;k++)error+=(reference[k]-data.data[k]+f.residual[k])**2
  f.remaining=truth.length?error/power(reference):null
  f.rms=sqrt(f.loss/(2*data.N))
 }
 return {...data,frames,grid}
}
