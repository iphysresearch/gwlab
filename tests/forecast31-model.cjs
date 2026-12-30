'use strict'
// Run directly with Node. Compare to a separate implementation that uses
// one-way phasors, physical binary parameters, finite differences, Simpson
// quadrature and inversion of the complete 7x7 Fisher matrix.
const assert=require('node:assert/strict')
const {PI,sin,cos,abs,sqrt}=Math
const rad=PI/180
function near(x,y,tol=2e-11){
  assert(Number.isFinite(x)&&Number.isFinite(y)&&abs(x-y)<=tol*Math.max(abs(y),1e-13),x+' vs '+y)
}

function reference(source,plan,m,noise){
 const T=plan.days*m.DAY,mid=plan.start+T/2
 const gram=()=>Array.from({length:7},()=>Array(7).fill(0))
 const {frequency,amplitude,lon,lat,inclination,phase,psi}=source
 const result={},all=gram()
 let total=0
 for(const id of m.IDS){
   const L=m.arms[id],psd=noise(id,frequency).ae,F=gram()
   let power=0
   // Project each trial independently. Evaluate the returned one-way
   // signal from receiver phase and emission lag, then combine delays.
   function phasor({t,coords},k,h){
     const f=frequency+(k===4?h:0)/(2*PI*T)
     const a=lon*rad+(k===5?h/cos(lat*rad):0),b=lat*rad+(k===6?h:0)
     const w=2*PI*f,x=w*L/m.c,ci=cos(inclination*rad+(k===1?h:0))
     const psi0=psi*rad+(k===2?h:0),hp=(1+ci*ci)/2,hc=ci
     const phi=phase*rad+(k===3?h:0)+(k===4?h*(t-mid)/T:0)
     const gain=amplitude*(k===0?Math.exp(h):1)
     const dir=[cos(a)*cos(b),sin(a)*cos(b),sin(b)]
     const north=[-sin(b)*cos(a),-sin(b)*sin(a),cos(b)],east=[-sin(a),cos(a),0]
     const X=[0,0],Y=[0,0],Z=[0,0],vertices=[X,Y,Z]
     for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){
       let u=0,v=0,d=0,D=0
       for(let q=0;q<3;q++){
         const n=(coords[j][q]-coords[i][q])/L
         u+=n*(cos(psi0)*north[q]+sin(psi0)*east[q])
         v+=n*(cos(psi0)*east[q]-sin(psi0)*north[q])
         d+=n*dir[q]
         D+=dir[q]*coords[j][q]
       }
       const z=x*(1+d)/2
       const S=x/2*gain*(z===0?1:sin(z)/z)
       const P=hp*(u*u-v*v),C=hc*2*u*v
       const alpha=phi+w*D/m.c-z
       // In ABBA-BAAB each directed link occurs eight times across
       // the two Michelsons sharing this arm.
       const sign=i===(j+1)%3?1:-1
       for(let leg=0;leg<8;leg++){
         const weight=(leg===0||leg===1||leg===6||leg===7?1:-1)*sign*(leg%2?-1:1)
         const r=vertices[leg%2?i:j],angle=alpha-leg*x
         r[0]+=weight*S*(P*sin(angle)-C*cos(angle))
         r[1]-=weight*S*(P*cos(angle)+C*sin(angle))
       }
     }
     return [(Z[0]-X[0])/sqrt(2),(Z[1]-X[1])/sqrt(2),
       (X[0]-2*Y[0]+Z[0])/sqrt(6),(X[1]-2*Y[1]+Z[1])/sqrt(6)]
   }

   // This check starts on day zero and covers the first half-year.
   const count=2048,span=id==='tianqin'?T/2:T
   const steps=[1e-4,1e-4,1e-5,1e-4,1e-4,1e-6,1e-6]
   for(let j=0;j<=count;j++){
     const t=span*j/count,p={t,coords:m.orbit(id,t)}
     const weight=(j===0||j===count?1:j%2?4:2)*plan.duty[id]*span/count/3/psd
     const deriv=steps.map((step,k)=>{
       const a=phasor(p,k,step),b=phasor(p,k,-step)
       return a.map((x,q)=>(x-b[q])/(2*step))
     })
     for(const v of phasor(p,-1,0))power+=weight*v*v
     for(let i=0;i<7;i++)for(let k=0;k<7;k++){
       for(let q=0;q<4;q++)F[i][k]+=weight*deriv[i][q]*deriv[k][q]
     }
   }
   for(let i=0;i<7;i++)for(let k=0;k<7;k++)all[i][k]+=F[i][k]
   total+=power
   result[id]=invert(F,power)
 }
 result.network=invert(all,total)
 return result
}
function invert(F,power){
 const C=F.map((row,j)=>row.map((_,k)=>j===k?1:0))
 for(let i=0;i<7;i++){
   const pivot=F[i][i]
   for(let k=0;k<7;k++){F[i][k]/=pivot;C[i][k]/=pivot}
   for(let j=0;j<7;j++)if(j!==i){
     const v=F[j][i]
     for(let k=0;k<7;k++){F[j][k]-=v*F[i][k];C[j][k]-=v*C[i][k]}
   }
 }
 return {snr:sqrt(power),xx:C[5][5],xy:C[5][6],yy:C[6][6]}
}

