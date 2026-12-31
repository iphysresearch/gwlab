'use strict'
const assert=require('node:assert/strict')
const result={passed:false,errors:[]}
function run(task){let r;while(!(r=task.next()).done){}return r.value}
const near=(x,y,t=1e-10)=>assert(Math.abs(x-y)<=t*Math.max(1,Math.abs(y)),x+' vs '+y)
const sum=a=>a.reduce((x,y)=>x+y,0)
const area=r=>r.regions[0][1].count*r.solid*(180/Math.PI)**2
;(async()=>{
 const {settings,instrument,simulate,design,infer,solve,calibration,proportion,targets}=await import('../static/network/joint-model.mjs')
 const {logMarginal}=await import('../static/network/bayes-model.mjs')
 const m=instrument(),signal=simulate(m,{}),r=run(solve({}))
 const [x,y,f]=m.axes
 assert.equal(r.voxel.length,48*48*97)
 for(const w of [r.voxel,...Object.values(r.projection),...r.marginals]){
   assert(w.every(p=>Number.isFinite(p)&&p>=0));near(sum(w),1)
 }
 for(const q of r.regions){
   for(const [i,u] of q.entries())assert(u.mass>=[.5,.9][i]&&u.mass-u.cut<[.5,.9][i]+1e-12)
 }
 // Compare the compressed heterodyne against the full complex design at each offset.
 const peak=r.voxel.reduce((x,y)=>Math.max(x,y),0)
 for(const [i,j] of [[12,21],[36,16],[24,25]]){
   let sky=0
   for(const [k,z] of f.points.entries()){
     const h=design(m,[x.points[i],y.points[j],z])
     const expected=logMarginal(h,signal.y,m.scale)
     const p=r.voxel[(j*x.n+i)*f.n+k]
     near(Math.log(p/peak),expected-r.peak)
     sky+=p
   }
   near(sky,r.projection[0][j*x.n+i])
 }
 const alt=instrument({seed:1,offset:-.25,noise:false})
 // Holding data fixed while changing simulation truth must give identical probabilities.
 assert.deepEqual(run(infer(alt,signal.y)).voxel,r.voxel)
 const fine=run(solve({fine:true}))
 near(area(r),area(fine),.02)
 near(r.intervals[2].mid,fine.intervals[2].mid,.0003)
 assert.equal(r.prediction.status,'ok')
 assert(Math.abs(r.prediction.cov[0][2])>1e-10)
 assert(Math.abs(r.prediction.cov[1][2])>1e-10)
 result.default={snr:signal.snr,median:r.intervals[2].mid,area:area(r),fisher:r.prediction.area}
 result.fine={median:fine.intervals[2].mid,area:area(fine)}
 result.snr={}
 for(const network of ['taiji','lisa','tianqin','solar','all']){
   const options={network},sim=instrument(options)
   result.snr[network]=simulate(sim,options).snr
 }
 assert(result.snr.all>result.snr.solar&&result.snr.solar>result.snr.lisa)
 result.noiseless=[]
 for(const offset of [-.285,.02,.215]){
   const q=run(solve({noise:false,offset}))
   near(q.intervals[2].mid,offset,.003)
   assert(q.recovered.freq<.9&&q.recovered.sky<.9&&q.recovered.joint<.9)
   result.noiseless.push([offset,q.intervals[2].mid])
 }
 const b=run(calibration({},4))
 assert.deepEqual(b,run(calibration({noise:false,offset:-.22},4)))
 assert.equal(new Set(b.trials.map(t=>t.seed)).size,4)
 for(const trial of b.trials){
   for(const key of ['sky','freq','joint'])assert(trial[key]>=0&&trial[key]<=1+1e-10)
   for(const [i,p] of trial.truth.entries())assert(!m.axes[i].points.includes(p))
 }
 assert(b.stats.every(({sky:q})=>q.lo<=q.p&&q.hi>=q.p))
 near(proportion(0,10).hi,.27753279986)
 assert.throws(()=>settings({source:'candidate'}))
 assert.throws(()=>settings({offset:.42}))
 assert.throws(()=>simulate(m,{source:'ztf1539'}),/outside prior/)
 assert.throws(()=>run(calibration({},0)))
 assert.throws(()=>run(infer(m,[1])))
 const weak=run(solve({source:'candidate',lon:359,lat:-6,frequency:.002,amplitude:1e-24,inclination:44}))
 assert.equal(weak.prediction.status,'weak')
 assert(weak.boundary)
 result.fields=[]
 for(const source of targets){
   const c=instrument({source}),s=simulate(c,{source})
   assert(c.axes.every((a,k)=>s.p[k]>a.lower&&s.p[k]<a.upper))
   result.fields.push({source,carrier:c.carrier,snr:s.snr})
 }
 result.passed=true
})().catch(e=>{result.errors.push(e.message);console.error(e.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(result)))
