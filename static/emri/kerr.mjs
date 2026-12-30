// Equatorial Kerr in Boyer–Lindquist coordinates. G=c=M=1, L>0, signed a.
// Glampedakis & Kennefick (2002) and the FEW KerrEccEq mappings (MIT).
export const kerrSHA='3f95b27436320e0a017a33a87e5f807a37caf658bff70803be7b5b0089f02443'
export const teukSHA='6005442b344d3c46e1f30921e7087d4721e0101fc0c1b9e12887e4589e145b95'
export function separatrix(a,e){
 if(!Number.isFinite(a)||Math.abs(a)>.8||!(e>=0&&e<1))throw RangeError('Kerr spin or eccentricity out of range')
 if(!a)return 6+2*e
 let lo=1+e,hi=12
 for(let j=0;j<48;j++){
  const p=.5*(lo+hi)
  if(p*(6+2*e-p)-8*a*Math.sqrt((1+e)*p)+a*a*(3+2*e-e*e)>0)lo=p
  else hi=p
 }
 return (lo+hi)*.5
}
export function kerrEL(p,e,a){
 const b=1-e*e,A=p-3-e*e,B=p*(p-a*a),C=1-b/p,D=b*b/p**3
 const x=B/Math.sqrt(A*B+2*(a*p)**2*C+2*a*p*Math.sqrt(A*B*C+(a*p*C)**2+B*B*D))
 const E=Math.sqrt(C+D*x*x)
 return {energy:E,angular:x+a*E,x,a}
}
// Divide the separated Mino equations by dchi/dlambda, cancelling the
// apparent singularities at both radial turning points. Last two values:
// (dt/dchi)'/(dt/dchi), and (dphi/dchi)'.
export function kerrSlopes(p,e,chi,{a,x,energy:E}){
 const c=e*Math.cos(chi),z=e*Math.sin(chi),r=p/(1+c),dr=r*z/(1+c)
 const K=p-x*x/p*(3-e*e+2*c),s=Math.sqrt(K)
 const delta=r*r-2*r+a*a,F=(E*r*r-a*x)/delta,dF=2*(E*r-(r-1)*F)*dr/delta
 const T=(r*r+a*a)*F+a*x,P=x+a*F,dlog=x*x*z/(p*K)
 return [T/s,P/s,(2*r*dr*F+(r*r+a*a)*dF)/T-dlog,(a*dF-P*dlog)/s]
}
// Cubic basis for the not-a-knot tensor splines built by emri-kerr-inputs.py.
function basis(t,n){
 if(!(t>=0&&t<=1))throw RangeError('Outside Kerr flux support')
 const x=t*(n-1),k=Math.min(n-1,Math.max(3,Math.floor(x)+2))
 const knot=i=>i<=3?0:i>=n?n-1:i-2
 const w=[1,0,0,0]
 for(let j=1;j<=3;j++){
  let rest=0
  for(let m=0;m<j;m++){
   const r=knot(k+m+1)-x,l=x-knot(k+m+1-j)
   const part=w[m]/(r+l);w[m]=rest+r*part;rest=l*part
  }
  w[j]=rest
 }
 return {start:k-3,w}
}
export function kerrFlux(bytes){
 if(bytes.byteLength!==4926480)throw Error('Invalid FEW Kerr table')
 const data=new DataView(bytes)
 return (p,e,a)=>{
  const d=p-separatrix(a,e),near=d<=9.001
  const z=(Math.cbrt(1-a)-.1)/(Math.cbrt(1.999)-.1)
  const u=near?Math.sqrt(Math.log2((d+8.999)/9)):(1/3-1/Math.sqrt(d))/(1/3-1/Math.sqrt(200-p+d))
  const w=e/(near?.25+.65*Math.sqrt(z+(1-z)*u*u):.9)
  const k=near?65:33,offset=near?0:129*65*65
  const U=basis(u,2*k-1),W=basis(w,k),Z=basis(z,k)
  let energy=0,angular=0
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
   const index=offset+((U.start+i)*k+W.start+j)*k+Z.start
   let v=0,l=0
   for(let h=0;h<4;h++){
    v+=Z.w[h]*data.getFloat32(8*(index+h),true)
    l+=Z.w[h]*data.getFloat32(8*(index+h)+4,true)
   }
   const b=U.w[i]*W.w[j];energy+=v*b;angular+=l*b
  }
  const q=e*e,f=-6.4*(1-q)**1.5
  return [energy*f*p**-5*(1+73*q/24+37*q*q/96),angular*f*p**-3.5*(1+7*q/8)]
 }
}
export function kerrRates(flux,p,e,a){
 const [Edot,Ldot]=flux(p,e,a),{energy:E,x}=kerrEL(p,e,a)
 const b=1-e*e,D=b*b/p**3
 // Differentiate E²=C+D x² and (p−3−e²)x² + 2apEx = p(p−a²).
 const dx=Ldot-a*Edot,h=2*E*Edot-2*D*x*dx,j=2*a*p*x*Edot+2*((p-3-e*e)*x+a*p*E)*dx
 const A=b/p**2-3*D*x*x/p,B=2*e/p-4*b*e*x*x/p**3,C=2*p-a*a-x*x-2*a*E*x,F=2*e*x*x
 const pdot=(h*F-j*B)/(A*F-B*C),edot=(A*j-C*h)/(A*F-B*C)
 if(!(pdot<0&&Edot<0&&Ldot<0&&Number.isFinite(edot)))throw Error('Unphysical Kerr flux')
 return {pdot,edot,Edot,Ldot}
}
// A single periodic Kerr snapshot. Include both frequency signs. Expansion
// h+ - i hx = sum H exp(-i omega t), observer azimuth zero.
function cheb(c,x){
 let r=0,s=0
 for(let j=c.length-1;j>0;j--){const v=2*x*r-s+c[j];s=r;r=v}
 return x*r-s+c[0]
}
export function teukModes(source,angle){
 const u=angle/90-1
 return source.modes.map(([m,n,P,Q,R,S])=>{
  const p=cheb(P,u),q=cheb(Q,u),r=cheb(R,u),s=cheb(S,u)
  return [m*source.omega[2]+n*source.omega[0],p+r,q-s,-q-s,p-r]
 })
}
export function teukSeries(modes,start,step,count,scale){
 const plus=new Float64Array(count),cross=plus.slice()
 for(const [w,pc,ps,xc,xs] of modes){
  let c=Math.cos(w*start),s=Math.sin(w*start)
  const a=Math.cos(w*step),b=Math.sin(w*step)
  for(let j=0;j<count;j++){
   plus[j]+=scale*(pc*c+ps*s);cross[j]+=scale*(xc*c+xs*s)
   const r=c*a-s*b;s=s*a+c*b;c=r
  }
 }
 return {plus,cross}
}
