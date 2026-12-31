'use strict'
const engines=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const engine=process.env.BROWSER||'chromium',out=process.argv[3]
const report={engine,passed:false,errors:[],widths:[],exports:{},events:[]}
;(async()=>{
 const browser=await engines[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
   report.version=browser.version()
   if(out)fs.mkdirSync(out,{recursive:true})
   const p=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:980},acceptDownloads:true})
   p.setDefaultTimeout(80000)
   p.on('pageerror',e=>report.errors.push(e.message))
   p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
   const el=id=>p.locator('#'+id)
   const shot=async name=>{if(out){await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.screenshot({path:path.join(out,name+'.png'),fullPage:true})}}
   const ready=async name=>{
     await p.waitForFunction(event=>document.querySelector('#gwtc3[data-ready=true]')?.dataset.event===event,name)
     assert.equal(await el('which').inputValue(),name)
     if(!report.events.includes(name))report.events.push(name)
   }
   const layout=async(w,en)=>{
     await p.setViewportSize({width:w,height:925})
     const vals=await p.evaluate(()=>({
       overflow:document.documentElement.scrollWidth-innerWidth,
       clipped:Array.from(document.querySelectorAll('#gwtc3 section,#gwtc3 button,#gwtc3 label')).filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>n.id||n.className)
     }))
     assert(vals.overflow<=1&&vals.clipped.length===0,JSON.stringify({w,...vals}))
     if(en)assert(!/[一-龥]/.test(await el('gwtc3').innerText()))
     report.widths.push(w)
   }
   const download=async id=>{
     const [d]=await Promise.all([p.waitForEvent('download'),el(id).click()])
     const text=fs.readFileSync(await d.path(),'utf8')
     assert(!/NaN|undefined|Infinity/.test(text))
     const rows=text.trim().split('\n').map(s=>s.split(','))
     assert(rows.every(row=>row.length===rows[0].length))
     report.exports[id]=[rows.length-1,rows[0].length]
     return rows
   }
   const event='GW200311_115853'
   await p.goto(new URL('events/',process.argv[2]).href)
   await el('openCatalog').click();await ready(event)
   assert.equal(await p.locator('#which option').count(),90)
   assert.equal(await p.locator('#stations button').count(),3)
   assert.match(await el('draws').innerText(),/20,276/)
   await shot('catalog-zh')
   const full=await download('saveEvents')
   assert.equal(full.length,91)
   await el('period').selectOption('O3b');await ready(event)
   assert.equal(await p.locator('#which option').count(),35)
   await el('axes').selectOption('1');await el('inner').click()
   await el('cloudPair').selectOption('2')
   assert.equal(await el('inner').getAttribute('aria-pressed'),'true')
   const grid=await download('saveGrid')
   assert.equal(grid.length,1445)
   assert.equal(grid[0][10],'in_50pct')
   assert.equal(grid.slice(1).reduce((s,r)=>s+Number(r[8]),0),20276)
   await p.locator('[data-station=L1]').click()
   await el('strain').click()
   const prior=await el('sample').innerText()
   await el('wave').press('ArrowRight')
   assert.notEqual(await el('sample').innerText(),prior)
   assert.match(await el('sample').innerText(),/^L1/)
   const wave=await download('saveTrace')
   assert.match(wave[0][1],/GW200311_115853_L1/)
   assert.equal(wave.length,1844)
   await el('which').selectOption('GW200129_065458');await ready('GW200129_065458')
   assert.equal(await p.locator('#stations button').count(),2)
   assert.match(await el('excluded').innerText(),/L1.*CBC_CAT2/)
   await p.locator('[data-station=V1]').click()
   const pinned=p.url()
   await p.reload();await ready('GW200129_065458')
   assert.equal(p.url(),pinned)
   assert.match(await el('sample').innerText(),/^V1/)
   assert.equal(await el('axes').inputValue(),'1')
   assert.equal(await el('period').inputValue(),'O3b')
   for(const w of [320,390,824,1031,1440])await layout(w,false)
   await el('gw-language').click()
   for(const w of [320,390,680,825,1050,1440]){
     await layout(w,true)
     if(w===390)await shot('catalog-mobile')
   }
   await shot('gated-l1-en')
   await el('period').selectOption('O2');await ready('GW170104')
   assert.equal(await p.locator('#which option').count(),8)
   await el('which').selectOption('GW170817');await ready('GW170817')
   assert(await el('saveGrid').isDisabled())
   assert(!await el('record').isVisible())
   assert.match(await el('releaseLine').innerText(),/detector-frame/)
   await el('scatter').press('ArrowRight');await ready('GW170818')
   assert(await el('saveGrid').isEnabled())
   await el('period').selectOption('O3a');await ready('GW190403_051519')
   await el('which').selectOption('GW190425');await ready('GW190425')
   assert.match(await el('releaseLine').innerText(),/HighSpin/)
   await el('period').selectOption('O3b');await ready(event)
   await el('which').selectOption('GW200322_091133');await ready('GW200322_091133')
   assert.match(await el('releaseLine').innerText(),/Sparse/)
   await el('outer').click()
   await el('axes').selectOption('2')
   await layout(320,true)
   await p.route('**/records/GW200311_115853-pe.json',r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}),{times:1})
   await el('which').selectOption(event)
   await el('issue').waitFor()
   assert(!await el('posterior').isVisible())
   await el('retry').click();await ready(event)
   report.recovered=true
   await p.setViewportSize({width:1440,height:980})
   await p.goto(new URL('events/gwtc3.html?event=GW190521_074359&site=L1#record',process.argv[2]).href)
   await ready('GW190521_074359')
   assert.match(await el('sample').innerText(),/^L1/)
   assert.match(await el('rawFile').getAttribute('href'),/1242459842-32.hdf5$/)
   if(out)await el('record').screenshot({path:path.join(out,'GW190521_074359-L1.png')})
   assert.equal(await el('traceName').innerText(),'GW190521_074359')
   await el('strain').click();await el('strongest').click()
   assert.equal(await el('white').getAttribute('aria-pressed'),'true')
   const white=require('../static/events/records/GW190521_074359.json').streams.L1.white
   const peak=Math.max(...white.slice(3072-1228,3072+615).map(Math.abs))
   assert.equal(Math.abs(white[3072+(+await el('index33').inputValue())]),peak)
   report.peak=peak
   await el('center').click();assert.equal(await el('index33').inputValue(),'0')
   await el('period').selectOption('wave');await ready('GW190521_074359')
   assert.equal(await p.locator('#which option').count(),40)
   let traces=require('../static/events/gwtc3.json').events.filter(e=>e.strain)
   if(!process.env.GWLAB_ALL_STRAINS)traces=traces.filter(e=>['GW150914','GW170814','GW190412','GW190521','GW190814','GW151226','GW170729','GW190421_213856'].includes(e.name))
   report.traces={}
   for(const item of traces){
     await el('which').selectOption(item.name);await ready(item.name)
     const keys=Object.keys(item.strain.files)
     assert.deepEqual(await p.locator('#stations button').allTextContents(),keys)
     assert(await el('record').isVisible())
     if(item.strain.gwpy)assert.match(await el('product').innerText(),/flags unavailable/)
     if(item.name==='GW190421_213856')assert.match(await el('product').innerText(),/CBC_CAT2/)
     if(item.strain.legacy)assert.match(await el('product').innerText(),/GWTC-1/)
     if(item.name==='GW190521')assert.match(await el('product').innerText(),/R2/)
     if(item.name==='GW190814')assert.match(await el('product').innerText(),/Quality unevaluated/)
     for(const k of keys){
       await p.locator('[data-station='+k+']').click()
       const sample=await el('sample').innerText()
       assert(sample.startsWith(k)&&!/NaN|undefined|Infinity/.test(sample))
       assert.equal(await el('rawFile').getAttribute('href'),item.strain.product?item.strain.archive:item.strain.files[k].url)
     }
     report.traces[item.name]=keys
   }
   if(process.env.GWLAB_ALL_STRAINS)assert.equal(Object.values(report.traces).flat().length,74)
   assert.deepEqual(report.errors,[])
   report.passed=true
 }finally{
   console.log(JSON.stringify(report))
   if(out)fs.writeFileSync(path.join(out,'gwtc33.json'),JSON.stringify(report,null,2))
   await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
