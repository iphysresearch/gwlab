/* v1.2 ground deformation interaction panel. Display-only diagnostics. */
(function(global){
  const $=id=>document.getElementById('gw-'+id)
  const finite=x=>typeof x==='number'&&Number.isFinite(x)
  function draw(canvas,d){
    if(!canvas||!d)return
    const r=canvas.getBoundingClientRect(),w=Math.max(260,Math.round(r.width*(devicePixelRatio||1))),h=Math.max(150,Math.round(r.height*(devicePixelRatio||1))),q=devicePixelRatio||1
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const c=canvas.getContext('2d');c.clearRect(0,0,w,h);c.fillStyle='#071522';c.fillRect(0,0,w,h)
    const pad={l:30*q,r:12*q,t:18*q,b:24*q}, x0=pad.l,y0=h-pad.b,ww=w-pad.l-pad.r,hh=h-pad.t-pad.b
    const t=d.tensor||{},raw=[.5*(t.xx||0),.5*(t.xy||0),.5*(t.yy||0)],amp=Math.max(Math.abs(raw[0]),Math.abs(raw[1]),Math.abs(raw[2]),1e-30),vis=Math.min(.45,Math.max(.035,amp*(d.display||1)*2e19)),z=vis/(amp*(d.display||1)||1)
    const a=1+raw[0]*(d.display||1)*z,b=raw[1]*(d.display||1)*z,cc=raw[1]*(d.display||1)*z,e=1+raw[2]*(d.display||1)*z
    const tx=(x,z)=>[x0+ww*(.5+x/14),y0-hh*(.5+z/14)], tr=(x,z)=>tx(a*x+b*z,cc*x+e*z)
    c.strokeStyle='#28455a';c.lineWidth=q
    for(let i=-6;i<=6;i++){c.beginPath();let p=tx(-6,i);c.moveTo(...p);p=tx(6,i);c.lineTo(...p);c.stroke();c.beginPath();p=tx(i,-6);c.moveTo(...p);p=tx(i,6);c.lineTo(...p);c.stroke()}
    function line(fun,color,width){c.strokeStyle=color;c.lineWidth=width*q;c.beginPath();let p=fun(-6);c.moveTo(...p);for(let i=-5.5;i<=6;i+=.5){p=fun(i);c.lineTo(...p)}c.stroke()}
    line(z=>tx(-6,z),'#5a7180',1);line(z=>tx(z,-6),'#5a7180',1)
    line(z=>tr(-6,z),'#78e0f4',2);line(z=>tr(z,-6),'#ffbd72',2)
    const bs=tr(-4,4);c.fillStyle='#f5f7f8';c.beginPath();c.arc(bs[0],bs[1],3*q,0,Math.PI*2);c.fill()
    c.fillStyle='#9ab7ce';c.font=(10*q)+'px ui-sans-serif';c.fillText('参考地面',x0+4*q,h-7*q);c.fillStyle='#8deaf7';c.fillText('变形后地面（归一化示意）',x0+88*q,h-7*q)
  }
  function update(d){
    const panel=$('ground-shape');if(!panel)return
    panel.hidden=false
    panel.__groundLast=d
    if(!panel.__groundInteractionBound){panel.addEventListener('toggle',()=>{if(panel.open&&panel.__groundLast)draw($('ground-profile'),panel.__groundLast)});panel.__groundInteractionBound=true}
    const h=d.h||{},t=d.tensor||{}
    const put=(id,v)=>{const n=$(id);if(n)n.textContent=v}
    const f=(x,n=3)=>finite(x)?x.toExponential(n):'—'
    put('ground-plus',f(h.plus));put('ground-cross',f(h.cross));put('ground-gain',f(d.display,2));put('ground-xx',f(t.xx));put('ground-xy',f(t.xy));put('ground-yy',f(t.yy));
    const diag=global.groundDeformation11?.diagnostics(t,global.groundDeformation11.matrix(t,{display:d.display||1}))
    if(diag){put('ground-armx',f(diag.physicalArmX));put('ground-army',f(diag.physicalArmY));put('ground-shear',f(diag.shear))}
    if(panel.open)draw($('ground-profile'),d)
  }
  if(global.addEventListener)global.addEventListener('resize',()=>{const p=$('ground-shape');if(p?.open&&p.__groundLast)draw($('ground-profile'),p.__groundLast)})
  global.groundInteraction12={update,draw}
})(globalThis)

;