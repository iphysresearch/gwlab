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
export function select(events,{run,snr,wave,mass,ranges}){
 return events.filter(e=>(run==='all'||e.run===run)&&e.fields[5][0]>=snr&&(!wave||!!e.strain)&&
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
 return {mass,y:one('y',['spin','z']),run:one('run',['all',...periods]),wave:p.get('wave')==='1',
  snr:+one('snr',['0','8','12','16','20']),ranges,id:p.get('event')||'GW191109_010717',bars:p.get('bars')==='1'}
}
export function params(o){
 const p=new URLSearchParams({event:o.id,mass:o.mass,y:o.y,run:o.run,wave:+o.wave,snr:o.snr,bars:+o.bars})
 for(const [k,range] of Object.entries(o.ranges))p.set(k,range.join(','))
 return p
}
