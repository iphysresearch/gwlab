// v1.1 TDCII manifest adapter. It exposes metadata only. Large HDF5/NPY arrays
// remain external and must be loaded through an explicit file-import workflow.
function tdciiAdapter11(manifest){
  if(!manifest||manifest.schema!=='gwlab.tdcii.manifest.v1'||!Array.isArray(manifest.resources))throw Error('TDCII 清单协议无效')
  const resources=manifest.resources.map(r=>Object.freeze({...r,datasets:Array.isArray(r.datasets)?r.datasets:[]}))
  const find=name=>resources.find(r=>r.name===name)||null
  const scenarios=resources.filter(r=>r.name.startsWith('TDCII')&&r.name.endsWith('.h5')).map(r=>({name:r.name,role:r.role,bytes:r.bytes,sha256:r.sha256,datasets:r.datasets.map(d=>d.path)}))
  const describe=name=>{
    const r=find(name);if(!r)throw Error('TDCII 文件未在清单中')
    return {name:r.name,role:r.role,bytes:r.bytes,sha256:r.sha256,datasets:r.datasets,gbParameterOrder:manifest.gb_parameter_order||[],warning:'这是原始场景/参数资源，不等于一次后验推断'}
  }
  return Object.freeze({resources,scenarios,find,describe,gbParameterOrder:manifest.gb_parameter_order||[]})
}

;
/* Scientific display helpers for the bounded local data payload. */
function realData11(canvas,event){
  if(!canvas||!event)return;
  const rows=event.posterior.preview_samples||[], d=window.devicePixelRatio||1;
  const box=canvas.getBoundingClientRect(), w=Math.max(240,Math.round(box.width*d)), h=Math.max(150,Math.round(box.height*d));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const c=canvas.getContext('2d'); c.clearRect(0,0,w,h); c.fillStyle='#071522'; c.fillRect(0,0,w,h);
  const pad={l:48*d,r:15*d,t:18*d,b:34*d};
  const xs=rows.map(r=>r.chirp_mass_source).filter(Number.isFinite), ys=rows.map(r=>r.chi_eff).filter(Number.isFinite);
  if(!xs.length||!ys.length){c.fillStyle='#ffcd88';c.font=(12*d)+'px ui-sans-serif';c.fillText('No finite preview fields',pad.l,pad.t+14*d);return;}
  const xmin=Math.min(...xs), xmax=Math.max(...xs), ymin=Math.min(...ys), ymax=Math.max(...ys);
  const sx=x=>pad.l+(x-xmin)/(xmax-xmin||1)*(w-pad.l-pad.r), sy=y=>h-pad.b-(y-ymin)/(ymax-ymin||1)*(h-pad.t-pad.b);
  c.strokeStyle='#376077';c.lineWidth=d; c.beginPath(); c.moveTo(pad.l,pad.t); c.lineTo(pad.l,h-pad.b); c.lineTo(w-pad.r,h-pad.b); c.stroke();
  c.fillStyle='#93b7cb'; c.font=(11*d)+'px ui-sans-serif'; c.fillText('chirp source / M_sun',pad.l,h-10*d); c.save();c.translate(13*d,h/2);c.rotate(-Math.PI/2);c.fillText('chi_eff',0,0);c.restore();
  c.fillStyle='#78def2'; for(const r of rows){if(!Number.isFinite(r.chirp_mass_source)||!Number.isFinite(r.chi_eff))continue; c.globalAlpha=.68; c.fillRect(sx(r.chirp_mass_source)-d,sy(r.chi_eff)-d,2*d,2*d)} c.globalAlpha=1;
  const q=event.posterior.quantiles||{}, qm=q.chirp_mass_source||{};
  c.strokeStyle='#ffc77e';c.setLineDash([4*d,4*d]); for(const z of [qm['0.05'],qm['0.5'],qm['0.95']])if(Number.isFinite(z)){c.beginPath();c.moveTo(sx(z),pad.t);c.lineTo(sx(z),h-pad.b);c.stroke()} c.setLineDash([]);
  c.fillStyle='#9db8c9';c.fillText('preview '+rows.length+' / full '+event.posterior.n_finite,pad.l,13*d);
}
function realData11Summary(event){
  const p=event.posterior,q=p.quantiles||{}, f=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'—';
  const row=(label,x,unit)=>{const y=x||{};return '<div class="u-row u-between u-line"><span>'+label+'</span><b>'+f(y['0.5'])+' ['+f(y['0.05'])+', '+f(y['0.95'])+'] '+unit+'</b></div>';};
  return '<div class="u-data-grid">'+row('chirp mass source',q.chirp_mass_source,'M_sun')+row('m1 detector',q.mass_1_detector,'M_sun')+row('m2 detector',q.mass_2_detector,'M_sun')+row('chi_eff',q.chi_eff,'')+row('D_L',q.luminosity_distance_mpc,'Mpc')+row('redshift',q.redshift,'')+'</div>';
}
function realData11Meta(event){
  const p=event.posterior, src=event.source||{}, preview=(p.preview_samples||[]).length;
  const hash=(src.archive_sha256||'').slice(0,12);
  return '<div class="u-data-grid"><div class="u-line"><span>事件 / 发布</span><b>'+event.event+' · '+event.release+'</b></div><div class="u-line"><span>模型</span><b>'+event.model+'</b></div><div class="u-line"><span>样本</span><b>'+p.n_finite+' finite / '+(p.n_raw??p.n_finite)+' raw · preview '+preview+'</b></div><div class="u-line"><span>来源类别</span><b>'+(p.provenance_class||'published PE samples')+'</b></div><div class="u-line"><span>权重</span><b>'+(p.weighting||'archive metadata not stated')+'</b></div><div class="u-line"><span>参考系</span><b>detector and source frame</b></div><div class="u-line"><span>单位</span><b>M_sun · Mpc · rad · GPS s</b></div><div class="u-line"><span>来源</span><b>'+(src.archive||'VisibleGWevents')+(hash?' · SHA256 '+hash+'…':'')+'</b></div><div class="u-data-note">preview 仅用于图形显示。分位数为边际 5/50/95%，不是联合可信区间，也不是重新运行的 PE。</div></div>';
}
function tdciiMeta11(){
  const a=typeof tdciiAdapter11==='function'&&typeof tdciiManifest11!=='undefined'?tdciiAdapter11(tdciiManifest11):null;
  if(!a)return '';
  const names=a.scenarios.slice(0,3).map(x=>x.name).join(', ');
  return '<div class="u-data-note"><b>TDCII metadata</b> '+a.resources.length+' resources / '+a.scenarios.length+' scenario HDF5. Examples '+names+'. GB parameter order '+a.gbParameterOrder.length+' fields. Metadata only. These benchmark resources are not CBC posterior samples.</div>';
}

