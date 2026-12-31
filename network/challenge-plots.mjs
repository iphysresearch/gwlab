export const colors=['#7ae4ef','#ffbe74','#b7a5ff']
export const short=(v,digits=3)=>Number.isFinite(v)?String(+v.toPrecision(digits)):'—'
function begin(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio||1)
 if(!w||!h)return
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 const g=canvas.getContext('2d')
 g.scale(d,d)
 g.font='11px system-ui';g.textBaseline='middle'
 function line(x,y,u,v,color='#193347'){
  g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 function text(x,y,t,align='left',color='#b6cfdd'){
  g.textAlign=align;g.fillStyle=color;g.fillText(t,x,y)
 }
 return {w,h,g,line,text}
}
export function spectrum(canvas,a,scale,log,cursor,empty){
 const context=begin(canvas)
 if(!context)return
 const {w,h,g,line,text}=context,L=48,R=w-17,T=22,B=h-27,maxIdx=a.bins-1
 const x=k=>L+(R-L)*(log?Math.log(k)/Math.log(maxIdx):(k-1)/(maxIdx-1))
 const power=scale==='PSD'?1:.5
 let top=-Infinity,bot=Infinity
 for(let i=0;i<3;i++)for(let k=1;k<a.bins;k++){
  const p=a.psd[i][k]
  if(!(p>0))continue
  const q=Math.log10(p)*power
  top=Math.max(top,q);bot=Math.min(bot,q)
 }
 text(L,T-13,scale+(power===1?' · 1/Hz':' · 1/√Hz'))
 for(let j=0;j<3;j++)text(R-76+32*j,T-13,'━ '+a.basis[j],'center',colors[j])
 if(!Number.isFinite(top)){text((L+R)/2,h/2,empty,'center');return}
 top=Math.ceil(top+.03);bot=Math.floor(bot-.03)
 const y=q=>B-(q-bot)*(B-T)/(top-bot)
 for(let i=bot;i<=top;i+=Math.max(1,Math.ceil((top-bot)/6))){
  line(L,y(i),R,y(i));text(L-6,y(i),'1e'+i,'right')
 }
 const ticks=[]
 if(log){
  for(let i=Math.floor(Math.log10(1000*a.df));i<=Math.ceil(Math.log10(1000*a.df*maxIdx));i++){
   for(const m of [1,2,5]){
    const k=m*10**i/(1000*a.df)
    if(k>=1&&k<=maxIdx)ticks.push(k)
   }
  }
 }else{
  const n=w<450?3:6
  for(let i=1;i<=n;i++)ticks.push(i*maxIdx/n)
 }
 let last=-100
 for(const k of ticks){
  const X=x(k)
  line(X,T,X,B)
  if(X-last>=47&&X<w-39){text(X,B+14,short(1e3*a.df*k),'center');last=X}
 }
 text(w-1,B+14,'mHz','right')
 // Preserve each pixel column's extrema so narrow lines do not disappear.
 for(let j=2;j>=0;j--){
  g.strokeStyle=colors[j];g.lineWidth=1.12;g.beginPath()
  let i=1,drawn=false
  while(i<=maxIdx){
   let hi=0,lo=Infinity
   const X=Math.floor(x(i))
   while(i<=maxIdx&&Math.floor(x(i))===X){
    const p=a.psd[j][i++]
    if(p>0){hi=Math.max(hi,p);lo=Math.min(lo,p)}
   }
   if(hi===0){drawn=false;continue}
   const y1=y(Math.log10(lo)*power),y2=y(Math.log10(hi)*power)
   if(drawn)g.lineTo(X,y1);else g.moveTo(X,y1)
   if(y2!==y1)g.lineTo(X,y2)
   drawn=true
  }
  g.stroke()
 }
 const X=x(cursor)
 g.lineWidth=1;line(X,T,X,B,'#d8f9ffbd')
 for(let j=0;j<3;j++)if(a.psd[j][cursor]>0){
  g.fillStyle=colors[j];g.beginPath();g.arc(X,y(power*Math.log10(a.psd[j][cursor])),3.3,0,2*Math.PI);g.fill()
 }
 return px=>{
  const q=Math.max(0,Math.min(1,(px-L)/(R-L)))
  return Math.round(log?maxIdx**q:1+q*(maxIdx-1))
 }
}
export function timeline(canvas,a){
 const context=begin(canvas)
 if(!context)return
 const {w,h,g,line,text}=context,L=24,R=w-13,bw=Math.floor(R-L),bh=(h-23)/3
 let peak=0
 for(const channel of a.data)for(const value of channel)if(Number.isFinite(value))peak=Math.max(peak,Math.abs(value))
 for(let j=0;j<3;j++){
  const mid=(j+.5)*bh
  text(4,mid,a.basis[j],'left',colors[j]);line(L,mid,R,mid)
  g.strokeStyle=colors[j];g.beginPath()
  for(let x=0;x<bw;x++){
   let lo=Infinity,hi=-Infinity,gap=false
   for(let i=Math.floor(a.n*x/bw);i<Math.ceil(a.n*(x+1)/bw);i++){
    const v=a.data[j][i]
    if(!Number.isFinite(v)){gap=true;continue}
    lo=Math.min(lo,v);hi=Math.max(hi,v)
   }
   if(gap){g.fillStyle='#f7b4654d';g.fillRect(L+x,mid-bh*.43,1,bh*.86)}
   if(hi>=lo){
    const scale=bh*.43/(peak||1)
    g.moveTo(L+x,mid-hi*scale-.35);g.lineTo(L+x,mid-lo*scale+.35)
   }
  }
  g.stroke()
 }
 const n=bw<475?3:6
 for(let i=0;i<=n;i++){
  text(L+bw*i/n,h-10,short((a.t1-a.t0)*i/n/86400,4),i===0?'left':i===n?'right':'center')
 }
 return peak
}
