'use strict'
// Independent link-by-link check of both noise transfers and sky integrals.
// No stored response fits or production integration coefficients are used.
const assert=require('node:assert/strict')
const {PI,sin,cos,sqrt,abs}=Math,c=299792458
const add=([a,b],[x,y])=>[a+x,b+y]
const mul=([a,b],[x,y])=>[a*x-b*y,a*y+b*x]
const times=([a,b],s)=>[s*a,s*b]
const power=([x,y])=>x*x+y*y
const D=x=>[cos(x),-sin(x)]
const dot=([a,b],[x,y])=>a*x+b*y
const vertices=[[0,0],[1,0],[.5,sqrt(.75)]]
const links=['12','21','13','31','23','32']
const result={samples:0,skyChecks:0,maxRelativeNoise:0,maxRelativeSky:0,asd3mHz:{}}
function close(x,y,tol){
 const ratio=abs(x-y)/y
 assert(ratio<=tol,`${x} vs ${y}, relative error ${ratio}`)
 return ratio
}
// Recombine delayed one-way fractional frequencies using the ABBA
// and BAAB paths actually used by the moving-geometry laboratory.
function weights(paths,x,key){
 const coefficients=key==='A'?[-1/sqrt(2),0,1/sqrt(2)]:[1/sqrt(6),-2/sqrt(6),1/sqrt(6)]
 const w=Object.fromEntries(links.map(l=>[l,[0,0]]))
 for(let i=0;i<3;i++)paths(i+1,2).forEach((path,j)=>path.forEach(([a,b],k)=>{
   const l=''+a+b
   w[l]=add(w[l],times(D(x*k),coefficients[i]*(j?-1:1)))
 }))
 return w
}
function linkNoise(w,x,id,f){
 // Inject a proof mass along its arm. This contributes to the inbound
 // beam at reception and the reverse-direction beam at emission.
 const oms=links.reduce((s,l)=>s+power(w[l]),0)
 const acc=links.reduce((s,l)=>s+power(add(w[l],mul(D(x),w[l[1]+l[0]]))),0)
 const tq=id==='tianqin',omega=2*PI*f
 const p={taiji:8,lisa:15,tianqin:1}[id]*1e-12
 const optical=tq?p:p*Math.hypot(1,(2e-3/f)**2)
 const mechanical=tq?1e-15*sqrt(1+1e-4/f):3e-15*Math.hypot(1,4e-4/f)*Math.hypot(1,(f/8e-3)**2)
 return [oms*(optical*omega/c)**2,acc*(mechanical/(c*omega))**2]
}
function legendre(n){
 const roots=[]
 for(let j=1;j<=n;j++){
  let z=cos(PI*(j-.25)/(n+.5)),d
  for(let k=0;k<12;k++){
   let a=1,b=z
   for(let i=2;i<=n;i++)[a,b]=[b,((2*i-1)*z*b-(i-1)*a)/i]
   d=n*(a-z*b)/(1-z*z)
   if(abs(b/d)<1e-16)break
   z-=b/d
  }
  roots.push([z,1/((1-z*z)*d*d)])
 }
 return roots
}
function sky(w,x){
 // Evaluate two independent polarizations over the entire sphere. The
 // one-way transfer here uses the emitter and receiver phases directly.
 let sum=0
 for(const [z,wt] of legendre(24))for(let j=0;j<48;j++){
  const phi=2*PI*(j+.37)/48, r=sqrt(1-z*z)
  const k=[r*cos(phi),r*sin(phi)],p=[z*cos(phi),z*sin(phi)],q=[-sin(phi),cos(phi)]
  let plus=[0,0],cross=[0,0]
  for(const l of links){
   const a=vertices[Number(l[0])-1],b=vertices[Number(l[1])-1]
   const n=[b[0]-a[0],b[1]-a[1]],u=dot(n,p),v=dot(n,q)
   const diff=add(D(x*(1+dot(a,k))),times(D(x*dot(b,k)),-1))
   const y=times(mul(w[l],diff),.5/(1-dot(n,k)))
   plus=add(plus,times(y,u*u-v*v))
   cross=add(cross,times(y,2*u*v))
  }
  sum+=wt*(power(plus)+power(cross))/48
 }
 return sum
}
;(async()=>{
 const {paths}=await import('../static/tdi/model.mjs')
 const {noise,combinedAsd,designs}=await import('../static/network/noise.mjs')
 const ids=Object.keys(designs)
 assert.deepEqual(ids,['taiji','lisa','tianqin'])
 assert.throws(()=>noise('unknown',.003),RangeError)
 for(const f of [0,-1,NaN,Infinity])assert.throws(()=>noise('lisa',f),RangeError)
 for(const id of ids){
  const L={taiji:3e9,lisa:2.5e9,tianqin:sqrt(3)*1e8}[id]
  // Check the low-frequency tensor response (one channel, sum of
  // polarizations) and the sky/polarization average of both channels.
  const lf=1e-7,x0=2*PI*lf*L/c
  close(noise(id,lf).response,115.2*x0**6,1e-9)
  result.asd3mHz[id]=noise(id,.003).asd
  for(let m=1;m<=4;m++){
   const zero=m*c/(4*L)
   const center=noise(id,zero)
   assert(!center.valid)
   assert(Number.isFinite(center.asd)&&center.asd>0)
   close(noise(id,zero*(1+1e-9)).asd,center.asd,1e-7)
   close(noise(id,zero*(1-1e-9)).asd,center.asd,1e-7)
  }
  for(let j=0;j<=600;j++){
   const f=.0001*10**(j/200),x=2*PI*f*L/c
   const d=noise(id,f)
   close(d.asd,Math.hypot(d.asdOms,d.asdAcc),1e-14)
   close(d.asd,sqrt(d.ae/d.response),1e-14)
   assert(combinedAsd(ids,f)<d.asd)
   close(combinedAsd([id,id],f),d.asd,1e-14)
   for(const key of ['A','E']){
    const w=weights(paths,x,key)
    const [oms,acc]=linkNoise(w,x,id,f)
    result.samples++
    result.maxRelativeNoise=Math.max(result.maxRelativeNoise,
      close(d.oms,oms,1e-7),close(d.acc,acc,1e-7))
    if([0,177,400,477,534,575,599,600].includes(j)){
     result.skyChecks++
     result.maxRelativeSky=Math.max(result.maxRelativeSky,close(d.response,sky(w,x),1e-7))
    }
   }
  }
 }
 assert.equal(combinedAsd([],.01),Infinity)
 console.log(JSON.stringify({...result,passed:true}))
})().catch(e=>{console.error(e);process.exitCode=1})
