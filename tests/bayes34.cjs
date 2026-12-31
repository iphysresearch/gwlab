'use strict'
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const ff=process.env.BROWSER==='firefox',base=process.argv[2],out=process.argv[3]
const report={passed:false,errors:[],layouts:[]}
const near=(x,y,t=1e-5)=>assert(Math.abs(x-y)<t*Math.max(1,Math.abs(y)),x+' vs '+y)
;(async()=>{
 const browser=await(ff?firefox:chromium).launch(ff?{headless:process.env.HEADED!=='1'}:{channel:process.env.CHROME_CHANNEL})
 try{
   report.version=browser.version()
   if(out)fs.mkdirSync(out,{recursive:true})
   const p=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:980},acceptDownloads:true})
   const el=id=>p.locator('#'+id)
   p.setDefaultTimeout(90000)
   p.on('pageerror',e=>report.errors.push(e.message))
   p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
   const ready=async()=>{await p.waitForSelector('#bayes[data-ready=true]');return el('bayes').evaluate(x=>({...x.dataset}))}
   const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png'),fullPage:true})}
   const layout=async (w,en)=>{
     await p.setViewportSize({width:w,height:925});await p.waitForTimeout(120)
     const row=await p.evaluate(()=>({
       overflow:document.documentElement.scrollWidth-innerWidth,width:innerWidth,
       cn:/[一-龥]/.test(document.querySelector('#bayes').innerText),
       clipped:[...document.querySelectorAll('#bayes section,#bayes button,#bayes .panel,#bayes label')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className)
     }))
     assert(row.overflow<=1&&!row.clipped.length&&en!==row.cn,JSON.stringify(row))
     report.layouts.push(row)
   }
   await p.goto(base+'network/bayes.html')
   const a=report.original=await ready()
   assert.equal(a.backend,'worker')
   near(+a.area,10.49117,.003);near(+a.fisher,9.65240585)
   // Exercise a transient collapsed canvas on reflow, without refitting the data.
   await el('sky').evaluate(c=>c.style.width='0px')
   await el('gw-language').click()
   await el('sky').evaluate(c=>c.style.width='')
   await p.waitForFunction(()=>document.querySelector('#sky').width>100)
   await el('gw-language').click()
   assert.equal((await ready()).area,a.area)
   await shot('bayes-zh')
   const [d]=await Promise.all([p.waitForEvent('download'),el('download').click()])
   const csv=fs.readFileSync(await d.path(),'utf8')
   const rows=csv.trim().split('\n').map(x=>x.split(','))
   assert(rows.every(x=>x.length===17)&&rows.length>4608&&!/NaN|Infinity|undefined/.test(csv))
   if(out)fs.writeFileSync(path.join(out,d.suggestedFilename()),csv)
   rows.shift()
   near(rows.reduce((t,r)=>t+ +r[13],0),1)
   near(rows.filter(r=>+r[15]).reduce((t,r)=>t+ +r[11],0)*(180/Math.PI)**2,+a.area)
   report.grid=rows.length
   await el('half').click();assert(+(await ready()).area<+a.area)
   await el('all').click();near(+(await ready()).visible,1)
   await el('outer').click();await el('local').click()
   await el('fine').check();report.fine=await ready();near(+report.fine.area,+a.area,.015)
   await el('fine').uncheck();await el('resample').click()
   const next=await ready();assert.equal(next.seed,'105');assert.notEqual(next.offset,a.offset)
   await el('noise').selectOption('0');report.zero=await ready();assert(+report.zero.offset<.2)
   await el('binary').selectOption('sdss1337');const weak=await ready();assert.equal(weak.fisher,'')
   await el('all').click();await shot('all-sky')
   await el('reset').click();await ready()
   await el('gw-language').click()
   for(const w of [1440,1090,945,820,620,390,320]){await layout(w,true);if(w===390)await shot('bayes-mobile')}
   await layout(1380,true);await shot('bayes-en')
   await el('gw-language').click()
   for(const w of [320,390,940,1440])await layout(w,false)
   await el('return').click()
   await p.waitForSelector('#galaxy[data-ready=true]')
   await el('bands').locator('button').nth(11).click();await p.waitForSelector('#galaxy[data-ready=true]')
   assert.equal(await el('target').inputValue(),'custom');assert.equal(await el('fg').inputValue(),'0.5')
   await el('posteriorLink').click();const custom=await ready()
   assert.equal(custom.source,'custom');assert.equal(await el('fg').inputValue(),'0.5')
   await el('binary').selectOption('sdss0651');await ready()
   await el('binary').selectOption('custom');near(+(await ready()).area,+custom.area)
   await p.addInitScript(()=>Object.defineProperty(window,'Worker',{value:undefined}))
   await p.goto(base+'network/bayes.html')
   const back=await ready();assert.equal(back.backend,'main');near(+back.area,+a.area);report.fallback=back.backend
   assert.deepEqual(report.errors,[])
   report.passed=true
 }finally{await browser.close();console.log(JSON.stringify(report))}
})().catch(e=>{console.error(e);process.exitCode=1})
