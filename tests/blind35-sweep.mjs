// Optional deterministic stress test, independent of Playwright and the website.
// Run from the repository root. stdout is JSON, stderr is a compact summary.
// See static/network/blind.md for the matching rule and simulation limits.
import {choices,experiment,separation} from '../static/network/blind-model.mjs'

const scenarios=[
 {},{count:0},{days:180},{days:90},{days:90,spacing:.25},
 {count:5},{mode:'fixed'},{background:0},{background:2},{threshold:5,count:0}
]
const records=[]
for(const scenario of scenarios){
 const group=[]
 for(const seed of choices.seed){
  const input={...scenario,seed},r=experiment(input),last=r.frames.at(-1)
  const matches=last.pairs.map(([i,j])=>{
   const p=last.components[i],q=r.truth[j]
   return {fit:i+1,injected:j+1,df_nHz:(p.f-q.f)/r.T*1e9,sky_deg:separation(p,q),relative_h0:p.h0/q.h0-1}
  })
  const record={input,config:r.config,fit:last.components.length,paired:matches.length,matches,
    unpaired:last.components.length-matches.length,missed:r.truth.length-matches.length,
    alpha:r.frames.map(x=>x.alpha),rms:last.rms,peak:last.peak?.snr,stop:last.stop,
    gap:Math.max(...r.frames.map(x=>x.gap)),mismatch:last.mismatch}
  group.push(record)
  records.push(record)
 }
 const sum=k=>group.reduce((s,r)=>s+r[k],0)
 console.error(JSON.stringify({scenario,runs:group.length,injected:sum('paired')+sum('missed'),
   paired:sum('paired'),missed:sum('missed'),unpaired:sum('unpaired')}))
}
console.log(JSON.stringify(records,null,2))
