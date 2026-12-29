/* v1.2 posterior import and joint credible-region utilities. */
(function(global){
  const finite=Number.isFinite
  const fail=(code,message,extra={})=>{const e=new Error(message);e.code=code;Object.assign(e,extra);throw e}
  const angle=x=>x*180/Math.PI
  const quantile=(a,q)=>{const v=a.filter(finite).sort((x,y)=>x-y);if(!v.length)return NaN;const z=(v.length-1)*q,i=Math.floor(z),f=z-i;return v[i]+(v[i+1]===undefined?0:f*(v[i+1]-v[i]))}
  function normalizeRow(r,opts={}){
    if(!r||typeof r!=='object')fail('ROW_TYPE','后验行不是对象')
    const out={...r}
    const md=Number(r.mass_1_detector),m2d=Number(r.mass_2_detector)
    if(!finite(md)||!finite(m2d)||md<m2d||m2d<=0)fail('MASS_DETECTOR','探测器参考系质量无效')
    if(r.mass_1_source!==undefined||r.mass_2_source!==undefined){const m1s=Number(r.mass_1_source),m2s=Number(r.mass_2_source);if(!finite(m1s)||!finite(m2s)||m1s<m2s||m2s<=0)fail('MASS_SOURCE','源参考系质量无效')}
    for(const k of ['chi_eff','chi_p'])if(r[k]!==undefined&&(!finite(Number(r[k]))||(k==='chi_eff'&&Math.abs(r[k])>1)||(k==='chi_p'&&(r[k]<0||r[k]>1))))fail('SPIN','自旋参数无效')
    if(r.luminosity_distance_mpc!==undefined&&(!finite(Number(r.luminosity_distance_mpc))||r.luminosity_distance_mpc<=0))fail('DISTANCE','距离无效')
    if(r.ra_rad!==undefined||r.dec_rad!==undefined){if(!finite(Number(r.ra_rad))||!finite(Number(r.dec_rad))||r.ra_rad<0||r.ra_rad>2*Math.PI||Math.abs(r.dec_rad)>Math.PI/2)fail('SKY','RA/DEC 无效');out.ra_deg=angle(Number(r.ra_rad));out.dec_deg=angle(Number(r.dec_rad))}
    out.mass_unit='M_sun';out.distance_unit='Mpc';out.angle_unit='rad';out.time_unit='GPS s';return out
  }
  function columnarRows(obj){
    if(!obj||typeof obj!=='object')return []
    const aliases={mass_1_detector:['mass_1_detector','mass_1'],mass_2_detector:['mass_2_detector','mass_2'],mass_1_source:['mass_1_source'],mass_2_source:['mass_2_source'],chirp_mass_source:['chirp_mass_source','chirp_mass'],chi_eff:['chi_eff'],chi_p:['chi_p'],luminosity_distance_mpc:['luminosity_distance_mpc','luminosity_distance'],redshift:['redshift'],ra_rad:['ra_rad','ra'],dec_rad:['dec_rad','dec'],geocent_time_gps:['geocent_time_gps','geocent_time'],weight:['weight','weights']}
    const pick=k=>aliases[k].map(a=>obj[a]).find(v=>Array.isArray(v))
    const arrays=Object.values(aliases).flatMap(a=>a.map(k=>obj[k]).filter(Array.isArray));const n=arrays.length?arrays[0].length:0
    if(!n||arrays.some(a=>a.length!==n))fail('COLUMNAR_LENGTH','列式后验数组长度不一致')
    return Array.from({length:n},(_,i)=>{const r={};for(const k of Object.keys(aliases)){const a=pick(k);if(a)r[k]=a[i]}return r})
  }
  function normalizeEvent(e,opts={}){
    if(!e||typeof e!=='object')fail('EVENT_TYPE','事件不是对象')
    const p=e.posterior||e.samples||e
    const raw=p.preview_samples||p.samples||e.preview_samples||columnarRows(p)
    if(!Array.isArray(raw)||raw.length<2)fail('SAMPLES_MISSING','没有可导入的后验样本')
    const rows=raw.map(r=>normalizeRow(r,opts))
    const weights=rows.map((r,i)=>Number(r.weight??r.posterior_weight??1))
    if(weights.some(x=>!finite(x)||x<0)||weights.every(x=>x<=0))fail('WEIGHT','后验权重无效')
    const sum=weights.reduce((a,b)=>a+b,0)
    rows.forEach((r,i)=>{r.weight=weights[i]/sum})
    const nFinite=Number(p.n_finite??e.n_finite??rows.length)
    if(!Number.isInteger(nFinite)||nFinite<rows.length)fail('COUNT','n_finite 与样本行不一致')
    const previewOnly=p.preview_only===true||e.preview_only===true
    return Object.freeze({...e,event:e.event||e.id||'imported-event',model:e.model||'imported-posterior',posterior:Object.freeze({...p,n_finite:nFinite,preview_samples:rows,preview_only:previewOnly,weighted:true})})
  }
  function importDocument(doc,opts={}){
    if(!doc||typeof doc!=='object')fail('DOC_TYPE','后验文件不是 JSON 对象')
    if(doc.schema==='gwlab.posterior.v1'&&Array.isArray(doc.catalog))return Object.freeze({schema:doc.schema,events:doc.catalog.map(e=>normalizeEvent(e,opts)),source:'gwlab.posterior.v1'})
    if(Array.isArray(doc.events))return Object.freeze({schema:'gwlab.posterior.import.v1',events:doc.events.map(e=>normalizeEvent(e,opts)),source:'events'})
    return Object.freeze({schema:'gwlab.posterior.import.v1',events:[normalizeEvent(doc,opts)],source:'single-event'})
  }
  async function importFile(file,opts={}){
    const name=String(file?.name||'').toLowerCase()
    if(name.endsWith('.h5')||name.endsWith('.hdf5'))return Object.freeze({kind:'hdf5-metadata-required',name:file.name,warning:'浏览器未内置 HDF5 解码器。请先导出符合 gwlab.posterior.v1 的 JSON，或提供已验证的 HDF5 metadata manifest。'})
    const text=await file.text();let doc;try{doc=JSON.parse(text)}catch(e){fail('JSON_PARSE','文件不是有效 JSON')}
    if(doc && (doc.kind==='hdf5-metadata' || (Array.isArray(doc.datasets) && /\.(?:h5|hdf5)$/i.test(String(doc.name||''))))) return fromHdf5Metadata(doc)
    return importDocument(doc,opts)
  }
  function fromHdf5Metadata(meta){
    if(!meta||typeof meta!=='object'||!Array.isArray(meta.datasets)||!String(meta.name||'').match(/\.(?:h5|hdf5)$/i))fail('HDF5_META','HDF5 metadata manifest 无效')
    return Object.freeze({kind:'hdf5-metadata',name:meta.name,sha256:meta.sha256||null,datasets:meta.datasets.map(d=>({path:d.path,shape:d.shape,dtype:d.dtype})),posteriorAvailable:false,warning:'metadata 只描述文件结构，不构成后验样本'})
  }
  function jointCredibleRegion(rows,xKey,yKey,level=.9,opts={}){
    if(!Array.isArray(rows)||rows.length<2)fail('JOINT_ROWS','联合区域需要至少两行样本')
    if(!(level>0&&level<1))fail('JOINT_LEVEL','联合可信度必须在 0 与 1 之间')
    const pts=rows.map((r,i)=>({x:Number(r[xKey]),y:Number(r[yKey]),w:Number(r.weight??1)})).filter(p=>finite(p.x)&&finite(p.y)&&finite(p.w)&&p.w>=0)
    if(pts.length<2)fail('JOINT_FIELDS','联合区域字段没有足够有限样本')
    const bins=Math.max(12,Math.min(160,Math.floor(opts.bins||48)))
    let xmin=opts.xMin??Math.min(...pts.map(p=>p.x)),xmax=opts.xMax??Math.max(...pts.map(p=>p.x)),ymin=opts.yMin??Math.min(...pts.map(p=>p.y)),ymax=opts.yMax??Math.max(...pts.map(p=>p.y))
    if(!(xmax>xmin&&ymax>ymin))fail('JOINT_BOUNDS','联合区域边界退化')
    const dx=(xmax-xmin)/bins,dy=(ymax-ymin)/bins,grid=Array.from({length:bins*bins},()=>0),sum=pts.reduce((a,p)=>a+p.w,0)||pts.length
    for(const p of pts){const ix=Math.max(0,Math.min(bins-1,Math.floor((p.x-xmin)/dx))),iy=Math.max(0,Math.min(bins-1,Math.floor((p.y-ymin)/dy)));grid[iy*bins+ix]+=p.w/sum}
    const ranked=grid.map((mass,i)=>({i,mass,density:mass/(dx*dy)})).sort((a,b)=>b.density-a.density)
    let acc=0,threshold=0;const selected=new Set();for(const c of ranked){selected.add(c.i);acc+=c.mass;threshold=c.density;if(acc>=level)break}
    const included=grid.map((d,i)=>selected.has(i)),area=included.filter(Boolean).length*dx*dy
    return Object.freeze({xKey,yKey,level,bins,xMin:xmin,xMax:xmax,yMin:ymin,yMax:ymax,dx,dy,grid,threshold,included,credibleMass:included.reduce((a,v,i)=>a+(v?grid[i]:0),0),area,warning:'二维网格 HPD 近似。它依赖样本覆盖范围和 bins，不等同于完整 HEALPix 天区面积。'})
  }
  function drawJointCredible(canvas,region,rows=[]){
    if(!canvas||!region)return;const d=global.devicePixelRatio||1,box=canvas.getBoundingClientRect(),w=Math.max(300,Math.round(box.width*d)),h=Math.max(190,Math.round(box.height*d));canvas.width=w;canvas.height=h;const c=canvas.getContext('2d'),p={l:50*d,r:14*d,t:24*d,b:34*d};c.fillStyle='#071522';c.fillRect(0,0,w,h);const sx=x=>p.l+(x-region.xMin)/(region.xMax-region.xMin)*(w-p.l-p.r),sy=y=>h-p.b-(y-region.yMin)/(region.yMax-region.yMin)*(h-p.t-p.b);for(let iy=0;iy<region.bins;iy++)for(let ix=0;ix<region.bins;ix++){const i=iy*region.bins+ix;if(!region.included[i])continue;c.fillStyle='rgba(255,190,111,.28)';c.fillRect(sx(region.xMin+ix*region.dx),sy(region.yMin+(iy+1)*region.dy),Math.max(1,w/region.bins),Math.max(1,(h-p.t-p.b)/region.bins))}c.strokeStyle='#41647a';c.beginPath();c.moveTo(p.l,p.t);c.lineTo(p.l,h-p.b);c.lineTo(w-p.r,h-p.b);c.stroke();c.fillStyle='#8eddf0';for(const r of rows){const x=Number(r[region.xKey]),y=Number(r[region.yKey]);if(finite(x)&&finite(y)){c.globalAlpha=.42;c.fillRect(sx(x)-d,sy(y)-d,2*d,2*d)}}c.globalAlpha=1;c.fillStyle='#b8cad7';c.font=(11*d)+'px ui-sans-serif';c.fillText(region.xKey,p.l,h-10*d);c.save();c.translate(14*d,h/2);c.rotate(-Math.PI/2);c.fillText(region.yKey,0,0);c.restore();c.fillStyle='#ffc77e';c.fillText('joint '+Math.round(region.level*100)+'% HPD · mass '+region.credibleMass.toFixed(3),p.l,14*d)}
  const api={normalizeRow,normalizeEvent,importDocument,importFile,fromHdf5Metadata,jointCredibleRegion,drawJointCredible,quantile}
  global.posteriorAdapter12=api;if(typeof module!=='undefined')module.exports=api
})(typeof globalThis!=='undefined'?globalThis:this)

