'use strict'
// Offline checks of the published arrays. Re-extracting them from the
// one-million-row HDF5 is optional and covered by population33-build.py.
const assert=require('node:assert/strict')
const rad=Math.PI/180
const close=(a,b,t)=>assert(Math.abs(a-b)<=t,a+' vs '+b)
const direction=({lon,lat})=>[Math.cos(lon*rad)*Math.cos(lat*rad),Math.sin(lon*rad)*Math.cos(lat*rad),Math.sin(lat*rad)]
;(async()=>{
 const {catalog,nodes,sourceFor,sources,ecliptic}=await import('../static/network/population33.mjs')
 const {budget}=await import('../static/network/science32.mjs')
 const {galacticPlane}=await import('../static/network/globe32.mjs')
 const em=catalog.filter(x=>x.kind==='verification')
 const syn=catalog.filter(x=>x.kind==='synthetic')
 assert.equal(em.length,13);assert.equal(syn.length,1705)
 assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length)
 assert.equal(new Set(syn.map(x=>x.row)).size,syn.length)
 assert.equal(sourceFor('bad-key'),null)
 const classes={}
 let maxStrainError=0,minProxy=Infinity
 for(const x of catalog){
   classes[x.className]=(classes[x.className]||0)+1
   assert(x.selectable)
   assert.equal(sources[x.source].license,'CC BY 4.0')
   const p=sourceFor(x.id)
   assert(p.lon>=0&&p.lon<360&&Math.abs(p.lat)<=90)
   assert(p.psi>=0&&p.psi<=180&&p.inclination>=0&&p.inclination<=180&&p.phase>=0&&p.phase<=360)
   assert(p.amplitude>=.01e-21&&p.amplitude<=1e-20&&p.frequency>=.0001&&p.frequency<=.1)
   close(p.frequency*x.period,2,1e-14)
   // Independent circular quadrupole calculation via the Kepler separation.
   const muSun=1.3271244e20,c=299792458,kpc=1000*149597870700*648000/Math.PI
   const sep=Math.cbrt(muSun*(x.m1+x.m2)*(x.period/(2*Math.PI))**2)
   const h=4*muSun**2*x.m1*x.m2/(c**4*sep*x.distance*kpc)
   maxStrainError=Math.max(maxStrainError,Math.abs(h/x.amplitude-1))
   if(x.kind==='verification'){
     assert.equal(x.psi,null);assert.equal(x.phase,null)
     assert(x.distanceError>0)
     assert.equal(p.psi,0);assert.equal(p.phase,0)
     // Position designations encode the first four digits of right ascension.
     const [a,b,d]=direction(p),eps=84381.448/3600*rad
     const ra=(Math.atan2(b*Math.cos(eps)-d*Math.sin(eps),a)/rad+360)%360
     const match=x.name.match(/J(\d\d)(\d\d)/)
     assert.equal(Math.floor(ra*4),60*Number(match[1])+Number(match[2]),x.id)
   }else{
     assert.equal(x.source,'cosmic')
     assert(x.row>=0&&x.row<1030152&&x.distance<=30)
     const proxy=p.amplitude*Math.sqrt(.8*4*365.25*86400)/budget('lisa',p.frequency,{foreground:4}).asd
     minProxy=Math.min(minProxy,proxy)
   }
 }
 assert(minProxy>=7)
 assert(maxStrainError<1e-12)
 assert.deepEqual(classes,{verification:6,detectable:7,HeHe:388,COHe:1148,COCO:130,ONeX:39})
 close(sourceFor('ztf1539').amplitude/1e-21,.18804831,1e-8)
 close(sourceFor('sdss0106').lon,11.45814543,.00003)
 close(sourceFor('sdss0106').lat,-15.79274311,.00003)
 assert.equal(em.find(x=>x.id==='sdss0106').positionSource,'kilic')
 for(let l=0;l<360;l+=3){
   const p=direction(ecliptic(l,0))
   direction(galacticPlane(l)).forEach((v,i)=>close(v,p[i],1e-12))
 }
 // Reference moments summed from 793,798 full-precision CEb60 directions.
 const target=[1,-.02155057614089341,-.6493940558286042,-.08225503644659451,
   .13269028258265764,.031031773403913845,.05553098984904529,
   .6760619296789974,.042417128025663865,.19124778773833964]
 const sums=target.map(()=>0)
 assert.equal(nodes.length,225)
 for(const n of nodes){
   assert(n.weight>0&&n.weight<1&&n.lon>=0&&n.lon<360&&Math.abs(n.lat)<=90)
   const [x,y,z]=direction(n)
   const values=[1,x,y,z,x*x,x*y,x*z,y*y,y*z,z*z]
   values.forEach((v,i)=>{sums[i]+=v*n.weight})
 }
 const momentError=Math.max(...sums.map((v,i)=>Math.abs(v-target[i])))
 assert(momentError<1e-12)
 console.log(JSON.stringify({passed:true,observed:em.length,synthetic:syn.length,classes,
   maxStrainError,minProxy,nodes:nodes.length,momentError}))
})().catch(e=>{console.error(e);process.exitCode=1})
