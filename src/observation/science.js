// Full GPS timing. The same posterior draw projects into H1 and L1.
// All derived data are precomputed by science21/generate.py from public measurements.
function setupScience21(dialog,onManual){
 let mode='compare',P,meta,t,site='H1',ps='welch',level=90,ref=0,i,zoom=false,bin=320,request=0
 const charts=['swhite','sres','sproj','ssnr']
 const h='#6ce5ff',l='#ffbe71',purple='#e5c0ff',white='#eef6ff',dim='#90aec4'
 const active=()=>!$('science').hidden
 const pressed=(b,v)=>b.setAttribute('aria-pressed',String(!!v))
 const fmt=(n,d=2)=>(n<0?'−':'+')+Math.abs(n).toFixed(d)
 const tag=d=>d==='H1'?h:l
 const range=()=>zoom?[-35,50]:[-200,75]
 function viewUrl(mode){
   try{
     const host=window.frameElement?.id==='gw20-legacy'?window.parent:window
     const url=new URL(host.location.href)
     if(mode===undefined)return url.hash==='#gw150914'?url.searchParams.get('view'):null
     if(mode!=='merger')for(const key of ['field','frame','nr','run'])url.searchParams.delete(key)
     if(mode==='compare')url.searchParams.delete('view')
     else url.searchParams.set('view',mode)
     if(url.href!==host.location.href)host.history.replaceState(host.history.state,'',url.href)
   }catch(_){/* local opaque iframe or unsupported embedding */}
 }
 dialog.addEventListener('close',()=>{if(!dialog.open)viewUrl('compare')})
 function openInitial(){
   const mode=viewUrl()
   if(mode==='manual')show(false)
   else show(true,mode==='network'||mode==='merger'?mode:'compare')
 }
 function show(value,view='compare'){
   if(GW29.guard(value?view:'manual',()=>{if(dialog.open)show(value,view)}))return
   ext.leave();mode=view
   $('compare21').hidden=mode!=='compare'
   $('network22').hidden=mode!=='network'
   $('merger22').hidden=mode!=='merger'
   $('nrcasewrap').hidden=$('nrwrap').hidden=mode!=='merger'
   $('szoom').hidden=dialog.querySelector('.sc-bar .ev-actions').hidden=mode==='merger'
   $('sciwrap').hidden=mode==='network';$('qwrap').hidden=mode!=='network'
   pressed($('snet'),value&&mode==='network');pressed($('smerger'),value&&mode==='merger')
   dialog.dataset.view=value?mode:'manual'
   viewUrl(dialog.dataset.view)
   $('evCSV').title=({compare:'双站白化与后验',network:'相干重建与残差',merger:'逐帧视界、辐射与台站应变',manual:'双站时差与拟合'})[dialog.dataset.view]
   $('manual').hidden=value;$('science').hidden=!value
   pressed($('snew'),value&&mode==='compare');pressed($('sold'),!value)
   dialog.scrollTop=0
   if(!value){onManual();return}
   if(!P){
     P=getGW150914();meta=P.meta
     t=Array.from({length:meta.n},(_,j)=>((j+meta.first)/meta.sampleHz-2.4)*1000)
     i=nearest(0)
   }
   refresh()
 }
 const nearest=ms=>clamp(Math.round((ms/1000+2.4)*meta.sampleHz)-meta.first,0,meta.n-1)
 function canvas(id){
   const el=$(id),w=el.clientWidth,b=el.clientHeight,r=Math.min(devicePixelRatio||1,2)
   el.width=Math.round(w*r);el.height=Math.round(b*r)
   const c=el.getContext('2d');c.scale(r,r);c.font='10px system-ui';c.textBaseline='middle'
   const line=(x,y,u,v,ink='#263d50',dash=[])=>{
     c.setLineDash(dash);c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=1;c.strokeStyle=ink;c.stroke();c.setLineDash([])
   }
   function text(s,x,y,align='right'){c.fillStyle=dim;c.textAlign=align;c.fillText(s,x,y)}
   return {c,w,b,line,text,r}
 }
 function plot(id){
   const {c,w,b,line,text,r}=canvas(id),sn=id==='ssnr',proj=id==='sproj'
   const [start,end]=range(),L=33,R=w-8,A=6,B=b-(sn?20:6),X=v=>L+(v-start)*(R-L)/(end-start)
   const a=P.sites[site][ps],d=P.refs[ref].det[site],q=proj?P.sites[site].strain.q:a.q
   const max=sn?25:proj?1.5:7,min=sn?0:-max
   const Y=y=>B-(y-min)*(B-A)/(max-min)
   c.fillStyle='#081827';c.fillRect(L,A,R-L,B-A)
   for(const v of (sn?[0,10,20]:[-max,0,max])){
     line(L,Y(v),R,Y(v),v===0?'#38556a':'#193549')
     text(v,L-5,Y(v))
   }
   for(const tick of (zoom?[-30,-20,-10,0,10,20,30,40]:[-200,-150,-100,-50,0,50])){
     line(X(tick),A,X(tick),B,'#1c3448')
     if(sn&&(w>450||tick%20===0))text(tick,X(tick),B+11,'center')
   }
   const lo=nearest(start),hi=nearest(end)
   c.save();c.beginPath();c.rect(L,A,R-L,B-A);c.clip()
   function curve(val,color,size=1.25){
     c.beginPath()
     for(let j=lo;j<=hi;j++)c[j===lo?'moveTo':'lineTo'](X(t[j]),Y(val(j)))
     c.lineWidth=size;c.strokeStyle=color;c.stroke()
   }
   function fill(scale){
     if(!level)return
     const p=(100-level)/2
     c.beginPath()
     for(let j=lo;j<=hi;j++)c[j===lo?'moveTo':'lineTo'](X(t[j]),Y(q[p][j]*scale))
     for(let j=hi;j>=lo;j--)c.lineTo(X(t[j]),Y(q[100-p][j]*scale))
     c.closePath();c.fillStyle='#ba85ff69';c.fill()
   }
   if(sn){
     for(const s of ['L1','H1']){
       const out=P.refs[ref].det[s][ps]
       curve(j=>out.snr[j],tag(s),1.6)
       c.beginPath();c.arc(X(out.tPeak),Y(out.peak),3,0,2*Math.PI);c.fillStyle=tag(s);c.fill()
     }
   }else if(proj){
     fill(1e21)
     curve(j=>d.plus[j]*1e21,h);curve(j=>d.cross[j]*1e21,l)
     curve(j=>(d.plus[j]+d.cross[j])*1e21,white,1.7)
   }else if(id==='swhite'){
     fill(1)
     curve(j=>a.data[j],tag(site)+'bb',1.1)
     curve(j=>q[50][j],purple,1.85)
   }else curve(j=>a.data[j]-q[50][j],tag(site)+'d9',1.05)
   line(X(d.tc),A,X(d.tc),B,'#ffda8b',[4,3])
   const x=(Math.floor(r*X(t[i]))+.5)/r
   line(x,A,x,B,white)
   c.restore()
 }
 function spectrum(){
   const {c,w,b,line,text}=canvas('sasd'),L=33,R=w-9,A=5,B=b-18
   const X=x=>L+(R-L)*Math.log(x/meta.low)/Math.log(meta.high/meta.low)
   const Y=y=>B-(B-A)*(Math.log10(y)+23.3)/4.3
   for(const j of [23,22,21,20]){
     const y=Y(10**-j);line(L,y,R,y,'#21394d');text('1e−'+j,L-3,y)
   }
   for(const f of [20,50,100,250,500,896]){
     line(X(f),A,X(f),B,'#1c3448');text(f,X(f),B+11,'center')
   }
   for(const s of ['L1','H1']){
     const vals=P.sites[s][ps].asd
     c.beginPath()
     vals.forEach((v,k)=>c[k?'lineTo':'moveTo'](X(meta.low+meta.df*k),Y(v)))
     c.strokeStyle=tag(s)+'cf';c.lineWidth=1.05;c.stroke()
     write('sasd'+s[0],s+' '+vals[bin].toExponential(2))
   }
   const f=meta.low+bin*meta.df
   write('sfreq',f+' Hz');line(X(f),A,X(f),B,white)
   $('sbin').value=f
 }
 function paint(){
   if(!P||!active()||!dialog.open)return
   const a=P.sites[site][ps],d=P.refs[ref].det
   charts.forEach(plot)
   write('stime',fmt(t[i],3)+' ms')
   write('sread','H1 '+d.H1[ps].snr[i].toFixed(2)+'　L1 '+d.L1[ps].snr[i].toFixed(2))
   write('sdatum',fmt(a.data[i])+' σ')
   const p=(100-level)/2
   write('squant','实测 '+fmt(a.data[i])+' σ　中位数 '+fmt(a.q[50][i])+' σ'+(level?'　'+level+'% 区间 ['+fmt(a.q[p][i])+', '+fmt(a.q[100-p][i])+'] σ':''))
   $('sindex').value=i;$('sindex').setAttribute('aria-valuetext',fmt(t[i],3)+' ms')
 }
 function refresh(){
   if(!P||!active()||!dialog.open)return
   const a=P.sites[site][ps],row=P.refs[ref],d=row.det
   const [x,y]=range(),idx=$('sindex')
   idx.min=nearest(x);idx.max=nearest(y)
   if(mode!=='merger')i=clamp(i,+idx.min,+idx.max)
   dialog.querySelectorAll('[data-det]').forEach(b=>pressed(b,b.dataset.det===site))
   pressed($('szoom'),zoom);write('szoom',zoom?'全时间窗':'放大并合区')
   if(mode!=='compare')return ext.render(mode)
   write('sdet',site+' 白化应变 / σ')
   dialog.querySelector('.sk-data').style.color=tag(site)
   write('sband',level?level+'% 可信带':'')
   write('sband2',level?level+'%':'')
   const rms=Math.sqrt(a.data.reduce((s,v,j)=>s+(v-a.q[50][j])**2,0)/meta.n)
   write('snoise','RMS '+rms.toFixed(3)+' σ')
   for(const s of ['H1','L1']){
     const v=d[s],n=s[0]
     for(const k of ['fp','fc','tc'])write('s'+k+n,fmt(v[k],k==='tc'?3:4))
     write('stp'+n,fmt(v[ps].tPeak,3));write('spk'+n,v[ps].peak.toFixed(2))
   }
   write('sdelay',fmt(d.L1.tc-d.H1.tc,3)+' ms')
   const [lo,med,hi]=meta.lagQuantiles.map(v=>fmt(v,3))
   write('sdelayci','全后验时差中位数 '+med+' ms，90% 区间 ['+lo+', '+hi+'] ms。')
   write('sparams','#'+row.index+'　'+row.mass_1.toFixed(1)+' + '+row.mass_2.toFixed(1)+' M☉　'+Math.round(row.luminosity_distance)+' Mpc\nα '+row.ra.toFixed(2)+'　δ '+fmt(row.dec,2)+'　ψ '+row.psi.toFixed(2)+' rad')
   write('spsdnote',ps==='welch'?'事件前后各 256 s，排除中央 32 s。中位数 Welch 估计，频率间隔 0.25 Hz。':'采用 GWTC-2.1 同一分析分支的分站单边噪声谱，频率间隔 0.25 Hz。')
   paint();spectrum()
 }
 function bind(id,handler){
   const el=$(id)
   const move=e=>{const b=el.getBoundingClientRect();handler(clamp((e.clientX-b.left-33)/(b.width-33-(id==='sasd'?9:8)),0,1))}
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);move(e)}
   el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e)}
 }
 for(const id of charts)bind(id,u=>{const [lo,hi]=range();i=nearest(lo+u*(hi-lo));paint()})
 bind('sasd',u=>{bin=Math.round((meta.low*(meta.high/meta.low)**u-meta.low)/meta.df);spectrum()})
 $('sindex').oninput=e=>{i=Number(e.target.value);paint()}
 $('sbin').oninput=e=>{bin=Math.round((e.target.value-meta.low)/meta.df);spectrum()}
 $('spsd').onchange=e=>{ps=e.target.value;refresh()}
 $('sci').onchange=e=>{level=Number(e.target.value);refresh()}
 $('sref').onchange=e=>{ext.stop();ref=Number(e.target.value);refresh()}
 $('szoom').onclick=()=>{zoom=!zoom;if(zoom&&(t[i]<-35||t[i]>50))i=nearest(0);refresh()}
 $('snet').onclick=()=>show(true,'network')
 $('smerger').onclick=()=>show(true,'merger')
 $('snew').onclick=()=>show(true);$('sold').onclick=()=>show(false)
 for(const b of dialog.querySelectorAll('[data-det]'))b.onclick=()=>{site=b.dataset.det;refresh()}
 window.addEventListener('resize',()=>{if(active()&&dialog.open){cancelAnimationFrame(request);request=requestAnimationFrame(refresh)}})
 const download=(lines,name)=>saveContent(lines.join('\r\n')+'\r\n','csv','text/csv;charset=utf-8','GW150914-'+name)
 $('spsdcsv').onclick=()=>{
   const rows=['frequency_hz,H1_psd_welch,L1_psd_welch,H1_psd_gwtc,L1_psd_gwtc']
   for(let j=0;j<meta.bins;j++)rows.push([meta.low+meta.df*j,...['welch','pe'].flatMap(k=>['H1','L1'].map(s=>P.sites[s][k].asd[j]**2))].join(','))
   download(rows,'PSD')
 }
 const ext=setupViews22({
   get P(){return P},get t(){return t},get ref(){return ref},get site(){return site},get ps(){return ps},get i(){return i},
   setI(j){i=j},get level(){return level}
 },{canvas,fmt,tag,download,bind,range,nearest})
 function csv(){
   if(mode!=='compare')return ext.csv(mode)
   const row=P.refs[ref],keys=['whitened_data','white_q05','white_q25','white_median','white_q75','white_q95','white_residual','h_q05','h_q25','h_median','h_q75','h_q95','Fplus_hplus','Fcross_hcross','h_projected','white_projected','abs_snr','Fplus','Fcross','arrival_ms','peak_ms','peak_abs_snr']
   const rows=[['gps_reference','offset_s','psd','fmin_hz','fmax_hz','posterior_draws','template_row','ra_rad','dec_rad','psi_rad',...['H1','L1'].flatMap(s=>keys.map(k=>s+'_'+k))].join(',')]
   for(let j=0;j<meta.n;j++){
     const vals=[meta.gps,t[j]/1e3,ps==='pe'?'GWTC2.1':'Welch512',meta.low,meta.high,meta.count,row.index,row.ra,row.dec,row.psi]
     for(const s of ['H1','L1']){
       const a=P.sites[s][ps],v=row.det[s],u=v[ps]
       vals.push(a.data[j],...meta.quantiles.map(q=>a.q[q][j]),a.data[j]-a.q[50][j],...meta.quantiles.map(q=>P.sites[s].strain.q[q][j]),
         v.plus[j],v.cross[j],v.plus[j]+v.cross[j],u.template[j],u.snr[j],v.fp,v.fc,v.tc,u.tPeak,u.peak)
     }
     rows.push(vals.join(','))
   }
   download(rows,'IMRPhenomXPHM-'+ps+'-'+row.index)
 }
 return {show,active,csv,openInitial}
}
