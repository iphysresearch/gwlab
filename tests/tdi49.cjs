'use strict'
// BROWSER=chromium|firefox|webkit node tests/tdi49.cjs https://HOST/gwlab/ [out]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const browser=process.env.BROWSER||'chromium'
const out=process.argv[3],url=new URL('tdi/instrument.html#chain49',process.argv[2])
;(async()=>{
 const b=await require('playwright')[browser].launch(browser==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
 const errors=[],p=await b.newPage({locale:'zh-CN',viewport:{width:1400,height:1020},reducedMotion:'reduce'})
 p.setDefaultTimeout(60000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.url().startsWith(url.origin+url.pathname)&&r.status()>=400)errors.push(r.url()+' '+r.status())})
 const q=id=>p.locator('#'+id),ready=async()=>p.waitForSelector('#lab[aria-busy=false] #export49:enabled')
 const report={browser,version:b.version(),errors,views:[]}
 const shot=async name=>{
  if(!out)return
  fs.mkdirSync(out,{recursive:true})
  await q('chain49').screenshot({path:path.join(out,'tdi49-'+browser+'-'+name+'.png')})
 }
 const rows=()=>p.locator('#budget49 tbody tr').count()
 await p.goto(url.href,{waitUntil:'domcontentloaded'})
 await ready()
 assert.equal(await rows(),5)
 await q('apply49').check()
 await ready()
 assert.equal(await rows(),10)
 const snapshot=new URL(p.url()).searchParams.get('twin49')
 assert(snapshot)
 assert.equal(new URL(await q('opt49').getAttribute('href')).searchParams.get('twin49'),snapshot)
 assert.equal(new URL(await q('free49').getAttribute('href')).searchParams.get('twin49'),snapshot)
 assert.match(await q('title49').innerText(),/光学/)
 await shot('zh')
 const stats=await q('stats49').innerText()
 await q('port49').selectOption('23')
 assert.equal(await q('port').inputValue(),'23')
 assert.notEqual(await q('stats49').innerText(),stats)
 await q('channel49').selectOption('T')
 assert.match(await q('budget49').innerText(),/T · RMS/)
 await q('gw-language').click()
 await p.waitForFunction(()=>document.getElementById('title49').textContent.includes('optical'))
 assert.doesNotMatch(await q('chain49').textContent(),/[㐀-鿿]/)
 const pending=p.waitForEvent('download')
 await q('export49').click()
 const download=await pending
 const packet=JSON.parse(fs.readFileSync(await download.path(),'utf8'))
 assert.equal(packet.settings.port,'23')
 assert.equal(packet.settings.channel,'T')
 assert.equal(packet.settings.twin49.link.P,1)
 assert.equal(Object.keys(packet.records).length,6)
 for(const c of 'XYZAET')for(const s of ['isi','xi','eta']){
  const row=packet.rows[c][s]
  assert.equal(row.valid,2048)
  assert.equal(Object.keys(row.rms).length,10)
  assert(Math.abs(row.coherent**2-row.power-row.cross)<1e-10*row.power)
 }
 report.etaA=packet.rows.A.eta.coherent
 const pendingCSV=p.waitForEvent('download')
 await q('export').click()
 const csv=fs.readFileSync(await (await pendingCSV).path(),'utf8').trim().split('\n')
 const head=csv.shift().split(',')
 assert.equal(csv.length,2048)
 assert.equal(head.filter(k=>k.startsWith('detail_')).length,180)
 const j=head.indexOf('detail_eta_A_photon_rad')
 assert(j>0)
 const photonRMS=Math.sqrt(csv.reduce((a,row)=>a+(+row.split(',')[j])**2,0)/csv.length)
 assert(Math.abs(photonRMS-packet.rows.A.eta.rms.photon)<1e-12)
 report.csv=[csv.length,head.length]
 await q('logic49').click()
 for(const width of [1400,840,620,390,320]){
  await p.setViewportSize({width,height:1050})
  const actual=await p.evaluate(()=>document.documentElement.scrollWidth)
  assert(actual<=width+1,'Overflow at '+width+'px: '+actual)
  report.views.push([width,actual])
  if(width===390||width===1400)await shot('en'+width)
 }
 await p.reload({waitUntil:'domcontentloaded'})
 await ready()
 assert(await q('apply49').isChecked())
 assert.equal(await rows(),10)
 await q('apply49').uncheck()
 await ready()
 assert.equal(await rows(),5)
 assert(!new URL(p.url()).searchParams.has('twin49'))
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({...report,passed:true}))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
