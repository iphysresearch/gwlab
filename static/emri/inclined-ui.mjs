import {readouts} from './response.mjs'
import {angle,comparison,csvPhases} from './phase31.mjs'
import {prepare,position,presets,defaults,span,step} from './inclined.mjs'
import {D,orbitSHA} from '../tdi/model.mjs'
import {tSun,tau} from './model.mjs'
const $=id=>document.getElementById(id),write=(id,v)=>$(id).textContent=v
const tr=(a,b)=>window.GWEnglish?.lang==='en'?b:a
const channels=['distance','day','lon','lat','psi']
const ia='#80e5fa',ib='#c7a4fb',ic='#ffbf7e'
let s,raw,key,settings={...defaults},trackBytes,bundle,worker,orbit,overview=[],start=0,index=0
let alpha=-.6,beta=.68,drag,playing=false,tick=0,loading=false,epoch=0,errorId
function toast(a,b){errorId=a?[a,b]:null;write('notice',a?tr(a,b):'')}
function format(t){return t.toFixed(5)+' d'}
function init(id){
 const el=$(id),w=el.clientWidth,h=el.clientHeight,ctx=el.getContext('2d'),dpr=Math.min(devicePixelRatio,2)
 if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=w*dpr;el.height=h*dpr}
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.clearRect(0,0,w,h);ctx.font='12px ui-monospace, monospace'
 return [ctx,w,h]
}
function path(c,points,color,width=1){
 c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y))
 c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function dot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()}
