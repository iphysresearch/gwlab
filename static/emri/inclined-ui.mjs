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
 drawLong()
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
   overview.push([data.epoch,data.rms]);drawLong();return
  }
  if(data.type!=='window'||data.result.t0!==start)return
  bundle=data.result
  orbitPath();controls(false);draw()
  Object.assign($('inclinedLab').dataset,{ready:'true',source:key,epoch:start,channel:settings.channel})
  if(!begun){worker.postMessage({type:'overview'});begun=true}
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
  toast();launch()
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
$('inclinedChannel').onchange=()=>{settings.channel=$('inclinedChannel').value;launch()}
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
addEventListener('gw-language',()=>{labels();draw()})
new ResizeObserver(draw).observe($('inclinedLab'))
openTrack('pro')