;
/* v1.3 multi-parameter posterior and 3-D sky-volume utilities. */
(function(global){
  const finite=Number.isFinite
  const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e}
  const quantile=(a,q)=>{const v=a.filter(finite).sort((x,y)=>x-y);if(!v.length)return NaN;const z=(v.length-1)*q,i=Math.floor(z),f=z-i;return v[i]+(v[i+1]===undefined?0:f*(v[i+1]-v[i]))}
  function rowToSky(r){
    if(!r||typeof r!=='object')return null
    const ra=Number(r.ra_rad),dec=Number(r.dec_rad),dist=Number(r.luminosity_distance_mpc)
    if(!finite(ra)||!finite(dec)||!finite(dist)||dist<=0||ra<0||ra>2*Math.PI||Math.abs(dec)>Math.PI/2)return null
    const cd=Math.cos(dec)
    return {x:dist*cd*Math.cos(ra),y:dist*cd*Math.sin(ra),z:dist*Math.sin(dec),ra_deg:ra*180/Math.PI,dec_deg:dec*180/Math.PI,distance_mpc:dist,weight:Number(r.weight??1)}
  }
  function skyPoints(rows){return (Array.isArray(rows)?rows:[]).map(rowToSky).filter(Boolean)}
  function jointVolume(rows,level=.9,bins=18){
    if(!(level>0&&level<1))fail('JOINT3D_LEVEL','三维可信度必须在 0 与 1 之间')
    const pts=skyPoints(rows).filter(p=>finite(p.weight)&&p.weight>=0)
    if(pts.length<2)fail('JOINT3D_FIELDS','三维天区需要 RA、DEC 和 luminosity_distance_mpc 后验样本')
    bins=Math.max(6,Math.min(48,Math.floor(bins)||18))
    const vals=k=>pts.map(p=>p[k]), bounds={xmin:Math.min(...vals('x')),xmax:Math.max(...vals('x')),ymin:Math.min(...vals('y')),ymax:Math.max(...vals('y')),zmin:Math.min(...vals('z')),zmax:Math.max(...vals('z'))}
    for(const k of ['x','y','z']){if(!(bounds[k+'max']>bounds[k+'min'])){bounds[k+'min']-=1e-6;bounds[k+'max']+=1e-6}}
    const dx=(bounds.xmax-bounds.xmin)/bins,dy=(bounds.ymax-bounds.ymin)/bins,dz=(bounds.zmax-bounds.zmin)/bins,n=bins*bins*bins,grid=Array.from({length:n},()=>0);let sum=pts.reduce((a,p)=>a+p.weight,0);if(!(sum>0)){pts.forEach(p=>p.weight=1);sum=pts.length}
    for(const p of pts){const ix=Math.max(0,Math.min(bins-1,Math.floor((p.x-bounds.xmin)/dx))),iy=Math.max(0,Math.min(bins-1,Math.floor((p.y-bounds.ymin)/dy))),iz=Math.max(0,Math.min(bins-1,Math.floor((p.z-bounds.zmin)/dz)));grid[(iz*bins+iy)*bins+ix]+=p.weight/sum}
    const ranked=grid.map((mass,i)=>({i,mass,density:mass/(dx*dy*dz)})).filter(c=>c.mass>0).sort((a,b)=>b.density-a.density)
    let acc=0,threshold=0;const selected=new Set();for(const c of ranked){selected.add(c.i);acc+=c.mass;threshold=c.density;if(acc>=level)break}
    const points=[];for(const c of ranked){if(!selected.has(c.i))continue;const iz=Math.floor(c.i/(bins*bins)),rem=c.i-iz*bins*bins,iy=Math.floor(rem/bins),ix=rem-iy*bins;points.push({x:bounds.xmin+(ix+.5)*dx,y:bounds.ymin+(iy+.5)*dy,z:bounds.zmin+(iz+.5)*dz,mass:c.mass,density:c.density})}
    return Object.freeze({level,bins,bounds,dx,dy,dz,grid,selected,threshold,credibleMass:acc,points,warning:'三维网格 HPD 近似，距离与天区边界由导入样本范围决定。显示为教学夸大比例。'})
  }
  function summarize(rows,keys=['mass_1_detector','mass_2_detector','chi_eff','chi_p','luminosity_distance_mpc','ra_rad','dec_rad','inclination_rad']){
    const out={};for(const key of keys){const a=(Array.isArray(rows)?rows:[]).map(r=>Number(r?.[key])).filter(finite);if(a.length)out[key]={n:a.length,q05:quantile(a,.05),q50:quantile(a,.5),q95:quantile(a,.95)}}return out
  }
  function canonicalizeRow(r){
    const o={...(r||{})}, n=k=>Number(o[k]);
    const m1=Number.isFinite(n('mass_1_detector'))?n('mass_1_detector'):n('mass_1');
    const m2=Number.isFinite(n('mass_2_detector'))?n('mass_2_detector'):n('mass_2');
    if(Number.isFinite(m1))o.mass_1_detector=m1;if(Number.isFinite(m2))o.mass_2_detector=m2;
    const m1s=Number.isFinite(n('mass_1_source'))?n('mass_1_source'):m1,m2s=Number.isFinite(n('mass_2_source'))?n('mass_2_source'):m2;
    if(Number.isFinite(m1s))o.mass_1_source=m1s;if(Number.isFinite(m2s))o.mass_2_source=m2s;
    const mc=Number.isFinite(n('chirp_mass_source'))?n('chirp_mass_source'):n('chirp_mass');if(Number.isFinite(mc))o.chirp_mass_source=mc;else if(Number.isFinite(m1s)&&Number.isFinite(m2s)&&m1s>0&&m2s>0)o.chirp_mass_source=Math.pow(m1s*m2s,3/5)/Math.pow(m1s+m2s,1/5);
    const dl=Number.isFinite(n('luminosity_distance_mpc'))?n('luminosity_distance_mpc'):n('luminosity_distance');if(Number.isFinite(dl))o.luminosity_distance_mpc=dl;
    const ra=Number.isFinite(n('ra_rad'))?n('ra_rad'):n('ra'),dec=Number.isFinite(n('dec_rad'))?n('dec_rad'):n('dec');if(Number.isFinite(ra))o.ra_rad=ra;if(Number.isFinite(dec))o.dec_rad=dec;
    const gt=Number.isFinite(n('geocent_time_gps'))?n('geocent_time_gps'):n('geocent_time');if(Number.isFinite(gt))o.geocent_time_gps=gt;
    const inc=Number.isFinite(n('inclination_rad'))?n('inclination_rad'):(Number.isFinite(n('theta_jn'))?n('theta_jn'):n('iota'));if(Number.isFinite(inc))o.inclination_rad=inc;
    return o;
  }
  function canonicalizeRows(rows){return (Array.isArray(rows)?rows:[]).map(canonicalizeRow)}
  function jointPosterior(rows,keys=['mass_1_detector','mass_2_detector','chi_eff','chi_p','luminosity_distance_mpc','ra_rad','dec_rad','inclination_rad']){
    const src=Array.isArray(rows)?rows:[];const active=keys.filter(k=>src.some(r=>finite(Number(r?.[k]))));if(!active.length)fail('JOINT3D_FIELDS','没有可用的联合后验参数');
    const points=src.map(r=>{const p={};for(const k of active)p[k]=Number(r[k]);p.weight=Number(r.weight??1);return p}).filter(p=>active.every(k=>finite(p[k]))&&finite(p.weight)&&p.weight>=0);if(points.length<2)fail('JOINT_FIELDS','联合后验有效样本不足');
    let sw=points.reduce((a,p)=>a+p.weight,0);if(!(sw>0)){points.forEach(p=>p.weight=1);sw=points.length}points.forEach(p=>p.weight/=sw);const mean={};for(const k of active)mean[k]=points.reduce((a,p)=>a+p.weight*p[k],0);const covariance=active.map(k=>active.map(l=>points.reduce((a,p)=>a+p.weight*(p[k]-mean[k])*(p[l]-mean[l]),0)));return Object.freeze({keys:active,n:points.length,points,mean,covariance,warning:'多参数样本按导入权重归一化，协方差为加权样本估计。'})
  }
  function drawSky3d(canvas,volume,opts={}){
    if(!canvas||!volume)return;const d=global.devicePixelRatio||1,box=canvas.getBoundingClientRect(),w=Math.max(320,Math.round((box.width||640)*d)),h=Math.max(240,Math.round((box.height||320)*d));canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)return;c.fillStyle='#061421';c.fillRect(0,0,w,h);const pts=volume.points||[],all=pts.concat((opts.samples||[]).map(rowToSky).filter(Boolean));if(!all.length)return;const cx=all.reduce((a,p)=>a+p.x,0)/all.length,cy=all.reduce((a,p)=>a+p.y,0)/all.length,cz=all.reduce((a,p)=>a+p.z,0)/all.length;const maxR=Math.max(...all.map(p=>Math.hypot(p.x-cx,p.y-cy,p.z-cz)),1e-9),scale=.43*Math.min(w,h)/maxR;const project=p=>{const x=p.x-cx,y=p.y-cy,z=p.z-cz,az=Number(opts.azimuth??.55),el=Number(opts.elevation??.35),xa=x*Math.cos(az)-y*Math.sin(az),ya=x*Math.sin(az)+y*Math.cos(az),yy=ya*Math.cos(el)-z*Math.sin(el),depth=ya*Math.sin(el)+z*Math.cos(el);return {x:w/2+scale*xa,y:h/2-scale*yy,depth}};const draw=(p,col,r)=>{const q=project(p);c.fillStyle=col;c.globalAlpha=Math.max(.2,Math.min(1,(q.depth/maxR+1)/2));c.beginPath();c.arc(q.x,q.y,r*d,0,Math.PI*2);c.fill()};c.strokeStyle='rgba(125,190,220,.25)';c.lineWidth=d;c.beginPath();c.ellipse(w/2,h/2,scale*maxR*.7,scale*maxR*.3,0,0,Math.PI*2);c.stroke();for(const p of (opts.samples||[]).map(rowToSky).filter(Boolean))draw(p,'#7dc6e8',1.5);for(const p of pts)draw(p,'#ffbe6f',3);c.globalAlpha=1;c.fillStyle='#c2d8e5';c.font=`${11*d}px ui-sans-serif`;c.fillText(`3D sky ${Math.round(volume.level*100)}% HPD · ${pts.length} cells`,12*d,18*d);c.fillStyle='#7dc6e8';c.fillText('blue samples · orange selected credible volume',12*d,34*d)
  }
  const api={rowToSky,skyPoints,jointVolume,summarize,jointPosterior,canonicalizeRow,canonicalizeRows,drawSky3d,quantile};global.posteriorAdapter13=api;if(typeof module!=='undefined')module.exports=api
})(typeof globalThis!=='undefined'?globalThis:this)

;