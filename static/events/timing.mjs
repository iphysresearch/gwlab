import {anchor,at,stepMS,traces,gps} from './model.mjs'
import {compute,closure,lagCSV,rawCSV,windows} from './timing-model.mjs'
import {tracePlot,lagPlot,cursor} from './timing-plots.mjs'

const copy={
 event:['事件','Event'],window:['分析窗','Window'],reset:['重置','Reset'],
 traces:['波形 CSV ↓','Traces CSV ↓'],export:['时差 CSV ↓','Lags CSV ↓'],
 shared:['白化应变 · 35–350 Hz','Whitened strain · 35–350 Hz'],
 stack:['分行','Stack'],overlay:['叠加','Overlay'],
 band:['逐点背景 95% 范围','Pointwise 95% background'],
 peak:['回到峰值','Peak'],zero:['零时差','Zero'],
 pairs:['台站对比','Baseline comparison'],pair:['台站对','Pair'],lag:['峰值时差 / ms','Lag / ms'],r:['峰处 r','Peak r'],p95:['背景 P95','Noise P95'],
 read:['相关峰能告诉我们什么？','What can we learn from a correlation peak?'],
 explain:['拖动波形或按方向键逐点读数。共同时间轴以 GWTC-1 的 GPS 时刻为零，目录精度为 0.1 s。纵轴单位为各站事件外噪声的均方根。试移和反相仅改变波形预览，原始时钟、相关系数和导出值保持不变。',
 'Drag a trace or use arrow keys to step through the samples. Zero is the GWTC-1 GPS time, rounded to 0.1 s. The scale is in units of each detector’s off-source RMS. Shifting or inverting a trace affects the preview only. Timestamps, correlations and CSV data stay unchanged.'],
 limits:['固定第一站的时间窗，在两站间光行时范围内逐点扫描第二站的时移。正值表示第二站较晚，负值表示较早。曲线为 Pearson 相关系数，橙点标出 |r| 最大处。负峰表示反相关。天线朝向、偏振、局部噪声和所选窗长都能移动峰位。峰位只供比较，不能据此推断精确到达时间或源位置。',
 'The first detector’s window stays fixed. The second is sampled at each lag within the light travel time. Positive means the second detector is later. The orange dot marks the largest absolute Pearson correlation. A negative value means anticorrelation. Antenna response, polarization, noise and window length can shift the peak. This scan does not establish an arrival time or sky position.'],
 estimate:['在同一份 32 s 记录里另取 44 个等长事件外窗口。阴影是每个时移下 r 的 2.5% 至 97.5% 分位数。表中 P95 则是每窗遍历全部时移得到的最大 |r| 的第 95 百分位。峰位跨度为三种窗长下峰位的极差。背景有限，且使用同一份功率谱估计。上述量均不能解读成时差置信区间、误警率或探测显著性。',
 'We repeat the scan in 44 off-source windows of the same length in the same 32 s record. Shading shows the 2.5th to 97.5th percentiles of signed r at each lag. P95 uses the largest |r| across all lags in each window. The lag spread is the range of peaks across three window lengths. Controls share a PSD estimate. Neither measure gives a timing confidence interval, false-alarm rate or detection significance.'],
 credits:['数据与方法','Data and methods'],article:['LVC 数据分析指南','LVC noise guide'],coordinates:['LAL 台站坐标','LAL detector locations'],data:['数据清单','Data manifest'],methods:['计算方法','Methods']
}
const $=id=>document.getElementById(id)
const fmt=x=>(x>0?'+':'')+x.toFixed(3).replace('-','−')
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const signedMS=x=>fmt(x*stepMS)+' ms'
async function background(){
 const r=await fetch(new URL('timing-background.json',import.meta.url))
 if(!r.ok)throw Error('Missing controls')
 const data=await r.arrayBuffer()
 if(globalThis.crypto?.subtle){
   const sha=await crypto.subtle.digest('SHA-256',data)
   const expected='70217f38f7a446562dee7217eda74f38d495c4f762d5e4cd8dec78eacc236236'
   if([...new Uint8Array(sha)].map(n=>n.toString(16).padStart(2,'0')).join('')!==expected)throw Error('Control checksum mismatch')
 }
 return JSON.parse(new TextDecoder().decode(data))
}
export function startTiming({catalog,load,pending,failure,colors,sites,tr,q,download}){
 const pane=$('timingPane'),select=$('timingEvent'),span=$('span'),slider=$('trial')
 const time=$('timingTrace'),lags=$('lags'),shift=$('shift'),flip=$('flip')
 const initial=catalog.find(e=>e.name===q.get('event'))||catalog.find(e=>e.name==='GW170814')
 let n=windows.includes(+q.get('span'))?+q.get('span'):820,overlay=q.get('overlay')==='1'
 let row,rows,scans,controls,streams,event,k=0,trial=0,first=true
 select.replaceChildren(...catalog.map(e=>new Option(e.name,e.name)))
 select.value=initial.name
 span.value=n
 function labels(){
   pane.querySelectorAll('[data-label]').forEach(el=>el.textContent=tr(...copy[el.dataset.label]))
   time.setAttribute('aria-label',tr('按采样点查看白化应变','Inspect whitened strain by sample'))
   lags.setAttribute('aria-label',tr('按时移查看相关系数','Inspect correlation by lag'))
   slider.setAttribute('aria-label',tr('试探时移','Trial lag'))
   if(row)render()
 }
 function save(){
   if(!row)return
   const params=new URLSearchParams({view:'timing',event:event.name,pair:row.id,span:n,lag:trial,sample:k,
     overlay:+overlay,shift:+shift.checked,flip:+flip.checked})
   history.replaceState(null,'',location.pathname+'?'+params+location.hash)
   $('openTiming').href=location.href
 }
 function wave(){
   const channels=traces.filter(id=>event.files[id]).map(id=>{
     const lag=id===row.b&&shift.checked?trial:0
     const sign=id===row.b&&flip.checked?-1:1
     const signal=i=>streams[id].white[anchor+i+lag]*sign
     return {id,signal,color:colors[id]}
   })
   $('timingLegend').replaceChildren(...channels.map(({id,signal,color})=>{
     const item=document.createElement('output')
     item.style.color=color
     item.textContent=id+' '+sites[id]+'  '+fmt(signal(k))+' σ'
     return item
   }))
   tracePlot(time,event,n,k,channels,overlay)
   const reading='GPS '+gps(event,k)+'  ·  Δt '+fmt(at(event,k))+' ms'
   $('clockRead').textContent=reading
   time.setAttribute('aria-valuetext',reading)
   const preview=(flip.checked?'−':'')+row.b+'(t'+(shift.checked&&trial?' '+signedMS(trial):'')+')'
   $('preview').textContent=shift.checked||flip.checked?
     tr('仅预览 ','Preview only ')+preview+'  ·  GPS '+gps(event,k+(shift.checked?trial:0)):
     tr('各站原始时钟 · 未作时移','Original detector clocks · no shift')
 }
 function inspect(){
   slider.value=trial
   const label=signedMS(trial)+'  ·  r '+fmt(row.r[trial+row.bound])
   $('trialRead').textContent=label
   slider.setAttribute('aria-valuetext',label)
   lags.setAttribute('aria-valuetext',label)
   lagPlot(lags,row,trial)
 }
 function render(){
   const {a,b,ms,bound,coefficient,bg}=row
   pane.dataset.event=event.name
   pane.dataset.pair=row.id
   $('openTiming').href=location.href
   $('openCompare').href='?a='+event.name+'-'+a+'&b='+event.name+'-'+b
   $('catalogGPS').textContent=tr('目录 GPS ','Catalog GPS ')+event.gps
   $('catalogLink').href=event.catalog
   $('pairHeading').textContent=tr('时移相关','Lag correlation')+' · '+a+' / '+b
   $('shiftLabel').textContent=tr('试移 ','Shift ')+b
   $('flipLabel').textContent=tr('反相 ','Invert ')+b
   $('samples').textContent=n+tr(' 点 · ',' samples · ')+(n*stepMS).toFixed(2)+' ms'
   $('overlay').setAttribute('aria-pressed',overlay)
   $('separate').setAttribute('aria-pressed',!overlay)
   slider.min=-bound;slider.max=bound
   $('pairRows').replaceChildren(...rows.map(d=>{
     const line=document.createElement('tr')
     const btn=document.createElement('button')
     btn.textContent=d.a+' / '+d.b
     btn.dataset.pair=d.id
     btn.setAttribute('aria-pressed',d===row)
     btn.onclick=()=>{
       row=d;trial=row.peak;shift.checked=flip.checked=false
       render();save()
       $('pairRows').querySelector('[aria-pressed=true]').focus({preventScroll:true})
     }
     line.insertCell().append(btn)
     for(const value of [fmt(d.peak*stepMS),fmt(d.coefficient),d.bg.p95.toFixed(3)])line.insertCell().textContent=value
     if(d===row)line.className='selected'
     return line
   }))
   $('bound').textContent='τ = t('+b+') − t('+a+')  ·  '+tr('光行时 ','Light time ')+ms.toFixed(3)+' ms  ·  '+tr('步长 ','Step ')+stepMS.toFixed(3)+' ms'
   const peaks=windows.map(width=>scans.get(width).find(d=>d.id===row.id).peak)
   const range=(Math.max(...peaks)-Math.min(...peaks))*stepMS
   const high=Math.abs(coefficient)>bg.p95
   $('finding').textContent=a+' / '+b+tr(' 的 |r| 峰值',' peak |r| ')+
     (high?tr('高于','exceeds '):tr('未超过','is at or below '))+tr('背景 P95，背景中位数为 ','background P95. Median background peak ')+bg.median.toFixed(3)+tr('。三种窗长的峰位跨度为 ','. Lag spread across three windows ')+range.toFixed(3)+' ms'
   const delta=closure(rows)
   $('residual').textContent=delta===null?tr('此记录仅有 H1 和 L1，无法检验三站时差闭合。','Only H1 and L1 are available. Closure needs a third detector.'):
     tr('闭合差 ','Closure ')+ 'τHL + τLV − τHV = '+fmt(delta)+' ms'+tr('。同一组到达时刻应给出零，独立取峰可能不相容。','. Consistent arrival times give zero. Independent peaks can disagree.')
   wave();inspect()
 }
 function calculate(){
   rows=scans.get(n)
   row=rows.find(d=>d.id===(first?q.get('pair'):row?.id))||rows[0]
   trial=first&&q.has('lag')&&Number.isInteger(+q.get('lag'))?clamp(+q.get('lag'),-row.bound,row.bound):row.peak
   k=first&&Number.isInteger(+q.get('sample'))?clamp(+q.get('sample'),-n/2,n/2-1):0
   shift.checked=first&&q.get('shift')==='1'
   flip.checked=first&&q.get('flip')==='1'
   render()
   if(!first)save()
   first=false
 }
 async function reload(){
   pending(true)
   $('error').hidden=true
   select.disabled=span.disabled=$('defaultLag').disabled=true
   $('lagExport').disabled=$('rawTiming').disabled=true
   pane.hidden=true
   row=null
   try{
     event=catalog.find(e=>e.name===select.value)
     const [record,bg]=await Promise.all([load(event),controls||background()])
     streams=record.streams;controls=bg
     scans=new Map(windows.map(width=>[width,compute(event,streams,controls,width)]))
     pane.hidden=false
     calculate()
     pending(false)
     select.disabled=span.disabled=$('defaultLag').disabled=false
     $('lagExport').disabled=$('rawTiming').disabled=false
   }catch(error){
     console.error(error)
     pane.hidden=true
     failure()
   }
 }
 select.onchange=reload
 span.onchange=()=>{n=+span.value;calculate()}
 for(const id of ['overlay','separate'])$(id).onclick=()=>{overlay=id==='overlay';render();save()}
 shift.onchange=flip.onchange=()=>{wave();save()}
 function setTrial(value){
   trial=clamp(value,-row.bound,row.bound)
   inspect()
   if(shift.checked)wave()
 }
 slider.oninput=()=>setTrial(+slider.value)
 slider.onchange=save
 $('lagZero').onclick=()=>{setTrial(0);save()}
 $('usePeak').onclick=()=>{setTrial(row.peak);save()}
 $('defaultLag').onclick=()=>{n=820;span.value=n;overlay=false;row=rows[0];calculate()}
 $('lagExport').onclick=()=>download(lagCSV(event,rows,n),'lags',event.name+'_'+n)
 $('rawTiming').onclick=()=>download(rawCSV(event,streams,n),'white',event.name+'_'+n)
 cursor(time,i=>{k=clamp(i,-n/2,n/2-1);wave()},save)
 cursor(lags,setTrial,save)
 new ResizeObserver(()=>{if(row&&!pane.hidden){wave();inspect()}}).observe(pane)
 labels()
 return {reload,labels}
}
