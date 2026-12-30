// Ecliptic J2000 directions on the near hemisphere of a 3D celestial sphere.
// Angles exposed by this module are degrees. The observer sees east on the left.
import {brightStars} from './stars32.mjs'

const {PI,sin,cos,atan2,asin,hypot,sqrt,min,max,abs,floor}=Math
const rad=PI/180,tau=2*PI
const wrap=a=>((a%360)+360)%360,clamp=(a,l,h)=>min(max(a,l),h)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const vector=(lon,lat)=>[cos(lon*rad)*cos(lat*rad),sin(lon*rad)*cos(lat*rad),sin(lat*rad)]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const angles=([x,y,z])=>({lon:wrap(atan2(y,x)/rad),lat:atan2(z,hypot(x,y))/rad})

// ICRS Galactic pole and ascending node, ESA Gaia transformations §4.1.10.
// Rotate to J2000 ecliptic using the same obliquity as the HYG derivative.
const pole=vector(192.85948,27.12825),node=vector(282.85948,0)
const across=cross(pole,node),obliquity=84381.448*rad/3600
function galacticVector(l){
 const t=(l-32.93192)*rad
 const [x,y,z]=node.map((n,i)=>n*cos(t)+across[i]*sin(t))
 return [x,y*cos(obliquity)+z*sin(obliquity),z*cos(obliquity)-y*sin(obliquity)]
}
export const galacticPlane=l=>angles(galacticVector(l))

export function camera(lon,lat){
 const a=lon*rad,b=lat*rad
 return {center:vector(lon,lat),west:[sin(a),-cos(a),0],down:[sin(b)*cos(a),sin(b)*sin(a),-cos(b)]}
}
function project(v,basis){return [dot(v,basis.west),dot(v,basis.down),dot(v,basis.center)]}
export const projectSky=(lon,lat,basis)=>project(vector(lon,lat),basis)
export function pickSky(x,y,basis){
 const d=1-x*x-y*y
 if(d< -1e-12)return null
 const w=sqrt(max(0,d))
 return angles(basis.center.map((s,j)=>w*s+x*basis.west[j]+y*basis.down[j]))
}

// Values are cell-centred in λ and sin β. Never interpolate across a masked
// cell to fill a hole. RGB interpolation is for display only, not estimation.
function sample({nx,ny,rgba},x,y,out){
 const fx=floor(x-.5),fy=floor(y-.5),a=x-.5-fx,b=y-.5-fy
 const i=fx<0?nx-1:fx,j=i+1===nx?0:i+1
 const lo=max(0,fy)*nx,hi=min(ny-1,fy+1)*nx
 const p=(lo+i)*4,q=(lo+j)*4,r=(hi+i)*4,s=(hi+j)*4
 const k=4*(min(ny-1,floor(y))*nx+min(nx-1,floor(x)))
 if(!rgba[k+3]){out[0]=out[1]=out[2]=out[3]=0;return out}
 const u=rgba[p+3]?(1-a)*(1-b):0,v=rgba[q+3]?a*(1-b):0
 const w=rgba[r+3]?(1-a)*b:0,z=rgba[s+3]?a*b:0
 const norm=u+v+w+z
 for(let c=0;c<3;c++)out[c]=(u*rgba[p+c]+v*rgba[q+c]+w*rgba[r+c]+z*rgba[s+c])/norm
 out[3]=rgba[k+3]
 return out
}
export const skySample=(grid,lon,lat)=>sample(grid,wrap(lon)*grid.nx/360,(sin(lat*rad)+1)*grid.ny/2,[])

const named={
 32349:['天狼星','Sirius'],30438:['老人星','Canopus'],69673:['大角星','Arcturus'],
 71683:['南门二','α Cen'],91262:['织女星','Vega'],24608:['五车二','Capella'],
 24436:['参宿七','Rigel'],37279:['南河三','Procyon'],7588:['水委一','Achernar'],
 27989:['参宿四','Betelgeuse'],97649:['河鼓二','Altair'],21421:['毕宿五','Aldebaran'],
 65474:['角宿一','Spica'],80763:['心宿二','Antares'],102098:['天津四','Deneb'],
 11767:['北极星','Polaris']
}
const stars=[]
for(let i=0;i<brightStars.length;i+=4){
 const v=vector(brightStars[i+1]/1000,brightStars[i+2]/1000)
 stars.push({v,m:brightStars[i+3]/100,title:named[brightStars[i]]})
}
const circle=(fn,n=180)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const meridians=Array.from({length:12},(_,i)=>circle(t=>vector(i*30,t*180-90),90))
const parallels=[-60,-30,30,60].map(b=>circle(t=>vector(t*360,b)))
const ecliptic=circle(t=>vector(t*360,0)),milkyWay=circle(t=>galacticVector(t*360))

