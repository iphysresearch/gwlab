'use strict'
const playwright=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const engine=process.env.BROWSER||'chromium',base=process.argv[2].replace(/\/?$/,'/'),out=process.argv[3]
const report={passed:false,engine,errors:[],layouts:[]}
const near=(a,b,t=1e-7)=>assert(Math.abs(a-b)<t,String(a)+' vs '+b)
;(async()=>{
 const b=await playwright[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:engine==='firefox'?{headless:process.env.HEADED!=='1'}:{})
 try{
   if(out)fs.mkdirSync(out,{recursive:true})
   report.version=b.version()
   const p=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:980},acceptDownloads:true})
   p.setDefaultTimeout(90000)
   p.on('pageerror',e=>report.errors.push(e.message))
   p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
   const el=id=>p.locator('#'+id)
   const ready=async()=>{await p.waitForSelector('#joint[data-ready=true]');return el('joint').evaluate(v=>({...v.dataset}))}
   const shot=async name=>{if(out)await p.screenshot({path:path.join(out,'joint-'+name+'.png'),fullPage:true})}
   async function layout(width,en){
     await p.setViewportSize({width,height:900});await p.waitForTimeout(120)
     const row=await p.evaluate(()=>({
       width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
       cn:/[一-龥]/.test(document.querySelector('#joint').innerText),
       clipped:[...document.querySelectorAll('#joint section,#joint button,#joint article,#joint label,#joint .jh')]
         .filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.id||el.className)
     }))
     report.layouts.push(row)
     assert(row.cn!==en&&row.overflow<=1&&!row.clipped.length,JSON.stringify(row))
   }
   async function download(id){
     const [file]=await Promise.all([p.waitForEvent('download'),el(id).click()])
     const save=out?path.join(out,file.suggestedFilename()):await file.path()
     if(out)await file.saveAs(save)
     return fs.readFileSync(save)
   }
   await p.goto(base+'network/joint.html')
   const a=report.default=await ready()
   assert.equal(a.backend,'worker')
   near(a.area,9.5885135053);near(a.snr,26.48292979);near(a.median,.155604208835)
   await shot('zh')
   const pairs=(await download('save')).toString().trim().split('\n')
   const cube=await download('voxel')
   assert.equal(pairs.length,1+48*48+2*48*97)
   assert.equal(cube.toString('ascii',1,6),'NUMPY')
   assert.equal(cube.length,10+cube.readUInt16LE(8)+8*48*48*97)
   const total=[0,0,0]
   for(const line of pairs.slice(1)){
     const v=line.split(',')
     assert.equal(v.length,14)
     total[v[1]==='sin_latitude'?0:v[0]==='longitude_rad'?1:2]+=+v[8]
   }
   total.forEach(t=>near(t,1))
   await el('jointPlot').focus()
   const msg=await el('coordinates').textContent()
   await el('jointPlot').press('ArrowRight')
   assert.notEqual(await el('coordinates').textContent(),msg)
   for(const view of ['east','north']){
     await el(view).click()
     assert.equal((await ready()).view,view)
   }
   await el('fine').check()
   const fine=report.fine=await ready()
   assert.equal(+fine.grid,80*80*161);near(a.area,fine.area,.02)
   await el('network').selectOption('taiji')
   assert((await ready()).snr*1<+a.snr)
   await el('next').click();assert.equal((await ready()).seed,'36')
   await el('noise').uncheck();await ready()
   await el('offset').evaluate(x=>{x.value='-.22';x.dispatchEvent(new Event('change'))})
   near((await ready()).median,-.22,.01)
   const url=p.url()
   await p.reload()
   const q=report.shared=await ready()
   assert.equal(p.url(),url);near(q.offset,-.22);assert.equal(q.view,'north')
   await el('reset').click();near((await ready()).median,a.median)
   await el('trials').selectOption('8')
   await el('run').click();await p.waitForSelector('#calibration[data-state=running]')
   await el('run').click();assert.equal(await el('calibration').getAttribute('data-state'),'idle')
   await el('run').click();await p.waitForSelector('#calibration[data-state=ready]')
   const records=(await download('records')).toString().trim().split('\n')
   assert.equal(records.length,9);assert(records.every(q=>q.split(',').length===20))
   report.batch=await el('counts').innerText()
   await shot('coverage')
   await el('east').click()
   await el('gw-language').click()
   for(const w of [1440,1080,970,870,605,390,320]){
     await layout(w,true);if(w===390)await shot('mobile')
   }
   await layout(1390,true);await shot('en')
   await el('gw-language').click()
   for(const w of [320,420,900,1440])await layout(w,false)
   await el('days').selectOption('180')
   await ready();assert(await el('records').isDisabled())
   await p.goto(base+'network/joint.html?source=candidate&lon=101&lat=6&frequency=0.00261&amplitude=3e-22&inclination=60&days=90&network=all&from=blind')
   assert.equal((await ready()).source,'candidate')
   assert((await el('candidate').innerText()).includes('独立'))
   await p.addInitScript(()=>{window.Worker=undefined})
   await p.goto(base+'network/joint.html?source=candidate&frequency=-1&offset=.43')
   const f=report.fallback=await ready()
   assert.equal(f.backend,'main')
   near(f.snr,a.snr)
   assert((await el('candidate').innerText()).includes('超出允许范围'))
   assert((await el('candidate').innerText()).includes('无效'))
   assert.deepEqual(report.errors,[])
   report.passed=true
 }finally{await b.close()}
})().catch(e=>{report.errors.push(e.message);console.error(e.stack);process.exitCode=1}).finally(()=>console.log(JSON.stringify(report)))
