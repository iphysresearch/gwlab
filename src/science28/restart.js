function setupRestart28(canvas){
 const audit=@@RUN28@@
 const {run,resources,replays,capacity,ablation}=audit
 const ui=k=>$('r28-'+k),label=(k,v)=>{ui(k).textContent=v}
 const plot=ui('plot'),slider=ui('frame'),rows=run.frames
 $('restart-jump').onclick=()=>$('restart').scrollIntoView({block:'start'})
 slider.max=rows.length-1;slider.value=slider.max
 label('duration',run.tEnd+' M · '+run.cycles+' cycles · Δx = '+run.dx+' M')
 label('cost',run.threads+' threads · '+resources.wallSec.toFixed(1)+' s · '+resources.rssGB.toFixed(2)+' GB RSS · '+(run.denseBytes/1e9).toFixed(3)+' GB → '+(run.sparseBytes/1e9).toFixed(3)+' GB ('+run.sparse.length+' / '+rows.length+')')
 function draw(){
   const row=rows[+slider.value]
   Object.assign(plot.dataset,{cycle:row.cycle,blocks:row.blocks,sha256:row.sha256})
   label('frameinfo','t = '+row.t.toFixed(3)+' M · '+row.blocks+' blocks · |x₁ − x₂| = '+row.separation.toFixed(4)+' M')
   if(!plot.clientWidth)return
   const {c,w,b,line,text}=canvas('r28-plot')
   const peak=Math.max(...rows.map(r=>r.blocks)),hi=Math.ceil(peak/400)*400
   const X=t=>47+(w-69)*t/run.tEnd,Y=k=>b-26-(b-42)*k/hi
   for(let i=0;i<=4;i++){
     const n=i*hi/4
     line(47,Y(n),w-22,Y(n),'#244154');text(n,41,Y(n))
   }
   for(let i=0;i<=5;i++)text(Math.round(i*run.tEnd/5)+' M',X(i*run.tEnd/5),b-10,'center')
   c.beginPath();for(const r of rows)c.lineTo(X(r.t),Y(r.blocks))
   c.strokeStyle='#78dfef';c.lineWidth=2;c.stroke()
   const x=X(row.t)
   line(x,9,x,b-26,'#ffba7c')
   c.beginPath();c.arc(x,Y(row.blocks),4.5,0,2*Math.PI);c.fillStyle='#ffba7c';c.fill()
 }
 slider.oninput=draw
 plot.onclick=e=>{
   const t=run.tEnd*(e.offsetX-47)/Math.max(1,plot.clientWidth-69)
   slider.value=rows.indexOf(near26(rows,t));draw()
 }
 new ResizeObserver(draw).observe(plot)
 const labels={nr27:'NR27 · 旧版',remesh:'跨重划分',chain:'连续两次重启',cpu6:'6 threads',cpu8:'8 threads'}
 for(const row of replays)ui('branch').add(new Option(labels[row.label],row.label))
 label('ablate','336 → 338 · '+ablation[0].changed.toLocaleString('en-US')+' → '+ablation[1].changed+' / '+ablation[1].values.toLocaleString('en-US')+' · 保留细网格幽灵区后，再补存粗网格状态。')
 function compare(){
   const row=replays.find(x=>x.label===ui('branch').value)
   const old=row.label==='nr27'
   label('stamp',row.tStart.toFixed(3)+' → '+row.tEnd.toFixed(3)+' M · '+row.startCycle+' → '+row.cycle+' · '+row.threads+' threads')
   label('compare',row.exact?'逐位一致':'存在差异')
   ui('compare').dataset.exact=String(row.exact)
   label('check',row.changed.toLocaleString('en-US')+' / '+row.values.toLocaleString('en-US')+' · max |Δu| = '+row.maxAbs.toExponential(3))
   label('tracker',(old?'末步轨迹差':'最大轨迹差')+' '+(row.trackerWorstM??row.trackerDeltaM).toExponential(3)+' M')
   label('fine',row.fineSHA256?'FP64 · SHA-256 '+(row.fineSHA256[0]===row.fineSHA256[1]?'✓':'≠'):'FP64 · 未核对')
 }
 ui('branch').value='cpu8';ui('branch').onchange=compare
 for(const row of capacity)ui('mesh').add(new Option('N'+row.n,row.n))
 function plan(){
   const row=capacity.find(x=>x.n===+ui('mesh').value)
   const count=Math.ceil(row.duration/Number(ui('stride').value))+1
   const ram=row.workingGB,disk=row.fieldGB*count+row.copies*row.checkpointGB
   Object.assign(ui('budget').dataset,{ram,disk,count})
   label('budget',row.blocks+' blocks · RAM ≥ '+ram.toFixed(1)+' GB · '+count+' × '+row.fieldGB.toFixed(1)+' GB + '+row.copies+' × '+row.checkpointGB.toFixed(1)+' GB ≈ '+disk.toFixed(1)+' GB')
   const gaps=[]
   if(+ui('ram').value<ram)gaps.push('RAM')
   if(+ui('disk').value<disk)gaps.push('Disk')
   label('warning',gaps.length?gaps.join(' + ')+' · 低于估算值':'达到初始估算值，仍需预留余量。')
 }
 for(const id of ['ram','disk','stride','mesh'])ui(id).oninput=plan
 draw();compare();plan()
}
