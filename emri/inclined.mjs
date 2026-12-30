// Coordinate time in seconds, angles in radians. The retarded grid is
// anchored to the same epoch for all windows, including both guards.
import {mpc,light,tSun} from './model.mjs'
import {D} from '../tdi/model.mjs'
import {response} from './response.mjs'
export const span=14400, step=4
export const presets={pro:'e129c7a4b3e7668c701a0e230d84dfc0c8db77b2bb886ca192db7812773dccf6',retro:'d8ef76689c678c1eec7b5835a2a3ffb35b42bbd545ceda47d7d9caea05c8cef4'}
export const defaults={day:90,channel:'12',lon:75,lat:25,psi:20,distance:1000}
function value(a,u){
 let p=0,q=0
 for(let j=a.length-1;j>0;j--){const t=2*u*p-q+a[j];q=p;p=t}
 return u*p-q+a[0]
}
function primitive(c,u0){
 const a=new Float64Array(c.length+1)
 a[1]=c[0]
 a[2]=c[1]/4
 for(let i=2;i<c.length;i++){
  a[i+1]+=c[i]/(2*i+2)
  a[i-1]-=c[i]/(2*i-2)
 }
 a[0]=-value(a,u0)
 return a
}
export function prepare(src){
 const {a,p,e,x,view,mass,mu,days,pad,nodes,omega,cut,modes,elements,orbit}=src
 const range=(v,l,h)=>Number.isFinite(v)&&v>=l&&v<=h
 const vec=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(v=>range(v,-max,max))
 const mat=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(b=>vec(b,nodes,max))
 if(src.schema!=='gwlab-kerr-inclined/1'||src.code!=='pybhpt 1.1.1'||
   !range(a,.03,.95)||!range(p,5,22)||!range(e,.025,.5)||!range(Math.abs(x),.15,.99)||!range(view,2,178)||
   !range(mass,2e5,5e6)||!range(mu,1,30)||!range(days,1,180)||pad!==2048||![256,512,1024].includes(src.N)||
   !Number.isInteger(nodes)||!range(nodes,5,21)||!mat(omega,3,.5)||!mat(elements,3,30)||
   !range(src.residual,0,5e-10)||!vec(cut,3,40)||!cut.every(Number.isInteger)||cut[0]>10||cut[1]>20||
   !Array.isArray(orbit)||orbit.length!==6||!orbit.every(a=>a.length<=64&&mat(a,a.length,300))||
   !Array.isArray(modes)||!range(modes.length,3,16000))throw Error('Invalid Kerr table')
 const duration=days*D, interval=duration+2*pad, u=t=>2*(t+pad)/interval-1
 const integrals=omega.map(c=>primitive(c,u(0)))
 const scale=interval/(2*mass*tSun)
 const phases=t=>integrals.map(a=>value(a,u(t))*scale)
 const params=t=>elements.map(a=>value(a,u(t)))
 const frequencies=t=>omega.map(a=>value(a,u(t)))
 if(params(0).some((v,k)=>Math.abs(v-[p,e,x][k])>1e-6))throw Error('Mismatched orbit')
 for(let j=0;j<=32;j++){
  const t=j*duration/32,[r,z,f]=frequencies(t),[p0,e0,x0]=params(t)
  if(r<=0||z<=0||f*x<=0||!range(p0,5,22)||!range(e0,.024,.501)||!range(x0/x,.7,1.3))throw Error('Invalid orbit')
 }
 const seen=new Set()
 for(const [m,k,n,...weights] of modes){
  const key=[m,k,n].join()
  if(!Number.isInteger(m)||!Number.isInteger(k)||!Number.isInteger(n)||m<0||m>cut[0]||Math.abs(k)>cut[1]||Math.abs(n)>cut[2]||
     (!m&&(k<0||(!k&&n<=0)))||seen.has(key)||!mat(weights,4,50))throw Error('Invalid triple')
  seen.add(key)
 }
 return {...src,phases,params,frequencies,duration,u}
}
export function position(s,t,phase=s.phases(t)){
 const [p,e,x]=s.params(t),[wr,wz,wf]=s.frequencies(t),[r,z,f]=phase
 const [tr,tz,rr,zz,fr,fz]=s.orbit.map(a=>a.map(c=>value(c,s.u(t))))
 function sin(a,angle){
  let v=0
  for(let i=0;i<a.length;i++)v+=a[i]*Math.sin((i+1)*angle)
  return v
 }
 function der(a,angle){
  let v=0
  for(let i=0;i<a.length;i++)v+=a[i]*(i+1)*Math.cos((i+1)*angle)
  return v
 }
 let dt=0
 for(let i=0;i<12;i++){
  const R=r-wr*dt,Z=z-wz*dt,d=(dt-sin(tr,R)-sin(tz,Z))/(1+wr*der(tr,R)+wz*der(tz,Z))
  dt-=d
  if(Math.abs(d)<1e-11)break
 }
 const R=r-wr*dt,Z=z-wz*dt
 return [p/(1+e*Math.cos(R+sin(rr,R))),Math.acos(Math.sqrt(1-x*x)*Math.cos(Z+sin(zz,Z))),f-wf*dt+sin(fr,R)+sin(fz,Z)]
}
function powers(angle,n,cs,sn){
 const c=Math.cos(angle),s=Math.sin(angle)
 let a=1,b=0
 for(let j=0;j<=n;j++){
  cs[n+j]=cs[n-j]=a;sn[n+j]=b;sn[n-j]=-b
  const t=a*c-b*s;b=b*c+a*s;a=t
 }
}
// Sample secular mode coefficients at absolute half-hour boundaries and
// midpoints. Quadratic interpolation only applies to slow amplitudes.
export function strain(s,from,count,dt,distance){
 if(!(distance>0&&from>=-s.pad&&from+dt*(count-1)<=s.duration+s.pad+1e-6))throw RangeError('Outside data')
 const scale=s.mu*tSun*light/(distance*mpc),plus=new Float64Array(count),cross=plus.slice()
 const [L,K,N]=s.cut,cm=new Float64Array(2*L+1),ck=new Float64Array(2*K+1),cn=new Float64Array(2*N+1)
 const sm=cm.slice(),sk=ck.slice(),sn=cn.slice(),n=s.modes.length
 const mi=new Int16Array(n),ki=mi.slice(),ni=mi.slice()
 for(let i=0;i<n;i++){mi[i]=s.modes[i][0]+L;ki[i]=s.modes[i][1]+K;ni[i]=s.modes[i][2]+N}
 let start=NaN
 const a=new Float64Array(4*n),b=a.slice(),c=a.slice()
 for(let j=0;j<count;j++){
  const t=from+j*dt,left=Math.floor(t/1800)*1800,q=(t-left)/900
  if(left!==start){
   start=left
   const u=s.u(left),v=s.u(left+900),w=s.u(left+1800)
   for(let i=0;i<n;i++)for(let z=0;z<4;z++){
    const r=i*4+z,arr=s.modes[i][3+z],mid=value(arr,v)
    a[r]=value(arr,u);c[r]=(value(arr,w)+a[r])/2-mid;b[r]=mid-a[r]-c[r]
   }
  }
  const [r,z,f]=s.phases(t)
  powers(r,N,cn,sn);powers(z,K,ck,sk);powers(f,L,cm,sm)
  let p=0,h=0
  for(let i=0;i<n;i++){
   const M=mi[i],H=ki[i],J=ni[i],l=i*4
   const ca=cm[M]*ck[H]-sm[M]*sk[H],sa=sm[M]*ck[H]+cm[M]*sk[H]
   const co=ca*cn[J]-sa*sn[J],si=sa*cn[J]+ca*sn[J]
   p+=(a[l]+q*(b[l]+q*c[l]))*co+(a[l+1]+q*(b[l+1]+q*c[l+1]))*si
   h+=(a[l+2]+q*(b[l+2]+q*c[l+2]))*co+(a[l+3]+q*(b[l+3]+q*c[l+3]))*si
  }
  plus[j]=p*scale;cross[j]=h*scale
 }
 return {plus,cross,scale}
}
export function measure(s,ephem,p,t0,duration=span,spacing=step,bank){
 if(t0<0||t0+duration>s.duration+1e-6||t0%spacing!==0||duration%spacing!==0)throw RangeError('Window alignment')
 // Coarse display cadence is separate from the interpolation grid.
 const div=Math.max(1,Math.ceil(1.e6/s.mass)),dt=spacing/div
 const guard=Math.ceil(840/dt)+8, len=duration/spacing+1
 const {plus,cross}=strain(s,t0-guard*dt,(len-1)*div+1+2*guard,dt,p.distance)
 const weights=[-1,11,-55,165,-330,462,-462,330,-165,55,-11,1]
 function project(t,A,B){
  const u=(t-t0)/dt,i=Math.floor(u),z=u-i,base=i+guard-5
  if(base<0||base+11>=plus.length)throw RangeError('Retarded time guard')
  if(z===0)return A*plus[base+5]+B*cross[base+5]
  let r=0,w=0
  for(let j=0;j<12;j++){
   const coeff=weights[j]/(z+5-j)
   r+=coeff*(A*plus[base+j]+B*cross[base+j]);w+=coeff
  }
  return r/w
 }
 const data=Array.from({length:len},(_,j)=>({t:t0+j*spacing}))
 const out=response({seconds:s.duration,project,data},ephem,p,bank)
 const pair=arr=>Float64Array.from(data,(_,i)=>arr[guard+i*div])
 return {t0,spacing,plus:pair(plus),cross:pair(cross),phase:Float64Array.from(out,v=>v.phase)}
}
