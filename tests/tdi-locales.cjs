'use strict'
// Run against a built site: node tests/tdi-locales.cjs http://localhost:8000/
const assert=require('node:assert/strict')
const {chromium,firefox}=require('playwright')
const root=process.argv[2],ff=process.env.BROWSER==='firefox'
;(async()=>{
 const browser=await(ff?firefox:chromium).launch({headless:process.env.HEADED!=='1',...ff?{}:{channel:process.env.CHROME_CHANNEL}})
 const page=await browser.newPage({locale:'en-GB',viewport:{width:1400,height:940}})
 const report={passed:false,version:browser.version(),titles:[],errors:[]}
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())})
 const ui=k=>page.locator('#'+k)
 const ready=()=>page.locator('#lab[aria-busy=false]').waitFor()
 async function english(id){
  assert.equal(await ui('gw-language').innerText(),'中文')
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  const missed=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>!el.matches('style,script,noscript,#gw-language')).map(el=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.data).join('').trim()+(el.getAttribute('aria-label')||'')+(el.getAttribute('title')||'')).filter(x=>/[㐀-鿿]/.test(x)))
  assert.deepEqual(missed,[],id)
  for(const width of [320,390,790,1050,1440]){
   await page.setViewportSize({width,height:920})
   const doc=await page.evaluate(()=>document.documentElement.scrollWidth)
   assert(doc<=width+1,id+' has overflow at '+width+'px ('+doc+')')
  }
  report.titles.push(await page.title())
 }
 try{
  await page.goto(new URL('tdi/instrument.html#feedback',root).href)
  await ready()
  await ui('calibrate').selectOption('sideband');await ready()
  await ui('locking').selectOption('tree');await ready()
  await ui('loopLink').click()
  await english('instrument')
  const result=await ui('clockResult').innerText()
  await ui('gw-language').click()
  assert.equal(await ui('gw-language').innerText(),'English')
  assert.match(await ui('dayLabel').innerText(),/运动臂/)
  assert.match(await ui('lockInfo').innerText(),/闭环稳定/)
  await ui('gw-language').click()
  assert.match(await ui('lockInfo').innerText(),/Stable/)
  assert.equal(await ui('clockResult').innerText(),result)
  assert.equal(await ui('locking').inputValue(),'tree')
  assert.equal(await ui('calibrate').inputValue(),'sideband')
  await page.goto(new URL('tdi/',root).href);await ready()
  await english('links')
  await page.goto(new URL('sources/#tdi',root).href)
  await english('sources')
  assert.equal(await page.locator('a[href="../tdi/instrument.html#feedback"]').count(),1)
  await ui('gw-language').click()
  await page.reload()
  assert.equal(await ui('gw-language').innerText(),'English')
  assert.match(await page.locator('#tdi').innerText(),/相位/)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  console.log(JSON.stringify(report))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
