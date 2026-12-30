import {IDS,DAY,YEAR,arms,c} from './model.mjs'
import {bounds,sweep} from './analysis.mjs'
import {designs,noise} from './noise.mjs'
import {keys,num,ink,active,values,drawPlan,bindPlan,rows} from './performance.mjs'
const $=id=>document.getElementById(id)
const en=()=>window.GWEnglish.lang==='en',tr=(z,e)=>en()?e:z
const name=id=>({taiji:tr('太极','Taiji'),lisa:'LISA',tianqin:tr('天琴','TianQin'),network:tr('联合','Network')})[id]
const periods=[1,7,30,90,180,270,365.25]
function restore(p=new URLSearchParams()){
 const chosen=IDS.filter(id=>p.get('include')?.split(',').includes(id))
 const days=periods.includes(+p.get('days'))?+p.get('days'):365.25
 const duty=Object.fromEntries(IDS.map(id=>{
   const v=p.get('up_'+id)
   return [id,v!==null&&v!==''&&Number.isFinite(+v)?bounds(Math.round(+v),0,100)/100:1]
 }))
 return {days,start:bounds(Math.round(+p.get('start')||0),0,Math.floor(365.25-days))*DAY,
   selected:chosen.length?chosen:[...IDS],duty,seasonal:p.get('season')!=='0',
   panel:['snr','noise','sky'].includes(p.get('panel'))?p.get('panel'):'snr',
   adjust:p.get('weight')==='1',detail:p.get('zoom')==='1'}
}
function write(p,plan){
 for(const id of IDS)p.set('up_'+id,Math.round(plan.duty[id]*100))
 p.set('include',plan.selected.join(','));p.set('days',plan.days);p.set('start',plan.start/DAY)
 p.set('panel',plan.panel);p.set('season',+plan.seasonal);p.set('weight',+plan.adjust);p.set('zoom',+plan.detail)
}
function serialize(plan,s,data,lines){
 const header=['frequency_Hz','h0','lon_deg','lat_deg','inclination_deg','psi_deg','phase_deg','start_s','duration_d','seasonal','weighted_asd',
 ...IDS.flatMap(id=>[id+'_included',id+'_availability'])]
 const fixed=[s.frequency,s.amplitude,s.lon,s.lat,s.inclination,s.psi,s.phase,plan.start,plan.days,+plan.seasonal,+plan.adjust,
 ...IDS.flatMap(id=>[+plan.selected.includes(id),plan.duty[id]])]
 const out=[]
 if(plan.panel==='snr'){
   out.push(['time_s',...keys.map(id=>id+'_cumulative_snr'),...header])
   data.times.forEach((t,j)=>out.push([t,...keys.map(id=>data[id].curve[j]),...fixed]))
 }else if(plan.panel==='sky'){
   out.push(['detector','snr','area90_deg2','semimajor_deg','semiminor_deg','angle_east_to_north_deg','status','live_detector_days','used',...header])
   for(const id of keys){
     const r=data[id]
     out.push([id,r.snr,r.area,r.major,r.minor,r.angle,r.status,r.live,id==='network'?data.network.used.join('+'):+data.network.used.includes(id),...fixed])
   }
 }else{
   out.push(['sweep_Hz',...keys.map(id=>id+'_asd_per_sqrt_Hz'),...IDS.flatMap(id=>['A_psd','A_oms_psd','A_acc_psd','valid'].map(k=>id+'_'+k)),...header])
   for(const row of lines)out.push([row.f,...keys.map(k=>row[k]),...IDS.flatMap(id=>{
     const a=noise(id,row.f);return [a.ae,a.oms,a.acc,+a.valid]
   }),...fixed])
 }
 return out.map(r=>r.join(',')).join('\n')+'\n'
}
function constraint(r){
 return ({
   weak:tr('SNR 低于 8','SNR below 8'),broad:tr('半长轴超过 30°','semimajor axis above 30°'),
   null:tr('接近传递零点','near a transfer null'),singular:tr('信息矩阵退化','degenerate information'),
   off:tr('无有效时间','no live time')
 })[r.status]||''
}
export function comparison({state,apply,select,halt,save,saveSoon}){
 let plan=restore(new URL(location.href).searchParams),runner,requested='',applied='',data,lines,queued,busy=false,lastUI=''
 const block=$('joint'),canvas=$('planGraph')
 function queue(){
   if(!queued||busy)return
   const job=queued;queued=null;busy=true
   if(runner){runner.postMessage(job);return}
   import('./forecast.mjs').then(({forecast})=>accept({key:job.key,result:forecast(job.s,job.plan)}))
    .catch(()=>accept({key:job.key,error:true}))
 }
 function accept({key,result,error}){
   busy=false
   if(key===requested){
     if(error){
       $('working').textContent=tr('计算失败，请重置参数','Calculation failed. Reset parameters.')
       requested=''
       return
     }
     applied=key;data=result;lastUI=''
     render()
   }
   queue()
 }
 try{
   runner=new Worker(new URL('./forecast-worker.mjs',import.meta.url),{type:'module'})
   runner.onmessage=e=>accept(e.data)
   runner.onerror=e=>{
     e.preventDefault();runner.terminate();runner=null;block.dataset.backend='main'
     busy=false;queued=null;requested='';render()
   }
   block.dataset.backend='worker'
 }catch{block.dataset.backend='main'}
 function edit(){
   halt();sync();apply();save()
 }
 function group(selected){
   plan.selected=selected
   edit()
 }
 function setPeriod(){
   plan.days=+$('duration').value
   plan.start=DAY*bounds(Math.round($('fromDay').valueAsNumber||0),0,Math.floor(365.25-plan.days))
   edit()
 }
 function sync(){
   const {days,seasonal,start,selected,panel,adjust,detail}=plan
   $('duration').value=days;$('fromDay').max=Math.floor(365.25-days)
   $('fromDay').value=start/DAY;$('fromDay').disabled=days===365.25
   $('seasonal').checked=seasonal;$('adjust').checked=adjust;$('detail').checked=detail
   $('weighted').hidden=panel!=='noise';$('zoomSky').hidden=panel!=='sky'
   for(const id of IDS){
     const input=$('inc-'+id)
     input.checked=selected.includes(id)
     input.disabled=input.checked&&selected.length===1
     $('up-'+id).value=Math.round(plan.duty[id]*100)
   }
   for(const btn of block.querySelectorAll('[data-panel]'))btn.setAttribute('aria-pressed',String(btn.dataset.panel===panel))
   block.dataset.panel=panel
   lastUI=''
 }
 function translate(){
   $('duration').innerHTML=periods.map(d=>'<option value="'+d+'">'+d+tr(' 天',' d')+'</option>').join('')
   $('stations').innerHTML=IDS.map(id=>'<tr style="--tone:'+ink[id]+'" id="det-'+id+'"><td><label><input type="checkbox" id="inc-'+id+'">'+name(id)+'</label></td><td><input id="up-'+id+'" type="number" min="0" max="100" step="1" aria-label="'+name(id)+tr(' 窗口内可用率',' live fraction')+' (%)"> %</td><td></td><td></td><td></td></tr>').join('')
   $('planKeys').innerHTML=keys.map(id=>'<button id="key-'+id+'-plan" style="--tone:'+ink[id]+'"><i></i>'+name(id)+' <span></span></button>').join('')
   $('budgets').tBodies[0].innerHTML=IDS.map(id=>'<tr><td>'+name(id)+'</td><td>'+num(designs[id].p*1e12)+'</td><td>'+num(designs[id].a*1e15)+'</td></tr>').join('')
   for(const id of IDS){
     $('inc-'+id).onchange=()=>group(IDS.filter(k=>$('inc-'+k).checked))
     $('up-'+id).onchange=e=>{
       if(Number.isFinite(e.target.valueAsNumber))plan.duty[id]=bounds(Math.round(e.target.valueAsNumber),0,100)/100
       edit()
     }
     $('up-'+id).onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
     $('det-'+id).onclick=e=>{if(!e.target.closest('input,label'))select(id)}
     $('key-'+id+'-plan').onclick=()=>select(id)
   }
   $('key-network-plan').onclick=()=>group([...IDS])
   $('key-network-plan').title=tr('选择全部星座','Include all constellations')
   sync()
 }
 function fill(data,s){
   let top=0,best,smallest=Infinity,sharp
   const notes=[]
   for(const id of keys){
     const r=data[id],row=id==='network'?$('sum'):$('det-'+id)
     const n=row.cells.length,reason=constraint(r)
     row.cells[n-2].textContent=r.snr>=10&&r.snr<10000?r.snr.toFixed(1):num(r.snr)
     row.cells[n-2].title=r.snr==null?reason:r.snr.toPrecision(7)
     row.cells[n-1].textContent=num(r.area)
     row.cells[n-1].title=reason||(tr('半长轴与半短轴 ','Semimajor and semiminor axes ')+num(r.major)+'° × '+num(r.minor)+'°')
     row.dataset.status=r.status;row.dataset.snr=r.snr??'';row.dataset.area=r.area??''
     if(id!=='network'){
       row.cells[2].textContent=Number(r.live.toFixed(2))
       row.dataset.live=r.live
       if(plan.selected.includes(id)&&r.snr>top){top=r.snr;best=id}
       if(plan.selected.includes(id)&&r.area>0&&r.area<smallest){smallest=r.area;sharp=id}
     }
     if(reason)notes.push(name(id)+tr('，',' · ')+reason)
   }
   const net=data.network
   const msg=[]
   if(net.used.length>1&&best){
     const multiple=(net.snr/top).toFixed(2)
     msg.push(tr('联合 SNR 是'+name(best)+'的 <strong>'+multiple+' 倍</strong>。','Network SNR is <strong>'+multiple+'×</strong> that of '+name(best)+'.'))
     if(sharp&&net.area>0){
       const ratio=smallest/net.area
       msg.push(tr('90% 天区面积为'+name(sharp)+'的 <strong>'+num(100/ratio)+'%</strong>。','The 90% area is <strong>'+num(100/ratio)+'%</strong> of the '+name(sharp)+' area.'))
     }
   }else if(net.used.length===1){
     msg.push(tr('仅'+name(net.used[0])+'贡献有效信号。勾选其他星座，比较联测增益。','Only '+name(net.used[0])+' contributes. Include other detectors to compare gains.'))
   }else msg.push(tr('所选组合没有可用的观测。请调整时段、可用率或频率。','No usable observations. Try another window, duty or frequency.'))
   $('gain').innerHTML=msg.join(' ')
   if(s.frequency<.001&&net.used.includes('tianqin'))notes.push(tr('天琴低频端的快速转动可使慢变近似产生明显偏差。','At low frequency, rapid TianQin rotation can bias the slowly varying approximation.'))
   const near=net.used.filter(id=>{
     const x=2*Math.PI*s.frequency*arms[id]/c
     return x>1&&Math.abs(Math.sin(2*x))<.03
   })
   if(near.length)notes.push(near.map(name).join(' / ')+tr(' 接近 TDI 零点，慢变近似与运动臂读数可能明显偏离。',' near a TDI null. The forecast may deviate significantly from moving-arm readouts.'))
   $('limits').textContent=notes.join(' · ')
   $('detail').disabled=!net.area
   const sky=plan.panel==='sky',sensitivity=plan.panel==='noise'
   let hint
   if(sky){
     hint=tr('注入方向的黄道切平面，东向左，北向上。等比例绘制局部 90% Fisher 椭圆。','Ecliptic tangent plane at the injection. East left, north up. Local 90% Fisher ellipses share a scale.')
     hint+=plan.detail&&net.area?tr(' 视野外的单站轮廓已裁切。',' Larger contours may extend outside this view.'):''
   }else if(sensitivity){
     hint=tr('点击改变波源频率。天空平均 A/E 等效应变越低越灵敏。','Select a source frequency. Lower sky-averaged A/E strain ASD means higher sensitivity. ')
     hint+=plan.adjust?tr('按各站有效时长占比折算。','Weighted by each detector’s live fraction.'):tr('按连续观测绘制，SNR 始终使用设置的观测窗口。','Assumes continuous operation. SNR always uses the chosen schedule.')
   }else{
     hint=tr('图例跟随时刻，表格显示全时段预测。拖动曲线同步轨道。色带与星座外圈表示可用率，灰线表示停测。','Legend values follow the clock. The table covers the full window. Drag to move the orbits. Strips and orbital rings show availability, grey marks gaps.')
   }
   $('chartHint').textContent=hint
   canvas.setAttribute('role',sky?'img':'slider')
   canvas.tabIndex=sky?-1:0
   canvas.setAttribute('aria-label',sky?tr('90% 定位椭圆','90% sky ellipses'):sensitivity?tr('灵敏度，毫赫兹','Sensitivity in mHz'):tr('累积信噪比，模拟日','Cumulative SNR by simulation day'))
   if(sky){
     for(const key of ['now','min','max','text'])canvas.removeAttribute('aria-value'+key)
   }else{
     canvas.setAttribute('aria-valuemin',sensitivity ? 0.1 : plan.start/DAY)
     canvas.setAttribute('aria-valuemax',sensitivity?100:plan.start/DAY+plan.days)
   }
   lines=sensitivity?rows(data,plan):null
   $('orbitInfo').textContent=tr('联合 SNR ','Network SNR ')+num(net.snr)
 }
 function render(){
   const {s,t,selected}=state()
   const key=JSON.stringify([s,plan.days,plan.start,plan.duty,plan.seasonal,plan.selected])
   if(key!==requested){
     requested=key
     queued=applied===key?null:{key,s:{...s},plan:{...plan,duty:{...plan.duty}}}
     queue()
   }
   const ok=applied===requested
   block.dataset.ready=String(ok);$('exportPlan').disabled=!ok;$('working').hidden=ok
   if(!ok){$('orbitInfo').textContent=tr('预测中…','Forecasting…');return}
   const config=key+plan.panel+plan.adjust+plan.detail+en()+selected
   if(lastUI!==config){
     lastUI=config
     fill(data,s)
     $('oneDet').textContent=tr('仅','Only ')+name(selected)
     for(const id of IDS){
       $('key-'+id+'-plan').setAttribute('aria-pressed',String(id===selected))
       $('det-'+id).classList.toggle('picked',id===selected)
     }
   }
   const point=values(data,plan,t,s.frequency)
   const sky=plan.panel==='sky',sens=plan.panel==='noise'
   for(const id of keys)$('key-'+id+'-plan').querySelector('span').textContent=num(point[id])
   const cursor=sens?s.frequency*1000:t/DAY
   const value=sky?'λ '+num(s.lon)+'°   β '+num(s.lat)+'°   ·   Ω₉₀ / deg²':sens?+cursor.toFixed(6)+' mHz':(cursor<plan.start/DAY||cursor>plan.start/DAY+plan.days)?tr('当前时刻在观测窗口外','Outside the observing window'):tr('模拟日 ','Day ')+cursor.toFixed(3)
   $('pointerLabel').textContent=value
   if(!sky){
     canvas.setAttribute('aria-valuenow',bounds(cursor,+canvas.getAttribute('aria-valuemin'),+canvas.getAttribute('aria-valuemax')))
     canvas.setAttribute('aria-valuetext',value+' · '+num(point.network))
   }
   block.dataset.time=t;block.dataset.frequency=s.frequency
   drawPlan(canvas,data,plan,state(),en(),point,lines)
 }
 $('fromDay').onchange=$('duration').onchange=setPeriod
 $('fromDay').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
 $('seasonal').onchange=e=>{plan.seasonal=e.target.checked;edit()}
 $('adjust').onchange=e=>{plan.adjust=e.target.checked;edit()}
 $('detail').onchange=e=>{plan.detail=e.target.checked;edit()}
 $('allDet').onclick=()=>group([...IDS])
 $('oneDet').onclick=()=>group([state().selected])
 $('toOrbit').onclick=()=>$('orbits').scrollIntoView()
 for(const button of block.querySelectorAll('[data-panel]'))button.onclick=()=>{plan.panel=button.dataset.panel;edit()}
 $('exportPlan').onclick=()=>{
   if(applied!==requested)return
   halt();save()
   const file=document.createElement('a')
   file.href=URL.createObjectURL(new Blob([serialize(plan,state().s,data,lines)],{type:'text/csv;charset=utf-8'}))
   file.download='GWLab-network-'+plan.panel+'.csv';file.click();setTimeout(()=>URL.revokeObjectURL(file.href),1200)
 }
 bindPlan(canvas,(ratio,step)=>{
   halt()
   const v=state()
   if(plan.panel==='snr'){
     const sec=plan.days*DAY
     v.t=plan.start+bounds(ratio==null?v.t-plan.start+step*sec/500:ratio*sec,0,sec)
   }else if(plan.panel==='noise'){
     const j=ratio==null?Math.round(Math.log10(v.s.frequency*1e4)*200)+step:Math.round(600*ratio)
     v.s.frequency=sweep(bounds(j,0,600))
   }else return
   v.center=v.t;apply();saveSoon()
 })
 new ResizeObserver(()=>{if(data)render()}).observe(canvas)
 return {translate,render,write:p=>write(p,plan),reset(){plan=restore();sync()},
   availability:t=>Object.fromEntries(IDS.map(id=>[id,active(plan,id,t)]))}
}
