'use strict'
const assert=require('node:assert/strict')
const near=(a,b,t=1e-10)=>assert(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),a+' ≠ '+b)
;(async()=>{
 const {analyse,demo,allocate,layout,decode}=await import('../static/network/challenge-model.mjs')
 const n=256,m=128
 const data=allocate(n)
 for(let i=0;i<n;i++){
  data[0][i]=10+2*i
  data[1][i]=Math.sin(i*.65)+.6
  data[2][i]=3*data[1][i]
  data[3][i]=Math.cos(i*.13)
 }
 const result=analyse(data,'XYZ',m,2)
 const rotated=analyse(data,'AET',m)
 assert.equal(result.used,3)
 assert.equal(result.df,1/(2*m))
 // Direct DFT of the same tapered segments, including DC and Nyquist.
 let maxError=0
 for(let k=0;k<=m/2;k++){
  let sum=0
  for(let s=0;s+m<=n;s+=m/2){
   const mean=data[1].slice(s,s+m).reduce((x,y)=>x+y)/m
   let re=0,im=0,norm=0
   for(let j=0;j<m;j++){
    const win=Math.sin(j*Math.PI/m)**2,a=win*(data[1][s+j]-mean)
    re+=a*Math.cos(2*Math.PI*j*k/m);im-=a*Math.sin(2*Math.PI*j*k/m);norm+=win*win
   }
   sum+=(re*re+im*im)*(k===0||k===m/2?1:2)*2/norm
  }
  maxError=Math.max(maxError,Math.abs(result.psd[0][k]-sum/3))
  near(result.psd[0][k],sum/3)
  near(result.coherence[k],1)
  near(result.psd.reduce((a,b)=>a+b[k],0),rotated.psd.reduce((a,b)=>a+b[k],0))
 }
 data[2][65]=NaN
 const withGap=analyse(data,'XYZ',m)
 assert.equal(withGap.missing,1);assert.equal(withGap.used,1)
 assert(withGap.coherence.every(Number.isNaN))
 assert(withGap.data.every(a=>Number.isNaN(a[65])))
 data[3][188]=Infinity
 const empty=analyse(data,'XYZ',m)
 assert.equal(empty.used,0)
 assert(empty.psd.every(a=>a.every(Number.isNaN)))
 data[0][100]+=.2
 assert.throws(()=>analyse(data,'AET',m),/grid/)
 const a=analyse(demo(0,65536),'AET',8192)
 assert.equal(a.used,12)
 assert.equal(a.missing,900)
 assert.equal(a.total,15)
 const peak=a.psd.map(y=>y.indexOf(Math.max(...y))*a.df)
 near(peak[0],.003,a.df/2);near(peak[2],.0075,a.df/2)
 for(const time of [true,false])for(const little of [true,false])for(const qty of ['h','y']){
  const labels=(time?'t,':'')+(qty==='h'?'Xs,Ys,Zs':'Xf,Yf,Zf')
  const records=time?4:3
  const desc={labels,encoding:'Binary,'+(little?'LittleEndian':'BigEndian'),length:n,records,cadence:12,offset:600}
  const size=n*records*8,meta=layout(desc,size)
  assert.throws(()=>layout(desc,size-1),/xml/)
  assert.throws(()=>layout({...desc,labels:'x,y,z'},size),/xml/)
  assert.equal(meta.qty,qty)
  const out=allocate(n),buffer=new ArrayBuffer(size),d=new DataView(buffer)
  for(let i=0;i<n*records;i++)d.setFloat64(i*8,i+.5,little)
  decode(buffer.slice(0,records*8*83),meta,0,83,out,0)
  decode(buffer.slice(records*8*83),meta,83,n-83,out,83)
  assert.equal(out[0][93],time?372.5:600+93*12)
  assert.equal(out[3][93],94*records-.5)
 }
 console.log(JSON.stringify({passed:true,maxError,peak,valid:a.used,total:a.total,missing:a.missing,xmlLayouts:8}))
})().catch(e=>{console.error(e);process.exitCode=1})
