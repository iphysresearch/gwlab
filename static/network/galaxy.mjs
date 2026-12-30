import {IDS,DAY} from './model.mjs'
import {angularGrid,chooseNodes,annotate} from './bands34.mjs'
import {catalog,sources,sourceFor} from './population33.mjs'
import {createGlobe} from './globe32.mjs'
import {fmt} from './sky-charts.mjs'
import {closest,density,track,vec} from './galaxy-geometry.mjs'
import {steps,periods,years,clamp,read,params,limits,manual,seriesCSV,matrixCSV,catalogCSV,cadenceCSV,selectWindow} from './galaxy-io.mjs'
import {overlay,rings,lens,plot,toIndex,catalogMap,aqua,gold,sim,em,tones,pairs,modes} from './galaxy-charts.mjs'

const $=id=>document.getElementById(id),root=$('galaxy')
const en=()=>window.GWEnglish.lang==='en',tr=(z,e)=>en()?e:z
const name=id=>({
 taiji:tr('太极','Taiji'),lisa:'LISA',tianqin:tr('天琴','TianQin'),
 network:tr('完整相关','Full covariance'),independent:tr('星座间独立','No cross-terms'),
 isotropic:tr('各向同性独立','Isotropic, independent'),clean:tr('仅仪器','Instrument only')
})[id]
const reason=key=>({
 weak:'SNR < 8',off:tr('无有效观测','No exposure'),short:tr('不足一天','Under 1 d'),
 broad:tr('长半轴 > 30°','Semi-major axis > 30°'),singular:tr('参数退化','Degenerate'),null:tr('传递零点','Response null')
})[key]||''
const number=(v,p=2)=>+v.toFixed(p)
const emLabel=()=>tr('电磁观测双星','EM binary')
const simLabel=()=>tr('合成双星','Synthetic binary')
const channel=i=>name(IDS[i>>1])+' '+(i%2?'E':'A')
const stars=catalog.map(q=>({...q,v:vec(q.lon,q.lat)})).sort((a,b)=>(a.kind==='verification')-(b.kind==='verification'))
const grid=density(stars)
const fixed=[...root.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
const listById=new Map(stars.map(q=>[q.id,q]))
const globe=createGlobe($('sphere'),{overlay,onPick(lon,lat){
 const hit=closest(stars,lon,lat)
 if(hit)choose(hit.id)
 else note(tr('附近 6° 内没有目录源。可拖动天球或在下方目录选源。','No catalog entry within 6°. Rotate the sphere or choose a catalog row.'))
}})
let a=read(new URL(location.href).searchParams),run,worker,task=0,wait,playing=0
let shown=[],page=0,focus=[0,2],failed=false
const options=(id,values,current,label)=>{
 $(id).replaceChildren(...values.map(v=>new Option(label(v),v)))
 $(id).value=current
}
function note(t){$('notice').hidden=!t;$('notice').textContent=t}
function legend(id,labels,palette){
 $(id).replaceChildren(...labels.map((txt,i)=>{
   const el=document.createElement('span')
   el.style.setProperty('--tone',palette[i]);el.textContent=txt
   return el
 }))
}
function sync(save=true){
 $('posteriorLink').href='./bayes.html?'+params(a)
 $('atlas').href='./sky.html?'+params(a,true)
 if(save){
   const u=new URL(location.href)
   u.search=params(a);history.replaceState(null,'',u)
 }
}
function names(){
 $('angular').value=a.settings.angular
 const items=catalog.filter(q=>q.kind==='verification').map(p=>p.id)
 if(listById.get(a.id)?.kind==='synthetic')items.unshift(a.id)
 items.push('custom')
 options('target',items,a.id,k=>listById.get(k)?.name||tr('自定义双星','Custom binary'))
 options('mode',modes,a.mode,name)
 options('against',modes.filter(k=>k!==a.mode),a.against,name)
 options('fg',years,a.settings.foreground,v=>v?v+tr(' 年残余',' yr residual'):tr('关闭','Off'))
 options('days',periods,a.plan.days,v=>v+tr(' 天',' d'))
 $('seasons').checked=a.plan.seasonal
 $('start').max=Math.floor(365.25-a.plan.days);$('start').value=a.plan.start/DAY
 $('focusSpan').value=a.window
 $('autoscale').checked=a.auto
 $('tick').max=steps;$('tick').value=a.index
 $('search').placeholder=tr('搜索双星名称','Search by name')
 for(const [id,z,e] of [
   ['family','样本类型','Source type'],['search','搜索源名','Search binaries'],['speed','播放速度','Playback rate'],['tick','累计观测天数','Elapsed observing days'],
   ['sphere','旋转天球，点击选择目录源，Home 对准波源','Rotate the sphere, click to select a binary or press Home to recenter'],
   ['allSky','目录源黄道坐标图，下方列表可选源','Catalog in ecliptic coordinates. Select in the list below.'],
   ['history','累计信噪比与定位面积','Cumulative SNR and sky area'],['pair','星座间相干系数','Inter-constellation coherence'],['power','前景功率变化','Foreground modulation']
 ])$(id).setAttribute('aria-label',tr(z,e))
 for(const id of ['history','pair','power']){
   $(id).setAttribute('aria-valuemin',0);$(id).setAttribute('aria-valuemax',a.plan.days)
 }
 $('matrixMode').textContent=name('network')
 $('matrixCaption').textContent=tr('T、L、Q 对应太极、LISA、天琴。选格查看相位。相位采用去除公共 TDI 因子的等效通道约定。','T, L, Q denote Taiji, LISA and TianQin. Select a cell for phase in the reduced channel convention, with common TDI factors removed.')
 legend('catKey',[emLabel(),simLabel(),tr('当前波源','Selected')],[em,sim,aqua])
 legend('key',[name(a.mode),name(a.against)],[aqua,gold])
 legend('keysMod',IDS.map(name),tones)
 legend('keysPairs',[[0,1],[0,2],[1,2]].map(([i,j])=>name(IDS[i])+'–'+name(IDS[j])),pairs)
 $('catNote').textContent=tr('黄经向左增加。点击标记可选源，十字标出观测目标。天球底色是合成样本的平滑计数，仅供辨向。','Longitude increases to the left. Select a marker to observe it. The cross marks the current source. Sphere shading shows smoothed synthetic counts for orientation.')
}
function instruments(){
 $('stationRows').replaceChildren();$('detectors').replaceChildren()
 for(const [i,id] of IDS.entries()){
   const label=document.createElement('label')
   label.style.setProperty('--tone',tones[i])
   const box=document.createElement('input')
   Object.assign(box,{id:'include-'+id,type:'checkbox',checked:a.plan.selected.includes(id)})
   label.append(box,name(id));$('detectors').append(label)
   box.onchange=()=>{
     const selected=IDS.filter(k=>$('include-'+k).checked)
     if(!selected.length){box.checked=true;note(tr('请至少保留一座星座。','Keep at least one constellation.'));return}
     a.plan.selected=selected;compute()
   }
   const row=$('stationRows').insertRow()
   row.style.setProperty('--tone',tones[i]);row.insertCell().textContent=name(id)
   const duty=document.createElement('input')
   Object.assign(duty,{type:'number',min:0,max:100,id:'duty-'+id,value:Math.round(100*a.plan.duty[id])})
   duty.setAttribute('aria-label',name(id)+tr(' 占空比',' duty'))
   row.insertCell().append(duty,'%')
   for(let j=0;j<3;j++)row.insertCell()
   duty.onchange=()=>{
     duty.value=duty.value?clamp(Math.round(+duty.value),0,100):Math.round(100*a.plan.duty[id])
     a.plan.duty[id]=+duty.value/100;compute()
   }
 }
 const net=$('stationRows').insertRow()
 net.insertCell().colSpan=2
 for(let j=0;j<3;j++)net.insertCell()
}
function source(){
 const x=listById.get(a.id)
 $('sourceName').textContent=x?.name||tr('自定义双星','Custom binary')
 $('origin').textContent=x?x.kind==='verification'?emLabel():simLabel():tr('单频模拟','Monochromatic')
 $('origin').style.color=x?.kind==='synthetic'?sim:gold
 $('edit').hidden=!x
 $('parameters').replaceChildren()
 for(const [k,z,e,u,l,h,scale] of limits){
   const label=document.createElement('label')
   label.append(tr(z,e)+' / '+u)
   const field=document.createElement(x?'output':'input')
   field.id='src-'+k
   if(x)field.textContent=fmt(a.s[k]*scale)
   else{
     Object.assign(field,{type:'number',step:'any',min:l,max:h,value:+(a.s[k]*scale).toPrecision(8)})
     field.onchange=()=>{
       field.value=field.value?clamp(+field.value,l,h):a.s[k]*scale
       a.s[k]=+field.value/scale;compute()
     }
   }
   label.append(field);$('parameters').append(label)
 }
 $('reference').hidden=!x
 $('position').hidden=x?.positionSource!=='kilic'
 if(x){
   const source=sources[x.source]
   $('reference').href=source.url;$('reference').textContent=source.title+' ↗'
   $('provenance').textContent=fmt(x.m1)+' + '+fmt(x.m2)+' M☉ · '+fmt(x.distance)+(x.distanceError?' ± '+fmt(x.distanceError):'')+' kpc · '+tr('轨道周期 ','Orbital period ')+fmt(x.period)+' s'+
     (x.kind==='verification'?tr('。h₀ 为推算值，ψ 和初相位假设为 0°。','. Derived h₀, assuming ψ and initial phase of 0°.'):tr('。来自 CEb60 合成星系。','. Simulated CEb60 system.'))
 }else $('provenance').textContent=tr('参数可编辑。按圆轨道、固定频率和应变预报，初相位不影响累计预测。','Editable constant-frequency, fixed-strain circular source. The initial phase does not affect the cumulative forecast.')
}
function choose(id,scroll=false){
 const s=id==='custom'?{...manual}:sourceFor(id)
 if(!s){note(tr('源参数超过模型范围。','Source outside the model domain.'));return}
 a.id=id;a.s=s
 names();source();compute();table()
 if(scroll){
   history.replaceState(null,'',location.pathname+location.search)
   $('observatory').scrollIntoView({block:'start'})
 }
}
function pageMap(){catalogMap($('allSky'),shown,a.s)}
function table(){
 const limit=8,total=Math.ceil(shown.length/limit)
 page=clamp(page,0,Math.max(0,total-1))
 $('sourceList').replaceChildren()
 for(const x of shown.slice(page*limit,(page+1)*limit)){
   const row=$('sourceList').insertRow(),btn=document.createElement('button')
   row.setAttribute('aria-current',String(a.id===x.id))
   row.style.setProperty('--tone',x.kind==='synthetic'?sim:em)
   Object.assign(btn,{className:'link',textContent:x.name,disabled:!x.selectable})
   btn.dataset.id=x.id
   btn.onclick=()=>choose(x.id,true)
   row.insertCell().append(btn)
   for(const v of [1e3*x.frequency,x.amplitude,x.distance])row.insertCell().textContent=fmt(v)
 }
 $('prev').disabled=page===0;$('next').disabled=page+1>=total
 $('saveCatalog').disabled=!total
 $('page').textContent=total?(page+1)+' / '+total:tr('无匹配结果','No results')
 const count=catalog.filter(x=>x.kind==='verification').length
 $('count').textContent=count+tr(' 个电磁观测样本',' EM systems')+' · '+(catalog.length-count)+tr(' 个合成样本',' synthetic systems')+' · '+tr('显示 ','Showing ')+shown.length
 pageMap()
}
function filter(reset=true){
 if(reset)page=0
 const q=$('search').value.trim().toLowerCase(),kind=$('family').value,sort=$('sort').value
 shown=catalog.map(x=>listById.get(x.id)).filter(x=>(kind==='all'||kind===x.kind)&&(x.name+' '+x.id).toLowerCase().includes(q))
 if(sort!=='catalog')shown.sort((u,v)=>(v[sort]-u[sort])*(sort==='distance'?-1:1))
 table()
}
const hue=v=>{
 const stops=[[14,40,61],[21,89,120],[34,156,167],[122,230,200],[250,213,122]]
 const t=clamp(v,0,1)*4,i=Math.min(3,Math.floor(t))
 return 'rgb('+stops[i].map((q,k)=>Math.round(q+(stops[i+1][k]-q)*(t-i)))+')'
}
const abbr=i=>['T','L','Q'][i>>1]+(i%2?'E':'A')
function buildMatrix(){
 const cells=$('coeff')
 cells.replaceChildren()
 const head=i=>{
   const span=document.createElement('span')
   if(i>=0){span.style.color=tones[i>>1];span.textContent=abbr(i);span.title=channel(i)}
   cells.append(span)
 }
 for(let k=-1;k<6;k++)head(k)
 for(let i=0;i<6;i++){
   head(i)
   for(let j=0;j<6;j++){
     const b=document.createElement('button')
     b.id='m'+i+j
     b.onclick=()=>{focus=[i,j];matrix()}
     cells.append(b)
   }
 }
 $('matrixLegend').querySelector('i').style.background='linear-gradient(to right,'+[0,.25,.5,.75,1].map(hue).join(',')+')'
}
function matrix(){
 if(!run)return
 const f=run.frames[a.index],[u,v]=focus
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
   const b=$('m'+i+j),val=f.corr[i][j]
   b.style.setProperty('--tone',hue(val));b.style.setProperty('--text',val>=.48?'#031526':'#eefaff')
   b.textContent=val===0?'0':val<.001?'<.001':val.toFixed(3)
   b.title=channel(i)+' × '+channel(j)+' · '+fmt(val)
   b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(u===i&&v===j))
 }
 const phase=f.corrPhase[u][v]
 $('cell').textContent=channel(u)+' × '+channel(v)+'   |γ| '+fmt(f.corr[u][v])+' · '+tr('相位 ','Phase ')+(phase==null?'—':number(phase*180/Math.PI,2)+'°')
 $('dateNoise').textContent=tr('轨道日 ','Orbit day ')+number(f.t/DAY)
 const gain=f.correlations
 $('foregroundNote').textContent=tr('下图固定显示完整相关模型，假定六通道均在线。瞬时最大 |γ| ','Full covariance with all six channels available. Peak inter-constellation |γ| ')+fmt(Math.max(...gain))
}
function station(){
 const f=run.frames[a.index],d=f[a.mode]
 for(const [i,k] of [...IDS,a.mode].entries()){
   const row=$('stationRows').rows[i],v=f[k]
   row.dataset.status=v.status
   if(i===3)row.cells[0].textContent=name(k)
   else row.dataset.live=String(f.active[i])
   for(const [j,key] of ['live','snr','area'].entries()){
     const cell=row.cells[row.cells.length-3+j]
     cell.dataset.value=v[key]??'';cell.textContent=fmt(v[key])
     cell.title=key==='area'?reason(v.status):''
   }
 }
 const online=IDS.filter((k,i)=>f.active[i]).map(name).join(' + ')
 $('schedule').textContent=tr('当前参与 ','Active now ')+(online||tr('无','None'))+
  tr('。单站列始终按各向异性前景单独计算，联合有效天数为探测器日之和。','. Single detectors use the anisotropic model. Network exposure sums detector-days.')
 $('epoch').textContent=tr('第 ','Day ')+number(f.day)+tr(' 天','')
 $('span').textContent='/ '+a.plan.days+' d'
 $('area').textContent=fmt(d.area)
 $('axes').textContent=d.area?tr('半轴 ','Semi-axes ')+fmt(d.major)+'° × '+fmt(d.minor)+'° · '+number(d.angle,1)+'°':reason(d.status)
 $('scaleHint').textContent=d.area?(a.auto?tr('自动缩放','Auto scale'):tr('固定刻度','Fixed scale'))+tr(' · 长轴角从东向北量起',' · Angle from east towards north'):tr('没有可靠的局部定位区域。','No reliable local region.')
 $('score').textContent='SNR  '+fmt(d.snr)
 $('compare').textContent=tr('对照 ','Reference ')+fmt(f[a.against].snr)+' · '+fmt(f[a.against].area)+' deg²'
 const first=run.frames.find(x=>x[a.mode].status==='ok')
 $('readout').textContent=(first?tr('首个有效定位采样点在第 ','First usable sky ellipse at day ')+number(first.day)+tr(' 天。','. '):tr('整个时段无有效定位椭圆。','No usable sky ellipse in this interval. '))+
  (d.area&&first?tr('与该点相比，当前面积为 ','Current area relative to that sample ')+fmt(d.area/first[a.mode].area*100)+'% · ':'')+
  tr('虚线为较早轮廓，点击曲线可跳转时刻。','Dashed ellipses show earlier times. Select any point on the plots.')
 const messages=[]
 if(run.info.warnings.includes('low'))messages.push(tr('天琴在 1 mHz 以下使用外推噪声。','TianQin noise below 1 mHz is extrapolated.'))
 if(run.info.warnings.includes('null'))messages.push(tr('已排除传递零点附近的通道。','Channels near a transfer null are excluded.'))
 if(run.info.warnings.includes('condition'))messages.push(tr('协方差条件数上界较高。','The covariance condition bound is high.'))
 if(a.settings.foreground&&a.id!=='custom'&&Math.max(...run.frames.map(t=>Math.max(...t.correlations)))<.001)messages.push(tr('该频率的前景相关很弱。可选自定义双星查看 1.4 mHz 示例。','Weak foreground correlations at this frequency. Select Custom binary to explore 1.4 mHz.'))
 if(IDS.some(k=>a.settings.oms[k]!==1||a.settings.acc[k]!==1))messages.push(tr('已沿用全天图的仪器噪声倍率。','Using instrument noise scales from the all-sky map.'))
 $('warning').textContent=messages.join(' ');$('warning').hidden=!messages.length
 Object.assign(root.dataset,{day:String(f.day),mode:a.mode,source:a.id,index:String(a.index),area:d.area??'',snr:d.snr??'',status:d.status})
}
function graphs(){
 if(!run)return
 const {frames}=run,j=a.index
 const history=[a.mode,a.against],colors=[aqua,gold]
 plot($('history'),frames,j,[
   {title:tr('定位面积 · 对数','Sky area · log'),unit:'deg²',log:true,colors,values:history.map(m=>frames.map(f=>f[m].area))},
   {title:tr('信噪比','Signal-to-noise ratio'),unit:'SNR',colors,values:history.map(m=>frames.map(f=>f[m].snr))}
 ],en())
 const [from,to]=selectWindow(a,run),dense=run.highCadence
 const samples=dense.time.slice(from,to+1).map(day=>({day}))
 const cursor=j*(dense.time.length-1)/steps-from
 for(const [id,key,palette] of [['power','modulation',tones],['pair','correlations',pairs]]){
   const seq=frames[j][key]
   plot($(id),samples,cursor,[{title:seq.map(x=>fmt(x)).join('   /   '),unit:id==='power'?'×':'|γ|',colors:palette,values:IDS.map((_,i)=>dense[key].slice(from,to+1).map(v=>v[i]))}],en())
 }
 $('hoverTime').textContent=tr('瞬时采样间隔 ','Instantaneous cadence ')+fmt(dense.time[1]*24)+' h · '+tr('点击选择最近的累计帧','Click to select the nearest cumulative frame')
 for(const id of ['history','power','pair'])$(id).setAttribute('aria-valuenow',number(frames[j].day,4))
 const series=track(frames,j,a.mode)
 const arcs=rings(a.s,series)
 globe.update({grid,stars,rings:arcs,en:en(),lon:a.s.lon,lat:a.s.lat})
 lens($('lens'),series,a.auto,reason(frames[j][a.mode].status),en())
}
function draw(){
 if(!run)return
 $('tick').value=a.index
 station();graphs();matrix()
}
function labelPlay(){$('play').textContent=playing?tr('暂停','Pause'):tr('播放','Play')}
function halt(){clearInterval(playing);playing=0;labelPlay()}
function seek(v,save=true){
 if(!run)return
 a.index=clamp(Math.round(v),0,steps)
 draw()
 if(save)sync()
}
function start(){
 if(!run)return
 if(playing){halt();sync();return}
 if(a.index===steps)seek(0,false)
 playing=setInterval(()=>{
   seek(a.index+1,false)
   if(a.index===steps){halt();sync()}
 },130/+$('speed').value)
 labelPlay()
}
function busy(active){
 for(const k of ['saveMatrix','saveNoise','save','play','tick'])$(k).disabled=active
 $('load').hidden=!active;root.dataset.ready=String(!active)
}
function compute(save=true){
 halt();note('');clearTimeout(wait)
 worker?.terminate();worker=null
 const id=++task
 bands.render(a)
 const payload={s:{...a.s},plan:a.plan,settings:a.settings}
 run=null;failed=false
 busy(true);sync(save)
 globe.update({grid,stars,rings:[],en:en(),lon:a.s.lon,lat:a.s.lat})
 for(const k of ['history','power','pair','lens']){
   const c=$(k);c.getContext('2d').clearRect(0,0,c.width,c.height)
 }
 for(const k of ['epoch','readout','score','compare','area','axes','scaleHint','warning','cell','schedule','foregroundNote','dateNoise'])$(k).textContent='—'
 for(const row of $('stationRows').rows)for(const c of [...row.cells].slice(-3))c.textContent='—'
 for(const b of $('coeff').querySelectorAll('button')){b.textContent='·';b.style.setProperty('--tone','#102b3f')}
 function accept(data,backend){
   if(id!==task)return
   worker?.terminate();worker=null
   run=data;root.dataset.backend=backend
   draw();busy(false)
 }
 async function fallback(){
   if(id!==task)return
   worker?.terminate();worker=null
   try{
     const {evolution}=await import('./covariance33.mjs')
     if(id===task)accept(evolution(payload.s,payload.plan,payload.settings,chooseNodes(payload.s,payload.settings)),'main')
   }catch(e){
     if(id!==task)return
     failed=true;$('load').hidden=true
     note(tr('无法计算，重置或修改参数后重试。','Computation failed. Reset or edit the inputs to retry.'))
     console.error(e)
   }
 }
 wait=setTimeout(()=>{
   if(!globalThis.Worker){fallback();return}
   try{
     worker=new Worker(new URL('./galaxy-worker.mjs',import.meta.url),{type:'module'})
     worker.onmessage=e=>e.data.error?fallback():accept(e.data.data,'worker')
     worker.onerror=e=>{e.preventDefault();fallback()}
     worker.postMessage(payload)
   }catch{fallback()}
 },65)
}
function localize(){
 document.title=tr('银河系双星定位','Galactic binary localization')+' · GWLab'
 for(const [el,z] of fixed)el.textContent=tr(z,el.dataset.en)
 bands.render(a);names();instruments();source();buildMatrix();filter(false);draw();labelPlay()
 if(failed)note(tr('无法计算，请重置。','Computation failed. Please reset.'))
 else note('')
}
function exportFile(key,text){
 if(key!=='DWD'&&key!=='bands')text=annotate(text,a.settings.angular)
 const el=document.createElement('a'),blob=new Blob([text],{type:'text/csv;charset=utf-8'})
 el.href=URL.createObjectURL(blob);el.download='GWLab-'+key+'.csv';el.click()
 setTimeout(()=>URL.revokeObjectURL(el.href),3000)
}
const bands=angularGrid($,tr,(f,yr)=>{
 a.id='custom';a.s={...a.s,frequency:f};a.settings.foreground=yr;a.settings.angular='evolving'
 if(a.mode==='clean'||a.mode==='isotropic')a.mode='network'
 if(a.against===a.mode)a.against='independent'
 localize();compute()
},exportFile)
$('angular').onchange=e=>{a.settings.angular=e.target.value;compute()}
$('save').onclick=()=>{if(run)exportFile(a.id+'-evolution',seriesCSV(a,run.frames))}
$('saveNoise').onclick=()=>{if(run)exportFile(a.id+'-modulation',cadenceCSV(a,run.highCadence))}
$('focusSpan').onchange=e=>{a.window=+e.target.value;graphs();sync()}
$('saveMatrix').onclick=()=>{if(run)exportFile(a.id+'-coherence',matrixCSV(a,run.frames))}
$('saveCatalog').onclick=()=>exportFile('DWD',catalogCSV(shown))
$('center').onclick=()=>globe.reset()
$('target').onchange=e=>choose(e.target.value)
$('edit').onclick=()=>{a.id='custom';names();source();table();draw();sync()}
$('play').onclick=start
$('speed').onchange=()=>{if(playing){halt();start()}}
$('tick').oninput=e=>{halt();seek(+e.target.value)}
$('fg').onchange=e=>{a.settings.foreground=+e.target.value;compute()}
$('days').onchange=$('start').onchange=()=>{
 a.plan.days=+$('days').value
 $('start').max=Math.floor(365.25-a.plan.days)
 $('start').value=Math.round(clamp(+$('start').value,0,+$('start').max))
 a.plan.start=+$('start').value*DAY
 compute()
}
$('seasons').onchange=e=>{a.plan.seasonal=e.target.checked;compute()}
$('mode').onchange=e=>{
 const prev=a.mode
 a.mode=e.target.value
 if(a.mode===a.against)a.against=prev
 names();draw();sync()
}
$('against').onchange=e=>{a.against=e.target.value;names();draw();sync()}
$('autoscale').onchange=e=>{a.auto=e.target.checked;draw();sync()}
$('reset').onclick=()=>{
 a=read(new URLSearchParams());focus=[0,2];page=0
 $('search').value='';$('sort').value='catalog';$('family').value='all';$('speed').value=1
 localize();compute();globe.reset()
}
$('share').onclick=async()=>{
 const u=new URL(location.href);u.search=params(a)
 try{await navigator.clipboard.writeText(u.href);note(tr('已复制波源、模型与当前观测时刻的链接。','Copied the source, model and observing time.'))}
 catch{note(u.href)}
}
for(const k of ['family','sort'])$(k).onchange=()=>filter()
$('search').oninput=()=>filter()
$('prev').onclick=()=>{page--;table()};$('next').onclick=()=>{page++;table()}
$('allSky').onclick=e=>{
 let dist=14,target
 for(const x of shown){
   const d=Math.hypot(x.px-e.offsetX,x.py-e.offsetY)
   if(d<dist){dist=d;target=x}
 }
 if(target)choose(target.id,true)
}
for(const id of ['history','power','pair']){
 const c=$(id)
 function sampleAt(e){
   const [start,end]=selectWindow(a,run)
   return start+toIndex(c,e.clientX,end-start)
 }
 const scrub=e=>{
   if(!run)return
   halt()
   const n=run.highCadence.time.length-1
   seek(id==='history'?toIndex(c,e.clientX,steps):Math.round(sampleAt(e)*steps/n))
 }
 c.onpointerdown=e=>{if(e.button===0){c.setPointerCapture(e.pointerId);scrub(e)}}
 c.onpointermove=e=>{
   if(!run)return
   if(c.hasPointerCapture(e.pointerId)&&(!a.window||id==='history'))scrub(e)
   else if(id!=='history'){
     const i=sampleAt(e),q=run.highCadence
     $('hoverTime').textContent=tr('第 ','Day ')+number(q.time[i],3)+tr(' 天','')+(id==='power'?' · × ':' · |γ| ')+q[id==='power'?'modulation':'correlations'][i].map(fmt).join(' / ')
   }
 }
 if(id!=='history')c.onpointerleave=()=>{if(run)graphs()}
 c.onkeydown=e=>{
   const jump={ArrowLeft:a.index-1,ArrowRight:a.index+1,ArrowUp:a.index+1,ArrowDown:a.index-1,Home:0,End:steps}[e.key]
   if(jump!=null){e.preventDefault();halt();seek(jump)}
 }
}
window.addEventListener('gw-language',localize)
window.addEventListener('pagehide',()=>{halt();worker?.terminate()})
window.addEventListener('pageshow',e=>{if(e.persisted&&!run)compute(false)})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){halt();sync()}})
const observer=new ResizeObserver(()=>{graphs();pageMap()})
for(const k of ['history','power','pair','lens','allSky'])observer.observe($(k))
localize();compute(false)
