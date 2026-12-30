// v3.3. Six A/E channels in instrument-noise units. Positive frequencies
// use exp(+iωt). The measurement model and scope are in COVARIANCE33.md.
import {DAY,YEAR,c,defaults,IDS,arms,orbit} from './model.mjs'
import {basis,receiver,ellipse} from './forecast.mjs'
import {budget} from './science32.mjs'

const {PI,sin,cos,abs,sqrt,hypot,ceil}=Math
const quarter=YEAR/4,omega=2*PI,degree=PI/180
const A=[-Math.SQRT1_2,0,Math.SQRT1_2],E=[1,-2,1].map(x=>x/sqrt(6))
const sinc=x=>abs(x)<1e-4?1-x*x/6:sin(x)/x
const buffer=n=>new Float64Array(n)
const flag=i=>1<<i
const channels=Array.from({length:8},(_,mask)=>[0,1,2,3,4,5].filter(k=>mask&flag(k>>1)))
const pairs=[[0,1],[0,2],[1,2]]
const inRange=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
const gram=()=>buffer(50) // upper triangle of 7×7 Fisher and signal power
const scheduled=(t,i,seasonal)=>i!==2||!seasonal||Math.floor(t/quarter)%2===0

function directions(nodes){
 if(!Array.isArray(nodes)||!nodes.length)throw RangeError('Missing angular quadrature')
 let total=0
 const out=nodes.map(({lon,lat,weight})=>{
   if(!Number.isFinite(lon)||!inRange(lat,-90,90)||!inRange(weight,0,1))throw RangeError('Invalid sky weight')
   const l=lon*degree,b=lat*degree
   total+=weight
   return {x:cos(l)*cos(b),y:sin(l)*cos(b),z:sin(b),
           nx:-sin(b)*cos(l),ny:-sin(b)*sin(l),nz:cos(b),ex:-sin(l),ey:cos(l),weight}
 })
 if(abs(total-1)>1e-5)throw RangeError('Sky weights must sum to unity')
 for(const p of out)p.weight/=total
 return out
}

// For an undirected arm i—j the two round trips use the same spatial
// midpoint, with exchanged sinc factors. Form both at once. Coordinates
// here are heliocentric: dropping the guiding centres loses the baseline.
function geometry(instruments,t){
 const links=[]
 for(const [k,d] of instruments.entries()){
   const p=orbit(d.id,t),scale=.5*d.w/c
   for(let i=0;i<3;i++){
     const j=(i+1)%3,a=p[i],b=p[j]
     links.push({ix:8*k,h:.5*d.x,dr:d.dr,di:d.di,
       ux:(b[0]-a[0])/d.arm,uy:(b[1]-a[1])/d.arm,uz:(b[2]-a[2])/d.arm,
       mx:(a[0]+b[0])*scale,my:(a[1]+b[1])*scale,mz:(a[2]+b[2])*scale,
       ai:d.scale*A[i],aj:d.scale*A[j],ei:d.scale*E[i],ej:d.scale*E[j]})
   }
 }
 return links
}

export function polarizations(links,p,q){
  q.fill(0)
  for(let j=0;j<9;j++){
    const d=links[j],k=d.ix
    const u=d.ux*p.nx+d.uy*p.ny+d.uz*p.nz,v=d.ux*p.ex+d.uy*p.ey
    const plus=u*u-v*v,cross=2*u*v,mu=d.ux*p.x+d.uy*p.y+d.uz*p.z
    const f=sinc(d.h*(1-mu)),r=sinc(d.h*(1+mu))
    const arg=d.mx*p.x+d.my*p.y+d.mz*p.z,ca=cos(arg),sa=sin(arg)
    const fr=f+d.dr*r,fi=d.di*r,rr=r+d.dr*f,ri=d.di*f
    const ar=d.ai*fr-d.aj*rr,ai=d.ai*fi-d.aj*ri
    const er=d.ei*fr-d.ej*rr,ei=d.ei*fi-d.ej*ri
    const a=ca*ar-sa*ai,b=sa*ar+ca*ai,g=ca*er-sa*ei,h=sa*er+ca*ei
    q[k]+=a*plus;q[k+1]+=b*plus;q[k+2]+=a*cross;q[k+3]+=b*cross
    q[k+4]+=g*plus;q[k+5]+=h*plus;q[k+6]+=g*cross;q[k+7]+=h*cross
  }
}

