'use strict'
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const ff=process.env.BROWSER==='firefox',folder=process.argv[3],url=new URL('network/subtract.html',process.argv[2]).href
const report={passed:false,errors:[],widths:[],csv:{}}
;(async()=>{
 const b=await (ff?firefox:chromium).launch(ff?{}:{channel:process.env.CHROME_CHANNEL})
 try{
  report.version=b.version()
  if(folder)fs.mkdirSync(folder,{recursive:true})
  const p=await b.newPage({locale:'zh-CN',acceptDownloads:true,viewport:{width:1440,height:980}})
  p.setDefaultTimeout(65000)
  p.on('pageerror',err=>report.errors.push(err.message))
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
  const el=id=>p.locator('#'+id)
  const ready=async()=>p.waitForSelector('#subtract[data-ready=true]')
  const state=()=>el('subtract').evaluate(x=>({...x.dataset}))
  const choose=async(k,v)=>{await el(k).selectOption(String(v));await ready()}
  const capture=async label=>{
   if(!folder)return
   await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
   await p.screenshot({path:path.join(folder,label+'.png'),fullPage:true})
  }
  const download=async (id,hide=false)=>{
   const [d]=await Promise.all([p.waitForEvent('download'),el(id).click()])
   const text=fs.readFileSync(await d.path(),'utf8')
   assert(!/NaN|Infinity|undefined/.test(text))
   if(folder)fs.writeFileSync(path.join(folder,(hide?'hidden-':'')+d.suggestedFilename()),text)
   if(id==='download')return JSON.parse(text)
   const rows=text.trim().split('\n').map(x=>x.split(','))
   assert(rows.every(x=>x.length===rows[0].length))
   report.csv[id]=[rows.length-1,rows[0].length]
   return rows
  }
  const layout=async english=>{
   for(const width of [320,390,561,760,870,871,1150,1151,1440]){
    await p.setViewportSize({width,height:925});await p.waitForTimeout(80)
    const result=await el('subtract').evaluate(x=>({
     scroll:document.documentElement.scrollWidth-innerWidth,
     han:/[一-龥]/.test(x.innerText),
     clipped:[...x.querySelectorAll('button,select,label,aside,.line')].filter(t=>t.scrollWidth>t.clientWidth+2).map(t=>t.id||t.className)
    }))
    assert(result.scroll<=1&&!result.clipped.length&&result.han!==english,JSON.stringify({result,width,english}))
    report.widths.push([width,english])
    if(english&&width===390)await capture('mobile-en')
   }
  }
  await p.goto(url);await ready()
  report.initial=await state()
  assert.equal(report.initial.backend,'worker')
  assert.equal(report.initial.step,'2');assert.equal(report.initial.rounds,'5')
  await capture('zh');await layout(false)
  const a=await el('reading').innerText()
  await el('plot').press('Home')
  assert.notEqual(await el('reading').innerText(),a)
  await el('locate').click();assert.equal(await el('reading').innerText(),a)
  await el('back').click();assert.equal((await state()).step,'1')
  await el('advance').click();assert.equal((await state()).step,'2')
  await el('trail').press('Home');assert.equal((await state()).step,'0')
  await el('trail').press('End');report.final=await state()
  assert.equal(report.final.paired,'5');assert.equal(report.final.stop,'threshold')
  assert(+report.final.peak<5&&await el('advance').isDisabled())
  await el('gw-language').click()
  await p.waitForFunction(()=>document.querySelector('#subtract h1').textContent.includes('Resolving'))
  await layout(true);await capture('en')
  assert.equal((await download('tableCSV')).length,6)
  assert.equal((await download('samplesCSV')).length,2049)
  assert.equal((await download('spectrumCSV')).length,1140)
  const x=await download('download')
  assert(x.injections.length===5&&x.iterations.length===6&&x.step===5)
  await el('reveal').uncheck()
  assert.equal((await state()).truth,'hidden')
  assert((await download('tableCSV',true)).slice(1).every(row=>row.slice(6).every(z=>z==='')))
  const blind=await download('download',true)
  assert(!blind.injections&&blind.iterations.every(f=>!f.pairs&&!('remaining' in f)))
  await choose('days',30)
  assert(+(await state()).rounds<5)
  await choose('days',365.25);await choose('count',0)
  assert.equal((await state()).rounds,'0');assert(await el('play').isDisabled())
  await choose('threshold',3);assert(+(await state()).rounds>=1)
  await el('reset').click();await ready()
  await p.evaluate(()=>{
    const c=document.getElementById('count')
    for(const n of [2,5,4,3]){c.value=n;c.dispatchEvent(new Event('change'))}
  })
  await ready();assert.equal((await state()).rounds,'3')
  await el('play').click()
  await p.waitForFunction(()=>document.getElementById('subtract').dataset.step!=='0')
  if((await state()).step!=='3')await el('play').click()
  await el('trail').press('End')
  await choose('spacing',.5);await choose('detector','taiji')
  await choose('source','ztf0538');await choose('foreground',0);await choose('seed',71)
  await el('trail').press('End')
  const goal=await state()
  await p.reload();await ready()
  assert.equal((await state()).peak,goal.peak)
  await p.addInitScript(()=>{window.Worker=class{constructor(){throw Error('Worker disabled')}}})
  await p.goto(url);await ready()
  report.fallback=(await state()).backend
  assert.equal(report.fallback,'main')
  assert(Math.abs(+(await state()).peak-(+report.initial.peak))<1e-9)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  console.log(JSON.stringify(report));await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
