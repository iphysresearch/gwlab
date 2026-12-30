import {settings,options,experiment} from './subtract-model.mjs'
import {drawSpectrum,drawHistory,drawPeak,offset,probe,pointer} from './subtract-charts.mjs'

const $=id=>document.getElementById(id),root=$('subtract')
const en=()=>window.GWEnglish?.lang==='en',tr=(a,b)=>en()?b:a
const words=Array.from(root.querySelectorAll('[data-en]'),el=>[el,el.textContent])
const labels={
 source:()=>({sdss0651:'SDSS J0651',ztf0538:'ZTF J0538',ztf1539:'ZTF J1539'}),
 detector:()=>({network:tr('三星座联合','Network'),taiji:tr('太极','Taiji'),lisa:'LISA',tianqin:tr('天琴','TianQin')})
}
const query=new URLSearchParams(location.search)
let config=settings(Object.fromEntries(query)),run,step=0,cursor=0,timer=0,worker,generation=0
let reveal=query.get('truth')!=='0',backend=''
const initial=Number(query.get('step')??2)
const last=()=>run.frames.length-1
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const frequency=bin=>run.f+bin/run.T
const signed=(x,precision=3)=>(x>0?'+':'')+x.toFixed(precision)
const wrapped=x=>Math.atan2(Math.sin(x),Math.cos(x))
const name=(k,v)=>{
 if(k in labels)return labels[k]()[v]
 if(k==='foreground')return v?v+tr(' 年残余',' yr fit'):tr('关闭','Off')
 if(k==='days')return v+tr(' 天',' d')
 return v+(k==='spacing'?'×':'')
}
function localize(){
 for(const [el,zh] of words)el.textContent=tr(zh,el.dataset.en)
 document.title=root.querySelector('h1').textContent+' · GWLab'
 for(const [k,values] of Object.entries(options)){
  $(k).replaceChildren(...[...values].sort((a,b)=>typeof a==='number'?a-b:0).map(v=>new Option(name(k,v),v)))
  $(k).value=config[k]
 }
 for(const [id,z,e] of [['slider','扣除轮数','Subtraction iteration'],['plot','频率偏移 / μHz','Frequency offset / μHz'],['trail','选择迭代轮数','Choose an iteration']]){
  $(id).setAttribute('aria-label',tr(z,e))
 }
 $('reveal').checked=reveal
 $('notice').hidden=true
 if(run)render()
}
function sync(){
 const u=new URL(location.href)
 u.search=new URLSearchParams({...config,step,truth:+reveal})
 history.replaceState(null,'',u)
}
function table(){
 const frame=run.frames[step],target=new Map(frame.pairs)
 const q=frame.components.map((v,i)=>({n:i+1,v,t:run.truth[target.get(i)],i:target.get(i)}))
 if(reveal)for(const [i,t] of run.truth.entries()){
  if(!frame.pairs.some(p=>p[1]===i))q.push({t,i})
 }
 return q.map(({n,v,t,i})=>{
  const paired=t&&v
  return {n,v,t,i,bin:(v??t).bin,
          df:paired?(v.bin-t.bin)/run.T:undefined,da:paired?v.amp/t.amp-1:undefined,
          dp:paired?wrapped(v.phase-t.phase):undefined}
 })
}
function parameters(){
 const labels=[tr('拟合项','Fit'),tr('频率','Frequency')+' / mHz','h₀ / 10⁻²²','φ / rad',tr('分量 SNR','Fit SNR')]
 if(reveal)labels.push(tr('注入源','Injection'),'Δf / nHz','Δh₀ / h₀','Δφ / rad')
 const row=document.createElement('tr')
 for(const label of labels){
  const th=document.createElement('th')
  th.scope='col';th.textContent=label;row.append(th)
 }
 $('labels').replaceChildren(row)
 const body=$('fit');body.replaceChildren()
 for(const {n,v,t,i,bin,df,da,dp} of table()){
  const trEl=body.insertRow()
  const clickable=document.createElement('button')
  clickable.className='subtle';clickable.textContent=(frequency(bin)*1e3).toFixed(7)
  clickable.onclick=()=>{move(offset(run,bin));$('plot').focus()}
  trEl.insertCell().textContent=n?'#'+n:tr('待配对','Unpaired')
  trEl.insertCell().append(clickable)
  trEl.insertCell().textContent=((v??t).amp*1e22).toFixed(3)
  trEl.insertCell().textContent=(v??t).phase.toFixed(3)
  trEl.insertCell().textContent=v?v.snr.toFixed(2):'—'
  if(!n)trEl.className='miss'
  if(reveal){
   trEl.insertCell().textContent=t?String.fromCharCode(65+i):'—'
   trEl.insertCell().textContent=df!=null?signed(df*1e9):'—'
   trEl.insertCell().textContent=da!=null?signed(da*100,1)+'%':'—'
   trEl.insertCell().textContent=dp!=null?signed(dp):'—'
  }
 }
 if(!body.rows.length){
  const cell=body.insertRow().insertCell()
  cell.colSpan=labels.length;cell.textContent=tr('暂无拟合分量。','No components fitted.')
 }
}
function charts(){
 if(!run)return
 drawSpectrum($('plot'),run,step,cursor,reveal,tr)
 const top=drawHistory($('trail'),run,step,cursor)
 $('maximum').textContent=top.toFixed(1)
 drawPeak($('progressPlot'),run,step)
 $('currentStep').textContent=tr('第 '+step+' 轮','Round '+step)
 $('progressPlot').setAttribute('aria-label',tr('各轮峰值 SNR ','Peak SNR by round ')+run.frames.map(x=>x.pick.score.toFixed(2)).join(', '))
 const {x,score}=probe(run,step,cursor)
 const text='Δf '+signed(x,4)+' μHz · '+'SNR '+score.toFixed(2)
 $('reading').textContent=text
 $('plot').setAttribute('aria-valuenow',String(x))
 $('plot').setAttribute('aria-valuetext',text)
 $('trail').setAttribute('aria-valuemax',String(last()))
 $('trail').setAttribute('aria-valuenow',String(step))
 $('trail').setAttribute('aria-valuetext',$('round').textContent)
 $('spacingHint').textContent=tr('频率偏移 / μHz','Offset / μHz')+' · 1/T = '+(1e9/run.T).toFixed(2)+' nHz'
}
function move(x){cursor=clamp(x,-1.5,1.5);charts()}
function render(){
 const frame=run.frames[step],p=frame.pick
 $('location').href='./galaxy.html?source='+config.source+'#catalog'
 $('round').textContent=tr('已扣除 '+step+' 项',step+' fitted')
 $('peak').textContent=p.score.toFixed(2)
 $('frequency').textContent=(frequency(p.bin)*1e3).toFixed(7)+' mHz'
 $('rms').textContent=frame.rms.toFixed(4)
 $('remaining').textContent=reveal&&frame.remaining!=null?(frame.remaining*100).toFixed(2)+'%':'—'
 $('pairs').textContent=reveal?frame.pairs.length+' / '+run.truth.length:'—'
 const threshold=config.threshold
 const message={
  threshold:tr('峰值低于阈值 '+threshold+'，本次搜索结束。','Peak below '+threshold+'. Search complete.'),
  limit:tr('已拟合 8 项，达到本实验上限。','Stopped at the eight-component limit.'),
  singular:tr('联合拟合退化，停止加入新分量。','Joint fit is degenerate. No further component added.')
 }
 $('summary').textContent=message[frame.stop]||tr('峰值达到阈值 '+threshold+'。加入这个频率，重新拟合全部 '+(step+1)+' 项。','Peak meets '+threshold+'. Add this frequency and refit '+(step+1)+' component'+(step?'s.':'.'))
 $('slider').value=step
 $('slider').disabled=$('play').disabled=!last()
 $('back').disabled=!step;$('advance').disabled=step===last()
 $('play').textContent=timer?tr('暂停','Pause'):step===last()?tr('从头播放','Replay'):tr('连续扣除','Auto')
 $('reference').textContent=tr('模拟注入 · 参考 ','Simulation · Reference ')+name('source',config.source)+
  ' · '+(run.f*1e3).toFixed(7)+' mHz · '+tr('固定方向、倾角与偏振','Fixed sky position, inclination and polarization')+
  (reveal?tr(' · 金色行显示未配对的注入真值',' · Amber rows show unmatched injections'):'')
 parameters();charts()
 Object.assign(root.dataset,{ready:'true',step,rounds:last(),backend,peak:p.score,paired:frame.pairs.length,rms:frame.rms,
  stop:frame.stop||'continue',truth:reveal?'shown':'hidden'})
}
function halt(){clearInterval(timer);timer=0}
function jump(index,auto=false){
 if(!run)return
 step=clamp(Math.round(index),0,last())
 if(!auto||step===last())halt()
 cursor=offset(run,run.frames[step].pick.bin)
 render();sync()
}
function play(){
 if(timer){halt();render();return}
 if(step===last())jump(0)
 timer=setInterval(()=>jump(step+1,true),1180)
 render()
}
function compute(index){
 halt()
 worker?.terminate();run=null;const mine=++generation
 root.dataset.ready='false';root.setAttribute('aria-busy','true')
 for(const b of root.querySelectorAll('button:not(#reset),input'))b.disabled=true
 $('notice').hidden=false
 $('notice').textContent=tr('扫描频率并逐轮联合拟合…','Scanning frequencies and refitting the mixture…')
 function done(result,key){
  if(mine!==generation)return
  worker?.terminate();worker=null
  backend=key;run=result
  $('slider').max=last()
  root.setAttribute('aria-busy','false');$('notice').hidden=true
  for(const b of root.querySelectorAll('button,input'))b.disabled=false
  jump(Number.isFinite(index)?index:2)
 }
 function fallback(){
  if(mine!==generation)return
  worker?.terminate();worker=null
  setTimeout(()=>{
   if(mine!==generation)return
   try{done(experiment(config),'main')}
   catch{
    $('notice').textContent=tr('计算失败，请重置实验。','Calculation failed. Reset the experiment to retry.')
    $('notice').hidden=false;root.setAttribute('aria-busy','false')
   }
  },0)
 }
 try{
  worker=new Worker(new URL('./subtract-worker.mjs',import.meta.url),{type:'module'})
  worker.onmessage=e=>done(e.data,'worker')
  worker.onerror=e=>{e.preventDefault();fallback()}
  worker.postMessage(config)
 }catch{fallback()}
}
function save(file,data,format='csv'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'}))
 a.download='GWLab-DWD-'+file+'-'+step+'.'+format
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function csv(file,rows){
 save(file,rows.map(row=>row.join(',')).join('\n')+'\n')
}
$('download').onclick=()=>{
 const payload={schema:'gwlab.dwd-search/v1',assumptions:'Known common sky, inclination and polarization. Flat PSD across the band. Independent noise.',
  config,step,carrier_Hz:run.f,seconds:run.T,midpoint_s:run.T/2,samples:run.N,noisePower:run.noisePower,
  injections:reveal?run.truth:undefined,iterations:run.frames.map(({scores,residual,pairs,remaining,...summary})=>
    reveal?{...summary,pairs,remaining}:summary)}
 save('experiment',JSON.stringify(payload,null,2),'json')
}
$('tableCSV').onclick=()=>csv('parameters',[
 ['step','component','fit_Hz','fit_h0','fit_phase_rad','fit_snr','injection','true_Hz','true_h0','true_phase_rad','delta_Hz','amplitude_relative','delta_phase_rad'],
 ...table().map(({n,v,t,i,df,da,dp})=>[step,n,v?frequency(v.bin):null,v?.amp,v?.phase,v?.snr,
  reveal&&t?String.fromCharCode(65+i):null,reveal&&t?frequency(t.bin):null,reveal?t?.amp:null,
  reveal?t?.phase:null,reveal?df:null,reveal?da:null,reveal?dp:null])])
$('spectrumCSV').onclick=()=>csv('spectra',[
 ['frequency_Hz','offset_Hz',...run.frames.map((_,k)=>'residual_snr_'+k)],
 ...Array.from(run.grid,(q,j)=>[frequency(q),q/run.T,...run.frames.map(f=>f.scores[j])])])
$('samplesCSV').onclick=()=>csv('samples',[
 ['midpoint_s','template_weight','data_re','data_im','residual_re','residual_im','injected_re','injected_im'],
 ...Array.from(run.weights,(v,j)=>[(j+.5)*run.dt,v,...run.data.slice(2*j,2*j+2),
   ...run.frames[step].residual.slice(2*j,2*j+2),...(reveal?run.reference.slice(2*j,2*j+2):[null,null])])])
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.href);$('notice').textContent=tr('已复制实验链接。','Experiment link copied.')}
 catch{$('notice').textContent=location.href}
 $('notice').hidden=false
}
$('progressPlot').onclick=e=>{
 if(run)jump(Math.floor((e.offsetX/$('progressPlot').clientWidth)*run.frames.length))
}
$('reset').onclick=()=>{config=settings();reveal=true;run=null;localize();compute(2)}
for(const k in options)$(k).onchange=()=>{
 config=settings({...config,[k]:$(k).value});compute(0)
}
$('reveal').onchange=e=>{reveal=e.target.checked;render();sync()}
$('back').onclick=()=>jump(step-1)
$('advance').onclick=()=>jump(step+1)
$('slider').oninput=e=>jump(+e.target.value)
$('locate').onclick=()=>move(offset(run,run.frames[step].pick.bin))
$('play').onclick=play
for(const id of ['plot','trail']){
 const el=$(id)
 el.onpointerdown=e=>{
  if(!run||e.button!==0)return
  const pos=pointer(el,e)
  if(id==='trail')jump(Math.floor(pos.row*run.frames.length))
  else el.setPointerCapture(e.pointerId)
  move(pos.offset)
 }
 el.onpointermove=e=>{
  if(run&&(e.pointerType==='mouse'||el.hasPointerCapture(e.pointerId)))move(pointer(el,e).offset)
 }
 el.onkeydown=e=>{
  if(!run)return
  const n={ArrowLeft:-1,ArrowRight:1,ArrowDown:1,ArrowUp:-1,Home:-Infinity,End:Infinity}[e.key]
  if(n==null)return
  e.preventDefault()
  if(id==='trail')jump(step+n)
  else move(cursor+3*n/(run.grid.length-1))
 }
}
window.addEventListener('gw-language',localize)
document.addEventListener('visibilitychange',()=>{if(document.hidden){halt();if(run)render()}})
window.addEventListener('pagehide',()=>{halt();worker?.terminate()})
window.addEventListener('pageshow',e=>{if(e.persisted&&!run)compute(step)})
new ResizeObserver(charts).observe($('spectra'))
localize();compute(initial)
