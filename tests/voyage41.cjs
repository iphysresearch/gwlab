// Exercise the deployed page, including the asynchronous Worker and downloads.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const engine=process.env.BROWSER||'chromium',base=process.argv[2].replace(/\/?$/,'/'),out=process.argv[3]
const result={engine,passed:false,errors:[],epochs:[],layouts:[]}
;(async()=>{
 const browser=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  result.version=browser.version()
  const p=await browser.newPage({viewport:{width:1440,height:1060},locale:'zh-CN'})
  p.on('pageerror',e=>result.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)result.errors.push(r.status()+' '+new URL(r.url()).pathname)})
  const el=id=>p.locator('#'+id),click=id=>el(id).click(),attr=(id,k)=>el(id).getAttribute('data-'+k)
  const source=async id=>{await p.locator('[data-id="'+id+'"]').click();await ready();assert.equal(await attr('v41','source'),id)}
  const jump=async stage=>{await p.locator('[data-jump="'+stage+'"]').click();await ready()}
  const camera=async key=>{await p.locator('[data-camera="'+key+'"]:is(button)').click();assert.equal(await attr('m40Orbit','camera'),key)}
  const shot=async file=>{if(out)await p.screenshot({path:path.join(out,file+'.png'),fullPage:true,animations:'disabled'})}
  async function ready(){
   await p.waitForFunction(()=>{
    const root=document.querySelector('#v41'),d=+root.dataset.day
    const active=document.querySelector('#m40Orbit canvas:not([hidden])')
    return root.dataset.state==='ready'&&root.dataset.map==='ready'&&
      +document.querySelector('#sky').dataset.epoch===d&&+document.querySelector('#trace').dataset.epoch===d&&
      +document.querySelector('#track').dataset.epoch===d&&active&&Math.abs(+active.dataset.epoch-86400*d)<1e-6
   },null,{timeout:60000})
  }
  async function save(tag){
   const [download]=await Promise.all([p.waitForEvent('download'),click('save')])
   const d=JSON.parse(fs.readFileSync(await download.path()))
   if(tag&&out)await download.saveAs(path.join(out,'GWLab-'+tag+'.json'))
   await download.delete()
   const n=d.now.rows.network
   assert.equal(d.schema,'gwlab.evolution/v1');assert.equal(d.sky.day,d.now.day)
   assert.equal(d.now.day,+await attr('v41','day'))
   assert.equal(d.source.stage,await attr('v41','stage'));assert.equal(d.source.id,d.id)
   assert(Math.abs(n.snr-Math.hypot(...['taiji','lisa','tianqin'].map(k=>d.now.rows[k].snr)))<1e-7)
   assert.equal(n.snr,+await attr('snr','value'))
   assert(!('cells' in d.sky));assert.equal(d.sky.area??0,+await attr('sky','area'))
   result.epochs.push([d.id,d.now.day,d.source.stage,n.snr,d.sky.area,d.sky.samples])
   return d
  }
  async function layout(lang,w){
   await p.setViewportSize({width:w,height:960});await p.waitForTimeout(140)
   const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   result.layouts.push([lang,w,over]);assert(over<=1)
   assert.equal(/[\u3400-\u9fff]/.test(await el('v41').innerText()),lang==='zh')
  }
  await p.goto(base+'network/voyage41.html');await ready();await layout('zh',1440);await shot('zh')
  const first=await save('gb');assert(first.source.frequency>.0026&&first.source.frequency<.0027)
  for(const mode of ['taiji','lisa','tianqin','binary','all']){await camera(mode);await ready()}
  await el('sky').click();await ready()
  assert.equal(await attr('m40Orbit','camera'),'sky');assert(await attr('sky','selected'))
  await click('zoom');assert.equal(await attr('sky','mode'),'detail')
  await click('lisa');await ready();const pair=await save();assert(pair.now.rows.network.snr<first.now.rows.network.snr)
  await click('all');await jump('end');await ready()
  const last=await save();assert(last.source.frequency>first.source.frequency&&last.sky.area<first.sky.area)
  await camera('binary');await source('mbhb');await jump('tail');await jump('merger');await ready()
  const m=await save();assert.equal(m.source.stage,'merger');assert(m.now.rows.network.snr>1000)
  await jump('ringdown');const ring=await save('mbhb');assert.equal(ring.source.stage,'ringdown')
  assert(ring.source.r===null&&ring.source.amplitude>0);await shot('ring')
  await source('emri')
  await el('day').fill('775.25');await el('day').press('Enter');await ready()
  const e=await save('emri');assert.equal(e.source.spin,.7);assert(e.source.r>0)
  await click('gw-language');await layout('en',1440);await shot('en')
  for(const width of [320,390,768,1024]){await layout('en',width);if(width===390)await shot('mobile-en')}
  await layout('en',1440);await el('orbitKind').selectOption('equatorial');await ready();await jump('plunge');assert.equal(await attr('trace','live'),'false')
  await source('sbbh');await jump('gap');const gap=await save();assert(!gap.wave)
  await jump('tail');await jump('ground');const g=await save('sbbh')
  assert.equal(g.source.stage,'ground');assert(Math.abs(g.source.frequency-10)<1e-7)
  assert(!g.wave);assert.equal(gap.now.rows.network.snr,g.now.rows.network.snr)
  await shot('ground')
  await el('precision').selectOption('256');await ready();assert.equal((await save()).sky.samples,256)
  await p.reload();await ready();assert.equal(await attr('v41','stage'),'ground')
  await click('reset');await ready()
  for(const k of ['taiji','lisa','tianqin'])await click(k)
  await ready();assert.equal((await save()).sky.status,'off')
  await click('all');await el('years').selectOption('1');await ready()
  await click('foreground');await ready()
  await jump('start');await click('play');await p.waitForTimeout(560);await click('play');await ready()
  assert(+await attr('v41','day')>0)
  await el('metric').selectOption('snr');await el('track').click();await ready()
  await click('gw-language')
  for(const w of [320,390,800,1440])await layout('zh',w)
  await click('reset');await ready();assert.deepEqual((await save()).now,first.now)
  assert.deepEqual(result.errors,[]);result.passed=true
 }finally{await browser.close()}
})().catch(error=>{result.errors.push(error.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(result)))
