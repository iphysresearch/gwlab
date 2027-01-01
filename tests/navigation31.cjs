'use strict'
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const base=new URL(process.argv[2]),out=process.argv[3],ff=process.env.BROWSER==='firefox'
const result={passed:false,errors:[],layouts:[],routes:[]}
;(async()=>{
 const browser=await (ff?firefox:chromium).launch(ff?{headless:process.env.HEADED!=='1'}:{channel:process.env.CHROME_CHANNEL})
 try{
   if(out)fs.mkdirSync(out,{recursive:true})
   result.browser=browser.version()
   const p=await browser.newPage({locale:'zh-CN',hasTouch:true,viewport:{width:1440,height:940}})
   p.setDefaultTimeout(65000)
   p.on('pageerror',e=>result.errors.push(e.message))
   const el=id=>p.locator('#'+id)
   const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png')})}
   const link=id=>p.locator('[data-route29="'+id+'"]')
   const tools=el('sb-tools'),toggle=p.locator('#sitebar .sb-mobile')
   const ready=async id=>{
     await link(id).evaluate(a=>a.dataset.route29)
     await p.waitForSelector('#sitebar [data-route29="'+id+'"][aria-current=page]',{state:'attached'})
     assert.equal(await p.locator('#sitebar [aria-current=page]').count(),1)
     result.routes.push(id)
   }
   async function check(){
     const stats=await p.evaluate(()=>{
       const bar=document.getElementById('sitebar')
       const shown=[...bar.querySelectorAll('a,button')].filter(a=>a.getBoundingClientRect().width)
       const bounds=shown.map(a=>a.getBoundingClientRect())
       const collisions=shown.filter((a,i)=>{
         const r=bounds[i]
         return r.left<-.5||r.right>innerWidth+.5||a.scrollWidth>a.clientWidth+2||bounds.slice(i+1).some(b=>
          Math.min(b.right,r.right)-Math.max(b.left,r.left)>.5&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>.5)
       }).map(a=>a.textContent)
       return {width:innerWidth,lang:document.documentElement.lang,visible:shown.length,collisions}
     })
     assert.deepEqual(stats.collisions,[],JSON.stringify(stats))
     result.layouts.push(stats)
   }
   await p.goto(base.href,{waitUntil:'domcontentloaded'})
   await link('network').click()
   await ready('network')
   assert.equal(await link('network').innerText(),'空间联合观测')
   await tools.press('ArrowDown')
   assert(await link('free48').evaluate(a=>a===document.activeElement))
   await p.keyboard.press('Tab')
   assert(await link('cavity48').evaluate(a=>a===document.activeElement))
   await p.keyboard.press('Tab')
   assert(await link('tdi').evaluate(a=>a===document.activeElement))
   await p.keyboard.press('Escape')
   assert(await tools.evaluate(a=>a===document.activeElement))
   await tools.press('ArrowUp')
   assert(await link('chain').evaluate(a=>a===document.activeElement))
   await p.keyboard.press('Tab')
   assert.equal(await tools.getAttribute('aria-expanded'),'false')
   await el('gw-language').click()
   assert.equal(await link('network').innerText(),'Space network')
   for(const width of [1440,1200,1031,1030,691,690,390,320]){
     await p.setViewportSize({width,height:width===320?520:900})
     const control=width>1030?tools:toggle
     await check()
     await control.tap()
     assert.equal(await control.getAttribute('aria-expanded'),'true')
     await check()
     assert(await link('events').isVisible())
     assert(await link('instrument').isVisible())
     if([1440,320].includes(width))await shot('navigation-'+width)
     await p.keyboard.press('Escape')
     assert.equal(await control.getAttribute('aria-expanded'),'false')
   }
   await toggle.tap()
   await link('events').tap()
   await ready('events')
   await toggle.tap()
   await link('instrument').tap()
   await ready('instrument')
   await p.setViewportSize({width:1200,height:760})
   await p.locator('#sb-tools.sb-current').waitFor()
   await tools.click()
   await link('inclined').click()
   await ready('inclined')
   await tools.click()
   await el('sb-search').click()
   assert.equal(await tools.getAttribute('aria-expanded'),'false')
   const q=p.locator('#gw-finder input')
   await q.fill('TianQin duty')
   assert.equal(await p.locator('#gw-finder a').count(),1)
   await q.press('Enter')
   await ready('network')
   assert.deepEqual(result.errors,[])
   result.passed=true
 }finally{
   await browser.close()
   if(out)fs.writeFileSync(path.join(out,'navigation.json'),JSON.stringify(result,null,2))
   console.log(JSON.stringify(result))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
