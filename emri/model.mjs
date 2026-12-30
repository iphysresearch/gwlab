import {separatrix,kerrEL,kerrSlopes,kerrRates} from './kerr.mjs'
// G = c = M = 1 inside orbit and flux routines. Mass inputs use detector-frame
// solar masses. gmSun is the IAU 2015 B3 nominal solar mass parameter.
export const tau=2*Math.PI, gmSun=1.3271244e20, light=299792458
export const tSun=gmSun/light**3, mpc=149597870700*648000e6/Math.PI
export const cycles=6, samples=4096, cutoff=.25
export const fluxFile='FluxNewMinusPNScaled_fixed_y_order.dat'
export const fluxSHA='c551ace42fbc79febbda132a78868e20900a0a97a06fa4f4d4bf23b12cc1517c'
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const sep=(p,e)=>p-6-2*e
function valid(p,e){
 if(!(e>=0 && e<1 && sep(p,e)>0 && Number.isFinite(p)))throw RangeError('超出稳定束缚轨道范围')
}
// Darwin parametrization, Hopper et al. PRD 92, 044048, Eqs. (2.4)–(2.7).
export function slopes(p,e,chi){
 const c=e*Math.cos(chi),r=p/(1+c),B=p-6-2*c
 return [r*r*Math.sqrt(((p-2)**2-4*e*e)/B)/(p-2-2*c),Math.sqrt(p/B)]
}
export function periods(p,e,N=128){
 valid(p,e)
 let T=0,F=0
 for(let i=0;i<N;i++){
  const [t,f]=slopes(p,e,tau*i/N)
  T+=t;F+=f
 }
 return {period:T*tau/N,advance:F*tau/N,omega:F/T}
}
export function elements(p,e){
 valid(p,e)
 const d=p-3-e*e,b=(p-2)**2-4*e*e
 return {energy:Math.sqrt(b/(p*d)),angular:p/Math.sqrt(d),rp:p/(1+e),ra:p/(1-e)}
}
// Cumulative Simpson quadrature. Use monotonic t(chi) and cubic Hermite
// interpolation of chi(t), phi(t) rather than advancing at constant anomaly.
export function geodesic(p,e,N=1024,spin=0){
 if(!(p>separatrix(spin,e)))throw RangeError('Unstable orbit')
 const orbit=spin?kerrEL(p,e,spin):elements(p,e)
 const {energy,angular}=orbit,rp=p/(1+e),ra=p/(1-e)
 const slope=x=>spin?kerrSlopes(p,e,x,orbit):slopes(p,e,x)
 const t=new Float64Array(N+1),f=t.slice(),ic=t.slice(),df=t.slice(),step=tau/N
 let [a,b]=slope(0)
 ic[0]=1/a;df[0]=b/a
 for(let i=1;i<=N;i++){
  const [c,d]=slope((i-.5)*step),[g,h]=slope(i*step)
  t[i]=t[i-1]+(a+4*c+g)*step/6
  f[i]=f[i-1]+(b+4*d+h)*step/6
  ic[i]=1/g;df[i]=h/g;a=g;b=h
 }
 const period=t[N],advance=f[N]
 const at=seconds=>{
  const n=Math.floor(seconds/period),s=seconds-n*period
  let lo=0,hi=N
  while(hi-lo>1){const k=(lo+hi)>>1;if(t[k]<=s)lo=k;else hi=k}
  const dt=t[hi]-t[lo],u=(s-t[lo])/dt,v=1-u
  const H=(x,y,z,w)=>x+(y-x)*u*u*(3-2*u)+dt*u*v*(z*v-w*u)
  const chi=H(lo*step,hi*step,ic[lo],ic[hi]),phi=n*advance+H(f[lo],f[hi],df[lo],df[hi])
  return {chi:n*tau+chi,phi,r:p/(1+e*Math.cos(chi))}
 }
 return {...orbit,p,e,rp,ra,energy,angular,period,advance,omega:advance/period,at}
}
// A planar numerical kludge, no adiabatic derivatives within one window.
// Coordinate derivatives via chain rule, analytic even at turning points.
export function polarizations(o,{chi,phi,r},inclination,mu,distance){
 const {p,e}=o,z=e*Math.sin(chi),c=e*Math.cos(chi)
 const [t,f,dt,df]=o.a?kerrSlopes(p,e,chi,o):slopes(p,e,chi)
 const dlog=o.a?dt:2*z/(1+c)-z/(p-6-2*c)-2*z/(p-2-2*c)
 const R1=r*z/(1+c),R2=r*(c/(1+c)+2*(z/(1+c))**2),F2=o.a?df:-f*z/(p-6-2*c)
 const ar=(R2-R1*dlog-r*f*f)/(t*t),af=(2*R1*f+r*(F2-dlog*f))/(t*t)
 const a=Math.cos(phi),b=Math.sin(phi),u=Math.cos(inclination)
 const X=r*a*u,Y=r*b,VX=(R1*a-r*f*b)*u/t,VY=(R1*b+r*f*a)/t
 const AX=(ar*a-af*b)*u,AY=ar*b+af*a
 const k=2*mu*tSun*light/(distance*mpc)
 return {plus:k*(VX*VX+X*AX-VY*VY-Y*AY),cross:k*(AX*Y+2*VX*VY+X*AY)}
}
export function windowed(o,{mass,mu,distance,inclination}){
 const scale=tSun*mass,seconds=cycles*o.period*scale
 const data=Array.from({length:samples+1},(_,i)=>{
  const t=i/samples*seconds,body=o.at(t/scale)
  return {...body,t,...polarizations(o,body,inclination*Math.PI/180,mu,distance)}
 })
 return {seconds,data,fr:1/(o.period*scale),fp:o.omega/(tau*scale)}
}
// One-sided amplitude, periodic Hann taper. Exclude repeated final endpoint.
export function spectrum(data,column){
 const N=data.length-1
 const re=new Float64Array(N),im=new Float64Array(N)
 let sum=0
 for(let i=0,j=0;i<N;i++){
  const w=.5*(1-Math.cos(tau*i/N))
  re[j]=data[i][column]*w;sum+=w
  let bit=N>>1;while(bit&&j&bit){j^=bit;bit>>=1}j|=bit
 }
 for(let s=2;s<=N;s*=2)for(let k=0;k<s/2;k++){
  const c=Math.cos(tau*k/s),d=-Math.sin(tau*k/s)
  for(let i=k;i<N;i+=s){
   const j=i+s/2,r=re[j]*c-im[j]*d,b=re[j]*d+im[j]*c
   re[j]=re[i]-r;im[j]=im[i]-b;re[i]+=r;im[i]+=b
  }
 }
 return Array.from({length:N/2+1},(_,i)=>(i&&i<N/2?2:1)*Math.hypot(re[i],im[i])/sum)
}
// FEW Zenodo v2 (10.5281/zenodo.15624459), SchwarzEccFlux data. The public
// table stores residuals in y=log(p−2e−2.1), e. Tensor cubic splines
// with not-a-knot ends on the dimensionless grid. Reject out-of-support coordinates.
export function table(text){
 const a=Float64Array.from(text.trim().split(/\s+/),Number),y0=1.3686394259
 if(a.length!==4*50*33||!a.every(Number.isFinite))throw Error('通量表尺寸不符')
 for(let i=0;i<1650;i++){
  if(Math.abs(a[4*i]-(y0+i%50*.05))>1e-9||Math.abs(a[i*4+1]-Math.floor(i/50)*.025)>1e-9)throw Error('通量表坐标不符')
 }
 // Solve second derivatives on a unit grid, with third derivatives
 // continuous across the first and last interior knots.
 function second(F,axis){
  const D=F.slice(),n=axis?33:50,stride=axis?200:4
  const m=new Float64Array(n)
  for(let row=0;row<1650/n;row++)for(let v=2;v<=3;v++){
   const at=i=>v+(axis?row*4:row*200)+i*stride
   const diff=i=>F[at(i+1)]-2*F[at(i)]+F[at(i-1)]
   D[at(1)]=diff(1);D[at(n-2)]=diff(n-2)
   for(let i=2;i<n-2;i++){
    m[i]=1/(4-m[i-1]);D[at(i)]=(6*diff(i)-D[at(i-1)])*m[i]
   }
   for(let i=n-3;i>1;i--)D[at(i)]-=m[i]*D[at(i+1)]
   D[at(0)]=2*D[at(1)]-D[at(2)];D[at(n-1)]=2*D[at(n-2)]-D[at(n-3)]
  }
  return D
 }
 const dx=second(a,0),de=second(a,1),mixed=second(dx,1)
 return (p,e)=>{
  const x=(Math.log(p-2*e-2.1)-y0)/.05,b=e/.025
  if(!(x>=0&&x<=49&&b>=0&&e<=.75))throw RangeError('超出 FEW 通量支持范围')
  const l=Math.min(Math.floor(x),48),m=Math.floor(b)
  let s=0,h=0
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){
   const k=4*(50*(m+j)+l+i),u=i?x-l:1-x+l,v=j?b-m:1-b+m
   const U=(u*u*u-u)/6,V=(v*v*v-v)/6
   s+=u*v*a[k+2]+U*v*dx[k+2]+u*V*de[k+2]+U*V*mixed[k+2]
   h+=u*v*a[k+3]+U*v*dx[k+3]+u*V*de[k+3]+U*V*mixed[k+3]
  }
  return [s,h]
 }
}
// Katz et al. PRD 104, 064047 (2021), IV A, with FEW v2 yPN convention.
// Derivatives in slow time (mu/M)*t/M from the E,L Jacobian.
export function rates(flux,p,e){
 const [dEnergy,dAngular]=flux(p,e),{energy:E,angular:L}=elements(p,e)
 const v=periods(p,e).omega**(2/3),u=e*e,b=(p-2)**2-4*u,d=p-3-u
 const Edot=-(v**5*(96+292*u+37*u*u)/(15*(1-u)**3.5)+v**6*dEnergy)
 const Ldot=-(v**3.5*(32+28*u)/(5*(1-u)**2)+v**4.5*dAngular)
 const Ep=E*((p-2)/b-.5/p-.5/d),Ee=E*e*(1/d-4/b)
 const Lp=L*(1/p-.5/d),Le=L*e/d,det=Ep*Le-Ee*Lp
 if(!e)return {Edot,Ldot,pdot:Edot/Ep,edot:0}
 const pdot=(Edot*Le-Ldot*Ee)/det,edot=(Ep*Ldot-Lp*Edot)/det
 if(!(pdot<0&&Edot<0&&Ldot<0&&Number.isFinite(edot)))throw Error('通量与束缚轨道不相容')
 return {Edot,Ldot,pdot,edot}
}
// p decreases monotonically. Integrating in -p resolves the final rapid changes.
export function inspiral(flux,p0,e0,steps=300,spin=0){
 const sep=(p,e)=>p-separatrix(spin,e)
 const result=[{p:p0,e:e0,time:0}]
 const rhs=(p,e)=>{
  const {pdot,edot}=spin?kerrRates(flux,p,e,spin):rates(flux,p,e)
  return [-edot/pdot,-1/pdot]
 }
 const step=(p,e,time,h)=>{
  const [a,x]=rhs(p,e),[b,y]=rhs(p-h/2,e+h*a/2),[c,z]=rhs(p-h/2,e+h*b/2),[d,w]=rhs(p-h,e+h*c)
  return {p:p-h,e:e+h*(a+2*b+2*c+d)/6,time:time+h*(x+2*y+2*z+w)/6}
 }
 if(!(sep(p0,e0)>cutoff&&p0<=30&&e0>=.04&&e0<=.68))throw Error('旋近初值越界')
 for(let i=0;i<=steps+400;i++){
  const {p,e,time}=result.at(-1)
  let h=Math.min((p0-separatrix(spin,0)-cutoff)/steps,.06)
  const next=step(p,e,time,h)
  if(sep(next.p,next.e)<=cutoff){
   let l=0
   for(let j=0;j<24;j++){
    const m=(l+h)/2,s=step(p,e,time,m)
    if(sep(s.p,s.e)>cutoff)l=m;else h=m
   }
   result.push(step(p,e,time,l))
   return result
  }
  result.push(next)
 }
 throw Error('未到达旋近终点')
}
