import {experiment,dt,N,links,paths,rms,spectrum,orbitSHA,defaults,words} from './model.mjs'
import {constellation,fitted,timeline} from './diagram.mjs'
const $=id=>document.getElementById(id), all=q=>Array.from(document.querySelectorAll(q))
const put=(id,s)=>$(id).textContent=s
import {adopt,incoming,persist,connect,source,stamp} from './bridge.mjs'
const opt=adopt(defaults)
let historyView=false,pairCache,model,bytes,mode=2,step=1,k=512,view='time',walk,clock,anim,ts=5600,prior=0,paintTime=0,pending,stats,spec
mode=incoming.mode??mode
k=incoming.cursor??k
const current=()=>({o:opt,k,mode,timeline:historyView})
const keyNames=['total','laser','gw','other']
const palette=['#ebf4ff','#ffbe7c','#80e5fa','#c3b4ef']
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
const fmt=(x,d=3)=>!Number.isFinite(x)?'—':x===0?'0':Math.abs(x)<.001||Math.abs(x)>=1e4?x.toExponential(d-1).replace('e+','e'):Number(x.toPrecision(d)).toString()
const signed=x=>x>0?'+'+fmt(x):fmt(x)
const modes=()=>['直接差分','第一代 '+'XYZ'[opt.vertex-1],'第二代 '+'XYZ'[opt.vertex-1]+'₂']
const len=()=>2<<mode
const setPressed=(a,x)=>all('[data-'+a+']').forEach(b=>b.setAttribute('aria-pressed',b.dataset[a]===String(x)))
const geo=()=>({equal:'理想等臂',frozen:'静态不等臂',orbit:'运动臂'})[opt.geometry]
const sliderSpec=[
 ['day','轨道日',0,363,1,v=>'第 '+Number(v.toFixed(6))+' 天'],
 ['bias','单向测距偏差',-100,100,1,v=>signed(v)+' m'],
 ['laser','激光频率噪声',0,100,1,v=>v+' Hz RMS'],
 ['secondary','次级光程噪声',0,20,.5,v=>v+' pm RMS'],
 ['f','引力波频率',.5,24,.1,v=>v+' mHz'],
 ['h','应变幅度 h₀',0,50,1,v=>v?' '+v+' × 10⁻²¹':'关闭']]
