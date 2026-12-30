// Down-converted phase model. Carrier and sideband beats are sampled in
// radians, clocks in seconds. Clock inversion takes measurements only.
import {N,dt,rms} from './model.mjs'
const K=2*Math.PI,ids=[1,2,3],sample=j=>512+dt*j
const obj=(keys,f)=>Object.fromEntries(keys.map((k,j)=>[k,f(k,j)]))
const vec=()=>new Float64Array(N)
const fftMax=97
const width=16
function weights(x,n){
 const w=new Float64Array(n)
 w[0]=1
 for(let i=1;i<n;i++){
  const prev=w[i-1]
  w[i]=prev*(x-i+1)/i
  for(let j=0;j<i;j++)w[j]*=(x-i)/(j-i)
 }
 return w
}
function periodic(a,j,w){
 let s=0
 for(let n=0;n<w.length;n++)s+=a[(j+n+N)%N]*w[n]
 return s
}
function retimer(lags){
 const ix=new Int32Array(N),wt=new Float64Array(width*N)
 for(let j=0;j<N;j++){
  const x=j-lags[j]/dt
  ix[j]=Math.floor(x)-7
  wt.set(weights(x-ix[j],width),width*j)
 }
 return (a,j)=>periodic(a,ix[j],wt.subarray(j*width,j*width+width))
}
// Invert a 6-real-variable per-frequency normal matrix by pivoted elimination.
// The common DC mode is unobservable. It is excluded before the solve.
function leftInverse(A){
 const m=A.length,n=A[0].length
 const rows=Array.from({length:n},(_,i)=>{
  const row=new Float64Array(n+m)
  for(let j=0;j<m;j++){
   row[n+j]=A[j][i]
   for(let k=0;k<n;k++)row[k]+=A[j][i]*A[j][k]
  }
  return row
 })
 for(let i=0;i<n;i++){
  let p=i
  for(let j=i+1;j<n;j++)if(Math.abs(rows[j][i])>Math.abs(rows[p][i]))p=j
  ;[rows[p],rows[i]]=[rows[i],rows[p]]
  const d=rows[i][i]
  if(Math.abs(d)<1e-12)throw Error('Clock inverse lost rank')
  for(let k=i;k<n+m;k++)rows[i][k]/=d
  for(let j=0;j<n;j++)if(j!==i){
   const a=rows[j][i]
   for(let k=i;k<n+m;k++)rows[j][k]-=a*rows[i][k]
  }
 }
 return rows.map(r=>r.slice(n))
}
const pair=id=>id.split('').map(Number)
export function estimateClocks(rows,useReference=true){
 const ports=Object.keys(rows)
 const shift=obj(ports,id=>retimer(rows[id].tau))
 const correction=obj(ports,id=>{
  const [i,j]=pair(id),ik=''+i+(6-i-j)
  // RFI sideband minus carrier gives the local modulation difference.
  const d=vec()
  if(useReference)for(let n=0;n<N;n++)
   d[n]=(rows[ik].refDelta[n]-rows[id].refDelta[n])/(4*K)
  return d
 })
 const raw=obj(ports,id=>{
  const [i,j]=pair(id),ji=''+j+i
  const r=rows[id],a=vec()
  for(let n=0;n<N;n++)a[n]=(r.delta[n]/K-shift[id](correction[ji],n)+correction[id][n])/r.remoteHz
  return a
 })
 const q=obj(ids,vec)
 const residual=()=>obj(ports,id=>{
  const [i,j]=pair(id)
  return raw[id].map((v,n)=>v-(shift[id](q[j],n)-q[i][n]))
 })
 const basis=[]
 for(let f=1;f<=fftMax;f++){
  const omega=K*f/(N*dt)
  const re=vec(),im=vec(),A=[]
  for(let n=0;n<N;n++){re[n]=Math.cos(omega*dt*n);im[n]=Math.sin(omega*dt*n)}
  for(const id of ports){
   const [i,j]=pair(id),x=omega*rows[id].tau[N/2]
   const a=new Float64Array(6),b=new Float64Array(6)
   a[2*i-2]=b[2*i-1]=-1;a[2*j-2]=b[2*j-1]=Math.cos(x)
   a[2*j-1]=Math.sin(x);b[2*j-2]=-Math.sin(x)
   A.push(a,b)
  }
  basis.push({re,im,pinv:leftInverse(A)})
 }
 let r=raw
 const closure=[]
 for(let pass=0;pass<3;pass++){
  const y=new Float64Array(12)
  for(const {re,im,pinv} of basis){
   let p=0
   for(const id of ports){
    const d=r[id]
    let u=0,v=0
    for(let n=0;n<N;n++){u+=re[n]*d[n];v-=im[n]*d[n]}
    y[p++]=2*u/N;y[p++]=2*v/N
   }
   const z=pinv.map(row=>row.reduce((s,v,i)=>s+v*y[i],0))
   for(let i=1;i<=3;i++){
    const a=q[i],c=z[2*i-2],d=z[2*i-1]
    for(let n=0;n<N;n++)a[n]+=c*re[n]-d*im[n]
   }
  }
  r=residual()
  closure.push(Math.sqrt(ports.reduce((sum,id)=>sum+rms(r[id])**2,0)/ports.length))
 }
 return {q,raw,closure}
}
export function sampleClock(x,t){
 const p=(t-512)/dt,j=Math.floor(p)-7
 return periodic(x,j,weights(p-j,width))
}
// Unit-delay phase accumulator and PI loop. x[n+1]=x[n]+u[n]+kp*e[n]
// u[n+1]=u[n]+ki*e[n]. The poles refer to the homogeneous phase errors.
export const rate=32
export function poles(f,zeta){
 const w=K*f/rate,kp=2*zeta*w,ki=w*w
 const d=kp*kp-4*ki,mid=1-kp/2
 const radius=d<0?Math.sqrt(1-kp+ki):Math.abs(mid)+Math.sqrt(d)/2
 return {kp,ki,radius,stable:radius<1}
}
export function stepResponse(f,zeta,n=320){
 const {kp,ki}=poles(f,zeta),y=new Float64Array(n)
 let x=0,u=0
 for(let i=0;i<n;i++){
  y[i]=x
  const e=1-x
  x+=u+kp*e;u+=ki*e
  if(!Number.isFinite(x)||Math.abs(x)>8){y.fill(NaN,i+1);break}
 }
 return y
}
const start=40,end=4606,gridHz=2,steps=rate/gridHz,length=(end-start)*gridHz+1
const fine=Array.from({length:steps},(_,j)=>weights(4+j/steps,10))
function lookup(arr,t){
 const r=(t-start)*gridHz
 const j=Math.max(0,Math.min(length-12,Math.floor(r)-5))
 if(r<0||r>length-1)return 0 // Warm-up only. All retained timestamps are in range.
 if(Number.isInteger(r))return arr[r]
 const w=weights(r-j,12)
 let v=0
 for(let k=0;k<w.length;k++)v+=arr[j+k]*w[k]
 return v
}
function drive(a,gain){
 const result=new Float64Array(length)
 let x=0,u=0,valid=0
 for(let m=0;m<length;m++){
  // End stencils are one-sided. Waveform gaps never count as measurements.
  if(!Number.isFinite(a[m])){valid=0;result[m]=NaN;continue}
  if(!valid){x=a[m];u=0}
  result[m]=valid++>=40?x:NaN
  const left=Math.max(0,Math.min(length-10,m-4))
  for(let j=0;j<steps;j++){
   const w=left===m-4?fine[j]:weights(m-left+j/steps,10)
   let reference=0
   for(let k=0;k<w.length;k++)reference+=w[k]*a[left+k]
   if(!Number.isFinite(reference))reference=a[m]
   const e=reference-x
   x+=u+gain.kp*e;u+=gain.ki*e
  }
 }
 return result
}
// Receiver-first index. The tree has one master and five independent servos.
// The physical detector error, including the ISI or RFI readout, drives the
// actuator. Offline clock correction never feeds back to an on-board servo.
export const tree={'12':null,'13':'12','21':'12','23':'21','31':'13','32':'31'}
export function lockNetwork(o,{P,B,Q,R,coeff,leg}){
 const gain=poles(o.natural,o.damping)
 const closed=o.locking==='tree'&&gain.stable
 const report={...gain,closed,step:stepResponse(o.natural,o.damping),loops:{}}
 const traces={}
 const free=(id,t,d)=>[P[id](t,d),0,0,0,0,0]
 const evalPort=(id,t,d=0)=>{
  const v=free(id,t,d)
  if(!closed||!tree[id])return v
  const a=traces[id]
  for(let j=0;j<6;j++)if(a[j])v[j]+=lookup(a[j],t-d)
  return v
 }
 if(closed)for(const id of ['13','21','23','31','32']){
  const parent=tree[id],{i,j,isi,local}=coeff[id],remote=+parent[0]!==i
  const signal=Array.from({length:6},()=>new Float64Array(length))
  for(let m=0;m<length;m++){
   const t=start+m/gridHz,{tau,gw}=remote?leg(j,i,t):{tau:0,gw:0}
   const v=evalPort(parent,t,tau)
   signal[0][m]=v[0]-P[id](t,0)
   signal[1][m]=v[1]+(remote?B[id](t,0)+B[parent](t,tau):0)
   signal[2][m]=v[2]-K*(remote?isi:local)*Q[i](t,0)
   signal[4][m]=v[4]+R[id][remote?'isi':'rfi'](t,0)
   signal[5][m]=v[5]+gw
  }
  const command=signal.map((s,j)=>j===3?null:drive(s,gain))
  traces[id]=command
  const incident=vec(),error=vec(),control=vec()
  let peak=0
  for(let n=0;n<N;n++){
   const m=(sample(n)-start)*gridHz
   for(let j=0;j<6;j++)if(command[j]){
    incident[n]+=signal[j][m];control[n]+=command[j][m]
   }
   error[n]=incident[n]-control[n]
   if(isFinite(error[n]))peak=Math.max(peak,Math.abs(error[n]))
  }
  report.loops[id]={incident,control,error,parent,remote,peak,errRms:rms(error)}
 }
 return {report,evalPort}
}
export function sideObservations({ports,coeff,read,mod,sb}){
 const frequency=id=>+id[1]===+id[0]%3+1?2.4e9:2.401e9
 const obs=obj(ports,id=>{
  const {i,ji,ik}=coeff[id],local=frequency(id),remote=frequency(ji)
  const row={delta:vec(),refDelta:vec(),tau:vec(),upper:vec(),lower:vec(),refUpper:vec(),refLower:vec(),remoteHz:remote,localHz:local}
  for(let n=0;n<N;n++){
   const t=sample(n),m=read(id,t,0,true),e=m.e
   const optical=m.isi.reduce((a,b)=>a+b,0)
   const ref=m.rfi.reduce((a,b)=>a+b,0)
   const localMod=local*mod[id](t,0)
   // Symmetric plus and minus sideband pairs share the carrier. The mean
   // optical beat cancels in their half difference. Equal optical gains.
   const delta=K*(remote*(m.qRemote-m.qLocal+mod[ji](t,e))-localMod)
   const dr=K*(frequency(ik)*mod[ik](t,0)-localMod)
   row.upper[n]=optical+delta+sb[id].up(t,0)
   row.lower[n]=optical-delta+sb[id].down(t,0)
   // When a finite GW window is absent the differential clock beat is
   // still defined. Evaluate that common-carrier-free signal directly.
   row.delta[n]=Number.isFinite(optical)?(row.upper[n]-row.lower[n])/2:delta+(sb[id].up(t,0)-sb[id].down(t,0))/2
   row.refUpper[n]=ref+dr+sb[id].refUp(t,0)
   row.refLower[n]=ref-dr+sb[id].refDown(t,0)
   row.refDelta[n]=Number.isFinite(ref)?(row.refUpper[n]-row.refLower[n])/2:dr+(sb[id].refUp(t,0)-sb[id].refDown(t,0))/2
   row.tau[n]=m.use
  }
  return row
 })
 return obs
}
