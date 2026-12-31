import {reflectURL} from './location.mjs'
import {fields,periods,traces,colors,plots,filter,verify,checkPE,csvEvents,csvGrid,format,pairs} from './gwtc3-model.mjs'
import {catalogPlot,densityPlot} from './gwtc3-plots.mjs'
import {at,anchor,check,csv,rangeMS} from './model.mjs'
import {timePlot,renderCursor,nearest} from './plots.mjs'

const $=id=>document.getElementById(id),root=$('gwtc3')
const language=()=>window.GWEnglish?.lang==='en',tr=(a,b)=>language()?b:a
const local=[...root.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
const refreshStatic=()=>{for(const [el,zh] of local)el.textContent=tr(zh,el.dataset.en)}
const catalogNames=[['主星质量','Primary mass'],['次星质量','Secondary mass'],['啁啾质量','Chirp mass'],
 ['有效自旋','Effective spin'],['光度距离','Lum. distance'],['网络 SNR','Network SNR'],['红移','Redshift']]
const parameters=['m₁','m₂','ℳ','χₑff','Dₗ','SNR','z']
const query=new URLSearchParams(location.search)
const pick=(id,list,fallback)=>list.find(x=>String(x)===query.get(id))??fallback
const sampleWindow=[-300,150],[lo,hi]=rangeMS(sampleWindow)
const siteColors={H1:'#64e3ef',L1:'#ffbb69',V1:'#b29bff'}
let event,table,list,pe,stream,points=[],revision=0,cell,active,init=true
let period=pick('period',['all',...periods,'wave'],'all')
let chart=pick('chart',[0,1,2],0),pair=pick('pair',[0,1,2],0)
let level=pick('level',[50,90],90),mode=pick('mode',['white','strain'],'white')
let site=pick('site',Object.keys(siteColors),'H1'),sample=0
const names=n=>n.toLocaleString('en-US')
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on))
function options(id,values,current){
 $(id).replaceChildren(...values.map(([v,t])=>new Option(t,v)))
 $(id).value=current
}
function download(file,content){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}))
 link.download=file+'.csv';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function save(){
 const url=new URL(location.href)
 for(const [key,v] of Object.entries({event:event.name,period,chart,pair,level,site,mode}))url.searchParams.set(key,v)
 reflectURL(url)
}
function note(msg){
 $('notice').hidden=!msg;$('notice').textContent=msg
}
function fail(){
 root.dataset.ready='false';$('issue').hidden=false
 $('issue').firstElementChild.textContent=tr('数据校验或加载失败。','Data could not be loaded or verified.')
}
async function request(path,signal,checksum){
 const res=await fetch(path,{signal})
 if(!res.ok)throw Error('HTTP '+res.status)
 const bytes=await res.arrayBuffer()
 if(checksum&&globalThis.crypto?.subtle){
   const data=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
   const actual=Array.from(data,q=>q.toString(16).padStart(2,'0')).join('')
   if(checksum!==actual)throw Error('File digest mismatch')
 }
 return JSON.parse(new TextDecoder().decode(bytes))
}
async function load(name){
 const id=++revision
 active?.abort()
 active=new AbortController()
 const {signal}=active
 root.dataset.ready='false';root.setAttribute('aria-busy','true')
 $('issue').hidden=true
 note(tr('读取事件与后验…','Loading event and posterior…'))
 try{
   if(!table)table=verify(await request('gwtc3.json',signal))
   const subset=filter(table.events,period)
   const target=subset.find(e=>e.name===name)||subset.find(e=>e.name===traces[0])||subset[0]
   const [posterior,strain]=await Promise.all([
     target.pe?request('records/'+target.name+'-pe.json',signal,target.pe.sha256):null,
     target.strain?request((target.strain.legacy?'':'records/')+target.name+'.json',signal,target.strain.sha256):null
   ])
   if(id!==revision)return
   pe=target.pe?checkPE(posterior,target):null
   stream=target.strain?check(strain,target.strain).streams:null
   event=target;list=subset
   if(stream&&!stream[site])site=Object.keys(stream)[0]
   sample=0
   root.dataset.event=event.name;root.dataset.ready='true'
   root.setAttribute('aria-busy','false');$('saveEvents').disabled=false
   note('');render()
   if(init&&location.hash==='#record'&&stream)$('record').scrollIntoView()
   if(!init)save()
   init=false
 }catch(e){
   if(id===revision){fail();root.setAttribute('aria-busy','false');$('retry').onclick=()=>load(name)}
 }
}
function controls(){
 const num=list.indexOf(event)+1
 $('position').textContent=num+' / '+list.length
 $('period').setAttribute('aria-label',tr('观测轮次','Observing run'))
 options('period',[['all',tr('全部 90 项','All 90')],...periods.map(k=>[k,k+' · '+filter(table.events,k).length]),['wave',tr('含实测波形 · ','With strain · ')+filter(table.events,'wave').length]],period)
 options('which',list.map(e=>[e.name,e.name]),event.name)
 const combo=(x,y)=>parameters[x]+' × '+parameters[y]
 options('cloudPair',plots.map(({x,y},i)=>[i,combo(x,y)]),chart)
 options('axes',pairs.map(([x,y],i)=>[i,combo(x,y)]),pair)
 $('epochs').replaceChildren()
 for(const id of periods){
   const n=filter(list,id).length
   if(!n)continue
   const mark=document.createElement('span')
   mark.textContent=id+' · '+n;mark.style.setProperty('--tone',colors[id])
   $('epochs').append(mark)
 }
 $('waveLink').hidden=!stream
 $('older').disabled=$('newer').disabled=list.length<2
 $('saveGrid').disabled=$('inner').disabled=$('outer').disabled=$('axes').disabled=!pe
 $('draws').textContent=pe?names(pe.count)+tr(' 样本',' draws'):tr('仅目录','Catalog only')
 $('record').hidden=!stream
}
function details(){
 const e=event
 document.title=e.name+' · GWTC-3 · GWLab'
 $('eventName').textContent=e.name
 const p=e.pastro==null?tr('未提供','unavailable'):e.pastro
 $('tag').textContent=e.run+' · GWTC-'+e.release+' · GPS '+e.gps+' · Pₐₛₜᵣₒ '+p
 $('original').href=e.url.replace('/json/','/html/')+'/'
 $('params').replaceChildren()
 for(const [i,label] of catalogNames.entries()){
   const [v,l,h]=e.fields[i],block=document.createElement('div')
   const title=document.createElement('small'),value=document.createElement('b'),unc=document.createElement('small')
   title.textContent=tr(...label)+(i<3?' / M☉':i===4?' / Mpc':'')
   value.textContent=format(v)
   unc.textContent=l==null||h==null?'—':format(l)+' / +'+format(h)
   block.append(title,value,unc);$('params').append(block)
 }
 $('methodLine').textContent=tr('目录中心值及其 90% 区间的上下偏差。质量为源系质量。','Catalog estimates with lower and upper offsets of reported 90% intervals. Masses are in the source frame.')
 $('releaseLine').replaceChildren()
 if(!pe){
   $('releaseLine').textContent=tr('GW170817 的 GWTC-1 原始质量样本采用探测器系，此页只列源系目录参数。','The GWTC-1 samples for GW170817 use detector-frame masses. Only source-frame catalog estimates are shown here.')
   return
 }
 const release=document.createElement('a')
 release.href=table.sources[e.release].posterior
 release.textContent=tr('后验原件','Posterior archive')+' · '+(e.release==='3'?'GWTC-3 v1':'GWTC-2.1 v2')+' · '+pe.label+' ↗'
 const [i,j]=pairs[pair]
 const summary=k=>parameters[k]+' '+format(pe.q[k][1])+' ['+format(pe.q[k][0])+', '+format(pe.q[k][2])+']'
 $('releaseLine').append(release,' · ',tr('中位数 [5%, 95%] ','Median [5%, 95%] '),summary(i),' · ',summary(j))
 if(pe.count<1000)$('releaseLine').append(tr(' · 样本稀少，分箱误差较大。',' · Sparse samples. Binning uncertainty is large.'))
}
function density(){
 pressed('outer',level===90);pressed('inner',level===50)
 const g=pe?.pairs[pair],label=tr('此事件只提供目录参数','Catalog only for this event')
 const result=densityPlot($('posterior'),g,pair,level,label)
 cell=result?.cell
 const info=result?.summary
 $('posterior').setAttribute('aria-label',pe?event.name+' '+$('axes').selectedOptions[0].text+' '+level+'%':label)
 $('mass').textContent=info?tr('圈内样本 ','Enclosed ')+(100*info.selected/info.total).toFixed(2)+'%':''
 $('binInfo').textContent=g?g.n+' × '+g.n+' · '+tr('对数计数','Log counts'):''
}
function cloud(){
 points=catalogPlot($('scatter'),list,event,plots[chart])
 const selected=event.name+' · '+tr('对数轴','Log axes')
 $('scatter').setAttribute('aria-label',$('cloudPair').selectedOptions[0].text+' · '+tr('方向键切换事件','Arrow keys select the event'))
 $('readout').textContent=chart===2?event.name+' · '+tr('横轴对数','Log x'):selected
}
function cursor(){
 const value=stream[site][mode][anchor+sample],t=at(event.strain,sample)
 $('index33').value=sample
 $('sample').textContent=site+' · '+t.toFixed(3)+' ms · '+format(value)+(mode==='white'?' σ':' × 10⁻²¹')
 $('wave').setAttribute('aria-valuetext',$('sample').textContent)
 $('wave').setAttribute('aria-valuenow',sample)
 renderCursor($('wave'),sample)
}
function wave(){
 if(!stream)return
 $('traceName').textContent=event.name
 const row=stream[site]
 const limit=1.08*Math.max(...row[mode].slice(lo+anchor,hi+anchor+1).map(Math.abs))
 timePlot($('wave'),{event:event.strain,series:row,ink:siteColors[site]},sampleWindow,mode,limit,language())
 const cleaned=event.strain.product==='BayesWave'
 $('rawFile').textContent=cleaned?tr('LIGO 去毛刺数据集 ↗','LIGO cleaned frames ↗'):'GWOSC HDF5 ↗'
 $('rawFile').href=cleaned?event.strain.archive:event.strain.files[site].url
 $('product').textContent=cleaned?
  tr('LIGO 校准应变 · BayesWave 去毛刺产品，16,384 Hz 降采样至 4,096 Hz。该归档不含 GWOSC 质量标志。仅显示此产品提供的台站。','LIGO calibrated strain after BayesWave glitch subtraction, resampled from 16,384 Hz to 4,096 Hz. This archive lacks GWOSC quality flags. Only sites in this release are shown.'):
  tr('GWOSC · 4,096 Hz。32 秒全段通过 DATA、CBC_CAT1、CBC_CAT2 与无 CBC 硬件注入检查。','GWOSC · 4,096 Hz. All 32 seconds pass DATA, CBC_CAT1, CBC_CAT2 and the no-CBC-hardware-injection check.')
 if(event.strain.gwpy){
   $('rawFile').textContent=tr('GWOSC 归档 ↗','GWOSC archive ↗')
   $('product').textContent=tr('GWOSC · GWpy 存档，4,096 Hz。在事件'+(event.strain.files[site].offset?'前':'后')+'选取 22 秒估计噪声谱。未保留质量与硬件注入标志。','GWOSC via GWpy · 4,096 Hz. Noise PSD estimated from 22 s '+(event.strain.files[site].offset?'before':'after')+' the event. Quality and hardware-injection flags unavailable.')
 }
 if(event.strain.excludedDQ)$('product').textContent+=tr(' 使用 GWTC-2 v1 应变。L1 片段未全程通过 CBC_CAT2，未纳入。',' GWTC-2 v1 strain. L1 excluded because part of its 32 s segment fails CBC_CAT2.')
 if(event.strain.legacy)$('product').textContent+=tr(' 采用 GWTC-1 应变归档，目录参数沿用 GWTC-2.1。',' Strain from the GWTC-1 archive with GWTC-2.1 catalog parameters.')
 if(event.strain.key==='GW190521-v2')$('product').textContent+=tr(' 采用 GW190521 发现论文数据 R2，目录参数沿用 GWTC-2.1。',' GW190521 discovery release R2 with GWTC-2.1 catalog parameters.')
 const missing=Object.keys(event.strain.unavailable||{})
 if(missing.length)$('product').textContent+=' '+missing.join(' + ')+tr(' 的公开应变尚未收录，未做质量判定。',' data not included here. Quality unevaluated.')
 cursor()
}
function strainControls(){
 if(!stream)return
 $('stations').replaceChildren()
 for(const k of Object.keys(stream)){
   const b=document.createElement('button')
   b.textContent=k;b.dataset.station=k;b.setAttribute('aria-pressed',String(k===site))
   b.onclick=()=>{site=k;strainControls();wave();save();$('stations').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
   $('stations').append(b)
 }
 for(const id of ['white','strain'])pressed(id,id===mode)
 const omitted=Object.keys(event.strain.omitted)
 $('excluded').hidden=!omitted.length
 if(omitted.length){
   const a=document.createElement('a')
   a.href='https://arxiv.org/abs/2206.11932';a.textContent=tr('数据质量讨论 ↗','Data quality discussion ↗')
   $('excluded').replaceChildren(omitted.join(', '),tr(' 的 32 秒记录部分时段未通过 CBC_CAT2，整条记录不参与此图。',' is omitted because part of the 32 s record fails CBC_CAT2. '),a)
 }
 const label=tr('波形与 STFT 游标','Waveform and STFT cursor')
 for(const id of ['index33','wave'])$(id).setAttribute('aria-label',label)
}
function render(){
 refreshStatic()
 if(!event||root.dataset.ready!=='true')return
 controls();details();cloud();density();strainControls();wave()
}
function step(n){load(list[(list.indexOf(event)+list.length+n)%list.length].name)}
function closest(ev){
 const b=$('scatter').getBoundingClientRect(),x=ev.clientX-b.left,y=ev.clientY-b.top
 let best=15,hit
 for(const p of points){
   const d=Math.hypot(p.x-x,p.y-y)
   if(d<best){best=d;hit=p.event}
 }
 return hit
}
$('scatter').onclick=e=>{const hit=closest(e);if(hit&&hit!==event)load(hit.name)}
$('scatter').onpointermove=e=>{$('readout').textContent=closest(e)?.name||event.name}
$('scatter').onpointerleave=cloud
$('scatter').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault();step(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)
}
$('posterior').onpointermove=e=>{
 const g=$('posterior').getBoundingClientRect(),n=cell?.(e.clientX-g.left,e.clientY-g.top)
 if(n!=null)$('binInfo').textContent=names(n)+tr(' 样本',' draws')+' · '+(100*n/pe.count).toFixed(2)+'%'
}
$('posterior').onpointerleave=density
$('older').onclick=()=>step(-1);$('newer').onclick=()=>step(1)
$('which').onchange=()=>load($('which').value)
$('period').onchange=()=>{period=$('period').value;load(event.name)}
$('cloudPair').onchange=()=>{chart=+$('cloudPair').value;cloud();save()}
$('axes').onchange=()=>{pair=+$('axes').value;details();density();save()}
for(const [key,value] of [['inner',50],['outer',90]])$(key).onclick=()=>{level=value;density();save()}
for(const key of ['white','strain'])$(key).onclick=()=>{mode=key;strainControls();wave();save()}
$('saveEvents').onclick=()=>download('GWTC3-'+period,csvEvents(list))
$('saveGrid').onclick=()=>download(event.name+'-grid-'+pair+'-'+level,csvGrid(event,pe.pairs[pair],pair,level))
$('saveTrace').onclick=()=>download(event.name+'-'+site,csv([{event:event.strain,site,series:stream[site]}],sampleWindow))
$('copy').onclick=async()=>{
 if(!event)return
 save()
 try{await navigator.clipboard.writeText(location.href);note(tr('已复制选定事件的链接。','Link copied for the selected event.'))}
 catch{note(location.href)}
}
function seek(k){sample=Math.max(lo,Math.min(hi,k));cursor()}
Object.assign($('index33'),{min:lo,max:hi})
$('wave').setAttribute('aria-valuemin',lo);$('wave').setAttribute('aria-valuemax',hi)
$('index33').oninput=()=>seek(+$('index33').value)
$('center').onclick=()=>seek(0)
$('strongest').onclick=()=>{
 if(!stream)return
 const x=stream[site].white
 let peak=lo
 for(let i=lo+1;i<=hi;i++)if(Math.abs(x[i+anchor])>Math.abs(x[peak+anchor]))peak=i
 mode='white';sample=peak
 strainControls();wave();save()
}
$('wave').onclick=e=>seek(Math.round(lo+nearest($('wave'),e.clientX)*(hi-lo)))
$('wave').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return
 e.preventDefault()
 seek(e.key==='Home'?0:sample+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?16:1))
}
const observer=new ResizeObserver(()=>{if(event&&root.dataset.ready==='true'){cloud();density();wave()}})
for(const k of ['scatter','posterior','wave'])observer.observe($(k))
window.addEventListener('gw-language',render)
refreshStatic()
load(query.get('event'))
