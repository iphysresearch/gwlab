import {IDS} from './model.mjs'
import {colors} from './chart.mjs'
import {paintGrid,project,invert,color} from './atlas32.mjs'
import {galacticPlane} from './globe32.mjs'
import {budget} from './science32.mjs'
const tau=2*Math.PI
const pow=n=>'10'+String(n).split('').map(s=>s==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[+s]).join('')
export const fmt=x=>x==null||!isFinite(x)?'—':x===0?'0':x>=1e4||x<.001?x.toExponential(2).replace('e-','e−'):(+x.toPrecision(4)).toString()
function context(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(2,devicePixelRatio||1)
 canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)
 const g=canvas.getContext('2d')
 g.scale(r,r);g.font=(w<440?'10':'12')+'px system-ui';g.textBaseline='middle';g.textAlign='center'
 return {g,w,h,r}
}
function geometry(c){
 const x=c.clientWidth/2,y=c.clientHeight/2
 const a=Math.min(x-(x<225?9:18),2*y-12)
 return {x,y,a,b:a/2}
}
export function clickMap(c,e){
 const {x,y,a,b}=geometry(c),rect=c.getBoundingClientRect()
 return invert((e.clientX-rect.left-x)/a,(y+rect.top-e.clientY)/b)
}
const fields=new WeakMap()
export function map(canvas,grid,lon,lat){
 const {x,y,a,b}=geometry(canvas)
 if(a<=0)return
 const {g,r,w}=context(canvas)
 g.fillStyle='#112738'
 g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fill()
 if(grid){
   let img=fields.get(grid)
   const h=Math.ceil(r*2*b)
   if(!img||img.height!==h){
     img=document.createElement('canvas');img.width=h*2;img.height=h
     paintGrid(img.getContext('2d'),2*h,h,grid)
     fields.set(grid,img)
   }
   g.drawImage(img,x-a,y-b,2*a,2*b)
 }
 const xy=(l,p)=>{const [u,v]=project(l,p);return [x+a*u,y-b*v]}
 g.beginPath()
 for(let l=0;l<=360;l+=45){
   g.moveTo(x,y+b)
   for(let p=-90;p<=90;p++)g.lineTo(...xy(l,p))
 }
 for(let p=-60;p<=60;p+=30){
   g.moveTo(...xy(0,p));g.lineTo(...xy(360,p))
 }
 g.strokeStyle='rgba(225,247,255,.44)';g.lineWidth=.75;g.stroke()
 g.beginPath();let last=NaN
 for(let k=0;k<=720;k++){
   const p=galacticPlane(k/2)
   g[Math.abs(p.lon-last)<180?'lineTo':'moveTo'](...xy(p.lon,p.lat))
   last=p.lon
 }
 g.setLineDash([5,4]);g.strokeStyle='#432d3766';g.lineWidth=3;g.stroke()
 g.lineWidth=1.35;g.strokeStyle='#ffe5ae';g.stroke();g.setLineDash([])
 g.fillStyle='white';g.lineJoin='round';g.lineWidth=3;g.strokeStyle='#09223795'
 function text(t,i,j){g.strokeText(t,i,j);g.fillText(t,i,j)}
 for(let l=45;l<360;l+=w<420?90:45)text(l+'°',xy(l,0)[0],y+9)
 for(let p=-60;p<=60;p+=30)if(p)text((p>0?'+':'')+p+'°',x,xy(180,p)[1]+(p>0?-8:8))
 const [sx,sy]=xy(lon,lat)
 g.beginPath();g.arc(sx,sy,7,0,tau)
 for(let d=0;d<tau;d+=tau/4){
   g.moveTo(sx+5*Math.cos(d),sy+5*Math.sin(d));g.lineTo(sx+13*Math.cos(d),sy+13*Math.sin(d))
 }
 g.lineWidth=4;g.strokeStyle='#091a30';g.stroke();g.lineWidth=1.85;g.strokeStyle='white';g.stroke()
}
export function legend(canvas,grid,value,en){
 const {g,w}=context(canvas),l=28,r=w-l
 if(w<=56)return
 g.fillStyle='#b5cbda'
 if(!grid?.valid){g.fillText(grid?(en?'No valid estimates':'无有效估计'):'…',w/2,16);return}
 const paint=g.createLinearGradient(l,0,r,0)
 for(let i=0;i<=70;i++)paint.addColorStop(i/70,'rgb('+color(i/70)+')')
 g.fillStyle=grid.flat?'rgb('+color(.5)+')':paint;g.fillRect(l,6,r-l,7)
 g.fillStyle='#c4d9e9'
 const n=w<360?2:4
 for(let i=0;i<=n;i++){
   if(grid.flat&&i!==n/2)continue
   const u=i/n,v=grid.log?grid.max*(grid.min/grid.max)**u:grid.min+(grid.max-grid.min)*u
   g.fillText(fmt(v),l+u*(r-l),27)
 }
 if(value!=null&&Number.isFinite(value)){
   const x=l+(r-l)*Math.max(0,Math.min(1,grid.scale(value)))
   g.strokeStyle='#061523';g.fillStyle='white';g.beginPath()
   g.moveTo(x-4,1);g.lineTo(x+4,1);g.lineTo(x,10);g.closePath();g.fill();g.stroke()
 }
}
export const fgColor='#ff92b6'
export function spectra(o){
 return Array.from({length:601},(_,i)=>{
   const f=i===600?.1:.0001*10**(i/200)
   return {f,det:IDS.map(id=>budget(id,f,o))}
 })
}
export function noiseCSV(rows,o){
 const header=['frequency_Hz','residual_years','confusion_asd',...IDS.flatMap(id=>['oms_factor','acc_factor','oms_asd','acc_asd','instrument_asd','total_asd'].map(k=>id+'_'+k))]
 return [header,...rows.map(({f,det})=>[f,o.foreground,det[0].foregroundAsd,...det.flatMap((b,i)=>[o.oms[IDS[i]],o.acc[IDS[i]],...[b.asdOms,b.asdAcc,b.instrumentAsd,b.asd].map(v=>Number.isFinite(v)?v:'')])])].map(a=>a.join(',')).join('\n')+'\n'
}
const left=w=>w<440?36:52
export function clickFreq(c,e){
 const l=left(c.clientWidth)
 const u=(e.clientX-c.getBoundingClientRect().left-l)/(c.clientWidth-17-l)
 return Math.min(.1,.0001*10**(3*Math.max(0,Math.min(1,u))))
}
export function plotNoise(canvas,rows,freq,fg){
 const {g,w,h}=context(canvas)
 const l=left(w),r=w-17,t=32,b=h-32
 if(r<l)return
 const x=f=>l+(r-l)*Math.log10(f/1e-4)/3
 const y=a=>b-(b-t)*(Math.log10(a)+21)/6
 g.strokeStyle='#254358';g.fillStyle='#b3cbdc'
 g.beginPath()
 for(const m of [0.1,0.2,0.5,1,2,5,10,20,50,100]){
   const xx=x(m/1000)
   g.moveTo(xx,b);g.lineTo(xx,t)
   if(w>380||![.2,2,20].includes(m))g.fillText(m,xx,b+16)
 }
 g.textAlign='right'
 for(let i=-21;i<=-15;i++){
   const yy=y(10**i)
   g.moveTo(l,yy);g.lineTo(r,yy);g.fillText(pow(i),l-5,yy)
 }
 g.stroke()
 g.fillText('mHz',r,13);g.textAlign='left';g.fillText('ASD  /  Hz⁻¹ᐟ²',l,13)
 g.save();g.beginPath();g.rect(l,t,r-l,b-t);g.clip()
 function trace(line,fn,dash=[]){
   g.setLineDash(dash);g.strokeStyle=line;g.lineWidth=dash.length?1.5:2;g.beginPath()
   let on=false
   for(const row of rows){
     const v=fn(row.det)
     if(!Number.isFinite(v)||v<=0){on=false;continue}
     g[on?'lineTo':'moveTo'](x(row.f),y(v));on=true
   }
   g.stroke()
 }
 if(fg){
   for(const [i,id] of IDS.entries())trace(colors[id]+'99',d=>d[i].instrumentAsd,[2,4])
   trace(fgColor,d=>d[0].foregroundAsd,[7,4])
 }
 for(const [i,id] of IDS.entries())trace(colors[id],d=>d[i].asd)
 const xx=x(freq)
 g.strokeStyle='white';g.lineWidth=1;g.beginPath();g.moveTo(xx,t);g.lineTo(xx,b);g.stroke()
 g.restore()
 g.fillStyle='#061321';g.fillRect(Math.max(l,Math.min(r-73,xx-36)),2,73,20)
 g.textAlign='center';g.fillStyle='white';g.fillText(fmt(freq*1e3)+' mHz',Math.max(l+36,Math.min(r-36,xx)),13)
}
