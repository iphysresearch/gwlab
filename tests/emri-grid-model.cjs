'use strict'
// Cross-check complex h across six radial cycles with independent angular
// evaluations, using both frequency signs and twice the geodesic sampling.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
async function validate(wide,reference){
 const {surrogate,parseModes,gridSHA,wideSHA}=await import('../static/emri/modes.mjs')
 const {geodesic}=await import('../static/emri/model.mjs')
 const {teukModes,teukSeries}=await import('../static/emri/kerr.mjs')
 const bytes=fs.readFileSync(wide?'static/emri/kerr-wide.bin':'static/emri/kerr-modes.bin')
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),wide?wideSHA:gridSHA)
 const solve=surrogate(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),wide)
 const results=[]
 for(const {a,p,e,plus,cross,higherRelativeRMS} of reference.snapshots){
  const o=geodesic(p,e,1024,a),model=solve(o)
  assert.equal(model.modes.length,318)
  let err=0,norm=0,worst=0
  for(const [i,angle] of reference.inclinations.entries()){
   let num=0,den=0
   const n=plus[i].length
   const z=teukSeries(teukModes(model,angle),0,6*o.period/(n-1),n,1)
   for(let j=0;j<n;j++){
    num+=(z.plus[j]-plus[i][j])**2+(z.cross[j]-cross[i][j])**2
    den+=plus[i][j]**2+cross[i][j]**2
   }
   err+=num;norm+=den;worst=Math.max(worst,Math.sqrt(num/den))
  }
  results.push({a,p,e,rms:Math.sqrt(err/norm),worst,higherRelativeRMS})
 }
 assert.throws(()=>solve(geodesic(wide?26:11,.23,1024,.45)),RangeError)
 assert.throws(()=>surrogate(new ArrayBuffer(11)))
 assert.throws(()=>parseModes('{"a":0.7}'))
 const rms=Math.max(...results.map(x=>x.rms)),worst=Math.max(...results.map(x=>x.worst))
 assert(worst<(wide ? .022 : .00065))
 return {rms,worst,results}
}
;(async()=>{
 const {parseModes}=await import('../static/emri/modes.mjs')
 const retro=JSON.parse(fs.readFileSync('tests/emri-retro.json'))
 assert.equal(parseModes(JSON.stringify(retro)).a,-.355)
 for(const mutate of [
   r=>r.modes[1]=r.modes[0], r=>r.modes[0][3][0]=null,
   r=>r.a=.9,r=>r.omega[0]*=1.0001,r=>r.modes[0][4][1]+=.001,
   r=>r.e=.7, r=>r.p=6, r=>r.code='unknown'
 ]){
  const bad=structuredClone(retro);mutate(bad)
  assert.throws(()=>parseModes(JSON.stringify(bad)))
 }
 if(process.argv[2]){
  console.log(JSON.stringify(await validate(process.argv[3]==='--wide',JSON.parse(fs.readFileSync(process.argv[2])))))
 }else{
  const fine=await validate(false,require('./emri-grid-reference.json'))
  const extended=await validate(true,require('./emri-wide-reference.json'))
  console.log(JSON.stringify({fine,extended,passed:true}))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
