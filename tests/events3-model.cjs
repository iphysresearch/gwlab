'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
;(async()=>{
 const {anchor,stepMS,offset,at,gps,rms,power,spectrogram,check,intervals,csv,spectraCSV}=await import('../static/events/model.mjs')
 const dir=__dirname+'/../static/events/'
 const meta=JSON.parse(fs.readFileSync(dir+'catalog.json'))
 assert.equal(meta.before,anchor)
 assert.equal(meta.fs,4096)
 assert.equal(meta.events.length,5)
 const refs=[-1.961917,8.851462,6.664035,7.415624,-3.234348,-3.685557,-8.382142,5.936488,3.502399,1.946275,3.910157,3.271962,2.090144]
 const rows=[]
 for(const event of meta.events){
   const raw=fs.readFileSync(dir+event.name+'.json')
   assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),event.sha256)
   const {streams}=check(JSON.parse(raw),event)
   assert(Math.abs(offset(event))<=stepMS/2)
   assert(event.snr>0&&event.mc[1]<0&&event.mc[2]>0)
   for(const [site,series] of Object.entries(streams)){
     const file=event.files[site]
     assert(file.url.startsWith('https://gwosc.org/'))
     assert.equal(file.sha256.length,64)
     assert(file.dqMask.every(i=>(i&7)===7)&&file.injMask.every(i=>(i&1)===1))
     // Independently generated with np.fft.rfft(np.hanning(257)[:-1]*x,512)[15].
     assert(Math.abs(power(series,0)[10]-refs[rows.length])<3e-6)
     const {frames,lo,hop}=spectrogram(series)
     assert.deepEqual(frames[-lo/hop],power(series,0))
     assert(frames.every(frame=>frame.every(Number.isFinite)))
     for(const k of [-2457,0,1433])assert(Number.isFinite(rms(series,k)))
     rows.push({event,site,series})
   }
 }
 assert.equal(rows.length,13)
 assert.equal(gps(rows[0].event,0),'1126259462.399902343750')
 assert.equal(at(rows[0].event,0),-.09765625)
 assert.equal(rows[0].series.white[anchor],.9869631)
 assert.equal(rows[0].series.psd[130],9.322452e-47)
 const pair=[rows[0],rows[8]]
 for(const interval of intervals){
   const lines=csv(pair,interval).trim().split('\n')
   assert(lines.every(r=>r.split(',').length===9))
   const zero=lines.find(l=>l.startsWith('0,')).split(',')
   assert.equal(zero[1],gps(rows[0].event,0))
   assert.equal(+zero[6],0)
   assert.equal(+zero[8],rows[8].series.white[anchor])
 }
 assert.equal(spectraCSV(pair).trim().split('\n').length,632)
 console.log(JSON.stringify({passed:true,events:meta.events.length,streams:rows.length,frequencyHz:120}))
})().catch(e=>{console.error(e);process.exitCode=1})