function orbitPath(){
 orbit=[]
 const count=1100
 for(let j=0;j<=count;j++){
  const [r,theta,phi]=position(s,start+j*span/count),x=r*Math.sin(theta)
  orbit.push([x*Math.cos(phi),x*Math.sin(phi),r*Math.cos(theta)])
 }
}
function drawPath(){
 const [c,w,h]=init('path')
 const R=s.p/(1-s.e),unit=Math.min(w,h)*.465/R
 const project=([x,y,z])=>{
  const a=Math.cos(alpha)*x-Math.sin(alpha)*y,b=Math.sin(alpha)*x+Math.cos(alpha)*y
  return [w/2+a*unit,h/2+(b*Math.sin(beta)-z*Math.cos(beta))*unit,b*Math.cos(beta)+z*Math.sin(beta)]
 }
 const line=orbit.map(project)
 const axis=project([0,0,R])
 path(c,[project([0,0,-R]),axis],'#658099');c.fillStyle=ic;c.fillText('a∗',axis[0]+5,Math.max(13,axis[1]))
 c.setLineDash([3,5])
 for(const radius of [s.p,R/2]){
  path(c,Array.from({length:81},(_,i)=>project([radius*Math.cos(i*tau/80),radius*Math.sin(i*tau/80),0])),'#36627c')
 }
 c.setLineDash([])
 const j0=Math.round(index/3600*(line.length-1))
 for(const top of [false,true]){
  for(let j=1;j<line.length;j++){
   if((line[j][2]>=0)!==top)continue
   const old=j>j0
   path(c,[line[j-1],line[j]],old?(top?'#376e87':'#284459'):(top?ia:'#5297ae'),old?1:1.55)
  }
  if(!top){
   c.shadowBlur=22;c.shadowColor='#fa8f34'
   const r=(1+Math.sqrt(1-s.a*s.a))*unit
   dot(c,w/2,h/2,r+1.5,ic);c.shadowBlur=0;dot(c,w/2,h/2,r,'#020509')
  }
 }
 const [x,y]=line[j0];c.shadowBlur=14;c.shadowColor=ic;dot(c,x,y,4.6,ic);c.shadowBlur=0;dot(c,x,y,2.5,'white')
 const l=Math.max(1,Math.round(45/unit))
 path(c,[[11,h-14],[11+l*unit,h-14]],'#c4dfef')
 c.fillStyle='#b2ccdf';c.fillText(l+' M',12,h-21)
}
function axis(c,w,h,domain,bottom){
 const a=76,b=w-15
 const x=t=>a+(b-a)*t
 c.fillStyle='#a1bad0'
 for(let i=0;i<=4;i++){
  const u=x(i/4)
  path(c,[[u,12],[u,h-24]],'#16364c')
  c.textAlign=i===4?'right':'center'
  c.fillText(+(domain*i/4).toFixed(1)+(i===4?bottom:''),u,h-6)
 }
 c.textAlign='left'
 return x
}
function draw(){
 if(!bundle)return
 drawPath()
 const [c,w,h]=init('wave')
 const x=axis(c,w,h,4,' h')
 function panel(y,height,curves){
  const m=Math.max(Number.MIN_VALUE,...curves.map(([a])=>a.reduce((v,q)=>Math.max(v,Math.abs(q)),0)))
  c.fillStyle='#a4bed3';c.fillText(m.toExponential(1),5,y+7);c.fillText('0',52,y+height/2+4);c.fillText('−'+m.toExponential(1),2,y+height)
  path(c,[[x(0),y+height/2],[x(1),y+height/2]],'#31536a')
  for(const [data,color] of curves)path(c,Array.from(data,(v,i)=>[x(i/3600),y+height/2*(1-v/m)]),color,1.12)
 }
 const b=(h-62)*.5
 panel(13,b,[[bundle.cross,ib],[bundle.plus,ia]])
 panel(33+b,b,[[bundle.phase,ic]])
 const j=x(index/3600)
 path(c,[[j,8],[j,h-23]],'#d9effdcc')
 const t=start+step*index
 write('time',format(t/D));write('elapsed',((t-start)/3600).toFixed(3)+' h')
 write('bounds',format(start/D)+' – '+format((start+span)/D))
 write('labelPhase',$('inclinedChannel').selectedOptions[0].textContent+' · Δφ / rad')
 s.params(t).forEach((v,j)=>write(['p','e','x'][j],v.toFixed(6)))
 s.phases(t).forEach((v,j)=>write(['qr','qz','qf'][j],(v/tau).toFixed(3)))
 s.frequencies(t).forEach((v,j)=>write(['fr','fz','ff'][j],(v*1e3/(tau*s.mass*tSun)).toFixed(3)+' mHz'))
 drawLong();drawBanks();drawComparison()
}
function drawLong(){
 if(!s)return
 const [c,w,h]=init('long')
 const x=axis(c,w,h,s.duration/D,' d')
 function curve(values,y,ink){
  if(!values.length)return
  const a=Math.min(...values.map(x=>x[1])),b=Math.max(...values.map(x=>x[1])),dh=(h-66)/2
  c.fillStyle=ink
  const fmt=v=>v>1?v.toFixed(4):v.toExponential(1)
  c.fillText(fmt(b),6,y+7);if(values.length>1)c.fillText(fmt(a),6,y+dh)
  const points=values.map(([t,v])=>[x(t/s.duration),y+dh*(1-(v-a)/(b-a||1))])
  path(c,points,ink,1.6)
  if(ink===ic)for(const [u,v] of points)dot(c,u,v,2.4,ink)
 }
 curve(Array.from({length:101},(_,i)=>[i*s.duration/100,s.params(i*s.duration/100)[0]]),14,ia)
 curve(overview,12+h*.44,ic)
 const col=x((start+index*step)/s.duration)
 path(c,[[col,9],[col,h-23]],'#e3effd')
 write('coverage',overview.length+' / 31')
}
function labels(){
 if(errorId)toast(...errorId)
 if(!s)return
 write('caseName',key==='local'?tr('本机导入','Local import'):key==='pro'?tr('顺行','Prograde'):tr('逆行','Retrograde'))
 write('parameters',s.mass+' + '+s.mu+' M☉　a∗ '+s.a+'　'+tr('视线 ','View ')+s.view+'°　'+s.modes.length+tr(' 组模式',' mode pairs')+' · ℓ ≤ '+s.cut[0]+'　'+s.days+' d')
 write('play',playing?tr('暂停','Pause'):tr('播放','Play'))
 write('waveStatus',loading?tr('计算中…','Computing…'):bundle?'Δφ '+bundle.phase[index].toExponential(3)+' rad':'')
}
function controls(busy){
 loading=busy
 for(const id of ['prev','play','forward','cursor','exportInclined'])$(id).disabled=busy||!bundle
 $('prev').disabled ||=start===0
 $('forward').disabled ||=start+span*2>s.duration
 labels()
}
let pending
function seek(t,j=0,debounce=false){
 clearTimeout(pending)
 if(!worker)return
 start=Math.max(0,Math.min(+$('window').max,Math.floor(t/span)))*span
 $('window').value=start/span;index=j;$('cursor').value=j
 bundle=null
 $('wave').getContext('2d').clearRect(0,0,$('wave').width,$('wave').height)
 $('inclinedLab').dataset.ready='false'
 controls(true)
 $('banks').hidden=true
 $('bankCSV').disabled=true;write('bankEpoch','…')
 const request=()=>worker?.postMessage({type:'window',time:start})
 if(debounce)pending=setTimeout(request,80)
 else request()
}
function pause(){
 playing=false;labels()
}
function launch(){
 worker?.terminate()
 worker=new Worker(new URL('./inclined-worker.mjs',import.meta.url),{type:'module'})
 const instance=worker
 overview=[]
 let begun=false
 const error=()=>{
  if(worker!==instance)return
  worker.terminate();worker=null;pause();controls(false)
  toast('计算中断，请重新选择轨道。','Calculation interrupted. Reselect an orbit to retry.')
 }
 worker.onerror=error
 worker.onmessage=({data})=>{
  if(worker!==instance)return
  if(data.type==='error'){error();return}
  if(data.type==='rms'){
   if(data.channel===settings.channel){overview.push([data.epoch,data.rms]);drawLong()}return
  }
  if(data.type!=='window'||data.result.t0!==start)return
  bundle=data.result
  bundle.phase=bundle.bank[settings.channel]
  buildBanks()
  orbitPath();controls(false);draw()
  Object.assign($('inclinedLab').dataset,{ready:'true',source:key,epoch:start,channel:settings.channel})
  if(!begun){worker.postMessage({type:'overview',channel:settings.channel});begun=true}
 }
 worker.postMessage({type:'init',track:raw,orbit:trackBytes,settings})
 seek(start,index)
}
async function verified(url,sha){
 const r=await fetch(url)
 if(!r.ok)throw Error('HTTP '+r.status)
 const bytes=await r.arrayBuffer()
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==sha)throw Error('SHA-256')
 return bytes
}
async function openTrack(which,file){
 const id=++epoch
 pause()
 toast('正在核验模式与星历…','Checking harmonics and ephemeris…')
 try{
  if(file&&file.size>20e6)throw Error('Oversized input')
  const [text,ephem]=await Promise.all([file?file.text():verified('./inclined-'+which+'.json',presets[which]).then(b=>new TextDecoder().decode(b)),
   trackBytes||verified('../tdi/orbit.bin',orbitSHA)])
  if(id!==epoch)return
  const parsed=JSON.parse(text),current=prepare(parsed)
  raw=parsed;s=current;trackBytes=ephem;key=which;start=index=0
  for(const button of document.querySelectorAll('[data-case]'))button.setAttribute('aria-pressed',button.dataset.case===key)
  $('window').max=Math.floor(s.duration/span)-1
  $('inclinedLab').hidden=false
  toast();launch();openReference()
 }catch(e){
  if(id===epoch)toast(file?'轨道文件未通过检查。':'文件读取或校验失败，请重选预设。',file?'Track file rejected.':'Could not verify the files. Reselect a preset to retry.')
 }
}
function jump(j){if(!bundle)return;index=Math.min(3600,Math.max(0,j));$('cursor').value=index;labels();draw()}
function animate(t){
 if(!playing)return
 if(bundle&&t-tick>=48){
  tick=t
  if(index===3600){
   if(start+2*span<=s.duration)seek(start+span)
   else pause()
  }else jump(Math.min(index+12,3600))
 }
 if(playing)requestAnimationFrame(animate)
}
$('play').onclick=()=>{if(playing){pause();return}playing=true;labels();requestAnimationFrame(animate)}
for(const button of document.querySelectorAll('[data-case]'))button.onclick=()=>openTrack(button.dataset.case)
$('inclinedChannel').onchange=()=>{
 settings.channel=$('inclinedChannel').value
 if(!bundle){launch();return}
 bundle.phase=bundle.bank[settings.channel]
 $('inclinedLab').dataset.channel=settings.channel
 overview=[];labels();draw()
 worker.postMessage({type:'overview',channel:settings.channel})
}
$('applySky').onclick=()=>{
 for(const id of channels)if(!$(id).value||!$(id).reportValidity())return
 for(const id of channels)settings[id]=Number($(id).value)
 launch()
}
$('window').oninput=()=>{pause();seek(Number($('window').value)*span,0,true)}
$('cursor').oninput=()=>{pause();jump(Number($('cursor').value))}
$('prev').onclick=()=>{pause();seek(start-span)}
$('forward').onclick=()=>{pause();seek(start+span)}
$('importTrack').onclick=()=>$('trackFile').click()
$('trackFile').onchange=e=>{const f=e.target.files[0];if(f)openTrack('local',f);e.target.value=''}
$('exportInclined').onclick=()=>{
 if(!bundle)return
 const data=['time_s,h_plus,h_cross,phase_rad_'+settings.channel+',Phi_r_rad,Phi_theta_rad,Phi_phi_rad']
 bundle.plus.forEach((h,i)=>{
  const t=start+i*step
  data.push([t,h,bundle.cross[i],bundle.phase[i],...s.phases(t)].join(','))
 })
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data.join('\n')+'\n'],{type:'text/csv'}))
 a.download='Kerr-'+key+'-'+start+'-'+settings.channel+'.csv'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
