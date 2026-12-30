// GWLab v3.0. SI and heliocentric ecliptic Cartesian coordinates. Day 0 has
// Earth on the +x axis. Angles in degrees. See METHODS.md for scope and refs.
import {paths,links} from '../tdi/model.mjs'
export const IDS=Object.freeze(['taiji','lisa','tianqin'])
export const AU=149597870700,c=299792458,DAY=86400,YEAR=365.25*DAY
export const defaults=Object.freeze({frequency:0.003,amplitude:1e-21,lon:120,lat:30,psi:20,inclination:45,phase:0})
export const readouts=Object.freeze([...links,'X','Y','Z','A','E','T'])
const turn=2*Math.PI,rad=Math.PI/180,root3=Math.sqrt(3),annual=turn/YEAR
const tqRadius=1e8,tqRate=Math.sqrt(3.986004418e14/tqRadius**3)
export const arms=Object.freeze({taiji:3e9,lisa:2.5e9,tianqin:root3*tqRadius})
export const tqPeriod=turn/tqRate
const {sin,cos,sqrt}=Math
const φ=120.5*rad,θ=-4.7*rad
const east=[-sin(φ),cos(φ),0],north=[-sin(θ)*cos(φ),-sin(θ)*sin(φ),cos(θ)]
// Unit vector FROM the origin TO the source. Wave propagation k = -direction.
export function direction({lon,lat}){
 const a=lon*rad,b=lat*rad
 return [cos(b)*cos(a),cos(b)*sin(a),sin(b)]
}
export function earth(t){
 return [AU*cos(t*annual),AU*sin(t*annual),0]
}
// Write position, coordinate velocity and acceleration into a reused buffer.
// i = 0..2 internally. Only the public channel labels use 1..3.
function longitude(id,t){
 return (t%YEAR)*annual+(id==='tianqin'?0:id==='taiji'?20:-20)*rad
}
// For light propagation, subtract the guiding centre at reception from
// every point on the path. The half-angle form avoids losing precision
// when differencing AU-scale coordinates across a short geocentric arm.
function state(id,i,t,v,lag=0,local=false){
 const tq=id==='tianqin',d=-lag*annual/2,a=longitude(id,t)+2*d
 const x=AU*cos(a),y=AU*sin(a),chord=2*AU*sin(d)
 const X=local?-chord*sin(a-d):x,Y=local?chord*cos(a-d):y
 if(tq){
   const b=(t*tqRate)%turn+i*turn/3-lag*tqRate,m=tqRadius*cos(b),n=tqRadius*sin(b)
   for(let j=0;j<3;j++){
     const z=m*east[j]+n*north[j]
     v[j]=(j===0?X:j===1?Y:0)+z
     v[j+3]=(j===0?-y:j===1?x:0)*annual+tqRate*(m*north[j]-n*east[j])
     v[j+6]=-(j===0?x:j===1?y:0)*annual**2-z*tqRate**2
   }
 }else{
   const b=i*turn/3,r=arms[id]/(2*root3)
   const dx=r/2*cos(2*a-b),dy=r/2*sin(2*a-b),z=-root3*r*cos(a-b)
   v[0]=X+dx-1.5*r*cos(b);v[1]=Y+dy-1.5*r*sin(b);v[2]=z
   v[3]=-(y+2*dy)*annual;v[4]=(x+2*dx)*annual;v[5]=root3*r*sin(a-b)*annual
   v[6]=-(x+4*dx)*annual**2;v[7]=-(y+4*dy)*annual**2;v[8]=-z*annual**2
 }
 return v
}
function validate(id,t){
 if(!IDS.includes(id)||!Number.isFinite(t))throw new RangeError('Invalid detector or time')
}
export function orbit(id,t){
 validate(id,t)
 return [0,1,2].map(i=>state(id,i,t,[]).slice(0,3))
}

const trees=[1,2,3].map(vertex=>paths(vertex,2).map(row=>row.map(([i,j])=>[i-1,j-1])))
const dot=(x,y,z,v)=>x*v[0]+y*v[1]+z*v[2]
function wave(source){
 const s={...defaults,...source}
 if(!Object.keys(defaults).every(k=>Number.isFinite(s[k]))||s.frequency<=0||s.amplitude<0||
    Math.abs(s.lat)>90||s.inclination<0||s.inclination>180)throw new RangeError('Invalid source')
 const a=s.lon*rad,b=s.lat*rad,u=s.psi*rad,ci=cos(s.inclination*rad)
 // p is ecliptic north rotated toward east. p × q = k, the direction
 // of propagation. The two phases agree with static/tdi/model.mjs.
 const N=[-sin(b)*cos(a),-sin(b)*sin(a),cos(b)],E=[-sin(a),cos(a),0]
 const p=N.map((x,i)=>cos(u)*x+sin(u)*E[i])
 const q=N.map((x,i)=>-sin(u)*x+cos(u)*E[i])
 return {p,q,k:direction(s).map(x=>-x),hp:s.amplitude*(1+ci*ci)/2,hc:s.amplitude*ci,
         f:s.frequency,w:turn*s.frequency,phase:(s.phase%360)*rad}
}