// Each response is scaled so the isotropic mean of |R+|²+|Rx|² is one.
// Sum the Hermitian outer products with non-negative angular weights.
// Retain only the lower triangle. Channel order is Taiji, LISA, TianQin.
function foregroundMoments(instruments,sky){
 const re=buffer(36),im=buffer(36),q=buffer(24)
 return function evaluate(t){
   re.fill(0);im.fill(0)
   const links=geometry(instruments,t)
   for(const p of sky){
     polarizations(links,p,q)
     for(let i=0;i<6;i++){
       const b=i*4,a0=q[b],a1=q[b+1],a2=q[b+2],a3=q[b+3]
       for(let j=0;j<=i;j++){
         const u=j*4,l=6*i+j
         re[l]+=p.weight*(a0*q[u]+a1*q[u+1]+a2*q[u+2]+a3*q[u+3])
         im[l]+=p.weight*(a1*q[u]-a0*q[u+1]+a3*q[u+2]-a2*q[u+3])
       }
     }
   }
   return {re,im}
 }
}

function noiseMatrix(instruments,sky){
 const moments=sky.length?foregroundMoments(instruments,sky):null
 const re=buffer(36),im=buffer(36)
 return function at(t){
   const m=moments?.(t)
   let condition=1
   for(let i=0;i<6;i++){
     const a=instruments[i>>1].ratio
     for(let j=0;j<=i;j++){
       const k=i*6+j,r=a*instruments[j>>1].ratio
       re[k]=(i===j?1:0)+(m?m.re[k]*r:0)
       im[k]=i===j||!m?0:m.im[k]*r
     }
     condition+=re[i*7]-1
   }
   // λ_min(I+H)≥1 and λ_max(H)≤tr(H) for a PSD angular sum.
   if(!Number.isFinite(condition))throw RangeError('Unbounded foreground covariance')
   return {re,im,condition,m}
 }
}

function diagnostics({re,im,condition,m},instruments,thin=false){
 const modulation=IDS.map((_,i)=>m?(m.re[14*i]+m.re[14*i+7])*.5:null)
 const magnitude=(i,j)=>{
   if(i===j)return 1
   const k=i>=j?6*i+j:6*j+i
   return hypot(re[k],im[k])/sqrt(re[7*i]*re[7*j])
 }
 const correlations=pairs.map(([i,j])=>Math.max(magnitude(i*2,j*2),magnitude(i*2,j*2+1),
                                                 magnitude(i*2+1,j*2),magnitude(i*2+1,j*2+1)))
 if(thin)return {modulation,correlations}
 const asd=Array.from({length:6},(_,i)=>sqrt(re[7*i])*instruments[i>>1].instrumentAsd)
 const corr=[],corrPhase=[]
 for(let i=0;i<6;i++){
   corr.push([]);corrPhase.push([])
   for(let j=0;j<6;j++){
     const k=i>=j?6*i+j:6*j+i,r=re[k],q=i>=j?im[k]:-im[k]
     const v=magnitude(i,j)
     corr[i].push(v)
     corrPhase[i].push(v?Math.atan2(q,r):null)
   }
 }
 return {asd,modulation,corr,corrPhase,correlations,condition}
}

// Columns 0..6 match forecast.mjs; the last column holds the signal.
// Carry the constant midpoint and frequency scale across every epoch.
// An affine change of these nuisance coordinates leaves a sky ellipse
// invariant and permits a genuinely cumulative information matrix.
function templates(s,span,middle,instruments){
 const b=basis(s),re=buffer(48),im=buffer(48)
 const receivers=IDS.map(id=>receiver(id,b,span,middle))
 return function at(t){
   for(let i=0;i<3;i++){
     const instrument=instruments[i]
     if(!instrument.valid)continue
     const q=receivers[i](t,0,null)
     const a=s.amplitude*instrument.scale/instrument.instrumentAsd
     for(let j=0;j<2;j++){
       const p=10*j,k=16*i+8*j
       for(let u=0;u<4;u+=2){
         re[k+u]=im[k+u+1]=q[p+u]*a
         im[k+u]=q[p+u+1]*a;re[k+u+1]=-im[k+u]
       }
       for(let u=4;u<7;u++){
         re[k+u]=q[p+u*2-4]*a
         im[k+u]=q[p+u*2-3]*a
       }
       re[k+7]=b.hp*re[k]-b.hc*re[k+3]
       im[k+7]=b.hp*im[k]-b.hc*im[k+3]
     }
   }
   return {re,im}
 }
}

