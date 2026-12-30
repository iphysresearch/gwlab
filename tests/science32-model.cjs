'use strict'
// Offline validation of the sky survey. No browser or package dependencies.
const assert=require('node:assert/strict')
const reference=require('./forecast31-model.cjs')
const {PI,sin,cos,sqrt,hypot,abs}=Math,rad=PI/180
function near(x,y,tol=2e-11){
 assert(Number.isFinite(x)&&Number.isFinite(y)&&abs(x-y)<=tol*abs(y),x+' vs '+y)
}
const frac=(x,y)=>abs(x/y-1)

// Independently evaluated with mpmath (40 decimal places), e=.25, cos(i)=.5.
// First row is orbital frequency. The circular normalization uses row two.
const modes=[
 [-.06743722535863178,-.08998723839390373],
 [.5421394652863735,.4247803397116753],
 [.30477823442495927,.2413366299378703],
 [.13400882454869684,.10647910361792336],
 [.05380997402740158,.042828636202864236],
 [.02062506776275716,.016432737819767358],
 [.007687007913522277,.006128680250538736],
 [.0028120584709008037,.0022430797571916143]
]

// Independent one-way link construction. Six finite-arm phasors, then
// round trips, then A/E. Divide out the common TDI power at finite SNR.
// Simpson integration covers a half year with the first quarter live for TQ.
function independentSNR(s,plan,m,noise,kind){
 const a=s.lon*rad,b=s.lat*rad,r=s.psi*rad
 const dir=[cos(a)*cos(b),sin(a)*cos(b),sin(b)]
 const north=[-sin(b)*cos(a),-sin(b)*sin(a),cos(b)],east=[-sin(a),cos(a),0]
 const out={}
 const tc=5/(256*(PI*s.frequency)**(8/3)*(4.9254909476412675e-6*26)**(5/3))
 for(const id of m.IDS){
  const L=m.arms[id],count=1024,dt=plan.days*m.DAY/count/(id==='tianqin'?2:1)
  let total=0
  for(let j=0;j<=count;j++){
   const t=j*dt,coords=m.orbit(id,t)
   const chirp=kind==='chirp',ratio=chirp?(1-t/tc)**(-3/8):1
   const h0=s.amplitude*ratio**(2/3)
   for(const [k,[hp,hc]] of (chirp?[[.625,.5]]:modes).entries()){
    const f=s.frequency*(chirp?ratio:(k+1)/2),w=2*PI*f,x=w*L/m.c
    const R=[0,0,0],I=[0,0,0]
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){
     let d=0,D=0,u=0,v=0
     for(let q=0;q<3;q++){
      const arm=(coords[j][q]-coords[i][q])/L
      d+=arm*dir[q]
      D+=dir[q]*coords[j][q]
      u+=arm*(cos(r)*north[q]+sin(r)*east[q])
      v+=arm*(cos(r)*east[q]-sin(r)*north[q])
     }
     const z=x*(1+d)/2
     const mag=h0*x/2*(z===0?1:sin(z)/z)*(i===(j+1)%3?1:-1)
     const plus=mag*hp*(u*u-v*v),cross=mag*hc*2*u*v
     for(const k of [0,1]){
      const h=w*D/m.c-z-k*x,vertex=k?i:j,sign=k?-1:1
      R[vertex]+=sign*(plus*sin(h)-cross*cos(h))
      I[vertex]-=sign*(plus*cos(h)+cross*sin(h))
     }
    }
    // Sum of squared deviations from the vertex mean equals |A|²+|E|².
    const ae=arr=>arr.reduce((v,z)=>v+(z-(arr[0]+arr[1]+arr[2])/3)**2,0)
    total+=(j===0||j===count?1:j%2?4:2)*(ae(R)+ae(I))/noise(id,f).reducedAe
   }
  }
  out[id]=sqrt(total*dt/3*plan.duty[id])
 }
 out.network=hypot(...Object.values(out))
 return out
}

