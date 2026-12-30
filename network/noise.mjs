// One-sided design noise in SI units. See NOISE.md for conventions and sources.
import {arms,c,IDS} from './model.mjs'
const {sin,cos,sqrt,PI}=Math
export const designs=Object.freeze({
 taiji:Object.freeze({arm:arms.taiji,p:8e-12,a:3e-15}),
 lisa:Object.freeze({arm:arms.lisa,p:15e-12,a:3e-15}),
 tianqin:Object.freeze({arm:arms.tianqin,p:1e-12,a:1e-15})
})

// Sky power of A before multiplication by -ix/2 and (1-D²)(1-D⁴),
// D=exp(-ix). Use the TT polarization sum on three oriented arms.
// Reflection in the plane and k -> -k give the 16 x 32 sphere rule
// from just 8 x 16 directions. The tabulation is shared by all missions.
const gauss16=[
 [.09501250983763744,.18945061045506850],[.28160355077925891,.18260341504492359],
 [.45801677765722739,.16915651939500254],[.61787624440264375,.14959598881657673],
 [.75540440835500303,.12462897125553387],[.86563120238783174,.09515851168249278],
 [.94457502307323258,.06225352393864789],[.98940093499164993,.02715245941175409]
]
const sinc=x=>Math.abs(x)<1e-5?1-x*x/6:sin(x)/x
function skyIntegral(x){
 const re=[],im=[],D=cos(x),S=sin(x)
 let sum=0
 for(const [z,w] of gauss16){
  const r=sqrt(1-z*z)
  for(let j=0;j<16;j++){
   const a=j*PI/16
   // Arms 0→1, 1→2, 2→0. Vertex 0 at the origin. m = k·n.
   const m=[r*cos(a),r*cos(a-2*PI/3),r*cos(a+2*PI/3)]
   const mid=[m[0]/2,(m[0]-m[2])/2,-m[2]/2]
   // Up to sign, sqrt(2) A is rt01 + rt21 - rt20 - rt02.
   // Each pair of links uses the same spatial midpoint phase.
   for(let i=0;i<3;i++){
    const p=sinc(x*(1+m[i])/2),q=sinc(x*(1-m[i])/2)
    const forward=i===2?-(p+q):i===0?p:q
    const backward=i===2?-(p+q):i===0?q:p
    const u=forward+D*backward,v=-S*backward
    const b=x*mid[i],C=cos(b),B=sin(b)
    re[i]=u*C+v*B
    im[i]=v*C-u*B
   }
   let power=0
   for(let i=0;i<3;i++){
    const pi=1-m[i]**2
    power+=pi*pi*(re[i]**2+im[i]**2)
    for(let k=0;k<i;k++){
     const tt=2*(-.5-m[i]*m[k])**2-pi*(1-m[k]**2)
     power+=2*tt*(re[i]*re[k]+im[i]*im[k])
    }
   }
   sum+=w*power/16
  }
 }
 return sum/8 // 1/2 from A and 1/4 from the link prefactor
}

// Interpolate the smooth even function R_A/(x² |(1-D²)(1-D⁴)|²)
// on the whole displayed band. Build once, without fetched data or
// singular divisions at a transfer zero, then evaluate by Clenshaw.
const limit=6.4,n=20
let coefficients
function responseFactor(x){
 if(!coefficients){
  coefficients=new Float64Array(n)
  for(let i=0;i<n;i++){
   const a=PI*(i+.5)/n
   const y=skyIntegral(limit*cos(.5*a))
   for(let j=0;j<n;j++)coefficients[j]+=2*y*cos(a*j)/n
  }
 }
 const z=2*(x/limit)**2-1
 let b=0,c=0
 for(let i=n-1;i>0;i--){
  const a=coefficients[i]+2*z*b-c
  c=b;b=a
 }
 return .5*coefficients[0]+z*b-c
}

export function noise(id,f){
 if(!IDS.includes(id)||!Number.isFinite(f)||f<=0)throw new RangeError('Invalid detector or frequency')
 const {arm,p,a}=designs[id],w=2*PI*f,x=w*arm/c
 if(x>limit)throw new RangeError('Outside the sky response band')
 const tq=id==='tianqin'
 const displacement=p*p*(tq?1:1+(.002/f)**4)
 const acceleration=a*a*(tq?1+.0001/f:(1+(.0004/f)**2)*(1+(f/.008)**4))
 const sop=displacement*(w/c)**2,spm=acceleration/(w*c)**2
 const partialOms=2*(2+cos(x))*sop
 const partialAcc=4*(3+2*cos(x)+cos(2*x))*spm
 const reducedAe=partialOms+partialAcc,reducedResponse=x*x*responseFactor(x)
 const factor=16*(sin(x)*sin(2*x))**2
 const oms=factor*partialOms,acc=factor*partialAcc
 // Keep the continuous equivalent strain curve at a common zero, but
 // flag a small neighbourhood where direct TDI signal weighting is unsafe.
 const valid=x<=1||Math.abs(sin(2*x))>=1e-3
 return {ae:oms+acc,oms,acc,valid,response:factor*reducedResponse,
         reducedAe,reducedResponse,asd:sqrt(reducedAe/reducedResponse),
         asdOms:sqrt(partialOms/reducedResponse),asdAcc:sqrt(partialAcc/reducedResponse)}
}

// Independent instrument noises, all selected channels live. No duty or
// source-direction weighting. A zero-duration network has no sensitivity.
export function combinedAsd(ids,f){
 let weight=0
 for(const id of new Set(ids))weight+=1/noise(id,f).asd**2
 return weight===0?Infinity:1/sqrt(weight)
}