// Factor only channels available in this live subset. Taking a submatrix
// of the *inverse* would incorrectly use data from absent detectors.
function makeWhitener(){
 const lr=buffer(36),li=buffer(36),zr=buffer(48),zi=buffer(48)
 return function solve(indices,cov,h){
   for(let a=0;a<indices.length;a++){
     const i=indices[a]
     for(let b=0;b<=a;b++){
       const j=indices[b],m=6*i+j
       let r=cov.re[m],q=cov.im[m]
       for(let d=0;d<b;d++){
         const k=indices[d],p=6*i+k,v=6*j+k
         r-=lr[p]*lr[v]+li[p]*li[v]
         q-=li[p]*lr[v]-lr[p]*li[v]
       }
       if(i===j){
         if(!(r>0&&Number.isFinite(r)))throw RangeError('Foreground covariance is not positive definite')
         lr[m]=sqrt(r);li[m]=0
       }else{
         lr[m]=r/lr[7*j];li[m]=q/lr[7*j]
       }
     }
     for(let k=0;k<8;k++){
       const off=8*i+k
       let r=h.re[off],q=h.im[off]
       for(let b=0;b<a;b++){
         const j=indices[b],n=6*i+j,v=8*j+k
         r-=lr[n]*zr[v]-li[n]*zi[v]
         q-=li[n]*zr[v]+lr[n]*zi[v]
       }
       zr[off]=r/lr[7*i];zi[off]=q/lr[7*i]
     }
   }
   return {re:zr,im:zi}
 }
}
function add(sum,indices,w,dt){
 for(const i of indices){
   const off=i*8,r=w.re,q=w.im
   for(let a=0;a<7;a++)for(let b=a;b<7;b++){
     sum[7*a+b]+=dt*(r[off+a]*r[off+b]+q[off+a]*q[off+b])
   }
   sum[49]+=dt*(r[off+7]**2+q[off+7]**2)
 }
}
function summarize(sum,live,valid,day){
 const snr=live&&!valid?null:sqrt(sum[49])
 const status=!live?'off':!valid?'null':snr<8?'weak':day<1?'short':'ok'
 return {live,snr,area:null,major:null,minor:null,angle:null,...(status==='ok'?ellipse(sum):{status})}
}

// Independent on/off uptime within each scheduled interval. Season cuts
// are applied before constructing this finite distribution of live masks.
function availability(instruments,duty,selected,tq){
 const probabilities=instruments.map((d,i)=>d.valid&&selected.includes(d.id)&&(i!==2||tq)?duty[i]:0)
 const states=[]
 for(let mask=1;mask<8;mask++){
   let p=1
   for(let i=0;i<3;i++)p*=mask&flag(i)?probabilities[i]:1-probabilities[i]
   if(p>0)states.push({mask,p})
 }
 return states
}

function validate(s,plan,settings){
 if(!Object.keys(defaults).every(k=>Number.isFinite(s[k]))||!inRange(s.frequency,.0001,.1)||
    !inRange(s.amplitude,0,1)||!inRange(s.lat,-90,90)||!inRange(s.inclination,0,180)){
   throw RangeError('Invalid monochromatic source')
 }
 if(!inRange(plan.start,0,YEAR)||!inRange(plan.days,1,365.25)||typeof plan.seasonal!=='boolean'||
    !Array.isArray(plan.selected)||!plan.selected.every(id=>IDS.includes(id))||
    !IDS.every(id=>inRange(plan.duty?.[id]??1,0,1)))throw RangeError('Invalid observation plan')
 if(!Number.isInteger(settings.steps)||!inRange(settings.steps,1,192)||
    !['standard','full'].includes(settings.quality)||settings.kind&&settings.kind!=='tone'){
   throw RangeError('Invalid evolution options')
 }
}

function detectors(s,settings,foreground){
 const w=omega*s.frequency
 return IDS.map(id=>{
   const arm=arms[id],x=w*arm/c,b=budget(id,s.frequency,{...settings,foreground})
   return {id,w,arm,x,dr:cos(x),di:-sin(x),valid:b.valid,
     scale:x/(2*sqrt(b.reducedResponse)),instrumentAsd:b.instrumentAsd,
     foregroundAsd:b.foregroundAsd,ratio:b.foregroundAsd/b.instrumentAsd}
 })
}

