import {defaults,readouts,IDS,YEAR,DAY,snapshot,arms} from './model.mjs'
import {comparison} from './compare.mjs'
import {createOrbits} from './orbits.mjs'
import {bounds,cursorIndex,jobKey,compute,csv} from './analysis.mjs'
import {colors,plot,gestures,sci} from './chart.mjs'

const $=id=>document.getElementById(id),root=$('array')
const english=()=>window.GWEnglish.lang==='en',tr=(zh,en)=>english()?en:zh
const names=id=>id==='taiji'?tr('太极','Taiji'):id==='tianqin'?tr('天琴','TianQin'):'LISA'
const channelName=k=>k.length===2?k[0]+'→'+k[1]:'XYZ'.includes(k)?k+'₂':k
const entries=[
 // key, localized name, symbol, display units, lower/upper bounds, step, display scale
 ['frequency','波频','Frequency','f','mHz',.1,100,.001,1e3],
 ['amplitude','应变','Strain','h₀','×10⁻²¹',.01,10,.01,1e21],
 ['lon','黄经','Longitude','λ','°',0,360,1,1],
 ['lat','黄纬','Latitude','β','°',-90,90,1,1],
 ['inclination','倾角','Inclination','ι','°',0,180,1,1],
 ['psi','偏振角','Polarization','ψ','°',0,180,1,1],
 ['phase','初相位','Phase','φ₀','°',0,360,1,1]
]
const templates={
 dwd:[defaults,'双白矮星','White dwarf binary'],
 pole:[{...defaults,frequency:.001,lat:90,lon:0,psi:0,inclination:0},'黄极方向','Ecliptic pole'],
 reference:[{...defaults,frequency:.00622,lat:-4.7,lon:120.5,inclination:60},'天琴指向','TianQin boresight'],
 fast:[{...defaults,frequency:.018,lat:-35,lon:251,inclination:80,phase:90},'高频双星','High-frequency binary']
}
const fresh=()=>({s:{...defaults},t:43200,center:43200,cycles:6,mode:'trace',focus:'all',selected:'taiji',norm:false,wave:true,channel:'X',speed:60})
function restore(){
 const p=new URL(location.href).searchParams,a=fresh()
 function number(k,v,l,r){return p.has(k)&&p.get(k).trim()&&Number.isFinite(+p.get(k))?bounds(+p.get(k),l,r):v}
 for(const [k,,,,,lo,hi,,scale] of entries)a.s[k]=number(k,a.s[k],lo/scale,hi/scale)
 a.t=number('t',a.t,0,YEAR);a.center=number('center',a.t,0,YEAR)
 for(const [k,keys] of Object.entries({channel:readouts,mode:['trace','year','scan'],focus:['all',...IDS],selected:IDS,cycles:['3','6','12','24'],speed:['1','60','3600','86400']})){
   if(keys.includes(p.get(k)))a[k]=typeof a[k]==='number'?+p.get(k):p.get(k)
 }
 a.norm=p.get('norm')==='1';a.wave=p.get('wave')!=='0'
 return a
}
let state=restore(),frame,runner,busy=false,queue,animation=0,lastTick=0,timer=0
const scene=createOrbits($('spaceMap'),{onSelect:id=>select(id),onFocus:id=>focus(id)})
// Preserve the atlas-specific model settings on round trips. This page
// evaluates the reference frequency as a monochromatic source.
const imported=new URL(location.href).searchParams
const surveyKeys=['metric','layer','nx','kind','fg','mass','ecc',...IDS.flatMap(id=>['oms_'+id,'acc_'+id])]
const joint=comparison({state:()=>state,apply:()=>{sync();refresh()},select,halt,save,saveSoon})
function link(){
 const u=new URL(location.href)
 u.search=''
 for(const [k,v] of Object.entries({...state,...state.s}))if(k!=='s')u.searchParams.set(k,typeof v==='boolean'?+v:v)
 joint.write(u.searchParams)
 for(const key of surveyKeys)if(imported.has(key))u.searchParams.set(key,imported.get(key))
 return u.href
}
let saveTimer=0
function save(){
 clearTimeout(saveTimer)
 if(!animation&&location.href!==link())history.replaceState(null,'',link())
}
function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(save,180)}
function message(text){
 clearTimeout(timer);$('notice').hidden=false;$('notice').textContent=text
 timer=setTimeout(()=>$('notice').hidden=true,5200)
}
const options=items=>items.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
const label=(id,cn,en)=>$(id).setAttribute('aria-label',tr(cn,en))
function translate(){
 for(const el of root.querySelectorAll('[data-en]')){
   el.dataset.zh??=el.textContent
   el.textContent=tr(el.dataset.zh,el.dataset.en)
 }
 document.title=tr('空间联合观测','Space detector network')+' · GWLab'
 $('preset').innerHTML=options(Object.entries(templates).map(([k,[,zh,en]])=>[k,tr(zh,en)]).concat([['custom',tr('自定义','Custom')]]))
 $('channel').innerHTML='<optgroup label="TDI">'+options(['X','Y','Z','A','E','T'].map(k=>[k,channelName(k)]))+'</optgroup><optgroup label="'+tr('单向链路','One-way links')+'">'+options(readouts.filter(k=>k.length===2).map(k=>[k,channelName(k)]))+'</optgroup>'
 $('cycles').innerHTML=options([3,6,12,24].map(k=>[k,k+tr(' 周期',' cycles')]))
 label('day','模拟日','Simulation day');label('next','下一天','Next day');label('prev','前一天','Previous day')
 label('year','模拟时间','Simulation time');label('speed','模拟速度','Playback speed')
 label('channel','读出通道','Readout channel');label('preset','波源预设','Source preset')
 label('cycles','显示周期数','Visible cycles')
 label('spaceMap','三维轨道，方向键旋转，按加减号缩放','3D orbits. Arrow keys rotate, plus or minus zooms.')
 label('graph','响应曲线，左右键移动游标','Response graph. Left and right arrows move the cursor.')
 $('parameters').replaceChildren()
 for(const [k,cn,en,symbol,unit,lo,hi,step,scale] of entries){
   const group=document.createElement('div'),name=tr(cn,en)
   group.innerHTML='<span>'+name+' <em>'+symbol+'</em></span><input type="range" id="src-'+k+'"><span class="val"><input type="number" id="num-'+k+'"><small>'+unit+'</small></span>'
   // Each form field receives its own accessible label.
   group.className='edit';$('parameters').append(group)
   const range=$('src-'+k),input=$('num-'+k)
   for(const el of [range,input]){
     Object.assign(el,{min:lo,max:hi,step})
     el.setAttribute('aria-label',name+' / '+unit)
   }
   function change(value){
     halt()
     state.s[k]=bounds(value,lo,hi)/scale
     state.center=state.t
     sync();refresh()
   }
   range.oninput=()=>change(range.valueAsNumber)
   range.onchange=save
   input.onchange=()=>{if(Number.isFinite(input.valueAsNumber))change(input.valueAsNumber);else sync();save()}
   input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
 }
 $('samples').innerHTML=IDS.map(id=>'<tr id="row-'+id+'" style="--tone:'+colors[id]+'"><td><button type="button"><i></i>'+names(id)+'</button></td><td></td><td></td><td></td></tr>').join('')
 $('legend').innerHTML=IDS.map(id=>'<button type="button" id="key-'+id+'" style="--tone:'+colors[id]+'"><i></i>'+names(id)+' <span></span></button>').join('')
 for(const id of IDS){
   $('row-'+id).onclick=$('key-'+id).onclick=()=>select(id)
   $('row-'+id).title=names(id)+' · '+(arms[id]/1000).toLocaleString('en-US',{maximumFractionDigits:0})+' km'
 }
 joint.translate();playButton();sync();refresh()
}
function sync(){
 $('preset').value=Object.keys(templates).find(k=>Object.keys(defaults).every(p=>Math.abs(templates[k][0][p]-state.s[p])<=Math.abs(state.s[p])*1e-10))||'custom'
 for(const [k,,,,,,,,scale] of entries){
   const v=state.s[k]*scale
   $('src-'+k).value=v
   $('num-'+k).value=Number(v.toPrecision(6))
 }
 for(const k of ['channel','cycles','speed'])$(k).value=state[k]
 for(const k of ['wave','norm'])$(k).checked=state[k]
 $('wave').disabled=state.focus!=='all'
 $('interval').hidden=state.mode!=='trace'
 root.dataset.view=state.mode
 for(const k of ['focus','mode'])for(const b of root.querySelectorAll('button[data-'+k+']'))b.setAttribute('aria-pressed',String(b.dataset[k]===state[k]))
 for(const id of IDS){
   const picked=String(id===state.selected)
   $('row-'+id).classList.toggle('active',picked==='true')
   $('row-'+id).querySelector('button').setAttribute('aria-pressed',picked)
   $('key-'+id).setAttribute('aria-pressed',picked)
 }
 const lead=state.mode==='trace'?tr('上图为日心入射应变，实线 h₊、虚线 h×。下图为同一时钟下的三座探测器读数。拖动曲线或用方向键选取时刻。','Heliocentric strain above (solid h₊, dashed h×) and detector readouts below share a clock. Drag or use the arrow keys to move through time.'):
 state.mode==='year'?tr('每 6 小时取样。固定波源频率，对两个相差 90° 的初相位响应取平方和的平方根。点击曲线跳到该时刻。','Every 6 h, compute the peak response from two source phases 90° apart at fixed frequency. Select a point to set the clock.'):
 tr('固定当前时刻和应变，扫描 0.1–100 mHz。曲线为两相位正交分量的合成幅值，点击可改变波频。','At fixed time and strain, sweep 0.1–100 mHz. The magnitude combines two orthogonal phase responses. Select a point to change frequency.')
 $('caution').hidden=state.channel!=='T'
 $('guide').textContent=lead+' '+(state.norm?tr('各探测器响应除以自身窗口峰值，图例与 CSV 保持物理量。','Each detector trace is divided by its own window peak. Legend values and CSV retain physical units.'):tr('三条曲线共用纵轴。小信号可切换为各自归一。','All traces share one vertical scale. Normalize each trace to reveal weaker signals.'))
}
function select(id){
 state.selected=id
 if(state.focus!=='all')state.focus=id
 sync();refresh();save()
}
function focus(id){
 state.focus=id
 if(id!=='all')state.selected=id
 sync();refresh();save()
}
function pad(n){return String(n).padStart(2,'0')}
function timeLabel(t){
 const d=Math.floor(t/DAY)
 return 'D'+String(d).padStart(3,'0')+' '+[t/3600%24,t/60%60,t%60].map(z=>pad(Math.floor(z))).join(':')
}
const shortLink=()=>state.channel.length===2?state.channel:'12'
function readings(){
 const {t,s,selected,channel}=state,key=shortLink()
 $('clock').textContent=timeLabel(t)
 $('year').value=t
 $('year').setAttribute('aria-valuetext',timeLabel(t))
 if(document.activeElement!==$('day')||animation)$('day').value=Math.floor(t/DAY)
 $('light').textContent=channelName(key)+' / s'
 $('unit').textContent=channelName(channel)+' · Δν/ν'
 const values={},points={}
 for(const id of IDS){
   const a=snapshot(id,s,t),r=$('row-'+id)
   points[id]=a
   values[id]=state.mode==='trace'?a[channel]:Math.hypot(a[channel],snapshot(id,{...s,phase:s.phase+90},t)[channel])
   r.cells[1].textContent=a.tau[key].toFixed(4)
   r.cells[2].textContent=(a.delay>0?'+':'')+a.delay.toFixed(2)
   r.cells[3].textContent=sci(a[channel])
   r.dataset.delay=a.delay;r.dataset.readout=a[channel];r.dataset.tau=a.tau[key]
   $('key-'+id).querySelector('span').textContent=sci(values[id])
 }
 const a=points[selected],ref=a.delay>=0?tr('晚','later'):tr('早','earlier')
 const dt=Math.abs(a.delay).toFixed(2)
 $('explain').textContent=tr(names(selected)+' 的星座中心按瞬时位置比日心'+ref+' '+dt+' s 收到同一波前。'+channelName(key)+' 列为光行时，末列为瞬时读数。',
 'At these positions the wave reaches the '+names(selected)+' center '+dt+' s '+ref+' than the Sun. '+channelName(key)+' is the light time. The last column is instantaneous.')
 $('where').textContent=state.mode==='trace'?timeLabel(t):tr('峰值','Peak')+' · '+(state.mode==='year'?(t/DAY).toFixed(2)+' d':(s.frequency*1000).toPrecision(5)+' mHz')
 $('graph').setAttribute('aria-valuetext',$('where').textContent+' · '+names(selected)+' '+sci(values[selected]))
 return {values,origin:a}
}
function draw(){
 const {values,origin}=readings()
 if(frame?.key===jobKey(state))plot($('graph'),state,frame,english(),values,origin)
}
function refresh(){
 const atlas=new URL('./sky.html',location.href)
 atlas.search=new URL(link()).search
 $('atlasLink').href=atlas.href
 const {s:source,t,selected,focus,wave}=state
 scene.update({t,source,selected,focus,wave,en:english(),availability:joint.availability(t)})
 joint.render()
 if(state.mode==='trace'){
   const half=state.cycles*.5/source.frequency
   const center=bounds(state.center,half,YEAR-half)
   if(Math.abs(state.t-center)>half+1e-7)state.center=t
 }
 const needed=jobKey(state),ok=needed===frame?.key
 $('download').disabled=!ok
 $('pending').hidden=ok
 $('graph').style.opacity=ok?'1':'.32'
 root.dataset.ready=String(ok)
 root.dataset.frequency=source.frequency
 root.dataset.epoch=t
 draw()
 if(ok){queue=null;return}
 // Coalesce slider motion. No result can replace a more recent request.
 queue={...state,s:{...state.s}}
 if(!busy)run()
}
function accept(result){
 busy=false
 if(result.key===jobKey(state)){
   frame=result;queue=null;refresh()
 }else if(queue)run()
}
function local(){
 runner?.terminate();runner=null;root.dataset.backend='main'
 const job=queue
 if(!job){busy=false;return}
 setTimeout(()=>accept(compute(job)),0)
}
function run(){
 busy=true
 if(!runner){local();return}
 runner.postMessage(queue)
}
try{
 runner=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'})
 runner.onmessage=e=>accept(e.data)
 runner.onerror=e=>{e.preventDefault();local()}
 root.dataset.backend='worker'
}catch{root.dataset.backend='main'}
function playButton(){
 const play=$('play')
 label('play',animation?'暂停':'播放',animation?'Pause':'Play')
 play.title=play.getAttribute('aria-label')
 play.setAttribute('aria-pressed',String(!!animation))
 play.querySelector('path').setAttribute('d',animation?'M5 4h3v12H5zM12 4h3v12h-3z':'M6 4l9 6-9 6z')
}
function halt(){
 if(!animation)return
 cancelAnimationFrame(animation);animation=0;playButton()
}
function tick(now){
 if(!animation)return
 if(now-lastTick>=40&&!busy){
   const d=Math.min(1,(now-lastTick)/1000)
   state.t=Math.min(YEAR,state.t+d*state.speed)
   lastTick=now
   refresh()
   if(state.t>=YEAR){halt();save();return}
 }
 animation=requestAnimationFrame(tick)
}
$('play').onclick=()=>{
 if(animation){halt();save();return}
 if(state.t===YEAR)state.t=0
 lastTick=performance.now();animation=requestAnimationFrame(tick);playButton()
}
function moveTime(v,recenter=true){
 halt();state.t=bounds(v,0,YEAR)
 if(recenter)state.center=state.t
 refresh()
}
$('year').oninput=e=>moveTime(e.target.valueAsNumber)
$('year').onchange=save
$('day').onchange=e=>{
 const day=Math.round(bounds(e.target.valueAsNumber||0,0,365))
 e.target.value=day
 moveTime(day*DAY+(state.t%DAY));save()
}
$('day').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
$('prev').onclick=()=>{moveTime(state.t-DAY);save()}
$('next').onclick=()=>{moveTime(state.t+DAY);save()}
$('preset').onchange=e=>{
 halt()
 const pick=templates[e.target.value]
 if(pick)state.s={...pick[0]}
 state.center=state.t;sync();refresh();save()
}
for(const b of $('targets').querySelectorAll('button[data-focus]'))b.onclick=()=>focus(b.dataset.focus)
for(const b of $('modes').querySelectorAll('button[data-mode]'))b.onclick=()=>{
 halt();state.mode=b.dataset.mode;state.center=state.t;sync();refresh();save()
}
for(const k of ['norm','channel','cycles','wave','speed'])$(k).onchange=e=>{
 state[k]=['norm','wave'].includes(k)?e.target.checked:k==='channel'?e.target.value:+e.target.value
 if(k==='cycles')state.center=state.t
 sync();refresh();save()
}
$('reset').onclick=()=>{halt();state=fresh();joint.reset();sync();refresh();scene.reset();save()}
$('home').onclick=()=>scene.reset()
$('share').onclick=async()=>{
 halt();save()
 try{await navigator.clipboard.writeText(link());message(tr('已复制波源、时刻、观测计划和通道的链接。','Link copied with the current source, time, schedule and channel.'))}
 catch{message(link())}
}
$('download').onclick=()=>{
 halt();save()
 if(!frame||frame.key!==jobKey(state))return
 const url=URL.createObjectURL(new Blob([csv(state,frame)],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url;a.download='GWLab-'+state.mode+'-'+Math.round(state.t)+'s.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}
gestures($('graph'),(ratio,step)=>{
 if(!frame||frame.key!==jobKey(state))return
 halt()
 const axis=frame.x
 const j=ratio===null?cursorIndex(state,axis)+step:Math.round(ratio*(axis.length-1))
 const v=axis[bounds(j,0,axis.length-1)]
 if(state.mode==='scan'){state.s.frequency=v;sync();refresh()}
 else moveTime(v,false)
 saveSoon()
})
window.addEventListener('gw-language',translate)
window.addEventListener('pagehide',()=>{halt();save()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){halt();save()}})
new ResizeObserver(()=>draw()).observe($('graph'))
translate()
