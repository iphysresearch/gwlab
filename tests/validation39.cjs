'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
;(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true})
 const b=await require('playwright')[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  const page=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:940}})
  const log={engine,errors:[],layouts:[]}
  page.on('pageerror',e=>log.errors.push(e.message))
  page.setDefaultTimeout(50000)
  const id=x=>page.locator('#'+x)
  await page.goto(new URL('network/validation39.html',base).href)
  await page.locator('#validation39[data-ready=true]').waitFor()
  log.version=await page.evaluate(async()=> (await (await fetch('../RELEASE.json')).json()).version)
  assert.match(await id('coverage39').innerText(),/111\/128.*109\/128/)
  await id('next39').click()
  assert.equal(await id('id39').inputValue(),'1')
  await id('prev39').click()
  for(const lang of ['zh','en']){
   if(lang==='en'){
    await id('gw-language').click()
    await page.waitForFunction(()=>document.querySelector('#intro').textContent.includes('128 simulated'))
    assert(!/[\u4e00-\u9fa5]/.test(await id('validation39').innerText()))
   }
   for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:930})
    await page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});return document.fonts.ready})
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    log.layouts.push({lang,width,overflow});assert(overflow<=1,JSON.stringify(log.layouts))
    if(out&&width>320)await page.screenshot({path:out+'/'+lang+width+'.png',fullPage:true})
   }
  }
  await id('metric39').selectOption('6')
  assert.match(await id('unit39').innerText(),/48\/128.*placeholder/)
  await id('metric39').selectOption('0')
  await id('crowd39').check()
  assert.match(await id('coverage39').innerText(),/17\/24.*16\/24/)
  await id('mission39').selectOption('Taiji');await id('metric39').selectOption('6');await id('level39').selectOption('0.8')
  const n=await page.locator('#id39 option').count()
  assert(n>0&&n<24)
  await page.locator('#validation39 summary').click()
  assert(await page.locator('#rank39 svg').isVisible())
  const waiting=page.waitForEvent('download')
  await id('save39').click()
  const dl=await waiting,body=fs.readFileSync(await dl.path(),'utf8')
  assert.match(body,/true_fmin1_bins_zero_if_empty,true_band1_empty/)
  assert.equal(body.trim().split('\n').length,2*n+1)
  if(out)fs.writeFileSync(out+'/'+dl.suggestedFilename(),body)
  assert.deepEqual(log.errors,[])
  console.log(JSON.stringify({...log,passed:true,n}))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
