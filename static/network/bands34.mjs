import {nodes} from './population33.mjs'
import {foregroundFor} from './evolution34.mjs'
export const chooseNodes=(s,settings)=>settings.angular==='fixed'?nodes:foregroundFor(s.frequency,settings.foreground).nodes
export function annotate(csv,angular){
 return csv.trimEnd().split('\n').map((s,i)=>s+','+(i?angular:'angular_model')).join('\n')+'\n'
}
export function angularGrid($,tr,select,exportFile){
 const freq=[.1,.15,.2,.3,.45,.6,.8,1,1.3,1.6,2,2.3,2.6,3,3.5,4]
 const years=[.5,1,2,4],bands=$('bands')
 const data=years.flatMap(y=>freq.map(f=>foregroundFor(f/1e3,y)))
 const values=data.map(r=>r.planeFraction)
 const lo=Math.min(...values),hi=Math.max(...values)
 const label=r=>(1000*r.frequencyHz).toFixed(2)+' mHz  ·  '+r.years+tr(' 年',' yr')+'   '+(100*r.planeFraction).toFixed(2)+'%'+
   tr('  ·  有效源数 ','  ·  Effective sources ')+r.effectiveSources.toFixed(1)+tr('  ·  全频段移除 ','  ·  Removed across all bands ')+r.removed.toLocaleString('en-US')
 $('exportAngular').onclick=()=>exportFile('bands',['frequency_Hz,subtraction_yr,plane_power_fraction,effective_sources,all_removed,all_remaining',
  ...data.map(r=>[r.frequencyHz,r.years,r.planeFraction,r.effectiveSources,r.removed,r.remaining].join(','))].join('\n')+'\n')
 function render(a){
   const model=a.settings.angular==='evolving',yr=a.settings.foreground
   const v=yr&&foregroundFor(a.s.frequency,yr)
   const active=model&&yr?label(v):tr('对照图 · 当前计算使用','Comparison only · currently using ')+
    (!yr?tr('纯仪器噪声','instrument noise only'):tr('固定角模板','fixed sky weights'))
   const hint=(v.clamped&&model?tr('频率超出角模板范围，使用 4 mHz 边界。','Above the angular grid, using its 4 mHz edge. '):'')+
    tr('色阶范围 ','Color range ')+(100*lo).toFixed(1)+'–'+(100*hi).toFixed(1)+'%'+
    tr('，由深至浅。去源采用 LISA 平均信噪比门槛 7。有效源数少时，个别强源会主导角分布。',' from dark to light. The cut uses an averaged LISA SNR of 7. A small effective count indicates sensitivity to individual loud sources.')
   $('bandNote').textContent=hint
   const show=r=>{$('bandValue').textContent=r?label(r):active}
   show()
   bands.replaceChildren()
   const cell=t=>{const el=document.createElement('span');el.textContent=t;bands.append(el)}
   for(const y of years){
     cell(y+tr(' 年',' yr'))
     for(const r of data.filter(q=>q.years===y)){
       const t=(r.planeFraction-lo)/(hi-lo||1),b=document.createElement('button')
       b.setAttribute('aria-label',label(r));b.title=label(r)
       b.style.background='hsl('+(224-55*t)+' 64% '+(22+49*t)+'%)'
       b.setAttribute('aria-pressed',String(model&&yr===y&&Math.abs(a.s.frequency-r.frequencyHz)<1e-10))
       b.onpointerenter=b.onfocus=()=>show(r);b.onpointerleave=b.onblur=()=>show()
       b.onclick=()=>select(r.frequencyHz,y);bands.append(b)
     }
   }
   cell('mHz');freq.forEach(f=>cell(f))
 }
 return {render}
}
