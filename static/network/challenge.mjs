import {colors,spectrum,timeline,short} from './challenge-plots.mjs'
import {layout,fail} from './challenge-model.mjs'
const $=id=>document.getElementById(id),root=$('challenge')
const tr=(zh,en)=>window.GWEnglish?.lang==='en'?en:zh
const words=[...root.querySelectorAll('[data-en]')].map(e=>[e,e.textContent])
const controls=['start','count','basis','fft','component','apply','position','prev','next','save','peak','target','go','log','scale']
const errors={
 xml:['请同时选择一份 MLDC lisaXML 和其中唯一 TDI 序列对应的双精度 BIN 文件。','Select one MLDC lisaXML and its matching double-precision TDI binary file.'],
 format:['请选择单个挑战 HDF5，或配对的 MLDC XML 和 BIN。','Choose one challenge HDF5 file or a matching pair of MLDC XML and BIN files.'],
 schema:['通道结构或元数据不符合下方支持的时域产品。','Channel layout or metadata does not match a supported time-domain product.'],
 eta:['这是单向链路观测。请改用 TDC II 配套的 TDIXYZ.h5。','These are one-way links. Choose the companion TDC II TDIXYZ.h5 file.'],
 grid:['时间戳不连续、采样不均匀或与标称步长不符。请检查数据或切换窗口。','Timestamps are not uniformly spaced or disagree with the declared cadence. Check the file or choose another window.'],
 range:['数值或窗口范围无效。','Invalid values or window range.'],
 length:['序列至少需要 128 点。','At least 128 samples are required.'],
 read:['读取失败，请核对文件类型、结构与访问权限。','Could not read data. Check format, layout and file access.'],
 runtime:['无法加载本地 HDF5 运行库。请检查网络后重试。','Cannot load the bundled HDF5 reader. Check connectivity and retry.'],
 worker:['当前浏览器不支持本页所需的 Worker，请在现代浏览器打开。','A browser with worker support is required.'],
 cancelled:['已取消。','Cancelled.']
}
const componentNames={gb:['银河系双星','Galactic binaries'],noise:['仪器噪声','Instrument noise'],mbhb:['大质量双黑洞','Massive binaries'],
 foreground:['前景','Foreground'],emri:['极端质量比旋近','EMRIs'],sgwb:['随机背景','Background']}
