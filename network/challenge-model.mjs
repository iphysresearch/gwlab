// One common mask for all channels. No interpolation across gaps.
const finite=Number.isFinite
export const blockSize=8192
export const parts=['gb','mbhb','noise','emri','foreground','sgwb']
export const fail=code=>{throw new Error(code)}
export function allocate(n) {
 if(!Number.isInteger(n)||n<128||n>524288)fail('length')
 return Array.from({length:4},()=>new Float64Array(n))
}
export function demo(start,n){
 const out=allocate(n)
 let seed=7191
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)+.5)/4294967296
 for(let i=0;i<start+n;i++){
  const k=i-start,t=i*5
  out[0][k]=t
  for(let j=0;j<3;j++){
   const noise=Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random())
   const tone=(f,p)=>Math.sin(2*Math.PI*f*t+j*p)
   out[j+1][k]=(i>=19950&&i<20850)?NaN:1e-21*(noise+.38*tone(.003,2.1)+.11*tone(.0075,0))
  }
 }
 return out
}
// An MLDC TimeSeries descriptor is parsed as inert XML in the page.
export function layout({labels,encoding,length,records,cadence,offset},size){
 const names=labels.split(',').map(x=>x.trim())
 const hasTime=names[0]==='t', channels=names.slice(+hasTime).join(',')
 if(!['Xf,Yf,Zf','Xs,Ys,Zs'].includes(channels)||names.length!==records||
   !Number.isSafeInteger(length)||length<128||length*records*8!==size||
   !finite(cadence)||cadence<=0||!finite(offset))fail('xml')
 const fmt=encoding.replace(/\s/g,'')
 if(!/^Binary,(Little|Big)Endian$/i.test(fmt))fail('xml')
 return {kind:'MLDC',qty:channels[1]==='f'?'y':'h',path:labels,hasTime,little:/Little/i.test(fmt),
  total:length,records,cadence,offset,generation:null}
}
export function decode(bytes,info,i,n,out,offset){
 const data=new DataView(bytes)
 if(data.byteLength!==8*n*info.records)fail('read')
 let k=0
 for(let p=0;p<n;p++){
  if(!info.hasTime)out[0][offset+p]=info.offset+info.cadence*(i+p)
  for(let j=+(!info.hasTime);j<4;j++,k+=8)out[j][offset+p]=data.getFloat64(k,info.little)
 }
}
function fft(a,b){
 const n=a.length
 for(let i=1,j=0;i<n;i++){
  let m=n>>1
  while(j&m){j^=m;m>>=1}
  j|=m
  if(i<j){const z=a[i];a[i]=a[j];a[j]=z}
 }
 for(let h=1;h<n;h*=2){
  for(let k=0;k<h;k++){
   const c=Math.cos(Math.PI*k/h),s=-Math.sin(Math.PI*k/h)
   for(let i=k;i<n;i+=2*h){
    const j=i+h, x=a[j]*c-b[j]*s,y=b[j]*c+a[j]*s
    a[j]=a[i]-x;b[j]=b[i]-y;a[i]+=x;b[i]+=y
   }
  }
 }
}
function windowFFT(data,start,window){
 const n=window.length,re=new Float64Array(n),im=new Float64Array(n)
 let mean=0
 for(let i=0;i<n;i++)mean+=data[start+i]
 mean/=n
 for(let i=0;i<n;i++)re[i]=(data[start+i]-mean)*window[i]
 fft(re,im)
 return [re,im]
}
export function analyse(raw,basis,requested,cadence=null){
 if(!['XYZ','AET'].includes(basis))fail('basis')
 const [time,x,y,z]=raw,n=time.length
 if(n<128||n>524288||raw.length!==4||!raw.every(a=>a.length===n))fail('length')
 const dt=(time[n-1]-time[0])/(n-1)
 if(!finite(dt)||dt<1e-6||dt>86400||cadence!==null&&Math.abs(dt-cadence)>dt*1e-6)fail('grid')
 let size=requested
 if(!Number.isInteger(size)||size<64||size>131072||(size&(size-1)))fail('fft')
 while(size*2>n)size/=2
 const data=raw.slice(1).map(a=>Float64Array.from(a)),bad=new Uint32Array(n+1)
 const ss=[0,0,0]
 for(let i=0;i<n;i++){
  if(!finite(time[i])||i&&Math.abs(time[i]-time[i-1]-dt)>dt*1e-6)fail('grid')
  bad[i+1]=bad[i]
  if(!finite(x[i])||!finite(y[i])||!finite(z[i])){
   bad[i+1]++
   for(const a of data)a[i]=NaN
   continue
  }
  if(basis==='AET'){
   data[0][i]=(z[i]-x[i])/Math.SQRT2
   data[1][i]=(x[i]-2*y[i]+z[i])/Math.sqrt(6)
   data[2][i]=(x[i]+y[i]+z[i])/Math.sqrt(3)
  }
  for(let j=0;j<3;j++)ss[j]+=data[j][i]**2
 }
 if(!ss.every(finite))fail('range')
 const bins=size/2+1
 const [p,q,r,u,v]=Array.from({length:5},()=>new Float64Array(bins))
 const psd=[p,q,r]
 const w=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size))
 const norm=w.reduce((a,b)=>a+b*b,0)
 let used=0,total=0
 for(let start=0;start+size<=n;start+=size/2){
  total++
  if(bad[start+size]!==bad[start])continue
  const F=data.map(a=>windowFFT(a,start,w))
  used++
  for(let k=0;k<bins;k++){
   for(let j=0;j<3;j++)psd[j][k]+=F[j][0][k]**2+F[j][1][k]**2
   u[k]+=F[0][0][k]*F[1][0][k]+F[0][1][k]*F[1][1][k]
   v[k]+=F[0][0][k]*F[1][1][k]-F[0][1][k]*F[1][0][k]
  }
 }
 const coherence=new Float64Array(bins)
 for(let k=0;k<bins;k++){
  coherence[k]=(used<2||!p[k]||!q[k])?NaN:Math.min(1,(u[k]/p[k])*(u[k]/q[k])+(v[k]/p[k])*(v[k]/q[k]))
  const m=(k===0||k===size/2?1:2)*dt/(norm*used)
  for(const a of psd){
   a[k]=used?a[k]*m:NaN
   if(used&&!finite(a[k]))fail('range')
  }
 }
 return {n,dt,t0:time[0],t1:time[n-1],data,psd,basis,used,total,bins,coherence,size,df:1/(size*dt),
  missing:bad[n],rms:ss.map(a=>Math.sqrt(a/(n-bad[n])))}
}
