// NR29 finite-domain equatorial Kerr snapshot surrogate. The orbital clocks
// always come from the current geodesic, never from interpolation of frequencies.
import {separatrix} from './kerr.mjs'
import {geodesic,tau} from './model.mjs'
export const gridSHA='711ef4f5b17ba4c0c74d6905f97aa5072654aac4d0a2c375fc91fac1ba15abf4'
export const domain=[[.4,.8,6],[7.5,10.5,7],[.14,.44,6]]
export const inGrid=(a,p,e)=>[a,p,e].every((x,i)=>x>=domain[i][0]&&x<=domain[i][1])
export const wideSHA='12a78afe637d8059ed390d624aae3882c2f460bb14ef6067a72d56e9de4183a0'
export const wideDomain=[[-.8,.8,8],[0,1,13],[.05,.65,9]]
function radial(a,p,e){
 const edge=separatrix(a,e)
 return Math.log((p-edge)/.4)/Math.log((25-edge)/.4)
}
export const inWide=(a,p,e)=>Math.abs(a)<=.8&&e>=.05&&e<=.65&&p<=25&&p>=separatrix(a,e)+.4
export const matches=(src,a,p,e)=>!!src&&Math.abs(a-src.a)<1e-10&&Math.abs(p-src.p)<1e-10&&Math.abs(e-src.e)<1e-10

function chebyshev(value,[lo,hi,n]){
 const x=2*(value-lo)/(hi-lo)-1
 const poly=[1,x]
 while(poly.length<n)poly.push(2*x*poly.at(-1)-poly.at(-2))
 return poly
}

export function surrogate(bytes,wide=false){
 const axes=wide?wideDomain:domain
 if(bytes.byteLength%12||bytes.byteLength===0)throw Error('Invalid mode table size')
 const view=new DataView(bytes)
 const J=axes.reduce((z,d)=>z*d[2],1),coeffs=318*25
 const width=bytes.byteLength/12
 const index=new Uint32Array(width),r=new Float32Array(width),s=r.slice()
 for(let i=0;i<width;i++){
  index[i]=view.getUint32(12*i,true)
  r[i]=view.getFloat32(12*i+4,true)
  s[i]=view.getFloat32(12*i+8,true)
  if(index[i]>=J*coeffs||(i&&index[i]<=index[i-1])||!Number.isFinite(r[i]+s[i]))throw Error('Invalid mode table')
 }
 let cached
 return function evaluate(orbit){
  const {p,e,a=0}=orbit
  if(!(wide?inWide:inGrid)(a,p,e))throw RangeError('Outside Kerr surrogate domain')
  if(matches(cached,a,p,e))return cached
  const [A,B,C]=[a,wide?radial(a,p,e):p,e].map((v,i)=>chebyshev(v,axes[i]))
  const factor=new Float64Array(J)
  let t=0
  for(const x of A)for(const y of B)for(const z of C)factor[t++]=x*y*z
  const re=new Float64Array(coeffs),im=re.slice()
  for(let i=0;i<width;i++){
   const idx=index[i],f=factor[idx%J],j=Math.floor(idx/J)
   re[j]+=r[i]*f;im[j]+=s[i]*f
  }
  const modes=[]
  for(let m=0;m<=6;m++)for(let n=m?-24:1;n<=24;n++){
   const l=modes.length*25
   const P=re.subarray(l,l+25),Q=im.subarray(l,l+25)
   // For an equatorial orbit the (-m,-n) amplitude is the conjugate
   // of the (m,n) amplitude reflected across theta=pi/2.
   modes.push([m,n,P,Q,P.map((x,j)=>j%2?-x:x),Q.map((x,j)=>j%2?x:-x)])
  }
  return cached={a,p,e,omega:[tau/orbit.period,0,orbit.omega],modes,lmax:6,nmax:24}
 }
}

// Imported amplitudes are local, untrusted scientific inputs. No script,
// markup, expression or unknown object property participates in evaluation.
export function parseModes(text){
 if(typeof text!=='string'||text.length>6000000)throw Error('size')
 const src=JSON.parse(text)
 const {schema,code,a,p,e,N,lmax:L,nmax:K,omega,modes}=src
 const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
 if(schema!=='gwlab-equatorial-modes/1'||code!=='pybhpt 1.1.1'||!vector([a,p,e],3)||
    Math.abs(a)>.8||e<1e-4||e>.65||p<=1+e||p>25||
    ![256,512,1024,2048].includes(N)||!Number.isInteger(L)||L<4||L>10||
    !Number.isInteger(K)||K<12||K>64||!vector(omega,3)||!Array.isArray(modes)||modes.length!==K+L*(2*K+1))
   throw Error('schema')
 const o=geodesic(p,e,1024,a)
 if(Math.abs(omega[0]*o.period/tau-1)>5e-9||Math.abs(omega[2]/o.omega-1)>5e-9)throw Error('frequency')
 let i=0,norm=0
 for(let m=0;m<=L;m++)for(let n=m?-K:1;n<=K;n++){
  const row=modes[i++]
  if(!Array.isArray(row)||row.length!==6||row[0]!==m||row[1]!==n||
    !row.slice(2).every(v=>vector(v,25)))throw Error('mode')
  const [,,P,Q,R,S]=row
  for(let d=0;d<25;d++){
   const parity=d%2?-1:1
   if(Math.abs(P[d]-parity*R[d])>1e-7||Math.abs(Q[d]+parity*S[d])>1e-7)throw Error('symmetry')
   norm+=Math.abs(P[d])+Math.abs(Q[d])
  }
 }
 if(!(norm>1e-7&&norm<100))throw Error('amplitude')
 return {a,p,e,N,lmax:L,nmax:K,omega,modes}
}
