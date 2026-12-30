import {coordinates} from './bayes-model.mjs'
const {abs,PI,sin,cos,sqrt,log,exp,min,max,ceil,floor}=Math
const rad=PI/180,cyan='#82eee3',gold='#ffca7b',ink='#bad4e7'
export const fmt=x=>Number.isFinite(x)?+x.toPrecision(4)+'':'—'
function canvas(c){
 const w=c.clientWidth,h=c.clientHeight,d=min(2,window.devicePixelRatio||1)
 c.width=w*d;c.height=h*d
 const g=c.getContext('2d');g.scale(d,d);g.font='12px system-ui';g.textBaseline='middle'
 return {g,w,h,d}
}
const stops=[[6,20,33],[36,72,133],[86,61,149],[206,84,142],[255,151,85],[255,239,178]]
const ramp=Array.from({length:256},(_,i)=>{
 const k=i/255*5,t=min(4,floor(k))
 return stops[t].map((v,j)=>Math.round(v+(stops[t+1][j]-v)*(k-t)))
})
export const fraction=p=>-Math.log1p(-p)/Math.LN10
function stroke(g,pts,col,width=1,dash=[]){
 g.beginPath();for(const [x,y] of pts)g.lineTo(x,y)
 g.strokeStyle=col;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.setLineDash([])
}
function label(g,x,y,text,align='center'){
 g.textAlign=align;g.fillStyle=ink;g.fillText(text,x,y)
}
export function sky(c,data,level,all,tr){
 const {g,w,h,d}=canvas(c),f=data.fisher,k=sqrt(fraction(level))
 const {cells,map,p90}=data,mode=p90.best
 const left=44,top=15,width=w-left-12,height=h-52
 const tail=cells.filter(p=>p.logp>=p90.cut)
 // Local automatic crop. Full view always displays 4π, including remote modes.
 const reach=max(.0001,Math.hypot(mode.u,mode.v),f.major?f.major*rad:0)
 const r=1.24*tail.reduce((r,p)=>{
   const dist=Math.hypot(p.u,p.v)
   return dist<max(.02,reach*3)||(!f.major&&dist<1)?max(r,dist):r
 },reach)
 const sx=all?PI:min(PI,r*max(1,width/height)),sy=all?1:min(1,r*max(1,height/width))
 const X=u=>left+width*(1-u/sx)/2,Y=v=>top+height*(1-v/sy)/2
 const nx=Math.round(width*d),ny=Math.round(height*d),tile=g.createImageData(nx,ny)
 const field=new Float32Array(nx*ny).fill(-1000)
 for(const p of cells){
   const x0=max(0,Math.round(nx*.5*(1-(p.u+p.a)/sx))),x1=min(nx,Math.round(nx*.5*(1-(p.u-p.a)/sx)))
   const y0=max(0,Math.round(ny*.5*(1-(p.v+p.h)/sy))),y1=min(ny,Math.round(ny*.5*(1-(p.v-p.h)/sy)))
   if(x0>=x1||y0>=y1)continue
   for(let y=y0;y<y1;y++)field.fill(p.logp-p90.peak,y*nx+x0,y*nx+x1)
 }
 const z=(level===.9?p90:data.p50).cut-p90.peak
 const edge=ceil(d)
 for(let y=0,i=0;y<ny;y++)for(let x=0;x<nx;x++,i++){
   const p=field[i],border=p>=z&&(x>=edge&&field[i-edge]<z||x<nx-edge&&field[i+edge]<z||y>=edge&&field[i-nx*edge]<z||y<ny-edge&&field[i+nx*edge]<z)
   const col=border?[119,255,236]:ramp[min(255,max(0,Math.round(255+255*p/8)))]
   tile.data[4*i]=col[0];tile.data[4*i+1]=col[1];tile.data[4*i+2]=col[2];tile.data[4*i+3]=255
 }
 g.putImageData(tile,Math.round(left*d),Math.round(top*d))
 const ticks=(v)=>{const a=10**floor(Math.log10(v));return [1,2,5,10].find(b=>b*a>=v)*a}
 const dx=ticks(sx/rad/(width>420?3.9:2.3)),dy=ticks(Math.asin(sy)/rad/3.2)
 for(let j=-floor(sx/rad/dx);j<=floor(sx/rad/dx);j++){
   const x=X(j*dx*rad);stroke(g,[[x,top],[x,top+height]],'#b2d6ef26')
   label(g,x,top+height+13,+(j*dx).toFixed(4)+'°')
 }
 for(let j=-floor(Math.asin(sy)/rad/dy);j<=floor(Math.asin(sy)/rad/dy);j++){
   const y=Y(sin(j*dy*rad));stroke(g,[[left,y],[left+width,y]],'#b2d6ef26')
   label(g,left-5,y,+(j*dy).toFixed(4)+'°','right')
 }
 label(g,left+width/2,h-6,tr('向东 ←    相对经度    → 向西','East ←    Relative longitude    → West'))
 g.save();g.beginPath();g.rect(left,top,width,height);g.clip()
 if(f.major){
   const a=f.angle*rad,pts=[]
   for(let i=0;i<=240;i++){
     const p=i*PI/120,e=f.major*cos(p)*rad*k,n=f.minor*sin(p)*rad*k
     const x=e*cos(a)-n*sin(a),y=e*sin(a)+n*cos(a),t=Math.hypot(x,y),v=sin(t)/t
     pts.push([X(Math.atan2(x*v,cos(t))),Y(y*v)])
   }
   stroke(g,pts,'#132234',4,[6,4]);stroke(g,pts,gold,2,[6,4])
 }
 const cx=X(0),cy=Y(0)
 for(const [color,width] of [['#051021',4],['white',1.8]]){
   stroke(g,[[cx-8,cy],[cx+8,cy]],color,width)
   stroke(g,[[cx,cy-8],[cx,cy+8]],color,width)
   g.beginPath();g.arc(X(mode.u),Y(mode.v),5,0,PI*2);g.lineWidth=width;g.strokeStyle=color;g.stroke()
 }
 g.restore()
 const coords=document.getElementById('coords')
 function show(l,b,prefix){coords.textContent=prefix+'  λ '+l.toFixed(3)+'°   β '+b.toFixed(3)+'°'}
 c.onpointerleave=()=>show(map.lon,map.lat,'MAP')
 c.onpointermove=e=>{
   const x=(e.offsetX-left)/width,y=(e.offsetY-top)/height
   if(min(x,y,1-x,1-y)<0)return c.onpointerleave()
   const {l,b}=coordinates(data.center,(1-2*x)*sx,(1-2*y)*sy)
   show((l/rad%360+360)%360,b/rad,tr('黄道','Ecliptic'))
 }
 c.onpointerleave()
 return cells.reduce((sum,p)=>sum+(abs(p.u)<=sx&&abs(p.v)<=sy?p.prob:0),0)
}
export function profile(c,data,level,tr){
 const {g,w,h}=canvas(c),x0=35,y0=22,W=w-x0-12,H=h-y0-31
 const m=data.fisher.area
 let t=0,p=0
 const ordered=data.cells.slice().sort((a,b)=>b.logp-a.logp)
 const extent=max(data.p90.area*1.7,(m||0)*1.45)
 const xmax=min(4*PI/rad**2,extent)
 const X=v=>x0+v*W/xmax,Y=v=>y0+(1-v)*H
 for(const v of [0,.25,.5,.75,1]){
   stroke(g,[[x0,Y(v)],[x0+W,Y(v)]],'#2a4356')
   label(g,x0-6,Y(v),v*100,'right')
 }
 label(g,x0,8,tr('累计概率 / %','Enclosed probability / %'),'left')
 for(let i=0;i<4;i++)label(g,X(xmax*i/4),h-16,fmt(xmax*i/4))
 label(g,w-5,h-16,'deg²','right')
 stroke(g,[[x0,Y(level)],[w-12,Y(level)]],'#a0b9cf',1,[2,4])
 const pts=[[x0,Y(0)]]
 for(const b of ordered){
   p+=b.prob;t+=b.solid/rad**2
   pts.push([X(t),Y(p)]);if(t>=xmax)break
 }
 g.save();g.beginPath();g.rect(x0,y0-2,W,H+4);g.clip()
 stroke(g,pts,cyan,2)
 if(m)stroke(g,Array.from({length:220},(_,i)=>[X(xmax*i/219),Y(1-exp(-Math.LN10*xmax*i/219/m))]),gold,1.7,[5,3])
 for(const [area,col] of [[level===.9?data.p90.area:data.p50.area,cyan],[m*fraction(level),gold]]){
   if(area){stroke(g,[[X(area),Y(0)],[X(area),Y(level)]],col,1,[2,3]);g.beginPath();g.arc(X(area),Y(level),3,0,PI*2);g.fillStyle=col;g.fill()}
 }
 g.restore()
}
