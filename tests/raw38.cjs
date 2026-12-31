// Browser regression uses only generated observations. The two tiny HDF5
// templates contain zero-filled contiguous datasets (h5py). Populate their
// byte offsets at runtime with reproducible sinusoids and seeded noise.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const inflate=require('node:zlib').inflateSync
const engine=process.env.BROWSER||'chromium',base=process.argv[2].replace(/\/?$/,'/'),out=process.argv[3]
const report={passed:false,engine,errors:[],layouts:[]}
const layouts={"taiji":{"t":1072,"xyz":68240,"gb":265120,"bytes":"eNrt1LFuE0EQANDdOzsctpDizqK6MmUKF3RJpBi5giikCFQEgRAFXYqUlNClpEzJp/A5/IHx3e5GsRGREE0kv2dZ45md25P25vxtcfz8yejpKHSaJgzCbrhrmd2MH63lZf1tjjHHrzn+qEo99mvTXJ/k/Tf7zk7n8657uaHc59dOukMT2EaL+dFJF89zXqb0Z7Xe9/7i8uLuPC7+874xDNNeseRpkmPMhTasxXq13q1M2oM8q4dhNg6zZZ3Wh6tqt15VVUzznPar4/4gbLxL628UAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPByx/4Qwzfkk7PbxfBD7eLWT4tnpfN51LzeUfZ41qa9xpFtpMT866ecm522O3/P8FJefPn/o+16/6fOP78oc5jn6x/u+evHyuJvgMnf7eW7LfptzzH3nWOe3P4Qvj+8/r/J/cT0a3NtXnktbb8v/6TDNXiz5XopVKtweQ35B/syn/aWT9iCf3WGYjcNsmRuHq2q3XlVpwyY/iTpej8oTWz/qK8MNAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwIMRw3D17X/kfC/FKhXq0tiGv+TT/tJJexCavnIYZuMwW+bG4ararVdV2rBZ9ffXxZvxIGzs2bvyUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4MH4D8X5VBA=="},"lisa":{"t":1152,"generation":264928,"bytes":"eNrt17FOFEEYAODdvUXPI8Q7QwixukewoLDjSDg9GiBIgTYYJSoNJIKJJSW+gY9A6WNQ8giWlpZ05+3urLiLCF4wkfB9V/zM7OzO3Z9/Z4ZPg8UnU62HrSjTbEZp1I5+NQxmZ9NKu7z+MsQ4xMMQj5KyP86vzYb+Tnh+fdz6Wr+fjR7WlPP07hbzNyNuo0F/YTWLG6Fd1tNxUh23+2ovj9s7e/vvP5zVZW/MeePRG5E9YzUu28XMcRw6ulElNqLTfPxMWnTtX3GeTnc+1HYvmpuM5oaNs9/aHOPe5+Fae4x7X9Ry/Df3Tox6st+fJElcfPfiKY34IC3vS5UzAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAHcf6JotnQ7kTtPB6laR6P7xRxfa3fz0YPa8rnHDaLcU0pvZUG/YXVLG6EdllP30L9lPa3tvP4enfnzfbbKK+9TG/MeZ8tryzGURKqdjRfKw11XWhPFu1HU9X6PEir4+r1ftvU89ierubncWhvzFTz2G2o/ep6OlHkLC7bzUoeG6M3I/u7050PV3rR3GQ0Nwx5nBj1ZteTJImLPBdvUiP+2vr9Cvv5BmTldP6ifab+fl62z7xr22fsM2f7TLlerU5V1+36/jL4R+ekkzDv9/tXq98vHfWrfs+fk9rtav2uLy5tPu0v99cW1pdWlq/rnBT/rLujqer+Xq9jrpbHk3vy9X+dk5rTN/ecNN27aJ+pn78v22dOZuwz9pnz56SPM9X1amt/M/+X/LrOSfX18fSB9XEcPwBuNbUm"}}
function example(kind,start=0,generation=1.5){
 const n=8192,layout=layouts[kind],buffer=inflate(Buffer.from(layout.bytes,'base64'))
 let seed=3838
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32-.5)*2e-20
 const put=(name,k,v)=>buffer.writeDoubleLE(v,layout[name]+8*k)
 if(kind==='lisa')put('generation',0,generation)
 for(let i=0;i<n;i++){
  const t=start+5*i
  put('t',kind==='lisa'?4*i:i,t)
  for(let j=0;j<3;j++){
   const a=1e-21*Math.sin(2*Math.PI*.003*t+2*j),y=a+noise()
   if(kind==='lisa')put('t',4*i+j+1,y)
   else {put('xyz',j*n+i,y);put('gb',j*n+i,a)}
  }
 }
 return {name:'synthetic-'+kind+'.h5',mimeType:'application/octet-stream',buffer}
}
;(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true})
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  report.version=b.version()
  const p=await b.newPage({locale:'zh-CN',serviceWorkers:'block',viewport:{width:1440,height:960}})
  p.setDefaultTimeout(35000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))report.errors.push(r.method())})
  const el=id=>p.locator('#'+id)
  const response=orbit=>p.waitForSelector('#raw38Response[data-orbit="'+orbit+'"]')
  const state=s=>p.waitForSelector('#fit38[data-state="'+s+'"]')
  const upload=async(file,orbit)=>{
   await el('files').setInputFiles(file)
   await response(orbit)
  }
  async function run(){
   await el('fit38Run').click()
   await state('done')
   const [file]=await Promise.all([p.waitForEvent('download'),el('fit38Save').click()])
   try{
    const r=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
    assert.equal(r.schema,'gwlab.fit38/v1')
    assert.equal(r.n,8192);assert.equal(r.dt,5)
    assert(!JSON.stringify(r).includes('synthetic-'))
    assert.equal(r.bands.length,4)
    assert(Math.abs(r.total.reduce((a,b)=>a+b,0)-1)<1e-8)
    return r
   }finally{await file.delete()}
  }
  await p.goto(base+'network/challenge.html#fit38')
  await response('demo')
  await el('fit38Grid').selectOption('quick')
  const orbitURL='**/tdi/orbit.bin*'
  await p.route(orbitURL,route=>route.fulfill({status:200,body:'corrupt synthetic ephemeris'}))
  await upload(example('taiji'),'error')
  assert(await el('fit38Run').isDisabled())
  await p.unroute(orbitURL)
  await el('raw38Orbit').selectOption('fitted')
  await response('fitted')
  const f=await run()
  assert.equal(f.observed.orbit,'Taiji-fitted')
  await el('raw38Orbit').selectOption('triangle');await response('triangle')
  assert(await el('fit38Save').isDisabled())
  const numerical=await run()
  assert.equal(numerical.product,'TDCII-train')
  assert.equal(numerical.generation,2)
  assert.equal(numerical.observed.orbit,'Taiji-Triangle')
  assert.equal(numerical.projectionSHA256,f.projectionSHA256)
  assert.notEqual(f.logBF,numerical.logBF)
  report.fixedWindowChangingOrbit=true
  for(const width of [1440,320,375,768]){
   await p.setViewportSize({width,height:920})
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   report.layouts.push([width,overflow]);assert(overflow<=1,JSON.stringify(report.layouts))
  }
  await el('gw-language').click()
  await p.waitForFunction(()=>document.getElementById('raw38Status').innerText.includes('numerical'))
  assert(!/[\u3400-\u9fff]/.test(await el('raw38Response').innerText()))
  await el('component').selectOption('gb')
  await state('truth')
  assert(await el('fit38Run').isDisabled()&&await el('fit38Save').isDisabled())
  report.syntheticTruthLocked=true
  await upload(example('taiji',364*86400),'range')
  assert(await el('fit38Run').isDisabled())
  report.outOfRangeLocked=true
  await upload(example('lisa',0,2),'unsupported')
  await state('unsupported')
  assert(await el('fit38Run').isDisabled())
  await upload(example('lisa'),'lisa')
  const lisa=await run()
  assert.equal(lisa.product,'LDC2');assert.equal(lisa.generation,1.5)
  assert.equal(lisa.observed.orbit,'LISA-analytic')
  report.syntheticFormats=[lisa.product,numerical.product]
  await el('example').click();await response('demo')
  assert(await el('fit38Save').isDisabled())
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  if(out)fs.writeFileSync(path.join(out,'raw38-'+engine+'.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(report));await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
