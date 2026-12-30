'use strict'
// The launcher and WebGL rig must survive panel and locale switches.
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const site=new URL(process.argv[2]),out=process.argv[3],ff=process.env.BROWSER==='firefox'
const report={site:site.href,engine:ff?'firefox':'chromium',hints:[],widths:[],errors:[],passed:false}
;(async()=>{
 const b=await(ff?firefox:chromium).launch(ff?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']})
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  report.browser=b.version()
  const p=await b.newPage({locale:'en-GB',viewport:{width:1400,height:900}})
  p.setDefaultTimeout(55000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))report.errors.push(r.url())})
  const f=p.frameLocator('#gw20-legacy'),el=k=>f.locator('#gw-'+k)
  const capture=name=>out&&p.screenshot({path:path.join(out,name+'.png')})
  async function jump(name,destination){
   await f.locator('#gw-quick31 [data-jump31="'+name+'"]:visible').click()
   await el(destination).waitFor()
  }
  async function hint(text){
   await el('eventHint31').filter({hasText:text}).waitFor()
   report.hints.push(await el('eventHint31').innerText())
  }
  async function layout(view,width){
   await p.setViewportSize({width,height:width>600?900:800})
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
   const issues=await el('header').evaluate(header=>{
    const selector=document.querySelector('#gw-event').open
     ?'#gw-event .sc-head button,#gw-event .gw-evtop button,#gw-event .sc-bar [data-det],#gw-eventHint31'
     :'#gw-header summary,#gw-nav button,#gw-quick31 button,#gw-d-steps button,#gw-i-nav button,#gw-u-mainnav17 button'
    const problems=[]
    const boxes=[]
    for(const d of document.querySelectorAll(selector)){
     if(!d.offsetWidth)continue
     const {x,y,right,bottom}=d.getBoundingClientRect()
     if(x<-.5||right>innerWidth+.5||d.scrollWidth>d.clientWidth+2||d.scrollHeight>d.clientHeight+3)problems.push(d.innerText+' clipped')
     for(const r of boxes)if(y<r.bottom-1&&x<r.right-1&&right>r.x+1&&bottom>r.y+1)problems.push(d.innerText+' overlaps '+r.label)
     boxes.push({x,y,right,bottom,label:d.innerText})
    }
    if(!boxes.length||header.scrollWidth>header.clientWidth+2)problems.push('header')
    return problems
   })
   assert.deepEqual(issues,[],view+' / '+width+' px '+issues.join(', '))
   report.widths.push([view,width])
  }
  await p.goto(new URL('workspace.html#ground',site).href,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#gw20-legacy[data-ready=true]')
  await el('r-path').waitFor()
  const app=await el('header').elementHandle()
  const source=await el('r-source').inputValue()
  await jump('mosa','r-path')
  await f.locator('[data-jump31=mosa][aria-current=page]').waitFor()
  assert.equal(await el('r-path').inputValue(),'30000')
  assert.equal(new URL(p.url()).searchParams.get('view'),'mosa')
  assert.equal(await el('r-source').inputValue(),source)
  await layout('MOSA',375)
  await layout('MOSA',1400)
  await capture('mosa')
  await jump('chain','c')
  await jump('inference','i')
  for(const w of [320,681,1120,1400])await layout('inference',w)
  await el('i-nav').waitFor()
  await capture('inference')
  await jump('gw150914','swhite')
  await f.locator('[data-det=L1]').click()
  await el('sci').selectOption('50')
  await hint('Livingston　50% pointwise credible band')
  const index=await el('sindex').inputValue()
  await capture('strain')
  await p.locator('#gw-language').click()
  await hint('逐时后验可信带')
  assert.equal(await el('sindex').inputValue(),index)
  // Re-enter the iframe after using the parent language control.
  await el('snew').click()
  await el('snew').press('ArrowRight')
  await f.locator('#gw-snet[aria-pressed=true]').waitFor()
  await el('qvalue').selectOption('16')
  await hint(/Livingston.*Q = 16/)
  await layout('coherence',375)
  await capture('coherence-zh')
  await p.locator('#gw-language').click()
  await hint('Compare energy')
  await layout('coherence',320)
  await layout('coherence',1400)
  await el('snet').click()
  await el('snet').press('End')
  await el('residlabel').filter({hasText:/[HL]1 residual/}).waitFor()
  await el('propdelay').filter({hasText:/Published delay −6.9 ms/}).waitFor()
  await el('evClose').click()
  await el('i').waitFor()
  await p.waitForURL(url=>url.hash==='#inference')
  await jump('teach','u')
  for(const w of [320,375,681,1120,1400])await layout('events',w)
  assert.ok(await app.evaluate(x=>x.isConnected),'iframe was replaced')
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  await b.close()
  if(out)fs.writeFileSync(path.join(out,'panels31.json'),JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
