// BROWSER=chromium|firefox|webkit node tests/switch40.cjs BASE_URL [OUT]
// Use only the served site. Hold delivery of a real inference worker reply
// until a newer real request is in flight. No generated data or mocked fetch.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const browserName=process.env.BROWSER||'chromium'
const base=new URL((process.argv[2]||'http://127.0.0.1:8080/gwlab/').replace(/\/*$/,'/'))
const folder=process.argv[3],rounds=Number(process.env.SWITCH40_ROUNDS||1)
const report={passed:false,version:null,engine:browserName,errors:[],transitions:[],cycles:0}
function delayReply(){
 if(window===top||window.__switch40)return
 const gate=window.__switch40={held:false,delivered:false,events:[]}
 for(const type of ['keydown','focusin','click'])addEventListener(type,e=>{
  const n=e.target.closest?.('button')||e.target
  gate.events.push([type,n.id||n.dataset?.jump31||'',e.key||''])
 },true)
 const NativeWorker=window.Worker
 window.Worker=class extends NativeWorker{
  constructor(...args){
   super(...args)
   this.addEventListener('message',e=>{
    if(!e.data?.result||gate.held)return
    e.stopImmediatePropagation()
    gate.held=true
    gate.deliver=()=>{
     if(gate.delivered)throw Error('duplicate delivery')
     gate.delivered=true
     this.onmessage(e)
    }
   })
  }
 }
}
async function exercise(browser,key){
 const page=await browser.newPage({locale:'en-GB',viewport:{width:1400,height:900},serviceWorkers:'block'})
 const entry={request:key},late=key!=='engine'
 report.transitions.push(entry)
 let release
 const gate=new Promise(resolve=>{release=resolve})
 try{
  page.on('pageerror',err=>report.errors.push(err.message))
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))report.errors.push(r.status()+' '+new URL(r.url()).pathname)})
  if(key==='returnView'){
   await page.goto(new URL('workspace.html?view=dwd#inference',base).href)
   const frame=page.frameLocator('#gw20-legacy[data-ready=true]')
   const dwd=frame.locator('#gw-dwd-scale')
   await dwd.waitFor()
   const original=await dwd.elementHandle()
   await frame.locator('[data-jump31=gw150914]:visible').click()
   await frame.locator('#gw-swhite').waitFor()
   await frame.locator('#gw-event').evaluate(d=>{
    d.addEventListener('close',()=>{window.__closed40=true},{once:true})
   })
   await frame.locator('#gw-evClose').click()
   // Wait for the queued close event itself. A URL check before it runs
   // would miss cleanup that deletes the restored query string.
   await page.waitForFunction(()=>document.getElementById('gw20-legacy').contentWindow.__closed40)
   await dwd.waitFor()
   assert(await original.evaluate(el=>el.isConnected))
   const url=new URL(page.url())
   assert.equal(url.hash,'#inference')
   assert.equal(url.searchParams.get('view'),'dwd')
   entry.destination=url.search+url.hash
   return
  }
  if(late)await page.addInitScript(delayReply)
  await page.route('**/legacy/chunks/'+key+'-*.'+(late?'json':'js'),async route=>{
   await gate
   await route.continue()
  },{times:1})
  await page.goto(new URL('workspace.html#'+(late?'inference':'chain'),base).href,{waitUntil:'domcontentloaded'})
  const host=page.locator('#gw20-legacy[data-ready=true]')
  await host.waitFor()
  const frame=await (await host.elementHandle()).contentFrame()
  const el=k=>frame.locator('#gw-'+k)
  const quick=k=>frame.locator('#gw-quick31 [data-jump31="'+k+'"]:visible')
  const original=await el('header').elementHandle()
  const hash=async h=>page.waitForURL(u=>u.hash==='#'+h)
  if(report.version===null)report.version=await page.evaluate(async()=> (await (await fetch('./RELEASE.json')).json()).version)
  const focus=async id=>{
   const state=await frame.evaluate(()=>({child:document.activeElement.id,focused:document.hasFocus(),host:parent.document.activeElement.id}))
   assert.deepEqual(state,{child:'gw-'+id,focused:true,host:'gw20-legacy'})
  }
  async function close(back){
   await el('evClose').click()
   await hash(back)
   await el(back==='chain'?'c':'i').waitFor()
   assert(await quick('gw150914').evaluate(b=>document.activeElement===b&&document.hasFocus()),'dialog did not return focus to its launcher')
  }
  async function chooseNetwork(){
   await el('swhite').waitFor()
   await frame.locator('[data-det=L1]').click()
   await el('sci').selectOption('50')
   await el('eventHint31').filter({hasText:/Livingston.*50% pointwise/}).waitFor()
   const index=await el('sindex').inputValue()
   await page.locator('#gw-language').click()
   await el('eventHint31').filter({hasText:/Livingston.*50% 逐时/}).waitFor()
   assert.equal(await el('sindex').inputValue(),index)
   await el('snew').click()
   await focus('snew')
   // A locator.press() would silently focus the element before dispatch.
   await page.keyboard.press('ArrowRight')
   await focus('snet')
  }
  async function verifyNetwork(){
   await frame.locator('#gw-snet[aria-pressed=true]').waitFor()
   await el('qbefore').waitFor()
   await el('qvalue').selectOption('16')
   await el('eventHint31').filter({hasText:/Livingston.*Q = 16/}).waitFor()
   await page.setViewportSize({width:375,height:800})
   await page.locator('#gw-language').click()
   await el('eventHint31').filter({hasText:/Compare energy/}).waitFor()
   await page.setViewportSize({width:1400,height:900})
   await el('snet').click()
   await focus('snet')
   await page.keyboard.press('End')
   await focus('sold')
   await el('residlabel').filter({hasText:/[HL]1 residual/}).waitFor()
   await el('propdelay').filter({hasText:/Published delay −6.9 ms/}).waitFor()
  }
  if(late){
   await el('i-nav').waitFor()
   await frame.waitForFunction(()=>window.__switch40.held)
   await quick('gw150914').click()
   if(key!=='gw150914-raw'){
    await chooseNetwork()
    if(key==='gwtc1'){
     await verifyNetwork()
     await close('inference')
     await quick('teach').click()
    }
   }
   await frame.waitForFunction(k=>GW29.transfers().pending.includes(k),key)
   const snap=await frame.evaluate(()=>{
    const before=GW29.transfers()
    const gate=window.__switch40
    gate.deliver()
    return {before,after:GW29.transfers(),events:gate.events,delivered:gate.delivered}
   })
   Object.assign(entry,snap)
   assert(snap.delivered&&snap.before.pending.includes(key))
   assert(snap.after.pending.includes(key),'background inference cancelled '+key)
   assert.deepEqual(snap.after.cancelled,snap.before.cancelled)
   release()
   await el('i-busy').waitFor({state:'hidden'})
   if(key==='gwtc1'){
    await el('u').waitFor();await hash('teach')
    await el('u-nav-single17').click()
    await frame.locator('#gw-u-nav-single17[aria-selected=true]').waitFor()
    assert.equal(new URL(page.url()).searchParams.get('view'),'single')
   }else{
    if(key==='q')await verifyNetwork()
    else await el('swhite').waitFor()
    await close('inference')
   }
  }else{
   // Check the opposite ordering without worker instrumentation. A genuine
   // change of intent must still abort a superseded cold start.
   await el('c').waitFor()
   await quick('inference').click()
   await frame.waitForFunction(()=>GW29.transfers().pending.includes('engine'))
   assert(await el('c').isVisible()&&!await el('i').isVisible(),'committed a half-loaded inference panel')
   await quick('gw150914').click()
   await frame.waitForFunction(()=>GW29.transfers().cancelled.engine===1)
   release()
   await el('swhite').waitFor()
   await close('chain')
   for(let j=0;j<rounds;j++){
    await quick('inference').click()
    await el('i').waitFor();await hash('inference')
    await quick('gw150914').click()
    await chooseNetwork()
    await verifyNetwork()
    await close('inference')
    await quick('teach').click()
    await el('u').waitFor();await hash('teach')
    report.cycles++
   }
   entry.cancelled=await frame.evaluate(()=>GW29.transfers().cancelled)
  }
  assert(await original.evaluate(h=>h.isConnected),'iframe was replaced')
  assert.equal(await frame.locator('[data-gw29=error]').count(),0)
  entry.destination=new URL(page.url()).hash
  if(folder&&key==='engine')await page.screenshot({path:path.join(folder,'switch40-'+browserName+'.png')})
 }finally{
  release()
  await page.close()
 }
}
;(async()=>{
 if(folder)fs.mkdirSync(folder,{recursive:true})
 assert(Number.isInteger(rounds)&&rounds>0)
 const options=browserName==='chromium'?{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']}:
  browserName==='firefox'?{firefoxUserPrefs:{'webgl.force-enabled':true}}:{}
 const browser=await require('playwright')[browserName].launch({headless:process.env.HEADED!=='1',...options})
 try{
  report.browser=browser.version()
  for(const key of ['q','gwtc1','gw150914-raw','engine','returnView'])await exercise(browser,key)
  assert.deepEqual(report.errors,[])
  assert(report.version&&report.cycles===rounds)
  report.passed=true
 }finally{await browser.close()}
})().catch(e=>{report.errors.push(e.message);console.error(e);process.exitCode=1})
.finally(()=>{
 if(folder)fs.writeFileSync(path.join(folder,'switch40-'+browserName+'.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report))
})
