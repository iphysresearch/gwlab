import {fs,anchor,stepMS,rangeMS,intervals,traces,rms,at,gps,csv,spectraCSV,check} from './model.mjs'
import {timePlot,noisePlot,nearest,renderCursor} from './plots.mjs'

const $=s=>document.getElementById(s)
const phrases={
 populations:['群体分析','Populations'],timingView:['多站时差','Detector lags'],compareView:['双列对比','Compare records'],
 timingTitle:['地面引力波多站时差','Ground detector time lags'],
 title:['地面引力波事件对比','Ground-based event comparison'],
 advanced:['GW150914 双站分析 ↗','GW150914 detector analysis ↗'],
 white:['白化','Whitened'],strain:['带通应变','Bandpass'],
 window:['时间窗','Window'],cursor:['相对目录时刻','Time from catalog GPS'],
 dual:['同一事件双站','H1 + L1'],reset:['重置','Reset'],save:['应变 CSV ↓','Strain CSV ↓'],
 failed:['数据读取失败，请重试。','Unable to load event data. Please retry.'],
 retry:['重试','Retry'],zero:['回到零点','Zero'],
 asd:['事件外噪声谱','Off-source noise'],
 asdnote:['纵轴为振幅谱密度，按对数刻度显示。水平移动游标可比较两段记录在同一频率处的背景噪声。窄峰可能来自仪器谱线。','The log scale shows amplitude spectral density. Move the cursor to compare noise at the same frequency. Narrow peaks can come from instrumental lines.'],
 method:['如何读图','Reading the comparison'],
 timing:['零点取 GWTC-1 的 GPS 字段，公开精度为 0.1 秒。两列各用最近的原始采样点作为索引零，图下方给出实际采样偏移。跨事件游标比较相对时间。同一事件保留各站原始时钟，不做时移或反相。','Zero follows the GWTC-1 GPS field, published to 0.1 s. Each column uses the nearest original sample as index zero. The true sample offset appears under the plot. The cursor compares relative times across events. For the same event, detector records retain their original clocks and signs.'],
 estimator:['数据取自 32 秒、4096 Hz 的公开校准应变。各站单独用前后各 14 秒估计 Welch 功率谱，排除中间 4 秒。带通与白化都采用 35–350 Hz 余弦边缘滤波。白化后的 σ 取事件外均方根，局部 RMS 取游标附近 205 个样点。带通图保留仪器窄线，切换到白化可减弱其影响。','Each calibrated record spans 32 s at 4096 Hz. Per detector, Welch spectra use the first and last 14 s, excluding the central 4 s. Both traces use a 35–350 Hz band with cosine edges. The whitened scale σ is the off-source RMS. Local RMS spans 205 samples around the cursor. The bandpass view retains narrow lines that whitening can suppress.'],
 caution:['短时傅里叶变换始终使用白化数据，256 点 Hann 窗，步长 8 点。颜色表示相对该频率事件外平均功率的比值，显示范围 −8 至 +16 dB。峰值可能受噪声影响，不据此判断显著性或传播时差。网络信噪比取自目录。源系啁啾质量括号内为目录的 90% 可信区间。','The STFT always uses whitened samples with a 256-point Hann window and an 8-sample hop. Color encodes power relative to the off-source mean in each frequency bin, clipped visually to −8 through +16 dB. Noise affects the peaks. Significance and travel times cannot be inferred from them. The catalog supplies network SNR and the source-frame chirp mass with its 90% credible interval.'],
 credits:['数据经 GWLab 截取与处理，来源为 LIGO、Virgo 和 GWOSC。','GWLab excerpts and processes LIGO and Virgo strain from GWOSC.'],
 paper:['目录论文','Catalog paper'],data:['原始文件及校验值','Raw files and checksums'],
 docs:['处理方法','Methods'],sources:['数据与文献','Sources']
}
const colors={H1:'#64e3ef',L1:'#ffbb69',V1:'#b29bff'}
const sites={H1:'Hanford',L1:'Livingston',V1:'Virgo'}
const root=$('events'),noise=$('noise'),epoch=$('epoch')
const q=new URLSearchParams(location.search)
const timing=q.get('view')==='timing'
root.dataset.view=timing?'timing':'compare'
$(timing?'openTiming':'openCompare').setAttribute('aria-current','page')
let session
let language=window.GWEnglish?.lang==='en',catalog,applied=[],revision=0,bin=130
let mode=q.get('mode')==='strain'?'strain':'white'
let windowId=['0','1','2'].includes(q.get('window'))?Number(q.get('window')):0
let k=Number.isInteger(+q.get('sample'))?+q.get('sample'):0
const cache=new Map()
const elements=[0,1].map(i=>{
 const fragment=$('view').content.cloneNode(true)
 const section=fragment.querySelector('section')
 const node=selector=>section.querySelector(selector)
 node('label b').textContent='AB'[i]
 $('compare').append(fragment)
 return {section,node,selector:node('.pick'),plot:node('.plot')}
})
function tr(zh,en){return language?en:zh}
const text=id=>phrases[id][+language]
const signed=(n,d=2)=>(n>0?'+':'')+n.toFixed(d).replace('-','−')
function prompt(el,name){
 el.setAttribute('aria-label',name)
}
function labels(){
 language=window.GWEnglish?.lang==='en'
 document.title=text(timing?'timingTitle':'title')+' · GWLab'
 root.querySelectorAll('[data-t]').forEach(el=>{el.textContent=text(el.dataset.t)})
 if(timing){
   root.querySelector('h1').textContent=text('timingTitle')
   session?.labels()
   return
 }
 prompt($('window'),text('window'))
 prompt(epoch,text('cursor'))
 prompt(noise,text('asd'))
 elements.forEach(({selector},i)=>prompt(selector,tr('事件 ','Event ')+'AB'[i]))
 $('dual').title=tr('在同一 GPS 时间轴上对比 A 事件的 H1 与 L1','Compare H1 and L1 for event A on the same GPS axis')
 if(applied.length)update()
}
window.addEventListener('gw-language',labels)
labels()