// The conditional sky likelihood reuses exactly the same detector,
// schedule, angular integral and complex noise conventions.
export {detectors,directions,geometry,noiseMatrix,makeWhitener,channels,availability,scheduled,validate}
// Public entry point. Angles and output axes in degrees, start and t in s,
// day and live in days. Each frame is a cumulative forecast plus a snapshot
// of the simultaneous equivalent channel covariance at that epoch.
export function evolution(source={},plan={},settings={},nodes=[]){
 const s={...defaults,...source}
 const {start=0,days=365.25,duty={},seasonal=true,selected=IDS}=plan
 const {steps=48,foreground=1,quality='standard'}=settings
 validate(s,{start,days,duty,seasonal,selected},{steps,quality,kind:settings.kind})
 const fraction=IDS.map(id=>duty?.[id]??1)
 const span=days*DAY
 const instruments=detectors(s,settings,foreground)
 const foregroundAsd=instruments[0].foregroundAsd
 const sky=foregroundAsd?directions(nodes):[]
 const info={start,days,steps,foreground,foregroundAsd,frequency:s.frequency,quality,
   selected:IDS.filter(id=>selected.includes(id)),warnings:[],nodes:sky.length,condition:1,samples:0}
 if(s.frequency<.001&&selected.includes('tianqin'))info.warnings.push('low')
 if(instruments.some(d=>selected.includes(d.id)&&d.x>1&&abs(sin(2*d.x))<.03))info.warnings.push('null')

 const at=noiseMatrix(instruments,sky),signal=templates(s,span,start+span/2,instruments)
 const whiten=makeWhitener(),states=[false,true].map(tq=>availability(instruments,fraction,selected,tq))
 const single=IDS.map(gram),live=[0,0,0],network=gram(),isotropic=gram(),clean=gram()
 const emit=t=>{
   const cov=at(t)
   info.condition=Math.max(info.condition,cov.condition)
   return cov
 }
 function integrate(t,dt,tq){
   info.samples++
   const cov=emit(t),h=signal(t)
   for(const [i,d] of instruments.entries()){
     if((i===2&&!tq)||!fraction[i]||!d.valid)continue
     const ix=channels[flag(i)],weight=dt*fraction[i]
     const z=foregroundAsd?whiten(ix,cov,h):h
     add(single[i],ix,z,weight)
     if(!selected.includes(d.id))continue
     add(clean,ix,h,weight)
     add(isotropic,ix,h,weight/(1+d.ratio**2))
   }
   for(const {mask,p} of states[+tq]){
     const ix=channels[mask]
     add(network,ix,foregroundAsd?whiten(ix,cov,h):h,p*dt)
   }
 }

 // Three-point Gauss quadrature inside each panel, splitting exactly at
 // schedule boundaries. A denser integration is available for replay.
 const panels=quality==='full'?Math.max(128,4*days):Math.max(64,days/.7)
 function segment(lo,hi){
   const cuts=[lo]
   if(seasonal)for(let e=quarter*(Math.floor(lo/quarter)+1);e<hi;e+=quarter)cuts.push(e)
   cuts.push(hi)
   for(let k=1;k<cuts.length;k++){
     const a=cuts[k-1],b=cuts[k],tq=scheduled((a+b)/2,2,seasonal)
     for(let i=0;i<3;i++)if(i!==2||tq)live[i]+=(b-a)*fraction[i]/DAY
     const n=Math.max(1,ceil((b-a)*panels/span)),dt=(b-a)/n,delta=dt*sqrt(3/20)
     for(let j=0;j<n;j++){
       const t=a+(j+.5)*dt
       integrate(t-delta,dt*5/18,tq)
       integrate(t,dt*4/9,tq)
       integrate(t+delta,dt*5/18,tq)
     }
   }
 }

 const frames=[]
 for(let j=0;j<=steps;j++){
   const day=j*days/steps,t=start+day*DAY
   if(j)segment(frames[j-1].t,t)
   const active=instruments.map((d,i)=>selected.includes(d.id)&&fraction[i]>0&&d.valid&&scheduled(t,i,seasonal))
   const frame={t,day,active,...diagnostics(emit(t),instruments)}
   const independent=gram()
   let exposure=0,valid=false
   for(const [i,d] of instruments.entries()){
     frame[d.id]=summarize(single[i],live[i],d.valid,day)
     if(!selected.includes(d.id))continue
     exposure+=live[i]
     if(!live[i]||!d.valid)continue
     valid=true
     for(let k=0;k<50;k++)independent[k]+=single[i][k]
   }
   for(const [key,g] of Object.entries({network,independent,isotropic,clean})){
     frame[key]=summarize(g,exposure,valid,day)
   }
   frames.push(frame)
 }
 const result={frames,info}
 // TianQin rotates in about 3.64 days. The instantaneous A/E coherence
 // can change much faster than a sequence of cumulative sky ellipses.
 // Sample at least eight times a day, preserving every frame exactly.
 if(settings.diagnostics===true){
   const stride=ceil(8*days/steps),n=steps*stride
   const time=[],modulation=[],correlations=[]
   for(let j=0;j<=n;j++){
     const frame=j%stride===0?frames[j/stride]:null
     const day=frame?frame.day:days*j/n
     const row=frame||diagnostics(emit(start+DAY*day),instruments,true)
     time.push(day);modulation.push(row.modulation);correlations.push(row.correlations)
   }
   result.highCadence={time,modulation,correlations}
 }
 if(info.condition>1e8)info.warnings.push('condition')
 return result
}
