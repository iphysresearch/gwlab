// Public v3.2 directional survey API. Frequencies in Hz, time in seconds,
// angles in degrees. Equations, conventions and limitations in SCIENCE32.md.
import {arms,c,DAY,YEAR,defaults,IDS,orbit} from './model.mjs'
import {noise} from './noise.mjs'
import {basis,receiver,ellipse} from './forecast.mjs'

const {PI,cos,sin,sqrt,abs,exp,expm1,log,log1p}=Math
const tau=2*PI,solarTime=4.9254909476412675e-6,quarter=YEAR/4
const low=1e-4,high=.1,ceil=Math.ceil
const all=[...IDS,'network']
const foregroundFits=new Map([
 [.5,[.133,243,482,917,.00258]],
 [1,[.171,292,1020,1680,.00215]],
 [2,[.165,299,611,1340,.00173]],
 [4,[.138,-221,521,1680,.00113]]
])
export const presets=Object.freeze({
 tone:{frequency:.003,amplitude:1e-21},
 chirp:{frequency:.02,amplitude:2e-22,mass:26},
 eccentric:{frequency:.002,amplitude:8e-22,ecc:.25}
})
function inRange(x,a,b,name){
 if(!Number.isFinite(x)||x<a||x>b)throw RangeError('Invalid '+name)
 return x
}
// Robson, Cornish & Liu 2019, equation (14), table 1. The fit is for
// unresolved LISA sources. It is a scenario, not a measured Taiji/TQ PSD.
export function confusion(f,years){
 inRange(f,low,high,'frequency')
 if(years===0)return 0
 const fit=foregroundFits.get(years)
 if(!fit)throw RangeError('Unsupported foreground fit')
 const [alpha,beta,kappa,gamma,knee]=fit
 // Stable 1+tanh(x), also well above the knee.
 return 9e-45*f**(-7/3)*exp(-(f**alpha)+beta*f*sin(kappa*f))*2/(1+exp(2*gamma*(f-knee)))
}
function multiplier(value,id){
 return inRange(value==null?1:typeof value==='object'?value[id]??1:value,0,100,'ASD multiplier')
}
export function budget(id,f,options={}){
 const {foreground=0,oms,acc}=options
 const {asdOms,asdAcc,valid,reducedResponse}=noise(id,f)
 const optical=asdOms*multiplier(oms,id),proof=asdAcc*multiplier(acc,id)
 const fg=confusion(f,foreground)
 const instrument=optical**2+proof**2,psd=instrument+fg
 if(!(instrument>0))throw RangeError('At least one instrumental noise component is required')
 return {asd:sqrt(psd),asdOms:optical,asdAcc:proof,foregroundAsd:sqrt(fg),
         instrumentAsd:sqrt(instrument),reducedAe:reducedResponse*psd,reducedResponse,valid}
}

// Small-argument integer Bessel functions suffice for n≤8 and e≤0.35.
function J(n,x){
 if(n<0)return (-1)**n*J(-n,x)
 let term=1
 for(let j=1;j<=n;j++)term*=.5*x/j
 let sum=term
 for(let j=1;j<=32;j++){
   term*=-.25*x*x/(j*(j+n))
   sum+=term
   if(abs(term)<1e-17*Math.abs(sum))break
 }
 return sum
}
// Fixed pericentre, gamma=0. Conjugate the cross convention of Barack
// & Cutler (2004) so the circular n=2 limit agrees with v3.1 h_cross.
export function harmonic(n,e,ci){
 const [a,b,d,h,k]=[-2,-1,0,1,2].map(j=>J(n+j,n*e))
 return {
  hp:n/4*(1+ci*ci)*(a-2*e*b+2*d/n+2*e*h-k)+.5*(1-ci*ci)*d,
  hc:n/2*sqrt(1-e*e)*ci*(a-2*d+k)
 }
}

function track(s,start,days,kind,mass,ecc){
 const span=days*DAY
 const tc=kind==='chirp'?5/256*(solarTime*mass)**(-5/3)*(PI*s.frequency)**(-8/3):Infinity
 const end=Number.isFinite(tc)?-tc*expm1(8/3*log(s.frequency/high)):Infinity
 const duration=Math.max(0,Math.min(span,end)),middle=start+duration/2
 const maxN=kind==='eccentric'&&ecc>0?8:2
 const harmonics=Array.from({length:maxN},(_,j)=>j+1).filter(n=>{
   const f=s.frequency*n/2
   return (maxN>2||n===2)&&f>=low&&f<=high
 })
 const r=t=>expm1(-3/8*log1p(-t/tc))
 const rm=r(duration/2)
 const endFrequency=duration===end?high:s.frequency*(1+r(duration))
 return {start,middle,duration,endFrequency,harmonics,clipped:end<span,tc,
   at(t,n){
     const k=.5*n,delta=t-start
     if(kind!=='chirp')return {f:s.frequency*k,g:k,clock:k*(t-middle),amp:1,ampSlope:0}
     const d=r(delta),ratio=1+d
     return {f:Math.min(high,s.frequency*ratio),g:ratio**(11/3),
       clock:8/3*tc*(d-rm),amp:ratio**(2/3),
       ampSlope:2/3*delta/(tc-delta)/(tau*s.frequency*duration)}
   }
 }
}