function failure(){
 $('error').hidden=false
 $('error').querySelector('span').textContent=text('failed')
 $('compare').hidden=true
 root.setAttribute('aria-busy','false')
}
async function load(event){
 if(!cache.has(event.key)){
   const pending=(async()=>{
     const r=await fetch(new URL(event.name+'.json',import.meta.url))
     if(!r.ok)throw Error(event.name)
     const bytes=await r.arrayBuffer()
     if(globalThis.crypto?.subtle){
       const digest=await crypto.subtle.digest('SHA-256',bytes)
       const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
       if(hex!==event.sha256)throw Error('Event checksum mismatch')
     }
     return check(JSON.parse(new TextDecoder().decode(bytes)),event)
   })()
   cache.set(event.key,pending)
   pending.catch(()=>cache.delete(event.key))
 }
 return cache.get(event.key)
}
const defaults=['GW150914-H1','GW170814-L1']
let keys=[q.get('a')||defaults[0],q.get('b')||defaults[1]]
function choose(i,next,site){
 const row=catalog.find(t=>t.name===next)
 const det=site in row.files?site:'H1'
 keys[i]=next+'-'+det
 refresh(true)
}
function locationState(){
 if(!applied.length||root.getAttribute('aria-busy')==='true')return
 const params=new URLSearchParams({a:keys[0],b:keys[1],mode,window:windowId,sample:k})
 history.replaceState(null,'',location.pathname+'?'+params.toString()+location.hash)
}
function pending(v){
 root.setAttribute('aria-busy',String(v))
 for(const s of ['save','saveNoise','dual'])$(s).disabled=v
}
async function refresh(sync){
 const current=++revision
 pending(true)
 $('error').hidden=true
 try{
   const pair=await Promise.all(keys.map(async(key,i)=>{
     const [name,site]=key.split('-')
     const event=catalog.find(r=>r.name===name)
     const series=(await load(event)).streams[site]
     return {event,site,series,ink:colors[site]}
   }))
   if(current!==revision)return
   applied=pair
   $('compare').hidden=false
   pending(false)
   update()
   if(sync)locationState()
 }catch(e){if(current===revision)failure()}
}
async function start(){
 pending(true)
 try{
   const r=await fetch(new URL('catalog.json',import.meta.url))
   if(!r.ok)throw Error('Catalog')
   const metadata=await r.json()
   if(metadata.schema!=='gwlab.events/1'||metadata.fs!==fs||metadata.before!==anchor)throw Error('Catalog version')
   catalog=metadata.events
   if(timing){
     if(session){await session.reload();return}
     const {startTiming}=await import('./timing.mjs')
     session=startTiming({catalog,load,pending,failure,colors,sites,tr,q,download})
     await session.reload()
     return
   }
   elements.forEach(({selector},i)=>{
     selector.replaceChildren(...catalog.map(e=>new Option(e.name,e.name)))
     if(!catalog.some(e=>Object.keys(e.files).some(det=>e.name+'-'+det===keys[i])))keys[i]=defaults[i]
     selector.onchange=()=>choose(i,selector.value,keys[i].split('-')[1])
   })
   await refresh(false)
 }catch(e){failure()}
}
function update(){
 const same=applied[0].event.name===applied[1].event.name
 const pair=same&&applied[0].site!==applied[1].site?applied.map(a=>a.site).sort().join(''):'H1L1'
 $('openTiming').href='?view=timing&event='+applied[0].event.name+'&pair='+pair
 $('window').value=String(windowId)
 for(const id of ['white','strain'])$(id).setAttribute('aria-pressed',String(mode===id))
 const [lo,hi]=rangeMS(intervals[windowId])
 k=Math.max(lo,Math.min(hi,k))
 epoch.min=lo;epoch.max=hi
 applied.forEach(({event,site,ink},i)=>{
   const {section,node,selector,plot}=elements[i]
   selector.value=event.name
   section.dataset.event=event.name
   section.dataset.site=site
   section.style.setProperty('--tint',ink)
   section.setAttribute('aria-label',event.name+' '+site)
   node('.sites').replaceChildren(...traces.filter(s=>s in event.files).map(s=>{
     const b=document.createElement('button')
     b.textContent=s;b.title=sites[s];b.dataset.site=s
     b.setAttribute('aria-pressed',String(s===site))
     b.onclick=()=>{if(s!==site)choose(i,event.name,s)}
     return b
   }))
   node('.snr').textContent=tr('目录网络信噪比 ','Catalog SNR ')+event.snr.toFixed(1)
   const [m,l,h]=event.mc
   node('.mass').textContent=tr('啁啾质量 ','Chirp mass ')+m.toFixed(1)+' ('+(m+l).toFixed(1)+'–'+(m+h).toFixed(1)+') M☉'
   node('.timegps').textContent='GPS '+event.gps
   node('.where').textContent=site+' · '+sites[site]
   node('.raw').href=event.catalog.replace('/json/','/html/')+'/'
   node('.raw').title=event.key
   prompt(plot,'AB'[i]+' '+event.name+' '+site+' '+text('cursor'))
   plot.setAttribute('aria-valuemin',String(lo));plot.setAttribute('aria-valuemax',String(hi))
 })
 $('caption').textContent=same?tr('两列共享同一 GPS 时刻，保留原始站间时差。','The columns share one GPS clock and retain detector delays.'):tr('游标同步相对时间。每个事件的零点取各自的目录 GPS 时刻。','Cursors follow the same relative time. Each event uses its own catalog GPS epoch.')
 $('selected').textContent=tr('正在对比 ','Comparing ')+applied.map(p=>p.event.key+' '+p.site).join(' / ')+tr('。拖动曲线或用左右键细调游标。按住 Shift 可每次移动 10 个样点。','. Drag over a plot or use the arrow keys. Hold Shift to step by 10 samples.')
 draw()
}
function draw(){
 if(!applied.length)return
 let peak=0
 for(const p of applied){
   const [lo,hi]=rangeMS(intervals[windowId])
   for(let j=lo-1;j<=hi+1;j++)peak=Math.max(peak,Math.abs(p.series[mode][anchor+j]))
 }
 const power=10**Math.floor(Math.log10(peak))
 const limit=Math.ceil(peak*1.02/power*2)*power/2
 applied.forEach((p,i)=>timePlot(elements[i].plot,p,intervals[windowId],mode,limit,language))
 noisePlot(noise,applied)
 move(k);frequency(bin)
}
function move(value){
 if(!applied.length)return
 k=Math.max(+epoch.min,Math.min(+epoch.max,Math.round(value)))
 epoch.value=String(k)
 $('stamp').textContent=signed(stepMS*k,3)+' ms'
 epoch.setAttribute('aria-valuetext',$('stamp').textContent)
 applied.forEach(({event,series},i)=>{
   const {plot,node}=elements[i]
   renderCursor(plot,k)
   const dt=signed(at(event,k),4)+' ms'
   plot.setAttribute('aria-valuenow',String(k))
   plot.setAttribute('aria-valuetext',dt)
   node('.value').textContent=signed(series[mode][anchor+k],3)+(mode==='white'?' σ':' × 10⁻²¹')
   node('.local').textContent=tr('白化 RMS · 50 ms ','White RMS · 50 ms ')+rms(series,k).toFixed(2)+' σ'
   node('.delta').textContent='Δt '+dt
   node('.delta').title='GPS '+gps(event,k)
 })
}
function frequency(value){
 if(!applied.length)return
 bin=Math.max(0,Math.min(630,Math.round(value)))
 const f=35+bin/2
 noise.setAttribute('aria-valuenow',String(f))
 $('hz').textContent=f.toFixed(1)+' Hz'
 const [a,b]=applied.map(p=>p.series.psd[bin])
 $('ratio').textContent='A / B  '+signed(10*Math.log10(a/b),1)+' dB'
 renderCursor(noise,bin)
 applied.forEach(({event,site,series,ink},i)=>{
   const item=$('asd'+'AB'[i])
   item.style.setProperty('--tint',ink)
   item.textContent='AB'[i]+' · '+event.name+' '+site+'  '+Math.sqrt(series.psd[bin]).toExponential(2).replace('-','−')
 })
}
function interact(canvas,read,onmove,limits,absolute,finish){
 const pointer=e=>onmove(absolute(nearest(canvas,e.clientX)))
 canvas.onpointerdown=e=>{
   if(!applied.length||!e.isPrimary||e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   pointer(e)
 }
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pointer(e)}
 canvas.onlostpointercapture=finish
 canvas.onkeydown=e=>{
   if(!applied.length)return
   const [lo,hi]=limits(),s=e.shiftKey?10:1
   const x={Home:lo,End:hi,ArrowLeft:read()-s,ArrowRight:read()+s,ArrowUp:read()+s,ArrowDown:read()-s}[e.key]
   if(x!==undefined){e.preventDefault();onmove(x);finish()}
 }
}
for(const {plot} of elements)interact(plot,()=>k,move,()=>[+epoch.min,+epoch.max],r=>{
 const [a,b]=intervals[windowId];return (a+r*(b-a))/stepMS
},locationState)
interact(noise,()=>bin,frequency,()=>[0,630],r=>r*630,()=>{})
epoch.oninput=()=>move(+epoch.value)
epoch.onchange=locationState
epoch.onkeydown=e=>{
 if(e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();move(k+(e.key==='ArrowLeft'?-10:10));locationState()
 }
}
$('window').onchange=e=>{windowId=Number(e.target.value);if(applied.length){update();locationState()}}
for(const id of ['white','strain'])$(id).onclick=()=>{mode=id;if(applied.length){update();locationState()}}
$('zero').onclick=()=>{move(0);locationState()}
$('dual').onclick=()=>{keys=['H1','L1'].map(s=>applied[0].event.name+'-'+s);refresh(true)}
$('reset').onclick=()=>{
 k=0;bin=130;windowId=0;mode='white';keys=[...defaults]
 if(catalog)refresh(true)
}
function download(content,tag,prefix=keys.join('_')){
 const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}))
 const link=document.createElement('a')
 link.href=url;link.download=prefix+'_'+tag+'.csv';link.click()
 setTimeout(()=>URL.revokeObjectURL(url),5000)
}
$('save').onclick=()=>download(csv(applied,intervals[windowId]),'strain')
$('saveNoise').onclick=()=>download(spectraCSV(applied),'ASD')
$('retry').onclick=start
let request
window.addEventListener('resize',()=>{cancelAnimationFrame(request);request=requestAnimationFrame(draw)})
start()
