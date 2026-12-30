import {N,dt,defaults,orbitSHA,rms,spectrum} from './model.mjs'
import {instrument,ports,settings,types,stages,channels,meters} from './instrument-model.mjs'
import {adopt,connect,incoming,source,persist,stamp} from './bridge.mjs'
import {fitted} from './diagram.mjs'
const $=k=>document.getElementById(k)
const put=(k,v)=>$(k).textContent=v
const all=s=>[...document.querySelectorAll(s)]
const fmt=(v,d=3)=>!Number.isFinite(v)?'—':v===0?'0':(Math.abs(v)<.001||Math.abs(v)>=1e4)?v.toExponential(d-1).replace('e+','e'):Number(v.toPrecision(d)).toString()
const inst={...settings,...incoming.instrument}
const o=adopt(defaults)
let k=incoming.cursor??512,bytes,worker,key=0,model,scheduled,clock
const state=()=>({o,k,instrument:inst})
const params=()=>({...o,...inst})
const family=['激光','平台','时钟','检验质量','读出','引力波','合成']
const ink=['#ffbd7b','#ee94a9','#b8a0f4','#7daaff','#77c8a0','#5ce6f5','#effbff']
const stageNames=['星间 S','校正 ξ','合成 η']
const lightColor='#80e5fa'
const controls=[
 ['laser','激光频率',0,100,1,'Hz'],
 ['bench','平台视线位移',0,30,.5,'nm'],
 ['clock','时钟时间偏差',0,10,.1,'ps'],
 ['correction','扣除已知时钟误差',0,100,1,'%'],
 ['tm','检验质量位移',0,10,.5,'pm'],
 ['secondary','单路读出误差',0,20,.5,'pm'],
 ['bias','测距偏差',-100,100,1,'m'],
 ['day','星历起点',0,363,1,'天'],
 ['f','参考引力波频率',.5,24,.1,'mHz'],
 ['h','参考应变 h₀',0,50,1,'× 10⁻²¹']
]
function mark(key,value){
 for(const b of all('[data-'+key+']'))b.setAttribute('aria-pressed',String(b.dataset[key]===value))
}
function setup(){
 $('sliders').innerHTML=controls.map(([key,title,a,b,inc])=>'<label class="slider"><span id="name-'+key+'">'+title+'</span><output id="val-'+key+'"></output><input aria-labelledby="name-'+key+'" id="'+key+'" min="'+a+'" max="'+b+'" step="'+inc+'" type="range"></label>').join('')
 for(const [id,,,,,unit] of controls){
  $(id).disabled=!!source&&['f','h','day'].includes(id)
  $(id).oninput=()=>{
   const target=id in inst?inst:o
   target[id]=Number($(id).value);put('val-'+id,target[id]+' '+unit)
   mark('run','');schedule(150)
  }
  $(id).onchange=()=>schedule()
 }
 $('port').innerHTML=ports.map(id=>'<option>'+id+'</option>').join('')
 $('port').onchange=()=>change('port',$('port').value)
 $('geometry').onchange=()=>{o.geometry=$('geometry').value;schedule()}
 $('shuffle').onclick=()=>{o.seed=(o.seed*1664525+1013904223)%1000000;schedule()}
 $('reset').onclick=()=>{
  Object.assign(inst,settings);Object.assign(o,defaults)
  if(source)Object.assign(o,{f:source.f,h:source.h,day:incoming.tdi.day})
  k=source?.cursor0??512
  mark('run','all');schedule()
 }
 $('legend').innerHTML=[6,5,0,1,2,3,4].map(i=>'<span style="--tone:'+ink[i]+'">'+family[i]+'</span>').join('')
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-stage],[data-port],[data-channel],[data-view],[data-run]')
  if(!b)return
  if(b.dataset.run){
   const mode=b.dataset.run
   for(const [id,value] of Object.entries({bench:5,clock:1,tm:2,secondary:3,laser:30,bias:0,correction:0})){
    const owner=id in inst?inst:o
    owner[id]=(id===mode||mode==='all')?value:0
   }
   mark('run',mode);schedule();return
  }
  for(const id of ['stage','port','view','channel'])if(b.dataset[id])change(id,b.dataset[id])
 })
 document.addEventListener('keydown',e=>{
  if(e.target.matches('svg [data-port]')&&['Enter',' '].includes(e.key)){
   e.preventDefault();const id=e.target.dataset.port;change('port',id)
   document.querySelector('svg [data-port="'+id+'"]').focus()
  }
 })
 $('time').oninput=()=>{stop();k=+$('time').value;time()}
 $('play').onclick=()=>{
  if(clock)return stop()
  const start=performance.now(),base=k===N-1?0:k
  put('play','暂停')
  clock=setInterval(()=>{k=Math.min(N-1,base+Math.floor((performance.now()-start)*.05));time();if(k===N-1)stop()},80)
 }
 $('waves').onpointerdown=e=>{
  if(inst.view!=='time'||!model)return
  stop();k=Math.max(0,Math.min(N-1,Math.round((e.offsetX-59)*(N-1)/(e.currentTarget.clientWidth-73))))
  time()
 }
 $('export').onclick=save
 document.querySelector('.methods-link').onclick=()=>$('method').open=true
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 new ResizeObserver(()=>{if(model)time()}).observe($('waves'))
 connect(state)
}
function stop(){clearInterval(clock);clock=null;put('play','播放')}
function change(key,value){
 inst[key]=value
 if(!model)return
 if(key==='port')port()
 else output()
 time()
}
function sync(){
 if(incoming.tdi||source)persist(state())
}
function schedule(delay=0){
 stop();clearTimeout(scheduled);const run=++key
 if(worker){worker.terminate();worker=null}
 $('export').disabled=true
 $('lab').setAttribute('aria-busy','true');$('status').hidden=false
 put('status','正在计算三组二代时延组合…')
 const p=params()
 for(const [id,,,,,unit] of controls){
  $(id).value=p[id];put('val-'+id,Number(p[id].toPrecision(7))+' '+unit)
 }
 $('geometry').value=o.geometry
 scheduled=setTimeout(()=>{
  function done(m){
   if(run!==key)return
   model=m;worker?.terminate();worker=null
   try{show()}catch(e){fail(e)}
  }
  function fallback(){
   if(run!==key)return
   worker?.terminate();worker=null
   try{done(instrument(bytes,p).compute())}catch(e){fail(e)}
  }
  if(!window.Worker)return fallback()
  try{
   worker=new Worker(new URL('./instrument-worker.mjs',import.meta.url),{type:'module'})
   worker.onmessage=({data:v})=>{if(run===key)v.error?fail(Error(v.error)):done(v.model)}
   worker.onerror=e=>{e.preventDefault();fallback()}
   worker.postMessage({bytes,params:p,key:run})
  }catch{fallback()}
 },delay)
}
function show(){
 $('lab').setAttribute('aria-busy','false');$('status').hidden=true;$('export').disabled=false
 put('name-bias','测距偏差 '+model.bias[1]+' → '+model.bias[0])
 put('seed','种子 '+o.seed)
 put('dayLabel','第 '+Number(o.day.toFixed(6))+' 天 · '+$('geometry').selectedOptions[0].textContent)
 $('measurements').innerHTML=ports.map(id=>'<tr id="row'+id+'"><td><button data-port="'+id+'">'+id+'</button></td><td>'+id[1]+' → '+id[0]+'</td>'+'<td></td>'.repeat(5)+'</tr>').join('')
 put('audit','将 η 逐项直接求和与先合并激光相位再计算的结果对照，X、Y、Z 激光残差最大绝对差为 '+fmt(model.difference)+' rad。该值反映浮点相消误差。')
 port();output();time()
}
const nodes={12:[224,48],13:[356,48],21:[68,213],23:[140,276],31:[512,213],32:[440,276]}
function port(){
 const local=inst.port,opposite=local[1]+local[0]
 $('port').value=local;put('portLabel',local[0]+' 号星 · '+local+' 平台')
 const names=['ISI 星间','RFI 参考','TMI 检验质量'],tones=[lightColor,'#ffbe7c','#c3b4ef']
 $('portRead').innerHTML=meters.map((key,i)=>'<div style="--tone:'+tones[i]+'"><span>'+names[i]+'</span><canvas id="trace-'+key+'" aria-label="'+names[i]+'平台相位"></canvas><b><output id="num-'+key+'"></output><small>rad</small></b></div>').join('')
 let lines='',buttons=''
 function wire(a,b,offset,tone,style){
  const [x,y]=nodes[a],[u,v]=nodes[b],l=Math.hypot(u-x,v-y),ang=Math.atan2(v-y,u-x)*180/Math.PI
  const bright=style==='rx'
  return '<g transform="translate('+x+' '+y+') rotate('+ang+') translate(0 '+offset+')" stroke="'+tone+'">'+
   '<path d="M0 0H'+l+'" stroke-width="'+(bright?8:4)+'" opacity=".16"/>'+
   '<path d="M0 0H'+l+'" stroke-width="'+(bright?2.5:1.4)+'" opacity=".75"/>'+
   (style==='ref'?'<path d="M0 0H'+l+'" stroke-dasharray="3 4"/>':'<path class="pulse" d="M0 0H'+l+'" stroke-dasharray="6 106" stroke-width="3.5" stroke-linecap="round"/><path d="M'+(l*.56)+' 0l-9 -5v10z" fill="'+tone+'"/>')+'</g>'
 }
 for(const id of ['12','23','31'])lines+=wire(id,id[0]+(6-id[0]-id[1]),0,tones[1],'ref')
 for(const id of ports){
  const tx=local===id,rx=opposite===id
  lines+=wire(id,id[1]+id[0],6,rx?'#9cfcff':tx?'#43bfd5':'#2f728b',rx?'rx':'tx')
 }
 for(const id of ports){
  const [x,y]=nodes[id],active=id===local,color=active?'#91f7ff':opposite===id?'#60d6e9':'#4f849f'
  buttons+='<g data-port="'+id+'" transform="translate('+x+' '+y+')" class="laser" role="button" tabindex="0" aria-label="激光器 '+id+'" aria-pressed="'+active+'">'+
   (active?'<circle r="30" fill="none" stroke="#75efff" stroke-width="5" opacity=".45" filter="url(#bloom)"/>':'')+
   '<circle r="25" fill="#09182a" class="rim" stroke="'+color+'" stroke-width="1.6"/>'+
   '<circle r="21" fill="url(#portShell)" stroke="#80e5fa" stroke-opacity=".3"/>'+
   '<text y="3" text-anchor="middle" style="fill:'+(active?'#fff':'#bad8eb')+'">'+id+'</text>'+
   '<rect x="-5" y="8" width="10" height="6" rx="1" fill="#b9a8f2"/></g>'
 }
 const labels=[[290,42],[51,272],[529,272]]
 labels.forEach(([x,y],i)=>{
  buttons+='<g transform="translate('+x+' '+y+')" text-anchor="middle"><text y="-7" style="fill:#e3f8ff">'+(i+1)+' 号星</text><text y="30" style="fill:#92adb9;font-size:14px">q'+(i+1)+'</text></g>'
 })
 $('diagramLines').innerHTML=lines;$('diagramNodes').innerHTML=buttons
 put('legname',local[1]+' → '+local[0])
 put('beat',fmt(model.coeff[local].isi/1e6,4)+' MHz')
 for(const id of ports)$('row'+id).classList.toggle('selected',id===local)
}
function matrix(keys,target){
 const rows=keys.map(k=>{
  const a=model.data[inst.stage][k]
  const x=a.laser.map((v,j)=>v+a.clock[j]+a.bench[j]+a.tm[j]+a.read[j])
  const mean=x.reduce((a,b)=>a+b,0)/N
  return x.map(v=>v-mean)
 })
 const table=rows.map((a,i)=>'<div class="matrixRow"><span>'+keys[i]+'</span>'+rows.map(b=>{
  const r=a.reduce((s,x,j)=>s+x*b[j],0)/(N*rms(a)*rms(b))
  const col=r>0?'53,158,175':'196,128,64'
  return '<b style="background:rgba('+col+','+(isFinite(r)?Math.abs(r)*.67+.06:0)+')">'+(isFinite(r)?r.toFixed(2):'—')+'</b>'
 }).join('')+'</div>')
 $(target).innerHTML='<div class="matrixRow"><span></span>'+keys.map(a=>'<span>'+a+'</span>').join('')+'</div>'+table.join('')
}
let spec
function output(){
 spec=null
 const m=model.data
 put('noiseTitle',inst.channel+' 通道 · 噪声 RMS / rad')
 $('stageTable').innerHTML='<div><span>处理</span><span>平台</span><span>激光</span><span>时钟</span></div>'+stages.map((s,i)=>{
  const data=m[s][inst.channel]
  return '<button data-stage="'+s+'"><span>'+stageNames[i]+'</span>'+['bench','laser','clock'].map(t=>'<span>'+fmt(rms(data[t]))+'</span>').join('')+'</button>'
 }).join('')
 const messages={isi:'先只拼接星间相位。六台激光器各自涨落，光路经过不同平台时，激光相位无法逐项抵消。',xi:'引入检验质量和参考读出，去掉两端平台运动。现在同一颗星上仍有两个独立激光相位。',eta:'用两台参考干涉仪的差把每星两个激光相位归并到同一参考。二代组合消去主要激光噪声，时钟与次级噪声仍可保留。'}
 put('lesson',messages[inst.stage]+(o.bias?' 当前测距偏差会使延迟采样错位。':''))
 $('channels').innerHTML=channels.map(id=>'<button data-channel="'+id+'">'+id+'<small>'+fmt(rms(m[inst.stage][id].total))+'</small></button>').join('')
 for(const key of ['stage','channel','view'])mark(key,inst[key])
 matrix(channels.slice(0,3),'xyz');matrix(channels.slice(3),'aet')
 const count=m[inst.stage][inst.channel].gw.filter(Number.isFinite).length
 $('missing').hidden=count===N
 if(count<N)put('missing','旋近波形覆盖 '+count+' / '+N+' 个组合样本。缺口不外推，RMS 只统计有效样本。不完整的信号省略幅度谱。')
}
function time(){
 if(!model)return
 $('time').value=k
 put('elapsed','+'+(k*dt)+' s'+stamp(k));put('rawTime','t = '+k*dt+' s · rad')
 const port=model.raw[inst.port]
 put('light',port.tau[k].toFixed(6)+' s');put('move',fmt(port.tmi[k]-port.rfi[k],4)+' rad')
 for(const id of ports){
  const cells=$('row'+id).cells
  ;['isi','rfi','tmi','xi','eta'].forEach((s,j)=>cells[j+2].textContent=fmt(model.raw[id][s][k],8))
 }
 for(const [j,name] of meters.entries()){
  const {c,w,h}=fitted($('trace-'+name)),a=port[name],max=Math.max(...a.filter(Number.isFinite).map(Math.abs))||1
  put('num-'+name,fmt(a[k],4))
  c.beginPath();c.strokeStyle=[lightColor,'#ffbe7c','#c3b4ef'][j];c.lineWidth=1.2
  for(let i=0;i<N;i+=5)if(isFinite(a[i]))c.lineTo(i*w/(N-1),h*(.5-.46*a[i]/max))
  c.stroke();c.fillStyle='#fff9';c.fillRect(k*w/(N-1),0,1,h)
 }
 draw();sync()
}
function draw(){
 const {c,w,h}=fitted($('waves')),left=59,right=w-14
 const ch=model.data[inst.stage][inst.channel],freq=inst.view==='spectrum'
 c.font='11px system-ui';c.textBaseline='middle'
 function line(x,y,u,v,ink){c.strokeStyle=ink;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=1;c.stroke()}
 function label(x,y,s,align='left'){c.textAlign=align;c.fillStyle='#9cb7ca';c.fillText(s,x,y)}
 function band(top,bottom,ids,title){
  label(left,top-13,title)
  if(freq&&!spec)spec=types.map(key=>spectrum(ch[key]))
  const vals=ids.map(i=>freq?spec[i]:ch[types[i]])
  const peak=Math.max(...vals.map(a=>Math.max(0,...a.filter(Number.isFinite).map(Math.abs))))||1
  const n=vals[0].length,hi=Math.ceil(Math.log10(peak)),lo=hi-15
  const X=i=>left+(right-left)*(freq?(i-1)/(n-2):i/(n-1))
  const Y=v=>top+(bottom-top)*(freq?(hi-Math.max(lo,Math.log10(Math.max(1e-40,v))))/(hi-lo):.5-.47*v/peak)
  for(const v of freq?[hi,hi-3,hi-6,hi-9,hi-12,lo]:[peak,0,-peak]){
   const y=Y(freq?10**v:v)
   line(left,y,right,y,'#25405a');label(left-7,y,freq?'1e'+v:fmt(v,2),'right')
  }
  for(const v of freq?[5,10,15,20,25,30]:[0,1024,2048,3072,4094]){
   const x=X(freq?v*.001*dt*N:v/dt)
   line(x,top,x,bottom,'#213a51')
   if(bottom>=h-25)label(x,h-10,v,'center')
  }
  for(const [j,a] of vals.entries()){
   let active=false
   c.beginPath();c.strokeStyle=ink[ids[j]];c.lineWidth=ids[j]===6?1.75:1.25
   if(ids[j]===0)c.setLineDash([4,3])
   for(let i=freq?1:0;i<n;i++){
    if(!Number.isFinite(a[i])||(freq&&a[i]===0)){active=false;continue}
    if(!active)c.moveTo(X(i),Y(a[i]))
    else c.lineTo(X(i),Y(a[i]))
    active=true
   }
   c.stroke();c.setLineDash([])
  }
  if(!freq)line(X(k),top,X(k),bottom,'#e5f5ff')
 }
 if(freq)band(22,h-23,[6,0,1,2,3,4,5],inst.channel+' · 单边幅度 / rad')
 else{
  band(22,h*.46,[6,0],inst.channel+' · 合成与激光 / rad')
  band(h*.46+34,h-23,[1,2,3,4,5],'其余分量与引力波 / rad')
 }
 put('caption','通道按钮下方为合成相位 RMS（rad）。'+(freq?'横轴为频率 / mHz。图示周期 Hann 窗单边线幅度，按 2|DFT|/Σw 归一，省略直流和零值。':'两图分别缩放，横轴为相对时间 / s。点击波形定位到同一组十八路读数。'))
}
function save(){
 const cols=['t_s','tcb_offset_s','geometry','bias_link_tx_rx','bias_m','seed','laser_Hz','bench_nm','clock_ps','tm_pm','read_pm','known_clock_percent','h0_ref','f_ref_mHz']
 const entries=[]
 for(const id of ports){
  for(const f of [...meters,'xi','eta','tau']){
   cols.push(f+'_'+id+(f==='tau'?'_s':'_rad'))
   entries.push(model.raw[id][f])
  }
 }
 for(const stage of stages)for(const ch of channels)for(const type of types){
  cols.push(stage+'_'+ch+'_'+type+'_rad')
  entries.push(model.data[stage][ch][type])
 }
 const rows=[cols.join(',')]
 for(let i=0;i<N;i++){
  const a=[i*dt,o.day*86400+512+i*dt,o.geometry,model.bias[1]+model.bias[0],o.bias,o.seed,o.laser,inst.bench,inst.clock,inst.tm,o.secondary,inst.correction,o.h*1e-21,o.f]
  for(const v of entries)a.push(Number.isFinite(v[i])?v[i]:'')
  rows.push(a.join(','))
 }
 const url=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='GWLab-TDI-18-'+o.seed+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function fail(e){$('status').hidden=false;put('status','仪器计算失败 · '+e.message);$('export').disabled=true}
async function start(){
 const response=await fetch('./orbit.bin')
 if(!response.ok)throw Error('星历 HTTP '+response.status)
 bytes=await response.arrayBuffer()
 if(crypto.subtle){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if([...hash].map(x=>x.toString(16).padStart(2,'0')).join('')!==orbitSHA)throw Error('星历校验失败')
 }
 setup();schedule()
}
start().catch(fail)
