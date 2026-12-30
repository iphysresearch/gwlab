// Drive the visible route. Read back the real three-dimensional scene and the
// persisted instrument parameters on each side of a page change.
'use strict'
const {chromium,firefox}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const base=new URL(process.argv[2]),out=process.argv[3],ff=process.env.BROWSER==='firefox'
const report={site:base.href,errors:[],passed:false}
;(async()=>{
 const b=await (ff?firefox:chromium).launch(ff?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']})
 if(out)fs.mkdirSync(out,{recursive:true})
 const p=await b.newPage({locale:'zh-CN',viewport:{width:1370,height:850}})
 report.browser=b.version()
 p.setDefaultTimeout(55000)
 p.on('pageerror',e=>report.errors.push(e.message.slice(0,240)))
 p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
 const f=p.frameLocator('#gw20-legacy'),ui=k=>f.locator('#gw-'+k),q=k=>p.locator(k)
 const read=()=>ui('voyage').evaluate(e=>{
  const v=e.ownerDocument.defaultView.gwLab,{sec,day,kind,ra,dec,inc,psi,pair,rev,distFactor}=v.s
  return {sec,day,kind,ra,dec,inc,psi,pair,rev,distFactor,p:v.roam.state().p,wave:v.roam.sample().spaceWave}
 })
 const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png')})}
 const range=(el,x)=>el.evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))},x)
 const data=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('gwlab.journey.v27')))
 const ready=()=>q('#lab[aria-busy=false]').waitFor()
 const click=s=>q(s).first().click()
 try{
  await p.goto(new URL('workspace.html#solar',base).href)
  await ui('travel27').click()
  await ui('voyage').waitFor()
  report.start=await read()
  await ui('r-speed').selectOption('4')
  await ui('j27-mosa').click()
  await f.locator('#gw-r-path').evaluate(e=>new Promise((ok,no)=>{
    const t=Date.now(),i=setInterval(()=>{if(+e.value===30000){clearInterval(i);ok()}else if(Date.now()-t>35000){clearInterval(i);no(Error('MOSA unreachable '+e.value))}},80)
  }))
  await ui('r-dwsToggle').click()
  await range(ui('r-dwsX'),-34);await range(ui('r-dwsY'),63)
  await ui('r-dwsClose').click()
  report.mosa=await read()
  assert.equal(report.mosa.p,3)
  assert.equal(report.start.kind,'dwd')
  assert.deepEqual(report.mosa.wave,report.start.wave)
  await shot('mosa')
  await p.setViewportSize({width:390,height:844});await shot('mobile')
  await ui('j27-tdi').click()
  await ready()
  report.tdi=await data()
  assert.equal(await q('#timeline').getAttribute('aria-pressed'),'true')
  assert.equal(report.tdi.source.phase,report.start.wave.phase)
  assert.equal(report.tdi.source.dwsX,-34)
  assert.equal(report.tdi.source.dwsY,63)
  assert.equal(report.tdi.source.f,report.start.wave.f*1000)
  await range(q('#bias'),30);await ready()
  await click('nav [data-target=instrument]');await ready()
  await click('[data-channel=E]');await ready()
  await range(q('#bench'),7);await ready()
  await p.setViewportSize({width:1370,height:850});await shot('instrument')
  await click('#journey [data-target=mosa]')
  await ui('r-dwsToggle').waitFor()
  report.returned=await read()
  assert.deepEqual(report.returned,report.mosa)
  assert.equal(await ui('r-dwsX').inputValue(),'-34')
  await ui('j27-inst').click();await ready()
  report.resume=await data()
  assert.equal(report.resume.instrument.channel,'E')
  assert.equal(report.resume.tdi.bias,30)
  assert.equal(report.resume.instrument.bench,7)
  assert.equal(report.resume.source.phase,report.start.wave.phase)
  assert(Math.abs(report.resume.tdi.day-report.tdi.tdi.day)<1e-10)
  const k=report.resume.cursor
  await range(q('#time'),k+100)
  await click('#journey [data-target=mosa]');await ui('r-dwsToggle').waitFor()
  report.moved=await read()
  assert(Math.abs(report.moved.sec-report.mosa.sec-200)<.05)
  await ui('j27-tdi').click();await ready()
  const next=await data()
  assert(Math.abs(next.source.phase-report.moved.wave.phase)<1e-9)
  const delta=(next.tdi.day-report.tdi.tdi.day)*86400+2*(next.cursor-k)
  assert(Math.abs(delta-200)<1e-5)
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  if(!report.passed){console.error(p.url());await shot('failure').catch(()=>{})}
  console.log(JSON.stringify(report))
  if(out)fs.writeFileSync(path.join(out,'journey.json'),JSON.stringify(report,null,2))
  await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
