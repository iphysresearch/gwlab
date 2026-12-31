// Deterministic, paired challenge cases. Standard output is newline-delimited JSON.
// Shared seeds and repeated sky families preclude population-level efficiency claims.
import {choices,solve} from '../static/network/global-model.mjs'
const cases={
 mixed:{},independent:{mode:'free'},reference:{mode:'fixed'},crowded:{scene:'crowded',days:90},
 sparse:{scene:'sparse',days:180,background:2,tilt:1},instrumentOnly:{background:0},
 noise:{scene:'empty'},lowThreshold:{scene:'empty',threshold:5}
}
for(const [name,cfg] of Object.entries(cases)){
 for(const seed of choices.seed){
  const run=solve({...cfg,seed}),frame=run.frames.at(-1),{spectrum}=frame
  const count=frame.bands.flatMap(b=>b.components).length
  const matched=frame.bands.flatMap(b=>b.matches).length
  console.log(JSON.stringify({name,seed,days:run.days,mode:run.mode,threshold:run.threshold,
   injections:run.truth.flat().length,count,matched,A:spectrum.A,beta:spectrum.beta,scales:spectrum.scales,
   loss:spectrum.loss,initialLoss:run.frames[0].spectrum.loss,
   stop:frame.stop,maxGap:Math.max(...run.frames.map(f=>f.gap)),cycles:run.frames.length-1}))
 }
}
