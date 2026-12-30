// Conditional fixed-frequency sky posterior. Coordinates and areas in degrees.
// See BAYES34.md for priors, normalizations, integration and limitations.
import {IDS,DAY,YEAR} from './model.mjs'
import {basis,ellipse} from './forecast.mjs'
import {detectors,directions,geometry,noiseMatrix,makeWhitener,channels,
        availability,scheduled,polarizations,validate} from './covariance33.mjs'
const {sin,cos,PI,sqrt,log,exp,asin,acos,atan2,hypot,max,min}=Math
const rad=PI/180,tau=2*PI
const vec=n=>new Float64Array(n)
const unit=x=>max(-1,min(1,x))
export function randomNormal(seed){
 let x=seed>>>0
 const u=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)+.5)/4294967296
 return ()=>sqrt(-2*log(u()))*cos(tau*u())
}
function axis(l,b){
 const a=cos(b),v=sin(b),c=cos(l),d=sin(l)
 return {x:c*a,y:d*a,z:v,nx:-c*v,ny:-d*v,nz:a,ex:-d,ey:c}
}
function coefficients(s){
 const {hp,hc}=basis(s),c=cos(2*rad*s.psi),d=sin(2*rad*s.psi)
 const x=cos(rad*s.phase),y=sin(rad*s.phase)
 return [x*hp*c-y*hc*d,x*hc*d+y*hp*c,x*hp*d+y*hc*c,y*hp*d-x*hc*c]
}
// Represent each expected active subset by independent live time p dt.
// Factor the submatrix before inversion. Precompute L^-1 diag(h0 / S_inst^1/2).
function observing(s,plan,settings,nodes,n){
 validate(s,plan,{...settings,steps:1,quality:'standard'})
 const ds=detectors(s,settings,settings.foreground)
 if(ds.some(d=>plan.selected.includes(d.id)&&!d.valid))throw RangeError('null')
 const at=noiseMatrix(ds,settings.foreground?directions(nodes):[])
 const solve=makeWhitener(),unitColumns={re:vec(48),im:vec(48)}
 for(let k=0;k<6;k++)unitColumns.re[9*k]=1
 const groups=[]
 const cuts=[plan.start]
 const end=plan.start+DAY*plan.days
 for(let k=1;k<n;k++)cuts.push(plan.start+k*DAY*plan.days/n)
 if(plan.seasonal)for(let t=YEAR/4;t<end;t+=YEAR/4)if(t>plan.start&&!cuts.includes(t))cuts.push(t)
 cuts.push(end);cuts.sort((a,b)=>a-b)
 for(let k=1;k<cuts.length;k++){
   const t=(cuts[k-1]+cuts[k])/2,dt=cuts[k]-cuts[k-1],cov=at(t),maps=[]
   const live=availability(ds,IDS.map(id=>plan.duty[id]),plan.selected,scheduled(t,2,plan.seasonal))
   for(const {mask,p} of live){
     const active=channels[mask],f=solve(active,cov,unitColumns)
     for(const i of active){
       const mix=[]
       for(const j of active){
         if(j>i)break
         const d=s.amplitude*sqrt(p*dt)/ds[j>>1].instrumentAsd
         mix.push({off:4*j,r:f.re[8*i+j]*d,q:f.im[8*i+j]*d})
       }
       maps.push(mix)
     }
   }
   if(maps.length)groups.push({links:geometry(ds,t),maps})
 }
 const count=groups.reduce((s,g)=>s+g.maps.length,0)
 if(!count)throw new RangeError('off')
 const q=vec(24),out=vec(count*4)
 return (l,b)=>{
   const dir=axis(l,b)
   let k=0
   for(const g of groups){
     polarizations(g.links,dir,q)
     for(const row of g.maps){
       let a=0,b=0,c=0,d=0
       for(const {off:j,r,q:z} of row){
         a+=r*q[j]-z*q[j+1];b+=r*q[j+1]+z*q[j]
         c+=r*q[j+2]-z*q[j+3];d+=r*q[j+3]+z*q[j+2]
       }
       out[k++]=a;out[k++]=b;out[k++]=c;out[k++]=d
     }
   }
   return out
 }
}
function injection(q,[a,b,c,d]){
 const h=vec(q.length/2)
 for(let j=0;j<q.length;j+=4){
   h[j/2]=a*q[j]-b*q[j+1]+c*q[j+2]-d*q[j+3]
   h[j/2+1]=b*q[j]+a*q[j+1]+d*q[j+2]+c*q[j+3]
 }
 return h
}
// Integrate four real quadratures with independent N(0,scale²) priors.
// B = H† H + I/scale². Complex 2x2 algebra, real component noise variance 1.
export function logMarginal(q,y,scale){
 const inv=1/(scale*scale)
 let u=inv,v=inv,x=0,z=0,a=0,b=0,c=0,d=0
 for(let j=0;j<q.length;j+=4){
   const l=q[j],m=q[j+1],r=q[j+2],s=q[j+3],p=y[j/2],f=y[j/2+1]
   u+=l*l+m*m;v+=r*r+s*s;x+=l*r+m*s;z+=l*s-m*r
   a+=l*p+m*f;b+=l*f-m*p;c+=r*p+s*f;d+=r*f-s*p
 }
 const det=u*v-x*x-z*z
 if(!(det>0))throw new Error('precision')
 return .5*(v*(a*a+b*b)+u*(c*c+d*d)-2*(a*(x*c-z*d)+b*(z*c+x*d)))/det-log(det/(inv*inv))
}
// Four nuisance columns and two sky derivatives. The dummy frequency
// column is orthogonal, allowing the shared Schur-complement routine.
function forecast(H,source,l,b,amp){
 const x=vec(49),v=vec(7),w=vec(7)
 if(Math.abs(cos(b))<1e-5)return {status:'pole'}
 const diff=(a,c)=>injection(H(l+a/cos(b),b+c),amp)
 const d=1e-6,e=diff(d,0),f=diff(-d,0),n=diff(0,d),m=diff(0,-d)
 x[32]=1
 for(let k=0;k<source.length;k+=4){
   v[0]=w[1]=source[k];w[0]=source[k+1];v[1]=-w[0]
   v[2]=w[3]=source[k+2];w[2]=source[k+3];v[3]=-w[2]
   const j=k/2
   v[5]=(e[j]-f[j])/(2*d);w[5]=(e[j+1]-f[j+1])/(2*d)
   v[6]=(n[j]-m[j])/(2*d);w[6]=(n[j+1]-m[j+1])/(2*d)
   for(let i=0;i<7;i++)for(let j=i;j<7;j++)x[7*i+j]+=v[i]*v[j]+w[i]*w[j]
 }
 return ellipse(x)
}
export function coordinates(center,u,v){
 // u is longitude relative to the injection meridian, v is sin(latitude)
 // in a rotated frame with the injection exactly on the rotated equator.
 const p=sqrt(max(0,1-v*v)),x=p*cos(u),y=p*sin(u)
 const f=x*center.nz-v*center.z
 return {l:atan2(y,f)+center.lon,b:asin(unit(x*center.z+v*center.nz))}
}
export function probability(cells,level=.9){
 if(!(level>0&&level<1)||!cells.length)throw RangeError('credible level')
 const order=cells.slice().sort((a,b)=>b.logp-a.logp)
 const peak=order[0].logp
 let sum=0
 for(const p of order){p.prob=exp(p.logp-peak)*p.solid;sum+=p.prob}
 if(!(sum>0))throw RangeError('posterior')
 let mass=0,area=0,cut=Infinity
 for(const p of order){
   p.prob/=sum
   if(mass<level||p.logp===cut){
     mass+=p.prob;area+=p.solid;cut=p.logp
   }
 }
 return {area:area/rad**2,mass,cut,peak,logIntegral:peak+log(sum/(4*PI)),best:order[0]}
}
export function* skyPosterior({s,plan,settings,nodes,seed=104,noise=true,scale=1,fine=false}){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295||![.3,1,3].includes(scale))throw RangeError('inputs')
 const n=plan.days<=30?24:plan.days<=90?48:96
 const H=observing(s,plan,settings,nodes,n),amp=coefficients(s),l=s.lon*rad,b=s.lat*rad
 const source=H(l,b).slice(),signal=injection(source,amp),rng=randomNormal(seed)
 const y=signal.map(v=>v+(noise?rng():0)),snr=sqrt(signal.reduce((z,k)=>z+k*k,0))
 const fisher=snr>=8?forecast(H,source,l,b,amp):{status:'weak'}
 const center={z:sin(b),nz:cos(b),lon:l}
 const score=(u,v)=>{
   const {l,b}=coordinates(center,u,v)
   return logMarginal(H(l,b),y,scale)
 }
 const truth=score(0,0)
 let evals=1
 const make=(u,v,a,h)=>{
   const logp=score(u,v)
   evals++
   return {u,v,a,h,logp,solid:4*a*h}
 }
 // Equal-area cells. Preserve unsplit leaves, including their prior volume.
 // Always refine the injected neighbourhood as a safeguard for narrow peaks.
 const nx=fine?144:96,ny=nx/2,a=PI/nx,h=1/ny
 let cells=[]
 for(let j=0;j<ny;j++){
   for(let i=0;i<nx;i++)cells.push(make(-PI+(2*i+1)*a,-1+(2*j+1)*h,a,h))
   if(j%6===5)yield {evals}
 }
 const history=[]
 for(let depth=0;depth<=12;depth++){
   const c=probability(cells),prev=history.at(-1)
   const relative=prev?Math.abs(prev.area/c.area-1):null
   history.push({evals,area:c.area,mass:c.mass,relative,logIntegral:c.logIntegral})
   if(depth===12||depth>=2&&relative<(fine?.004:.013)&&Math.abs(c.logIntegral-prev.logIntegral)<.005&&
       c.peak>truth-.03&&c.best.prob<(fine?.0007:.0021))break
   // Bound per-pass cost, selecting by density including all separated modes.
   const todo=cells.filter(p=>p.logp>=c.peak-15||Math.abs(p.u)<=p.a*1.001&&Math.abs(p.v)<=p.h*1.001)
   const target=fine?2600:1400
   todo.sort((a,b)=>b.prob-a.prob)
   const refine=new Set(todo.slice(0,target))
   for(const p of cells)if(Math.abs(p.u)<=p.a*1.001&&Math.abs(p.v)<=p.h*1.001)refine.add(p)
   const next=[]
   for(const p of cells){
     if(!refine.has(p)){next.push(p);continue}
     for(const i of [-1,1])for(const j of [-1,1])next.push(make(p.u+i*p.a/2,p.v+j*p.h/2,p.a/2,p.h/2))
   }
   cells=next
   yield {evals}
 }
 const p90=probability(cells),p50=probability(cells,.5),best=p90.best
 const pos=coordinates(center,best.u,best.v)
 const map={lon:(pos.l/rad%360+360)%360,lat:pos.b/rad,offset:acos(unit(cos(best.u)*sqrt(1-best.v**2)))/rad}
 let rank=0
 for(const c of cells)if(c.logp>truth)rank+=c.prob
 const last=history.at(-1),pre=history.at(-2)
 const stable=last.relative<.02&&Math.abs(last.logIntegral-pre.logIntegral)<.01&&p90.peak>truth-.05&&best.prob<.012
 return {cells,history,map,center,rank,snr,fisher,p50,p90,truth,n,stable,evals,rows:y.length/2}
}
