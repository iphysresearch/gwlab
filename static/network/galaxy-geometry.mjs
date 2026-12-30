// East on the left, ecliptic north up. The exponential map avoids longitude
// wrapping and the coordinate singularity near the ecliptic poles.
import {camera} from './globe32.mjs'
const {PI,sin,cos,hypot}=Math
const rad=PI/180
export const vec=(lon,lat)=>[cos(lat*rad)*cos(lon*rad),cos(lat*rad)*sin(lon*rad),sin(lat*rad)]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export function ellipseOffsets(d,n=120){
 if(!d||d.status!=='ok'||!(d.major>0&&d.minor>0&&Number.isFinite(d.angle)))return []
 const ca=cos(rad*d.angle),sa=sin(rad*d.angle)
 return Array.from({length:n+1},(_,i)=>{
   const t=2*PI*i/n,a=d.major*cos(t),b=d.minor*sin(t)
   return [a*ca-b*sa,a*sa+b*ca]
 })
}
export function lift(s,points){
 const {west,down,center}=camera(s.lon,s.lat)
 return points.map(([east,north])=>{
   const r=hypot(east,north),k=r?sin(rad*r)/r:rad
   return center.map((z,i)=>z*cos(rad*r)-k*(east*west[i]+north*down[i]))
 })
}
export function track(frames,j,mode){
 const i=frames.findIndex(f=>f[mode].status==='ok')
 if(i<0||i>j||frames[j][mode].status!=='ok')return []
 const indices=new Set([i,Math.round(i+(j-i)*.33),Math.round(i+(j-i)*.66),j])
 return [...indices].map(index=>({index,day:frames[index].day,d:frames[index][mode]})).filter(q=>q.d.status==='ok')
}
export function closest(list,lon,lat,deg=6){
 const p=vec(lon,lat)
 let best=cos(rad*deg),hit=null
 for(const star of list){
   const d=dot(star.v,p)
   if(d>best){best=d;hit=star}
 }
 return hit
}
// Visual cue only. Each synthetic source deposits one count, independent
// of strain. The covariance uses a separate, normalized angular quadrature.
export function density(list,nx=224){
 const ny=nx/2,field=new Float64Array(nx*ny),rgba=new Uint8ClampedArray(nx*ny*4)
 const points=list.filter(s=>s.kind==='synthetic')
 for(const p of points){
   const x=p.lon*nx/360-.5,y=(1+sin(p.lat*rad))*ny/2-.5
   const k=Math.max(.22,cos(p.lat*rad))
   const hw=10/k,hh=Math.max(3,k*12)
   for(let j=Math.max(0,Math.floor(y-hh));j<=Math.min(ny-1,y+hh);j++)
    for(let i=Math.floor(x-hw);i<=x+hw;i++){
     const q=((j-y)/hh)**2+((i-x)/hw)**2
     if(q<1)field[j*nx+(i+nx)%nx]+=Math.exp(-6*q)
    }
 }
 let top=0
 for(const v of field)top=Math.max(top,v)
 field.forEach((v,i)=>{
   const u=Math.log1p(v)/Math.log1p(top||1)
   rgba.set([9+63*u+97*u**3,29+88*u,47+112*u-25*u**3,255],4*i)
 })
 return {nx,ny,rgba}
}
