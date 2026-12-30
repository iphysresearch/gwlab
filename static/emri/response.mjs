// Plane-wave integral on moving one-way links. Incident direction points
// *towards* the detector. Reference wavefront at the heliocentric origin.
import {C,D,lambda,paths,links} from '../tdi/model.mjs'
import {tSun,mpc,samples,polarizations,windowed} from './model.mjs'
import {teukModes,teukSeries} from './kerr.mjs'
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const rad=Math.PI/180
export function sky({lon,lat,psi}){
 const a=lon*rad,b=lat*rad,u=psi*rad,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
 const k=[-cb*ca,-cb*sa,-sb],theta=[-sb*ca,-sb*sa,cb],east=[-sa,ca,0]
 const p=theta.map((r,i)=>Math.cos(u)*r+Math.sin(u)*east[i])
 const q=theta.map((r,i)=>-Math.sin(u)*r+Math.cos(u)*east[i])
 return {k,p,q}
}
// Guard samples extend the same frozen geodesic on both sides, even for
// negative retarded times. No wrapping of the non-periodic azimuth.
export function incident(o,params,source){
 const wave=windowed(o,params)
 const dt=wave.seconds/samples,guard=Math.ceil(800/dt)+4,count=samples+1+2*guard
 const step=dt/(params.mass*tSun)
 let plus,cross
 if(source){
  if(Math.abs(o.p-source.p)>1e-10||Math.abs(o.e-source.e)>1e-10||Math.abs((o.a??0)-source.a)>1e-10)throw Error('Teukolsky reference mismatch')
  const modes=teukModes(source,params.inclination)
  const k=params.mu*tSun*C/(params.distance*mpc)
  ;({plus,cross}=teukSeries(modes,-guard*step,step,count,k))
  for(let j=0;j<=samples;j++){
   wave.data[j].plus=plus[guard+j];wave.data[j].cross=cross[guard+j]
  }
 }else{
  plus=new Float64Array(count);cross=plus.slice()
  for(let i=0;i<count;i++){
   const j=i-guard
   const v=wave.data[j]??polarizations(o,o.at(j*step),params.inclination*rad,params.mu,params.distance)
   plus[i]=v.plus;cross[i]=v.cross
  }
 }
 // Sixth-order (six-tap) interpolation at fractional retarded times.
 function project(t,A,B){
  const s=t/dt,l=Math.floor(s),v=s-l,i=l+guard
  if(i<2||i+3>=count)throw RangeError('Retarded time outside interpolation grid')
  const m=v-1,n=v-2,h=v-3,x=v+1,y=v+2
  const u=m*n*h/120,w=v*x*y/120
  const c0=-u*x*v,c1=5*u*y*v,c2=-10*u*x*y,c3=10*w*n*h,c4=-5*w*m*h,c5=w*m*n
  return A*(c0*plus[i-2]+c1*plus[i-1]+c2*plus[i]+c3*plus[i+1]+c4*plus[i+2]+c5*plus[i+3])+
   B*(c0*cross[i-2]+c1*cross[i-1]+c2*cross[i]+c3*cross[i+1]+c4*cross[i+2]+c5*cross[i+3])
 }
 return {...wave,project}
}
// Piecewise cubic ephemeris. Use an exact change of polynomial basis in
// each one-day interval of the public Triangle B-spline.
export function positionAt(position,day,span){
 if(day<1||day+span/D>364)throw RangeError('Epoch outside ephemeris')
 const cache=new Map()
 return (t,i)=>{
  const j=Math.floor(t/D),key=j*4+i
  let coeff=cache.get(key)
  if(!coeff){
   const [a,b,c,d]=[0,1,2,3].map(k=>position((day+j+k/3)*D,i))
   coeff=a.map((v,k)=>{
    const p=b[k]-v,q=c[k]-2*b[k]+v,r=d[k]-3*c[k]+3*b[k]-v
    return [v,p-q/2+r/3,(q-r)/2,r/6]
   })
   cache.set(key,coeff)
  }
  const x=(t/D-j)*3
  return coeff.map(r=>r[0]+x*(r[1]+x*(r[2]+x*r[3])))
 }
}
// Phase convention of the TDI experiment. Four-point Gauss-Legendre
// integration of n^a n^b h_ab along the unperturbed null chord.
export function link(at,{k,p,q},project,i,j,t){
 const b=at(t,j)
 let a,tau=10,dx,dy,dz
 for(let h=0;h<6;h++){
  a=at(t-tau,i);dx=b[0]-a[0];dy=b[1]-a[1];dz=b[2]-a[2]
  const r=Math.hypot(dx,dy,dz)/C
  if(Math.abs(tau-r)<1e-12){tau=r;break}
  tau=r
 }
 const fac=1/(tau*C)
 const x=(p[0]*dx+p[1]*dy+p[2]*dz)*fac,y=(q[0]*dx+q[1]*dy+q[2]*dz)*fac
 const A=x*x-y*y,B=2*x*y,left=t-tau-dot(k,a)/C,right=t-dot(k,b)/C
 const u=(left+right)*.5,r=(right-left)*.5,s=r*.3399810435848563,h=r*.8611363115940526
 const avg=.32607257743127305*(project(u-s,A,B)+project(u+s,A,B))+.17392742256872695*(project(u-h,A,B)+project(u+h,A,B))
 return {tau,phase:-Math.PI*C/lambda*tau*avg,arrival:right}
}
// Optional simultaneous readout at a common reception epoch. Keep the
// one-link propagation times separate from the delayed Michelson terms.
export const readouts=[...links,'X','Y','Z','A','E','T']
export function response(wave,position,settings,bank){
 const {day,channel}=settings,at=positionAt(position,day,wave.seconds),basis=sky(settings)
 const single=links.includes(channel)
 const pathsByVertex=[1,2,3].map(i=>paths(i,2))
 function michelson(vertex,t){
  let value=0,sign=1
  for(const chain of pathsByVertex[vertex]){
   let u=t
   for(const [i,j] of chain){
    const v=link(at,basis,wave.project,i,j,u)
    value+=sign*v.phase;u-=v.tau
   }
   sign=-1
  }
  return value
 }
 const idx='XYZ'.indexOf(channel)
 if(!single&&idx<0&&!['A','E','T'].includes(channel))throw Error('Unknown channel')
 if(bank)for(const name of readouts){
  bank[name]=new Float64Array(wave.data.length)
  if(links.includes(name))bank['tau'+name]=new Float64Array(wave.data.length)
 }
 return wave.data.map(({t},index)=>{
  if(bank){
   for(const name of links){
    const v=link(at,basis,wave.project,+name[0],+name[1],t)
    bank[name][index]=v.phase;bank['tau'+name][index]=v.tau
   }
   const x=bank.X[index]=michelson(0,t)
   const y=bank.Y[index]=michelson(1,t)
   const z=bank.Z[index]=michelson(2,t)
   bank.A[index]=(z-x)/Math.SQRT2
   bank.E[index]=(x-2*y+z)/Math.sqrt(6)
   bank.T[index]=(x+y+z)/Math.sqrt(3)
   return {phase:bank[channel][index]}
  }
  if(single)return link(at,basis,wave.project,+channel[0],+channel[1],t)
  if(idx>=0)return {phase:michelson(idx,t)}
  const x=michelson(0,t),y=michelson(1,t),z=michelson(2,t)
  return {phase:channel==='A'?(z-x)/Math.SQRT2:channel==='E'?(x-2*y+z)/Math.sqrt(6):(x+y+z)/Math.sqrt(3)}
 })
}
