'use strict'
const playwright=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const engine=process.env.BROWSER||'chromium',base=process.argv[2].replace(/\/?$/,'/'),out=process.argv[3]
const report={passed:false,engine,errors:[],layouts:[]}
// Synthetic HDF5 (h5py), data/time=5*arange(512), data/XYZ=resize([1,2,0,-2,-1],(3,512))*1e-21, data/gb=.75*XYZ.
const hdf5=require('node:zlib').inflateSync(Buffer.from('eNrt239onHcdwPHLLz1qnTeZEsv+OKRIkDDyR5Boy7xJOuJWurNmM5thu9Zsu81Mzxln3OI8Nc5sxnrWqHGL8+zCyB9FDikSbP84pEiQIPdHkSBFDu0fQYoECSN/FOvS53W6BDYUhQ72ef558Tzf9/e+ee558gQeyLNDg7e/c8++PantLZ1OdaYyqdduV23Vp3but8YLbOMMl9pbx9uujXU7fqPP390NHz10aLu+umtrrdPsSkynYnsrbkOHbstvO2K/dZeutO/sxo5NHHvt/Tj0P677evfvUEeyX+z6z+7fge64f+P+/ff9m209L7t2dhOPPPbgte7e+67tP3x85/N14L9c95NH7hrcvoNb9122Y+fn7b6PY3u950BX8p21tfaTX+i2NgdazyF2vDq+PXJj9qO++1yq/x2p/qu+765Xj26Pt7e3tyXPheTzOtoG0rsecbv+sr4Zt5tyift5C/v5Yd6aWL7N/qD92+1/3P6d9o8k5vKOfyKxftT4sPG7jd9j/FPG7zV+n/FPGx81fr/xB1hIbLJ8LDF73DwWPmP+WGKVuQfNZ/kh8x82n4Wi+Y+Yz9yj5rP8WfPHzWfhMfM/Zz5znzefuVJihU32fcHns8Hs44kl1pn5onVZY2oiMc8qN5j7kvXZZN8T1meD2S9bn3VmJq3PGlNfsT6r3GDuSeuzyb6nrM8Gs1PWZ52Zr1qfNaaetj6r3GDua9Znk91l4yyywmU2mf66n5sjLHOJDW4x+43EIZY4zzrXmflm4gALnGGNa0xNJ/Ywz0lWucINdn/L+bPICpfZZPoZ588RlrnEBreY/bbzZ4nzrHOdmRnnzwJnWOMaU886f+Y5ySpXuMHu55w/i6xwmU2mv+P8OcIyl9jgFrOzzp8lzrPOdWa+6/xZ4AxrXGPqhPNnnpOscoUb7P6e82eRFS6zyc6KeexljsMscooVLnKZq2xyk+nvJ97MPg5yhOMsc45LPMcGL3GLe0+6PuznEEdZ4jTneZp1XuA6rzDzg8T9HOBhFjjBGS6wxvNc42Wm5hJvYg8PMs8xTnKWVZ7hCi9yg50/dP3ZyxyHWeQUK1zkMlfZ5CbTP3L92cdBjnCcZc5xiefY4CVuce+PXX/2c4ijLHGa8zzNOi9wnVeYmXf9OcDDLHCCM1xgjee5xstM/cT1Zw8PMs8xTnKWVZ7hCi9yg53Pu/7sZY7DLHKKFS5ymatscpPpF1x/9nGQIxxnmXNc4jk2eIlb3Lvg+rOfQxxlidOc52nWeYHrvMLMT11/DvAwC5zgDBdY43mu8TJTL7r+7OFB5jnGSc6yyjNc4UVusPNnrj97meMwi5xihYtc5iqb3GRnNfEGdvP97OWHmOMdHOb9LPJxTvEZVvg8F/kLLvM3XOUf2ORfucl/MP3zxHfzZn6AffwIB3mEIzzOcT7BMp/jHF/kEn/Jc/wtG/wjL/Fv3GL7Kb83fC+z/CD7eSuHeJSjfIglPslpnuA8T/E0f8U6f8cL/BPX+Xde4dte8vvJfdzPWzjAj/Ew72GBj3KCT3OGJ7nAl1njr3mev+ca/8zLfOWlXPJeqeNfLynK73vjNwSt96eVO964a7386Hn7W/W9Uk9i8loo1ZHa/V7p//WeqbLPJ/Xt/Ikmr+v3cdcLN+w585eTBxJPHdh5/NRZ42ejiy666KKLLrrooosuuuiiiy666KKLLrrooosuuuiiiy666KKLLrrooosuuuiiiy666KKLLrrooosuuuvXXb//h6je+Wb8f4hX1t/zrhN3zx5IXDiw8/jCWeNno4suuuiiiy666KKLLrrooosuuuiiiy666KKLLrrooosuuuiiiy666KKLLrrooosuuuiiiy666KKLLrrr1/0TPpiH0g==','base64'))
const file=(name,buffer)=>({name,buffer,mimeType:'application/octet-stream'})
function mldc(){
 const n=8192,bin=Buffer.alloc(n*32)
 for(let i=0;i<n;i++)for(let j=0;j<4;j++)bin.writeDoubleLE(j?1e-20*Math.cos(2*Math.PI*i*j/100):i*15,32*i+8*j)
 const xml='<XSIL><XSIL Type="TDIObservable"><XSIL Type="TimeSeries"><Param Name="Cadence" Unit="Second">15</Param>'+
 '<Array Name="t,Xf,Yf,Zf" Type="double"><Dim Name="Records">4</Dim><Dim Name="Length">8192</Dim>'+
 '<Stream Encoding="Binary,LittleEndian">test.bin</Stream></Array></XSIL></XSIL></XSIL>'
 return [file('test.xml',Buffer.from(xml)),file('test.bin',bin)]
}
;(async()=>{
 const b=await playwright[engine].launch(engine==='chromium'?{channel:process.env.CHROME_CHANNEL}:{})
 try{
  if(out)fs.mkdirSync(out,{recursive:true})
  report.version=b.version()
  const p=await b.newPage({locale:'en-US',viewport:{width:1440,height:1040}})
  p.setDefaultTimeout(15000)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('request',r=>{if(r.method()!=='GET'||(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin))report.errors.push(r.method()+' '+r.url())})
  p.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())})
  const el=id=>p.locator('#'+id),txt=id=>el(id).innerText()
  async function ready(kind,start=0){
    await p.waitForSelector('#challenge[data-ready=true][data-kind="'+kind+'"][data-start="'+start+'"]')
    return el('challenge').evaluate(n=>({...n.dataset}))
  }
  async function size(width,lang){
   await p.setViewportSize({width,height:900});await p.waitForTimeout(120)
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   report.layouts.push([width,lang,overflow])
   assert(overflow<=1,JSON.stringify(report.layouts))
   assert.equal(/[\u3400-\u9fff]/.test(await txt('challenge')),lang==='zh')
   if(out&&(width===1440||width===375))await p.screenshot({path:path.join(out,'challenge-'+lang+'-'+width+'.png'),fullPage:true})
  }
  async function csv(){
   const [d]=await Promise.all([p.waitForEvent('download'),el('save').click()])
   const rows=fs.readFileSync(await d.path(),'utf8').trim().split('\n')
   return rows.map(r=>r.split(','))
  }
  await p.goto(base+'network/challenge.html')
  report.demo=await ready('demo')
  assert.equal(report.demo.missing,'900');assert.equal(report.demo.segments,'12')
  await size(1440,'en');await size(320,'en')
  await el('gw-language').click();await size(375,'zh');await size(768,'zh')
  await el('gw-language').click();await size(1200,'en')
  await p.evaluate(()=>{document.getElementById('next').click();document.getElementById('cancel').click()})
  await ready('demo');assert.match(await txt('notice'),/cancelled/i)
  await el('next').click();await ready('demo',65536)
  await el('target').fill('7.5')
  await el('go').click()
  assert.equal(await el('spectrum').getAttribute('aria-valuenow'),'307')
  await el('fft').selectOption('4096');await ready('demo',65536)
  assert.equal(await el('spectrum').getAttribute('aria-valuenow'),'154')
  await el('scale').selectOption('PSD')
  await el('log').uncheck()
  await el('spectrum').press('Home')
  assert.equal(await el('spectrum').getAttribute('aria-valuenow'),'1')
  await el('files').setInputFiles(file('test.h5',hdf5))
  report.training=await ready('TDCII-train')
  assert.equal(await txt('size'),'256')
  const before=await csv()
  assert.equal(before.length,130)
  await el('component').selectOption('gb');await ready('TDCII-train')
  const after=await csv(),peak=rows=>Math.max(...rows.slice(1).map(a=>+a[3]))
  assert.equal(after[1].at(-1),'gb')
  report.psdRatio=peak(after)/peak(before)
  assert(Math.abs(report.psdRatio-.0625)<1e-12)
  const [meta,bin]=mldc()
  await el('files').setInputFiles([meta,bin]);report.mldc=await ready('MLDC')
  assert.equal(report.mldc.dt,'15')
  await el('basis').selectOption('XYZ');await ready('MLDC')
  const x=await csv()
  assert.equal(x[0][1],'X_PSD_per_Hz')
  assert.equal(x[1][5],'fractional_frequency')
  await el('files').setInputFiles([meta,{...bin,name:'wrong.bin'}])
  await p.waitForFunction(()=>document.getElementById('notice').innerText.includes('matching'))
  await ready('MLDC')
  await el('files').setInputFiles(file('wrong.hdf5',bin.buffer))
  await p.waitForFunction(()=>document.getElementById('notice').innerText.includes('Choose one'))
  await ready('MLDC')
  await el('example').click();await ready('demo')
  assert.equal(await txt('notice'),'')
  assert.deepEqual(report.errors,[])
  report.passed=true
 }finally{
  console.log(JSON.stringify(report))
  if(out)fs.writeFileSync(path.join(out,'challenge36-'+engine+'.json'),JSON.stringify(report,null,2))
  await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
