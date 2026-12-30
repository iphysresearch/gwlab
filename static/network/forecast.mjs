// Common-source A/E matched-filter and tangent-plane Fisher forecasts.
// Coordinates, transfer conventions, caveats and references in FORECAST.md.
import {arms,c,DAY,YEAR,defaults,IDS,direction,orbit} from './model.mjs'
import {noise} from './noise.mjs'

const {PI,sin,cos,sqrt,abs}=Math,rad=PI/180,quarter=YEAR/4
const sinc=x=>abs(x)<1e-4?1-x*x/6:sin(x)/x
const slope=x=>abs(x)<1e-3?x*(-1/3+x*x/30):(cos(x)-sin(x)/x)/x
const dot=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z
const aMix=[-1/Math.SQRT2,0,1/Math.SQRT2],eMix=[1,-2,1].map(x=>x/sqrt(6))

export function basis(s){
 const l=s.lon*rad,b=s.lat*rad,r=s.psi*rad,ci=cos(s.inclination*rad)
 const east=[-sin(l),cos(l),0],north=[-sin(b)*cos(l),-sin(b)*sin(l),cos(b)]
 return {sky:direction(s),east,north,cp:cos(r),sp:sin(r),hp:(1+ci*ci)/2,hc:ci,
         w:2*PI*s.frequency}
}

