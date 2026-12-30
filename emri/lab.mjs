import {kerrSHA,teukSHA,kerrFlux,separatrix} from './kerr.mjs'
import {wideSHA,inWide,gridSHA,inGrid,matches,surrogate,parseModes} from './modes.mjs'
import {incident,response} from './response.mjs'
import {ephemeris,orbitSHA,D} from '../tdi/model.mjs'
import {tau,tSun,geodesic,cycles,samples,spectrum,clamp,inspiral,table,fluxFile,fluxSHA} from './model.mjs'
import {orbitArt,axes} from './plot.mjs'

const el=id=>document.getElementById(id),write=(id,value)=>{const k=el(id);if(k.textContent!==value)k.textContent=value}
const pressed=(e,b)=>e.setAttribute('aria-pressed',String(b))
const number=k=>+el(k).value
const fields=['p','e','mass','mu','distance','inclination','spin']
const presets={kerr:[8,.35,6,10,1000,42,.7],flower:[10,.55,6,10,1000,42,0],whirl:[7.75,.61,6,10,1000,30,0],wide:[22,.41,6,10,1000,52,0]}
const view={tilt:.86,yaw:.51,newton:false}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const short=x=>x>=1000?Math.round(x).toString():x>=100?x.toFixed(1):x>=10?x.toFixed(2):x.toPrecision(3)
const clock=t=>t>=3600?short(t/3600)+' h':short(t/60)+' min'
const fmt=(x,n=3)=>x.toFixed(n)
let f,params,curve,geodesics,trajectory,state,art,readings,epochAt,signalAt
let running=false,animation=0,mark=0,tick=0,mode='time',bin=0,power
function setup(){
 const e=number('e'),spin=number('spin'),edge=separatrix(spin,e)
 el('p').min=el('p').step==='any'?edge+.45:(Math.ceil((edge+.45)*20-1e-7)/20).toFixed(2)
 params={spin,mass:10**number('mass'),mu:number('mu'),p:number('p'),e,distance:number('distance'),inclination:number('inclination')}
 const {p,mass,mu,distance,inclination}=params
 el('aExact').value=spin;el('pExact').value=p;el('eExact').value=e
 el('orbitError').hidden=true
 write('geometry',spin?'Kerr · '+(spin>0?'顺行':'逆行'):'Schwarzschild · 无自旋')
 write('spinText',spin.toFixed(el('spin').step==='any'?5:2))
 const places=el('p').step==='any'?5:2
 write('pText',fmt(p,places));write('eText',fmt(e,places))
 write('massText',short(mass/1e4)+' 万 M☉');write('muText',mu+' M☉')
 write('distanceText',distance+' Mpc');write('inclinationText',inclination+'°')
 write('margin','稳定边界 pₛ = '+fmt(edge,2)+'　初始余量 '+fmt(p-edge,2))
 write('ratio','质量比 μ/M = '+(mu/mass).toExponential(2).replace('-','−')+'　·　探测器系')
 for(const b of document.querySelectorAll('[data-preset]'))pressed(b,presets[b.dataset.preset].every((x,i)=>x===number(fields[i])))
}
function updateTrack(){
 trajectory=inspiral(params.spin?fluxK:f,params.p,params.e,300,params.spin)
 el('epoch').value=0
}
function epoch(){
 const q=params.mu/params.mass,scale=params.mass*tSun/q
 const maxTime=trajectory.at(-1).time,frac=number('epoch')/1000,t=frac*maxTime
 const k=Math.max(1,trajectory.findIndex(s=>s.time>=t)),a=trajectory[k-1],b=trajectory[k],d=(t-a.time)/(b.time-a.time)
 const p=a.p+d*(b.p-a.p),e=a.e+d*(b.e-a.e),maxDays=maxTime*scale/86400
 state={p,e,seconds:t*scale,scale}
 geodesics=geodesic(p,e,1024,params.spin)
 write('pNow','p = '+fmt(p,3));write('eNow','e = '+fmt(e,3))
 write('epochText','第 '+short(t*scale/86400)+' 天')
 write('stopTime',short(maxDays)+' 天 · 模型截止')
 el('epoch').setAttribute('aria-valuetext',el('epochText').textContent)
 write('localInfo','近心 '+fmt(geodesics.rp,2)+'　远心 '+fmt(geodesics.ra,2)+' rg')
 const unit=maxDays>1000?365.25:maxDays<1?1/24:1
 const time=maxDays/unit
 const range=field=>{
  const z=trajectory.map(x=>x[field]),l=Math.min(...z),r=Math.max(...z)
  const dy=Math.max(.0005,(r-l)*.08)
  return [l-dy,r+dy]
 }
 const axis=axes(el('track'),[0,time],[range('p'),range('e')],[x=>x.toFixed(time<10?2:time<100?1:0),x=>fmt(x,2),x=>fmt(x,3)])
 const unitText=unit===1?'天':unit>1?'年':'小时'
 el('track').setAttribute('aria-label','横轴时间（'+unitText+'），左轴半通径，右轴偏心率')
 write('stopTime',short(maxDays)+' 天 · 模型截止')
 write('trackUnit','横轴 / '+unitText)
 axis.draw(trajectory.map(s=>[s.time/maxTime*time,s.p]))
 axis.draw(trajectory.map(s=>[s.time/maxTime*time,s.e]),1,1)
 axis.cursor(frac*time,[p,e]);epochAt=axis.position
}
function orbit(){
 const o=geodesics
 art=orbitArt(el('orbitView'),o,view)
 write('period',clock(o.period*tSun*params.mass))
 write('shift',fmt((o.advance/tau-1)*360,1)+'°')
 write('turns',fmt(o.advance/tau,3)+' 圈')
 write('view',view.tilt===0?'斜视':'俯视')
 el('orbitView').dataset.turns=String(o.advance/tau)
}
function wave(){
 const {seconds,data,fr,fp}=readings
 write('fr',short(1000*fr)+' mHz')
 write('fp',short(1000*fp)+' mHz')
 const amp=Math.max(...data.map(s=>Math.max(Math.abs(s.plus),Math.abs(s.cross))))
 const exp=Math.floor(Math.log10(amp)),scale=10**exp
 const div=seconds>=7200?3600:60,dur=seconds/div,units=div===3600?'h':'min'
 const step=mode==='time'?1:0
 if(step){
  const max=amp/scale*1.08
  const axis=axes(el('strain'),[0,dur],[[-max,max]],[x=>x.toFixed(dur<10?2:1),x=>x.toFixed(1)])
  axis.draw(data.map(s=>[s.t/div,s.plus/scale]))
  axis.draw(data.map(s=>[s.t/div,s.cross/scale]),1)
  write('unit','t / '+units+' · 应变 × 10'+sup(exp))
  write('waveNote','点按波形跳转轨道。金色近心点前后通常伴随密集振荡。倾角改变两种偏振的投影，距离只缩放振幅。')
  signalAt=axis.position
 }else{
  const a=spectrum(data,'plus'),b=spectrum(data,'cross')
  const peak=Math.max(...a.slice(1).map((v,i)=>Math.hypot(v,b[i+1])))
  let j=0
  while(Math.hypot(a[j+1],b[j+1])!==peak)j++
  bin=j+1
  const n=Math.min(samples/2,Math.max(40,Math.ceil(bin*2.7),Math.ceil(fp/fr*cycles*6)))
  const max=peak*1.09,inc=1000/seconds
  const e=Math.floor(Math.log10(max)),u=10**e
  const axis=axes(el('strain'),[0,n*inc],[[0,max/u]],[x=>x.toFixed(n*inc<1?3:1),x=>x.toFixed(1)])
  axis.draw(a.slice(0,n+1).map((v,i)=>[i*inc,v/u]))
  axis.draw(b.slice(0,n+1).map((v,i)=>[i*inc,v/u]),1)
  write('unit','mHz · 振幅 × 10'+sup(e))
  write('waveNote','周期 Hann 窗 · Δf = '+short(inc)+' mHz。图示低频区，初始读数取双偏振合振幅最大的非零频点。可点按读谱，2fφ 附近可见径向边带。')
  signalAt=axis.position
  power={a,b,inc,n,u}
 }
 curve={scale,background:copy(el('strain')),div}
}
function sup(e){return String(e).split('').map(x=>x==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]).join('')}
function copy(source){
 const b=document.createElement('canvas')
 b.width=source.width;b.height=source.height;b.getContext('2d').drawImage(source,0,0);return b
}
function signal(){
 const freq=mode==='fft',v=readings.data[Math.round(tick)]
 const a=freq?power.a[bin]/power.u:v.plus/curve.scale,b=freq?power.b[bin]/power.u:v.cross/curve.scale
 write('plus',(freq?'|h₊| ':'h₊ ')+fmt(a,2))
 write('cross',(freq?'|h×| ':'h× ')+fmt(b,2))
 const canvas=el('strain'),w=canvas.clientWidth,h=canvas.clientHeight,c=canvas.getContext('2d')
 c.drawImage(curve.background,0,0,w,h)
 const x=45+(w-63)*(freq?bin/power.n:tick/samples)
 c.beginPath();c.moveTo(x,13);c.lineTo(x,h-28);c.strokeStyle='#e2f4ff';c.lineWidth=1;c.stroke()
 if(freq){
  const n=short(bin*power.inc)+' mHz'
  c.fillStyle='#071423e0';c.fillRect(clamp(x-42,42,w-86),6,84,20)
  c.fillStyle='white';c.font='11px system-ui';c.textAlign='center';c.fillText(n,clamp(x,84,w-44),20)
 }
}
function paint(){
 art(tick)
 write('radius',fmt(geodesics.at(tick*cycles*geodesics.period/samples).r,2)+' rg')
 write('stamp',clock(tick*readings.seconds/samples))
 el('cursor').value=Math.round(tick)
 el('cursor').setAttribute('aria-valuetext',el('stamp').textContent)
 if(mode==='time')signal()
 paintResponse()
}
function render(){
 if(el('lab').hidden || !el('strain').clientWidth || !el('output').clientWidth)return
 epoch();orbit()
 const selected=selectSource()
 const allowed=!!selected
 el('switchModel').hidden=!allowed
 const use=allowed&&teuk
 write('switchModel',use?'对照四极近似':'恢复 Teukolsky')
 pressed(el('switchModel'),use)
 const origin=use?selected.origin:'kludge'
 const source=use?selected.source:null
 write('waveModel',use?({grid:'Teukolsky · 精细插值',wide:'Teukolsky · 扩展插值',reference:'Teukolsky · 存档参考',local:'Teukolsky · 本地模式'})[origin]+' · '+source.modes.length:'局部四极近似')
 write('modelLimit',use?('ℓ ≤ '+source.lmax+'　·　|n| ≤ '+source.nmax+'　·　'+(origin==='local'?'本地数据，精度由提供者核验。':'每个窗口固定一条测地线。')):
    allowed?'已选择四极近似，可恢复相同参数的模式波形。':gridError?'网格读取失败，保留四极近似。':gridPending?'正在校验复振幅网格…':'当前点超出插值范围，可导入本地模式。')
 const a=params.spin,{p,e}=state
 write('modePoint','a∗ '+a.toFixed(4)+'　p '+p.toFixed(5)+'　e '+e.toFixed(5))
 write('command','python3 -m pip install numpy scipy pybhpt==1.1.1\npython3 teukolsky_modes.py --spin '+a+' --p '+p+' --e '+e+' -o kerr-modes.json')
 el('strain').dataset.origin=origin
 el('output').dataset.origin=origin
 el('output').dataset.orbit=[a,p,e].join(',')
 el('strain').dataset.orbit=el('output').dataset.orbit
 el('strain').dataset.model=use?'teukolsky':'kludge'
 readings=incident(geodesics,params,source)
 computeResponse()
 wave();signal();paint()
}
function playing(on){
 running=on
 write('runDetector',on?'暂停':'播放')
 cancelAnimationFrame(animation);write('play',on?'暂停':'播放')
 if(on){
  if(tick>=samples)tick=0
  mark=performance.now();animation=requestAnimationFrame(advance)
 }
}
function advance(now){
 if(!running)return
 tick=Math.min(samples,tick+Math.max(0,now-mark)*samples/(cycles*1000*number('speed')))
 paint();mark=now
 if(tick>=samples)playing(false)
 else animation=requestAnimationFrame(advance)
}
function seek(x){
 playing(false);tick=clamp(x,0,samples);paint()
}
function setView(){
 view.tilt=.86;view.yaw=.51
}
function setPreset(name,lesson=false){
 if(name==='kerr'&&!fluxK)return loadKerr(()=>setPreset(name,lesson))
 teuk=true
 restoreSteps()
 playing(false)
 presets[name].forEach((x,i)=>{if(i===0)el('p').min='6';el(fields[i]).value=x})
 tick=name==='flower'&&!lesson?samples*.629:0
 setView();view.newton=lesson&&name==='flower';pressed(el('kepler'),view.newton);el('keyOrbit').hidden=!view.newton
 mode=name==='wide'&&lesson?'fft':'time';pressed(el('time'),mode==='time');pressed(el('fft'),mode==='fft')
 setup();updateTrack();render()
 write('lessonText',lesson?{kerr:'实验 04 · 已切换至 Teukolsky 波形。',flower:'实验 01 · 已叠加同参数的牛顿椭圆。',whirl:'实验 02 · 已切到近心绕转轨道。',wide:'实验 03 · 已显示频谱。'}[name]:'')
 if(lesson)el('lab').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})
}
function download(name,rows){
 const url=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\n')+'\n'],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='GWLab-EMRI-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
const cols=['M_detector_Msun','mu_detector_Msun','D_L_Mpc','inclination_deg','initial_p','initial_e']
const attrs=()=>[params.mass,params.mu,params.distance,params.inclination,params.p,params.e]
function bind(){
 el('enableWide').onclick=toggleWide
 el('exactOrbit').onsubmit=async event=>{
  event.preventDefault()
  if(busy)return
  playing(false)
  const a=number('aExact'),p=number('pExact'),e=number('eExact')
  el('lab').inert=true;busy=true
  try{
   if(!event.currentTarget.checkValidity())throw Error('range')
   await setOrbit(a,p,e)
   teuk=true;render()
  }catch{el('orbitError').hidden=false}
  finally{el('lab').inert=false;busy=false}
 }
 el('showModes').onclick=()=>{
  const b=el('modePanel')
  b.hidden=!b.hidden
  el('showModes').setAttribute('aria-expanded',String(!b.hidden))
 }
 el('openModes').onclick=()=>el('modeFile').click()
 el('modeFile').onchange=importFile
 el('dropModes').onclick=()=>{
  localModes=null;teuk=true
  el('dropModes').hidden=true;write('importStatus','已清除本地模式。')
  render()
 }
 el('switchModel').onclick=()=>{teuk=!teuk;render()}
 el('runDetector').onclick=()=>playing(!running)
 el('output').onclick=e=>seek(projected.position(e.offsetX)*samples)
 el('exportPhase').onclick=()=>download('taiji-'+detector.channel,[[...cols,'spin','epoch_s','p','e','model_teukolsky','orbit_day','lon_deg','lat_deg','psi_deg','t_s','h_plus','h_cross','phase_rad_'+detector.channel,...(detector.channel.length===2?['light_time_s','retarded_receive_s']:[]),'waveform_origin'],...readings.data.map((s,i)=>{
  const v=projected.series[i]
  return [...attrs(),params.spin,state.seconds,state.p,state.e,+(el('strain').dataset.model==='teukolsky'),detector.day,detector.lon,detector.lat,detector.psi,s.t,s.plus,s.cross,v.phase,...(v.tau?[v.tau,v.arrival]:[]),el('strain').dataset.origin]
 })])
 for(const k of ['lon','lat','day','psi','channel'])el(k).oninput=()=>{
   playing(false);computeResponse();paintResponse()
 }
 fields.forEach(k=>el(k).oninput=()=>{
  playing(false)
  if(k==='spin'&&number('spin')&&!fluxK)return loadKerr(()=>el(k).oninput())

  setup()
  if(k==='p'||k==='e'||k==='spin')updateTrack()
  render()
 })
 document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>setPreset(b.dataset.preset))
 document.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>setPreset(b.dataset.lesson,true))
 el('reset').onclick=()=>{
  for(const [k,v] of Object.entries({day:120,lon:30,lat:20,psi:0,channel:'12'}))el(k).value=v
  setPreset('flower')
 }
 el('epoch').oninput=()=>{playing(false);tick=0;render()}
 el('track').onclick=e=>{el('epoch').value=Math.round(epochAt(e.offsetX)*1000);el('epoch').oninput()}
 el('strain').onclick=e=>{
  const x=signalAt(e.offsetX)
  if(mode==='time')seek(x*samples)
  else{bin=Math.round(x*power.n);signal()}
 }
 for(const key of ['time','fft'])el(key).onclick=()=>{
  mode=key
  for(const k of ['time','fft'])pressed(el(k),k===key)
  wave();signal()
 }
 el('cursor').oninput=()=>seek(number('cursor'))
 el('next').onclick=()=>seek((Math.floor(tick/samples*cycles+1e-8)+1)*samples/cycles)
 el('back').onclick=()=>seek((Math.ceil(tick/samples*cycles-1e-8)-1)*samples/cycles)
 el('play').onclick=()=>playing(!running)
 el('kepler').onclick=()=>{
  view.newton=!view.newton;pressed(el('kepler'),view.newton);el('keyOrbit').hidden=!view.newton;orbit();paint()
 }
 el('view').onclick=()=>{view.tilt=view.tilt===0?.86:0;orbit();paint()}
 const c=el('orbitView')
 let drag
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,tilt:view.tilt,yaw:view.yaw}}
 c.onpointermove=e=>{
  if(!drag)return
  view.yaw=drag.yaw+(e.clientX-drag.x)/125;view.tilt=clamp(drag.tilt+(e.clientY-drag.y)/140,0,.98)
  orbit();paint()
 }
 c.onlostpointercapture=()=>{drag=null}
 c.ondblclick=()=>{setView();orbit();paint()}
 c.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home'].includes(e.key))return
  e.preventDefault()
  if(e.key==='Home')setView()
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')view.yaw+=e.key==='ArrowLeft'?.1:-.1
  else view.tilt=clamp(view.tilt+(e.key==='ArrowUp'?-.1:.1),0,.98)
  orbit();paint()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)playing(false)})
 el('save').onclick=()=>{
  const model=el('strain').dataset.model
  const extra=params.spin||model==='teukolsky'
  download(model,[[...cols,'epoch_s','p','e','window_t_s','r_over_rg','chi_rad','phi_rad','strain_plus_'+model,'strain_cross_'+model,...(extra?['spin','waveform_origin']:[])],...readings.data.map(s=>[...attrs(),state.seconds,state.p,state.e,s.t,s.r,s.chi,s.phi,s.plus,s.cross,...(extra?[params.spin,el('strain').dataset.origin]:[])])])
 }
 el('history').onclick=()=>download('adiabatic',[[...cols,'epoch_s','p','e','margin','rp_over_rg','ra_over_rg',...(params.spin?['spin']:[])],...trajectory.map(s=>[...attrs(),s.time*state.scale,s.p,s.e,s.p-separatrix(params.spin,s.e),s.p/(1+s.e),s.p/(1-s.e),...(params.spin?[params.spin]:[])])])
 let resize
 new ResizeObserver(()=>{cancelAnimationFrame(resize);resize=requestAnimationFrame(render)}).observe(el('lab'))
}
let constellation,detector,projected,fluxK,modes,teuk=true,busy=false
let grid,gridPending,gridError=false,localModes
let wideGrid,wideEnabled=false
async function toggleWide(){
 const button=el('enableWide')
 button.disabled=true
 try{
  if(!wideGrid){
   write('wideStatus','正在校验扩展网格…')
   wideGrid=surrogate(await verified('./kerr-wide.bin',wideSHA),true)
  }
  wideEnabled=!wideEnabled
  write('enableWide',wideEnabled?'停用扩展网格':'启用扩展网格')
  write('wideStatus',wideEnabled?'扩展网格已启用。':'扩展网格已停用。')
  pressed(button,wideEnabled)
  teuk=true;render()
 }catch{
  write('wideStatus','扩展网格校验失败，可重试。')
 }finally{button.disabled=false}
}
function restoreSteps(){
 for(const [id,step] of [['spin',.05],['p',.05],['e',.01]])el(id).step=step
}
function selectSource(){
 const a=params.spin,{p,e}=state
 if(matches(localModes,a,p,e))return {source:localModes,origin:'local'}
 if(!inGrid(a,p,e))return wideEnabled&&inWide(a,p,e)?{source:wideGrid(geodesics),origin:'wide'}:null
 if(grid)return {source:grid(geodesics),origin:'grid'}
 if(!gridPending&&!gridError){
  gridPending=verified('./kerr-modes.bin',gridSHA)
   .then(bytes=>{grid=surrogate(bytes)})
   .catch(async()=>{
      gridError=true
      try{modes=JSON.parse(new TextDecoder().decode(await verified('./teukolsky.json',teukSHA)))}catch{}
   })
   .finally(()=>{gridPending=null;render()})
 }
 return matches(modes,a,p,e)?{source:modes,origin:'reference'}:null
}
async function setOrbit(a,p,e){
 if(e<.05||e>.65||p>25||Math.abs(a)>.8||p<separatrix(a,e)+.45-1e-10)throw Error('margin')
 if(a&&!fluxK)await getKerr()
 const next=inspiral(a?fluxK:f,p,e,300,a)
 for(const id of ['spin','p','e'])el(id).step='any'
 el('p').min=1
 el('spin').value=a;el('p').value=p;el('e').value=e
 setup();trajectory=next;el('epoch').value=0;tick=0
}
async function importFile(){
 const file=el('modeFile').files?.[0]
 el('modeFile').value=''
 if(!file||busy)return
 playing(false);busy=true;el('lab').inert=true
 try{
  if(file.size>6000000)throw Error('size')
  const source=parseModes(await file.text())
  if(!matches(source,params.spin,state.p,state.e)){
   // An exported later epoch is allowed at its original timeline location.
   // A new initial orbit needs the same buffer as an initial slider choice.
   const {a,p,e}=source
   await setOrbit(a,p,e)
  }
  localModes=source;teuk=true;el('dropModes').hidden=false
  write('importStatus','已采用本地模式。修改轨道后，仅在参数吻合时启用。')
  render()
 }catch{
  write('importStatus','未能导入。请检查文件格式、轨道参数与稳定边界余量。')
 }finally{busy=false;el('lab').inert=false}
}
function computeResponse(){
 el('day').max=Math.min(362,Math.floor(364-readings.seconds/D))
 detector={channel:el('channel').value}
 for(const k of ['day','lon','lat','psi']){
  detector[k]=number(k)
  write(k+'Text',number(k)+(k==='day'?' d':'°'))
 }
 const series=response(readings,constellation,detector)
 const peak=Math.max(1e-45,...series.map(v=>Math.abs(v.phase)))
 const exp=Math.floor(Math.log10(peak)),scale=10**exp,max=peak/scale*1.08
 const div=readings.seconds>=7200?3600:60,dur=readings.seconds/div
 const canvas=el('output')
 const a=axes(canvas,[0,dur],[[-max,max]],[x=>x.toFixed(dur<10?2:1),x=>x.toFixed(1)])
 a.draw(series.map((s,i)=>[dur*i/samples,s.phase/scale]))
 write('responseUnit','t / '+(div===60?'min':'h')+' · 10'+sup(exp)+' rad')
 projected={series,scale,position:a.position,bg:copy(canvas)}
 Object.assign(canvas.dataset,{channel:detector.channel,peak,model:el('strain').dataset.model})
}
function paintResponse(){
 const i=Math.round(tick),v=projected.series[i]
 const canvas=el('output'),c=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight
 c.drawImage(projected.bg,0,0,w,h)
 const x=45+(w-63)*tick/samples
 c.beginPath();c.moveTo(x,13);c.lineTo(x,h-28);c.strokeStyle='#e2f4ff';c.lineWidth=1;c.stroke()
 write('responseValue','ΔΦ = '+fmt(v.phase/projected.scale,3))
 write('receiveTime','t = '+clock(readings.seconds*tick/samples))
 write('delay',v.tau?'τ = '+fmt(v.tau,6)+' s · u = '+fmt(v.arrival,2)+' s':'TDI · '+el('channel').selectedOptions[0].textContent)
 canvas.dataset.frame=i
}
async function verified(url,hash){
 const response=await fetch(url)
 if(!response.ok)throw Error('HTTP '+response.status)
 const bytes=await response.arrayBuffer()
 if(!crypto.subtle)throw Error('请使用 HTTPS 或 localhost 访问')
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(sha!==hash)throw Error('通量表校验失败')
 return bytes
}
async function getKerr(){
 fluxK=kerrFlux(await verified('./kerr-flux.bin',kerrSHA))
}
async function loadKerr(next){
 if(busy)return
 busy=true;playing(false)
 el('lab').inert=true;el('status').hidden=false
 write('status','加载 Kerr 通量与 Teukolsky 模式…')
 try{
   await getKerr()
   el('status').hidden=true;next()
 }catch(err){
   el('spin').value=0;setPreset('flower')
   write('status','Kerr 数据不可用，已恢复零自旋。'+err.message)
 }finally{el('lab').inert=false;busy=false}
}
async function start(){
 const kerr=new URL(location.href).searchParams.get('preset')==='kerr'
 const [bytes,sat]=await Promise.all([verified('./'+fluxFile,fluxSHA),verified('../tdi/orbit.bin',orbitSHA),kerr?getKerr():null])
 constellation=ephemeris(sat)
 f=table(new TextDecoder().decode(bytes))
 el('lab').hidden=false
 setPreset(kerr?'kerr':'flower');bind();el('save').disabled=false;el('status').hidden=true
 if(!reduced)playing(true)
}
start().catch(err=>{
 el('status').hidden=false;el('lab').hidden=true;write('status','无法开始实验 · '+err.message+'。请重新加载页面。')
})
