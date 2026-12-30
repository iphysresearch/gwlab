// Pearson correlation on the native 4096 Hz lattice. See METHODS.md.
import {anchor,fs,stepMS,traces,gps,at} from './model.mjs'
export const windows=[410,820,1228]
export const links=['H1L1','H1V1','L1V1']
export function lightTime(vertices,a,b){
 return 1000*Math.hypot(...vertices[a].map((x,j)=>x-vertices[b][j]))/299792458
}
// Comparing A(t) with B(t + lag), so positive lag corresponds to B later.
// Fixed A interval, same number of paired samples at every integer lag.
export function correlate(x,y,count,bound,origin=anchor){
 if(!Number.isInteger(count)||count<=1||count%2||!Number.isInteger(bound)||bound<0||
    origin-count/2-bound<0||origin+count/2+bound>Math.min(x.length,y.length))throw RangeError('Invalid correlation span')
 const r=new Float64Array(2*bound+1)
 let peak=0
 for(let lag=-bound;lag<=bound;lag++){
   let sumX=0,sumY=0,xy=0,xx=0,yy=0
   for(let i=origin-count/2;i<origin+count/2;i++){
     const a=x[i],b=y[i+lag]
     sumX+=a;sumY+=b;xy+=a*b;xx+=a*a;yy+=b*b
   }
   const vx=xx-sumX**2/count,vy=yy-sumY**2/count
   if(!(vx>0&&vy>0))throw RangeError('Constant or missing samples')
   const value=(xy-sumX*sumY/count)/Math.sqrt(vx*vy)
   r[lag+bound]=Math.max(-1,Math.min(1,value))
   if(Math.abs(value)>Math.abs(r[peak+bound]))peak=lag
 }
 return {r,peak,coefficient:r[peak+bound]}
}
export function compute(event,streams,controls,n){
 const record=controls.records[event.name]
 if(controls.schema!=='gwlab.events.timing/1'||controls.fs!==fs||!windows.includes(n)||!controls.samples.includes(n)||
   controls.centers.length!==44||record.sha256!==event.sha256)throw Error('Control metadata mismatch')
 const rows=[]
 for(const id of links){
   const a=id.slice(0,2),b=id.slice(2)
   if(!event.files[a]||!event.files[b])continue
   const ms=lightTime(controls.vertices,a,b),bound=Math.floor(ms/stepMS)
   const bg=record.pairs[id][n]
   if(![bg.low,bg.high].every(t=>t.length===2*bound+1&&t.every(Number.isFinite))||
      !(bg.median>=0&&bg.p95>=bg.median&&bg.p95<=1))throw Error('Control array mismatch')
   const d=correlate(streams[a].white,streams[b].white,n,bound)
   rows.push({id,a,b,ms,bound,bg,...d})
 }
 return rows
}
export function closure(rows){
 const pairs=Object.fromEntries(rows.map(r=>[r.id,r.peak]))
 return links.every(id=>Number.isInteger(pairs[id]))?(pairs.H1L1+pairs.L1V1-pairs.H1V1)*stepMS:null
}
export function lagCSV(event,rows,n){
 const lines=['event,first,second,window_samples,window_ms,light_limit_ms,lag_samples,lag_second_minus_first_ms,pearson_r,pointwise_q025,pointwise_q975,reference_peak_median,reference_peak_p95,peak_abs_r']
 for(const {a,b,ms,bound,r,bg,peak} of rows){
   r.forEach((v,i)=>{
     const lag=i-bound
     lines.push([event.key,a,b,n,n*stepMS,ms,lag,lag*stepMS,v,bg.low[i],bg.high[i],bg.median,bg.p95,Number(peak===lag)].join(','))
   })
 }
 return lines.join('\n')+'\n'
}
export function rawCSV(event,streams,n){
 const names=traces.filter(id=>event.files[id])
 const lines=[['gps_s','dt_ms',...names.map(id=>event.name+'_'+id+'_white_rms_units')].join(',')]
 for(let k=-n/2;k<n/2;k++){
   lines.push([gps(event,k),at(event,k).toFixed(9),...names.map(id=>streams[id].white[anchor+k])].join(','))
 }
 return lines.join('\n')+'\n'
}