// For a fixed epoch, use rigid equal arms at the same positions as the 3D view.
// Each round trip has the same spatial midpoint on both legs. The outgoing
// leg was received one arm earlier. Positive frequency uses exp(+iωt).
// The optional sample argument supports v3.2 sky sweeps. The v3.1
// monochromatic path uses the same calculation with no sample override.
export function receiver(id,basis,duration,middle){
 const {sky,east,north,sp,cp,hp,hc}=basis
 const w=basis.w
 const L=arms[id],x=w*L/c,h=x/2,delayR=cos(x),delayI=-sin(x)
 // ABBA − BAAB = (1−D²)(1−D⁴)(roundtrip 1 − roundtrip 2).
 // Factor out its constant phase and gain (including −ix/2) for all
 // columns, BUT differentiate it in the trial-frequency column.
 const commonR=(1+x/Math.tan(x)+2*x/Math.tan(2*x))/(w*duration)
 const commonI=-3.5*L/(c*duration)
 const leg=new Float64Array(10),channels=new Float64Array(20)
 const re=new Float64Array(7),im=new Float64Array(7)
 const base={w,x,h,delayR,delayI,commonR,commonI}
 return function accumulate(t,weight,fisher,sample){
   const {w,x,h,delayR,delayI,commonR,commonI}=sample||base
   const position=sample?sample.position:orbit(id,t)
   channels.fill(0)
   for(let i=0;i<3;i++){
     const a=position[i]
     for(let sign=1;sign>=-1;sign-=2){
       const b=position[(i+3+sign)%3]
       const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,uz=(b[2]-a[2])/L
       const mx=(a[0]+b[0])/(2*c),my=(a[1]+b[1])/(2*c),mz=(a[2]+b[2])/(2*c)
       const d=dot(sky,ux,uy,uz),e=dot(east,ux,uy,uz),n=dot(north,ux,uy,uz)
       const u=cp*n+sp*e,v=cp*e-sp*n,P=u*u-v*v,C=2*u*v
       const z1=h*(1-d),z2=h*(1+d)
       const s1=sinc(z1),s2=sinc(z2),ds1=slope(z1),ds2=slope(z2)
       const real=s1+delayR*s2,imag=delayI*s2
       const tau=dot(sky,mx,my,mz),ca=cos(w*tau),sa=sin(w*tau)
       const R=ca*real-sa*imag,I=ca*imag+sa*real
       // Two complex polarization columns.
       leg[0]=R*P;leg[1]=I*P;leg[2]=R*C;leg[3]=I*C
       // The complex injected amplitude, with common h0 and phase removed.
       const ar=hp*P,ai=-hc*C
       for(let j=0;j<3;j++){
         let dr,di,dar=0,dai=0
         if(j===0){
           // Frequency coordinate (ω−ω0)T about the midpoint of the run.
           const slopeR=(z1*ds1+delayR*z2*ds2+x*delayI*s2)/(w*duration)
           const slopeI=(delayI*z2*ds2-x*delayR*s2)/(w*duration)
           // Allow a known chirp law or an integer harmonic. g is the
           // local frequency derivative with respect to the reference
           // angular frequency. clock is the corresponding phase derivative.
           const phi=sample?(sample.clock+sample.g*tau)/duration+sample.g*commonI:(t-middle+tau)/duration+commonI
           const a=sample?sample.g*commonR+sample.ampSlope:commonR
           dr=(sample?sample.g*slopeR:slopeR)+a*real-phi*imag
           di=(sample?sample.g*slopeI:slopeI)+a*imag+phi*real
         }else{
           // Infinitesimal east and north shifts in radians. Parallel
           // transport of p,q removes the longitude singularity at a pole.
           const dp=j===1?sp:cp,dq=j===1?cp:-sp
           dar=-2*hp*d*(u*dp-v*dq)
           dai= 2*hc*d*(v*dp+u*dq)
           const dh=h*(j===1?e:n)
           const phi=w*dot(j===1?east:north,mx,my,mz)
           dr=dh*(delayR*ds2-ds1)-phi*imag
           di=dh*delayI*ds2+phi*real
         }
         const r=ca*dr-sa*di,q=ca*di+sa*dr
         leg[4+2*j]=R*dar-I*dai+r*ar-q*ai
         leg[5+2*j]=I*dar+R*dai+q*ar+r*ai
       }
       for(let j=0;j<10;j++){
         channels[j]+=sign*aMix[i]*leg[j]
         channels[j+10]+=sign*eMix[i]*leg[j]
       }
     }
   }
   // A correlated network must whiten the complex channels together,
   // before forming a Gram matrix. This view is reused at the next epoch.
   if(fisher===null)return channels
   if(sample&&sample.pattern){
     let tt=0
     for(let k=0;k<4;k++)tt+=channels[k]**2+channels[k+10]**2
     sample.antenna=tt*sample.pattern
   }
   let power=0
   for(let k=0;k<=10;k+=10){
     const r=hp*channels[k]+hc*channels[k+3],q=hp*channels[k+1]-hc*channels[k+2]
     power+=r*r+q*q
     // Nuisance columns are +, i+, ×, i×, frequency. East and north last.
     for(let j=0;j<4;j+=2){
       re[j]=im[j+1]=channels[k+j]
       im[j]=channels[k+j+1];re[j+1]=-im[j]
     }
     for(let j=4;j<7;j++){
       re[j]=channels[k+2*j-4]
       im[j]=channels[k+2*j-3]
     }
     for(let j=0;j<7;j++)for(let l=j;l<7;l++){
       fisher[7*j+l]+=weight*(re[j]*re[l]+im[j]*im[l])
     }
   }
   return power*weight
 }
}

// Eliminate common nuisance parameters only AFTER summing the network.
// Normalize the Gram matrix before taking its Schur complement. Never
// regularize a missing direction into a finite localization forecast.
export function ellipse(g){
 const f=g.slice(),scale=new Float64Array(7)
 for(let i=0;i<7;i++){
   scale[i]=sqrt(f[8*i])
   if(!(scale[i]>0))return {status:'singular'}
 }
 for(let i=0;i<7;i++)for(let j=i;j<7;j++)f[7*i+j]/=scale[i]*scale[j]
 for(let k=0;k<5;k++){
   const pivot=f[8*k]
   if(!(pivot>1e-10))return {status:'singular'}
   for(let i=k+1;i<7;i++)for(let j=i;j<7;j++){
     f[7*i+j]-=f[7*k+i]*f[7*k+j]/pivot
   }
 }
 const xx=f[40]*scale[5]**2,xy=f[41]*scale[5]*scale[6],yy=f[48]*scale[6]**2
 const high=(xx+yy+Math.hypot(xx-yy,2*xy))/2
 const low=(xx*yy-xy*xy)/high
 if(!(f[40]>1e-10&&f[48]>1e-10&&low>high*1e-10&&Number.isFinite(high)))return {status:'singular'}
 const major=sqrt(2*Math.LN10/low)/rad,minor=sqrt(2*Math.LN10/high)/rad
 if(major>30)return {status:'broad'}
 const angle=(.5*Math.atan2(-2*xy,yy-xx)/rad+180)%180
 return {status:'ok',major,minor,angle,area:PI*major*minor}
}

