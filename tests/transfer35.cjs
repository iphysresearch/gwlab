// Exercise the cross-page scientific handoff in an ordinary browser context.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const [base,out] = process.argv.slice(2)
const engine = process.env.BROWSER || 'chromium'
const ready = (page,id) => page.locator('#'+id+'[data-ready=true]').waitFor()
async function test() {
  const browser = await require('playwright')[engine].launch(
    engine==='chromium' ? {channel:process.env.CHROME_CHANNEL} : {})
  const r={engine,version:browser.version(),errors:[],passed:false}
  try {
    if(out) fs.mkdirSync(out,{recursive:true})
    const p=await browser.newPage({locale:'en-US',viewport:{width:1366,height:920}})
    p.setDefaultTimeout(50000)
    p.on('pageerror',e=>r.errors.push(e.message))
    p.on('response',res=>{if(res.status()>=400 && res.url().startsWith(base))r.errors.push([res.status(),res.url()])})
    const el=id=>p.locator('#'+id)
    const lang=async name=>{
      await el('gw-language').click()
      await p.waitForFunction(x=>document.documentElement.lang===x,name)
    }
    const shot=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.png',fullPage:true})}
    await p.goto(base+'#gallery')
    await el('gw-language').waitFor()
    assert.equal(await p.locator('html').getAttribute('lang'),'en')
    const cards=p.locator('#gallery a[data-topic]')
    assert.equal(await cards.count(),18)
    const words=await cards.evaluateAll(links=>links.map(a=>a.innerText+' '+a.querySelector('img').alt))
    assert.deepEqual(words.filter(t=>/[一-龥]/.test(t)),[])
    if(out) {
      for(const img of await el('gallery').locator('img').all()) await img.scrollIntoViewIfNeeded()
      await cards.evaluateAll(links=>Promise.all(links.map(a=>a.querySelector('img').decode())))
      await p.evaluate(()=>window.scrollTo(0,0))
      await shot('gallery-en')
    }
    await lang('zh-CN')
    await el('gallery').locator('[data-filter=wave]').click()
    const link=el('gallery').locator('[href="./network/blind.html"]')
    assert.match(await link.innerText(),/盲搜|搜寻|双星|双白矮星|噪声/)
    await link.click()
    await ready(p,'blind')
    assert.match(await el('candidateHint').innerText(),/独立/)
    const dest=new URL(await el('candidate').getAttribute('href'),p.url())
    assert.equal(dest.searchParams.get('from'),'blind')
    const params=['lon','lat','frequency','amplitude','inclination','days']
    r.transfer=Object.fromEntries(params.map(k=>{
      const val=dest.searchParams.get(k)
      assert(val && Number.isFinite(+val),k)
      return [k,Number(val)]
    }))
    assert(r.transfer.frequency>0 && r.transfer.amplitude>0)
    await lang('en')
    assert.match(await el('candidateHint').innerText(),/independent/i)
    await el('candidate').click()
    await ready(p,'joint')
    for(const reload of [false,true]){
      if(reload){await p.reload();await ready(p,'joint')}
      const q=new URL(p.url()).searchParams
      for(const [key,val] of Object.entries(r.transfer)) assert.equal(Number(q.get(key)),val,key)
      assert.equal(await el('source').inputValue(),'candidate')
      assert.match(await el('candidate').innerText(),/independent/i)
      assert(!/[一-龥]/.test(await el('joint').innerText()))
    }
    await shot('transfer-en')
    await p.setViewportSize({width:375,height:844})
    await lang('zh-CN')
    assert.match(await el('candidate').innerText(),/独立/)
    await shot('transfer-zh')
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    assert.deepEqual(r.errors,[])
    r.passed=true
  } finally {
    console.log(JSON.stringify(r))
    await browser.close()
  }
}
test().catch(err=>{console.error(err);process.exitCode=1})