;
/* v1.2 posterior import and joint-region view helpers. */
function realData12Meta(event,sourceLabel='local import'){
  const p=event.posterior||{}, rows=p.preview_samples||[];
  return '<div class="u-data-grid"><div class="u-line"><span>事件</span><b>'+String(event.event||'imported-event')+'</b></div><div class="u-line"><span>模型</span><b>'+String(event.model||'imported-posterior')+'</b></div><div class="u-line"><span>样本</span><b>'+String(p.n_finite??rows.length)+' full · '+rows.length+' displayed</b></div><div class="u-line"><span>frame / units</span><b>detector/source · M_sun · Mpc · rad · GPS s</b></div><div class="u-line"><span>来源</span><b>'+String(sourceLabel)+'</b></div></div>';
}
function drawPosterior12Joint(canvas,event,xKey='chirp_mass_source',yKey='chi_eff',level=.9){
  if(typeof posteriorAdapter12==='undefined')throw Error('v1.2 posterior adapter 未加载');
  const rows=event?.posterior?.preview_samples||[];
  const region=posteriorAdapter12.jointCredibleRegion(rows,xKey,yKey,level,{bins:48});
  posteriorAdapter12.drawJointCredible(canvas,region,rows);
  return region;
}
function posterior12ImportStatus(result){
  if(!result)return '未导入';
  if(result.kind==='hdf5-metadata-required')return result.warning;
  return '已导入 '+result.events.length+' 个事件。图形使用文件中的有限样本，联合区域为二维网格 HPD 近似。';
}

;
// L 型干涉仪剖视模型。臂长和地面尺寸的比例用于展示，建筑及光路已放大。