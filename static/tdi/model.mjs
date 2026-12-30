// All phases in radians, lengths in metres. i -> j ALWAYS means transmitter i.
// Phase delay, not frequency delay. One effective laser per satellite.
export const C=299792458, lambda=1064e-9, D=86400, N=2048, dt=2
export const links=['12','21','23','32','31','13']
export const names=['直接差分','第一代 X','第二代 X₂']
export const words=[['A','B'],['AB','BA'],['ABBA','BAAB']]
export const orbitSHA='74e809b9aa93dce875d7ba244f0c90007bf5e42b5b2d4ce1aa4901b4aae2d3c6'
export const defaults={day:120,geometry:'orbit',vertex:1,h:10,f:8,laser:30,secondary:3,bias:0,seed:150914}
const TAU=2*Math.PI, sum=(a,b)=>a.map((v,i)=>v+b[i]),diff=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],norm=a=>mul(a,1/Math.hypot(...a))
// Same public Triangle snapshot as GWLab's space arm module. Decode only the
// position splines. Avoid intermixing the independent velocity/delay series.
export function ephemeris(bytes){
 const v=new DataView(bytes)
 if(bytes.byteLength!==8*(365+4+9*365+6*(365+6+365)))throw Error('轨道尺寸不符')
 const read=i=>v.getFloat64(8*i,true)
 return function position(t,index){
  if(!(t>=0&&t<=364*D&&index>=1&&index<=3))throw RangeError('轨道样条支持区外')
  let a=3,b=365
  while(a+1<b){const m=(a+b)>>1;if(read(m)<=t)a=m;else b=m}
  return [0,1,2].map(k=>{
   const tmp=[]
   for(let j=0;j<=3;j++)tmp[j]=read(369+9*(a-3+j)+3*(index-1)+k)
   for(let j=1;j<=3;j++)for(let r=3;r>=j;r--){
    const i=a-3+r,x=(t-read(i))/(read(i+4-j)-read(i))
    tmp[r]=tmp[r-1]+x*(tmp[r]-tmp[r-1])
   }
   return tmp[3]
  })
 }
}
// The 4096 s record plus all retarded times are inside this one cubic segment.
// Shift origin to the constellation centroid to reduce cancellation.
export function geometry(position,o){
 const t0=D*o.day,source=o.source,epoch=source?512+source.cursor0*dt:0
 const r=[1,2,3].map(i=>position(t0+epoch,i)),origin=mul(r.reduce(sum),1/3)
 const points=r.map(x=>diff(x,origin))
 if(o.geometry==='equal'){
  const e=norm(diff(r[1],r[0])),f=diff(r[2],r[0]),q=norm(diff(f,mul(e,dot(f,e))))
  const a=mul(e,3e9),b=mul(sum(e,mul(q,Math.sqrt(3))),1.5e9),c=mul(sum(a,b),-1/3)
  points.splice(0,3,c,sum(c,a),sum(c,b))
 }
 // Fractional journey epochs can straddle spline knots.
 const pol=Number.isInteger(o.day)?[1,2,3].map(i=>{
  const [a,b,c,d]=[0,1,2,3].map(k=>diff(position(t0+k*D/3,i),origin))
  return a.map((v,j)=>{
   const p=b[j]-v,q=c[j]-2*b[j]+v,r=d[j]-3*c[j]+3*b[j]-v
   return [v,p-q/2+r/3,(q-r)/2,r/6]
  })
 }):null
 function at(t,i){
  if(o.geometry!=='orbit')return points[i-1]
  if(!pol)return diff(position(t0+t,i),origin)
  const u=t*3/D
  return pol[i-1].map(([a,b,c,d])=>a+u*(b+u*(c+u*d)))
 }
 // Plane-wave convention h(t - k·x/c). (p,q,k) is right handed.
 const k=source?.k??norm([.44,-.63,.69]),p=source?.p??norm([-k[1],k[0],0]),q=source?.q??[-k[2]*p[1],k[2]*p[0],k[0]*p[1]-k[1]*p[0]]
 function leg(i,j,t){
  const b=at(t,j)
  let tau=10,a,d
  for(let n=0;n<7;n++){
   a=at(t-tau,i);d=diff(b,a)
   const next=Math.hypot(...d)/C
   if(Math.abs(next-tau)<1e-13){tau=next;break}
   tau=next
  }
  // Use the exact nominal light time in this synthetic equilateral case.
  if(o.geometry==='equal')tau=3e9/C
  const u=mul(d,1/(C*tau)),x=dot(p,u),y=dot(q,u),ci=source?Math.cos(source.inc*Math.PI/180):Math.SQRT1_2
  const w=TAU*o.f*.001, m=(source?.phase??0)+w*(t-epoch-tau/2-dot(k,sum(a,b))/(2*C)), z=w*tau*(1-dot(k,u))/2
  const sinc=Math.abs(z)<1e-6?1-z*z/6:Math.sin(z)/z
  // For a finite inspiral evaluate the GW along the photon path. Reject
  // unsupported samples at the endpoints before four-point Gauss quadrature.
  if(source?.kind==='mbhb'){
   const left=t-epoch-tau-dot(k,a)/C,right=t-epoch-dot(k,b)/C
   const rem=source.tc-source.sec
   if(!(rem>0&&left+source.sec>=0&&right+source.sec<=source.duration&&right<rem))return {tau,gw:NaN}
   const mid=(left+right)/2,half=(right-left)/2
   let v=0
   for(const sign of [-1,1])for(const [u,weight] of [[.3399810435848563,.6521451548625461],[.8611363115940526,.34785484513745385]]){
    const delta=mid+sign*u*half
    const l=Math.log1p(-delta/rem),phase=source.phase-w*rem*1.6*Math.expm1(.625*l)
    v+=weight*.5*Math.exp(-l*.25)*((x*x-y*y)*(1+ci*ci)/2*Math.cos(phase)+2*x*y*ci*Math.sin(phase))
   }
   return {tau,gw:-Math.PI*C/lambda*tau*o.h*1e-21*v}
  }
  // Negative phase relative to receiver minus extra light-travel time.
  const gw=-Math.PI*C/lambda*tau*sinc*o.h*1e-21*((x*x-y*y)*(1+ci*ci)/2*Math.cos(m)+2*x*y*ci*Math.sin(m))
  return {tau,gw}
 }
 return {leg,at}
}
export function paths(vertex,mode){
 const arm={A:vertex%3+1,B:(vertex+1)%3+1}
 return words[mode].map(w=>[...w].flatMap(a=>[[arm[a],vertex],[vertex,arm[a]]]))
}
function rng(seed){
 let n=seed>>>0
 return ()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296}
}
// Harmonics occupy distinct DFT bins. The derivative of p/2π has known
// RMS on the emitted time grid. This lets us query any fractional lag.
export function signals(o){
 const random=rng(o.seed),M=48
 function series(amp,integrate){
  const ws=[],ph=[],a=[]
  for(let j=1;j<=M;j++){
   const b=2*j+(random()>.5?1:0)
   ws.push(TAU*b/(N*dt));ph.push(TAU*random())
   a.push(amp*Math.sqrt(2/M)*(integrate?TAU/ws[j-1]:1))
  }
  return (t,earlier,later)=>{
   if(!amp||earlier===later)return 0
   let s=0
   if(later==null){
    for(let j=0;j<M;j++)s+=a[j]*Math.sin(ws[j]*(t-earlier)+ph[j])
   }else{
    const mean=t-(earlier+later)/2,half=(later-earlier)/2
    for(let j=0;j<M;j++)s+=2*a[j]*Math.sin(ws[j]*half)*Math.cos(ws[j]*mean+ph[j])
   }
   return s
  }
 }
 const P=[null,...[1,2,3].map(()=>series(o.laser,true))]
 const secondary=Object.fromEntries(links.map(id=>[id,series(o.secondary*1e-12*TAU/lambda,false)]))
 return {P,secondary}
}
export function experiment(bytes,params={}){
 const o={...defaults,...params}
 if(!Number.isFinite(o.day)||o.day<0||o.day>364-4606/D||![1,2,3].includes(o.vertex)||!['equal','frozen','orbit'].includes(o.geometry))throw RangeError('无效的星座设置')
 const {leg}=geometry(ephemeris(bytes),o),{P,secondary}=signals(o)
 const defs=paths(o.vertex,2),biasId=''+defs[0][0][0]+o.vertex
 const data=()=>({laser:new Float64Array(N),gw:new Float64Array(N),other:new Float64Array(N),total:new Float64Array(N)})
 const channels=words.map(()=>({...data(),lag:new Float64Array(N)}))
 const raw=Object.fromEntries(links.map(id=>[id,{...data(),tau:new Float64Array(N)}]))
 function measure(i,j,t,delay=0){
  const id=''+i+j,{tau,gw}=leg(i,j,t-delay),emit=delay+tau
  return {id,delay,emit,tau,gw,used:tau+(id===biasId?o.bias/C:0),other:secondary[id](t,delay)}
 }
 function path(seq,t,details=false){
  const checkpoints=[],steps=[]
  let delay=0,correction=0,gw=0,other=0,laser=0
  const legs=[]
  for(let k=0;k<8;k++){
   const [i,j]=seq[k],v=measure(i,j,t,delay)
   if(details){
    const p=P[i](t,v.emit)-P[j](t,v.delay)
    steps.push({...v,laser:p,total:p+v.gw+v.other})
   }
   gw+=v.gw;other+=v.other
   // All internal laser samples telescope except when the reconstruction
   // delay differs from the actual one. Record true emission at each prefix.
   if(k===1||k===3||k===7){
    // For fixed arms the two paths contain the same multiset of delays
    // after both arms are visited. Canonical ordering removes rounding noise
    // without equating any two lengths or ignoring a ranging bias.
    const end=o.geometry==='orbit'?v.emit:[...legs,v.tau].sort((a,b)=>a-b).reduce((a,b)=>a+b,0)
    checkpoints.push({gw,other,laser,end,applied:delay+v.used})
   }
   legs.push(v.used)
   const e=v.used-correction,y=delay+e
   correction=(y-delay)-e
   if(v.id===biasId&&o.bias!==0)laser+=P[i](t,v.emit,y)
   delay=y
  }
  return {checkpoints,steps}
 }
 function frame(t,details=false){
  // Improve conditioning by differencing endpoint phasors before summing.
  const [a,b]=defs.map(s=>path(s,t,details))
  const result=a.checkpoints.map((x,k)=>{
   const y=b.checkpoints[k],lag=x.end-y.end
   const end=lag===0?0:P[o.vertex](t,x.end,y.end)
   const laser=end+x.laser-y.laser,other=x.other-y.other,gw=x.gw-y.gw
   return {laser,other,gw,total:laser+other+gw,lag}
  })
  return {result,steps:[a.steps,b.steps]}
 }
 const write=(a,i,b)=>{for(const k in a)a[k][i]=b[k]}
 for(let k=0;k<N;k++){
  const t=512+k*dt
  const {result}=frame(t)
  result.forEach((v,z)=>write(channels[z],k,v))
  for(const id of links){
   const i=+id[0],j=+id[1],x=measure(i,j,t)
   const laser=P[i](t,x.emit)-P[j](t,0)
   write(raw[id],k,{laser,gw:x.gw,other:x.other,total:laser+x.gw+x.other,tau:x.tau})
  }
 }
 return {o,raw,channels,biasId,frame:k=>frame(512+k*dt,true)}
}
export function rms(a){
 let count=0,s=0
 for(const x of a)if(Number.isFinite(x)){count++;s+=x*x}
 return count?Math.sqrt(s/count):NaN
}
export function spectrum(a){
 if(!a.every(Number.isFinite))return new Float64Array(124).fill(NaN)
 // One-sided Hann amplitude spectrum (not ASD). The display ends at 30 mHz.
 const out=new Float64Array(124),weights=Array.from(a,(v,j)=>v*(1-Math.cos(TAU*j/N))/2)
 for(let k=1;k<out.length;k++){
  const w=TAU*k/N,co=Math.cos(w),si=Math.sin(w)
  let c=1,s=0,r=0,i=0
  for(const x of weights){r+=x*c;i+=x*s;const prev=c;c=c*co-s*si;s=s*co+prev*si}
  out[k]=4*Math.hypot(r,i)/N
 }
 return out
}
