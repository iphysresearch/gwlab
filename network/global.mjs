import {choices,settings,frequencies,experiment,decode,encode,centerFile} from './global-model.mjs'
import {drawSearch,drawPower,pick} from './global-plots.mjs'
import {separation} from './blind-model.mjs'

const $=id=>document.getElementById(id),page=$('global')
const english=()=>window.GWEnglish?.lang==='en'
const tr=(zh,en)=>english()?en:zh
const labels=[...page.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
const args=new URLSearchParams(location.search)
let input=settings(Object.fromEntries(args)),file=null,run,step=0,focus=2,cursor=0
let worker,token=0,progress,backend,link=false,committed
let truth=args.get('truth')==='1'
const deg=180/Math.PI
const fmt=(x,n=3)=>Number.isFinite(x)?x.toFixed(n):'—'
const clamp=(v,max)=>Math.max(0,Math.min(max,Math.trunc(v)||0))
const option=(key,value)=>{
 const titles={
  field:tr('混合','Mixed'),crowded:tr('密集','Crowded'),sparse:tr('稀疏','Sparse'),empty:tr('无注入源','No binaries'),
  shared:tr('共享谱形','Shared spectrum'),free:tr('逐带独立','Separate bands'),fixed:tr('固定参考谱','Fixed reference')
 }
 if(key==='days')return value+tr(' 天',' d')
 if(key==='background')return value+' ×'
 return titles[value]||String(value)
}
let noticeKey=''
const notice=key=>{
 noticeKey=key
 const messages={
  invalid:tr('仅接受四频段原始观测文件，请核对格式与载频。','Expected four-band observations. Check the format and carriers.'),
  copied:tr('链接已复制。','Link copied.'),
  storage:tr('无法跨页保存数据，请下载 3 mHz 数据后在推断页导入。','Storage unavailable. Download 3 mHz data and open it on the inference page.')
 }
 $('notice').hidden=!key;$('notice').textContent=messages[key]||key
}
function describe(){
 const p=progress
 const mb=(p?.band+1)+' / 4'
 let msg=''
 if(p?.stage==='simulate')msg=tr('生成观测 ','Simulating ')+mb
 if(p?.stage==='templates')msg=tr('建立响应模板 ','Building templates ')+mb
 if(p?.stage==='scan')msg=tr('扫描第 '+p.round+' 轮 · 频段 ','Scan '+p.round+' · Band ')+mb
 if(p?.stage==='refit')msg=tr('联合重拟合','Refitting all windows')
 if(p?.stage==='error')msg=tr('无法完成拟合。请重置或更换数据。','Failed to fit. Reset or choose another data set.')
 if(p?.stage==='cancel')msg=tr('计算已停止。','Computation stopped.')
 if(!p&&run){
  const frame=run.frames[step],stop=frame.stop
  msg={
   threshold:tr('四个残差峰均低于门槛','All four residual peaks below threshold'),
   singular:tr('拟合退化，保留上一步','Singular fit. Retaining previous round.'),
   limit:tr('达到六轮上限','Six-round limit reached'),increase:tr('似然下降，保留上一步','Likelihood decreased. Retaining previous round.')
  }[stop]||tr('达标频段 ','Bands above threshold ')+frame.bands.filter(b=>b.peak?.snr>=run.threshold).length+' / 4'
 }
 $('progress').textContent=msg
}
function language(){
 notice(noticeKey)
 for(const [el,z] of labels)el.textContent=tr(z,el.dataset.en)
 document.title=page.querySelector('h1').textContent+' · GWLab'
 for(const [k,series] of Object.entries(choices)){
  $(k).replaceChildren(...series.map(v=>new Option(option(k,v),v)))
  $(k).value=input[k]
 }
 page.classList.toggle('external',!!file)
 $('days').disabled=!!file
 $('tilt').disabled=!input.background
 for(const el of page.querySelectorAll('[data-sim]'))el.hidden=!!file
 $('origin').textContent=tr('太极 · LISA · 天琴','Taiji · LISA · TianQin')+'　 A/E　·　'+(file?tr('已导入四频段观测','Imported four-band data'):tr('四频段模拟','Four-band simulation'))
 $('spectra').setAttribute('aria-label',tr('四频段搜索分数。方向键移动游标。','Search score in four bands. Move the probe with the arrow keys.'))
 $('power').setAttribute('aria-label',tr('混淆前景等效应变幅度谱密度','Confusion foreground equivalent strain amplitude spectral density'))
 describe()
}
function sync(){
 if(!run)return
 const u=new URL(location.href)
 u.search=file||!link?'':new URLSearchParams({...input,round:step,band:focus,truth:+truth})
 history.replaceState(null,'',u)
}
const total=frame=>frame.bands.reduce((s,b)=>s+b.components.length,0)
function rows(){
 const all=[],catalog=run.frames[step]
 catalog.bands.forEach((b,i)=>{
  b.components.forEach((p,index)=>{
   const j=truth?b.matches.find(([k])=>k===index)?.[1]:undefined
   const match=j===undefined?null:run.truth[i][j]
   const f=frequencies[i]+p.f/run.T
   all.push({i,index,f,p,matched:!!match,df:match?(p.f-match.f)/run.T*1e9:null,distance:match?separation(p,match):null})
  })
 })
 return all.sort((a,b)=>a.f-b.f)
}
function table(){
 const data=rows(),r=run.frames[step]
 const names=[tr('载频 / mHz','Band / mHz'),tr('频率 / mHz','Frequency / mHz'),'λ / °','β / °','h₀ / 10⁻²²','ι / °','ψ / °','φ / rad','SNR']
 if(truth)names.push('Δf / nHz',tr('角距 / °','Offset / °'))
 const head=document.createElement('tr')
 for(const title of names){
  const cell=document.createElement('th')
  cell.textContent=title;head.append(cell)
 }
 $('columns').replaceChildren(head)
 const entries=[]
 for(const {i,f,p,df,distance,matched} of data){
  const row=document.createElement('tr')
  row.dataset.band=i
  row.classList.toggle('current',i===focus)
  row.classList.toggle('unmatched',truth&&!matched)
  const values=[fmt(frequencies[i]*1e3,1),fmt(f*1e3,8),fmt(p.l*deg,2),fmt(p.b*deg,2),fmt(p.h0*1e22,3),
   fmt(Math.acos(p.cosI)*deg,1),fmt(p.psi*deg,1),fmt(p.phi,2),fmt(p.snr,2)]
  if(truth)values.push(fmt(df),fmt(distance))
  for(const v of values){
   const c=document.createElement('td');c.textContent=v;row.append(c)
  }
  entries.push(row)
 }
 $('fits').replaceChildren(...entries)
 const n=total(r)
 $('statusLine').textContent=tr('当前候选 '+n+' 组','Candidates '+n)+'　·　'+r.bands.map(b=>b.components.length).join(' + ')
 $('match').textContent=!n?tr('本轮尚未拟合出候选。','No candidates fitted in this round.'):truth?
  tr('配对 ','Matched ')+data.filter(v=>v.matched).length+' / '+run.truth.flat().length+tr(' 个注入源。条件为半个频率格以内且角距不超过 15°。',' injections. Requires a half-bin frequency match within 15° on the sky.'):
  tr('黄经 λ、黄纬 β 与等价偏振参数。SNR 为当前噪声模型下单个拟合分量的范数。','Ecliptic longitude λ, latitude β and equivalent polarization parameters. SNR is the fitted component norm in the current noise model.')
}
function draw(){
 if(!run||progress)return
 const band=run.frames[step].bands[focus]
 const df=(cursor-(band.scores.length-1)/2)*.5/run.T
 const z=run.frames[step].spectrum.scales[focus]
 $('probe').textContent=fmt(1e3*(frequencies[focus]+df),8)+' mHz　·　'+tr('分数 ','Score ')+fmt(band.scores[cursor],2)+'　·　'+tr('精修峰 ','Refined ')+fmt(band.peak?.snr,2)+'　·　'+tr('前景倍率 ','Power × ')+fmt(z)+'　·　'+tr('白化 RMS ','Whitened RMS ')+fmt(band.rms)
 for(const entry of $('fits').children)entry.classList.toggle('current',Number(entry.dataset.band)===focus)
 drawSearch($('spectra'),run,step,focus,cursor,truth,english())
 drawPower($('power'),run,step,focus,truth,input,english())
}
function display(){
 if(!run)return
 const end=run.frames.length-1,frame=run.frames[step]
 const {A,beta,scales,loss}=frame.spectrum
 const free=run.mode==='free'
 $('step').max=end;$('step').value=step
 $('step').disabled=!end
 $('iteration').textContent=tr('轮次 ','Round ')+step+' / '+end
 $('previous').disabled=!step;$('next').disabled=step===end;$('last').disabled=step===end
 $('revealBox').hidden=!run.truth;$('reveal').checked=truth
 $('injectedKey').hidden=!truth
 $('fitName').textContent=free?tr('分段','Free'):run.mode==='fixed'?tr('固定','Fixed'):tr('共享','Shared')
 $('scale').textContent=fmt(scales[2])
 $('slope').textContent=free?tr('分段','Separate'):A===0?tr('不可辨识','Unidentified'):fmt(beta)
 $('gain').textContent=fmt(run.frames[0].spectrum.loss-loss,1)
 $('gap').textContent=frame.cycles?fmt(frame.gap*100,3)+'%':'—'
 $('gap').classList.toggle('warning',frame.gap>=.0005)
 $('equation').hidden=free
 const note=frame.gap>=.0005?tr('未达到迭代容差。','Tolerance not reached. '):
  A>0&&Math.abs(beta)===3?tr('谱指数触及边界。','Tilt at boundary. '):''
 $('forecast').textContent=note+(free?tr('各带独立估计。圆圈与拟合点重合。','Independent estimates coincide with the fitted points.'):
  tr('圆圈表示各带独立估计，折线之间没有观测样本。','Circles mark separate fits. Only the four windows contain data.'))
 page.dataset.round=step;page.dataset.count=total(frame)
 page.dataset.scale=scales[2];page.dataset.loss=loss;page.dataset.source=file?'file':'simulation'
 page.dataset.mode=run.mode;page.dataset.backend=backend;page.dataset.matches=truth?frame.bands.reduce((n,b)=>n+b.matches.length,0):''
 table();draw();describe()
}
function move(s){
 if(!run||progress)return
 step=clamp(s,run.frames.length-1);link=true
 Object.assign(committed,{truth,link})
 display();sync()
}
function loading(active){
 page.setAttribute('aria-busy',active)
 $('cancel').hidden=!active
 for(const id of ['workspace','transport','catalog'])$(id).inert=active||!run
 for(const id of ['save','saveCenter','copy','csv','audit','infer'])$(id).disabled=active||!run||(id==='copy'&&!!file)
}
function clear(){
 worker?.terminate();worker=null
 ++token
}
function compute(start=2,band=2){
 clear();notice('')
 const key=token
 progress={stage:file?'templates':'simulate',band:0}
 page.dataset.ready='false'
 language();loading(true)
 const finish=(result,method)=>{
  if(key!==token)return
  backend=method;run=result;progress=null
  step=clamp(start,run.frames.length-1);focus=clamp(band,3)
  const values=run.frames[step].bands[focus].scores
  cursor=values.indexOf(Math.max(...values))
  committed={input:{...input},file,truth,link}
  page.dataset.ready='true'
  loading(false);display();sync()
 }
 const fail=()=>{
  if(key!==token)return
  progress={stage:'error'};run=null;committed=null
  page.dataset.ready='error'
  loading(false);describe()
 }
 const fallback=()=>{
  if(key!==token)return
  worker?.terminate()
  const iterator=experiment(input,file)
  function advance(){
   if(key!==token)return
   try{
    const next=iterator.next()
    if(next.done)finish(next.value,'main')
    else{progress=next.value;describe();setTimeout(advance,0)}
   }catch{fail()}
  }
  setTimeout(advance,0)
 }
 try{
  const w=worker=new Worker(new URL('./global-worker.mjs',import.meta.url),{type:'module'})
  w.onmessage=({data})=>{
   if(key!==token)return
   if(data.progress){progress=data.progress;describe();return}
   w.terminate()
   if(data.failed)fail()
   else finish(data.result,'worker')
  }
  w.onerror=e=>{e.preventDefault();fallback()}
  w.postMessage({input,file})
 }catch{fallback()}
}
function save(name,data,type='json'){
 const a=document.createElement('a')
 const mime=type==='json'?'application/json':'text/csv'
 const url=URL.createObjectURL(new Blob([type==='json'?JSON.stringify(data):data],{type:mime}))
 a.download='GWLab-'+name+'.'+type
 a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),2500)
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const selected=e.target.files[0];e.target.value=''
 if(!selected)return
 const key=token
 try{
  if(selected.size>1600000)throw RangeError()
  const raw=JSON.parse(await selected.text())
  if(key!==token)return
  const {days}=decode(raw)
  input={...input,days};file=raw;link=false;truth=false;compute()
 }catch{if(key===token)notice('invalid')}
}
$('copy').onclick=async()=>{
 link=true;sync()
 try{await navigator.clipboard.writeText(location.href);notice('copied')}catch{notice(location.href)}
}
$('save').onclick=()=>save('global-AE',encode(run))
$('saveCenter').onclick=()=>save('blind-AE',centerFile(run))
$('infer').onclick=()=>{
 try{
  sessionStorage.setItem('gwlab.ae36',JSON.stringify(centerFile(run)))
  location.assign('./inference.html?from=global')
 }catch{
  notice('storage')
  $('notice').scrollIntoView({block:'center'})
 }
}
$('audit').onclick=()=>{
 const frames=run.frames.map(({bands,...rest})=>({...rest,bands:bands.map(({matches,scores,residual,...fit})=>({
  ...fit,scores:Array.from(scores),residual:Array.from(residual),...(truth?{matches}:{})
 }))}))
 save('global-iterations',{schema:'gwlab.dwd-fit/v1',carriers_Hz:frequencies,duration_s:run.T,
  threshold:run.threshold,mode:run.mode,angle_unit:'rad',amplitude_unit:1e-22,frequency_offset_unit:'1/T',
  frames,...(truth?{truth:run.truth}:{})})
}
$('csv').onclick=()=>{
 const cols=['round','carrier_Hz','frequency_Hz','lon_deg','lat_deg','strain','inclination_deg','psi_deg','phase_rad','snr','foreground_multiplier']
 if(truth)cols.push('df_nHz','sky_error_deg')
 const lines=[cols]
 for(const {i,f,p,df,distance} of rows()){
  const v=[step,frequencies[i],f,p.l*deg,p.b*deg,p.h0,Math.acos(p.cosI)*deg,p.psi*deg,p.phi,p.snr,run.frames[step].spectrum.scales[i]]
  if(truth)v.push(df,distance)
  lines.push(v)
 }
 save('global-fit',lines.map(row=>row.join(',')).join('\n')+'\n','csv')
}
$('cancel').onclick=()=>{
 clear()
 if(committed){
  input={...committed.input};file=committed.file;truth=committed.truth;link=committed.link
  progress=null;language();loading(false);display();sync();page.dataset.ready='true'
 }else{progress={stage:'cancel'};loading(false);describe();page.dataset.ready='stopped'}
}
$('reset').onclick=()=>{input=settings();file=null;truth=false;link=false;compute()}
for(const k of Object.keys(choices))$(k).onchange=()=>{
 input=settings({...input,[k]:$(k).value});link=true;compute(step,focus)
}
$('step').oninput=e=>move(+e.target.value)
$('next').onclick=()=>move(step+1)
$('previous').onclick=()=>move(step-1)
$('last').onclick=()=>move(run.frames.length-1)
$('reveal').onchange=e=>{truth=e.target.checked;move(step)}
$('spectra').onpointermove=e=>{
 if(!run||progress||e.pointerType==='touch')return
 ;[focus,cursor]=pick($('spectra'),run,e);draw()
}
$('spectra').onclick=e=>{
 if(!run||progress)return
 ;[focus,cursor]=pick($('spectra'),run,e);draw();link=true;sync()
}
$('spectra').onkeydown=e=>{
 if(!run||progress||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 const n=run.frames[step].bands[focus].scores.length-1
 if(e.key==='Home')cursor=0
 if(e.key==='End')cursor=n
 cursor=clamp(cursor+(e.key==='ArrowRight')-(e.key==='ArrowLeft'),n)
 focus=clamp(focus+(e.key==='ArrowDown')-(e.key==='ArrowUp'),3)
 draw();link=true;sync()
}
window.addEventListener('gw-language',()=>{language();if(run&&!progress)display()})
new ResizeObserver(draw).observe($('workspace'))
link=args.size>0
compute(args.get('round')??2,args.get('band')??2)
