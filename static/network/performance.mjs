// Views use SI internally. The tangent plane is displayed with east to the left.
import {IDS,DAY,YEAR} from './model.mjs'
import {noise} from './noise.mjs'
import {colors} from './chart.mjs'
import {sweep,bounds} from './analysis.mjs'

export const keys=[...IDS,'network'],ink={...colors,network:'#f0f8ff'}
export const num=x=>!Number.isFinite(x)?'—':x===0?'0':Math.abs(x)<.001||Math.abs(x)>=1e4?x.toExponential(2).replace('e+','e'):Number(x.toPrecision(3)).toString()
const superN=n=>[...String(n)].map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')
const dense=Array.from({length:601},(_,j)=>sweep(j))
const table=dense.map(f=>Object.fromEntries(IDS.map(id=>[id,noise(id,f)])))
export function active(plan,id,t){
 return plan.selected.includes(id)&&t>=plan.start&&t<=plan.start+plan.days*DAY&&
  !(id==='tianqin'&&plan.seasonal&&Math.floor(4*t/YEAR)%2===1)?plan.duty[id]:0
}
export function asdAt(data,plan,f,samples=null){
 const row={};let w=0
 for(const id of IDS){
   const model=samples?samples[id]:noise(id,f)
   const fraction=plan.adjust?data[id].live/plan.days:1
   row[id]=fraction>0?model.asd/Math.sqrt(fraction):null
   if(row[id]&&plan.selected.includes(id))w+=1/row[id]**2
 }
 row.network=w>0?1/Math.sqrt(w):null
 return row
}
export function rows(data,plan){
 return dense.map((f,j)=>({f,...asdAt(data,plan,f,table[j])}))
}
export function values(data,plan,t,f){
 if(plan.panel==='noise')return asdAt(data,plan,f)
 if(plan.panel==='sky')return Object.fromEntries(keys.map(id=>[id,data[id].area]))
 const xs=data.times,n=xs.length
 if(t<xs[0]||t>xs[n-1])return Object.fromEntries(keys.map(id=>[id,null]))
 let lo=0,hi=n-1
 while(hi>lo+1){
  const k=(lo+hi)>>1
  if(xs[k]>t)hi=k;else lo=k
 }
 const u=(t-xs[lo])/(xs[hi]-xs[lo])
 return Object.fromEntries(keys.map(id=>{
   const a=data[id].curve[lo],b=data[id].curve[hi]
   return [id,a==null||b==null?null:Math.sqrt((1-u)*a*a+u*b*b)]
 }))
}
function nice(x){
 const m=10**Math.floor(Math.log10(x))
 return [1,2,2.5,5,10].find(b=>b*m>=x)*m||m*10
}
export function drawPlan(canvas,data,plan,state,en,point,lines){
 const w=canvas.clientWidth,h=canvas.clientHeight,q=Math.min(devicePixelRatio||1,2)
 if(!w||!h)return
 const g=canvas.getContext('2d')
 if(canvas.width!==Math.round(w*q)||canvas.height!==Math.round(h*q)){
   canvas.width=Math.round(w*q);canvas.height=Math.round(h*q)
 }
 g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,w,h)
 const small=w<460,s=small?10:12,light='#d7e9fa',gray='#94afc5',grid='#203d53'
 const tr=(zh,eng)=>en?eng:zh
 function text(str,x,y,align='center',color=gray){
   g.font=s+'px system-ui,sans-serif';g.fillStyle=color
   g.textAlign=align;g.textBaseline='middle';g.fillText(str,x,y)
 }
 function line(a,b,color=grid,width=1){
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=color;g.lineWidth=width;g.stroke()
 }
 const {panel,selected}=plan
 const sky=panel==='sky',power=panel==='noise'
 const l=small?43:59,r=w-(small?14:25),top=33,b=h-(power?33:83)
 canvas.range=[l,r]
 function style(id){
   const combined=id==='network'
   g.strokeStyle=ink[id]
   g.lineWidth=combined?2.4:state.selected===id?2.2:1.6
   g.setLineDash(combined?[7,4]:[])
   g.globalAlpha=combined||selected.includes(id)?1:.43
 }
 if(sky){
   const ellipses=keys.filter(k=>data[k].area>0)
   if(!ellipses.length){
     text(tr('暂无可靠的局部椭圆','No resolved local ellipse'),w/2,h/2,'center',light);return
   }
   const zoom=plan.detail&&data.network.area>0
   const a=zoom?data.network.major:Math.max(...ellipses.map(id=>data[id].major))
   const unit=a<1/60?3600:a<1?60:1,symbol=unit===3600?'″':unit===60?'′':'°'
   const step=nice(a*unit/2.8),cx=w/2,cy=h/2+1,scale=Math.min(w-68,h-65)/2/(a*1.12)
   const dist=step*scale/unit
   g.save()
   g.beginPath();g.rect(28,24,w-56,h-48);g.clip()
   for(let i=0;i<Math.max(cx,cy)/dist;i++)for(const sign of [-1,1]){
     const x=cx+dist*i*sign,y=cy+dist*i*sign
     line([x,24],[x,h-24],i?grid:'#517994')
     line([28,y],[w-28,y],i?grid:'#517994')
   }
   for(const id of ellipses){
     const {major,minor,angle}=data[id]
     style(id)
     g.beginPath();g.ellipse(cx,cy,scale*major,scale*minor,angle*Math.PI/180,0,2*Math.PI)
     g.fillStyle=ink[id]+(id==='network'?'21':'09');g.fill();g.stroke()
   }
   g.restore()
   // Use one angular scale and thin labels independently of grid lines.
   const skip=Math.max(1,Math.ceil((small?46:58)/dist))
   for(let i=skip;i*dist<cx-32;i+=skip)for(const sign of [-1,1]){
     text(num(-sign*i*step).replace('-','−')+symbol,cx+sign*i*dist,h-11)
   }
   text(tr('黄北','North'),cx,12,'center',light)
   text(tr('东','E'),12,cy);text(tr('西','W'),w-12,cy)
   text('0',cx,h-11)
   text(tr('角偏移','Offset')+' ('+symbol+')',8,12,'left')
   text('90%',w-9,12,'right')
   g.beginPath();g.arc(cx,cy,2.5,0,Math.PI*2);g.fillStyle=light;g.fill()
   return
 }
 let xx,yy,xxAt
 if(power){
   const positive=lines.flatMap(v=>keys.map(k=>v[k])).filter(v=>v>0)
   const lower=positive.length?Math.floor(Math.log10(Math.min(...positive))):-21
   const upper=positive.length?Math.ceil(Math.log10(Math.max(...positive))):-16
   yy=value=>b-(Math.log10(value)-lower)*(b-top)/(upper-lower)
   xx=f=>l+(r-l)*Math.log10(f*1e4)/3
   for(let z=lower;z<=upper;z++){
     const y=yy(10**z)
     line([l,y],[r,y]);text('10'+superN(z),l-7,y,'right')
   }
   for(let z=-1;z<=2;z++)for(const p of [1,2,5]){
     const f=p*10**z
     if(f>100)continue
     const x=xx(f/1000)
     line([x,top],[x,b],p===1?grid:'#142a3d')
     if(p===1||!small)text(String(f),x,b+16)
   }
   text(tr('等效应变 ASD','Strain ASD')+'  /  Hz⁻¹ᐟ²',l,14,'left',light)
   text('mHz',r,14,'right')
   xxAt=xx(state.s.frequency)
 }else{
   const limit=nice((Math.max(...keys.map(id=>data[id].snr||0))||1)/4)
   yy=value=>b-value*(b-top)/(limit*4)
   xx=t=>l+(r-l)*(t-plan.start)/(plan.days*DAY)
   for(let i=0;i<=4;i++){
     const y=yy(limit*i)
     line([l,y],[r,y]);text(num(limit*i),l-7,y,'right')
   }
   const ticks=small?3:5
   for(let i=0;i<=ticks;i++){
     const d=plan.start/DAY+plan.days*i/ticks
     const x=xx(d*DAY)
     line([x,top],[x,b])
     text(String(+d.toFixed(2)),x,h-11,i===ticks?'right':'center')
   }
   text(tr('累积信噪比','Accumulated SNR'),l,14,'left',light)
   text(tr('模拟日','Simulation day'),r,14,'right')
   // The separate timeline strips show available intervals, including gaps.
   IDS.forEach((id,j)=>{
     const y=b+16+j*13
     line([l,y],[r,y],grid,4)
     text([tr('太极','Taiji'),'LISA',tr('天琴','TQ')][j],l-7,y,'right',ink[id])
     for(let k=0;k<4;k++){
       const x1=Math.max(l,xx(k*YEAR/4)),x2=Math.min(r,xx((k+1)*YEAR/4))
       if(x1>=x2||id==='tianqin'&&plan.seasonal&&k%2)continue
       g.globalAlpha=plan.duty[id]*(selected.includes(id)?1:.43)
       line([x1,y],[x2,y],ink[id],4)
       g.globalAlpha=1
     }
   })
   xxAt=xx(state.t)
 }
 g.save()
 g.beginPath();g.rect(l-1,top-2,r-l+2,b-top+4);g.clip()
 for(const id of keys){
   style(id);g.beginPath()
   const length=power?lines.length:data.times.length
   let moved=false
   for(let i=0;i<length;i++){
     const v=power?lines[i][id]:data[id].curve[i]
     if(v==null||power&&v<=0){moved=false;continue}
     const x=xx(power?lines[i].f:data.times[i]),y=yy(v)
     if(!moved){g.moveTo(x,y);moved=true}else g.lineTo(x,y)
   }
   g.stroke()
 }
 g.restore()
 if(xxAt<l-.01||xxAt>r+.01)return
 line([xxAt,top-5],[xxAt,power?b:b+48],'#c2dfebad')
 for(const id of keys){
   if(point[id]==null)continue
   g.beginPath();g.arc(xxAt,yy(point[id]),id==='network'?4.5:3.5,0,2*Math.PI)
   g.fillStyle=ink[id];g.strokeStyle='#06131f';g.lineWidth=1.5;g.fill();g.stroke()
 }
}
export function bindPlan(canvas,move){
 const choose=e=>{
   if(!canvas.range||canvas.getAttribute('role')!=='slider')return
   const [l,r]=canvas.range
   move(bounds((e.clientX-canvas.getBoundingClientRect().left-l)/(r-l),0,1))
 }
 canvas.onpointerdown=e=>{
   if(e.button||canvas.getAttribute('role')!=='slider')return
   canvas.setPointerCapture(e.pointerId);choose(e)
 }
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))choose(e)}
 canvas.onkeydown=e=>{
   if(canvas.getAttribute('role')!=='slider')return
   const key={ArrowLeft:-1,ArrowRight:1,Home:-Infinity,End:Infinity}[e.key]
   if(!key)return
   e.preventDefault();move(null,key*(e.shiftKey?10:1))
 }
}
