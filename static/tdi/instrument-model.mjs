// All variables are optical phase fluctuations in radians. ij indexes the
// RECEIVER bench on spacecraft i facing j. Geometry and paths() use j -> i.
// Signs below correspond to unit signs and equal wavelengths in Nam et al.
// arXiv:2211.02539, Sec. II G, Eqs. (8)–(12). Coherent sums retain each
// disturbance separately, including shared clocks and shared local lasers.
import {defaults,dt,N,C,lambda,ephemeris,geometry,paths} from './model.mjs'
import {lockNetwork,estimateClocks,sampleClock,sideObservations} from './control.mjs'
export const ports=['12','13','23','21','31','32']
export const stages=['isi','xi','eta']
export const channels=['X','Y','Z','A','E','T']
export const types=['laser','bench','clock','tm','read','gw','total']
export const meters=['isi','rfi','tmi']
export const settings={bench:5,clock:1,tm:2,correction:0,stage:'eta',channel:'A',view:'time',port:'12',calibrate:'manual',locking:'free',modulation:2,sideRead:8,natural:3,damping:.8}
export const offsets={12:5,13:12,21:17,23:3,31:7,32:15}
const K=2*Math.PI,km=K/lambda
const map=(a,f)=>Object.fromEntries(a.map((key,i)=>[key,f(key,i)]))
const next=i=>i%3+1,lagOf=k=>512+dt*k
const bins=16
function random(seed){
 let s=seed>>>0
 return ()=>{s=(1664525*s+1013904223)>>>0;return s/2**32}
}
function harmonic(rand,amp,laser=false){
 // Disjoint frequency bins within a given realization. Exact RMS of each
 // generated noise on the nominal sample grid. Gaussianity is not assumed.
 const w=[],p=[],a=[]
 for(let j=0;j<bins;j++){
  const b=2+6*j+Math.floor(6*rand())
  w.push(K*b/(N*dt));p.push(K*rand())
  a.push(amp*Math.sqrt(2/bins)*(laser?K/w[j]:1))
 }
 return (t,x,y)=>{
  if(!amp||x===y)return 0
  let v=0
  if(y===undefined){
   const r=t-x
   for(let j=0;j<bins;++j)v+=a[j]*Math.sin(w[j]*r+p[j])
  }else{
   // Compute p(t-x)-p(t-y) when y-x can be only picoseconds.
   const mid=t-(x+y)/2,half=(y-x)/2
   for(let j=0;j<bins;++j)v+=2*a[j]*Math.sin(w[j]*half)*Math.cos(w[j]*mid+p[j])
  }
  return v
 }
}
const plus=(a,b,s=1)=>a.map((x,j)=>x+s*b[j])
const zero=()=>[0,0,0,0,0,0]
const total=v=>v.reduce((a,b)=>a+b,0)
export const transform=(x,y,z)=>[(z-x)/Math.SQRT2,(x-2*y+z)/Math.sqrt(6),(x+y+z)/Math.sqrt(3)]
export function instrument(bytes,parameters={}){
 const o={...defaults,...settings,...parameters}
 if(!Number.isFinite(o.day)||o.day<0||o.day>364-4606/86400||
    ![1,2,3].includes(o.vertex)||!['orbit','frozen','equal'].includes(o.geometry))throw Error('轨道参数无效')
 for(const k of ['laser','bench','clock','tm','correction','secondary','h','f','seed','bias'])
  if(!Number.isFinite(o[k]))throw Error('缺少输入 '+k)
 for(const [id,min,max] of [['natural',.25,8],['damping',.5,1.2],['modulation',0,20],['sideRead',0,100]])
  if(!Number.isFinite(o[id])||o[id]<min||o[id]>max)throw Error('Invalid control '+id)
 if(!['free','tree'].includes(o.locking)||!['manual','sideband'].includes(o.calibrate))throw Error('Invalid control mode')
 const {leg}=geometry(ephemeris(bytes),o)
 const rand=random(o.seed)
 const P=map(ports,()=>harmonic(rand,o.laser,true))
 const B=map(ports,()=>harmonic(rand,o.bench*1e-9*km))
 const Q=map([1,2,3],()=>harmonic(rand,o.clock*1e-12))
 const M=map(ports,()=>harmonic(rand,o.tm*1e-12*km))
 const R=map(ports,()=>map(meters,()=>harmonic(rand,o.secondary*1e-12*km)))
 const pathSets=[1,2,3].map(v=>paths(v,2)),bias=String(o.vertex)+next(o.vertex)
 const coeff=map(ports,id=>{
  const i=+id[0],j=+id[1],ji=''+j+i,ik=''+i+(6-i-j)
  // Representative beat plan. Approximate the Doppler contribution to each
  // ISI beat at the midpoint of the observation by a symmetric 2 s difference.
  const t=lagOf((N-1)/2)
  const slope=(leg(j,i,t+1).tau-leg(j,i,t-1).tau)/2
  return {i,j,ji,ik,isi:(offsets[ji]-offsets[id])*1e6-(C/lambda+offsets[ji]*1e6)*slope,local:(offsets[ik]-offsets[id])*1e6}
 })
 const {evalPort,report:pll}=lockNetwork(o,{P,B,Q,R,coeff,leg})
 const mod=map(ports,()=>harmonic(rand,o.modulation*1e-15))
 const sb=map(ports,()=>map(['up','down','refUp','refDown'],()=>harmonic(rand,o.sideRead*1e-6)))
 let derived
 const clockAt=(i,t,d,physical)=>{
  const q=Q[i](t,d)
  return -K*(physical?q:o.calibrate==='sideband'?q-sampleClock(derived.q[i],t-d):q*(1-o.correction/100))
 }
 function bench(id,t,d,physical){
  const {i,ik,local}=coeff[id]
  const lp=evalPort(id,t,d),bp=B[id](t,d),q=clockAt(i,t,d,physical)
  const laser=plus(evalPort(ik,t,d),lp,-1),clock=q*local
  const rfi=plus(laser,[0,0,clock,0,R[id].rfi(t,d),0])
  const tmi=plus(laser,[0,2*bp,clock,2*M[id](t,d),R[id].tmi(t,d),0])
  const back=plus([0,0,q*coeff[ik].local,0,R[ik].rfi(t,d),0],laser,-1)
  return {lp,bp,q,rfi,tmi,delta:plus(tmi,rfi,-1),ref:plus(rfi,back,-1)}
 }
 function difference(id,t,x,y){
  if(x===y)return 0
  if(!pll.closed||id==='12')return P[id](t,x,y)
  // For sub-picosecond path mismatches differentiate the smooth
  // locked trajectory locally to avoid subtracting nearly equal doubles.
  if(Math.abs(x-y)<1e-6){
   const m=(x+y)/2,h=.0005
   return (evalPort(id,t,m-h)[0]-evalPort(id,t,m+h)[0])*(y-x)/(2*h)
  }
  return evalPort(id,t,x)[0]-evalPort(id,t,y)[0]
 }
 function read(id,t,d=0,physical=false){
  const {i,j,ji,isi:beat}=coeff[id]
  const {tau,gw}=leg(j,i,t-d),e=d+tau,use=e+(id===bias?o.bias/C:0)
  const here=bench(id,t,d,physical),there=bench(ji,t,use,physical)
  const laser=plus(evalPort(ji,t,e),here.lp,-1)
  const isi=plus(laser,[0,here.bp+B[ji](t,e),here.q*beat,0,R[id].isi(t,d),gw])
  if(physical)return {isi,rfi:here.rfi,e,use,qRemote:Q[j](t,e),qLocal:Q[i](t,d)}
  const xi=plus(isi,plus(here.delta,there.delta),-.5)
  const eta=j===next(i)?plus(xi,there.ref,.5):plus(xi,here.ref,-.5)
  // Restore the uncalibrated contribution only for a comparison graph.
  const localChange=-K*Q[i](t,d)-here.q
  const deltaISI=localChange*beat
  const deltaEta=deltaISI+(j===next(i)?(-K*Q[j](t,use)-there.q)*coeff[ji].local:-localChange*coeff[id].local)
  return {before:{isi:isi[2]+deltaISI,xi:xi[2]+deltaISI,eta:eta[2]+deltaEta},isi,tmi:here.tmi,rfi:here.rfi,xi,eta,tau,e,use,mis:difference(ji,t,e,use)}
 }
 const side=sideObservations({ports,coeff,read,mod,sb})
 derived=estimateClocks(side)
 const clocks=map([1,2,3],i=>{
  const injection=Float64Array.from({length:N},(_,j)=>Q[i](lagOf(j),0))
  const estimate=derived.q[i]
  return {injection,estimate,error:injection.map((v,n)=>v-estimate[n])}
 })
 for(const id of ports)side[id].corrected=derived.raw[id]
 function mic(t,n,details=false){
  const results=map(stages,zero),legs=[],before=map(stages,()=>0)
  const ends=[]
  let residual=0
  for(const [path,sign] of [[pathSets[n][0],1],[pathSets[n][1],-1]]){
   let d=0
   for(const [j,i] of path){
    const id=''+i+j,v=read(id,t,d)
    if(details)legs.push({id,sign,delay:d,...v})
    for(const s of stages)for(let a=0;a<6;a++)results[s][a]+=sign*v[s][a]
    for(const s of stages)before[s]+=sign*v.before[s]
    residual+=sign*v.mis
    d=v.use
   }
   ends.push(d)
  }
  // η laser terms telescope on each synthetic path, except for mismatch
  // p_ji(t-Dtrue)-p_ji(t-Dused). Keep the naive sum for numerical audits.
  const naive=results.eta[0],primary=''+(n+1)+next(n+1)
  results.eta[0]=residual+(o.geometry==='orbit'||o.bias?difference(primary,t,...ends):0)
  return {results,naive,ends,legs,before}
 }
 function compute(){
  const store=()=>new Float64Array(N)
  const raw=map(ports,()=>map(['isi','tmi','rfi','xi','eta','tau'],store))
  const data=map(stages,()=>map(channels,()=>map(types,store)))
  const uncorrected=map(stages,()=>map(channels,store))
  let difference=0
  for(let k=0;k<N;k++){
   const t=lagOf(k)
   for(const id of ports){
    const v=read(id,t)
    for(const s of ['isi','rfi','tmi','xi','eta'])raw[id][s][k]=total(v[s])
    raw[id].tau[k]=v.tau
   }
   const m=[0,1,2].map(n=>mic(t,n))
   for(const x of m)difference=Math.max(difference,Math.abs(x.naive-x.results.eta[0]))
   for(const s of stages){
    const initial=m.map(x=>x.before[s])
    ;[...initial,...transform(...initial)].forEach((v,j)=>uncorrected[s][channels[j]][k]=v)
    const arr=m.map(x=>x.results[s])
    for(let a=0;a<6;a++){
     const xyz=arr.map(x=>x[a]),aet=transform(...xyz)
     for(let i=0;i<6;i++){
      const row=data[s][channels[i]],v=i<3?xyz[i]:aet[i-3]
      row[types[a]][k]=v;row.total[k]+=v
     }
    }
   }
  }
  return {data,raw,coeff,bias,difference,pll,side,clocks,closure:derived.closure,uncorrected}
 }
 return {compute,read,mic,coeff,bias,P,B,M,Q,R,evalPort,side,clocks,pll}
}
