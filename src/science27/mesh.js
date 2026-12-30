// Local coordinates only. Do not turn independent evolutions into a detector clock.
const amr27=@@AMR@@
function setupMesh27(canvas){
 const ui=k=>$('amr-'+k),say=(k,s)=>write('amr-'+k,s)
 const run=()=>[...amr27.runs,amr27.stress].find(x=>x.id===ui('run').value)
 const mint='#72e4dc',gold='#ffc47f',other='#70879a'
 const point=(c,x,y,color,r)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()}
 const fmt=(x,d=3)=>Number.isFinite(x)?x.toFixed(d):'—'
 let timer,clock=NaN,previous=''
 function draw(){
  const a=run(),rows=a.frames,orb=a.id==='orbit',rough=a.id==='by16'
  const slider=ui('slice'),linked=ui('match').checked
  const frame=linked?near26(rows,clock):rows[+slider.value]
  const gap=linked&&!(clock>=0&&clock<=rows.at(-1).t)
  slider.value=rows.indexOf(frame)
  ui('map').dataset.run=a.id
  ui('map').dataset.snapshot=gap?'':frame.sha256
  say('clock',gap?'当前时刻在 0–16 M 之外':'T = '+fmt(frame.t)+' M　·　第 '+frame.cycle+' 步　·　网格块 '+frame.blocks)
  const {c,w,b,line,text}=canvas('amr-map')
  const dx=orb?10:3.6,s=Math.min((w-16)/2/dx,(b-42)/(orb?9:4.8))
  const X=x=>w/2+s*x,Y=y=>b/2-6-s*y
  line(5,Y(0),w-5,Y(0));line(X(0),4,X(0),b-16)
  text('x / M',w-6,Y(0)+12);text('y / M',X(0)+7,11,'left')
  const scale=orb?3:1
  line(12,b-14,12+s*scale,b-14,'#bbe7f9');text(scale+' M',18+s*scale,b-14,'left')
  if(!gap){
   c.strokeStyle='#499cb4';c.fillStyle='#17425b96';c.lineWidth=1
   for(const [x0,x1,y0,y1] of frame.rects||[]){
    c.fillRect(X(x0),Y(y1),s*(x1-x0),s*(y1-y0))
    c.strokeRect(X(x0),Y(y1),s*(x1-x0),s*(y1-y0))
   }
   ;[mint,gold].forEach((color,j)=>{
    c.beginPath()
    for(const step of rows.slice(0,+slider.value+1))c.lineTo(X(step.points[j][0]),Y(step.points[j][1]))
    c.strokeStyle=color;c.lineWidth=1.8;c.stroke()
    const [x,y]=frame.points[j]
    point(c,X(x),Y(y),color,4.3)
   })
  }else text('此时没有切片',w/2,b/2,'center')
  say('fine',gap?'取消跟随可单独播放。':'最细层 '+frame.fineBlocks+' 块 · 穿刺点至粗细交界的最小距离 '+fmt(frame.minBuffer)+' M')
  say('note',(rough?'粗档仅显示穿刺点轨迹。':'青色方格为 z = 0⁺ 的最细块，两条轨迹标出穿刺点。')+(orb?'初始间距 12.25 M，连续演化至 18 M。3000 M 两档任务仅完成网格预检。':'初始间距 2.8 M。沿双星连线将最细区由 ±1.6 M 扩到 ±3.2 M，同时开启动态追踪，无法分离两项改动的贡献。'))
  const cand=frame.mots
  say('surface',gap?'':orb?'本组未开展共同面搜索。':cand?'当前切片 · 候选面积 '+fmt(cand.area)+' M² · 外向膨胀 RMS 独立复核 '+cand.checkRms.toExponential(2)+' M⁻¹'+(cand.inward>0?' · 部分入向膨胀非负':''):frame.searched!==false?'当前切片未获得通过检验的共同面。':'这一帧未搜索共同面。')
  const m=ui('metric').value,area=m==='area',solo=orb||rough
  ui('metric').hidden=solo
  say('title',orb?'旋近起始段的网格重划分':rough?'三档移动网格的共同面候选':'同一初值，改变加密策略')
  const seq=(d,k)=>d.frames.map(f=>[f.t,k?f[k]:f.mots?.area])
  const ref=a.id==='by24'?'static24':'static32'
  const sets=orb?[seq(a,'blocks')]:rough?[a,...amr27.runs.filter(r=>r.id!=='orbit')].map(v=>seq(v)):
   [a.id,ref].map(id=>amr27.comparison.map(r=>[r.t,r[id]?.[m]]))
  const groups=orb?['总块数']:rough?['粗','中','细']:['扩区 + 移动','原静态']
  const colors=[mint,gold,'#beacff']
  const log=!solo&&!area,unit=orb?'个':log?'P90 / M⁻² · 对数':'面积 / M²'
  say('unit',unit+'　·　横轴 T / M　·　点击定位')
  const tr=x=>log?Math.log10(x):x
  const vals=sets.flat().map(v=>v[1]).filter(Number.isFinite).map(tr)
  const hi=log?Math.ceil(Math.max(...vals)):orb?1000:50,lo=log?Math.floor(Math.min(...vals)):orb?600:0
  const plot=canvas('amr-graph'),end=orb?18:16,L=38,R=plot.w-12,B=plot.b-22
  const tx=x=>L+(R-L)*x/end,ty=y=>B-(B-12)*(y-lo)/(hi-lo)
  for(let i=lo;i<=hi;i+=log?1:orb?100:10){
   plot.line(L,ty(i),R,ty(i));plot.text(log?'1e'+i:i,L-5,ty(i))
  }
  for(let i=0;i<=end;i+=orb?3:4)plot.text(i,tx(i),B+13,'center')
  if(!gap)plot.line(tx(frame.t),8,tx(frame.t),B,'#edfaff')
  const current=near26(amr27.comparison,frame.t)
  ui('values').replaceChildren()
  sets.forEach((series,i)=>{
   let prev
   for(const [t,y] of series){
    if(!Number.isFinite(y)){prev=null;continue}
    const x=tx(t),v=ty(tr(y))
    if(prev)plot.line(...prev,x,v,colors[i])
    point(plot.c,x,v,colors[i],2.1);prev=[x,v]
   }
   const entry=near26(series,frame.t,x=>x[0])
   const label=document.createElement('span')
   label.style.color=colors[i]
   label.textContent=groups[i]+(gap?'':' '+fmt(entry[1],orb?0:log?5:2))
   ui('values').append(label)
  })
  ui('graph').onclick=e=>{
   const t=Math.max(0,Math.min(end,(e.offsetX-L)*end/(R-L)))
   slider.value=rows.indexOf(near26(rows,t));manual()
  }
  say('mask',orb?'不同于短程初值。网格随双星运动而调整，块数反映计算规模，不能用来判断收敛。':rough?'按各组最近切片读数。中、细档的首次检出约在 8 M，粗档为 13.056 M。空缺表示没有通过检验的候选。':area?'对照最近整数时刻的面积，仅在相邻有效候选之间插值。缺测处留空。':(gap?'':('最近整数时刻 '+current.t+' M · 共有 '+current.count+' 点。'))+'r ≤ 1.2 M，z ≥ 0，α ≥ 0.35，参与插值的角点 α ≥ 0.27。此公共掩膜比上方三档静态检验更靠近双星。')
 }
 function pause(){
  clearInterval(timer);timer=null
  say('play','播放');ui('play').setAttribute('aria-pressed','false')
 }
 function manual(){pause();ui('match').checked=false;draw()}
 ui('run').onchange=()=>{
  const rows=run().frames
  ui('slice').max=rows.length-1;ui('slice').value=rows.length-1
  ui('match').disabled=run().id==='orbit';manual()
 }
 ui('play').onclick=()=>{
  if(timer)return pause()
  ui('match').checked=false
  const slider=ui('slice')
  function step(){
   if(document.hidden||!ui('map').clientWidth)return pause()
   slider.value=(Number(slider.value)+1)%run().frames.length;draw()
  }
  timer=setInterval(step,240)
  say('play','暂停');ui('play').setAttribute('aria-pressed','true');step()
 }
 ui('slice').oninput=manual;ui('match').onchange=()=>{pause();draw()}
 ui('metric').onchange=draw
 ui('jump').onclick=()=>$('amr').scrollIntoView({block:'start'})
 new ResizeObserver(()=>{if(ui('map').clientWidth)draw();else pause()}).observe(ui('map'))
 return t=>{
  clock=t
  const key=ui('match').checked?t:'free'
  if(previous!==key&&ui('map').clientWidth)draw()
  previous=key
 }
}
