// Shares one selected posterior row and one physical clock with the observation viewer.
function setupViews22(state,helpers){
 const {canvas,fmt,tag,download,bind,range,nearest}=helpers
 let N,Q,key='',q=8,row=27,raw,res
 const lavender='#e2bcff',ink='#f4fafc',gold='#ffc77b'
 const phaseStep=1000/4096
 const marker=(el,x,y0,y1,color=ink)=>el.line(x,y0,x,y1,color)
 const qmap=encoded=>{
   const bytes=atob(encoded),n=Q.columns,height=Q.freq.length
   const pic=document.createElement('canvas');pic.width=n;pic.height=height
   const c=pic.getContext('2d'),pixels=c.createImageData(n,height)
   const values=new Float64Array(n*height)
   const colors=[[7,17,35],[18,44,74],[27,89,134],[18,148,157],[100,209,170],[254,221,114],[255,158,73],[255,248,207]]
   for(let p=0;p<values.length;p++){
     const log=(bytes.charCodeAt(p*2)+256*bytes.charCodeAt(p*2+1))/8192
     values[p]=Math.expm1(log)
     const u=clamp(log/Math.log(65)*7,0,7),k=Math.min(Math.floor(u),6)
     const o=((height-1-Math.floor(p/n))*n+p%n)*4
     for(let z=0;z<3;z++)pixels.data[o+z]=colors[k][z]+(colors[k+1][z]-colors[k][z])*(u-k)
     pixels.data[o+3]=255
   }
   c.putImageData(pixels,0,0)
   return {pic,values}
 }
 function panel(id,lo,hi,axis=false,frequency=false){
   const p=canvas(id),{c,w,b,line,text}=p
   const A=6,B=b-(axis?18:6),L=33,R=w-8,X=v=>L+(R-L)*(v-lo)/(hi-lo)
   const ticks=hi-lo<120?[-30,-20,-10,0,10,20,30,40]:[-200,-150,-100,-50,0,50]
   c.fillStyle='#081827';c.fillRect(L,A,R-L,B-A)
   function grid(){
     for(const ms of ticks){
       if(ms<lo||ms>hi)continue
       line(X(ms),A,X(ms),B,frequency?'#aac8e428':'#20374a')
       if(axis&&(w>=440||ms%20===0))text(ms,X(ms),B+11,'center')
     }
   }
   return {...p,A,B,L,R,X,grid}
 }
 function network(){
   N??=gwNetwork22();Q??=gwQ22()
   const {P,ps,site,ref,i,t}=state,d=N.refs[ref][ps],a=P.refs[ref]
   const cache=[site,ps,ref,q].join('.')
   if(key!==cache){
     const maps=Q.maps[site+'_'+ps][q]
     raw=qmap(maps[0]);res=qmap(maps[ref+1]);key=cache
   }
   const [lo,hi]=range(),j0=nearest(lo),j1=nearest(hi)
   $('nindex').min=j0;$('nindex').max=j1;$('nindex').value=i
   for(const s of ['H1','L1']){
     const p=panel('n'+s[0],lo,hi),{c,A,B,L,R,X,line,text}=p,mid=(A+B)/2
     const Y=v=>mid-v*(B-A)/14
     p.grid();line(L,mid,R,mid,'#39556b')
     text(s,L-6,mid);text('7',L-6,A);text('−7',L-6,B)
     c.save();c.beginPath();c.rect(L,A,R-L,B-A);c.clip()
     for(const [vals,color,size] of [[P.sites[s][ps].data,tag(s)+'bd',1.05],[d[s].model,lavender,1.8]]){
       c.beginPath()
       for(let j=j0;j<=j1;j++)c[j===j0?'moveTo':'lineTo'](X(t[j]),Y(vals[j]))
       c.strokeStyle=color;c.lineWidth=size;c.stroke()
     }
     const pred=X(d.geoMs+a.det[s].delay)
     line(pred,A,pred,B,gold,[3,3])
     marker(p,X(t[i]),A,B);c.restore()
   }
   for(const [id,map,readout] of [['qbefore',raw,'qraw'],['qafter',res,'qres']]){
     const p=panel(id,lo,hi,id==='qafter',true),{c,A,B,L,R,X,text,line}=p
     const Y=k=>B-(k+.5)*(B-A)/Q.freq.length
     const col=clamp(Math.round(i/Q.step),0,Q.columns-1)
     const half=phaseStep*Q.step/2
     c.save();c.beginPath();c.rect(L,A,R-L,B-A);c.clip()
     c.imageSmoothingEnabled=true
     c.drawImage(map.pic,X(t[0]-half),A,X(t[0]+(2*Q.columns-1)*half)-X(t[0]-half),B-A)
     c.restore();p.grid()
     line(L,Y(row),R,Y(row),'#c3eafa73',[3,4])
     marker(p,X(t[i]),A,B)
     for(const f of [35,70,140,280,448])text(f,L-5,Y(Math.log(f/35)/Math.log(448/35)*71))
     write(readout,Q.freq[row].toFixed(1)+' Hz　E '+map.values[row*Q.columns+col].toFixed(2))
   }
   write('ntime',fmt(t[i],3)+' ms');write('qtlabel',site+' 实测 · Q 变换')
   write('npeak',d.peak.toFixed(2));write('ngeo',fmt(d.geoMs,3)+' ms');write('nlag',fmt(d.lagMs,3)+' ms')
   write('nfit',d.gain.toFixed(4)+'　'+fmt(d.phaseDeg,2)+'°')
   write('ndeficit',d.deficit.toFixed(3))
   write('nraw',fmt(d.rawR,4)+'  →  '+fmt(d.residualR,4))
   write('ninterval','['+fmt(d.q05,4)+', '+fmt(d.q95,4)+']')
   write('ntail',(100*d.tail).toFixed(1)+'%')
   write('nverdict','残差相关'+(d.residualR>=d.q05&&d.residualR<=d.q95?'落在':'超出')+'背景中央区间。'+d.exceed+' / '+N.meta.count+' 组对照的相关绝对值不小于观测值。此比例经加一修正，不能当作误警率。')
   const rho=canvas('nrho')
   {
     const {w,b,c,text,line}=rho,X=ms=>26+(w-38)*(ms+30)/80,Y=v=>b-17-(b-22)*v/28
     const m=d.geoMs-d.lagMs
     c.fillStyle='#8eeaff17';c.fillRect(X(m-5),4,X(m+5)-X(m-5),b-21)
     for(const v of [0,10,20]){line(26,Y(v),w-12,Y(v));text(v,20,Y(v))}
     for(const ms of [-30,-10,10,30,50])text(ms,X(ms),b-6,'center')
     c.strokeStyle='#8de3ee';c.lineWidth=1.5;c.beginPath()
     for(let j=nearest(-30);j<=nearest(50);j++)c.lineTo(X(t[j]),Y(d.rho[j]))
     c.stroke();c.beginPath();c.arc(X(d.geoMs),Y(d.peak),3,0,2*Math.PI);c.fillStyle=gold;c.fill()
   }
   const hist=canvas('nhist')
   {
     const {c,w,b,line,text}=hist,X=r=>18+(r+.2)*(w-36)/.4
     const bins=Array(32).fill(0)
     d.background.forEach(r=>bins[clamp(Math.floor((r+.2)*80),0,31)]++)
     const ymax=Math.max(...bins),bw=(w-36)/32
     c.fillStyle='#64e5d11a';c.fillRect(X(d.q05),3,X(d.q95)-X(d.q05),b-20)
     bins.forEach((n,j)=>{const height=n/ymax*(b-23);c.fillStyle='#4c98aa';c.fillRect(18+bw*j,b-17-height,bw-1,height)})
     for(const v of [-.2,-.1,0,.1,.2])text(v,X(v),b-6,'center')
     line(18,b-17,w-18,b-17);marker(hist,X(d.residualR),3,b-16,gold)
   }
 }
 function timePick(j){
   state.setI(j)
   network()
 }
 for(const id of ['nH','nL'])bind(id,x=>{const [l,h]=range();timePick(nearest(l+x*(h-l)))})
 for(const id of ['qbefore','qafter']){
   const el=$(id)
   function pick(e){
     const rect=el.getBoundingClientRect(),[lo,hi]=range()
     const v=clamp((e.clientY-rect.top-6)/(rect.height-(id==='qafter'?24:12)),0,1)
     row=clamp(Math.floor((1-v)*72),0,71)
     timePick(nearest(lo+clamp((e.clientX-rect.left-33)/(rect.width-41),0,1)*(hi-lo)))
   }
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);pick(e)}
   el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))pick(e)}
 }
 $('qvalue').onchange=e=>{q=+e.target.value;network()}
 $('nindex').oninput=e=>timePick(+e.target.value)
 $('qcsv').onclick=()=>{
   const {P,ps,site,ref,t}=state
   const data=['site,psd,posterior_row,Q,gps_reference,offset_ms,frequency_hz,E_data,E_residual']
   const prefix=[site,ps,P.refs[ref].index,q,P.meta.gps]
   Q.freq.forEach((f,j)=>{for(let k=0;k<Q.columns;k++){
     const z=j*Q.columns+k
     data.push([...prefix,t[k*Q.step],f,raw.values[z],res.values[z]].join(','))
   }})
   download(data,'Q'+q+'-'+site+'-'+ps)
 }
 function interpolate(v,x){
   const j=clamp(Math.floor(x),0,v.length-2),u=clamp(x-j,0,1)
   return v[j]*(1-u)+v[j+1]*u
 }
 const at=(v,ms)=>interpolate(v,(ms-state.t[0])/phaseStep)
 let replay
 const ensureReplay=()=>replay??=setupReplay23(state,{...helpers,at})
 function csv(mode){
   if(mode==='merger')return replay.csv()
   const {P,t,ps,ref}=state,a=P.refs[ref],data=[]
   const d=N.refs[ref][ps]
   data.push('posterior_row,psd,gps_reference,offset_ms,H1_white,H1_coherent,H1_residual,L1_white,L1_coherent,L1_residual,coherent_snr_at_geo_offset,peak,geo_peak_ms,lag_ms,amplitude,phase_deg,delta_rho_squared,raw_r,residual_r,q05,q95,tail_fraction')
   t.forEach((ms,j)=>data.push([a.index,ps,P.meta.gps,ms,...['H1','L1'].flatMap(s=>[P.sites[s][ps].data[j],d[s].model[j],d[s].residual[j]]),d.rho[j],d.peak,d.geoMs,d.lagMs,d.gain,d.phaseDeg,d.deficit,d.rawR,d.residualR,d.q05,d.q95,d.tail].join(',')))
   download(data,'Coherent-'+ps+'-'+a.index)
 }
 return {stop:()=>replay?.stop(),leave:()=>replay?.leave(),csv,render:mode=>mode==='network'?network():ensureReplay().render()}
}
