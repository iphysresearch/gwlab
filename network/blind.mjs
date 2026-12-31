import {N,W,H,carrier,choices,settings,decode,challenge,solve,separation} from './blind-model.mjs'
import {chartSky,chartSpectrum,chartHistory,cell} from './blind-plots.mjs'
const $=id=>document.getElementById(id),page=$('blind')
const english=()=>window.GWEnglish?.lang==='en',tr=(zh,en)=>english()?en:zh
const words=Array.from(page.querySelectorAll('[data-en]'),el=>[el,el.textContent])
const options=new URLSearchParams(location.search)
let config=settings(Object.fromEntries(options)),raw,run,step=0,selected=0,cursor=0
let worker,token=0,backend='',truth=options.get('truth')==='1'
const initial=Number(options.get('step')??1),index=Number(options.get('candidate')??0)
const deg=180/Math.PI
const frequency=p=>carrier+p.f/run.T
const clamp=(x,n)=>Math.max(0,Math.min(n,Math.trunc(x)||0))
const heading=n=>tr('候选 '+n,'Fit '+n)
const fmt=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'—'
const name=(k,v)=>k==='days'?v+tr(' 天',' d'):k==='spacing'||k==='background'?v+'×':
 k==='mode'?v==='fixed'?tr('固定 α = 1','Fixed α = 1'):tr('随残差更新','Adaptive'):v
