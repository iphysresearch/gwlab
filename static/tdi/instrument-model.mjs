// All variables are optical phase fluctuations in radians. ij indexes the
// RECEIVER bench on spacecraft i facing j. Geometry and paths() use j -> i.
// Signs below correspond to unit signs and equal wavelengths in Nam et al.
// arXiv:2211.02539, Sec. II G, Eqs. (8)–(12). Coherent sums retain each
// disturbance separately, including shared clocks and shared local lasers.
import {defaults,dt,N,C,lambda,ephemeris,geometry,paths} from './model.mjs'
export const ports=['12','13','23','21','31','32']
export const stages=['isi','xi','eta']
export const channels=['X','Y','Z','A','E','T']
export const types=['laser','bench','clock','tm','read','gw','total']
export const meters=['isi','rfi','tmi']
export const settings={bench:5,clock:1,tm:2,correction:0,stage:'eta',channel:'A',view:'time',port:'12'}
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
 function bench(id,t,d){
  const {i,ik,local}=coeff[id]
  const lp=P[id](t,d),bp=B[id](t,d),q=-K*Q[i](t,d)*(1-o.correction/100)
  const laser=P[ik](t,d)-lp,clock=q*local
  const rfi=[laser,0,clock,0,R[id].rfi(t,d),0]
  const tmi=[laser,2*bp,clock,2*M[id](t,d),R[id].tmi(t,d),0]
  const back=[-laser,0,q*coeff[ik].local,0,R[ik].rfi(t,d),0]
  return {lp,bp,q,rfi,tmi,delta:plus(tmi,rfi,-1),ref:plus(rfi,back,-1)}
 }
 function read(id,t,d=0){
  const {i,j,ji,isi:beat}=coeff[id]
  const {tau,gw}=leg(j,i,t-d),e=d+tau,use=e+(id===bias?o.bias/C:0)
  const here=bench(id,t,d),there=bench(ji,t,use)
  const laser=P[ji](t,e)-here.lp
  const isi=[laser,here.bp+B[ji](t,e),here.q*beat,0,R[id].isi(t,d),gw]
  const xi=plus(isi,plus(here.delta,there.delta),-.5)
  const eta=j===next(i)?plus(xi,there.ref,.5):plus(xi,here.ref,-.5)
  return {isi,tmi:here.tmi,rfi:here.rfi,xi,eta,tau,e,use,mis:P[ji](t,e,use)}
 }
 function mic(t,n,details=false){
  const results=map(stages,zero),legs=[]
  const ends=[]
  let residual=0
  for(const [path,sign] of [[pathSets[n][0],1],[pathSets[n][1],-1]]){
   let d=0
   for(const [j,i] of path){
    const id=''+i+j,v=read(id,t,d)
    if(details)legs.push({id,sign,delay:d,...v})
    for(const s of stages)for(let a=0;a<6;a++)results[s][a]+=sign*v[s][a]
    residual+=sign*v.mis
    d=v.use
   }
   ends.push(d)
  }
  // η laser terms telescope on each synthetic path, except for mismatch
  // p_ji(t-Dtrue)-p_ji(t-Dused). Keep the naive sum for numerical audits.
  const naive=results.eta[0],primary=''+(n+1)+next(n+1)
  results.eta[0]=residual+(o.geometry==='orbit'||o.bias?P[primary](t,...ends):0)
  return {results,naive,ends,legs}
 }
 function compute(){
  const store=()=>new Float64Array(N)
  const raw=map(ports,()=>map(['isi','tmi','rfi','xi','eta','tau'],store))
  const data=map(stages,()=>map(channels,()=>map(types,store)))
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
  return {data,raw,coeff,bias,difference}
 }
 return {compute,read,mic,coeff,bias,P,B,M,Q,R}
}
