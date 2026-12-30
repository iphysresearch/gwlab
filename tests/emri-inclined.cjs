'use strict'
const {chromium,firefox}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const url=new URL('emri/inclined.html',process.argv[2]),out=process.argv[3],ff=process.env.BROWSER==='firefox'
const report={url:url.href,errors:[],states:[],passed:false}
;(async()=>{
 const b=await(ff?firefox:chromium).launch(ff?{headless:true}:{channel:process.env.CHROME_CHANNEL})
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  report.browser=b.version()
  const p=await b.newPage({locale:'en-US',viewport:{width:1400,height:1020}})
  p.setDefaultTimeout(110000)
  p.on('pageerror',e=>report.errors.push(e.message))
  const get=id=>p.locator('#'+id)
  const check=async (source,epoch,channel)=>{
   await p.locator('#inclinedLab[data-ready=true][data-source="'+source+'"][data-epoch="'+epoch+'"][data-channel="'+channel+'"]').waitFor()
   report.states.push([source,epoch,channel,await get('waveStatus').innerText()])
  }
  const shot=async s=>{if(out)await p.screenshot({path:path.join(out,s+'.png')})}
  await p.goto(url.href,{waitUntil:'domcontentloaded'})
  await check('pro',0,'12')
  await p.waitForFunction(()=>document.getElementById('coverage').innerText==='31 / 31')
  assert(!/[一-鿿]/.test(await p.locator('main').innerText()))
  await shot('inclined-en')
  const exportWave=async()=>{
   const pending=p.waitForEvent('download')
   await get('exportInclined').click()
   const d=await pending
   const stream=await d.createReadStream(),chunks=[]
   for await(const chunk of stream)chunks.push(chunk)
   const rows=Buffer.concat(chunks).toString().trim().split('\n')
   assert.equal(rows.length,3602)
   return rows
  }
  const first=await exportWave()
  await get('forward').click()
  await check('pro',14400,'12')
  const next=await exportWave()
  assert.equal(first.at(-1),next[1])
  report.boundary=next[1]
  await get('inclinedChannel').selectOption('A')
  await check('pro',14400,'A')
  assert.notEqual((await exportWave())[1].split(',')[3],next[1].split(',')[3])
  await p.locator('[data-case=retro]').click()
  await check('retro',0,'A')
  await get('window').press('End')
  await check('retro',7761600,'A')
  assert(Number.parseFloat(await get('ff').textContent())<0)
  await get('gw-language').click()
  await check('retro',7761600,'A')
  assert.match(await p.locator('h1').innerText(),/倾斜/)
  await get('viewReset').click()
  await get('play').click()
  await p.waitForFunction(()=>+document.getElementById('cursor').value>0)
  await get('play').click()
  await p.evaluate(()=>window.scrollTo(0,0))
  await shot('inclined-zh')
  await get('trackFile').setInputFiles('static/emri/inclined-pro.json')
  await check('local',0,'A')
  await get('trackFile').setInputFiles({name:'x.json',mimeType:'application/json',buffer:Buffer.from('{}')})
  await p.waitForFunction(()=>/文件未通过/.test(document.getElementById('notice').innerText))
  for(const width of [1100,828,390,320]){
   await p.setViewportSize({width,height:812})
   await p.waitForTimeout(110)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width)
   if(width===390)await shot('inclined-mobile')
  }
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  console.log(JSON.stringify(report));await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
