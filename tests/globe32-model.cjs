'use strict'
const assert=require('node:assert/strict')
;(async()=>{
 const {camera,projectSky,pickSky,galacticPlane,skySample}=await import('../static/network/globe32.mjs')
 const {brightStars}=await import('../static/network/stars32.mjs')
 const rad=Math.PI/180
 const xyz=(a,b)=>[Math.cos(a*rad)*Math.cos(b*rad),Math.sin(a*rad)*Math.cos(b*rad),Math.sin(b*rad)]
 function close(a,b,t=1e-10){assert(Math.abs(a-b)<t,[a,b,t])}
 const count=brightStars.length/4
 assert.equal(count,1637)
 const stars=new Map()
 for(let i=0;i<brightStars.length;i+=4){
   const [hip,lon,lat,mag]=brightStars.slice(i,i+4)
   assert(lon>=0&&lon<360000&&Math.abs(lat)<=90000&&mag<=500)
   if(hip)stars.set(hip,[lon,lat,mag])
 }
 assert.deepEqual(stars.get(32349),[104082,-39605,-144])
 assert.deepEqual(stars.get(91262),[285316,61733,3])
 // NGP in the J2000 ecliptic frame. l=0 should point to the Galactic center.
 const zero=galacticPlane(0)
 close(zero.lon,266.839524,1e-6);close(zero.lat,-5.536315,1e-6)
 const p=xyz(192.85948,27.12825),eps=84381.448*rad/3600
 const galPole=[p[0],p[1]*Math.cos(eps)+p[2]*Math.sin(eps),p[2]*Math.cos(eps)-p[1]*Math.sin(eps)]
 let worstDot=0
 for(let j=0;j<720;j++){
   const {lon,lat}=galacticPlane(j/2)
   const v=xyz(lon,lat)
   worstDot=Math.max(worstDot,Math.abs(v.reduce((a,x,i)=>a+x*galPole[i],0)))
 }
 assert(worstDot<1e-12)
 const base=camera(0,0)
 close(projectSky(90,0,base)[0],-1)
 close(projectSky(0,90,base)[1],-1)
 close(projectSky(180,0,base)[2],-1)
 assert.equal(pickSky(1.001,0,base),null)
 let points=0,worst=0
 for(const a of [0,120,180,256,359.999])for(const b of [-90,-70,0,30,89.999,90]){
   const view=camera(a,b)
   for(let lon=0;lon<360;lon+=7)for(let lat=-90;lat<=90;lat+=5){
     const [x,y,z]=projectSky(lon,lat,view)
     close(x*x+y*y+z*z,1)
     if(z<=1e-6)continue
     const back=pickSky(x,y,view)
     const q=xyz(lon,lat)
     const error=Math.hypot(...xyz(back.lon,back.lat).map((v,j)=>v-q[j]))
     worst=Math.max(worst,error);points++
   }
 }
 assert(worst<1e-8&&points>26000)
 // Equal-area centres must round-trip exactly, including at the seam.
 const nx=36,ny=18,rgba=new Uint8ClampedArray(4*nx*ny),grid={nx,ny,rgba}
 for(let j=0;j<nx*ny;j++)rgba.set([j%nx,Math.floor(j/nx),j%251,255],j*4)
 for(let j=0;j<nx*ny;j++){
   const lon=360*((j%nx)+.5)/nx,lat=Math.asin(2*(Math.floor(j/nx)+.5)/ny-1)/rad
   const color=skySample(grid,lon,lat)
   for(let k=0;k<4;k++)close(color[k],rgba[j*4+k])
 }
 for(const lon of [0,360,-360])close(skySample(grid,lon,0)[0],17.5)
 close(skySample(grid,0,-90)[1],0)
 close(skySample(grid,0,90)[1],17)
 rgba[3]=0
 assert.deepEqual(skySample(grid,0,-90),[0,0,0,0])
 close(skySample(grid,359,-90)[0],35)
 console.log(JSON.stringify({passed:true,count,points,worstChord:worst,galacticSamples:720,worstDot,cellCenters:nx*ny}))
})().catch(e=>{console.error(e);process.exitCode=1})