function initControls(){
 $('sliders').innerHTML=sliderSpec.map(([id,title,min,max,inc])=>'<label class="slider"><span id="name-'+id+'">'+title+'</span><output id="val-'+id+'"></output><input aria-labelledby="name-'+id+'" type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+inc+'"></label>').join('')
 for(const [id,,,,,unit] of sliderSpec){
  $(id).disabled=!!source&&['h','f','day'].includes(id)
  $(id).oninput=()=>{opt[id]=Number($(id).value);put('val-'+id,unit(opt[id]));schedule(120)}
  $(id).onchange=()=>schedule(0)
 }
 $('vertex').onchange=()=>{opt.vertex=Number($('vertex').value);step=1;schedule()}
 for(const b of all('[data-preset]'))b.onclick=()=>{
  opt.geometry=b.dataset.preset==='bias'?'orbit':b.dataset.preset
  opt.bias=b.dataset.preset==='bias'?30:0
  schedule()
 }
 for(const b of all('[data-view]'))b.onclick=()=>{view=b.dataset.view;drawPlot()}
 $('reset').onclick=()=>{Object.assign(opt,defaults);if(source)Object.assign(opt,{f:source.f,h:source.h,day:incoming.tdi.day});k=source?.cursor0??512;step=1;mode=2;view='time';if(historyView)$('timeline').click();schedule()}
 $('shuffle').onclick=()=>{opt.seed=(opt.seed*1664525+1013904223)%1000000;schedule()}
 $('time').oninput=()=>{stopClock();k=+$('time').value;updateTime()}
 $('clock').onclick=()=>{
  if(clock)return stopClock()
  clearWalk()
  const start=performance.now(),base=k===N-1?0:k
  clock=setInterval(()=>{k=Math.min(N-1,base+Math.floor((performance.now()-start)*.064));updateTime();if(k===N-1)stopClock()},65)
  put('clock','暂停')
 }
 $('prev').onclick=()=>selectStep(step-1)
 $('next').onclick=()=>selectStep(step+1)
 $('jump').onclick=()=>selectStep(len())
 $('walk').onclick=()=>{
  if(walk)return clearWalk()
  stopClock();step=1;showPath();put('walk','暂停演示')
  walk=setInterval(()=>{step++;showPath();if(step===len())clearWalk()},1500)
 }
 $('timeline').onclick=()=>{
  historyView=!historyView
  if(source||incoming.tdi)persist(current())
  $('timeline').setAttribute('aria-pressed',historyView)
  put('timeline',historyView?'显示星座图':'显示时序图')
  put('cap',historyView?'箭头指向接收端 · 向下回溯':'收发关系示意 · 脉冲按光行时播放')
  $('constellation').setAttribute('aria-label',historyView?'纵轴为向过去回溯的时长，横轴为三颗星，沿两束虚拟光路作图。':'六条有向链路与两束虚拟光的各步拼接。')
  drawSky()
 }
 $('motion').onclick=()=>motion(!anim)
 $('export').onclick=save
 $('terms').ontoggle=()=>{if($('terms').open)showPath()}
 $('paths').onclick=e=>{if(e.target.dataset.step)selectStep(+e.target.dataset.step)}
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-mode]')
  if(!b)return
  clearWalk();mode=+b.dataset.mode;step=1;showMode();updateTime()
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearWalk();stopClock();prior=0}})
 document.querySelector('a[href="#methods"]').onclick=()=>{$('methods').open=true}
 let moving=false
 const chartPosition=e=>{
  if(!moving||view!=='time')return
  const r=$('waves').getBoundingClientRect()
  stopClock()
  k=Math.max(0,Math.min(N-1,Math.round((e.clientX-r.left-60)/(r.width-72)*(N-1))))
  updateTime()
 }
 $('waves').onpointerdown=e=>{moving=true;$('waves').setPointerCapture(e.pointerId);chartPosition(e)}
 $('waves').onpointermove=chartPosition
 $('waves').onlostpointercapture=()=>{moving=false}
 new ResizeObserver(()=>{if(model){drawPlot();drawSky()}}).observe($('diagram'))
}
function clearWalk(){clearInterval(walk);walk=null;put('walk','逐步演示')}
function stopClock(){clearInterval(clock);clock=null;put('clock','播放')}
function motion(on){
 cancelAnimationFrame(anim);anim=null;prior=0
 const draw=t=>{
  if(prior)ts+=Math.min(100,t-prior)
  prior=t
  if(t-paintTime>40){drawSky();paintTime=t}
  anim=requestAnimationFrame(draw)
 }
 if(on)anim=requestAnimationFrame(draw)
 put('motion',on?'暂停光脉冲':'播放光脉冲')
}
function drawSky(){
 if(!model)return
 if(historyView&&pairCache)return timeline($('constellation'),pairCache,len(),step,ts)
 const pair=paths(model.o.vertex,mode).map(a=>a[step-1].join(''))
 constellation($('constellation'),model,k,pair,ts)
}
function schedule(ms=0){
 window.clearTimeout(pending);clearWalk();stopClock()
 $('export').disabled=true
 $('lab').setAttribute('aria-busy','true')
 pending=setTimeout(()=>{try{run()}catch(e){fail(e)}},ms)
}
function run(){
 model=experiment(bytes,opt)
 stats=model.channels.map(ch=>rms(ch.laser))
 spec=null
 $('vertex').value=opt.vertex
 if(source?.kind==='mbhb'){
  const count=model.channels[2].gw.filter(Number.isFinite).length
  if(count<N){$('missing').hidden=false;put('missing','旋近波形覆盖 '+count+' / '+N+' 个二代组合样本。缺口不外推，RMS 只统计有效样本，不完整的信号不作频谱。')}
 }
 for(const [id,,,,,unit] of sliderSpec){$(id).value=opt[id];put('val-'+id,unit(Number(opt[id].toPrecision(6))))}
 const bias=model.biasId.split('').join('→')
 put('name-bias','测距偏差 '+bias)
 put('orbitLabel','第 '+Number(opt.day.toFixed(6))+' 天 · '+geo())
 put('seed','种子 '+opt.seed)
 setPressed('preset',opt.bias===0?opt.geometry:opt.geometry==='orbit'? 'bias':'none')
 const active=paths(opt.vertex,0).flat().map(s=>s.join(''))
 $('readings').innerHTML=links.map(id=>'<tr id="link'+id+'" class="'+(active.includes(id)?'used':'')+'"><td>'+id.split('').join(' → ')+'</td>'+('<td></td>'.repeat(5))+'<td><canvas aria-label="相位趋势"></canvas></td></tr>').join('')
 put('linkNote','蓝色链路参与当前组合。相位是仿真值，横轴从 0 到 4094 s，各行按各自峰值缩放。测距偏差只改变 '+bias+' 的延时处理。')
 $('residuals').innerHTML=stats.map((x,i)=>{
  const db=stats[0]&&x?20*Math.log10(stats[0]/x):NaN
  const label=!opt.laser?'激光已关':!x?'理想相消':!i?'基准':!isFinite(db)?'基准为零':(db<0?'升高 ':'降低 ')+Math.abs(db).toFixed(1)+' dB'
  return '<button data-mode="'+i+'"><span>'+modes()[i]+'</span><b>'+fmt(x)+'</b><em>'+label+'</em><small>引力波 <strong>'+fmt(rms(model.channels[i].gw))+' rad</strong></small></button>'
 }).join('')
 put('hint',!opt.laser?'激光噪声已关闭。此时调节引力波频率，比较不同光路对同一波源的响应。':
     opt.bias?'测距偏差使相邻链路取不到同一时刻的激光相位。把偏差调回 0 m，比较运动臂的残余噪声。':
     opt.geometry==='equal'?'两臂等长，直接差分已能消去激光噪声。试试静态不等臂。':
     opt.geometry==='frozen'?'臂长不同但保持静止，AB 与 BA 的时延相同。切换运动臂，检查这两条光路的发射时差。':
     '两臂在光传播期间仍在变化。选择第一代和第二代比较发射时差，再试试增加测距偏差。dB 只表示相对直接差分的激光相位抑制。')
 $('lab').setAttribute('aria-busy','false');$('status').hidden=true;$('export').disabled=false
 showMode();updateTime()
}
function selectStep(n){clearWalk();step=Math.max(1,Math.min(n,len()));showPath()}
function showMode(){
 all('#pickMode button').forEach((b,i)=>b.textContent=modes()[i])
 setPressed('mode',mode)
 const a=opt.vertex,b=a%3+1,c=(a+1)%3+1
 put('rule','A 经 '+b+' 星往返，B 经 '+c+' 星往返。'+['两臂各走一次往返，两路起点未必对齐。','分别按 AB 和 BA 回溯。时延随时间变化时，两种顺序不再等价。','分别按 ABBA 和 BAAB 回溯，抵消光行时变化率的一阶影响。'][mode])
 const seq=paths(a,mode)
 $('paths').innerHTML=seq.map((row,i)=>'<div class="path"><b>'+(i?'−':'+')+'</b>'+row.map(([u,v],j)=>'<button title="第 '+(j+1)+' 步，'+u+' 星发射，'+v+' 星接收" data-step="'+(j+1)+'">'+u+'→'+v+'</button>').join('')+'</div>').join('')
 spec=null
 put('count','第 '+step+' / '+len()+' 步')
}
function showPath(){
 const pair=pairCache=model.frame(k).steps
 const n=len()
 for(const b of all('[data-step]')){
  b.setAttribute('aria-current',+b.dataset.step===step?'step':'false')
  b.dataset.future=+b.dataset.step>step?'true':'false'
 }
 $('prev').disabled=step===1;$('next').disabled=step===n
 put('count','第 '+step+' / '+n+' 步')
 $('decode').innerHTML=pair.map((a,i)=>{
  const m=a[step-1]
  return '<span class="'+(i?'gold':'cyan')+'" title="单向相位 '+fmt(m.total,6)+' rad">'+m.id.split('').join('→')+'　'+(m.delay?'t − '+m.delay.toFixed(6)+' s':'时刻 t')+'</span>'
 }).join('')
 if($('terms').open)$('termRows').innerHTML=pair.flatMap((row,i)=>row.slice(0,n).map((v,j)=>'<tr'+(j+1===step?' class="selected"':'')+'><td class="'+(i?'gold':'cyan')+'">'+(i?'−':'+')+'</td><td>'+(j+1)+'</td><td>'+v.id.split('').join('→')+'</td><td>'+v.delay.toFixed(9)+'</td><td>'+v.tau.toFixed(9)+'</td><td>'+v.used.toFixed(9)+'</td><td>'+fmt(v.total,8)+'</td></tr>')).join('')
 const lag=Math.abs(model.channels[mode].lag[k])
 const scale=lag>.01?1e3:lag>1e-6?1e6:lag>1e-9?1e9:1e12
 const digits=scale===1e12?'≈ '+(lag*scale).toFixed(2):fmt(lag*scale,4)
 put('lag',lag===0?'0 s':digits+({1000:' ms',1000000:' μs',1000000000:' ns',1000000000000:' ps'})[scale])
 drawSky()
}
function updateTime(){
 $('time').value=k
 put('elapsed','+'+(k*dt)+' s'+stamp(k))
 if(source||incoming.tdi)persist(current())
 showPath()
 for(const id of links){
  const raw=model.raw[id],cells=$('link'+id).cells
  ;[raw.tau[k].toFixed(7),...['laser','gw','other','total'].map(f=>fmt(raw[f][k],4))].forEach((v,i)=>cells[i+1].textContent=v)
  const {c,w,h}=fitted(cells[6].children[0]),x=raw.total,max=Math.max(...x.filter(Number.isFinite).map(Math.abs))||1
  c.strokeStyle='#78c8e4';c.beginPath()
  for(let j=0;j<N;j+=5)if(Number.isFinite(x[j]))c.lineTo(w*j/(N-1),h*(.5-.46*x[j]/max))
  c.stroke();c.fillStyle='#ffbe7c';c.fillRect(w*k/(N-1),0,1,h)
 }
 $('values').innerHTML=['laser','gw','other'].map((f,i)=>'<div style="color:'+palette[i+1]+'"><span>'+['激光残差','引力波相位','次级噪声'][i]+' / rad</span>'+fmt(model.channels[mode][f][k],4)+'</div>').join('')
 drawPlot()
}
function drawPlot(){
 const {c,w,h}=fitted($('waves')),left=60,right=w-12
 const ch=model.channels[mode],freq=view==='spectrum'
 setPressed('view',view)
 c.font='11px system-ui';c.textBaseline='middle'
 function line(x,y,b,v,color){
  c.strokeStyle=color;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(b,v);c.stroke()
 }
 function text(x,y,t,align='left'){
  c.fillStyle='#a9c2da';c.textAlign=align;c.fillText(t,x,y)
 }
 function panel(top,bottom,tags,name){
  text(left,top-12,name)
  if(freq&&!spec)spec=keyNames.map(f=>spectrum(ch[f]))
  const series=tags.map(j=>freq?spec[j]:ch[keyNames[j]])
  const max=Math.max(...series.map(a=>Math.max(...a.filter(Number.isFinite).map(Math.abs))))||1
  const n=series[0].length,hi=Math.ceil(Math.log10(max)),lo=hi-14
  const X=j=>left+(right-left)*(freq?(j-1)/(n-2):j/(n-1))
  const Y=y=>top+(bottom-top)*(freq?(hi-Math.max(lo,Math.log10(Math.max(y,1e-35))))/(hi-lo):(.5-.475*y/max))
  for(const v of (freq?[hi,hi-3,hi-6,hi-9,hi-12,lo]:[max,0,-max])){
   const y=Y(freq?10**v:v)
   text(left-6,y,freq?'1e'+v:fmt(v,2),'right')
   line(left,y,right,y,'#28465d')
  }
  const ticks=freq?[5,10,15,20,25,30]:[0,1024,2048,3072,4094]
  for(const t of ticks){
   const x=X(freq?t*.001*N*dt:t/dt)
   line(x,top,x,bottom,'#21394e');if(bottom>=h-25)text(x,h-10,t,'center')
  }
  c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip()
  series.forEach((a,i)=>{
   const tag=tags[i]
   c.lineWidth=tag===0?1.6:1.25;c.strokeStyle=palette[tag]
   c.setLineDash(tag===1?[4,3]:[])
   c.beginPath()
   for(let j=freq?1:0;j<n;j++){
    if(!Number.isFinite(a[j]))continue
    if(freq&&a[j]===0){c.moveTo(X(j),bottom+2);continue}
    c.lineTo(X(j),Y(a[j]))
   }
   if(!freq||a.some(x=>x!==0))c.stroke()
  })
  c.restore()
  if(!freq)line(X(k),top,X(k),bottom,'#dbeafa')
 }
 if(freq)panel(20,h-23,[0,1,3,2],modes()[mode]+' · 单边幅度 / rad')
 else{
  panel(20,h*.46,[0,1],modes()[mode]+' · 总相位与激光残差 / rad')
  panel(h*.46+33,h-23,[3,2],'引力波与次级噪声 / rad')
 }
 put('caption',freq?'横轴为频率 / mHz。纵轴为 Hann 窗单边幅度，采用对数刻度，零值不绘制。':'横轴为相对时间 / s。两图分别缩放，轻点波形可同步六条链路与回溯时刻。')
}
function save(){
 const cols=['t_s','tcb_offset_s','day','geometry','vertex','bias_link','bias_m','laser_Hz_rms','optical_pm_rms','f_mHz','h0','seed']
 for(const id of [...links,'simple','gen1','gen2']){
  cols.push(id+(id.length===2?'_light_s':'_emission_difference_s'),...keyNames.map(f=>id+'_'+f+'_rad'))
 }
 const rows=[cols.join(',')]
 for(let j=0;j<N;j++){
  const line=[j*dt,opt.day*86400+512+j*dt,opt.day,opt.geometry,opt.vertex,model.biasId,opt.bias,opt.laser,opt.secondary,opt.f,opt.h*1e-21,opt.seed]
  for(const ch of [...links.map(id=>model.raw[id]),...model.channels])line.push((ch.tau||ch.lag)[j],...keyNames.map(f=>ch[f][j]))
  rows.push(line.map(x=>Number.isNaN(x)?'':x).join(','))
 }
 const url=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='GWLab-TDI-'+'XYZ'[opt.vertex-1]+'-'+opt.day+'-'+opt.seed+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function fail(e){$('status').hidden=false;put('status','实验载入失败，请刷新页面重试。'+e.message);$('export').disabled=true}
async function start(){
 const response=await fetch('./orbit.bin')
 if(!response.ok)throw Error('轨道 HTTP '+response.status)
 bytes=await response.arrayBuffer()
 if(crypto.subtle){
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if([...digest].map(x=>x.toString(16).padStart(2,'0')).join('')!==orbitSHA)throw Error('轨道校验失败')
 }
 initControls();connect(current);run();if(incoming.timeline)$('timeline').click();motion(!reduceMotion)
}
start().catch(fail)