const frac=e=>Math.min(1,Math.max(0,(e.offsetX-76)/(e.target.clientWidth-91)))
$('wave').onclick=e=>{pause();jump(Math.round(frac(e)*3600))}
$('long').onclick=e=>{pause();seek(frac(e)*s.duration)}
$('viewReset').onclick=()=>{alpha=-.6;beta=.68;draw()}
$('path').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,alpha,beta]}
$('path').onpointermove=e=>{
 if(!drag)return
 alpha=drag[2]+(e.clientX-drag[0])*.01;beta=drag[3]+(e.clientY-drag[1])*.01;draw()
}
$('path').onlostpointercapture=()=>drag=null
$('path').onkeydown=e=>{
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault()
 alpha+=e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0
 beta+=e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0
 draw()
}
addEventListener('gw-language',()=>{labels();networkText();draw()})
new ResizeObserver(draw).observe($('inclinedLab'))

function saveCSV(name,csv){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
 a.download=name
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function networkText(){
 write('bankTitle',tr('六条激光链路与时延干涉','Six directed links and TDI'))
 write('bankNote',tr('单击通道即可切换上方波形。各图为同一接收时刻对齐的 4 小时读出，纵轴分别归一化。数值为光学相位和单向光行时。','Select a channel for the main plot. Each trace spans the same four hours of reception time on its own scale. Numbers show optical phase and one-way light travel time.'))
 write('bankCSV',tr('导出全部通道 ↓','Export all channels ↓'))
 write('tdiLink',tr('打开 TDI 延时实验 ↗','Explore TDI delays ↗'))
 write('phaseTitle',tr('90 天累计相位核验','Accumulated phase over 90 days'))
 write('refSource',tr('独立复算数据 ↗','Independent run data ↗'))
 write('phaseNotice',refError?tr('未能载入复算记录，当前波形可继续使用。','Could not load the reference. The waveform is still available.'):
  key==='local'?tr('独立复算只适用于顺行、逆行两条预设轨道。','The two preset orbits have independent references. This imported trajectory has no reference.'):
  tr('比较源的累计轨道相位，取网页值减独立 RK4 复算值。三相位从零积起，不折叠到单圈，也不拟合对齐。','The trace shows source phase in the browser minus the independent RK4 calculation. All three phases start at zero, with no wrapping or alignment fit.'))
 write('wide31',tr('提高截断','Higher cutoff'))
 write('same31',tr('相同截断','Matched cutoff'))
 write('phaseMethod31',tr('复算脚本 ↗','Reference code ↗'))
 write('phaseCSV',tr('导出累计相位 ↓','Export phase history ↓'))
 $('axis31').setAttribute('aria-label',tr('选择相位分量','Choose phase component'))
 $('residual31').setAttribute('aria-label',tr('累计相位差，点击数据点同步到该时刻','Accumulated phase difference. Select a point to seek.'))
 write('truncation31',tr('9 个时刻相隔 11.25 天。独立计算直接推进 E、Lz 和 Q，用 KerrGeoPy 反解轨道并求基本频率。两种方法共用 pybhpt 通量。截断 (ℓ, |k|, |n|) 上限从 (7, 11, 16) 提到 (8, 13, 19)。差值衡量数值与截断敏感性，未涵盖绝热模型本身的误差。','Nine epochs are spaced 11.25 days apart. RK4 advances E, Lz and Q directly. KerrGeoPy recovers the orbit and its fundamental frequencies. Both runs use pybhpt fluxes. Raising the (ℓ, |k|, |n|) limits from (7, 11, 16) to (8, 13, 19) probes numerical sensitivity. Errors of the adiabatic approximation are outside this check.'))
}
let rendered=[]
function buildBanks(){
 const bank=bundle.bank
 $('banks').hidden=false;$('bankCSV').disabled=false
 rendered=readouts.map((name,id)=>{
  const el=document.createElement('button')
  el.dataset.channel=name
  const label=$('inclinedChannel').querySelector('[value="'+name+'"]')?.textContent||name
  el.innerHTML='<strong></strong><span class="channelPhase"></span><svg aria-hidden="true" viewBox="0 0 300 42" preserveAspectRatio="none"><path d="M0 21H300" stroke="#385570"/><path fill="none" stroke-width="1.6"/><line y1="0" y2="42" stroke="#ffce8f" stroke-width="2"/></svg><span class="delay31"></span>'
  const [strong,ph,svg,delay]=el.children
  strong.textContent=label
  const a=bank[name],scale=a.reduce((m,x)=>Math.max(m,Math.abs(x)),Number.MIN_VALUE)
  const curve=svg.children[1]
  curve.setAttribute('stroke',id<6?ia:id<9?ib:'#85dfb5')
  // Keep the original samples. SVG clips the stroke to the plot bounds.
  let d=''
  for(let i=0;i<a.length;i++)d+=(i?'L':'M')+(i/12).toFixed(2)+' '+(21-a[i]*20/scale).toFixed(1)
  curve.setAttribute('d',d)
  el.onclick=()=>{
   $('inclinedChannel').value=name
   $('inclinedChannel').dispatchEvent(new Event('change'))
  }
  return {el,ph,delay,name,line:svg.children[2],scale}
 })
 $('banks').replaceChildren(...rendered.map(r=>r.el))
}
function drawBanks(){
 write('bankEpoch',format((start+index*step)/D))
 for(const {el,name,ph,delay,line,scale} of rendered){
  el.setAttribute('aria-pressed',String(name===settings.channel))
  ph.textContent=bundle.bank[name][index].toExponential(2)+' rad'
  const delayData=bundle.bank['tau'+name]
  delay.textContent=delayData?'τ '+delayData[index].toFixed(6)+' s':'±'+scale.toExponential(2)+' rad'
  line.setAttribute('x1',index/12);line.setAttribute('x2',index/12)
 }
}
$('bankCSV').onclick=()=>{
 if(!bundle)return
 const columns=[...readouts,...readouts.slice(0,6).map(k=>'tau'+k)]
 const hdr=['time_s',...columns.map(k=>k.startsWith('tau')?k+'_s':'phase_'+k+'_rad')]
 const lines=[hdr.join(',')]
 for(let i=0;i<bundle.phase.length;i++)lines.push([start+i*step,...columns.map(k=>bundle.bank[k][i])].join(','))
 saveCSV('Taiji-'+key+'-'+start+'.csv',lines.join('\n')+'\n')
}
let reference,checks,refError=false,choice='wide',angleId=2
async function openReference(){
 const id=epoch
 checks=null;refError=false
 $('comparison31').hidden=true
 $('refSource').hidden=key==='local'
 networkText()
 if(key==='local')return
 try{
  if(!reference){
   const res=await fetch('./phase31.json')
   if(!res.ok)throw Error('Reference unavailable')
   const obj=await res.json()
   if(id!==epoch)return
   reference=obj
  }
  checks=comparison(reference,key,s)
  $('comparison31').hidden=false
  drawComparison()
 }catch{
  if(id===epoch){reference=null;refError=true;networkText()}
 }
}
const phaseText=x=>Math.abs(x)<1e-12?'0':x.toExponential(3).replace('e-','e−')
function drawComparison(){
 if(!checks||!s)return
 const [c,w,h]=init('residual31')
 const points=checks[choice]
 const z=points.map(d=>angle(d.delta,angleId))
 const extent=Math.max(1e-12,...z.map(Math.abs))
 const cap=Math.max(0,...z)+.12*extent,min=Math.min(0,...z)-.12*extent
 const y=v=>12+(h-36)*(cap-v)/(cap-min)
 const x=axis(c,w,h,s.days,' d')
 const ink=choice==='wide'?ic:ia
 for(const a of [Math.min(0,...z),Math.max(0,...z)].filter((a,i,b)=>i===0||Math.abs(a-b[0])>.16*extent)){
  path(c,[[x(0),y(a)],[x(1),y(a)]],a===0?'#456881':'#284156')
  c.fillStyle='#adcadb';c.fillText(phaseText(a),2,y(a)+4)
 }
 const t=(start+index*step)/s.duration
 path(c,[[x(t),10],[x(t),h-24]],'#cedff188')
 const px=z.map((v,i)=>[x(i/8),y(v)])
 path(c,px,ink,1.6)
 const i=Math.round(t*8)
 px.forEach(([u,v],j)=>dot(c,u,v,i===j?5:3,i===j?'white':ink))
 for(const name of ['wide','same'])$(name+'31').setAttribute('aria-pressed',String(choice===name))
 write('jump31',tr('转到第 '+points[i].day+' 天','Go to day '+points[i].day))
 write('res31','Δ'+$('axis31').selectedOptions[0].textContent+'  '+phaseText(z[i])+' rad')
 const check=Math.max(...checks.rk.map(v=>Math.abs(angle(v,angleId))))
 write('stepCheck31',tr('最近核验点以白点标出，点击图中任一点同步轨道与读出。所选分量的相同截断 RK4 用 4 步和 8 步复算，共同时刻最大差为 ','The nearest check is marked in white. Select a point to update the orbit and readouts. At matched cutoff, the largest difference between four and eight RK4 steps for this component at shared epochs is ')+phaseText(check)+' rad.')
 const fraction=reference.lowFrequency.maxDifference.toExponential(2)
 write('low31',tr('近零频径向边界出现诊断警告。用 AUTO 和 MST 复核 |Mω| < 4 × 10⁻⁶ 的各项通量，相对于对应阶段总通量分量的最大差为 ','The radial solver reported boundary warnings near zero frequency. For terms with |Mω| < 4 × 10⁻⁶, the largest AUTO–MST flux difference relative to the corresponding total stage component was ')+fraction+'.')
 $('residual31').setAttribute('aria-valuenow',points[i].day)
 $('residual31').setAttribute('aria-valuetext',points[i].day+' d · '+$('res31').textContent)
 $('comparison31').dataset.kind=choice
 $('comparison31').dataset.day=points[i].day
}
function dayPoint(i){
 if(!checks)return
 pause()
 const t=checks[choice][i].day*D
 const t0=Math.min(s.duration-span,Math.floor(t/span)*span)
 seek(t0,Math.round((t-t0)/step))
}
$('jump31').onclick=()=>dayPoint(Math.round((start+index*step)*8/s.duration))
$('residual31').onclick=e=>dayPoint(Math.round(8*frac(e)))
$('residual31').onkeydown=e=>{
 const now=Math.round((start+index*step)*8/s.duration)
 const next={ArrowLeft:now-1,ArrowRight:now+1,ArrowDown:now-1,ArrowUp:now+1,Home:0,End:8}[e.key]
 if(next===undefined)return
 e.preventDefault();dayPoint(Math.max(0,Math.min(next,8)))
}
$('same31').onclick=()=>{choice='same';drawComparison()}
$('wide31').onclick=()=>{choice='wide';drawComparison()}
$('axis31').onchange=()=>{angleId=+$('axis31').value;drawComparison()}
$('phaseCSV').onclick=()=>{if(checks)saveCSV('EMRI-'+key+'-phase.csv',csvPhases(checks))}
openTrack('pro')