// Construct quadrature nodes separately on each live interval. Subdivide
// rapidly chirping tails geometrically and cut exactly at TDI exclusion bands.
function timesFor(id,track,seasonal,quality){
 const {start,duration,tc,endFrequency}=track
 const end=start+duration
 const cuts=[start,end]
 if(seasonal&&id==='tianqin'){
   for(let j=Math.floor(start/quarter)+1;j*quarter<end;j++)cuts.push(j*quarter)
 }
 if(Number.isFinite(tc)&&duration>0){
   for(let x=tc/2;x>tc-duration;x/=2)cuts.push(start+tc-x)
   const initial=track.at(start,2).f
   const step=c/(4*arms[id])
   // Refine either side of a null where the frequency derivative is steep.
   const guard=Math.asin(.001)/PI
   for(let j=1;(j-.33)*step<=endFrequency;j++)for(const sign of [-1,1])for(let k=1;k<=1024;k*=4){
     const f=step*(j+sign*k*guard)
     if(f>initial&&f<endFrequency)cuts.push(start-tc*expm1(8/3*log(initial/f)))
   }
 }
 cuts.sort((a,b)=>a-b)
 const list=[]
 let live=0
 for(let j=1;j<cuts.length;j++){
   const a=cuts[j-1],b=cuts[j]
   if(!(b>a)||seasonal&&id==='tianqin'&&Math.floor((a+b)/2/quarter)%2===1)continue
   live+=b-a
   const full=quality==='full'
   const orbitPanels=full?duration/(DAY/4):id==='tianqin'?duration/(1.51*DAY):duration/(15*DAY)
   const minPanels=full?128:Number.isFinite(tc)?30:id==='tianqin'?20:10
   const count=Math.max(1,ceil((b-a)/duration*Math.max(minPanels,orbitPanels)))
   const step=(b-a)/count
   const offset=step*sqrt(3/20)
   for(let k=0;k<count;k++){
     const t=a+(k+.5)*step
     list.push([t-offset,step*5/18],[t,step*4/9],[t+offset,step*5/18])
   }
 }
 return {list,live}
}

function nodes(id,n,track,grid,s,options,fraction,patternOnly=false){
 const L=arms[id],duration=track.duration
 const samples=[]
 let near=false
 const isReference=n===2&&(patternOnly||options.kind!=='chirp')
 for(const [t,dt] of grid.list){
   const {f,g,clock,amp,ampSlope}=patternOnly?
     {f:s.frequency,g:1,clock:t-track.middle,amp:1,ampSlope:0}:track.at(t,n)
   const {valid,reducedAe,reducedResponse}=budget(id,f,options)
   const w=tau*f,x=w*L/c,h=.5*x
   if(x>1&&abs(sin(2*x))<.03)near=true
   if(!valid&&!isReference)continue
   // A sky average of the polarization sum over two channels gives 2R_A.
   const pattern=isReference?dt*x*x/(8*reducedResponse):0
   const weight=valid&&!patternOnly?dt*fraction*(s.amplitude*amp*h)**2/reducedAe:0
   const commonR=valid?(1+x/Math.tan(x)+2*x/Math.tan(2*x))/(w*duration):0
   const commonI=-3.5*L/(c*duration)
   samples.push({w,x,h,delayR:cos(x),delayI:-sin(x),commonR,commonI,valid,
     t,g,clock,ampSlope,weight,position:orbit(id,t),pattern,antenna:0})
 }
 return {samples,near,valid:samples.some(r=>r.valid)}
}

// Eliminate the four complex-polarization quadratures within each harmonic
// AFTER adding all selected instruments. Leave a shared frequency and sky.
function project(F,R){
 const scales=[]
 for(let j=0;j<7;j++){
   if(!(F[j*8]>0))return false
   scales.push(sqrt(F[j*8]))
 }
 for(let j=0;j<7;j++)for(let k=j;k<7;k++)F[7*j+k]/=scales[j]*scales[k]
 for(let j=0;j<4;j++){
   if(F[j*8]<1e-10)return false
   for(let k=j+1;k<7;k++)for(let l=k;l<7;l++)F[k*7+l]-=F[j*7+k]*F[j*7+l]/F[j*8]
 }
 for(let j=4;j<7;j++)for(let k=j;k<7;k++)R[7*j+k]+=F[7*j+k]*scales[j]*scales[k]
 return true
}
function accumulator(){
 return {power:0,pattern:0,F:new Float64Array(49),R:new Float64Array(49),bad:false}
}
function finish(a,live,exposure,valid,short){
 const snr=live&&!valid?null:sqrt(a.power)
 const antenna=exposure>0?sqrt(a.pattern/exposure):null
 const status=!live?'off':!valid?'null':snr<8?'weak':short?'short':a.bad?'singular':'ok'
 for(let i=0;i<4;i++)a.R[8*i]=1
 return {snr,antenna,live,major:null,minor:null,angle:null,area:null,
    ...(status==='ok'?ellipse(a.R):{status})}
}

