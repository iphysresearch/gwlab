// URL opt-in only. State is supplied by the same-origin journey module.
export const journey=window.GWJourney27
export const incoming=journey?.read()??{}
export const source=incoming.source||null
export function adopt(defaults){
 const settings={...defaults,...incoming.tdi}
 const day=new URL(location.href).searchParams.get('day')
 if(!source&&!incoming.tdi&&/^[0-9]{1,3}$/.test(day)&&Number(day)<=363)
  Object.assign(settings,{day:Number(day),geometry:'orbit'})
 if(source)Object.assign(settings,{f:source.f,h:source.h,source})
 return settings
}
export function persist({o,k,...extra}){
 const {day,geometry,vertex,laser,bias,secondary,seed,f,h}=o
 const tdi={day,geometry,vertex,laser,bias,secondary,seed}
 if(!source)Object.assign(tdi,{f,h})
 else if(incoming.tdi)for(const key of ['f','h'])if(Number.isFinite(incoming.tdi[key]))tdi[key]=incoming.tdi[key]
 return journey?.save({tdi,cursor:k,...extra})
}
export function connect(state){
 const bar=document.querySelector('#journey')
 const links=document.querySelectorAll('[data-target]')
 if(!journey){bar.hidden=true;return}
 const prepare=a=>{
  persist(state())
  a.href=journey.link(a.dataset.target)
 }
 for(const a of links){
  for(const evt of ['pointerdown','click','contextmenu','focus'])a.addEventListener(evt,()=>prepare(a))
 }
 const {o}=state()
 if(source){
  bar.hidden=false
  bar.querySelector('b').textContent=source.label
  bar.querySelector('span').textContent=(source.kind==='mbhb'?'旋近参考帧':'单频快照')+' · '+Number(o.f.toPrecision(5))+' mHz · h₀ '+(o.h*1e-21).toExponential(3)+' · ι '+Number(source.inc.toFixed(2))+'°'
 }else bar.hidden=true
 if(new URLSearchParams(location.search).get('journey')==='1')window.addEventListener('pagehide',()=>persist(state()))
}
export function stamp(index){
 if(!source)return ''
 return ' · 参考源时刻约 '+(source.sec+(index-source.cursor0)*2).toFixed(1)+' s'
}
