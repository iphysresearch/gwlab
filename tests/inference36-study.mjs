// Offline study. Run from the repository root. No observational files needed.
import {simulate,instrument,challenge} from '../static/network/blind-model.mjs'
import {sampleMixture} from '../static/network/inference-model.mjs'
const rows=[]
for(const [cfg,steps,seed] of [[{},512,36],[{},2048,36],[{},8000,36],[{},2048,147],[{days:90,count:2,seed:106},512,36],[{days:90,spacing:.25},512,36],[{days:90,spacing:.25},2048,36],[{count:0},512,36]]){
 const m=instrument(cfg.days||365.25)
 const {data,truth}=simulate(m,cfg),file=challenge({T:m.T,data})
 let step
 const it=sampleMixture(file,{steps,seed})
 while(!(step=it.next()).done){}
 const {summary:s,stats}=step.value
 const offsets=truth.slice().sort((x,y)=>x.f-y.f).map(x=>x.f/m.T*1e9)
 const within=offsets.length===s.k?offsets.map((f,j)=>s.source[j].f[0]<=f&&s.source[j].f[2]>=f):null
 const maxOffset=within?.length?Math.max(...offsets.map((f,j)=>Math.abs(s.source[j].f[1]-f))):null
 const row={data:cfg,steps,seed,truth:truth.length,byRank90:within,maxOffset_nHz:maxOffset,summary:s,stats}
 rows.push(row)
 console.error(JSON.stringify({steps,seed,truth:row.truth,k:s.k,offset:maxOffset,counts:s.count,rhat:s.logLike.rhat}))
}
console.log(JSON.stringify(rows))
