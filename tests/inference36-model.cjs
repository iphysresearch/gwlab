// Independent real-valued amplitude normal equations, trans-dimensional tests.
const assert=require('node:assert/strict')
const near=(x,y,t=1e-7)=>assert(Math.abs(x-y)<t,JSON.stringify({x,y,t}))
;(async()=>{
 const b=await import('../static/network/blind-model.mjs'),i=await import('../static/network/inference-model.mjs')
 const m=b.instrument(365.25),a=b.simulate(m,{seed:71}),file=b.challenge({T:m.T,data:a.data})
 const solve=it=>{let x;while(!(x=it.next()).done){}return x.value}
 const saved=JSON.stringify(file)
 const u=a.truth.map(t=>[t.l/(2*Math.PI),.5+.5*Math.sin(t.b),.5+.5*t.f/m.bound])
 const dot=(x,y)=>x.reduce((s,v,k)=>s+v*y[k],0)
 const results=[]
 for(const [alpha,scale,k] of [[0,1,0],[.75,.5,1],[1,1,4],[2,2,3]]){
  const q=i.likelihood(m,a.data,scale)(u.slice(0,k),alpha)
  const w=b.factor(m,alpha),z=w.whiten(a.data)
  const H=a.truth.slice(0,k).flatMap(t=>b.template(m,t).flatMap(x=>{
   const y=w.whiten(x)
   return [y,y.map((_,j)=>j%2?y[j-1]:-y[j+1])]
  }))
  const G=H.map((v,j)=>H.map((h,l)=>dot(v,h)+Number(j===l)/scale**2))
  const x=H.map(v=>dot(v,z)),rhs=x.slice()
  let det=0
  for(let j=0;j<G.length;j++){
   det+=Math.log(G[j][j])
   for(let l=j+1;l<G.length;l++){
    const c=G[l][j]/G[j][j]
    for(let h=j;h<G.length;h++)G[l][h]-=c*G[j][h]
    x[l]-=c*x[j]
   }
  }
  for(let j=x.length-1;j>=0;j--){
   for(let l=j+1;l<x.length;l++)x[j]-=G[j][l]*x[l]
   x[j]/=G[j][j]
   near(x[j],q.amplitudes().flat()[j])
  }
  const ref=.5*(dot(x,rhs)-dot(z,z)-det)-w.logDet-H.length*Math.log(scale)
  near(q.logLike,ref)
  results.push({alpha,scale,k,error:Math.abs(ref-q.logLike)})
 }
 assert.throws(()=>solve(i.sampleMixture({...file,truth:[]})))
 assert.throws(()=>i.settings({maxK:8}))
 const trial=solve(i.sampleMixture(file,{steps:96}))
 const again=solve(i.sampleMixture(JSON.parse(saved),{steps:96}))
 assert.deepEqual(again,trial)
 assert.equal(saved,JSON.stringify(file))
 assert.equal(trial.summary.k,4)
 assert.equal(trial.summary.n,144)
 assert.equal(trial.chains[0].length,72)
 for(const s of trial.chains.flat()){
  assert(Number.isFinite(s.logLike)&&s.sources.length===s.k)
  assert(i.alphas.includes(s.alpha))
  for(const [j,p] of s.sources.entries()){
   assert(p.lon>=0&&p.lon<360&&Math.abs(p.lat)<=90&&Math.abs(p.f_nHz)<=1000&&p.h0>=0)
   if(j>0)assert(p.f_nHz>=s.sources[j-1].f_nHz)
  }
 }
 const z=b.simulate(m,{count:0}),none=solve(i.sampleMixture(b.challenge({T:m.T,data:z.data}),{steps:80,noise:'fixed'}))
 assert.equal(none.summary.k,0)
 assert(none.chains.flat().every(t=>t.alpha===1))
 for(let k=0;k<7;k++)near(Math.exp(i.logBirth(k,3,1.25))*1.25,3/(k+1))
 const groups=i.regions([{lon:359,lat:0,f_nHz:1},{lon:1,lat:0,f_nHz:1},{lon:180,lat:0,f_nHz:1}],m.T)
 assert.equal(groups.length,2)
 near(groups[0].p,2/3)
 console.log(JSON.stringify({passed:true,results,k:trial.summary.k,n:trial.summary.n,noiseK:none.summary.k}))
})().catch(e=>{console.error(e);process.exitCode=1})
