'use strict'
// Offline, no fixtures or external libraries. The independent check uses
// one-way links, Simpson integration, a real 12×12 inverse of the frequency
// covariance and finite differences of seven physical waveform parameters.
const assert=require('node:assert/strict')
const {PI,cos,sin,abs,hypot,sqrt}=Math,rad=PI/180
const near=(a,b,t=1e-10)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&
   abs(a-b)<=t*Math.max(abs(b),1e-12),a+' vs '+b)
const zeros=n=>Array.from({length:n},()=>new Float64Array(n))
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const fixture=[
 {lon:265,lat:-5.2,weight:.41},{lon:331,lat:48,weight:.12},
 {lon:220,lat:-33,weight:.15},{lon:155,lat:22,weight:.14},
 {lon:135,lat:-67,weight:.18}
]
function invert(matrix){
 const n=matrix.length,a=matrix.map(r=>r.slice()),g=zeros(n)
 for(let k=0;k<n;k++){
   g[k][k]=1
 }
 for(let j=0;j<n;j++){
   const p=a[j][j]
   assert(p>0)
   for(let i=0;i<n;i++){
     a[j][i]/=p;g[j][i]/=p
   }
   for(let i=0;i<n;i++)if(i!==j){
     const v=a[i][j]
     for(let h=0;h<n;h++){
       a[i][h]-=v*a[j][h];g[i][h]-=v*g[j][h]
     }
   }
 }
 return g
}

