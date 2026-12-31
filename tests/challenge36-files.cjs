'use strict'
// Optional offline verification. Pass only local file paths and a local test server.
// No input files or raw samples are written. SciPy checks run against temporary CSVs.
const playwright=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
const [base,out,...files]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
assert.equal(files.length,6,'Expected base/ out/ LDC1 Sangria Spritz TDCII TDCII-training TDCII-eta')
assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname),'Run the local file checks against localhost')
const report={engine,passed:false,products:[],errors:[]}
;(async()=>{
 fs.mkdirSync(out,{recursive:true})
 const b=await playwright[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  report.version=b.version()
  const p=await b.newPage({locale:'en-US',viewport:{width:1440,height:1040}})
  p.setDefaultTimeout(20000)
  p.on('pageerror',e=>report.errors.push(e.message))
  await p.route('**/*',route=>{
   const r=route.request()
   if(r.method()!=='GET'||new URL(r.url()).origin!==new URL(base).origin){report.errors.push(r.method());return route.abort()}
   return route.continue()
  })
  const el=id=>p.locator('#'+id)
  async function ready(){
   await p.waitForSelector('#challenge[data-ready=true]')
   const status=await el('notice').textContent()
   assert.equal(status,'')
   return el('challenge').evaluate(n=>({...n.dataset}))
  }
  await p.goto(base.replace(/\/?$/,'/')+'network/challenge.html')
  await ready()
  const specs=[['LDC1',0,1,15],['LDC2',6200000,1.5,5],['LDC2',163840,2,5],['TDCII',6144000,2,5],['TDCII-train',6144000,2,5,'gb']]
  for(const [i,[kind,start,gen,dt,component]] of specs.entries()){
   await el('files').setInputFiles(files[i])
   assert.equal((await ready()).kind,kind)
   if(start){await el('start').fill(String(start));await el('apply').click();await ready()}
   if(component)await el('component').selectOption(component)
   const stats=await ready()
   assert.equal(+stats.start,start)
   assert.equal(+stats.dt,dt)
   if(i===2)assert(+stats.missing>0)
   const [d]=await Promise.all([p.waitForEvent('download'),el('save').click()])
   const result=cp.execFileSync('python3',[path.join(__dirname,'challenge36-compare.py'),files[i],await d.path()],{encoding:'utf8'})
   const data=JSON.parse(result)
   assert.equal(data.generation,gen)
   assert.equal(data.removed,component||'none')
   report.products.push({...stats,...data})
  }
  await el('files').setInputFiles(files[5])
  await p.waitForFunction(()=>document.getElementById('notice').innerText.includes('one-way'))
  report.rejectsEta=true
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  fs.writeFileSync(path.join(out,'challenge36-files-'+engine+'.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
  await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
