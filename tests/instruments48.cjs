const assert=require('node:assert/strict'),fs=require('node:fs'),pw=require('playwright')
const [base,out]=process.argv.slice(2),engine=process.env.BROWSER||'chromium'
const rec={engine,passed:false,errors:[],layouts:[],states:[]}
;(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 if(out)fs.mkdirSync(out,{recursive:true})
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1410,height:960}})
  p.on('pageerror',e=>rec.errors.push(e.message))
  p.setDefaultTimeout(70000)
  const el=id=>p.locator('#'+id)
  await p.goto(new URL('instruments/?lab=link',base).href,{waitUntil:'domcontentloaded'})
  for(const key of ['link','free','cavity']){
   if(key!=='link')await p.locator('#cases48 a[data-id='+key+']').click()
   await p.locator('#bench48[data-ready='+key+']').waitFor()
   const btn=el('motion48'),old=await btn.innerText()
   await btn.click();assert.notEqual(await btn.innerText(),old)
   const start=await el('result48').innerText(),slider=p.locator('#inputs48 input').first()
   await slider.press('End')
   assert.notEqual(await el('result48').innerText(),start)
   await el('reset48').click();assert.equal(await el('result48').innerText(),start)
   assert(!/NaN|Infinity/.test(start))
   await el('bench48').locator(':scope > details > summary').click()
   assert(await el('refs48').locator('a').count()>=1)
   for(const lang of ['zh','en']){
    if(lang==='en')await el('gw-language').click()
    await p.waitForFunction(en=>/[a-zA-Z]{3}/.test(document.querySelector('#head48').innerText)===en,lang==='en')
    for(const width of [1380,1031,390]){
     await p.setViewportSize({width,height:970})
     await p.waitForTimeout(165)
     const info=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,scene:document.getElementById('scene48').offsetWidth}))
     rec.layouts.push({key,lang,width,...info})
     assert(info.overflow<=1&&info.scene>240,JSON.stringify(rec.layouts.at(-1)))
     if(out&&width===(lang==='en'?390:1380))await p.evaluate(()=>window.scrollTo(0,0)),await p.screenshot({fullPage:true,path:out+'/'+key+'-'+lang+'.png'})
    }
   }
   await p.setViewportSize({width:1410,height:960});await el('gw-language').click()
  }
  await p.goto(new URL('network/voyage41.html?source=gb&years=4&day=1461&schedule=plan#w47',base).href,{waitUntil:'domcontentloaded'})
  for(const [name,triple] of [['plan',728],['offset',546]]){
   if(name==='offset')await el('profile47').selectOption(name)
   await p.waitForSelector('#v41[data-state=ready][data-map=ready] #save:enabled')
   const state=await el('stat48').evaluate(x=>({stats:JSON.parse(x.dataset.stats),snr:+document.querySelector('#snr').dataset.value,live:document.querySelector('#bars47').dataset.live}))
   rec.states.push(state)
   assert.equal(parseFloat(state.stats[1][1]),triple)
   assert(!state.live.includes('tianqin'))
   if(out)await el('w47').screenshot({path:out+'/'+name+'.png'})
  }
  assert(rec.states[0].snr>rec.states[1].snr)
  await el('gw-language').click()
  await p.getByText('Triple overlap',{exact:false}).first().waitFor()
  assert.deepEqual(rec.errors,[]);rec.passed=true
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>console.log(JSON.stringify(rec)))
