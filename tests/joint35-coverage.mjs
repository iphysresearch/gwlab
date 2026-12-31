// Optional offline run. Redirect stdout to retain every injection and diagnostic.
// node tests/joint35-coverage.mjs > coverage.json
import {calibration,coverage,defaults} from '../static/network/joint-model.mjs'
import assert from 'node:assert/strict'
const run={config:defaults}
for(const [name,n,fine] of [['standard',256,false],['fine',64,true]]){
 const gen=calibration({...defaults,fine},n)
 let x
 while(!(x=gen.next()).done)if(!(x.value.done%32))console.error(name,x.value.done)
 run[name]=x.value
 const samples=x.value.trials
 assert.equal(new Set(samples.map(r=>r.seed)).size,n)
 for(const trial of samples)for(const k of ['sky','freq','joint'])assert(trial[k]>=0&&trial[k]<=1)
 run[name].warnings={coarse:samples.filter(t=>t.coarse).length,boundary:samples.filter(t=>t.boundary).length}
}
for(let i=0;i<run.fine.trials.length;i++){
 for(const key of ['seed','truth','amplitudes','snr'])assert.deepEqual(run.fine.trials[i][key],run.standard.trials[i][key])
}
run.pairedStandard=coverage(run.standard.trials.slice(0,run.fine.trials.length))
const summary=[]
for(const name of ['standard','pairedStandard','fine']){
 for(const row of (run[name].stats||run[name]).filter(r=>[.5,.9].includes(r.level))){
   const counts=k=>row[k].k+'/'+row[k].n
   summary.push({name,level:row.level,sky:counts('sky'),frequency:counts('freq'),joint:counts('joint')})
 }
}
console.error(summary)
console.log(JSON.stringify(run))
