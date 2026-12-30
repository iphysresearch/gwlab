// node tests/events32.cjs http://127.0.0.1:8981/gwlab/ [evidence-directory]
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium,firefox}=require('playwright')
const engine=process.env.BROWSER||'chromium',out=process.argv[3]
const report={passed:false,engine,base:process.argv[2],events:[],errors:[],widths:[]}
;(async()=>{
 const browser=await ({chromium,firefox})[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
   if(out)fs.mkdirSync(out,{recursive:true})
   const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:1024}})
   page.setDefaultTimeout(65000)
   page.on('pageerror',err=>report.errors.push(err.message))
   page.on('response',res=>{if(res.status()>=400)report.errors.push(res.url())})
   report.version=browser.version()
   const $=id=>page.locator('#'+id),click=id=>$(id).click(),value=id=>$(id).inputValue()
   const text=id=>$(id).innerText()
   const shot=async(name,fullPage=false)=>{if(out)await page.screenshot({path:path.join(out,name+'.png'),fullPage})}
   async function layout(width){
     await page.setViewportSize({width,height:960})
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
     const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
     assert(extra<=1,width+'px overflow '+extra)
     report.widths.push(width)
   }
   async function ready(event){
     await page.locator('#events[aria-busy=false] #timingPane[data-event="'+event+'"]').waitFor()
   }
   async function save(id){
     const [download]=await Promise.all([page.waitForEvent('download'),click(id)])
     const source=fs.readFileSync(await download.path(),'utf8')
     if(out)fs.writeFileSync(path.join(out,download.suggestedFilename()),source)
     return source
   }
   const url=new URL('events/?view=timing&event=GW170814',process.argv[2]).href
   await page.goto(url)
   await ready('GW170814')
   assert.match(await text('trialRead'),/−8\.057 ms.*−0\.469/)
   assert.match(await text('residual'),/−0\.732 ms/)
   assert.equal(await value('trial'),'-33')
   assert.equal(await page.locator('#timingLegend output').count(),3)
   assert(!await $('compare').isVisible())
   assert.match(await text('timingPane'),/误警率/)
   for(const id of ['timingTrace','lags']){
     const count=await $(id).evaluate(el=>{
       const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data
       let n=0
       for(let j=0;j<data.length;j+=4)if(data[j+1]>135&&data[j+2]>135)n++
       return n
     })
     assert(count>100,id+' has no rendered curve')
   }
   await shot('timing-zh')
   const csv=await save('rawTiming'),lags=await save('lagExport')
   assert.equal(csv.trim().split('\n').length,821)
   assert.equal(lags.trim().split('\n').length,1+83+223+217)
   await click('shift');await click('flip');await click('overlay')
   assert.match(await text('preview'),/−L1.*−8\.057 ms/)
   assert.equal(await save('rawTiming'),csv)
   assert.equal(await save('lagExport'),lags)
   await $('lags').press('ArrowRight')
   assert.equal(await value('trial'),'-32')
   await $('timingTrace').press('Shift+ArrowRight')
   assert.match(await text('clockRead'),/2\.441 ms/)
   await click('lagZero')
   assert.equal(await value('trial'),'0')
   await click('usePeak')
   assert.equal(await value('trial'),'-33')
   await $('pairRows button[data-pair="H1V1"]').click()
   assert.equal(await value('trial'),'26')
   assert.equal(await $('shift').isChecked(),false)
   await $('lags').press('Home')
   assert.equal(await value('trial'),'-111')
   await $('lags').press('End')
   assert.equal(await value('trial'),'111')
   await click('shift')
   const saved=page.url()
   await page.reload()
   await ready('GW170814')
   assert.equal(page.url(),saved)
   assert.equal(await value('trial'),'111')
   assert.equal(await $('shift').isChecked(),true)
   assert.equal(await $('overlay').getAttribute('aria-pressed'),'true')
   assert.equal(await $('timingTrace').getAttribute('aria-valuenow'),'10')
   await click('gw-language')
   assert.match(await text('preview'),/Preview only/)
   assert(!/[一-龥]/.test(await text('events')))
   await shot('timing-en')
   await click('defaultLag')
   for(const [name,num,lag] of [['GW150914',1,-30],['GW170104',1,12],['GW170809',3,-39],['GW170818',3,-21],['GW170814',3,-33]]){
     await $('timingEvent').selectOption(name);await ready(name)
     assert.equal(await page.locator('#pairRows button').count(),num)
     assert.equal(await value('trial'),String(lag))
     for(const span of ['410','1228','820']){
       await $('span').selectOption(span)
       assert.match(await text('samples'),new RegExp(span+' samples'))
       assert(!/[一-龥]/.test(await text('events')))
     }
     report.events.push({name,num,lag})
   }
   await $('timingEvent').selectOption('GW170809');await ready('GW170809')
   await $('pairRows button[data-pair="H1V1"]').click()
   assert.match(await text('finding'),/44\.434 ms/)
   await $('timingEvent').selectOption('GW170814');await ready('GW170814')
   await $('pairRows button[data-pair="L1V1"]').click()
   assert.equal(await value('trial'),'56')
   for(const width of [320,390,681,780,1011,1440]){
     await layout(width)
     if(width===390)await shot('timing-mobile-en',true)
   }
   await click('gw-language')
   assert.match(await text('residual'),/闭合差/)
   for(const width of [320,390,780,1440]){
     await layout(width)
     if(width===390)await shot('timing-mobile-zh',true)
   }
   await click('openCompare')
   await page.locator('#events[aria-busy=false] .plot').first().waitFor()
   assert.deepEqual(await page.locator('.slice').evaluateAll(nodes=>nodes.map(n=>n.dataset.site)),['L1','V1'])
   await click('openTiming');await ready('GW170814')
   assert.equal(await $('timingPane').getAttribute('data-pair'),'L1V1')
   // Corrupt a local response, then restore the original file without changing the server.
   if(['127.0.0.1','localhost'].includes(new URL(url).hostname)){
     const route='**/events/timing-background.json'
     await page.route(route,r=>r.fulfill({json:{schema:'bad'}}))
     await page.goto(url);await $('error').waitFor()
     assert(!await $('timingPane').isVisible())
     await page.unroute(route)
     await click('retry')
     await ready('GW170814')
     assert.equal(await value('trial'),'-33')
     report.controlRetry=true
   }
   assert.deepEqual(report.errors,[])
   report.passed=true
 }finally{
   if(out)fs.writeFileSync(path.join(out,'events32.json'),JSON.stringify(report,null,2))
   console.log(JSON.stringify(report))
   await browser.close()
 }
})().catch(err=>{console.error(err);process.exitCode=1})