function status(message){
 $('notice').hidden=!message;$('notice').textContent=message||''
}
function localize(){
 for(const [el,z] of words)el.textContent=tr(z,el.dataset.en)
 document.title=page.querySelector('h1').textContent+' · GWLab'
 for(const [k,values] of Object.entries(choices)){
  $(k).replaceChildren(...[...values].sort((a,b)=>a-b).map(v=>new Option(name(k,v),v)))
  $(k).value=config[k]
 }
 $('days').disabled=!!raw
 page.classList.toggle('file',!!raw)
 for(const el of document.querySelectorAll('[data-sim]'))el.hidden=!!raw
 $('input').textContent=tr('太极 · LISA · 天琴  /  A + E','Taiji · LISA · TianQin  /  A + E')+'  ·  3 mHz  /  '+(raw?tr('已导入盲测数据','Imported challenge'):tr('窄带模拟','Simulation'))
 $('skyMap').setAttribute('aria-label',tr('黄道坐标天图，方向键读数','Ecliptic sky, use arrow keys to probe'))
 $('spectrum').setAttribute('aria-label',tr('全天最大搜索统计量','Maximum search score over the sky'))
 $('historyPlot').setAttribute('aria-label',tr('每轮残差估计的前景功率倍率','Foreground scale from residuals by iteration'))
 $('slider').setAttribute('aria-label',tr('扣除轮数','Subtraction stage'))
 $('reveal').checked=truth
 status()
 if(run)render()
 else $('message').textContent=tr('正在扫描…','Scanning…')
}
function sync(){
 const u=new URL(location.href)
 u.search=raw?'':new URLSearchParams({...config,step,candidate:selected,truth:+truth})
 history.replaceState(null,'',u)
}
function rows(){
 const {components,pairs}=run.frames[step]
 const pairing=new Map(pairs)
 const list=components.map((p,i)=>({p,i,j:pairing.get(i),q:truth?run.truth[pairing.get(i)]:null}))
 if(truth)run.truth.forEach((q,j)=>{
  if(!pairs.some(x=>x[1]===j))list.push({q,j})
 })
 return list
}
function csvData(){
 return [['fit','frequency_Hz','lon_deg','lat_deg','h0','inclination_deg','psi_deg','phase_rad','component_snr',
   'hplus_re','hplus_im','hcross_re','hcross_im',...(truth?['injection','true_Hz','true_lon_deg','true_lat_deg','true_h0','df_nHz','sky_deg','relative_h0']:[])],
   ...rows().map(({p,q,i,j})=>[
   ...(p?[i+1,frequency(p),p.l*deg,p.b*deg,p.h0,Math.acos(p.cosI)*deg,p.psi*deg,p.phi,p.snr,...p.amp.map(v=>v*1e-22)]:Array(13).fill(null)),
   ...(truth?[...(q?[j+1,frequency(q),q.l*deg,q.b*deg,q.h0]:Array(5).fill(null)),
    ...(p&&q?[(p.f-q.f)/run.T*1e9,separation(p,q),p.h0/q.h0-1]:[null,null,null])]:[])])]
}
function table(){
 const {components}=run.frames[step]
 const headers=[tr('候选','Fit'),tr('频率','Frequency')+' / mHz','λ / °','β / °','h₀ / 10⁻²²','ι / °','ψ / °','φ / rad','SNR']
 if(truth)headers.push(tr('注入','True ID'),'Δf / nHz',tr('角距 / °','Offset / °'),'Δh₀ / h₀')
 const head=document.createElement('tr')
 for(const v of headers){
  const cell=document.createElement('th');cell.textContent=v;cell.scope='col';head.append(cell)
 }
 const section=$('fit').tBodies[0]
 $('fit').tHead.replaceChildren(head);section.replaceChildren()
 function add(el){
  const row=section.insertRow()
  if(!el){
   const cell=row.insertCell()
   cell.textContent=tr('本轮尚未拟合出分量。','No components fitted at this stage.')
   cell.colSpan=headers.length
   return
  }
  const {p,q,i,j}=el,src=p||q
  if(!p)row.className='miss'
  else if(i===selected)row.className='selected'
  if(p){
   const b=document.createElement('button')
   b.textContent=heading(i+1);b.setAttribute('aria-pressed',String(i===selected))
   b.onclick=()=>{
    selected=i;render();sync()
    section.querySelectorAll('button')[i]?.focus({preventScroll:true})
   }
   row.insertCell().append(b)
  }else row.insertCell().textContent=tr('未配对','Unmatched')
  const fields=[fmt(1e3*frequency(src),8),fmt(src.l*deg),fmt(src.b*deg),fmt(src.h0*1e22,3),
    fmt(deg*Math.acos(src.cosI),1),fmt(src.psi*deg,1),fmt(src.phi,3),fmt(p?.snr)]
  if(truth)fields.push(q?'#'+(j+1):'—',p&&q?fmt((p.f-q.f)*1e9/run.T):'—',p&&q?fmt(separation(p,q)):'—',p&&q?fmt((p.h0/q.h0-1)*100,1)+'%':'—')
  for(const text of fields)row.insertCell().textContent=text
 }
 const items=rows()
 if(!items.length)add()
 else for(const el of items)add(el)
 const p=components[selected]
 $('handoff').hidden=!p
 if(p){
  const valid=Math.abs(p.b*deg)<=80&&p.h0>=1e-24&&p.h0<=1e-20
  $('candidate').hidden=!valid
  if(valid){
   const query=new URLSearchParams({source:'candidate',lon:p.l*deg,lat:p.b*deg,frequency:frequency(p),amplitude:p.h0,
    inclination:Math.acos(p.cosI)*deg,days:run.config.days,network:'all',from:'blind'})
   $('candidate').href='./joint.html?'+query
   $('candidate').textContent=heading(selected+1)+tr(' · 以候选参数重新模拟 ↗',' · Simulate from this fit ↗')
  }else $('candidate').removeAttribute('href')
  $('candidateHint').textContent=valid?tr('开启独立单源模拟，不沿用本页数据或噪声。','New independent single-source simulation with different data and noise.'):
    tr('候选超出定位页范围（|β| ≤ 80°，10⁻²⁴ ≤ h₀ ≤ 10⁻²⁰）。','Outside localization bounds (|β| ≤ 80°, 10⁻²⁴ ≤ h₀ ≤ 10⁻²⁰).')
 }
 $('fitNote').textContent=tr('点选候选可在天图上高亮。λ、β 为黄经和黄纬，ψ、φ 取一组等价偏振角与窗中心相位。','Select a fit to highlight it. λ and β are ecliptic longitude and latitude. ψ and φ give one equivalent polarization angle and midpoint phase.')+
  (truth?tr(' 按半个频格和 15° 角距作一对一配对，黄色行显示未配对的注入值。',' One-to-one matches require half a bin and 15° separation or less. Amber rows show unmatched injections.'):'')
}
function probe(){
 const i=cursor%W,j=Math.floor(cursor/W),frame=run.frames[step]
 $('probe').textContent='λ '+fmt((i+.5)*360/W,1)+'°  β '+fmt((j+.5)*180/H-90,1)+'°  ·  '+fmt(frame.sky[cursor])+'  /  '+fmt(carrier*1000+frame.frequency[cursor]*1000/run.T,7)+' mHz'
}
function paint(){
 if(!run)return
 chartSky($('skyMap'),run.frames[step],truth?run.truth:null,selected)
 chartSpectrum($('spectrum'),run,step,english())
 chartHistory($('historyPlot'),run,step,english())
}
function render(){
 const r=run.frames[step],n=run.frames.length-1
 const stage=step+' / '+n
 $('iteration').textContent=tr('已扣除 ','Subtracted ')+stage
 $('peak').textContent=fmt(r.peak?.snr)
 $('frequency').textContent=r.peak?fmt(1e3*frequency(r.peak),8)+' mHz':'—'
 const explain={
  threshold:tr('峰值低于阈值，停止搜索。','Below threshold. Search complete.'),
  limit:tr('达到七项上限，可能仍有信号。','Seven-component limit reached. Peaks may remain.'),
  singular:tr('拟合矩阵奇异，无法可靠分解。','Singular fit. Components could not be separated.'),
  '':tr('下一步加入此峰，重新拟合全部分量。','Next, add this peak and refit all components.')
 }
 $('explain').textContent=explain[r.stop]
 $('message').textContent=(backend==='main'?tr('主线程 · ','Main thread · '):'')+
   tr('半频格步长 ','Grid step ')+fmt(.5e9/run.T)+' nHz'
 $('rms').textContent=fmt(r.rms,4);$('alpha').textContent=fmt(r.alpha,4)
 $('passes').textContent=config.mode==='fixed'?tr('固定','Fixed'):r.cycles?String(r.cycles)+(r.gap>.0005?tr(' · 未收敛',' · Not converged'):''):'—'
 $('estimate').textContent=fmt(r.estimateNext,4)
 $('top').textContent=fmt(r.best,1)
 $('slider').max=n;$('slider').value=step;$('slider').disabled=!n
 $('advance').disabled=$('last').disabled=step===n
 $('back').disabled=!step
 $('legendTrue').hidden=!truth
 $('legendFit').hidden=!step
 for(const el of page.querySelectorAll('[data-truth]'))el.hidden=!truth
 if(truth){
  $('paired').textContent=r.pairs.length+' / '+run.truth.length
  $('mismatch').textContent=r.mismatch==null?'—':fmt(r.mismatch*100,2)+'%'
 }
 table();paint();probe()
 Object.assign(page.dataset,{step,rounds:n,backend,alpha:r.alpha,peak:r.peak?.snr??'',paired:truth?r.pairs.length:'',
  stop:r.stop,source:raw?'file':'simulation',truth:truth?'shown':'hidden'})
}
function move(k,id=0){
 step=clamp(k,run.frames.length-1);selected=clamp(id,maxCandidate())
 const r=run.frames[step]
 cursor=r.sky.indexOf(r.best)
 render()
}
function maxCandidate(){return Math.max(0,run.frames[step].components.length-1)}
function jump(k){if(run){move(k,k-1);sync()}}
function busy(state){
 page.setAttribute('aria-busy',state)
 $('view').inert=state
 document.querySelector('.fitted').inert=state
 for(const el of ['copy','export','csv','report','mixture'])$(el).disabled=state||el==='copy'&&!!raw
}
function compute(k=1,id=0){
 const key=++token
 worker?.terminate()
 run=null
 page.dataset.ready='false'
 localize();busy(true)
 const finish=(result,method)=>{
  if(key!==token)return
  run=result;backend=method
  busy(false);move(k,id);page.dataset.ready='true'
 }
 const error=()=>{
  if(key!==token)return
  page.dataset.ready='error'
  $('message').textContent=tr('计算中断，请重置或重新导入。','Calculation failed. Reset or open another file.')
 }
 const fallback=()=>{
  if(key!==token)return
  worker?.terminate()
  setTimeout(()=>{
   if(key!==token)return
   try{finish(solve(config,raw),'main')}catch{error()}
  },10)
 }
 try{
  const w=worker=new Worker(new URL('./blind-worker.mjs',import.meta.url),{type:'module'})
  w.onmessage=({data})=>{
   if(key!==token)return
   if(data.step!=null){
    $('message').textContent=tr('已扫描至第 ','Scanning round ')+data.step+tr(' 轮','')
    return
   }
   w.terminate()
   if(data.failed)error()
   else finish(data.result,'worker')
  }
  w.onerror=e=>{e.preventDefault();fallback()}
  w.postMessage({config,file:raw})
 }catch{fallback()}
}
function save(name,value,type='json'){
 const a=document.createElement('a')
 a.download='GWLab-blind-'+name+'.'+type
 const u=URL.createObjectURL(new Blob([type==='json'?JSON.stringify(value,null,2):value],{type:type==='json'?'application/json':'text/csv;charset=utf-8'}))
 a.href=u;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)
}
$('copy').onclick=async()=>{
 sync()
 try{await navigator.clipboard.writeText(location.href);status(tr('已复制链接。','Link copied.'))}
 catch{status(location.href)}
}
$('export').onclick=()=>save('AE',challenge(run))
$('csv').onclick=()=>save('fit-'+step,csvData().map(row=>row.join(',')).join('\n')+'\n','csv')
$('report').onclick=()=>save('iterations',{
 schema:'gwlab.dwd-blind/v1',duration_s:run.T,carrier_Hz:carrier,amplitude_unit:1e-22,coordinate_units:{l:'rad',b:'rad',f:'bin'},
 input:raw?'file':'simulation',config:truth?run.config:{days:config.days,threshold:config.threshold,mode:config.mode},
 truth:truth?run.truth:undefined,step,
 frames:run.frames.map(({sky,frequency,spectrum,residual,mismatch,pairs,...rest})=>
  ({...rest,...(truth?{mismatch,pairs}:{}),residual:Array.from(residual),spectrum:Array.from(spectrum)}))
})
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const f=e.target.files[0]
 if(!f)return
 e.target.value=''
 try{
  if(f.size>1024*1024)throw RangeError()
  const file=JSON.parse(await f.text())
  const {days}=decode(file)
  raw=file;truth=false;config=settings({...config,days})
  sync();compute(0)
 }catch{
  status(tr('无法读取，请使用本页导出的六通道 A/E 数据文件（JSON ≤ 1 MB）。','Open a six-channel A/E JSON exported here (≤ 1 MB).'))
 }
}
$('reset').onclick=()=>{
 raw=null;truth=false;config=settings();step=1;selected=0
 history.replaceState(null,'',location.pathname)
 compute()
}
for(const k in choices)$(k).onchange=()=>{
 config=settings({...config,[k]:$(k).value})
 step=selected=0;sync();compute(0)
}
$('slider').oninput=e=>jump(+e.target.value)
$('back').onclick=()=>jump(step-1)
$('advance').onclick=()=>jump(step+1)
$('last').onclick=()=>jump(run.frames.length-1)
$('reveal').onchange=e=>{truth=e.target.checked&&!!run.truth;render();sync()}
$('skyMap').onpointermove=e=>{
 if(!run)return
 const j=cell($('skyMap'),e.offsetX,e.offsetY)
 if(j!==null){cursor=j;probe()}
}
$('skyMap').onpointerdown=$('skyMap').onpointermove
$('skyMap').onkeydown=e=>{
 if(!run)return
 const delta={ArrowLeft:1,ArrowRight:-1,ArrowUp:W,ArrowDown:-W}[e.key]
 if(!delta)return
 e.preventDefault();cursor=clamp(cursor+delta,W*H-1);probe()
}
window.addEventListener('gw-language',localize)
window.addEventListener('pagehide',()=>worker?.terminate())
window.addEventListener('pageshow',e=>{if(e.persisted&&!run)compute(step,selected)})
new ResizeObserver(paint).observe($('field'))
compute(initial,index)

$('mixture').onclick=()=>{
 if(!run)return
 try{
  sessionStorage.setItem('gwlab.ae36',JSON.stringify(challenge(run)))
  location.assign('./inference.html?from=blind')
 }catch{status(tr('浏览器无法暂存，请导出仅含观测的文件，再到联合推断中打开。','Session storage is unavailable. Export data only and open the file in Mixture inference.'))}
}
