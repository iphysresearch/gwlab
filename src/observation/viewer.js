function setupObservation(){
 const E=eventData,fs=E.fs,lo=-.250,hi=.070,seconds=hi-lo
 const dialog=$('event'),test=$('lags'),windows=[E.window,[-.1,.02],[-.25,.02]]
 const demo=imrModel({distFactor:1,inc:45})
 let probe=0,lag=E.publishedLagMs,kind='filtered',flip=true,heat=null,site='H1'
 let M,F,W,displayToIndex,sample,tAt,displayReference,window4=E.window
 const panel=setupScience21(dialog,update)
 function update(){
   if(!W||W.range!==window4)W=M.windowed(window4)
   if(!F||F.lag!==lag||F.window!==W){
     const needsHeat=!F||site==='L1'&&F.lag!==lag
     F={...W.evaluate(lag),window:W}
     if(needsHeat)heat=null
   }
   paint()
 }
 function spectrum(){
   // 192-sample Hann window. Evaluate the DFT at 8-Hz intervals, with a
   // common peak for this selected diagram. These are correlated bins.
   const N=192,nx=164,ny=45,a=F[site].aligned,db=[]
   const c=document.createElement('canvas');c.width=nx;c.height=ny
   const g=c.getContext('2d'),im=g.createImageData(nx,ny)
   let peak=0
   for(let b=0;b<ny;b++){
     const freq=384-8*b,cr=[],ci=[]
     for(let j=0;j<N;j++){
       const win=.5-.5*Math.cos(T*j/(N-1)),ph=T*freq*j/fs
       cr.push(win*Math.cos(ph));ci.push(win*Math.sin(ph))
     }
     for(let i=0;i<nx;i++){
       const displayCenter=lo+seconds*(i+.5)/nx
       const ix=Math.round(displayToIndex(displayCenter)-(N-1)/2)
       let x=0,y=0
       for(let j=0;j<N;j++){x+=cr[j]*a[ix+j];y+=ci[j]*a[ix+j]}
       const u=Math.hypot(x,y);db.push(u);peak=Math.max(peak,u)
     }
   }
   const palette=[[8,17,38],[21,54,90],[24,138,171],[101,224,216],[255,240,160]]
   db.forEach((v,i)=>{
     const x=clamp(4+2*Math.log10(peak>0?v/peak:0),0,4),j=Math.min(3,Math.floor(x))
     for(let k=0;k<3;k++)im.data[4*i+k]=palette[j][k]+(x-j)*(palette[j+1][k]-palette[j][k])
     im.data[4*i+3]=255
   })
   g.putImageData(im,0,0);return c
 }
 function sheet(id){
   const el=$(id),r=Math.min(devicePixelRatio||1,2),W=el.clientWidth,H=el.clientHeight
   el.width=W*r;el.height=H*r
   const c=el.getContext('2d');c.scale(r,r);c.font='10px system-ui';c.textBaseline='middle'
   const L=id==='coeff'?6:33,R=W-7,B=H-(id==='residual'||id==='coeff'?19:5),A=5
   const X=t=>L+(R-L)*(t-lo)/seconds
   function stroke(x,y,p,q,color='#284459',width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(p,q);c.stroke()}
   const draw=(text,x,y,align='right')=>{c.fillStyle='#a5bcd0';c.textAlign=align;c.fillText(text,x,y)}
   const pointer=()=>{
     const px=X(F.peakMs/1000)
     c.setLineDash([3,3]);stroke(px,A,px,B,'#ecbfffce');c.setLineDash([])
     stroke(X(0),A,X(0),B,'#b2bfcd91');const cursor=(Math.floor(X(probe)*r)+.5)/r
     stroke(cursor,A,cursor,B,'#fff7dc',1.35)}
   if(id!=='spectrum'&&id!=='coeff'){
     c.fillStyle='#1e425642';c.fillRect(X(Math.max(lo,window4[0])),A,X(window4[1])-X(Math.max(lo,window4[0])),B-A)
   }
   if(id==='spectrum'){
     heat??=spectrum();c.imageSmoothingEnabled=true;c.drawImage(heat,L,A,R-L,B-A)
     for(const f of [350,200,50])draw(f,L-5,A+(388-f)/360*(B-A))
     draw('Hz',L-4,A+(B-A)*.3)
   }
   if(id!=='coeff')for(let ms=-200;ms<=50;ms+=50){
     if(W<460&&ms%100)continue
     const x=X(ms/1000);stroke(x,A,x,B,'#50728849')
     if(id==='residual')draw(ms,x,B+10,'center')
   }
   return {c,X,stroke,pointer,draw,A,B,L,R}
 }
 const scale=peak=>{
   const unit=10**Math.floor(Math.log10(Math.max(peak,1e-30)))
   return Math.max(1,Math.ceil(peak/unit*2))*unit/2
 }
 function traces(id,curves,ymax){
   const {c,X,stroke,pointer,draw,A,B,L,R}=sheet(id),mid=(A+B)/2
   for(const y of [A,mid,B])stroke(L,y,R,y,'#32536a80')
   draw('0',L-5,mid);draw(id==='residual'?'Δh':'h',L-5,A+5)
   for(const [values,ink,width] of curves){
     c.beginPath();c.strokeStyle=ink;c.lineWidth=width||1.35
     for(let k=0;k<values.length;k++){
       const x=X(tAt(first+k))
       c[k?'lineTo':'moveTo'](x,mid-(B-A)*.47*values[k]/ymax)
     }
     c.stroke()
   }
   pointer()
 }
 let first,last
 function curve(){
   const {c,stroke,draw,A,B,L,R}=sheet('coeff')
   const X=z=>L+(z+10)*(R-L)/20,Y=v=>A+(1-v)*(B-A)/2,sg=flip?-1:1
   stroke(L,Y(0),R,Y(0));stroke(X(0),A,X(0),B);stroke(X(lag),A,X(lag),B,'#ffca7c')
   draw('−10',L,B+10,'left');draw('0',X(0),B+10,'center');draw('10 ms',R,B+10)
   c.beginPath();c.strokeStyle=color[0];c.lineWidth=1.5
   W.scan.forEach((v,j)=>c[j?'lineTo':'moveTo'](X(M.shifts[j]),Y(sg*v)));c.stroke()
   c.beginPath();c.fillStyle='#ffca7c';c.arc(X(lag),Y(sg*F.corr),3,0,T);c.fill()
   write('corr',signed(sg*F.corr,3))
 }
 function paint(){
   if(!dialog.open||!F||panel.active())return
   const sg=flip?-1:1,delay=lag*fs/1000,pol=flip?'−':'',i=displayToIndex(probe)
   const raw=kind==='raw',which=site==='H1'?0:1,fit=F[site]
   test.value=lag;$('scan').value=probe*1e3;$('flip').checked=flip
   for(const b of dialog.querySelectorAll('[data-series],[data-fit-site]')){
     const on=b.dataset.series===kind||b.dataset.fitSite===site
     b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
   }
   write('lag',signed(lag,3)+' ms')
   const earlier=lag===0?'不移时':(lag<0?'L1':'H1')+' 先到 '+Math.abs(lag).toFixed(3)+' ms'
   write('propdelay',earlier+'。文献 −6.9 ms，滤波反相相关峰 '+signed(W.bestMs,3)+' ms。')
   write('llabel',pol+'L1'+(lag?' · 已移时':''))
   write('probe',signed(probe*1000,2)+' ms')
   write('hprobe','H1　'+sci(sample(E[kind].H1,i)))
   write('lprobe',pol+'L1　'+sci(sg*sample(E[kind].L1,i+delay)))
   write('spectitle',site+' 时频图');write('fitlabel',site+' 滤波应变');write('residlabel',site+' 残差')
   $('fitlabel').style.color=color[which];$('residlabel').style.color=color[which]
   write('modeltime',signed(F.peakMs,3)+' ms'+(F.edge?' · 搜索边界':F.peakMs>=1000*window4[1]?' · 窗外':''))
   for(const [k,suffix] of [['H1',''],['L1','L']]){
     const v=F[k]
     write('ampcal'+suffix,v.gain.toFixed(4))
     write('phasecal'+suffix,signed(v.phase,1)+'°')
     write('match'+suffix,v.match.toFixed(4))
     write('resid'+suffix,(v.ratio*100).toFixed(2)+'%')
   }
   write('evmethod','L1 / H1 幅度比 '+F.relativeGain.toFixed(3)+'，相位差 '+signed(F.deltaPhase,1)+'°。原极性等权拟合，首图反相不影响结果。仅校准模板，不改动仪器标定。')
   write('process','显示零点为滤波 H1 的最大 |h| 样本，距 GPS '+E.gps+' 为 '+signed(displayReference,7)+' s。模板峰时相对于此零点。分析窗有 '+(W.end-W.start)+' 个采样点。')
   const h=E[kind].H1.slice(first,last),l=h.map((_,k)=>sg*sample(E[kind].L1,k+first+delay))
   const y=scale(Math.max(...h.map(Math.abs),...l.map(Math.abs)))
   const data=fit.aligned.subarray(first,last),model=fit.model.subarray(first,last),res=fit.residual.subarray(first,last)
   const ym=scale(Math.max(...data.map(Math.abs),...model.map(Math.abs),...res.map(Math.abs)))
   write('evscale','± '+sci(y));write('simscale','± '+sci(ym));write('residscale','± '+sci(ym))
   traces('record',[[h,color[0]],[l,color[1]]],y)
   sheet('spectrum').pointer()
   traces('compare',[[data,color[which]],[model,'#dfb2ff',1.9]],ym)
   traces('residual',[[res,color[which]]],ym)
   curve()
 }
 function open(){
   if(dialog.open||GW29.guard(GW29.data['gw150914-raw']?'raw':'observe',open))return
   stopSweep();cancelShot();s.playing=false;dirty=true
   if(!M){
     M=observationModel20(E,imrTable,bandEvent)
     ;({displayToIndex,sample,tAt,displayReference}=M)
     first=Math.ceil(displayToIndex(lo));last=Math.floor(displayToIndex(hi))+1
   }
   dialog.showModal();dialog.scrollTop=0;panel.openInitial()
 }
 $('observe').onclick=$('real').onclick=open
 $('evClose').onclick=()=>dialog.close()
 $('evSource').onclick=()=>{
   dialog.close();root.classList.remove('clean');Object.assign(s,{kind:'imr',inc:45,distFactor:1,sec:0,field:true,playing:false,focused:false})
   go('source');segment4(-.084,true)
 }
 test.oninput=()=>{lag=Number(test.value);update()}
 test.onkeydown=e=>{
   if(!['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'].includes(e.key))return
   e.preventDefault();lag=clamp(Math.round(lag*10+(e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1))/10,-10,10);update()
 }
 $('flip').onchange=e=>{flip=e.target.checked;paint()}
 $('zero').onclick=()=>{flip=false;lag=0;update()}
 $('shift').onclick=()=>{flip=true;lag=E.publishedLagMs;update()}
 $('best').onclick=()=>{flip=true;kind='filtered';lag=W.bestMs;update()}
 $('window').onchange=e=>{window4=windows[Number(e.target.value)];update()}
 for(const b of dialog.querySelectorAll('[data-series]'))b.onclick=()=>{kind=b.dataset.series;paint()}
 for(const b of dialog.querySelectorAll('[data-fit-site]'))b.onclick=()=>{site=b.dataset.fitSite;heat=null;paint()}
 $('scan').oninput=e=>{probe=Number(e.target.value)/1e3;paint()}
 for(const id of ['record','spectrum','compare','residual','coeff']){
   const el=$(id),drag=e=>{
     const b=el.getBoundingClientRect(),offset=id==='coeff'?6:33
     const x=clamp((e.clientX-b.left-offset)/(b.width-7-offset),0,1)
     if(id==='coeff'){lag=Math.round(200*x-100)/10;update()}
     else{probe=Math.round((lo+x*seconds)*1e5)/1e5;paint()}
   }
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);drag(e)}
   el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))drag(e)}
 }
 $('evCSV').onclick=()=>{
   if(panel.active())return panel.csv()
   const rows=['gps_reference,offset_s,display_offset_s,display_reference_offset_s,H1_raw,L1_raw,H1_filtered,L1_filtered,selected_filter,L1_minus_H1_ms,sign_L1,H1_display,L1_display,independent_imr_h_plus,correlation_start_s,correlation_end_exclusive_s,L1_sample_offset_s,L1_aligned_filtered,H1_model,L1_model_aligned,H1_residual,L1_residual_aligned,fit_window,model_peak_display_ms,H1_gain,L1_gain,H1_phase_deg,L1_phase_deg,H1_match,L1_match,H1_residual_rms_ratio,L1_residual_rms_ratio,pearson_display_polarity,imr_q0_shifted,imr_q90_shifted']
   const {H1:h,L1:l}=F,sg=flip?-1:1
   for(let i=0;i<E.raw.H1.length;i++){
     const physical=E.t0+i/fs,display=tAt(i),lv=sample(E[kind].L1,i+lag*fs/1000),u=demo.at(demo.tPeak+display)
     const z=F.peakMs*fs/1000,valid=Number.isFinite(lv)
     const row=[E.gps,physical,display,displayReference,E.raw.H1[i],E.raw.L1[i],E.filtered.H1[i],E.filtered.L1[i],kind,lag,sg,E[kind].H1[i],sg*lv,u.inSupport?u.plus:'',...window4,
       valid?physical+lag/1e3:'',l.aligned[i],h.model[i],valid?l.model[i]:'',h.residual[i],l.residual[i],+(i>=W.start&&i<W.end),F.peakMs,h.gain,l.gain,h.phase,l.phase,h.match,l.match,h.ratio,l.ratio,sg*F.corr,M.basis(M.q0,i,z),M.basis(M.q90,i,z)]
     rows.push(row.map(x=>typeof x==='number'&&!Number.isFinite(x)?'':x).join(','))
   }
   saveContent(rows.join('\r\n')+'\r\n','csv','text/csv;charset=utf-8','GW150914-LOSC-V2')
 }
 dialog.addEventListener('close',()=>{if(s.mode!=='solar')arrange()})
 addEventListener('resize',paint)
}
