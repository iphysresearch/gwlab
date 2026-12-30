// Only the selected public teaching parameters cross page boundaries. The session
// belongs to this tab. No file paths, event data, credentials or uploads are sent.
;(function(root){
 'use strict'
 const key='gwlab.journey.v27',host=root.frameElement?.id==='gw20-legacy'?root.parent:root
 const url=new URL(host.location.href),base=new URL(/\/(tdi|emri|legacy)\//.test(url.pathname)?'../':'./',url)
 const targets={solar:'workspace.html#solar',formation:'workspace.html?view=formation#space',mosa:'workspace.html?view=mosa#space',tdi:'tdi/',instrument:'tdi/instrument.html'}
 const unit=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&Math.abs(Math.hypot(...v)-1)<1e-5
 const sourceSpec={kind:['dwd','mbhb'],f:[.7499,3.0001],h:[0,1e12],inc:[0,180],ra:[-360,360],dec:[-90,90],psi:[-360,360],phase:[-1e9,1e9],sec:[0,1e10],duration:[.001,1e10],distFactor:[.0001,1e5],cursor0:[0,2047,1],k:unit,p:unit,q:unit,tc:[0,1e12],dwsX:[-100,100],dwsY:[-100,100],pair:[0,2,1],rev:[true,false],day:[0,364],rate:[0,100]}
 const tdiSpec={day:[0,363.9466],geometry:['orbit','frozen','equal'],vertex:[1,3,1],laser:[0,100],bias:[-100,100],secondary:[0,20],seed:[0,4294967295,1],f:[.49,24],h:[0,1e12]}
 const instSpec={calibrate:['manual','sideband'],locking:['free','tree'],modulation:[0,20],sideRead:[0,100],natural:[0.25,8],damping:[0.5,1.2],bench:[0,30],clock:[0,10],tm:[0,10],correction:[0,100],stage:['isi','xi','eta'],channel:['X','Y','Z','A','E','T'],view:['time','spectrum'],port:['12','13','21','23','31','32']}
 function select(src,spec){
  const dst={}
  for(const [name,r] of Object.entries(spec)){
   const v=src?.[name]
   if(typeof r==='function'?r(v):typeof r[0]==='number'?Number.isFinite(v)&&v>=r[0]&&v<=r[1]&&(!r[2]||Number.isInteger(v)):r.includes(v))dst[name]=v
  }
  return dst
 }
 function clean(item){
  if(!item||typeof item!=='object')return null
  const o={...select(item,{cursor:[0,2047,1],mode:[0,2,1],timeline:[true,false]}),tdi:select(item.tdi,tdiSpec),instrument:select(item.instrument,instSpec)}
  const s=select(item.source,sourceSpec)
  if(['kind','k','p','q','sec','duration','phase','f','h','inc','cursor0','distFactor','day','pair','rev','ra','dec','psi'].every(k=>s[k]!=null)&&s.sec<=s.duration&&Number.isFinite(o.tdi.day)){
    s.label=s.kind==='dwd'?'银河系双白矮星':'大质量双黑洞'
    o.source=s
  }
  return o
 }
 let current=null,stored=false
 if(url.searchParams.get('journey')==='1'){
  try{current=clean(JSON.parse(url.searchParams.get('j27')||host.sessionStorage.getItem(key)))}catch(_){}
 }
 function read(){return current?JSON.parse(JSON.stringify(current)):null}
 function save(item){
  current=clean({...current,...item,tdi:{...current?.tdi,...item.tdi},instrument:{...current?.instrument,...item.instrument}})
  try{host.sessionStorage.setItem(key,JSON.stringify(current));stored=true}catch(_){stored=false}
  return read()
 }
 function link(name){
  if(!Object.hasOwn(targets,name))throw Error('未知场景')
  const dest=new URL(targets[name],base)
  if(current){
   dest.searchParams.set('journey','1')
   if(!stored)dest.searchParams.set('j27',JSON.stringify(current))
  }
  return dest.href
 }
 root.GWJourney27=Object.freeze({read,save,link})
})(window)