function summarize(curve,live,fisher){
 const snr=curve[curve.length-1]
 const status=!live?'off':snr===null?'null':snr<8?'weak':'ok'
 return {snr,live,curve,area:null,major:null,minor:null,angle:null,
         ...(status==='ok'?ellipse(fisher):{status})}
}

// Window edges are included exactly, even for a fractional starting day.
// Three-point Gauss quadrature is applied to each subinterval in the window.
function grid(start,duration,seasonal){
 const end=start+duration
 const count=Math.max(128,Math.ceil(duration/(DAY/4)))
 const times=[start]
 for(let j=1;j<=count;j++){
   const t=j===count?end:start+j*duration/count
   const prev=times[times.length-1],edge=quarter*(Math.floor(prev/quarter)+1)
   if(seasonal&&edge>prev&&edge<t)times.push(edge)
   times.push(t)
 }
 return times
}

export function forecast(source={},options={}){
 const s={...defaults,...source}
 const {start=0,days=YEAR/DAY,duty={},selected=IDS,seasonal=true}=options
 if(!Object.keys(defaults).every(key=>Number.isFinite(s[key]))||
    s.frequency<.0001||s.frequency>.1||s.amplitude<0||Math.abs(s.lat)>90||
    s.inclination<0||s.inclination>180)throw RangeError('Invalid source for forecast')
 if(!Number.isFinite(start)||start<0||start>YEAR||!Number.isFinite(days)||days<1||days>YEAR/DAY||
    !Array.isArray(selected)||!selected.every(id=>IDS.includes(id))||typeof seasonal!=='boolean'){
   throw RangeError('Invalid observation plan')
 }
 const duration=days*DAY,times=grid(start,duration,seasonal)
 const result={times},total=new Float64Array(49),combined=times.map(()=>0)
 const used=[],b=basis(s)
 let planned=0
 for(const id of IDS){
   const fraction=duty[id]??1
   if(!(Number.isFinite(fraction)&&fraction>=0&&fraction<=1))throw RangeError('Invalid duty factor')
   const {valid,reducedAe}=noise(id,s.frequency)
   const x=b.w*arms[id]/c
   // |1−D²|² |1−D⁴|² cancels in the SNR and all Fisher columns.
   const weight=(s.amplitude*x/2)**2/reducedAe*fraction
   const integrate=valid?receiver(id,b,duration,start+duration/2):null
   const curve=times.map(()=>0),fisher=new Float64Array(49)
   let live=0,power=0
   for(let j=1;j<times.length;j++){
     const dt=times[j]-times[j-1],t=times[j-1]+dt/2
     if(!seasonal||id!=='tianqin'||Math.floor(t/quarter)%2===0){
       live+=dt
       if(valid&&weight){
         const delta=dt*sqrt(3/20),outer=weight*dt*5/18
         power+=integrate(t-delta,outer,fisher)+integrate(t,weight*dt*4/9,fisher)+
                integrate(t+delta,outer,fisher)
       }
     }
     curve[j]=sqrt(power)
   }
   live=live*fraction/DAY
   if(!valid&&live>0)curve.fill(null)
   result[id]=summarize(curve,live,fisher)
   if(!selected.includes(id))continue
   planned+=live
   if(!valid||!live)continue
   used.push(id)
   for(let j=0;j<49;j++)total[j]+=fisher[j]
   for(let j=0;j<times.length;j++)combined[j]+=curve[j]**2
 }
 for(let j=0;j<times.length;j++)combined[j]=!used.length&&planned>0?null:sqrt(combined[j])
 result.network={...summarize(combined,planned,total),used}
 return result
}