export function createGlobe(canvas,{onPick=()=>{},overlay}={}){
 const g=canvas.getContext('2d')
 const plate=document.createElement('canvas'),surface=plate.getContext('2d')
 const state={lon:120,lat:30,grid:null,en:false}
 const pointers=new Map(),listeners=[]
 const saved={touchAction:canvas.style.touchAction,cursor:canvas.style.cursor,tab:canvas.getAttribute('tabindex')}
 const respect=window.matchMedia?.('(prefers-reduced-motion: reduce)')
 let lon=120,lat=30,zoom=1,first=true,disposed=false,drag,moving,asyncID=0,qualityTimer
 let image,cache={},low=false
 canvas.style.touchAction='none';canvas.style.cursor='grab'
 if(!canvas.hasAttribute('tabindex'))canvas.tabIndex=0
 const label=(zh,en)=>state.en?en:zh
 function size(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   return {w,h,cx:w/2,cy:h/2,r:max(2,(min(w,h)-max(36,min(w,h)*.13))*.5*zoom)}
 }
 function center(){
   moving=null
   lon=state.lon;lat=state.lat;zoom=1
   repaint()
 }
 function repaint(){
   if(!disposed&&!asyncID)asyncID=requestAnimationFrame(draw)
 }
 // Recalculate only when the texture or orientation changes. Render a
 // lower resolution while dragging and refine promptly at rest.
 function texture(basis,r,cx,cy,w,h){
   const grid=state.grid
   const dpr=min(2,window.devicePixelRatio||1)
   const width=2*min(cx,r),height=2*min(cy,r)
   const ratio=min(dpr,(low||moving?235:620)/max(width,height))
   const cols=max(2,Math.round(width*ratio)),rows=max(2,Math.round(height*ratio))
   if(cache.cols!==cols||cache.rows!==rows||cache.r!==r||cache.lon!==lon||cache.lat!==lat||
      cache.grid!==grid||cache.rgba!==grid?.rgba||cache.metric!==state.metric||cache.version!==state.version){
     if(plate.width!==cols||plate.height!==rows||!image){
       plate.width=cols;plate.height=rows
       image=surface.createImageData(cols,rows)
     }
     const fields=image.data
     const {west,down,center}=basis
     const u=width/r/cols,v=height/r/rows,rgb=[0,0,0,0]
     const xFactor=(grid?.nx||0)/tau,yFactor=(grid?.ny||0)*.5
     for(let i=0,n=0;i<rows;i++){
       const t=(i+.5-rows/2)*v,ox=t*down[0],oy=t*down[1],oz=t*down[2]
       for(let j=0;j<cols;j++,n+=4){
         const s=(j+.5-cols/2)*u,q=1-s*s-t*t
         if(q<0){fields[n+3]=0;continue}
         const z=sqrt(q)
         if(grid){
           const a=atan2(oy+s*west[1]+z*center[1],ox+s*west[0]+z*center[0])
           sample(grid,(a<0?a+tau:a)*xFactor,clamp(1+oz+z*center[2],0,2)*yFactor,rgb)
         }
         if(grid&&rgb[3]){
           fields[n]=rgb[0];fields[n+1]=rgb[1];fields[n+2]=rgb[2];fields[n+3]=rgb[3]
         }else{
           const stripe=grid&&((i+j)%14<2)?10:0
           fields[n]=12+stripe;fields[n+1]=32+stripe;fields[n+2]=50+stripe;fields[n+3]=255
         }
       }
     }
     surface.putImageData(image,0,0)
     cache={cols,rows,r,lon,lat,grid,rgba:grid?.rgba,metric:state.metric,version:state.version}
   }
   g.drawImage(plate,(w-width)/2,(h-height)/2,width,height)
 }
 function draw(now){
   asyncID=0
   const {w,h,cx,cy,r}=size()
   if(disposed||w<2||h<2)return
   if(moving){
     const f=clamp((now-moving.time)/moving.ms,0,1),m=f*f*(3-2*f)
     lon=wrap(moving.lon+moving.dx*m);lat=moving.lat+moving.dy*m
     if(f>=1)moving=null
     else repaint()
   }
   const ratio=min(window.devicePixelRatio||1,2)
   if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
     canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
   }
   g.setTransform(ratio,0,0,ratio,0,0)
   const basis=camera(lon,lat),small=w<360||h<260
   const font='system-ui,"PingFang SC",sans-serif'
   const toScreen=v=>[cx+r*dot(v,basis.west),cy+r*dot(v,basis.down),dot(v,basis.center)]
   function disk(x,y,size,fill,stroke,width=1){
     g.beginPath();g.arc(x,y,size,0,tau)
     if(fill){g.fillStyle=fill;g.fill()}
     if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
   }
   function caption(str,x,y,align,fill,sz=11){
     g.font='500 '+sz+'px '+font
     g.textAlign=align;g.textBaseline='middle'
     g.lineWidth=3;g.lineJoin='round';g.strokeStyle='#02101ee0';g.strokeText(str,x,y)
     g.fillStyle=fill;g.fillText(str,x,y)
   }
   function path(points,color,weight=1,dash=[]){
     g.beginPath()
     let pen=false
     for(const v of points){
       const [x,y,z]=toScreen(v)
       if(z<0){pen=false;continue}
       if(pen)g.lineTo(x,y);else {g.moveTo(x,y);pen=true}
     }
     g.strokeStyle=color;g.lineWidth=weight;g.setLineDash(dash);g.stroke();g.setLineDash([])
   }
   const halo=g.createRadialGradient(cx,cy,r*.92,cx,cy,r*1.27)
   halo.addColorStop(0,'#235571');halo.addColorStop(.26,'#0e293e');halo.addColorStop(1,'#061420')
   g.fillStyle=halo;g.fillRect(0,0,w,h)
   const occupied=[[0,0,108,27],[w-66,0,w,27],[0,h-28,86,h],[w-112,h-28,w,h]]
   const [sx,sy,sz]=toScreen(vector(state.lon,state.lat))
   const visible=sz>=-1e-8&&sx>=8&&sy>=8&&sx<=w-8&&sy<=h-8
   if(visible)occupied.push([sx-19,sy-18,sx+19,sy+18])
   function tag(str,x,y,color,align='left',size=11){
     g.font='500 '+size+'px '+font
     const width=g.measureText(str).width
     const left=align==='left'?x:x-width
     const rect=[left-3,y-size*.5-3,left+width+3,y+size*.5+3]
     if(rect[0]<4||rect[1]<5||rect[2]>w-4||rect[3]>h-5)return false
     if(occupied.some(([a,b,c,d])=>rect[0]<c+2&&rect[1]<d+3&&rect[2]>a-2&&rect[3]>b-3))return false
     occupied.push(rect)
     caption(str,x,y,align,color,size);return true
   }

   g.save();g.beginPath();g.arc(cx,cy,r,0,tau);g.clip()
   texture(basis,r,cx,cy,w,h)
   for(const line of [...meridians,...parallels]){
     path(line,'#07162b53',1.1);path(line,'#edf7ff5c',.65)
   }
   path(ecliptic,'#131e32ab',2.7)
   path(ecliptic,'#ffe1a1',1.1)
   path(milkyWay,'#12203bbd',2.7,[5,4]);path(milkyWay,'#f1f8ff',1.15,[5,4])
   const annotations=[]
   for(let i=stars.length-1;i>=0;i--){
     const {v,m,title}=stars[i],z=dot(v,basis.center)
     if(z<.025||small&&m>4.6)continue
     const x=cx+r*dot(v,basis.west),y=cy+r*dot(v,basis.down)
     if(x<0||y<0||x>w||y>h)continue
     const a=clamp((5.9-m)*.15,.25,1),radius=clamp((5.35-m)*.35,.79,2)
     if(m<1.65){
       disk(x,y,3.4,'#d1f3ff3a')
       disk(x,y,radius,'#f7fcff','#081e37dc',1.1)
       if(title&&z>.28)annotations.unshift({x,y,title})
     }else{
       g.fillStyle='rgba(240,250,255,'+a+')';g.fillRect(x-radius/2,y-radius/2,radius,radius)
     }
   }
   if(overlay){
     g.save()
     overlay({g,basis,toScreen,path,disk,r,cx,cy,visible,sx,sy,state})
     g.restore()
   }
   g.restore()
   disk(cx,cy,r,null,'#addff7b8',1.25)
   disk(cx,cy,r+4,null,'#86d0fa38',.8)
   g.beginPath()
   for(let k=0;k<72;k++){
     const a=k*tau/72,s=sin(a),c=cos(a),end=r+(k%6===0?10:5.8)
     g.moveTo(cx+(r+4)*c,cy+(r+4)*s);g.lineTo(cx+end*c,cy+end*s)
   }
   g.lineWidth=.8;g.strokeStyle='#7fbed873';g.stroke()
   if(visible&&!overlay){
     disk(sx,sy,10,'#06142055','#022033',3)
     disk(sx,sy,10,null,'#fbfdff',1.6)
     disk(sx,sy,3.2,'#ffffff','#122839',1.7)
     for(let a=0;a<tau;a+=PI/2){
       g.beginPath();g.moveTo(sx+7*cos(a),sy+7*sin(a));g.lineTo(sx+15*cos(a),sy+15*sin(a))
       g.strokeStyle='#042031';g.lineWidth=3;g.stroke()
       g.strokeStyle='#f7feff';g.lineWidth=1.2;g.stroke()
     }
   }
   // Labels follow the rotating frame. Reject intersecting labels on small screens.
   for(const [v,txt] of [[[0,0,1],label('黄北','NEP')],[[0,0,-1],label('黄南','SEP')]]){
     const [x,y,z]=toScreen(v)
     if(z>.16&&tag(txt,x+7,y,'#f6faff'))disk(x,y,2,'#d9f7ff','#0e2a40',1)
   }
   if(!small)for(let i=0;i<360;i+=60){
     const [x,y,z]=toScreen(vector(i,0))
     if(z>.45)tag(i+'°',x+3,y+10,'#ffdf96','left',10)
   }
   let count=0
   for(const {x,y,title} of annotations){
     const str=label(...title)
     if(tag(str,x+6,y-5,'#e2f5ff')||tag(str,x-6,y-5,'#e2f5ff','right'))count++
     if(count>=(small?1:3))break
   }
   if(!visible){
     const a=atan2(sy-cy,sx-cx)
     const dist=min(r-12,(cx-16)/max(1e-4,abs(cos(a))),(cy-16)/max(1e-4,abs(sin(a))))
     const x=cx+dist*cos(a),y=cy+dist*sin(a)
     g.save();g.translate(x,y);g.rotate(a)
     g.beginPath();g.moveTo(5,0);g.lineTo(-5,-5);g.lineTo(-5,5);g.closePath()
     g.fillStyle='white';g.strokeStyle='#001126';g.lineWidth=2;g.fill();g.stroke();g.restore()
   }
   const corner=small?10:11
   const direction='λ '+lon.toFixed(1)+'°   β '+lat.toFixed(1)+'°'
   caption(visible?direction:label('目标在视野外','Out of view'),10,15,'left','#ecf7ff',corner)
   caption('×'+zoom.toFixed(1),w-10,15,'right','#b6d6eb',corner)
   const legend=label('黄道','Ecliptic')
   caption(legend,10,h-14,'left','#ffe2a2',corner)
   const mark=(x,color,dash)=>{
     g.beginPath();g.moveTo(x,h-14);g.lineTo(x+23,h-14)
     g.setLineDash(dash);g.strokeStyle='#071420c4';g.lineWidth=3;g.stroke()
     g.strokeStyle=color;g.lineWidth=1.2;g.stroke();g.setLineDash([])
   }
   mark(16+g.measureText(legend).width,'#ffe2a2',[])
   const galactic=label('银道','Galactic plane')
   caption(galactic,w-10,h-14,'right','#edf9ff',corner)
   mark(w-39-g.measureText(galactic).width,'#edf9ff',[5,4])
   // Expose frame state for interaction checks without leaking the raster.
   Object.assign(canvas.dataset,{ready:String(!!state.grid),lon:String(state.lon),lat:String(state.lat),
     centerLon:String(lon),centerLat:String(lat),zoom:String(zoom),front:String(visible)})
 }
 function update(change={}){
   const requested=Number.isFinite(change.lon)&&Number.isFinite(change.lat)
   const a=requested?wrap(change.lon):state.lon,b=requested?clamp(change.lat,-90,90):state.lat
   const different=a!==state.lon||b!==state.lat
   Object.assign(state,change,{lon:a,lat:b})
   if(first||different&&!pointers.size){
     const dx=wrap(a-lon+180)-180,dy=b-lat
     if(first||respect?.matches||hypot(dx,dy)<2){lon=a;lat=b;moving=null}
     else moving={lon,lat,dx,dy,time:performance.now(),ms:260}
   }
   first=false
   repaint()
 }
 function zoomBy(factor){zoom=clamp(zoom*factor,.7,3.8);repaint()}
 function listen(type,fn,opts){
   canvas.addEventListener(type,fn,opts)
   listeners.push(()=>canvas.removeEventListener(type,fn,opts))
 }
 function position(e){
   const rect=canvas.getBoundingClientRect()
   return [e.clientX-rect.left,e.clientY-rect.top]
 }
 function launch(){
   const [a,b]=pointers.values()
   drag={x:a[0],y:a[1],lon,lat,distance:b?hypot(b[0]-a[0],b[1]-a[1]):0,scale:zoom,pan:pointers.size>1}
 }
 function ease(){
   clearTimeout(qualityTimer)
   low=true
   qualityTimer=setTimeout(()=>{low=false;repaint()},140)
 }
 function choose([x,y]){
   const {r,cx,cy}=size()
   const target=pickSky((x-cx)/r,(y-cy)/r,camera(lon,lat))
   if(target)onPick(target.lon,target.lat)
 }
 listen('pointerdown',e=>{
   if(e.button!==0)return
   moving=null;canvas.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,position(e));launch()
   canvas.style.cursor='grabbing'
 })
 listen('pointermove',e=>{
   if(!pointers.has(e.pointerId))return
   const p=position(e)
   pointers.set(e.pointerId,p)
   if(pointers.size>1){
     const [a,b]=pointers.values()
     zoom=clamp(drag.scale*hypot(b[0]-a[0],b[1]-a[1])/max(1,drag.distance),.7,3.8)
   }else{
     const x=p[0]-drag.x,y=p[1]-drag.y
     if(!drag.pan&&hypot(x,y)<4)return
     drag.pan=true
     const k=1/(size().r*rad)
     lon=wrap(drag.lon+x*k);lat=clamp(drag.lat+y*k,-90,90)
   }
   ease();repaint()
 })
 function release(e){
   if(!pointers.has(e.pointerId))return
   const tap=e.type==='pointerup'&&!drag.pan
   pointers.delete(e.pointerId)
   if(pointers.size){launch();drag.pan=true}
   else{
     canvas.style.cursor='grab'
     if(tap)choose(position(e))
   }
 }
 for(const name of ['pointerup','lostpointercapture','pointercancel'])listen(name,release)
 listen('wheel',e=>{
   e.preventDefault();ease();zoomBy(Math.exp(-clamp(e.deltaY,-160,160)*.002))
 },{passive:false})
 listen('keydown',e=>{
   const a=e.shiftKey?1:10
   switch(e.key){
     case 'ArrowLeft':moving=null;lon=wrap(lon+a);break
     case 'ArrowRight':moving=null;lon=wrap(lon-a);break
     case 'ArrowUp':moving=null;lat=min(90,lat+a);break
     case 'ArrowDown':moving=null;lat=max(-90,lat-a);break
     case '+':case '=':zoomBy(1.15);break
     case '-':zoomBy(1/1.15);break
     case 'Enter':onPick(lon,lat);break
     case 'Home':case '0':center();break
     default:return
   }
   e.preventDefault();repaint()
 })
 const observer=new ResizeObserver(repaint);observer.observe(canvas)
 repaint()
 return {update,reset:center,destroy(){
   disposed=true;observer.disconnect();listeners.forEach(drop=>drop())
   cancelAnimationFrame(asyncID);clearTimeout(qualityTimer)
   canvas.style.cursor=saved.cursor;canvas.style.touchAction=saved.touchAction
   if(saved.tab===null)canvas.removeAttribute('tabindex');else canvas.setAttribute('tabindex',saved.tab)
   pointers.clear();plate.width=plate.height=1;image=null;state.grid=null;cache={}
 }}
}