export function createSurvey(source={},plan={},settings={}){
 const s={...defaults,...source}
 const {seasonal=true}=plan
 const duty={...plan.duty},selected=Array.isArray(plan.selected)?[...new Set(plan.selected)]:plan.selected??IDS
 const days=inRange(plan.days??365.25,1,365.25,'days')
 const start=inRange(plan.start??0,0,YEAR,'start')
 const kind=settings.kind??'tone'
 if(!Object.hasOwn(presets,kind)||!Array.isArray(selected)||!selected.every(id=>IDS.includes(id)))throw RangeError('Invalid source or detector selection')
 const mass=inRange(settings.mass??26,.1,1000,'chirp mass')
 const ecc=inRange(settings.ecc??.25,0,.35,'eccentricity')
 const quality=settings.quality??'fast'
 if(!['fast','full'].includes(quality))throw RangeError('Invalid quality')
 const options={...settings,kind,mass,ecc,quality}
 const foreground=options.foreground??0
 inRange(s.frequency,low,high,'frequency')
 inRange(s.inclination,0,180,'inclination')
 inRange(s.amplitude,0,1,'amplitude')
 if(!Number.isFinite(s.psi))throw RangeError('Invalid polarization')
 const path=track(s,start,days,kind,mass,ecc)
 const durationDays=path.duration/DAY
 const info={kind,frequency:s.frequency,endFrequency:path.endFrequency,durationDays,
   clipped:path.clipped,harmonics:path.harmonics.length,maxHarmonic:8,mass,ecc,foreground,quality,warnings:[]}
 const warnings=new Set()
 if(foreground)warnings.add('foreground')
 if(path.clipped)warnings.add('clipped')
 if(durationDays<1)warnings.add('short')
 if(kind==='eccentric'&&ecc>0&&path.harmonics.length<8)warnings.add('harmonics')
 if(selected.includes('tianqin')&&s.frequency*path.harmonics[0]/2<.001)warnings.add('low')
 const arrays={},used=[]
 let totalLive=0
 for(const id of IDS){
   const fraction=inRange(duty[id]??1,0,1,'duty')
   const grid=timesFor(id,path,seasonal,quality)
   const live=fraction*grid.live/DAY
   const bands={}
   const keys=kind==='chirp'?[...path.harmonics,0]:path.harmonics
   let valid=false
   for(const n of keys){
     if(!live){bands[n]=[];continue}
     const u=nodes(id,n||2,path,grid,s,options,fraction,n===0)
     bands[n]=u.samples
     if(u.near&&selected.includes(id))warnings.add('null')
     if(n&&u.valid)valid=true
   }
   arrays[id]={live,bands,valid}
   if(selected.includes(id)){
     totalLive+=live
     if(valid)used.push(id)
   }
 }
 info.warnings=[...warnings]
 function point(lon=s.lon,lat=s.lat){
   if(!Number.isFinite(lon))throw RangeError('Invalid longitude')
   inRange(lat,-90,90,'latitude')
   const direction=basis({...s,lon,lat})
   const acc=Object.fromEntries(all.map(id=>[id,accumulator()]))
   const harmonics=kind==='chirp'?[...path.harmonics,0]:path.harmonics
   for(const n of harmonics){
     const b=kind==='eccentric'?{...direction,...harmonic(n,ecc,direction.hc)}:direction
     const network=acc.network
     network.F.fill(0)
     for(const id of IDS){
       const a=acc[id],samples=arrays[id].bands[n]
       if(!samples.length)continue
       const evaluate=receiver(id,b,path.duration,path.middle)
       a.F.fill(0)
       let power=0,pat=0
       for(const node of samples){
         power+=evaluate(node.t,node.weight,a.F,node)
         pat+=node.antenna
       }
       a.power+=power
       a.pattern+=pat*(duty[id]??1)/DAY
       if(selected.includes(id)){
         network.power+=power
         network.pattern+=pat*(duty[id]??1)/DAY
         for(let i=0;i<49;i++)network.F[i]+=a.F[i]
       }
       if(power>0&&!project(a.F,a.R))a.bad=true
     }
     if(network.F[0]>0&&!project(network.F,network.R))network.bad=true
   }
   const out={}
   for(const id of IDS){
     const {live,valid}=arrays[id]
     out[id]=finish(acc[id],live,live,valid,durationDays<1)
   }
   out.network={...finish(acc.network,totalLive,totalLive,!!used.length,durationDays<1),used:[...used]}
   return out
 }
 return {info,point}
}
