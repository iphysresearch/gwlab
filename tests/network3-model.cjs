'use strict'
// Static data only. The reference is generated separately using mpmath.
const assert=require('node:assert/strict')
const cases=require('./network3-reference.json')
const norm=a=>Math.hypot(...a)
const sub=(a,b)=>a.map((x,j)=>x-b[j])
const dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0)
const unit=a=>a.map(x=>x/norm(a))
const cross=(a,b)=>a.map((_,j)=>a[(j+1)%3]*b[(j+2)%3]-a[(j+2)%3]*b[(j+1)%3])
const near=(actual,expected,limit)=>assert(Math.abs(actual-expected)<=limit,
 `${actual} vs ${expected} (limit ${limit})`)
;(async()=>{
 const m=await import('../static/network/model.mjs')
 const {IDS,AU,DAY,YEAR,c,orbit,earth,arms,defaults,direction,snapshot,series,readouts}=m
 const checks={data:cases.length*IDS.length,links:0,samples:0,armErrorM:0,closureSeconds:0,
   referenceTauSeconds:0,referenceErrorOverAmplitude:0,referenceMaxRelative:0,
   maxAETError:0,maxWindowJump:0}
 assert.equal(YEAR,31557600)
 assert.deepEqual(arms,{taiji:3e9,lisa:2.5e9,tianqin:Math.sqrt(3)*1e8})
 assert.equal(new Set(readouts).size,12)
 assert.throws(()=>orbit('other',0),RangeError)
 assert.throws(()=>series(IDS[0],defaults,0,0,2),RangeError)
 for(const source of [{lat:95},{amplitude:-1},{inclination:-2},{frequency:0},{phase:NaN}])
   assert.throws(()=>snapshot(IDS[0],source,10),RangeError)
 near(m.tqPeriod/DAY,3.642480521475707,1e-13)
 for(const id of IDS){
   const center=t=>orbit(id,t).reduce((a,r)=>r.map((z,j)=>a[j]+z/3),[0,0,0])
   const tilted=id==='tianqin'?direction({lon:120.5,lat:-4.7}):null
   for(let i=0;i<=365;i++){
     const t=YEAR*i/365,alpha=2*Math.PI*t/YEAR+(id==='tianqin'?0:id==='taiji'?1:-1)*Math.PI/9
     const g=center(t)
     const expect=[AU*Math.cos(alpha),AU*Math.sin(alpha),0]
     near(norm(sub(g,expect)),0,0.002)
     if(tilted)near(norm(sub(g,earth(t))),0,0.0002)
     const p=orbit(id,t),n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])))
     near(norm(sub(n,tilted||[-Math.sqrt(.75)*Math.cos(alpha),-Math.sqrt(.75)*Math.sin(alpha),.5])),0,1e-11)
     const r=snapshot(id,defaults,t)
     near(r.delay,-dot(g,direction(defaults))/c,1e-11)
     for(const [k,d] of Object.entries(r.tau)){
       const i=+k[0]-1,j=+k[1]-1
       const l=norm(sub(p[i],p[j]))
       checks.armErrorM=Math.max(checks.armErrorM,Math.abs(l-arms[id]))
       const closure=d-norm(sub(p[j],orbit(id,t-d)[i]))/c
       checks.closureSeconds=Math.max(checks.closureSeconds,Math.abs(closure))
       checks.links++
     }
   }
   // The independently generated transfer data use four epochs, widely
   // separated frequencies, both signs of cos(i) and the TianQin pole.
   for(const {time,source,results} of cases){
     const r=snapshot(id,source,time)
     assert.deepEqual(r.position,orbit(id,time))
     for(const k of readouts){
       const y=results[id][k],d=Math.abs(r[k]-y)
       checks.referenceErrorOverAmplitude=Math.max(checks.referenceErrorOverAmplitude,d/source.amplitude)
       checks.referenceMaxRelative=Math.max(checks.referenceMaxRelative,d/Math.abs(y))
       near(r[k],y,source.amplitude*3e-12)
       if(k.length===2){
         const tau=results[id]['tau'+k]
         checks.referenceTauSeconds=Math.max(checks.referenceTauSeconds,Math.abs(tau-r.tau[k]))
         near(r.tau[k],tau,2e-13)
       }
     }
   }
   const t=140*DAY+0.125,S=series(id,defaults,t,1.25,721)
   const half=series(id,{amplitude:defaults.amplitude/2},t,1.25,721)
   const Q=series(id,defaults,t+1.25*360,1.25,361)
   const rot=series(id,{psi:defaults.psi+90},t,1.25,721)
   for(let i=0;i<S.time.length;i++){
     const sq=key=>S[key][i]**2
     const before=sq('X')+sq('Y')+sq('Z'),after=sq('A')+sq('E')+sq('T')
     checks.maxAETError=Math.max(checks.maxAETError,Math.abs(after/before-1))
     for(const k of readouts){
       near(S[k][i],2*half[k][i],0)
       near(S[k][i],-rot[k][i],1e-34)
       if(i>=360)checks.maxWindowJump=Math.max(checks.maxWindowJump,Math.abs(S[k][i]-Q[k][i-360]))
     }
     checks.samples++
   }
   const g=snapshot(id,defaults,t)
   for(const k of [...readouts,'plus','cross','delay'])near(S[k][0],g[k],0)
   // A wave traveling along an optical link has a removable singularity
   // in a difference-of-endpoints representation. Test this limit directly.
   const k=unit(sub(g.position[1],orbit(id,t-g.tau['12'])[0]))
   const aligned=snapshot(id,{lon:Math.atan2(-k[1],-k[0])*180/Math.PI,
     lat:Math.asin(-k[2])*180/Math.PI},t)
   for(const ch of readouts)assert(Number.isFinite(aligned[ch]))
   near(aligned['12'],0,1e-33)
 }
 assert(checks.armErrorM<0.001 && checks.closureSeconds<3e-12)
 assert(checks.maxAETError<2e-14 && checks.maxWindowJump===0)
 const epoch=IDS.map(id=>snapshot(id,defaults,0))
 for(const r of epoch){
   assert.equal(r.plus,epoch[0].plus);assert.equal(r.cross,epoch[0].cross)
 }
 assert.notEqual(epoch[0].delay,epoch[1].delay)
 assert.notEqual(epoch[1].delay,epoch[2].delay)
 console.log(JSON.stringify({...checks,passed:true},null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
