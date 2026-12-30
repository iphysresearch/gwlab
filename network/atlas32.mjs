import {IDS} from './model.mjs'
import {createSurvey} from './science32.mjs'
export const layers=[...IDS,'network']
export const metrics=['snr','antenna','area','gain']
export const status=['ok','weak','off','null','broad','singular','short']
export const width=layers.length*4
const rad=Math.PI/180
// Mollweide with λ0 = 180° (east left). Half-width and half-height each
// span one unit here. Display at a 2:1 aspect ratio to preserve solid angle.
export function project(lon,lat){
 const z=Math.sin(lat*rad)
 let a=lat*rad
 if(Math.abs(lat)===90)return [0,Math.sign(lat)]
 for(let i=0;i<20;i++){
   const d=(2*a+Math.sin(2*a)-Math.PI*z)/(2+2*Math.cos(2*a))
   a-=d
   if(Math.abs(d)<1e-11)break
 }
 return [(1-lon/180)*Math.cos(a),Math.sin(a)]
}
export function invert(x,y){
 if(x*x+y*y>1+1e-11)return null
 const v=Math.min(1,Math.max(-1,y)),k=Math.sqrt(1-v*v)
 const lon=k<1e-10?180:180*(1-Math.max(-1,Math.min(1,x/k)))
 const z=(2*Math.asin(v)+2*v*k)/Math.PI
 return [lon,Math.asin(Math.max(-1,Math.min(1,z)))/rad]
}
export function center(i,nx){
 return [360*(i%nx+.5)/nx,Math.asin(4*(Math.floor(i/nx)+.5)/nx-1)/rad]
}
export function calculator({s,plan,options,nx}){
 const survey=createSurvey(s,plan,{...options,quality:'fast'})
 return (start,end)=>{
   const packed=new Float64Array((end-start)*width)
   for(let i=start,j=0;i<end;i++){
     const out=survey.point(...center(i,nx))
     for(const key of layers){
       const r=out[key]
       packed[j++]=r.snr??NaN
       packed[j++]=r.antenna??NaN
       packed[j++]=r.area??NaN
       packed[j++]=status.indexOf(r.status)
     }
   }
   return packed
 }
}
const palette=[[30,32,80],[66,56,136],[47,97,175],[25,151,185],[36,201,188],[157,226,157],[253,219,112],[255,159,75]]
export function color(u){
 const v=Math.min(1,Math.max(0,u))*(palette.length-1)
 const i=Math.min(palette.length-2,Math.floor(v))
 return palette[i].map((x,k)=>Math.round(x+(v-i)*(palette[i+1][k]-x)))
}
export function buildGrid(job,packed,metric,layer){
 const nx=job.nx,ny=nx/2,n=nx*ny
 const values=new Float64Array(n),rgba=new Uint8ClampedArray(n*4)
 const log=metric==='area',gain=metric==='gain'
 const offset=layers.indexOf(layer)*4+metrics.indexOf(metric)
 const selected=job.plan.selected.map(id=>layers.indexOf(id)*4)
 let min=Infinity,max=-Infinity,valid=0
 for(let i=0,j=0;i<n;i++,j+=width){
   let value=packed[j+offset]
   if(gain){
     let best=0
     for(const k of selected)best=Math.max(best,packed[j+k]||0)
     value=best>0?packed[j+12]/best:NaN
   }
   values[i]=value
   if(!Number.isFinite(value)||log&&value<=0)continue
   min=Math.min(min,value);max=Math.max(max,value);valid++
 }
 const transform=x=>log?Math.log10(x):x
 const low=transform(min),high=transform(max),span=high-low
 const flat=Math.abs(span)<1e-10*Math.max(1,Math.abs(low))
 const scale=x=>flat ? .5 : log?(high-transform(x))/span:(x-low)/span
 for(let i=0;i<n;i++){
   const x=values[i]
   if(!Number.isFinite(x)||log&&x<=0)continue
   rgba.set(color(scale(x)),4*i);rgba[4*i+3]=255
 }
 return {nx,ny,rgba,values,valid,min,max,scale,flat,log,metric}
}
// Sampling coordinates are equally spaced in longitude and sin(latitude).
// The display never fills missing pixels across a localization mask.
export function paintGrid(g,w,h,grid){
 const {nx,ny,rgba}=grid,im=g.createImageData(w,h),d=im.data
 for(let y=0;y<h;y++){
   const v=1-2*(y+.5)/h,k=Math.sqrt(1-v*v)
   const sy=(2*Math.asin(v)+2*v*k)/Math.PI
   const yp=Math.max(0,Math.min(ny-1,(sy+1)*.5*ny-.5))
   const y0=Math.floor(yp),y1=Math.min(ny-1,y0+1),t=yp-y0
   for(let x=0;x<w;x++){
     const u=(2*(x+.5)/w-1)/k
     if(Math.abs(u)>1)continue
     const xp=.5*(1-u)*nx-.5,x0=Math.floor(xp),s=xp-x0
     const j=4*(y*w+x),near=4*(Math.round(yp)*nx+(Math.round(xp)+nx)%nx)
     if(!rgba[near+3]){
       const b=((x+y)%14)<2?10:0
       d[j]=12+b;d[j+1]=32+b;d[j+2]=50+b;d[j+3]=255
       continue
     }
     const left=(x0+nx)%nx,right=(x0+1)%nx
     const a=4*(y0*nx+left),b=4*(y0*nx+right),c=4*(y1*nx+left),e=4*(y1*nx+right)
     const A=rgba[a+3]?(1-s)*(1-t):0,B=rgba[b+3]?s*(1-t):0,C=rgba[c+3]?(1-s)*t:0,D=rgba[e+3]?s*t:0
     for(let i=0;i<3;i++)d[j+i]=(rgba[a+i]*A+rgba[b+i]*B+rgba[c+i]*C+rgba[e+i]*D)/(A+B+C+D)
     d[j+3]=255
   }
 }
 g.putImageData(im,0,0)
}
export function mapCSV(job,packed){
 const {nx,s,plan,options:o}=job,ny=nx/2
 const fixed=[nx,ny,plan.selected.join('+'),plan.start,plan.days,+plan.seasonal,o.kind,s.frequency,s.amplitude,s.inclination,s.psi,o.mass,o.ecc,o.foreground,...IDS.flatMap(k=>[plan.duty[k],o.oms[k],o.acc[k]])]
 const rows=[['lon_deg','lat_deg','solid_angle_sr',...layers.flatMap(id=>['snr','antenna_rms','area90_deg2','status'].map(k=>id+'_'+k)),'snr_gain','nx','ny','included','start_s','days','seasonal','source','f2_Hz','h0','inclination_deg','psi_deg','chirp_mass_solar','eccentricity','residual_years',...IDS.flatMap(k=>[k+'_duty',k+'_optical_scale',k+'_acceleration_scale'])].join(',')]
 for(let i=0;i<nx*ny;i++){
   const r=[...center(i,nx),4*Math.PI/(nx*ny)]
   let best=0
   for(let j=0;j<4;j++){
     const offset=i*width+j*4
     for(let k=0;k<3;k++){const v=packed[offset+k];r.push(Number.isFinite(v)?v:'')}
     r.push(status[packed[offset+3]]||'invalid')
     if(plan.selected.includes(layers[j]))best=Math.max(best,packed[offset]||0)
   }
   rows.push([...r,best>0?packed[i*width+12]/best:'',...fixed].join(','))
 }
 return rows.join('\n')+'\n'
}