// A link i→j received at t samples i at t−tau. The first-order extra light
// time is tau * (n h n)_avg / (2*(1 - n·v_i/c)). Differentiate it along
// the endpoint world lines to obtain the fractional-frequency perturbation.
// Keep the same origin for all retarded phases. Form the narrow differences
// as delays, never by subtracting two large absolute phase arguments.
function leg(id,i,t,lag,b,a,o,phase,ret){
 let tau=arms[id]/c,x,y,z
 for(let m=0;m<6;m++){
   state(id,i,t,a,lag+tau,true)
   x=b[0]-a[0];y=b[1]-a[1];z=b[2]-a[2]
   const next=sqrt(x*x+y*y+z*z)/c
   if(Math.abs(next-tau)<1e-13){tau=next;break}
   tau=next
 }
 const inv=1/(tau*c)
 x*=inv;y*=inv;z*=inv
 const vn=(x*a[3]+y*a[4]+z*a[5])/c
 const g=1-vn
 const dtau=(x*(b[3]-a[3])+y*(b[4]-a[4])+z*(b[5]-a[5]))/(c*g)
 const r=1-dtau
 const dx=(b[3]-a[3]*r-x*c*dtau)*inv
 const dy=(b[4]-a[4]*r-y*c*dtau)*inv
 const dz=(b[5]-a[5]*r-z*c*dtau)*inv
 const dg=-(dx*a[3]+dy*a[4]+dz*a[5]+r*(x*a[6]+y*a[7]+z*a[8]))/c
 const {p,q,k,hp,hc,w}=o
 const u=dot(x,y,z,p),v=dot(x,y,z,q),du=dot(dx,dy,dz,p),dv=dot(dx,dy,dz,q)
 const A=hp*(u*u-v*v),B=hc*2*u*v
 const dA=hp*2*(u*du-v*dv),dB=hc*2*(u*dv+v*du)
 const sep=1-dot(x,y,z,k)
 const zeta=0.5*w*tau*sep,dzeta=0.5*w*(dtau*sep-tau*dot(dx,dy,dz,k))
 const arg=phase-w*(lag+dot(b[0],b[1],b[2],k)/c)-zeta
 const darg=w*(1-dot(b[3],b[4],b[5],k)/c)-dzeta
 const C=cos(arg),S=sin(arg),H=A*C+B*S,dH=dA*C+dB*S+(B*C-A*S)*darg
 // Removable parallel-propagation limit, including the sinc derivative.
 const small=Math.abs(zeta)<1e-3,sq=zeta*zeta
 const sinc=small?1-sq*(1/6-sq/120):sin(zeta)/zeta
 const dsinc=small?zeta*(-1/3+sq*(1/30-sq/840)):(cos(zeta)-sinc)/zeta
 ret.tau=tau
 ret.rate=r
 ret.y=-0.5/g*((dtau-tau*dg/g)*sinc*H+tau*(sinc*dH+dsinc*dzeta*H))
}
// Avoid rounding away a fraction of a cycle at long epochs. Frequencies
// entered on the nHz lattice permit exact integer reduction at whole
// seconds throughout the one-year window. No rounding of off-grid tones.
function cycles(f,t){
 const n=Math.trunc(t),nano=Math.round(f*1e9)
 if(nano/1e9===f&&Number.isSafeInteger(nano*n))
   return ((nano*n)%1e9+nano*(t-n))/1e9
 return (f*t)%1
}
function evaluator(id,o){
 const first=[[],[],[]],scratch=[[],[]],ret={},xyz=[],tau={}
 // Every path starts on a different directed arm. Reuse its first sample
 // for the six one-way streams. Each ABBA or BAAB path is read backwards
 // from reception, applying the full nesting of the delayed timestamps.
 return (t,to,index,pick=false)=>{
   const base=turn*cycles(o.f,t)+o.phase
   to.plus[index]=o.hp*cos(base)
   to.cross[index]=o.hc*sin(base)
   const a=longitude(id,t)
   const delay=AU*(cos(a)*o.k[0]+sin(a)*o.k[1])/c
   const phase=(base-o.w*delay)%turn
   for(let j=0;j<3;j++)state(id,j,t,first[j],0,true)
   to.delay[index]=delay
   for(let j=0;j<3;j++){
     let val=0
     for(let h=0;h<2;h++){
       const path=trees[j][h]
       let lag=0,weight=h===0?1:-1,b=first[j]
       for(let r=0;r<path.length;r++){
         const i=path[r][0],a=scratch[r&1]
         leg(id,i,t,lag,b,a,o,phase,ret)
         if(!r){
           const key=String(10*(i+1)+j+1)
           to[key][index]=ret.y
           if(pick)tau[key]=ret.tau
         }
         val+=weight*ret.y
         lag+=ret.tau
         // d/dt of the delayed phase gives Doppler-weighted delays.
         weight*=ret.rate
         b=a
       }
     }
     xyz[j]=val
   }
   const [x,y,z]=xyz
   to.X[index]=x;to.Y[index]=y;to.Z[index]=z
   to.A[index]=(z-x)/Math.SQRT2
   to.E[index]=(x-2*y+z)/Math.sqrt(6)
   to.T[index]=(x+y+z)/root3
   return tau
 }
}
const keys=['plus','cross','delay',...readouts]
// t and dt are reception times and spacings in seconds. Link and TDI
// outputs are dimensionless fractional frequency, not laser phase or ASD.
// The caller selects an adequate sampling rate for the chosen source.
export function series(id,source,t0,dt,n){
 validate(id,t0)
 if(!Number.isInteger(n)||n<1||n>1e6||!(dt>0)||!Number.isFinite(t0+dt*(n-1)))throw new RangeError('Invalid sampling grid')
 const run=evaluator(id,wave(source)),data={time:new Float64Array(n)}
 for(const key of keys)data[key]=new Float64Array(n)
 for(let j=0;j<n;j++)run(data.time[j]=t0+j*dt,data,j)
 return data
}
export function snapshot(id,source,t){
 validate(id,t)
 const row={},point={time:t,position:orbit(id,t)}
 for(const key of keys)row[key]=[]
 point.tau=evaluator(id,wave(source))(t,row,0,true)
 for(const key of keys)point[key]=row[key][0]
 return point
}
