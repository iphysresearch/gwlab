// Pure numerical work. No DOM or animation time enters the response.
import {IDS, YEAR, DAY, series, snapshot, readouts} from './model.mjs'
export const bounds=(n,a,b)=>Math.max(a,Math.min(n,b))
export const sweep=(j)=>.0001*10**(3*j/600)
export const lengthOf=(mode)=>mode==='year'?1462:mode==='scan'?601:721
export function grid({mode,s,t,center,cycles}){
 const n=lengthOf(mode)
 if(mode==='scan')return Float64Array.from({length:n},(_,j)=>sweep(j))
 if(mode==='year')return Float64Array.from({length:n},(_,j)=>j*DAY/4)
 const span=cycles/s.frequency,start=bounds(center-span/2,0,YEAR-span)
 return Float64Array.from({length:n},(_,j)=>start+j*(span/(n-1)))
}
export function jobKey({s,mode,t,center,cycles}){
 // A scan cursor changes f; an annual cursor changes t. Neither invalidates
 // that plot. The other physical parameters remain in the key.
 const {frequency,phase,...rest}=s
 return JSON.stringify([mode,rest,mode!=='scan'&&frequency,mode==='trace'&&[phase,center,cycles],mode==='scan'&&t])
}
export function compute(job){
 const {mode,s,t,cycles}=job
 const x=grid(job),n=x.length
 const data={}
 if(mode==='trace'){
   for(const id of IDS)data[id]=series(id,s,x[0],cycles/s.frequency/(n-1),n)
 }else{
   // The exact response to this monochromatic source is linear in the two
   // phase quadratures. Hypot is the peak over phase at fixed reception time.
   for(const id of IDS){
     const m=data[id]={}
     for(const key of readouts)m[key]=new Float64Array(n)
     for(let i=0;i<n;i++){
       const time=mode==='year'?x[i]:t
       const test={...s,phase:0,frequency:mode==='scan'?x[i]:s.frequency}
       const a=snapshot(id,test,time)
       test.phase=90
       const b=snapshot(id,test,time)
       for(const key of readouts)m[key][i]=Math.hypot(a[key],b[key])
     }
   }
 }
 return {x,data,mode,key:jobKey(job)}
}
export function cursorIndex(state,x){
 const r=state.mode==='scan'?Math.log10(state.s.frequency/x[0])/3:(state.t-x[0])/(x.at(-1)-x[0])
 return bounds(Math.round(r*(x.length-1)),0,x.length-1)
}
export function csv(state,frame){
 const {s,mode,t}=state,{x,data}=frame
 if(jobKey(state)!==frame.key)throw Error('Stale graph')
 const time=mode==='trace'
 const cols=['time_s','frequency_Hz','h0','ecliptic_lon_deg','ecliptic_lat_deg','psi_deg','inclination_deg','initial_phase_deg']
 if(time)cols.push('h_plus_origin','h_cross_origin')
 for(const id of IDS){
   if(time)cols.push(id+'_arrival_minus_sun_s')
   for(const k of readouts)cols.push(id+'_'+('XYZ'.includes(k)?k+'2':k)+(time?'_dnu_over_nu':'_peak_dnu_over_nu'))
 }
 const lines=[cols.join(',')]
 for(let i=0;i<x.length;i++){
   const row=[mode==='scan'?t:x[i],mode==='scan'?x[i]:s.frequency,s.amplitude,s.lon,s.lat,s.psi,s.inclination,s.phase]
   if(time)row.push(data.taiji.plus[i],data.taiji.cross[i])
   for(const id of IDS){
     if(time)row.push(data[id].delay[i])
     for(const k of readouts)row.push(data[id][k][i])
   }
   if(!row.every(Number.isFinite))throw Error('Non-finite output')
   lines.push(row.join(','))
 }
 return lines.join('\r\n')+'\r\n'
}
