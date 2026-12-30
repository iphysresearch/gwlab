// Local cutaways. All lengths, colors, pulse speeds and motion amplitudes in
// these drawings serve legibility. No 3-D coordinate is used as an observable.
function insideEye4(space,zoom){
 const narrow=innerWidth<610
 const target = space ? zoom?V(2.66,.21,.1):V(-.46,-.06,0) : zoom?V(3.55,.34,0):V(-.19,1.06,0)
 const ray = space ? zoom?V(-2.8,2.54,3.75):V(-5.1,8.35,12.5) : zoom?V(-4.65,1.65,3.65):V(-7.5,5.6,14.5)
 return {target,eye:target.clone().addScaledVector(ray,narrow?(zoom?1.08:space?.974:.908):1)}
}
let studio4
function gwInside4(scene,space,tour=false){
 const A=THREE,P=Math.PI,TAU=2*P
 const group=(p,x=0,y=0,z=0)=>{const u=new A.Group();u.position.set(x,y,z);p.add(u);return u}
 const rig=group(scene),base=group(rig),ray=group(rig)
 const joins={count:0,maxError:0}
 rig.userData.joins=joins
 base.name=space?'Receiver · instrument section':'X arm · cavity and suspension'
 // A tiny studio reflection map gives curved rims and polished surfaces shape.
 if(!studio4){
   const faces=Array.from({length:6},(_,i)=>{
     const can=document.createElement('canvas');can.width=can.height=128
     const c=can.getContext('2d')
     const fade=c.createLinearGradient(0,0,0,128)
     fade.addColorStop(0,'#c8e1f4');fade.addColorStop(.35,'#496682');fade.addColorStop(.53,'#132234');fade.addColorStop(.77,'#7a8fa6');fade.addColorStop(1,'#121820')
     c.fillStyle=i===3?'#192839':i===2?'#d2eaff':fade;c.fillRect(0,0,128,128)
     if(i!==3){c.fillStyle=i%2?'#fff8dc':'#dbf9ff';c.fillRect(5,12,14,110);c.fillRect(24,12,4,110);c.fillRect(71,9,51,26);c.fillRect(90,66,22,4)}
     return can
   })
   studio4=new A.CubeTexture(faces);studio4.colorSpace=A.SRGBColorSpace;studio4.needsUpdate=true
 }
 scene.environment=studio4
 scene.add(new A.HemisphereLight(0xcfeaff,0x52688d,.82))
 for(const [x,y,z,c,intensity] of [[-3,8,7,0xfff1d6,1.88],[4,3,-6,0x79caff,1.63],[-7,1,-3,0x8fe9ff,.93]]){
   const sun=new A.DirectionalLight(c,intensity);sun.position.set(x,y,z);scene.add(sun)
 }
 const steel=0xb9ccdb,dark=0x304660,mid=0x58718b,black=0x102234,gold=0xe9ad4d,ice=0x53dfff,amber=0xffb957
 const mat=(metalness,roughness,settings={})=>new A.MeshStandardMaterial({metalness,roughness,side:A.DoubleSide,...settings})
 const metal=mat(.77,.31),satin=mat(.31,.58),polish=mat(.88,.14),lens=mat(.38,.13,{transparent:true,opacity:.52,depthWrite:false})
 const lum=new A.MeshBasicMaterial({toneMapped:false,side:A.DoubleSide})
 const shapes=new Map(),batches=new Map(),temp=new A.Object3D()
 function shape(key,fn){if(!shapes.has(key))shapes.set(key,fn());return shapes.get(key)}
 function add(p,geo,mat,c,x,y,z,w,h,d,ax=0,ay=0,az=0){
   const key=p.id+'_'+geo.id+'_'+mat.id
   if(!batches.has(key))batches.set(key,{p,geo,mat,list:[]})
   temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(ax,ay,az,'YXZ');temp.updateMatrix()
   batches.get(key).list.push([temp.matrix.clone(),new A.Color(c)])
 }
 function finish(){
   for(const {p,geo,mat,list} of batches.values()){
     const inst=new A.InstancedMesh(geo,mat,list.length)
     list.forEach(([matrix,c],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,c)})
     p.add(inst)
   }
   batches.clear()
 }
 function box(p,c,x,y,z,w,h,d,m=metal,ay=0,ax=0,az=0){
   add(p,shape('cube',()=>new A.BoxGeometry()),m,c,x,y,z,w,h,d,ax,ay,az)
 }
 function drum(p,c,x,y,z,r,d,axis='y',m=metal,n=32){
   add(p,shape('d'+n,()=>new A.CylinderGeometry(1,1,1,n)),m,c,x,y,z,r,d,r,axis==='z'?P/2:0,0,axis==='x'?P/2:0)
 }
 function rail(p,c,a,b,r,m=metal){
   const v=b.clone().sub(a),k=a.clone().lerp(b,.5)
   const rot=new A.Euler().setFromQuaternion(new A.Quaternion().setFromUnitVectors(V(0,1,0),v.clone().normalize()),'YXZ')
   add(p,shape('d8',()=>new A.CylinderGeometry(1,1,1,8)),m,c,k.x,k.y,k.z,r,v.length(),r,rot.x,rot.y,rot.z)
   // Test the actual transform sent to the instanced cylinder, including the
   // Euler order used by add(). A reversed endpoint matters for fibre ports.
   const matrix=new A.Matrix4().fromArray(new Float32Array(temp.matrix.elements))
   const err=Math.max(V(0,-.5,0).applyMatrix4(matrix).distanceTo(a),V(0,.5,0).applyMatrix4(matrix).distanceTo(b))
   joins.maxError=Math.max(err,joins.maxError);joins.count++
   if(!(err<1e-5))throw Error('Invalid instrument rail')
 }
 function cable(p,c,points,r){
   const curve=new A.CatmullRomCurve3(points,false,'centripetal')
   const path=new A.TubeGeometry(curve,56,r,10,false)
   const sheath=metal.clone();sheath.color.set(c);sheath.metalness=.3
   node(p,path,sheath)
   for(let i=0;i<2;i++){
     const port=curve.getPoint(i)
     const error=port.distanceTo(points[i?points.length-1:0])
     if(!(error<1e-6))throw Error('Disconnected fibre termination')
     joins.count++;joins.maxError=Math.max(error,joins.maxError)
   }
 }
 function ring(p,c,x,y,z,r,width,axis='y',m=metal,start=0,len=TAU){
   add(p,shape(['r',r,width,start,len].join('/'),()=>{
     const geo=new A.TorusGeometry(r,width,8,64,len);geo.rotateZ(start);return geo
   }),m,c,x,y,z,1,1,1,axis==='y'?-P/2:0,axis==='x'?P/2:0)
 }
 function pipe(p,c,x,y,z,r0,r1,h,axis='x',m=metal,start=0,len=TAU){
   const key=['p',r0,r1,start,len].join('/')
   add(p,shape(key,()=>new A.CylinderGeometry(r1,r0,1,64,1,true,start,len)),m,c,x,y,z,1,h,1,0,0,axis==='x'?-P/2:0)
 }
 const lightMats=new Map()
 function glow(color,alpha=1){
   const key=color+' '+alpha
   if(!lightMats.has(key))lightMats.set(key,new A.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false,blending:A.AdditiveBlending,toneMapped:false}))
   return lightMats.get(key)
 }
 function node(p,geo,mat,x=0,y=0,z=0){const a=new A.Mesh(geo,mat);a.position.set(x,y,z);p.add(a);return a}
 const ball=shape('ball',()=>new A.SphereGeometry(1,16,10))
 function spot(p,point,c,r){
   const g=group(p);g.position.copy(point)
   for(const [k,col,o] of [[1,0xfffefe,1],[1.64,c,.5],[2.6,c,.15],[4,c,.04]])node(g,ball,glow(col,o)).scale.setScalar(k*r)
   return g
 }
 const runners=[]
 function beam(a,b,c,speed=1,phase=0,r=.015){
   for(const [k,o] of [[1,.92],[2.3,.21],[5,.052]])rail(ray,0xffffff,a,b,k*r,glow(c,o))
   if(speed)runners.push({a,b,light:spot(ray,a,c,r*2.65),speed,phase})
 }
 function plate(p,x,y,z,w,d,h,cut,c,m=metal){
   const key=['slab',w,d,h,cut].join('/')
   const geo=shape(key,()=>{
     const a=w/2,b=d/2,k=cut,s=new A.Shape()
     ;[[-a+k,b],[-a,b-k],[-a,-b+k],[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b]].forEach(([u,v],i)=>i?s.lineTo(u,v):s.moveTo(u,v))
     const g=new A.ExtrudeGeometry(s,{depth:h,bevelSize:.019,bevelThickness:.013,bevelSegments:2});g.translate(0,0,-h/2);g.rotateX(-P/2);return g
   })
   add(p,geo,m,c,x,y,z,1,1,1)
 }
 // Leader lines are projected each frame, so callouts stay readable when orbiting.
 const tags=[]
 function tag(text,point,offset,c='#addef7',mode=0,priority=0){
   tags.push({text,point,offset,c,mode,priority})
 }
 function annotate(g){
   const used=[],small=innerWidth<=900
   for(const [i,t] of tags.entries()){
     const id='label-ins4-'+i,el=$(id)
     if(el)el.hidden=true
     if((t.mode===3&&s.zoom)||(t.mode===1&&s.zoom)||(t.mode===2&&!s.zoom)||(small&&t.priority>0)||(!s.field&&t.mode===3))continue
     const a=(typeof t.point==='function'?t.point(g):t.point).clone().project(camera)
     if(a.z>=1||a.z<=-1||Math.abs(a.x)>1||Math.abs(a.y)>1)continue
     const x=(1+a.x)*.5*innerWidth,y=(1-a.y)*.5*innerHeight
     const dx=t.offset[0]*(small?.72:1),dy=t.offset[1]*(small?.71:1)
     const text=typeof t.text==='function'?t.text(g):t.text
     const half=6+Array.from(text).reduce((n,ch)=>n+(ch.charCodeAt(0)>255?6.5:3.6),0)
     const end=small?innerWidth:innerWidth-314,begin=small?0:space?251:274
     const tx=clamp(x+dx,half+5+begin,end-half-5),ty=y+dy
     if(x<begin-24||x>end+15||ty<(small?185:94)||ty>innerHeight-(small?199:176)||used.some(([u,v,w])=>Math.abs(ty-v)<29&&Math.abs(tx-u)<half+w+6))continue
     let e=el
     if(!e){
       e=document.createElement('span');e.id='gw-'+id;e.style.cssText='display:flex;align-items:center;gap:4px;transform:translate(-50%,-50%);font-size:'+(small?'11':'12')+'px;background:#071829e8;border:1px solid #9acfee38;line-height:1.6;padding:1px 6px'
       const l=document.createElement('i');l.style.cssText='position:absolute;pointer-events:none;left:50%;top:50%;height:1px;transform-origin:0 50%;background:currentColor;opacity:.72'
       const dot=document.createElement('i');dot.style.cssText='position:absolute;right:-2px;top:-2px;width:5px;height:5px;border-radius:50%;background:currentColor;box-shadow:0 0 5px currentColor'
       l.appendChild(dot);e.append(l,document.createTextNode(text));$('labels').appendChild(e)
     }
     e.hidden=false;e.style.fontSize=(small?11:12)+'px';e.style.color=t.c;e.style.left=tx+'px';e.style.top=ty+'px';e.lastChild.textContent=text
     const l=e.firstChild,L=Math.hypot(x-tx,y-ty),gap=Math.min(half*L/Math.max(1,Math.abs(x-tx)),12*L/Math.max(1,Math.abs(y-ty)))+1
     l.style.width=Math.max(0,L-gap)+'px';l.style.transform='rotate('+Math.atan2(y-ty,x-tx)+'rad) translateX('+gap+'px)'
     used.push([tx,ty,half])
   }
 }
 let move
 const arms=[]
 let carriage,window28
 function cavity(){
   carriage=group(base)
   window28=group(base)
   // A compressed vacuum envelope surrounds each suspended main chain.
   plate(carriage,0,-1.85,0,10.9,3.82,.22,.62,dark)
   plate(carriage,0,-1.695,0,10.67,3.58,.06,.56,0x394e60,satin)
   for(const d of [-1,1]){
     box(carriage,dark,0,-1.59,d*1.34,9.8,.15,.28)
     box(carriage,steel,0,-1.5,d*1.34,9.8,.022,.07)
     box(carriage,ice,0,-1.78,d*1.917,6.2,.022,.012,lum)
     for(let j=-10;j<=10;j++)box(carriage,j%5?mid:steel,j*.21,-1.65,d*1.62,.018,.015,j%5?.09:.2,satin)
   }
   // Half-shell and longitudinal cut faces. The two propagation directions
   // share the optical axis. Bright tracers denote direction, not transit time.
   pipe(window28,mid,0,0,0,.77,.77,5.3,'x',metal,P*.465,P*.75)
   for(const a of [P*.465,P*1.215]){
     box(window28,steel,0,-.77*Math.sin(a),.77*Math.cos(a),5.3,.055,.075)
   }
   for(let i=-5;i<=5;i++){
     const x=i*.45
     ring(window28,steel,x,0,0,.798,.049,'x',polish,1.465*P,.75*P)
     ring(window28,mid,x,0,0,.751,.021,'x',metal,1.465*P,.75*P)
     if(Math.abs(i)===3){
       box(window28,dark,x,-1.26,0,.22,.69,.83)
       box(window28,mid,x,-1.56,0,.44,.18,1.37)
       box(window28,steel,x,-.925,0,.36,.18,.88)
     }
   }
   const test=[],fibers=[]
   for(const j of [-1,1]){
     const x=3.63*j,chain=group(base,x,0,0)
     for(const [y,r,t,c] of [[-1.44,1.495,.19,dark],[-1.28,1.414,.14,steel],[-1.16,1.245,.14,dark],[-1.09,1.16,.05,mid],[4.02,1.26,.15,dark],[4.167,1.39,.16,steel],[4.29,1.18,.095,dark],[4.395,.89,.13,mid]]){
       drum(chain,c,0,y,0,r,t,'y',metal,64)
     }
     for(const y of [-1.21,4.235]){
       for(let k=0;k<20;k++){
         const a=k*P/10
         drum(chain,dark,Math.cos(a)*1.309,y,Math.sin(a)*1.309,.048,.09,'y',polish,6)
       }
     }
     pipe(chain,mid,0,1.42,0,1.19,1.19,5,'y',metal,.738*P,.524*P)
     for(const y of [-.8,.28,1.46,2.81,3.75])ring(chain,steel,0,y,0,1.226,.043,'y',metal,.238*P,.524*P)
     for(const u of [-1,1]){
       box(chain,steel,u*.866,1.42,-.817,.084,5.04,.085)
       box(chain,mid,u*.91,1.42,-.68,.154,5.04,.153)
       box(chain,0xd29e58,u*.931,1.42,-.588,.053,4.97,.027)
       for(const y of [-.96,.91,2.2,3.83])box(chain,dark,u*.91,y,-.68,.26,.11,.23)
       for(const v of [-1,1]){
         box(chain,dark,v*.43,3.917,u*.62,.17,.18,.42)
         drum(chain,gold,v*.43,3.809,u*.62,.077,.073)
       }
     }
     // Three masses above the optic. Only the main suspension chain is shown.
     for(const [y,wd,ht,dp] of [[3.47,.91,.286,1.48],[2.875,.852,.303,1.5]]){
       box(chain,dark,0,y,0,wd,ht,dp)
       for(const u of [-1,1]){
         box(chain,steel,0,y+u*ht*.4,0,wd+.05,.075,dp+.055)
         for(const v of [-1,1]){
           drum(chain,gold,v*.327,y,u*.77,.066,.082,'z',metal,12)
           rail(chain,steel,V(v*.33,y+.14,u*.62),V(v*.385,y+.46,u*.62),.014)
         }
       }
       box(chain,mid,0,y,dp*.5,.33,.142,.07)
     }
     drum(chain,0xa3bfce,0,1.887,0,.637,.769,'x',metal,48)
     for(const u of [-1,1]){
       ring(chain,steel,u*.342,1.887,0,.643,.023,'x',polish)
       drum(chain,mid,u*.392,1.887,0,.53,.021,'x',metal,48)
       box(chain,steel,0,1.887,u*.637,.698,.267,.069)
       for(const v of [-1,1]){
         rail(chain,steel,V(v*.292,1.97,u*.66),V(v*.331,2.73,u*.67),.013)
         box(chain,gold,v*.207,1.799,u*.679,.074,.134,.067)
       }
     }
     arms.push(chain)
     const mirror=group(chain)
     test.push(mirror)
     drum(mirror,0x8cc6d7,0,0,0,.782,.918,'x',lens,64)
     drum(mirror,0x6fafce,-j*.456,0,0,.78,.02,'x',polish,64)
     drum(mirror,0x80becf,j*.45,0,0,.75,.017,'x',lens,64)
     for(const u of [-1,1]){
       ring(mirror,0xc0edff,u*.45,0,0,.768,.025,'x',polish)
       ring(mirror,0x99d6e5,u*.404,0,0,.782,.009,'x',metal)
       box(mirror,steel,0,.016,u*.773,.625,.211,.09)
       for(const v of [-1,1]){
         box(mirror,gold,v*.207,.106,u*.815,.074,.145,.067)
         const fiber=bar(chain,.0105,0xa7def1),top=V(v*.207,1.752,u*.694),foot=V(v*.207,.152,u*.816)
         fibers.push({fiber,top,foot,mirror})
       }
     }
     const dot=spot(ray,V(j*3.148,0,0),ice,.076)
     mirror.userData.dot=dot
   }
   const injection=bar(ray,.032,amber,.93)
   const inlet=spot(ray,V(),amber,.055)
   // The shared axis extends to the moving end mirror at every frame.
   const cavityBeam=[]
   for(const [r,alpha] of [[.023,.97],[.049,.25],[.08,.14],[.149,.055]]){
     const b=bar(ray,r,ice,alpha);b.material.blending=A.AdditiveBlending;cavityBeam.push(b)
   }
   const pulse=spot(ray,V(),ice,.079)
   const start=V(-3.146,0,0),end=V(3.146,0,0)
   tag('ITM · 输入镜',V(-3.5,-.35,.6),[-19,61],'#ffdaa1',1)
   tag('ETM · 端镜',()=>V(3.54+test[1].position.x,-.35,.67),[22,55],'#a1eeff',1)
   tag('四级悬挂',V(3.64,3.4,.67),[93,3],'#cde9ff',1,1)
   tag('真空管 · 剖面',V(.41,-.74,.19),[24,74],'#bdd5ed',1,1)
   tag('腔内往返',V(.26,.02,0),[-4,-49],'#8cedff',3,1)
   tag('40 kg · 端镜',()=>V(3.55+test[1].position.x,-.46,.45),[55,57],'#91efff',2)
   tag('熔石英纤维',()=>V(3.423+test[1].position.x*.51,.918,.75),[83,-12],'#d0eafc',2)
   tag('上一级悬挂质量',V(3.22,1.78,0),[-78,28],'#ffcf86',2,1)
   move=(h,w,m,g,clock,measured)=>{
     const dx=clamp(.39*s.gain*w.proj(w.x,h)/m.peak,-.34,.34)
     const half=measured?.halfSpan??3.63
     arms[0].position.x=-half;arms[1].position.x=half
     carriage.scale.x=half/3.63
     window28.scale.x=(half-.98)/2.65
     const input=V(-half-(measured?.inputSpan??2.27),0,0),front=V(-half+.46,0,0)
     connect(injection,input,front)
     inlet.position.lerpVectors(input,front,A.MathUtils.euclideanModulo(clock*.58+.19,1))
     start.x=-half+.461
     test[0].userData.dot.position.x=start.x
     test[1].position.x=dx
     test[1].userData.dot.position.x=half-.461+dx
     for(const {fiber,top,foot,mirror} of fibers)connect(fiber,top,foot.clone().add(mirror.position))
     end.x=half-.461+dx
     for(const b of cavityBeam)connect(b,start,end)
     pulse.position.lerpVectors(start,end,1-Math.abs(1-2*A.MathUtils.euclideanModulo(clock*.56,1)))
   }
 }
 function spacecraft(){
   // One of two transceiver assemblies. Optical topology after Hartwig
   // (2021), figures 3.5, 3.6 and 5.1. Representative ports, schematic paths.
   const Y=.36,Z=.13,tx=-1.04,tm=.82,cu=2.88
   plate(base,.15,-1.34,0,8.9,6.2,.31,1.78,dark)
   plate(base,.15,-1.107,0,8.87,6.17,.103,1.77,gold)
   plate(base,.15,-1.011,0,8.73,6.02,.075,1.72,mid)
   plate(base,.15,-.93,0,8.37,5.81,.063,1.64,black)
   // Routed harnesses and local electronics.
   for(const q of [-1,1]){
     const edge=q*2.18
     for(let j=0;j<4;j++){
       const x=edge+q*.098*j,c=j%2?0x7a91a6:gold
       const path=[V(x,-.73,2.345),V(x+q*.48,-.729,2.345),V(x+q*.922,-.73,1.861),V(x+q*.922,-.728,1.337),V(x+q*.7,-.713,.844)]
       for(let k=0;k<path.length-1;k++)rail(base,c,path[k],path[k+1],.023)
     }
     box(base,mid,q*3.113,-.789,1.654,.427,.246,.131)
     box(base,steel,q*3.113,-.651,1.654,.383,.052,.104)
     box(base,dark,q*2.688,-.716,2.263,.145,.272,.372)
     box(base,steel,q*2.688,-.565,2.263,.177,.055,.369)
   }
   // Segmented rear bulkhead with foil panels and avionics.
   for(let i=-2;i<=2;i++){
     const q=group(base,.12+i*1.03,-.17,-2.795)
     box(q,dark,0,0,0,1,1.62,.18)
     box(q,gold,0,0,.115,.94,1.49,.08)
     box(q,0x9c692e,0,-.018,.168,.85,1.334,.03)
     box(q,0xe6ad55,0,-.02,.193,.798,1.283,.023)
     rail(q,0xeac17b,V(-.379,-.647,.22),V(.388,.598,.22),.012)
     rail(q,0xeac17b,V(.379,-.647,.22),V(-.388,.598,.22),.012)
     box(q,steel,0,.815,0,1.017,.07,.22)
     for(const a of [-1,1])for(const b of [-1,1])drum(q,steel,a*.42,b*.672,.171,.026,.06,'z',polish,8)
   }
   for(const sign of [-1,1]){
     const q=group(base,sign*3.415+.16,-.15,-2.03);q.rotation.y=-sign*.787
     box(q,dark,0,0,0,2.275,1.63,.202)
     box(q,gold,0,0,.136,2.18,1.51,.105)
     for(let i=-2;i<=2;i++){
       box(q,black,i*.404,.05,.22,.37,1.12,.122)
       box(q,mid,i*.404,.05,.29,.32,1.04,.028)
       for(const j of [-1,0,1])box(q,0x192e44,i*.404,.05+.334*j,.31,.262,.282,.025)
     }
     box(q,steel,0,.815,0,2.224,.069,.224)
   }
   for(const u of [-1,1]){
     for(let i=0;i<10;i++){
       const x=(i-4.5)*.51
       drum(base,steel,x,-.868,2.744*u,.037,.065,'y',satin,6)
     }
     box(base,dark,u*1.26,-.67,2.368,2.226,.464,.47)
     box(base,mid,u*1.26,-.408,2.368,2.26,.06,.501)
     for(let i=-7;i<=7;i++)box(base,steel,u*1.26+.135*i,-.354,2.366,.058,.063,.435)
     for(let i=-2;i<=2;i++)drum(base,i===1?ice:gold,u*1.26+.341*i,-.66,2.611,.034,.044,'z',lum,8)
   }
   for(let i=-2;i<=2;i++){
     box(base,steel,.15+i*.834,-1.375,3.115,.748,.149,.041)
     box(base,black,.15+i*.834,-1.371,3.138,.621,.072,.031)
   }
   // The transceiver barrel and stepped aperture. A collimated beam emerges
   // on the left part of the optical bench.
   const scope=group(base,0,Y,Z)
   pipe(scope,mid,-3.42,0,0,1.043,.383,2.16,'x',metal)
   pipe(scope,black,-4.782,0,0,1.036,1.031,.595,'x',satin)
   for(let i=0;i<6;i++){
     ring(scope,mid,-5.04+i*.094,0,0,1.033,.027,'x')
   }
   for(const [x,r,w,c] of [[-5.08,1.05,.068,steel],[-4.53,1.049,.078,gold],[-4.37,1.005,.05,steel],[-3.07,.608,.057,gold],[-2.51,.443,.054,steel],[-2.32,.389,.031,steel]]){
     ring(scope,c,x,0,0,r,w,'x')
   }
   for(let i=0;i<12;i++){
     const a=i*TAU/12
     rail(scope,steel,V(-4.405,1.04*Math.cos(a),1.04*Math.sin(a)),V(-2.536,.45*Math.cos(a),.45*Math.sin(a)),.026)
   }
   drum(scope,0x143759,-4.555,0,0,.998,.03,'x',polish,64)
   for(let i=0;i<3;i++){
     const a=i*TAU/3
     rail(scope,steel,V(-4.89,0,0),V(-4.969,.999*Math.cos(a),.999*Math.sin(a)),.026)
   }
   drum(scope,dark,-4.913,0,0,.203,.189,'x')
   drum(scope,0x57c6fd,-5.016,0,0,.117,.013,'x',polish)
   drum(scope,0x9aecfc,-2.321,0,0,.339,.022,'x',polish)
   for(const d of [-1,1]){
     rail(base,steel,V(-3.47,-.18,Z+.552*d),V(-3.61,-.894,.99*d),.092)
     rail(base,steel,V(-2.55,.19,Z+.315*d),V(-2.288,-.85,1.03*d),.081)
   }
   beam(V(-6.39,Y,Z),V(-5.061,Y,Z),ice,.96,.06,.022)
   beam(V(-5.061,Y+.135,Z),V(-6.39,Y+.135,Z),amber,.96,.34,.022)
   // Independent passive support points and a chamfered low-expansion bench.
   for(const x of [-1.7,1.34])for(const z of [-1.33,1.33]){
     drum(base,dark,x,-.53,z,.17,.747)
     for(const k of [-.804,-.347])drum(base,gold,x,k,z,.237,.102)
   }
   plate(base,-.285,-.257,0,4.129,3.876,.119,.501,mid)
   plate(base,-.285,-.107,0,4.046,3.793,.146,.526,0xafc1ca,satin)
   plate(base,-.285,.001,0,4.001,3.75,.036,.494,0x364d61,satin)
   for(let i=-7;i<=7;i++)for(let j=-6;j<=6;j++){
     if(Math.abs(i)+Math.abs(j)<13)drum(base,0x1b2c3d,-.28+.252*i,.038,.264*j,.019,.008,'y',metal,8)
   }
   const optic=(x,z,r,angle,splitter=false)=>{
     box(base,dark,x,.075,z,r+.073,.073,.218,metal,angle)
     box(base,splitter?0x92e4ed:0x71b7db,x,.325,z,r,.424,.115,splitter?lens:polish,angle)
     for(const a of [-1,1])box(base,steel,x,.332+a*.226,z,r+.021,.028,.128,metal,angle)
     for(const a of [-1,1])box(base,gold,x+Math.cos(angle)*(r/2)*a,.316,z-Math.sin(angle)*(r/2)*a,.025,.449,.13,metal,angle)
   }
   const ref=-.11,launch=1.21,backlink=0x65f9b7
   // The local input is split between ISC, reference and the TM reflection.
   optic(tx,-1.15,.367,-P/4,true)
   optic(ref,-1.15,.367,-P/4,true)
   optic(launch,-1.15,.367,-P/4)
   optic(launch,Z,.287,-P/4,true)
   beam(V(launch,Y,-1.15),V(launch,Y,Z),amber,.9,.81,.017)
   // Fibre input from the adjacent OB. Its light beats with the local beam
   // directly in REF, and after an additional local TM reflection in TMI.
   const splitZ=-.51
   drum(base,steel,tm,Y,-.861,.094,.246,'z')
   box(base,mid,tm,.175,-.861,.169,.257,.218)
   // The backlink ends at a feedthrough on the near face of the aft panel.
   drum(base,dark,.48,.435,-2.54,.116,.145,'z')
   drum(base,gold,.48,.435,-2.44,.072,.105,'z')
   drum(base,gold,tm,Y,-1.02,.061,.097,'z')
   cable(base,backlink,[V(tm,Y,-1.052),V(tm,Y,-1.12),V(tm,.83,-1.40),V(.70,.94,-1.76),V(.49,.53,-2.18),V(.48,.435,-2.35),V(.48,.435,-2.405)],.031)
   optic(tm,splitZ,.317,P/4,true)
   beam(V(tm,Y,-.735),V(tm,Y,Z),backlink,.76,.15,.016)
   beam(V(tm,Y,splitZ),V(ref,Y,splitZ),backlink,.92,.55,.017)
   for(const x of [tx,ref,tm]){
     const z=x===ref?splitZ:Z
     optic(x,z,x===tm?.338:.46,x===tx?-P/4:P/4,true)
     if(x!==tm)beam(V(x,Y,-1.15),V(x,Y,z),amber,1.07,x===tx?.3:.91,.018)
     const output=x===tx?0xb4f7ff:x===ref?backlink:0xe7d8ff
     // Representative quadrant photodiode and an electrical lead per readout.
     const diode=group(base,x,Y,1.469)
     box(diode,dark,0,-.258,0,.541,.154,.42)
     drum(diode,dark,0,0,0,.23,.399,'z')
     for(const d of [-1,1])ring(diode,gold,0,0,d*.172,.223,.023,'z')
     drum(diode,0x173f58,0,0,-.211,.183,.015,'z',polish)
     box(diode,steel,0,0,-.221,.331,.014,.01)
     box(diode,steel,0,0,-.221,.014,.332,.01)
     for(const d of [-1,1])drum(diode,steel,d*.079,0,.258,.044,.148,'z',polish,12)
     beam(V(x,Y,z),V(x,Y,1.24),output,1.11,.58,.019)
     spot(ray,V(x,Y,1.201),output,.044)
     // Separate two conductors. Anchor each to a pin and a socket above
     // its own readout channel, outside the optical path and cooling fins.
     const sink=x===ref?-.40:x
     box(base,mid,sink,-.296,2.34,.35,.104,.235)
     for(const side of [-1,1]){
       const a=x+.079*side,b=sink+.08*side
       drum(base,steel,b,-.213,2.34,.056,.088)
       drum(base,gold,a,Y,1.808,.05,.06,'z')
       cable(base,side===1?gold:0x82b5d8,[V(a,Y,1.824),V(a,Y,1.94),V(a,Y-.045,2.148),V(b,.06,2.326),V(b,-.183,2.34)],.024)
     }
   }
   drum(base,steel,-1.742,Y,-1.15,.157,.52,'x')
   drum(base,black,-1.659,Y,-1.15,.169,.135,'x')
   box(base,mid,-1.749,.153,-1.15,.516,.246,.359)
   beam(V(-1.479,Y,-1.15),V(launch,Y,-1.15),amber,.63,.24,.017)
   beam(V(-2.3,Y,Z),V(tx,Y,Z),ice,.99,.02,.018)
   beam(V(tx,Y,Z),V(-2.3,Y+.085,Z),amber,.99,.32,.016)
   for(const x of [-1.765,1.408]){
     ring(base,steel,x,Y,Z,.148,.018,'x')
     box(base,mid,x,.124,Z,.089,.16,.129)
     drum(base,0x74c6d9,x,Y,Z,.138,.036,'x',lens,24)
   }
   // Open electrode cage. The TM remains in inertial free fall in this
   // idealized local frame. Do not drive it with one-way Doppler y.
   const cage=group(base,cu,Y,Z)
   plate(cage,0,-1.14,0,2.226,2.2,.18,.308,mid)
   plate(cage,0,-1.005,0,2.069,2.069,.07,.25,gold)
   plate(cage,0,-.86,0,1.95,1.95,.183,.231,dark)
   for(const sign of [-1,1]){
     for(const side of [-1,1]){
       drum(cage,steel,sign*.839,-.066,side*.839,.046,1.578,'y',polish,12)
       for(const y of [-.751,.712])drum(cage,gold,sign*.839,y,side*.839,.086,.114,'y',metal,6)
     }
     for(const y of [-.694,.699]){
       box(cage,mid,sign*.839,y,0,.093,.095,1.687)
       box(cage,mid,0,y,sign*.839,1.687,.095,.093)
     }
   }
   for(const side of [-1,1]){
     box(cage,dark,side*.825,0,-.53,.135,1.344,.351)
     box(cage,gold,side*.746,0,-.53,.042,1.219,.326)
     box(cage,mid,side*.827,-.556,.346,.13,.233,.777)
     box(cage,mid,side*.381,0,-.82,.741,1.311,.12)
     box(cage,gold,side*.383,0,-.749,.637,1.188,.041)
     box(cage,0x996731,side*.347,-.741,0,.608,.044,1.134)
   }
   for(const d of [-1,1]){
     rail(cage,mid,V(-.83,0,d*.205),V(-.83,0,d*.385),.04)
     box(cage,steel,-.83,0,d*.393,.064,.849,.075)
     for(const q of [-1,1]){
       box(cage,mid,-.83,d*.486,q*.498,.11,.126,.35)
       drum(cage,gold,-.894,d*.486,q*.433,.043,.046,'x',polish,6)
       drum(cage,0xbc9a4b,q*.581,-.677,d*.646,.044,.093,'y',polish,12)
     }
   }
   ring(cage,steel,-.829,0,0,.254,.051,'x')
   ring(cage,gold,-.829,0,0,.195,.014,'x')
   // Beveled edges keep the free cube distinct from its instrument enclosure.
   const mass7=group(cage)
   plate(mass7,0,0,0,.916,.916,.916,.035,0xf4b343,metal)
   for(const u of [-1,1]){
     box(mass7,0xffdb83,u*.479,0,0,.006,.808,.817,polish)
     box(mass7,0xfcc35b,0,0,u*.48,.804,.804,.006,polish)
   }
   const local=V(launch,Y,Z),readTM=V(tm,Y,Z),face=V(cu-.487,Y,Z)
   const beams=[bar(ray,.023,0xc5a0ff,.96),bar(ray,.065,0xb08bff,.19)]
   for(const b of beams)b.material.blending=A.AdditiveBlending
   beam(local,readTM,0xc5a0ff,0,0,.017)
   const mark=spot(ray,face,0xd688ff,.047)
   runners.push({a:local,b:face,light:spot(ray,local,0xc5a0ff,.054),speed:1.02,phase:.23},
     {a:face,b:readTM,light:spot(ray,face,0xb08bff,.033),speed:1.02,phase:.67})
   tag('收发望远镜',V(-4.345,1.202,Z),[17,-54],'#89ebff',1)
   tag('GRS 内的检验质量',V(cu,Y+.347,Z+.414),[24,-78],'#ffcd70',1)
   tag('星间读出',V(tx,.391,1.527),[-27,69],'#8ceafa',1)
   tag('参考读出',V(ref,.391,1.527),[0,109],'#9efdd6',1)
   tag('检验质量读出',V(tm,.391,1.527),[49,66],'#dfb5ff',1)
   tag('同星光纤',V(.77,.89,-1.82),[29,-68],'#9efdd6',1,1)
   tag('光学平台',V(-.396,.061,-.705),[-25,-96],'#d9f7ff',1,1)
   tag('检验质量',V(cu+.045,Y+.352,Z+.443),[47,-69],'#ffd584',2)
   tag('传感器壳体',V(cu+.811,Y-.693,Z+.834),[44,52],'#b1dff9',2)
   tag('测量光往返',V(1.565,Y,Z),[-9,75],'#d9baff',2)
   move=(h,w,m,g,clock,measured)=>{
     const shift=measured?.recv? .10*Math.tanh(measured.recv/3e-12) : 0
     mass7.position.x=shift;face.x=cu-.487+shift
     mark.position.x=face.x-.01
     for(const b of beams)connect(b,local,face)
   }
 }
 if(space)spacecraft()
 else cavity()
 finish()
 const update=(h,w,m,g,sky,clockAt=s.sec,measured=null)=>{
   // Use only waveform cursor time as the clock so pause and snapshots agree.
   const clock=clockAt*m.f0
   ray.visible=!!s.field
   move(h,w,m,g,clock,measured)
   for(const q of runners)q.light.position.lerpVectors(q.a,q.b,A.MathUtils.euclideanModulo(q.phase+clock*q.speed,1))
   if(!tour)annotate(g)
 }
 update.rig=rig;update.joins=joins
 return update
}

;