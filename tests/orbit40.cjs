'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const engine=process.env.BROWSER||'chromium',base=process.argv[2].replace(/\/?$/,'/'),out=process.argv[3]
const r={passed:false,engine,errors:[],epochs:[],layouts:[]}
;(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true})
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  r.version=b.version()
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:970}})
  p.on('pageerror',e=>r.errors.push(e.message))
  await p.goto(base+'network/mission40.html')
  await p.waitForSelector('#mission40[data-state=ready]')
  const box=p.locator('#m40Orbit'),orb=box.locator('.o40-orbits'),sky=box.locator('.o40-sky')
  const choose=async id=>{
   await box.locator('button[data-camera='+id+']').click()
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  }
  const attr=async(el,key)=>Number(await el.getAttribute('data-'+key))
  const shot=async(name,width)=>{
   await p.setViewportSize({width,height:970})
   await p.waitForTimeout(150)
   const size=await box.evaluate(el=>[el.clientWidth,el.scrollWidth,el.querySelector('canvas:not([hidden])').clientHeight])
   r.layouts.push([name,...size]);assert(size[0]+1>=size[1]&&size[2]>105)
   if(out)await box.screenshot({path:path.join(out,name+'.png')})
  }
  const sample=async d=>{
   const input=p.locator('#m40Day')
   await input.fill(String(d));await input.press('Enter')
   await choose('all')
   assert.equal(await attr(orb,'epoch'),d*86400)
   const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#m40Save').click()])
   const a=JSON.parse(fs.readFileSync(await download.path()))
   assert.equal(a.now.day,d)
   await choose('sky')
   assert.equal(await attr(sky,'epoch'),d*86400)
   const row=a.now.rows.network
   assert.equal(await attr(sky,'area'),row.area)
   assert(row.snr>0&&row.area>0)
   if(out&&d===1461)await download.saveAs(path.join(out,'GWLab-mission.json'))
   await download.delete()
   r.epochs.push({day:d,snr:row.snr,area:row.area,earlier:await attr(sky,'earlier')})
   return a
  }
  await shot('overview',1440)
  for(const id of ['taiji','lisa','tianqin','all']){
   await choose(id)
   assert.equal(await orb.getAttribute('data-focus'),id)
   assert.equal(await attr(orb,'epoch'),775.25*86400)
  }
  const z=await attr(orb,'zoom')
  await choose('plus');assert(await attr(orb,'zoom')>z)
  await choose('reset');assert.equal(await attr(orb,'zoom'),z)
  const a=await sample(365.25),f=await sample(1461)
  assert.deepEqual(a.source,f.source)
  assert(f.now.rows.network.snr>a.now.rows.network.snr&&f.now.rows.network.area<a.now.rows.network.area)
  assert(await attr(sky,'earlier')>0)
  await choose('trails');assert.equal(await attr(sky,'earlier'),0)
  await choose('trails');await choose('reset');await shot('sky',1440)
  await choose('globe');assert.equal(await attr(sky,'fov'),90)
  await shot('hemisphere',390)
  await p.locator('#gw-language').click()
  await p.waitForFunction(()=>document.getElementById('m40Note').innerText.includes('detector-days'))
  await choose('reset');assert(await attr(sky,'fov')<90)
  await shot('zoom-en',320);await choose('tianqin');await shot('tianqin-en',390)
  assert.deepEqual(r.errors,[]);r.passed=true
 }finally{await b.close()}
})().catch(e=>{r.errors.push(e.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(r)))