module.exports=reference
if(require.main===module)(async()=>{
 const m=await import('../static/network/model.mjs')
 const {noise}=await import('../static/network/noise.mjs')
 const {forecast}=await import('../static/network/forecast.mjs')
 const {YEAR,DAY,IDS,defaults}=m
 const all=[...IDS,'network'],p=forecast(),day=YEAR/DAY
 const every=(d,v)=>Object.fromEntries(IDS.map(id=>[id,d[id]??v]))
 const report={passed:false,baseline:{},reference:{}}
 near(p.tianqin.live,day/2)
 near(p.network.live,day*2.5)
 assert.deepEqual(p.network.used,IDS)
 assert.equal(p.times[0],0);assert.equal(p.times.at(-1),YEAR)
 const half=forecast({amplitude:defaults.amplitude/2}),quarter=forecast({},{duty:every({},.25)})
 for(const id of all){
   const a=p[id]
   assert.equal(a.status,'ok')
   near(a.area,PI*a.major*a.minor)
   assert(a.major>=a.minor&&a.minor>0&&a.angle>=0&&a.angle<180)
   assert.equal(a.curve.length,p.times.length)
   for(const other of [half,quarter]){
     near(other[id].snr,a.snr/2)
     near(other[id].area,4*a.area)
   }
   report.baseline[id]=[a.snr,a.area]
 }
 for(let j=1;j<p.times.length;j++){
   assert(p.times[j]>p.times[j-1])
   for(const id of all)assert(p[id].curve[j]>=p[id].curve[j-1])
   near(p.network.curve[j],Math.hypot(...IDS.map(id=>p[id].curve[j])))
   if(Math.floor((p.times[j-1]+p.times[j])*2/YEAR)%2===1){
     assert.equal(p.tianqin.curve[j],p.tianqin.curve[j-1])
   }
 }
 const single=forecast({},{selected:['taiji','taiji']})
 near(single.network.snr,p.taiji.snr)
 near(single.network.area,p.taiji.area)
 const pair=forecast({},{selected:['lisa','tianqin']})
 near(pair.network.snr,Math.hypot(p.lisa.snr,p.tianqin.snr))
 assert(pair.network.area>=p.network.area&&pair.network.area<=p.lisa.area)
 const gap=forecast({},{start:92*DAY,days:10,selected:['tianqin']})
 assert.equal(gap.network.status,'off')
 assert.equal(gap.network.live,0)
 assert.equal(gap.tianqin.area,null)
 const split=forecast({},{start:YEAR/4-123,days:4,duty:{tianqin:.4}})
 near(split.tianqin.live,123*.4/DAY)
 assert(split.times.includes(YEAR/4))
 const on=forecast({},{seasonal:false,days:90})
 near(on.tianqin.live,90)
 const zero=forecast({},{duty:every({},0)})
 assert.equal(zero.network.snr,0);assert.equal(zero.network.status,'off')
 const atNull=forecast({frequency:m.c/(4*m.arms.taiji)},{selected:['taiji']})
 assert.equal(atNull.taiji.status,'null')
 assert.equal(atNull.taiji.snr,null)
 assert.equal(atNull.network.status,'null')
 near(atNull.network.live,day)
 assert(atNull.network.curve.every(v=>v===null))
 const mixed=forecast({frequency:m.c/(4*m.arms.taiji)})
 near(mixed.network.snr,Math.hypot(mixed.lisa.snr,mixed.tianqin.snr))
 assert.deepEqual(mixed.network.used,['lisa','tianqin'])
 const inPlane=forecast({lon:210.5,lat:0,amplitude:1e-20})
 assert.equal(inPlane.tianqin.status,'singular')
 assert.equal(inPlane.tianqin.area,null)
 assert.equal(inPlane.network.status,'ok')
 assert.equal(forecast({amplitude:0}).network.status,'weak')
 assert.equal(forecast({amplitude:1e-24}).network.area,null)
 assert.equal(forecast({},{days:1}).taiji.status,'broad')
 const pole=forecast({lat:90,lon:14,psi:45})
 assert.equal(pole.network.status,'ok')
 const otherPole=forecast({lat:90,lon:0,psi:31})
 near(otherPole.network.snr,pole.network.snr)
 near(otherPole.network.area,pole.network.area)
 assert.throws(()=>forecast({},{days:0}),RangeError)
 assert.throws(()=>forecast({},{duty:{taiji:1.1}}),RangeError)
 assert.throws(()=>forecast({frequency:NaN}),RangeError)
 for(const frequency of [.0001,.001,.003,.014,.071,.1]){
   const plan={start:13.37*DAY,days:210.7,selected:['taiji','lisa'],duty:{taiji:.83,lisa:.92}}
   const a=forecast({frequency},plan),b=forecast({frequency,phase:71},plan)
   assert.deepEqual(a,b)
   for(const id of all)assert(Number.isFinite(a[id].snr)&&a[id].snr>0)
 }
 const source={...defaults,frequency:.0079,amplitude:3e-21,phase:28,lon:51,lat:-21,psi:39,inclination:58}
 const plan={start:0,days:YEAR/2/DAY,duty:{taiji:.74,lisa:.91,tianqin:.84},seasonal:true}
 const model=forecast(source,plan),ref=reference(source,plan,m,noise)
 for(const id of all){
   const a=model[id],v=ref[id]
   assert.equal(a.status,'ok')
   const A=(a.major*rad)**2/(2*Math.LN10),B=(a.minor*rad)**2/(2*Math.LN10)
   const x=cos(a.angle*rad),y=sin(a.angle*rad)
   const error=Math.max(abs(A*x*x+B*y*y-v.xx),abs(A*y*y+B*x*x-v.yy),abs((A-B)*x*y-v.xy))/(v.xx+v.yy)
   near(a.snr,v.snr,2e-9)
   assert(error<1e-6,id+' covariance mismatch '+error)
   report.reference[id]={snrFraction:abs(a.snr/v.snr-1),covarianceOverTrace:error}
 }
 report.passed=true
 console.log(JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
