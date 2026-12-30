import {IDS,DAY,defaults} from './model.mjs'
import {colors,sci} from './chart.mjs'
import {createSurvey,presets,budget} from './science32.mjs'
import {createGlobe} from './globe32.mjs'
import {buildGrid,mapCSV,metrics,layers} from './atlas32.mjs'
import {map,legend,spectra,plotNoise,noiseCSV,clickFreq,clickMap,fmt,fgColor} from './sky-charts.mjs'
import {calculate} from './sky-run.mjs'

const $=id=>document.getElementById(id),root=$('sky')
const english=()=>window.GWEnglish.lang==='en',tr=(z,e)=>english()?e:z
const name=id=>({taiji:tr('太极','Taiji'),lisa:'LISA',tianqin:tr('天琴','TianQin'),network:tr('联合网络','Network')})[id]
const periods=[1,7,30,90,180,270,365.25],foregrounds=[0,.5,1,2,4]
const factors=f=>Object.fromEntries(IDS.map(id=>[id,f(id)]))
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const round=(x,p=6)=>+x.toFixed(p)
const params=[
 ['frequency','参考频率 f₂','Frequency f₂',.1,100,.001,1000,'mHz'],
 ['amplitude','参考应变 h₀','Strain h₀',.01,10,.01,1e21,'×10⁻²¹'],
 ['inclination','倾角 ι','Inclination ι',0,180,1,1,'°'],
 ['psi','偏振角 ψ','Polarization ψ',0,180,1,1,'°'],
 ['mass','红移啁啾质量','Redshifted ℳ',.1,1000,.1,1,'M☉','chirp'],
 ['ecc','偏心率 e','Eccentricity e',0,.35,.001,1,'','eccentric']
]
const globe=createGlobe($('sphere'),{onPick:pick})
const fixed=[...root.querySelectorAll('[data-en]')].map(el=>[el,el.textContent])
let job,s,plan,o,metric,layer,grid,packed,survey,baseline,data,rows,gain,done=0,timer,cancel
function restore(p){
 const choice=(key,values,f)=>values.find(v=>String(v)===p.get(key))??f
 const num=(k,d,l,h)=>p.get(k)?.trim()&&Number.isFinite(+p.get(k))?clamp(+p.get(k),l,h):d
 const kind=choice('kind',Object.keys(presets),'tone'),selected=IDS.filter(id=>p.get('include')?.split(',').includes(id))
 const days=choice('days',periods,365.25)
 plan={days,start:Math.round(num('start',0,0,Math.floor(365.25-days)))*DAY,seasonal:p.get('season')!=='0',
   duty:factors(id=>Math.round(num('up_'+id,100,0,100))/100),selected:selected.length?selected:[...IDS]}
 s={...defaults,lon:num('lon',120,0,360),lat:num('lat',30,-90,90),phase:num('phase',0,0,360)}
 o={kind,foreground:choice('fg',foregrounds,0),mass:26,ecc:.25,
   oms:factors(id=>num('oms_'+id,1,.25,4)),acc:factors(id=>num('acc_'+id,1,.25,4))}
 for(const [k,,,l,h,,scale] of params){
   const a=k in s?s:o
   a[k]=num(k,presets[kind][k]??a[k],l/scale,h/scale)
 }
 job={nx:choice('nx',[36,72,108],72),s,plan,options:o}
 metric=choice('metric',metrics,'snr');layer=choice('layer',layers,'network')
}
function url(orbit=false){
 const u=new URL(location.href)
 if(orbit){u.pathname=u.pathname.replace(/sky\.html$/,'');u.hash='orbits'}
 const args={...s,days:plan.days,start:plan.start/DAY,season:+plan.seasonal,include:plan.selected.join(','),
   metric,layer,nx:job.nx,kind:o.kind,fg:o.foreground,mass:o.mass,ecc:o.ecc}
 if(orbit)Object.assign(args,{t:plan.start,center:plan.start,from:'atlas'})
 for(const id of IDS)Object.assign(args,{['up_'+id]:Math.round(100*plan.duty[id]),['oms_'+id]:o.oms[id],['acc_'+id]:o.acc[id]})
 for(const [k,v] of Object.entries(args))u.searchParams.set(k,v)
 return u.href
}
function sync(save=true){
 $('orbitLink').href=url(true)
 const galaxy=new URL('./galaxy.html',location.href)
 galaxy.search=new URL(url()).search
 const p=galaxy.searchParams
 p.set('source',p.get('binary')||'custom');p.set('returned','1')
 p.set('mode',p.get('skyMode')||'network');p.delete('skyMode')
 for(const k of ['binary','kind','layer','nx','metric','mass','ecc'])p.delete(k)
 $('galaxyLink').href=galaxy.href
 $('galaxyLink').textContent=o.kind==='tone'?tr('银河系双星定位 ↗','Galactic binaries ↗'):tr('按 f₂ 查看单频定位 ↗','Tone localization at f₂ ↗')
 if(save)history.replaceState(null,'',url())
}
function note(text){
 $('message').hidden=!text
 $('message').textContent=text
}
function options(id,list,value,label){
 $(id).replaceChildren(...list.map(v=>new Option(label(v),v)))
 $(id).value=value
}
function adjust(){
 $('sliders').innerHTML=''
 for(const [k,z,e,l,h,step,scale,unit,kind] of params){
   if(kind&&o.kind!==kind)continue
   const label=tr(z,e),a=k in s?s:o,v=round(a[k]*scale)
   const row=document.createElement('div')
   row.className='adjust'
   row.innerHTML='<label for="'+k+'">'+label+'</label><input type="range" id="bar-'+k+'" aria-label="'+label+'"><input type="number" id="'+k+'"><small>'+unit+'</small>'
   $('sliders').append(row)
   const box=$(k),bar=$('bar-'+k)
   for(const el of [box,bar])Object.assign(el,{min:l,max:h,step:el===bar?step:'any',value:v})
   function set(el){
     const next=el.value?clamp(+el.value,l,h):a[k]*scale
     box.value=bar.value=round(next)
     a[k]=+box.value/scale
     recalc()
   }
   bar.oninput=()=>set(bar);box.onchange=()=>set(box)
 }
}
function bindDetectors(){
 $('units').replaceChildren();$('noiseUnits').replaceChildren()
 for(const id of IDS){
   const row=$('units').insertRow()
   row.style.setProperty('--tone',colors[id])
   row.innerHTML='<td><label><input id="inc-'+id+'" type="checkbox">'+name(id)+'</label></td><td><input id="duty-'+id+'" aria-label="'+name(id)+' '+tr('占空比','duty')+'" type="number" min="0" max="100">%</td><td></td><td></td><td></td>'
   const inc=$('inc-'+id),duty=$('duty-'+id)
   inc.checked=plan.selected.includes(id)
   inc.onchange=()=>{
     const list=IDS.filter(k=>$('inc-'+k).checked)
     if(!list.length){inc.checked=true;note(tr('至少保留一座星座。','Select at least one constellation.'));return}
     plan.selected=list;recalc()
   }
   duty.value=Math.round(plan.duty[id]*100)
   duty.onchange=()=>{
     duty.value=duty.value?Math.round(clamp(+duty.value,0,100)):Math.round(plan.duty[id]*100)
     plan.duty[id]=+duty.value/100;recalc()
   }
   const noise=$('noiseUnits').insertRow()
   noise.style.setProperty('--tone',colors[id])
   noise.insertCell().textContent=name(id)
   for(const key of ['oms','acc']){
     const box=document.createElement('input')
     Object.assign(box,{type:'number',step:.05,min:.25,max:4,value:o[key][id],id:key+'-'+id})
     box.setAttribute('aria-label',name(id)+' '+(key==='oms'?tr('光程倍率','optical path scale'):tr('加速度倍率','acceleration scale')))
     noise.insertCell().append(box)
     box.onchange=()=>{
       box.value=box.value?round(clamp(+box.value,.25,4)):o[key][id]
       o[key][id]=+box.value;recalc()
     }
   }
   noise.insertCell().id='asd-'+id
 }
}
function language(){
 document.title=tr('全天区探测能力','All-sky observatory')+' · GWLab'
 for(const [el,zh] of fixed)el.textContent=tr(zh,el.dataset.en)
 $('grid').value=job.nx;$('kind').value=o.kind
 $('seasons').checked=plan.seasonal
 $('start').value=plan.start/DAY;$('start').max=Math.floor(365.25-plan.days)
 options('layer',['network',...IDS],layer,name)
 options('days',periods,plan.days,x=>x+tr(' 天',' d'))
 options('foreground',foregrounds,o.foreground,x=>x?x+tr(' 年残余',' yr residual'):tr('仅仪器','Instrument only'))
 $('sphere').setAttribute('aria-label',tr('三维天球，拖动或用方向键旋转，回车选取中心，Home 对准波源，加减键缩放','Celestial sphere. Drag or use arrows to rotate, Enter to select the center, Home to recenter, plus or minus to zoom.'))
 $('skyMap').setAttribute('aria-label',tr('黄道全天图，方向键移动波源','Ecliptic sky map. Use arrow keys to move the source'))
 $('noisePlot').setAttribute('aria-label',tr('双星参考频率 / mHz','Reference frequency in mHz'))
 adjust();bindDetectors()
}
function describe(status){
 const notes={
   weak:['SNR < 8','SNR < 8'],off:['无有效观测','No exposure'],null:['响应零点','Response null'],
   singular:['参数退化','Degenerate'],short:['不足一天','Under 1 d'],broad:['长半轴 > 30°','Semi-major axis > 30°']
 }
 return notes[status]?tr(...notes[status]):''
}
function updateSource(){
 const info=survey.info
 const warnings={
   clipped:['旋近到达 100 mHz 后停止积分。','Integration ends at 100 mHz.'],
   short:['有效时长不足一天，隐藏定位面积。','Localization is suppressed for tracks shorter than one day.'],
   harmonics:['只计入 0.1–100 mHz 内的谐波。','Only harmonics in the 0.1–100 mHz band are included.'],
   null:['部分频点接近响应零点。','Some frequencies approach a response null.'],
   low:['天琴低于 1 mHz 的噪声按设计模型外推。','TianQin noise is extrapolated below 1 mHz.'],
   foreground:['混淆前景按独立噪声近似。','Confusion is approximated as independent noise.']
 }
 $('warnings').textContent=info.warnings.map(k=>tr(...warnings[k])).join(' ')
 $('warnings').hidden=!info.warnings.length
 const range=fmt(1e3*s.frequency)+' → '+fmt(1e3*info.endFrequency)+' mHz · '+fmt(info.durationDays)+' d'
 $('evolution').textContent=o.kind==='tone'?tr('单频近似，振幅固定。改变方向仅改变探测器投影及传播相位。','Fixed frequency and strain. Direction changes the detector projection and arrival phase.'):
 o.kind==='chirp'?range+tr(' · 牛顿阶辐射反作用，h₀ 为初值。',' · Leading-order radiation reaction. Initial strain h₀.'):
 tr('固定偏心率，带内谐波数 ','Fixed eccentricity. In-band harmonics ')+info.harmonics+'/8 · '+tr('f₂ 为轨道频率的两倍。','f₂ is twice the orbital frequency.')
 $('orbitLink').textContent=o.kind==='tone'?tr('轨道与 TDI ↗','Orbits & TDI ↗'):tr('按 f₂ 查看单频 TDI ↗','View single-tone TDI at f₂ ↗')
 $('noiseLink').textContent=tr('噪声与前景','Noise & foreground')+' · '+$('foreground').selectedOptions[0].text+' ↓'
 $('spectraKeys').innerHTML=IDS.map(id=>'<span style="color:'+colors[id]+'">━ '+name(id)+'</span>').join('')+
   (o.foreground?'<span style="color:'+fgColor+'">┄ '+tr('双白矮星残余','Unresolved binaries')+'</span><span>··· '+tr('仅仪器','Instrument only')+'</span>':'')
 $('noiseHint').textContent=tr('点击谱线或使用方向键改变 f₂。实线为全天平均的等效应变幅度谱密度。','Click the plot or use the arrow keys to set f₂. Solid lines show sky-averaged equivalent strain ASD.')
 $('noisePlot').setAttribute('aria-valuenow',round(s.frequency*1e3))
 $('shares').replaceChildren()
 for(const id of IDS){
   const b=budget(id,s.frequency,o)
   $('asd-'+id).textContent=sci(b.asd)
   const fractions=[b.asdOms,b.asdAcc,b.foregroundAsd].map(v=>100*(v/b.asd)**2)
   const el=document.createElement('div')
   el.className='share'
   const labels=Array.from(document.querySelectorAll('.parts span'),k=>k.textContent)
   el.title=fractions.map((v,i)=>labels[i]+' '+round(v,3)+'%').join(' · ')
   el.setAttribute('aria-label',name(id)+' '+el.title)
   el.innerHTML='<span>'+name(id)+'</span><div>'+fractions.map(v=>'<i style="width:'+v+'%"></i>').join('')+'</div><span>'+fractions.map(v=>round(v,1)+'%').join(' / ')+'</span>'
   $('shares').append(el)
 }
}
function point(){
 $('lon').value=round(s.lon,4);$('lat').value=round(s.lat,4)
 data=survey.point(s.lon,s.lat)
 const n=data.network
 gain=Math.max(...plan.selected.map(id=>data[id].snr||0))
 gain=gain?n.snr/gain:null
 for(const [j,id] of layers.entries()){
   const row=id==='network'?$('net'):$('units').rows[j],d=data[id]
   row.dataset.status=d.status
   for(const [i,k] of ['snr','antenna','area'].entries()){
     const cell=row.cells[row.cells.length-3+i]
     cell.dataset.value=d[k]??''
     cell.textContent=fmt(d[k])
     cell.title=(k==='area'&&!d.area?describe(d.status)+' · ':'')+fmt(d.live)+tr(' 探测器日',' detector-days')
   }
 }
 $('result').textContent=tr('相对最优单站','Over best detector')+' ×'+fmt(gain)+' · '+fmt(n.live)+tr(' 探测器日',' detector-days')+
   (n.area?' · '+tr('90% 半轴 ','90% semi-axes ')+fmt(n.major)+'° × '+fmt(n.minor)+'°':' · '+describe(n.status))
 const clean=baseline?baseline.point(s.lon,s.lat).network.snr:n.snr
 $('penalty').textContent=tr('选定方向的联合 SNR ','Network SNR here ')+fmt(clean)+(baseline?' → '+fmt(n.snr)+(clean?'  (−'+round(Math.max(0,1-n.snr/clean)*100,2)+'%)':''):
   tr(' · 选择残余前景，比较相同信号的损失。',' · Select a foreground fit to measure the loss.'))
}
function paint(){
 map($('skyMap'),grid,s.lon,s.lat)
 const chosen=metric==='gain'?'network':layer
 const value=metric==='gain'?gain:data[chosen][metric]
 legend($('scale'),grid,value,english())
 globe.update({lon:s.lon,lat:s.lat,metric,en:english(),grid})
}
function noise(){plotNoise($('noisePlot'),rows,s.frequency,o.foreground)}
function summary(){
 const chosen=metric==='gain'?'network':layer
 const value=metric==='gain'?gain:data[chosen][metric]
 const label={snr:'SNR',area:'Ω₉₀ / deg²',antenna:tr('天线 RMS','Antenna RMS'),gain:tr('联测增益 ×','SNR gain ×')}[metric]
 const rule={
   snr:['预期信噪比，暖色更高。','Expected SNR increases towards warm colors.'],
   area:['局部 Fisher 90% 面积，对数色标，暖色更精确。','Local Fisher 90% area, log scale. Warmer means smaller.'],
   antenna:['参考频率下的非偏振均方根响应，全天归一。','Unpolarized RMS response at f₂, normalized over the sky.'],
   gain:['联合 SNR 与所选星座中最优单站 SNR 之比。','Ratio of network SNR to the best included detector.']
 }
 $('layer').disabled=metric==='gain'
 for(const b of $('metrics').children)b.setAttribute('aria-pressed',String(b.dataset.metric===metric))
 root.dataset.metric=metric;root.dataset.layer=chosen
 $('mapLabel').textContent=name(chosen)+' · '+label+' '+(value==null?describe(data[chosen].status)||'—':fmt(value))
 $('hint').textContent=tr(...rule[metric])+tr(' 金色虚线为银道面，点击选点。',' Dashed gold marks the Galactic plane. Click to select.')
 $('progress').textContent=grid?'λ '+round(s.lon,2)+'° · β '+round(s.lat,2)+'°':tr('计算中 ','Computing ')+Math.floor(done*100)+'%'
 $('coverage').textContent=grid?tr('有效天区 ','Valid sky ')+round(100*grid.valid/grid.values.length,1)+'% · '+grid.values.length+tr(' 点',' samples'):''
 paint()
}
function display(){
 grid=packed?buildGrid(job,packed,metric,layer):null
 root.dataset.ready=String(!!grid);$('exportMap').disabled=!grid
 summary()
}
function recalc(save=true){
 cancel?.();clearTimeout(timer)
 packed=null;done=0
 note('')
 survey=createSurvey(s,plan,{...o,quality:'full'})
 baseline=o.foreground?createSurvey(s,plan,{...o,foreground:0,quality:'full'}):null
 rows=spectra(o)
 updateSource();point();display();noise();sync(save)
 timer=setTimeout(()=>{
   cancel=calculate(job,(t,backend)=>{
     done=t;root.dataset.backend=backend
     $('progress').textContent=tr('计算中 ','Computing ')+Math.floor(t*100)+'%'
   },samples=>{packed=samples;display()},e=>{
     $('progress').textContent=tr('计算失败','Calculation failed');note(e.message)
   })
 },100)
}
function pick(lon,lat){
 s.lon=round((lon%360+360)%360);s.lat=round(clamp(lat,-90,90))
 point();summary();sync()
}
$('skyMap').onclick=e=>{const p=clickMap($('skyMap'),e);if(p)pick(...p)}
$('skyMap').onkeydown=e=>{
 const d={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
 if(!d)return
 e.preventDefault();const step=e.shiftKey?10:1
 pick(s.lon+step*d[0],s.lat+step*d[1])
}
for(const k of ['lon','lat'])$(k).onchange=()=>pick($('lon').value?+$('lon').value:s.lon,$('lat').value?+$('lat').value:s.lat)
$('recenter').onclick=()=>globe.reset()
$('metrics').onclick=e=>{
 if(!e.target.dataset.metric)return
 metric=e.target.dataset.metric;display();sync()
}
$('layer').onchange=()=>{layer=$('layer').value;display();sync()}
$('grid').onchange=()=>{job.nx=+$('grid').value;recalc()}
$('kind').onchange=()=>{
 o.kind=$('kind').value
 for(const [k,v] of Object.entries(presets[o.kind]))(k in s?s:o)[k]=v
 adjust();recalc()
}
$('seasons').onchange=()=>{plan.seasonal=$('seasons').checked;recalc()}
$('start').onchange=$('days').onchange=()=>{
 plan.days=+$('days').value
 $('start').max=Math.floor(365.25-plan.days)
 $('start').value=Math.round(clamp(+$('start').value,0,+$('start').max))
 plan.start=+$('start').value*DAY;recalc()
}
$('foreground').onchange=()=>{o.foreground=+$('foreground').value;recalc()}
$('nominal').onclick=()=>{
 for(const id of IDS)for(const k of ['oms','acc'])$(k+'-'+id).value=o[k][id]=1
 recalc()
}
function frequency(f){
 $('frequency').value=round(f*1000)
 $('frequency').onchange()
}
$('noisePlot').onclick=e=>frequency(clickFreq($('noisePlot'),e))
$('noisePlot').onkeydown=e=>{
 if(!/^Arrow(Left|Right|Down|Up)$/.test(e.key))return
 e.preventDefault();frequency(s.frequency*10**((/Up|Right/.test(e.key)?1:-1)/100))
}
$('defaults').onclick=()=>{restore(new URLSearchParams());language();recalc();globe.reset()}
$('share').onclick=async()=>{
 try{await navigator.clipboard.writeText(url());note(tr('已复制当前配置链接。','Link to this configuration copied.'))}
 catch{note(url())}
}
function download(name,text){
 const a=document.createElement('a'),blob=new Blob([text],{type:'text/csv;charset=utf-8'})
 a.href=URL.createObjectURL(blob);a.download='GWLab-'+name+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('exportMap').onclick=()=>{if(packed)download('all-sky',mapCSV(job,packed))}
$('exportNoise').onclick=()=>download('noise',noiseCSV(rows,o))
window.addEventListener('gw-language',()=>{language();updateSource();point();summary();noise()})
restore(new URL(location.href).searchParams);language();recalc(false)
const resize=new ResizeObserver(()=>{paint();noise()})
for(const id of ['skyMap','scale','noisePlot'])resize.observe($(id))
