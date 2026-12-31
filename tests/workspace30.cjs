'use strict'
const assert=require('node:assert/strict')
const {chromium,firefox}=require('playwright'),fs=require('node:fs'),path=require('node:path')
const root=new URL(process.argv[2]),out=process.argv[3],ff=process.env.BROWSER==='firefox'
const report={site:root.href,errors:[],pages:[],passed:false}
;(async()=>{
 const b=await (ff?firefox:chromium).launch(ff?{headless:process.env.HEADED!=='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']})
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  report.browser=b.version()
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1340,height:940}})
  const get=id=>p.locator('#'+id),lang=get('gw-language'),menu=p.locator('#sitebar .sb-mobile')
  const link=key=>p.locator('[data-route29="'+key+'"]')
  p.setDefaultTimeout(65000)
  p.on('pageerror',e=>report.errors.push(e.message))
  async function shot(name){if(out)await p.screenshot({path:path.join(out,name+'.png')})}
  const go=url=>p.goto(new URL(url,root).href,{waitUntil:'domcontentloaded',timeout:100000})
  async function layout(label){
    const state=await p.evaluate(()=>({
      width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
      active:document.querySelector('#sitebar [aria-current="page"]')?.textContent.trim(),
      chinese:/[一-龥]/.test(document.querySelector('main')?.innerText||'')
    }))
    report.pages.push({label,...state})
    assert(state.overflow<=1,label+JSON.stringify(state))
    assert(state.active,label)
    if(label.endsWith('-en'))assert(!state.chinese,label)
    await shot(label)
  }
  await go('./')
  const topic=p.locator('.topics30 [data-filter=gravity]')
  await topic.click()
  assert.equal(await p.locator('#gallery [data-topic]:visible').count(),3)
  await link('labdir').click()
  await get('lab-query').waitFor()
  const rows=p.locator('#lib-results .lib-link')
  assert.equal(await rows.count(),55)
  await layout('library-zh')
  await lang.click()
  for(const [text,key] of [['trans-dimensional','transband'],['hierarchical','hierarchy'],['mixture inference','mixture'],['global fit','globalFit'],['selection effects','selection'],['TDCII','challenge'],['blind search','blind'],['frequency and sky posterior','frequencySky']]){
    await get('lab-query').fill(text)
    assert.equal(await p.locator('#lib-results [data-experiment="'+key+'"].lib-link').count(),1)
  }
  await get('lab-query').fill('inclined Kerr')
  assert.equal(await rows.count(),1)
  await p.locator('.lib-star').click()
  await p.reload({waitUntil:'domcontentloaded'})
  await p.locator('#lib-groups [data-filter=stars]').click()
  assert.equal(await rows.getAttribute('data-experiment'),'inclined')
  await layout('favorites-en')
  await get('sb-search').click()
  const search=p.locator('#gw-finder input')
  await search.fill('MPI')
  await search.press('Enter')
  await get('case30').waitFor()
  const d=await p.evaluate(async()=>await (await fetch('mpi30.json')).json())
  assert.equal(await get('time').innerText(),d.tEnd.toFixed(3)+' M')
  assert.match(await get('method30').innerText(),/2,671,048/)
  await layout('restart-en')
  for(const [i,q] of d.tests.entries()){
    await get('case30').selectOption(String(i))
    assert.equal(await get('result30').innerText(),q.exact?'Bitwise agreement':'Differences detected')
    assert.deepEqual(await p.locator('#deltas30 tr td:not(:first-child)').allTextContents(),
      [q.fine,q.coarse].flatMap(r=>[r.interiorChanged,r.ghostChanged].map(n=>n.toLocaleString('en-US'))))
  }
  await get('frame').press('Home')
  assert.equal(await get('time').innerText(),d.frames[0].t.toFixed(3)+' M')
  await link('labdir').click()
  await p.locator('.lib-recent [data-experiment=nr]').waitFor()
  for(const width of [320,375,1031]){
    await p.setViewportSize({width,height:840})
    await layout('library-'+width+'-en')
  }
  await p.locator('#lib-results [data-experiment=posterior]').click()
  const scene=p.frameLocator('#gw20-legacy')
  await scene.locator('#gw-u-nav-single17[aria-selected=true]').waitFor()
  await scene.locator('#gw-u-nav-multi17').click()
  assert.equal(new URL(p.url()).searchParams.get('view'),'multi')
  await p.keyboard.press('Control+k')
  await search.fill('spacetime strain')
  await shot('finder')
  await search.press('Enter')
  await scene.locator('#gw-nav [data-go=field].on').waitFor({state:'attached'})
  await link('solar').click()
  await p.waitForURL(url=>url.hash==='#solar'&&!url.searchParams.has('view'))
  await scene.locator('#gw-nav [data-go=solar].on').waitFor({state:'attached'})
  await p.goBack()
  await scene.locator('#gw-nav [data-go=field].on').waitFor({state:'attached'})
  await link('sources').click()
  await p.waitForURL(url=>url.pathname.includes('/sources/'))
  await p.locator('html[lang=en] #sitebar [aria-current=page]').waitFor({state:'attached'})
  await get('ref-query').fill('Drasco')
  await p.locator('#emri:visible').waitFor()
  await layout('sources-en')
  await get('ref-query').fill('zzyyxxmissing')
  assert.equal(await get('ref-count').innerText(),'No results')
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
   console.log(JSON.stringify(report))
   if(out)fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2))
   await b.close()
 }
})().catch(err=>{console.error(err);process.exitCode=1})