;(async()=>{
 const m=await import('../static/network/model.mjs')
 const {noise}=await import('../static/network/noise.mjs')
 const {forecast}=await import('../static/network/forecast.mjs')
 const {createSurvey,confusion,budget,presets,harmonic}=await import('../static/network/science32.mjs')
 const {IDS,YEAR,DAY,defaults}=m,all=[...IDS,'network']
 const report={passed:false,reference:{},skyMeanPower:{},comparison:{}}
 const full={quality:'full'},base=createSurvey({}, {}, full).point(),legacy=forecast()
 for(const id of all){
  near(base[id].snr,legacy[id].snr)
  near(base[id].area,legacy[id].area,5e-8)
  near(base[id].live,legacy[id].live)
 }
 for(const [n,mode] of modes.entries()){
  const {hp,hc}=harmonic(n+1,.25,.5)
  near(hp,mode[0]);near(hc,mode[1])
 }
 // 1.7 mHz, one-sided strain power per Hz. Independent high precision values.
 for(const [years,ref] of [[0,0],[.5,3.8356059512076254e-38],[1,4.986607487521284e-38],
                          [2,2.966401832200616e-38],[4,3.308553004650892e-39]]){
  near(confusion(.0017,years),ref)
  const a=budget('lisa',.0017,{foreground:years,oms:{lisa:1.5},acc:.5}),b=noise('lisa',.0017)
  near(a.asd,hypot(b.asdOms*1.5,b.asdAcc/2,sqrt(ref)))
  near(a.reducedAe,a.asd**2*b.reducedResponse)
 }
 // Integrate the squared antenna field over d sin(lat) d lon by GL10 x 24.
 const sky=createSurvey({},{days:63}),means=Object.fromEntries(all.map(k=>[k,0]))
 for(const [z,w] of [[.1488743389816312,.2955242247147529],[.4333953941292472,.2692667193099963],
    [.6794095682990244,.2190863625159820],[.8650633666889845,.1494513491505806],[.9739065285171717,.0666713443086881]]){
  for(const sign of [-1,1])for(let j=0;j<24;j++){
   const p=sky.point(15*j,sign*Math.asin(z)/rad)
   for(const id of all)means[id]+=p[id].antenna**2*w/48
  }
 }
 for(const id of all)near(means[id],1,1e-8)
 report.skyMeanPower=means
 const source={...defaults,frequency:.0017,lon:51,lat:-21,psi:39,phase:28,amplitude:3e-20,inclination:60}
 const plan={start:0,days:YEAR/2/DAY,duty:{taiji:.74,lisa:.91,tianqin:.84},seasonal:true}
 const options={...full,foreground:2,oms:{taiji:1.5},acc:.75}
 const ref=reference(source,plan,m,(id,f)=>({ae:noise(id,f).response*budget(id,f,options).asd**2}))
 const exact=createSurvey(source,plan,options).point()
 for(const id of all){
  const {snr,xx,yy,xy}=ref[id],area=2*PI*Math.LN10*sqrt(xx*yy-xy*xy)/rad**2
  near(exact[id].snr,snr,2e-9)
  near(exact[id].area,area,1e-5)
  report.reference[id]={snrFraction:frac(exact[id].snr,snr),areaFraction:frac(exact[id].area,area)}
 }
 for(const kind of Object.keys(presets)){
  const s={...source,...presets[kind]}
  const a=createSurvey(s,plan,{kind}),b=createSurvey(s,plan,{kind,...full})
  const A=a.point(),B=b.point(),ref=kind==='tone'?null:independentSNR(s,plan,m,noise,kind)
  const half=createSurvey(s,plan,{kind,acc:2,oms:2}).point()
  const one=createSurvey(s,{...plan,selected:['taiji','taiji']},{kind}).point()
  near(one.network.snr,A.taiji.snr)
  near(one.network.area,A.taiji.area,1e-7)
  near(A.network.snr,hypot(...IDS.map(id=>A[id].snr)))
  if(kind==='chirp'){
   const ratio=b.info.endFrequency/s.frequency
   assert(ratio>1&&ratio<1.2)
   const tc=5/256*(4.9254909476412675e-6*s.mass)**(-5/3)*(PI*s.frequency)**(-8/3)
   near(tc*(1-ratio**(-8/3)),plan.days*DAY)
  }
  if(kind==='eccentric')assert.equal(b.info.harmonics,8)
  const values={}
  for(const id of all){
   near(A[id].snr,B[id].snr,5e-4)
   near(A[id].antenna,B[id].antenna,1e-5)
   if(A[id].area)near(A[id].area,B[id].area,.006)
   near(A[id].snr/2,half[id].snr)
   near(A[id].antenna,half[id].antenna)
   if(ref)near(B[id].snr,ref[id],3e-8)
   values[id]={snr:B[id].snr,area:B[id].area,antenna:B[id].antenna,independentSnrFraction:ref&&frac(B[id].snr,ref[id])}
  }
  report.comparison[kind]=values
 }
 const fast=createSurvey().point()
 const circular=createSurvey({},{},{kind:'eccentric',ecc:0}).point()
 const filtered=createSurvey({},{},{foreground:1}).point()
 const other=createSurvey({psi:95,inclination:32,amplitude:1e-23}).point()
 for(const id of all){
  near(circular[id].snr,fast[id].snr)
  near(circular[id].area,fast[id].area)
  near(other[id].antenna,fast[id].antenna)
  assert(filtered[id].snr<fast[id].snr)
 }
 const empty=createSurvey({frequency:.1},{},{kind:'chirp'})
 assert.equal(empty.info.durationDays,0)
 assert.equal(empty.point().network.status,'off')
 const clipped=createSurvey({frequency:.09,amplitude:1e-17},{},{kind:'chirp',mass:1000})
 assert(clipped.info.clipped&&clipped.info.endFrequency===.1)
 assert.equal(clipped.point().network.status,'short')
 const gap=createSurvey({},{start:92*DAY,days:10,selected:['tianqin']}).point()
 assert.equal(gap.network.status,'off')
 const lost=createSurvey({frequency:m.c/(4*m.arms.taiji)},{selected:['taiji']}).point()
 assert.equal(lost.network.status,'null')
 assert.equal(lost.network.area,null)
 const weak=createSurvey({amplitude:1e-25}).point()
 assert.equal(weak.network.status,'weak');assert.equal(weak.network.area,null)
 const pole=createSurvey().point(14,90)
 assert.equal(pole.network.status,'ok')
 assert.equal(createSurvey().point(210.5,0).tianqin.area,null)
 assert.throws(()=>createSurvey({frequency:1}),RangeError)
 assert.throws(()=>createSurvey({}, {},{ecc:.36}),RangeError)
 assert.throws(()=>createSurvey({}, {},{foreground:3}),RangeError)
 assert.throws(()=>createSurvey({}, {},{acc:0,oms:0}),RangeError)
 assert.throws(()=>createSurvey({}, {},{kind:'unknown'}),RangeError)
 report.passed=true
 console.log(JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