// Six one-way links per constellation. For the foreground, use unit
// linearly polarized waves at 0° and 45° instead of antenna tensors.
// For the target, hold the channel units at the reference frequency.
function oneWay(m,p,f,scales,s,tau,k=-1,delta=0){
 const a=s.lon*rad+(k===5?delta/cos(s.lat*rad):0)
 const b=s.lat*rad+(k===6?delta:0)
 const r=(s.psi||0)*rad+(k===2?delta:0),inc=(s.inclination||0)*rad+(k===1?delta:0)
 const F=f+(k===4?delta/(2*PI*tau.duration):0)
 const phase=(s.phase||0)*rad+(k===3?delta:0)+(k===4?delta*tau.offset/tau.duration:0)
 const dir=[cos(a)*cos(b),sin(a)*cos(b),sin(b)]
 const N=[-sin(b)*cos(a),-sin(b)*sin(a),cos(b)],E=[-sin(a),cos(a),0]
 const hp=s.foreground?1:(1+cos(inc)**2)/2,hc=s.foreground?0:cos(inc)
 const h0=(s.amplitude??1)*(k===0?Math.exp(delta):1)
 const response=new Float64Array(12)
 for(let d=0;d<3;d++){
   const L=m.arms[m.IDS[d]],x=2*PI*F*L/m.c,x0=2*PI*f*L/m.c
   const gain=h0*scales[d]*x/2*sin(x)*sin(2*x)/(sin(x0)*sin(2*x0))
   const R=[0,0,0],I=[0,0,0]
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){
     const u=p[d][j].map((x,l)=>(x-p[d][i][l])/L)
     const c1=dot(u,N)*cos(r)+dot(u,E)*sin(r),c2=dot(u,E)*cos(r)-dot(u,N)*sin(r)
     const z=x/2*(1+dot(u,dir)),scale=z===0?1:sin(z)/z
     const factor=(i===(j+1)%3?1:-1)*scale*gain
     const P=hp*(c1*c1-c2*c2),Q=2*hc*c1*c2
     for(let leg=0;leg<2;leg++){
       const arg=phase+2*PI*F*dot(dir,p[d][j])/m.c-z-leg*x+x0/2-3*(x-x0)
       const v=leg?i:j,sgn=leg?-factor:factor
       R[v]+=sgn*(P*cos(arg)+Q*sin(arg))
       I[v]+=sgn*(P*sin(arg)-Q*cos(arg))
     }
   }
   for(const [part,row] of [R,I].entries()){
     response[6*part+2*d]=(row[2]-row[0])/sqrt(2)
     response[6*part+2*d+1]=(row[0]+row[2]-2*row[1])/sqrt(6)
   }
 }
 return response
}
function reference(m,budget,nodes,s,plan,settings,snap){
 const T=plan.days*m.DAY,f=s.frequency,gram=zeros(7)
 const bs=m.IDS.map(id=>budget(id,f,settings))
 const scales=bs.map(b=>1/(sqrt(b.reducedResponse)*b.instrumentAsd))
 const count=512
 let power=0,worst=0
 for(let j=0;j<=count;j++){
   const t=plan.start+T*j/count,p=m.IDS.map(id=>m.orbit(id,t))
   const tau={offset:t-plan.start-T/2,duration:T}
   const cov=zeros(12)
   for(let i=0;i<12;i++)cov[i][i]=1
   for(const point of nodes)for(const psi of [0,45]){
     const h=oneWay(m,p,f,scales,{...point,psi,foreground:true,amplitude:bs[0].foregroundAsd},tau)
     for(let i=0;i<6;i++)for(let a=0;a<6;a++){
       const r=point.weight*(h[i]*h[a]+h[i+6]*h[a+6])
       const q=point.weight*(h[i+6]*h[a]-h[i]*h[a+6])
       cov[i][a]+=r;cov[i+6][a+6]+=r
       cov[i][a+6]-=q;cov[i+6][a]+=q
     }
   }
   if(j===count){
     for(let a=0;a<6;a++)for(let b=0;b<6;b++){
       const zz=sqrt(cov[a][a]*cov[b][b])
       const phase=snap.corrPhase[a][b],v=snap.corr[a][b]
       worst=Math.max(worst,hypot(v*cos(phase)-cov[a][b]/zz,v*sin(phase)-cov[a+6][b]/zz))
       near(snap.asd[a]/bs[a>>1].instrumentAsd,sqrt(cov[a][a]),1e-10)
     }
   }
   const inverse=invert(cov),dt=T*(j===0||j===count?1:j%2?4:2)/(3*count)
   const signal=oneWay(m,p,f,scales,s,tau)
   power+=dt*dot(signal,inverse.map(row=>dot(row,signal)))
   const dh=[1e-4,1e-4,1e-5,1e-4,1e-4,1e-6,1e-6].map((d,i)=>{
     const hi=oneWay(m,p,f,scales,s,tau,i,d),lo=oneWay(m,p,f,scales,s,tau,i,-d)
     return hi.map((x,j)=>(x-lo[j])/(2*d))
   })
   for(let i=0;i<7;i++){
     const v=inverse.map(row=>dot(row,dh[i]))
     for(let j=0;j<7;j++)gram[i][j]+=dt*dot(v,dh[j])
   }
 }
 const g=invert(gram)
 const x=g[5][5],y=g[6][6],z=g[5][6]
 return {snr:sqrt(power),area:2*PI*Math.LN10*sqrt(x*y-z*z)/rad**2,
   angle:(Math.atan2(2*z,x-y)*.5/rad+180)%180,worstComplexCoherence:worst}
}
module.exports={reference,fixture}
if(require.main===module)(async()=>{
 const m=await import('../static/network/model.mjs')
 const {evolution}=await import('../static/network/covariance33.mjs')
 const {budget,createSurvey}=await import('../static/network/science32.mjs')
 const s={...m.defaults,frequency:.0014,lon:136,lat:-30,amplitude:3e-21,psi:40,phase:31,inclination:68}
 const plan={start:13*m.DAY,days:90,seasonal:false},settings={steps:24,foreground:1,oms:{taiji:1.3},acc:{tianqin:.85}}
 const report={passed:false}
 const run=evolution(s,plan,settings,fixture),end=run.frames.at(-1)
 const ref=reference(m,budget,fixture,s,plan,settings,end)
 report.independent={coherenceAbs:ref.worstComplexCoherence,
   snrRelative:abs(end.network.snr/ref.snr-1),areaRelative:abs(end.network.area/ref.area-1),
   angleDeg:abs(end.network.angle-ref.angle)}
 assert(ref.worstComplexCoherence<1e-10)
 near(end.network.snr,ref.snr,1e-5)
 near(end.network.area,ref.area,1e-4)
 assert(report.independent.angleDeg<.002)
 assert(abs(end.network.snr/end.independent.snr-1)>.001)
 for(const frame of run.frames){
   for(let i=0;i<6;i++)for(let j=0;j<6;j++){
     const v=frame.corr[i][j]
     assert(v>=0&&v<=1&&Number.isFinite(v))
     near(v,frame.corr[j][i])
     near(frame.corrPhase[i][j],-frame.corrPhase[j][i])
   }
   near(hypot(...m.IDS.map(id=>frame[id].snr)),frame.independent.snr)
   assert(frame.network.snr<=frame.clean.snr*(1+1e-12))
 }
 const iso=[]
 for(const [z,w] of [[.1488743389816312,.2955242247147529],[.4333953941292472,.2692667193099963],
    [.6794095682990244,.2190863625159820],[.8650633666889845,.1494513491505806],[.9739065285171717,.0666713443086881]]){
   for(const sign of [-1,1])for(let j=0;j<24;j++)iso.push({lon:15*j,lat:sign*Math.asin(z)/rad,weight:w/48})
 }
 const isotropic=evolution(s,{days:7},{steps:2},iso).frames
 report.skyAverageError=Math.max(...isotropic.flatMap(x=>x.modulation.map(v=>abs(v-1))))
 assert(report.skyAverageError<1e-10)
 const p={days:365.25,duty:{taiji:.81,lisa:.79,tianqin:.97}}
 const full=evolution(s,p,settings,fixture)
 const extra=evolution(s,p,{...settings,diagnostics:true},fixture)
 assert.deepEqual(extra.frames,full.frames)
 assert(!full.highCadence)
 const {time,modulation,correlations}=extra.highCadence
 const stride=Math.ceil(p.days*8/settings.steps)
 assert.equal(time.length,settings.steps*stride+1)
 for(let i=0;i<time.length;i++){
   if(i)assert(time[i]>time[i-1]&&time[i]-time[i-1]<=.1250000001)
   assert(modulation[i].every(x=>Number.isFinite(x)&&x>=0))
   assert(correlations[i].every(x=>x>=0&&x<=1))
   if(i%stride===0){
     const frame=full.frames[i/stride]
     near(time[i],frame.day)
     assert.deepEqual(modulation[i],frame.modulation)
     assert.deepEqual(correlations[i],frame.correlations)
   }
 }
 const mid=evolution(s,{...p,start:time[12]*m.DAY,days:1},{...settings,steps:1},fixture).frames[0]
 assert.deepEqual(modulation[12],mid.modulation)
 assert.deepEqual(correlations[12],mid.correlations)
 report.diagnosticRows=time.length
 const last=full.frames.at(-1)
 near(last.tianqin.live,.97*365.25/2)
 assert(full.frames.every((x,j)=>x.active[2]===(Math.floor(j/6)%2===0)))
 for(const k of ['taiji','lisa','tianqin','network','clean','isotropic','independent']){
   let area=Infinity,snr=0
   for(const frame of full.frames){
     const d=frame[k]
     assert(d.snr>=snr-1e-12);snr=d.snr
     if(d.status==='ok'){
       assert(d.area<=area*(1+1e-9));area=d.area
       near(d.area,PI*d.major*d.minor)
       assert(d.angle>=0&&d.angle<180&&d.major>=d.minor)
     }else assert(d.area===null&&d.major===null&&d.minor===null&&d.angle===null)
   }
 }
 for(const [key,y] of [['isotropic',settings.foreground],['clean',0]]){
   const x=createSurvey(s,p,{...settings,foreground:y,quality:'full'}).point().network
   near(last[key].snr,x.snr,1e-6);near(last[key].area,x.area,1e-5)
   report[key]={snrRelative:abs(last[key].snr/x.snr-1),areaRelative:abs(last[key].area/x.area-1)}
 }
 const raw=evolution(s,p,{...settings,foreground:0}).frames.at(-1)
 assert(raw.modulation.every(v=>v===null))
 assert(raw.corrPhase[1][0]===null&&raw.corr[1][0]===0&&raw.corr[1][1]===1)
 for(const k of ['snr','area','angle']){
   near(raw.network[k],raw.independent[k])
   near(raw.network[k],last.clean[k])
 }
 const alone=evolution(s,{...plan,selected:['lisa']},settings,fixture).frames.at(-1)
 for(const k of ['snr','area','angle'])near(alone.network[k],alone.lisa[k])
 const gap=evolution(s,{days:11,start:93*m.DAY,selected:['tianqin']},settings,fixture).frames
 assert(gap.every(x=>x.network.status==='off'&&x.network.snr===0))
 const nulls=evolution({...s,frequency:m.c/(4*m.arms.taiji)},{days:1,selected:['taiji']},settings,fixture)
 assert(nulls.frames.at(-1).network.snr===null&&nulls.info.warnings.includes('null'))
 const weak=evolution({...s,amplitude:0},{days:1},settings,fixture)
 assert(weak.frames.at(-1).network.status==='weak')
 const short=evolution({...s,amplitude:1e-18},{days:1},settings,fixture)
 assert(short.frames[1].network.status==='short')
 // The network averages over actual live subsets, not a rescaling
 // of the inverse noise matrix by availability.
 const p1=.37,p2=.59
 const part=(a,b)=>evolution(s,{...plan,selected:['taiji','lisa'],duty:{taiji:a,lisa:b}},settings,fixture).frames.at(-1).network.snr**2
 near(part(p1,p2),p1*p2*part(1,1)+p1*(1-p2)*part(1,0)+(1-p1)*p2*part(0,1))
 assert.throws(()=>evolution(s,plan,settings,[]),RangeError)
 assert.throws(()=>evolution(s,plan,settings,[{lon:90,lat:0,weight:.4}]),RangeError)
 assert.throws(()=>evolution(s,{days:NaN},settings,fixture),RangeError)
 assert.throws(()=>evolution(s,plan,{steps:0},fixture),RangeError)
 assert.throws(()=>evolution({...s,frequency:-1},plan,settings,fixture),RangeError)
 assert.throws(()=>evolution(s,{duty:{taiji:-.2}},settings,fixture),RangeError)
 assert.throws(()=>evolution(s,plan,{kind:'chirp'},fixture),RangeError)
 // Integration fixture with the distributed DWD sample and angular rule.
 const {sourceFor,nodes}=await import('../static/network/population33.mjs')
 const dwd=sourceFor('sdss0651')
 assert(dwd)
 const run97=evolution(dwd,{},{steps:96,foreground:1,diagnostics:true},nodes)
 const example=run97.frames.at(-1)
 assert.equal(run97.highCadence.time.length,2977)
 near(example.network.snr,24.39472721157516,1e-7)
 near(example.independent.snr,21.800021828792946,1e-7)
 near(example.network.area,13.105522294010623,1e-6)
 near(example.network.area,PI*example.network.major*example.network.minor)
 assert.equal(run97.frames.find(x=>x.network.area!==null).day,49.4609375)
 assert(run97.highCadence.modulation.every(a=>a.every(n=>n>0&&Number.isFinite(n))))
 assert(Math.max(...run97.highCadence.correlations.flat())<1)
 report.catalog={id:'sdss0651',directions:nodes.length,snapshots:run97.highCadence.time.length,
   snr:example.network.snr,area:example.network.area,independentSNR:example.independent.snr}
 report.passed=true
 console.log(JSON.stringify(report))
})().catch(e=>{console.error(e);process.exitCode=1})
