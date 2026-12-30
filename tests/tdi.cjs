'use strict'
// node tests/tdi.cjs https://HOST/gwlab/ [optional-output-folder]
const {chromium,firefox}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
async function test(){
 const ff=process.env.BROWSER==='firefox',out=process.argv[3]
 const url=new URL('tdi/',process.argv[2]).href
 if(out)fs.mkdirSync(out,{recursive:true})
 const b=await (ff?firefox:chromium).launch({headless:process.env.HEADED!=='1',...ff?{}:{channel:process.env.CHROME_CHANNEL}})
 const p=await b.newPage({locale:'zh-CN',viewport:{width:1440,height:960},reducedMotion:'reduce'})
 const report={url,version:b.version(),errors:[],views:[],rms:{},passed:false}
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
 p.setDefaultTimeout(70000)
 const q=s=>p.locator(s),text=s=>q(s).innerText(),click=s=>q(s).click()
 const shot=async name=>out&&p.screenshot({path:path.join(out,name+'.png'),fullPage:true})
 const ready=()=>q('#lab[aria-busy=false]').waitFor()
 const measure=async name=>{await ready();const x=(await q('#residuals b').allTextContents()).map(Number);report.rms[name]=x;return x}
 const slider=(name,val)=>q('#'+name).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))},val)
 try{
  await p.goto(url)
  let x=await measure('orbit')
  report.emissionLag=await text('#lag')
  assert.match(report.emissionLag,/^≈ 3\.(6[4-9]|70) ps$/)
  assert(x[2]<1e-8&&x[2]>1e-12)
  assert.equal(await q('#paths button').count(),16)
  assert.equal(await q('#readings tr').count(),6)
  for(const w of [1440,960,768,390,320]){
   await p.setViewportSize({width:w,height:900})
   await p.waitForTimeout(180)
   const dims=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth])
   assert(dims[1]<=dims[0]+1,JSON.stringify(dims))
   report.views.push(dims)
   if(w===1440||w===320)await shot('tdi-'+w)
  }
  await p.setViewportSize({width:1350,height:960})
  const pixels=()=>q('#constellation').evaluate(c=>c.toDataURL().slice(-200))
  const initial=await pixels()
  await click('#timeline');await shot('time-path')
  assert.notEqual(await pixels(),initial)
  await click('#jump');assert.match(await text('#count'),/8 \/ 8/)
  assert.equal(await q('#timeline').getAttribute('aria-pressed'),'true')
  await click('#timeline')
  await click('#terms summary');await q('#termRows tr').first().waitFor();assert.equal(await q('#termRows tr').count(),16)
  await click('#pickMode [data-mode="1"]');assert.equal(await q('#termRows tr').count(),8)
  await click('#pickMode [data-mode="0"]');assert.equal(await q('#termRows tr').count(),4)
  await click('#pickMode [data-mode="2"]')
  await click('#walk');await p.waitForFunction(()=>document.getElementById('count').innerText.includes('2 / 8'));await click('#walk')
  await click('[data-preset="equal"]');assert.deepEqual(await measure('equal'),[0,0,0])
  await click('[data-preset="frozen"]');x=await measure('frozen');assert(x[0]&&x[1]===0&&x[2]===0)
  await click('[data-preset="bias"]');x=await measure('bias');assert(x[2]>report.rms.orbit[2]*100)
  await q('#vertex').selectOption('2');await ready();assert.match(await text('#pickMode'),/Y₂/)
  await q('#vertex').selectOption('3');await ready();assert.match(await text('#pickMode'),/Z₂/)
  await slider('laser',0);assert.deepEqual(await measure('off'),[0,0,0])
  await slider('h',0);await ready()
  await click('#reset');assert.deepEqual(await measure('reset'),report.rms.orbit)
  await click('[data-view=spectrum]');assert.match(await text('#caption'),/Hann/)
  await shot('spectrum')
  await slider('time',877);assert.match(await text('#elapsed'),/1754/)
  await click('#clock');await p.waitForTimeout(300);await click('#clock');assert.notEqual(await text('#elapsed'),'+1754 s')
  const [d]=await Promise.all([p.waitForEvent('download'),click('#export')])
  const lines=fs.readFileSync(await d.path(),'utf8').trim().split('\n')
  assert.equal(lines.length,2049)
  const width=lines[0].split(',').length
  assert.equal(width,57)
  assert(lines.every(l=>l.split(',').length===width&&!/NaN|Infinity|undefined/.test(l)))
  report.csv=[lines.length-1,width]
  await click('#methods summary')
  assert(await q('#methods math').count()>=7)
  await p.setViewportSize({width:320,height:640})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(report.errors,[]);report.passed=true
 }finally{
  if(out)fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2))
  await b.close()
 }
 console.log(JSON.stringify(report))
}
test().catch(e=>{console.error(e);process.exitCode=1})
