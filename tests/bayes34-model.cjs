'use strict'
const assert=require('node:assert/strict')
;(async()=>{
 const get=n=>import('../static/network/'+n+'.mjs')
 const {skyPosterior,logMarginal,probability,coordinates}=await get('bayes-model')
 const {read}=await get('galaxy-io'),{chooseNodes}=await get('bands34')
 const close=(x,y,e=1e-8)=>assert(Math.abs(x-y)<e*Math.max(1,Math.abs(y)),x+' / '+y)
 // Compare marginal likelihood to direct real normal equations.
 const q=[.5,-.7,-.9,.6,.4,.2,.9,-1,-.6,.25,-.13,.4],y=[.03,-.82,1.4,.8,1.7,-.5]
 for(const scale of [.3,1,3]){
   const a=Array.from({length:4},(_,i)=>Array.from({length:5},(_,j)=>Number(i===j)/scale**2))
   for(let j=0;j<q.length;j+=4){
     const [x,y1,z,w]=q.slice(j,j+4)
     for(const v of [[x,-y1,z,-w,y[j/2]],[y1,x,w,z,y[j/2+1]]]){
       for(let i=0;i<4;i++)for(let l=0;l<5;l++)a[i][l]+=v[i]*v[l]
     }
   }
   let result=0
   for(let i=0;i<4;i++){
     const v=a[i][i]
     result+=.5*(a[i][4]**2/v-Math.log(v*scale**2))
     for(let j=i+1;j<4;j++)for(let k=i+1;k<5;k++)a[j][k]-=a[j][i]*a[i][k]/v
   }
   close(logMarginal(q,y,scale),result,1e-12)
 }
 const flat=probability([{logp:2,solid:3},{logp:2,solid:4}])
 close(flat.mass,1)
 const run=(args='',extra={})=>{
   const a=read(new URLSearchParams(args))
   const g=skyPosterior({...a,nodes:chooseNodes(a.s,a.settings),...extra})
   let step
   do{step=g.next()}while(!step.done)
   const p=step.value
   close(p.cells.reduce((s,c)=>s+c.solid,0),4*Math.PI)
   close(p.cells.reduce((s,c)=>s+c.prob,0),1)
   assert(p.p50.area<=p.p90.area&&p.p90.area<=41253&&p.p50.mass>=.5&&p.p90.mass>=.9)
   close(coordinates(p.center,0,0).b,a.s.lat*Math.PI/180)
   assert(p.cells.every(x=>Number.isFinite(x.logp)&&x.solid>0))
   return p
 }
 const p=run(),fine=run('',{fine:true})
 close(p.snr,26.48292979152,1e-6);close(p.fisher.area,9.65240585,1e-5)
 assert(p.stable&&fine.stable&&p.p90.area/p.fisher.area>1)
 close(p.p90.area,fine.p90.area,.015)
 const zero=run('',{noise:false}),repeat=run('',{noise:false,seed:223})
 close(zero.p90.area,repeat.p90.area);assert(zero.map.offset<.2)
 const changed=run('',{seed:223})
 close(p.fisher.area,changed.fisher.area);assert(Math.abs(changed.map.offset-p.map.offset)>.01)
 const weak=run('source=sdss1337')
 assert(weak.snr<8&&!weak.fisher.area)
 const solo=run('include=taiji')
 assert(solo.snr<p.snr&&solo.fisher.area>p.fisher.area)
 assert.throws(()=>run('include=tianqin&start=100&days=7'),/off/)
 assert.throws(()=>run('',{scale:0}),/inputs/)
 console.log(JSON.stringify({passed:true,standard:p.p90.area,fine:fine.p90.area,fisher:p.fisher.area,snr:p.snr,offset:p.map.offset,zero:zero.p90.area,solo:solo.p90.area,weak:weak.p90.area}))
})().catch(e=>{console.error(e);process.exitCode=1})
