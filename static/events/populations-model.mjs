import {periods} from './gwtc3-model.mjs'

export const axes={
 primary:{field:0,key:'m₁ / M☉',label:['主星质量','Primary mass'],low:1,high:125,log:true,ticks:[1,2,5,10,20,50,100]},
 secondary:{field:1,key:'m₂ / M☉',label:['次星质量','Secondary mass'],low:1,high:125,log:true,ticks:[1,2,5,10,20,50,100]},
 chirp:{field:2,key:'ℳ / M☉',label:['啁啾质量','Chirp mass'],low:1,high:125,log:true,ticks:[1,2,5,10,20,50,100]},
 spin:{field:3,key:'χₑff',label:['有效自旋','Effective spin'],low:-1,high:1,ticks:[-1,-.5,0,.5,1]},
 z:{field:6,key:'z',label:['红移','Redshift'],low:0,high:1.4,ticks:[0,.2,.4,.6,.8,1,1.2,1.4]}
}
export const value=(e,key)=>e.fields[axes[key].field][0]
export const limits=(e,key)=>{
 const [v,d,u]=e.fields[axes[key].field]
 return d==null||u==null?null:[v+d,v+u]
}
export const norm=(v,k)=>{
 const {low:a,high:b,log}=axes[k]
 return log?Math.log(v/a)/Math.log(b/a):(v-a)/(b-a)
}
export const scale=(t,k)=>{
 const {low:a,high:b,log}=axes[k]
 return t===0?a:t===1?b:log?a*(b/a)**t:a+t*(b-a)
}
export const distribution=(events,k,n=16)=>{
 const bins=Array.from({length:n},(_,i)=>({lo:scale(i/n,k),hi:scale((i+1)/n,k),events:[]}))
 for(const e of events){
  const x=value(e,k)
  // Intervals closed on the left; include the upper end in the last bin.
  const i=bins.findIndex((b,j)=>b.lo<=x&&(x<b.hi||j===n-1&&x===b.hi))
  if(i<0)throw RangeError(k+' outside display domain')
  bins[i].events.push(e)
 }
 return bins
}
export function quantile(events,k,p){
 if(!events.length)return null
 const a=events.map(e=>value(e,k)).sort((x,y)=>x-y),v=(a.length-1)*p,i=Math.floor(v)
 return a[i]+(v-i)*(a[Math.ceil(v)]-a[i])
}
export function select(events,{run,snr,wave,mass,ranges,site}){
 return events.filter(e=>available(e,site)&&(run==='all'||e.run===run)&&e.fields[5][0]>=snr&&(!wave||!!e.strain)&&
  [mass,'spin','z'].every(k=>!ranges[k]||value(e,k)>=ranges[k][0]&&(value(e,k)<ranges[k][1]||value(e,k)===axes[k].high&&ranges[k][1]===axes[k].high)))
}
export function fromParams(p){
 const one=(k,options)=>options.includes(p.get(k))?p.get(k):options[0]
 const mass=one('mass',['primary','chirp','secondary']),ranges={}
 for(const k of [mass,'z','spin']){
  const pair=p.get(k)?.split(',')
  if(!pair||pair.length!==2||pair.some(x=>!x.trim()||!Number.isFinite(+x)))continue
  const [a,b]=pair.map(Number)
  if(a<=b&&a>=axes[k].low&&b<=axes[k].high)ranges[k]=[a,b]
 }
 return {mass,site:one('site',networks),split:one('split',groups),metric:one('metric',['mass','spin','z']),y:one('y',['spin','z']),run:one('run',['all',...periods]),wave:p.get('wave')==='1',
  snr:+one('snr',['0','8','12','16','20']),ranges,id:p.get('event')||'GW191109_010717',bars:p.get('bars')==='1'}
}
export function params(o){
 const p=new URLSearchParams({event:o.id,mass:o.mass,y:o.y,run:o.run,wave:+o.wave,snr:o.snr,bars:+o.bars})
 for(const [k,defaultValue] of Object.entries({site:'any',split:'O3',metric:'mass'}))if(o[k]&&o[k]!==defaultValue)p.set(k,o[k])
 for(const [k,range] of Object.entries(o.ranges))p.set(k,range.join(','))
 return p
}

// The archive can include a detector that did not independently detect the event.
// A requested pair means both channels are present; a third site is allowed.
export const networks=['any','H1','L1','V1','H1+L1','H1+L1+V1','GWOSC','BayesWave']
export function available(e,site){
 if(!site||site==='any')return true
 if(!e.strain)return false
 if(site==='GWOSC'||site==='BayesWave')return (e.strain.product||'GWOSC')===site
 return networks.includes(site)&&site.split('+').every(id=>Object.hasOwn(e.strain.files,id))
}
export const groups=['O3','epoch','wave','loud']
export function compare(events,kind,k){
 const divide={
  O3:e=>e.run==='O3a'?0:e.run==='O3b'?1:null,
  epoch:e=>Number(e.run.startsWith('O3')),
  wave:e=>Number(Boolean(e.strain)),
  loud:e=>Number(e.fields[5][0]>=12)
 }[kind]
 const pair=[[],[]]
 for(const e of events){
  const i=divide(e)
  if(i!=null)pair[i].push(e)
 }
 const counts=pair.map(x=>x.length),medians=pair.map(x=>quantile(x,k,.5))
 // Compute right-continuous empirical CDFs on the pooled support. Collapse ties
 // before evaluating the distance, including across the two samples.
 const sorted=pair.map(x=>x.map(e=>value(e,k)).sort((a,b)=>a-b))
 const xs=[...new Set(sorted.flat())].sort((a,b)=>a-b)
 const cursor=[0,0],rows=[]
 let peak=null
 for(const x of xs){
  const f=sorted.map((a,i)=>{
   while(cursor[i]<a.length&&a[cursor[i]]<=x)cursor[i]++
   return a.length?cursor[i]/a.length:null
  })
  const gap=counts.every(Boolean)?Math.abs(f[0]-f[1]):null
  const row={x,f,gap,n:cursor.slice()}
  rows.push(row)
  if(gap!==null&&(!peak||gap>peak.gap))peak=row
 }
 return {kind,key:k,counts,medians,rows,peak}
}
export function curvesCSV({kind,key,counts,rows}){
 const data=[['split','parameter','threshold','group_A_size','group_B_size','A_le','B_le','cdf_A','cdf_B','absolute_gap']]
 for(const r of rows)data.push([kind,key,r.x,...counts,...r.n,...r.f,r.gap])
 return data.map(x=>x.join(',')).join('\n')+'\n'
}
