// Published SpEC diagnostics. Use the intersection of valid times, with
// no fit, peak alignment, or conversion to retarded observer time.
function setupLong27(canvas){
 const data=@@LONG@@
 const ui=id=>$('long-'+id)
 ui('jump').onclick=()=>$('long').scrollIntoView({block:'start'})
 const levels=data.levels.filter(i=>i!==data.referenceLevel),plots=[]
 for(const name of ['phase','area']){
  const el=ui(name),slider=ui(name+'-time'),phase=name==='phase'
  const rows=data[name],end=rows.length-1,scale=phase?1:100,unit=phase?' rad':'%'
  const read=v=>Math.abs(v)<.001&&v!==0?v.toExponential(3):v.toFixed(5)
  slider.min=0;slider.max=end;slider.value=phase?end:0
  function draw(){
   const k=+ui('level').value,late=!phase&&ui('late').getAttribute('aria-pressed')==='true'
   const start=late?rows.findIndex(r=>r[0]>=rows[0][0]+100):0
   slider.min=start
   const row=rows[+slider.value],selected=row[k+2]*scale
   Object.assign(el.dataset,{t:row[0],level:k,value:selected,reference:row[1]})
   ui(name+'-now').textContent='t = '+row[0].toFixed(2)+' M　·　Lev'+k+' − Lev6　'+read(selected)+unit
   const active=rows.slice(start),a=rows[start][0],b=rows[end][0],stat=data.stats[k]
   const {c,w,b:h,line,text}=canvas('long-'+name)
   const L=55,R=w-12,B=h-24
   const vals=active.flatMap(r=>levels.map(i=>scale*r[i+2]))
   const lo=Math.min(0,...vals),hi=Math.max(0,...vals),pad=(hi-lo)*.06
   const X=t=>L+(R-L)*(t-a)/(b-a),Y=y=>B-(B-9)*(y-lo+pad)/(hi-lo+2*pad)
   for(let i=0;i<=4;i++){
    const v=lo+(hi-lo)*i/4,t=a+(b-a)*i/4
    line(L,Y(v),R,Y(v));text(v.toFixed(late?3:2),L-5,Y(v));text(Math.round(t),X(t),B+12,'center')
   }
   line(L,Y(0),R,Y(0),'#688596',[4,3])
   const color=phase?'#72e4dc':'#ffbe79'
   for(const j of [...levels.filter(x=>x!==k),k]){
    c.beginPath()
    for(const r of active)c.lineTo(X(r[0]),Y(scale*r[2+j]))
    c.strokeStyle=j===k?color:'#647e97';c.lineWidth=j===k?2:1;c.stroke()
   }
   line(X(row[0]),9,X(row[0]),B,'#fff')
   c.beginPath();c.arc(X(row[0]),Y(selected),3,0,Math.PI*2);c.fillStyle=color;c.fill()
   ui(name+'-detail').textContent=phase?
    'Lev6 已转 '+(row[1]/(2*Math.PI)).toFixed(4)+' 圈 · Lev'+k+' 在全段的最大绝对相位差 '+read(stat.maxAbsPhase)+' rad':
    'Lev6 面积 '+row[1].toFixed(4)+' M² · Lev'+k+' 在'+(late?'晚期':'公共时段')+'的最大绝对相对差 '+read(100*(late?stat.maxAbsAreaLate:stat.maxAbsArea))+'%'
   el.onclick=e=>{
    const t=a+(b-a)*(e.offsetX-L)/(R-L)
    slider.value=rows.indexOf(near26(active,t,r=>r[0]));draw()
   }
  }
  slider.oninput=draw
  plots.push(draw)
  new ResizeObserver(()=>{if(el.clientWidth)draw()}).observe(el)
 }
 ui('level').onchange=()=>plots.forEach(draw=>draw())
 ui('late').onclick=()=>{
  const late=ui('late').getAttribute('aria-pressed')!=='true'
  ui('late').setAttribute('aria-pressed',String(late))
  ui('late').textContent=late?'整个时段':'放大晚期'
  ui('area-time').min=0;ui('area-time').value=0
  plots[1]()
 }
}