let active=null,session=0,worker=null,busy=false,cursor=1,scaleX,message='',progress=0
function xmlDescriptor(text,binary){
 if(/<!ENTITY|<!\[CDATA\[/i.test(text))fail('xml')
 // Do not resolve external DTDs or open paths named by the XML.
 const clean=text.replace(/<!DOCTYPE\s+XSIL\s+(?:SYSTEM\s+"[^"]+"|PUBLIC\s+"[^"]+"\s+"[^"]+")\s*>/i,'')
 if(/<!DOCTYPE/i.test(clean))fail('xml')
 const doc=new DOMParser().parseFromString(clean,'application/xml')
 if(doc.querySelector('parsererror'))fail('xml')
 const series=[...doc.querySelectorAll('XSIL[Type="TDIObservable"] XSIL[Type="TimeSeries"]')]
 if(series.length!==1)fail('xml')
 const ts=series[0],arr=ts.querySelector('Array'),stream=arr?.querySelector('Stream')
 if(!stream||arr.getAttribute('Type')!=='double'||stream.textContent.trim().split(/[\\/]/).pop()!==binary.name||
    ts.querySelectorAll('Array').length!==1||arr.querySelectorAll('Stream').length!==1)fail('xml')
 const value=(selector,fallback)=>{
  const n=ts.querySelector(selector)
  if(!n)return fallback
  if(n.matches('Param')&&!/^(Second|Seconds|s)$/i.test(n.getAttribute('Unit')||'Second'))fail('xml')
  return Number(n.textContent)
 }
 const desc={labels:arr.getAttribute('Name')||ts.getAttribute('Name')||'',encoding:stream.getAttribute('Encoding')||'',
   length:value('Dim[Name="Length"]'),records:value('Dim[Name="Records"]'),cadence:value('Param[Name="Cadence"]'),
   offset:value('Param[Name="TimeOffset"]',0)}
 layout(desc,binary.size)
 return desc
}
async function local(files){
 if(files.length===1&&/\.h(5|df5)$/i.test(files[0].name))return {file:files[0]}
 const xml=files.find(f=>/\.xml$/i.test(f.name)),bin=files.find(f=>/\.bin$/i.test(f.name))
 if(files.length!==2||!xml||!bin||xml.size>4*1024**2)fail(xml?'xml':'format')
 return {file:bin,xml:xmlDescriptor(await xml.text(),bin)}
}
function labels(){
 for(const [e,s] of words)e.textContent=tr(s,e.dataset.en)
 document.title=$('challenge').querySelector('h1').textContent+' · GWLab'
 for(const [k,s] of [['position',tr('窗口起点','Window start')],['prev',tr('上一窗口','Previous window')],['next',tr('下一窗口','Next window')],
  ['scale',tr('纵轴','Vertical scale')],['target',tr('目标频率，毫赫兹','Target frequency in mHz')],['spectrum',tr('选择频点','Select frequency')],['time',tr('原始时间序列','Channel time series')]]){
   $(k).setAttribute('aria-label',s)
 }
 if(active)render()
 state()
}
function state(){
 root.dataset.ready=String(!!active&&!busy)
 root.setAttribute('aria-busy',String(busy))
 for(const id of controls)$(id).disabled=busy||!active
 $('status').hidden=!busy&&!message
 $('cancel').hidden=!busy
 $('notice').textContent=busy?tr('正在读取和计算…','Reading and processing…')+(progress?' '+Math.floor(progress*100)+'%':''):
   (message?tr(...(Object.hasOwn(errors,message)?errors[message]:errors.read))+
      (active?tr(' 仍显示上次结果。',' Previous results remain visible.'):''):'')
 if(active&&!busy){
  $('prev').disabled=active.start===0
  $('next').disabled=active.start+active.result.n>=active.info.total
  $('save').disabled=$('peak').disabled=!active.result.used
 }
}
function restore(){
 if(active){
  for(const k of ['count','fft','basis','component','start'])$(k).value=active[k]
  $('position').value=active.start
 }
}
function stop(error=''){
 session++
 worker?.terminate();worker=null;busy=false;progress=0;message=error
 if(error)restore()
 state()
}
async function run(files=null){
 const params=files?{count:65536,fft:8192,basis:'AET',start:0,component:''}:
  {basis:$('basis').value,start:Number($('start').value),count:+$('count').value,fft:+$('fft').value,component:$('component').value}
 stop()
 const key=session
 busy=true;state()
 try{
  const input=files?(files.length?await local(files):{}):(active?.input||{})
  if(session!==key)return
  const w=worker=new Worker('./challenge-worker.js')
  w.onerror=e=>{e.preventDefault();if(session===key)stop('worker')}
  w.onmessage=({data})=>{
   if(session!==key)return
   if(data.error){stop(data.error);return}
   if(data.progress){progress=data.progress;state();return}
   const oldFrequency=!files&&active?active.result.df*cursor:null
   active={...params,...data,input}
   root.dataset.kind=data.info.kind
   root.dataset.start=data.start
   root.dataset.segments=data.result.used
   root.dataset.missing=data.result.missing
   root.dataset.dt=data.result.dt
   stop()
   $('scale').value=files?'ASD':$('scale').value
   cursor=oldFrequency===null?best():bin(oldFrequency)
   $('target').max=500/data.result.dt
   $('target').value=''
   render()
   restore()
   state()
  }
  w.postMessage({...params,...input})
 }catch(e){if(session===key)stop(e.message||'worker')}
}
function bin(hz){
 const {df,bins}=active.result
 return Math.max(1,Math.min(bins-1,Math.round(hz/df)))
}
function best(){
 const {psd,bins}=active.result
 let idx=1,peak=-1
 for(let i=1;i<bins;i++)for(const p of psd)if(p[i]>peak){idx=i;peak=p[i]}
 return idx
}
function plot(){
 if(!active)return
 const a=active.result,asd=$('scale').value==='ASD'
 scaleX=spectrum($('spectrum'),a,$('scale').value,$('log').checked,cursor,tr('没有可用的正功率频点','No positive bins'))
 $('spectrum').setAttribute('aria-valuemax',a.bins-1)
 $('spectrum').setAttribute('aria-valuenow',cursor)
 $('spectrum').setAttribute('aria-valuetext',short(cursor*a.df*1000,7)+' mHz')
 $('frequency').textContent=short(cursor*a.df*1000,7)+' mHz'
 $('quantity').textContent=(active.info.qty==='h'?tr('等效应变','Equivalent strain'):tr('分数频率','Fractional frequency'))+
    ' · '+$('scale').value+(asd?' · 1/√Hz':' · 1/Hz')
 $('channels').replaceChildren(...a.psd.map((v,i)=>{
   const row=document.createElement('div'),lab=document.createElement('span'),num=document.createElement('b')
   lab.textContent='━ '+a.basis[i];row.style.color=colors[i]
   const y=v[cursor]
   num.textContent=Number.isFinite(y)?(asd?Math.sqrt(y):y).toExponential(4):'—'
   row.append(lab,num);return row
 }))
 $('coherence').textContent=tr('幅值平方相干','Magnitude-squared coherence')+' · '+a.basis.slice(0,2)+'  '+short(a.coherence[cursor],4)
}
function render(){
 const {info,result:a,component,start}=active
 $('source').textContent=info.kind==='demo'?tr('合成示例 · 含缺口的两条谱线','Synthetic demo · two lines and a gap'):
  info.kind+(info.generation?' · TDI '+info.generation:tr(' · 代次未标明',' · generation unspecified'))
 $('path').textContent=info.path+(component?' − data/'+component:'')
 $('componentBox').hidden=!info.components?.length
 $('component').replaceChildren(new Option(tr('不扣除','None'),''),...(info.components||[]).map(k=>new Option(tr(...componentNames[k]),k)))
 $('component').value=component
 $('position').max=info.total-a.n
 $('position').value=start
 $('start').max=info.total-a.n
 $('extent').textContent=start+' – '+(start+a.n-1)+' / '+info.total+'  ·  '+short(a.n*a.dt/86400,5)+tr(' 天',' d')
 $('cadence').textContent=short(a.dt,6)+' s'
 $('size').textContent=a.size
 $('df').textContent=short(a.df*1e6,5)+' µHz'
 $('segments').textContent=a.used+' / '+a.total
 $('missing').textContent=a.missing+' / '+a.n
 $('note').textContent=[
  a.used<2?tr('有效分段不足。请缩短 FFT 或更换窗口。','Too few segments. Shorten the FFT or change the window.'):
   a.missing?tr('橙色标记缺测。含缺口的分段未参与估计。','Amber marks gaps. Segments with gaps were excluded.'):tr('此窗口中未检测到非有限值。','All samples in this window are finite.'),
  component?tr('已扣除训练真值分量。','Known training component removed.'):'',
  a.size!==active.fft?tr('已按样本数缩短 FFT。','FFT shortened to fit available data.'):''
 ].filter(Boolean).join(' ')
 plot()
 const peak=timeline($('time'),a)
 $('timeUnit').textContent=tr('相对时间 / 天','Elapsed time / d')+' · t₀ = '+short(a.t0,11)+' s · ±'+peak.toExponential(2)
}
function exportCSV(){
 const {result:a,info,start,component}=active,[x,y,z]=a.basis
 const mask=component||'none'
 const rows=[['frequency_Hz',...[x,y,z].map(k=>k+'_PSD_per_Hz'),x+y+'_MSC','quantity','product','generation','start_index','start_s','dt_s','samples','nfft','valid_segments','total_segments','missing_rows','removed_component'].join(',')]
 for(let i=0;i<a.bins;i++)rows.push([a.df*i,...a.psd.map(p=>p[i]),Number.isFinite(a.coherence[i])?a.coherence[i]:'',
  info.qty==='h'?'equivalent_strain':'fractional_frequency',info.kind,info.generation||'unspecified',start,a.t0,a.dt,a.n,a.size,a.used,a.total,a.missing,mask].join(','))
 const url=URL.createObjectURL(new Blob([rows.join('\n')+'\n'],{type:'text/csv'}))
 const link=document.createElement('a');link.download='GWLab-'+info.kind+'-'+a.basis+'-PSD.csv';link.href=url;link.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}
for(const id of ['basis','count','fft','component'])$(id).onchange=()=>run()
$('apply').onclick=()=>run()
$('start').onkeydown=e=>{if(e.key==='Enter')run()}
$('position').oninput=()=>{$('start').value=$('position').value}
$('position').onchange=()=>run()
for(const [id,sign] of [['prev',-1],['next',1]])$(id).onclick=()=>{
 $('start').value=Math.max(0,active.start+sign*active.result.n);run()
}
$('open').onclick=()=>$('files').click()
$('files').onchange=e=>{const files=[...e.target.files];e.target.value='';if(files.length)run(files)}
$('example').onclick=()=>run([])
$('cancel').onclick=()=>stop('cancelled')
$('save').onclick=exportCSV
$('seek').onsubmit=e=>{
 e.preventDefault()
 if(busy||!active||!$('target').checkValidity())return
 cursor=bin($('target').valueAsNumber/1000)
 plot()
}
$('peak').onclick=()=>{cursor=best();plot()}
$('scale').onchange=$('log').onchange=plot
const pick=e=>{if(scaleX&&!busy){cursor=scaleX(e.clientX-$('spectrum').getBoundingClientRect().left);plot()}}
$('spectrum').onpointermove=pick
$('spectrum').onpointerdown=pick
$('spectrum').onkeydown=e=>{
 if(!active||busy||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 cursor=Math.min(active.result.bins-1,Math.max(1,e.key==='Home'?1:e.key==='End'?Infinity:cursor+(e.key==='ArrowLeft'?-1:1)))
 plot()
}
for(const name of ['dragover','dragleave','drop'])$('loader').addEventListener(name,e=>{
 e.preventDefault()
 $('loader').classList.toggle('dragging',name==='dragover')
 if(name==='drop'&&e.dataTransfer.files.length)run([...e.dataTransfer.files])
})
new ResizeObserver(()=>{if(active)render()}).observe($('chart'))
window.addEventListener('gw-language',labels)
labels();run([])
