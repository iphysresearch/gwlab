function teaching10(infer,lab,stop){
 const host=$('u'),ui=k=>$('u-'+k),all=q=>Array.from(host.querySelectorAll(q))
 const txt=(k,x)=>ui(k).textContent=x,html=(k,x)=>ui(k).innerHTML=x,showEl=(k,visible)=>ui(k).hidden=!visible
 const f=fmt10,esc=safe10,params=['steps','burn','chains','thin','seed']
 const fields={mc:'ℳ',q:'q',chi:'χeff',m1:'m₁',m2:'m₂'}
 const line=(a,b)=>'<div class="u-row u-between u-line"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>'
 const head=s=>'<h3>'+esc(s)+'</h3>',warn=s=>s?'<p class="u-warn">'+esc(s)+'</p>':''
 const msg=s=>{txt('message',s);showEl('message',!!s);if(s)host.scrollTop=0}
 const catalog=catalog10.events,known=catalog.filter(e=>e.strain),byId=id=>catalog.find(e=>e.id===id)
 let o={...defaults10},source,settings,result,loc,mcmc,world,pick,inverse,job,taskId,playing=true,chosen=catalog[0],activePE12=null,sky14=null,activeHEAL14=null,renderPE12=()=>{}
 const grid=()=>result?.posts?.[o.prior],sample=()=>mcmc?.samples[o.index]
 const hasCSV=()=>!!mcmc,portable=()=>!source?.external&&!['teacher','class'].includes(o.page)
 const state=()=>source?.external&&o.active?{...check10(o),id:taskId?'assignment':'external'}:check10(source?.external?defaults10:o)
 const hint=()=>portable()?'场景保存事件、推断和采样设置及所选样本。导入时重新计算。CSV 按链导出后验样本。':'课堂与外部数据不写入场景。请单独保管原文件、答卷和报告。'
 const journal=new Map()
 function records(){
   const key=taskId||'local'
   if(!journal.has(key))journal.set(key,[])
   return journal.get(key)
 }
 function refreshLog(){
   const log=records()
   showEl('records',!!result);showEl('undo',!!log.length)
   txt('total',log.length?'已记录 '+log.length+' 组，将写入报告':'保存当前参数与读数到报告')
   html('log',log.map(x=>'<li>'+esc(x)+'</li>').join(''))
 }
 ui('record').onclick=()=>{
   if(!result)return
   const r=result.best,m=mcmc,z=sample()
   let v=source.id+'，'+conditions()+'，模板 '+r.id+'，网络 ρ '+f(r.score,4)+'，L1 − H1 '+f(1000*(r.time.L1-r.time.H1),4)+' ms。'
   if(!m)v+='无符合候选。'
   else{
     const b=orbitWorld10(z,0)
     v+=menus9.prior[o.prior]+'，种子 '+m.seed+'，'+m.chains+' 链 × '+m.steps+' 步，预热 '+m.burn+'，间隔 '+m.thin+'，R̂ '+f(m.rhat,4)+'，最小 ESS '+f(m.ess,1)+'，χeff '+range(m.summary.chi,3)+'。'+m.warning
     v+='样本 '+(o.index+1)+'，m₁ / m₂ '+f(z.m1)+' / '+f(z.m2)+' M☉，χeff '+f(z.chi,3)+'，轨道半径 '+b.orbit.map(x=>f(x)).join(' / ')+' km。'
     if(loc?.ok)v+='条件天区 '+f(loc.area90,2)+' 平方度。'
     if(pick)v+='点选 α '+f(pick.ra)+'°，δ '+f(pick.dec)+'°，权重 '+f(pick.weight,5)+(pick.in90?'，在':'，不在')+' 90% 天区内。'
   }
   records().push(v);refreshLog()
 }
 ui('undo').onclick=()=>{records().pop();refreshLog()}
 const current=id=>!!id&&id===taskId&&!!result
 function csv(){
   if(!mcmc)return ''
   const w=grid().weights
   return 'chain,index,id,m1,m2,mc,q,chi,logL,grid_probability\r\n'+mcmc.samples.map((z,i)=>[1+Math.floor(i/mcmc.kept),1+i%mcmc.kept,z.id,z.m1,z.m2,z.mc,z.q,z.chi,z.logL,w[mcmc.indices[i]]].join(',')).join('\r\n')+'\r\n'
 }
 const range=(a,d=2)=>f(a.mid,d)+'  ['+f(a.lo,d)+', '+f(a.hi,d)+']'
 const summary=(p,title)=>rows10(['参数',title+' · 中位数 [5%, 95%]'],Object.keys(fields).map(k=>[fields[k],range(p[k],k==='chi'?3:2)]))
 function conditions(){
   return source.ids.join(' + ')+'　·　'+settings.lo+'–'+settings.hi+' Hz　·　'+menus9.bank[settings.bank]+'　·　门限 '+settings.cut
 }
 function evidence(){
   if(!result)return ''
   const r=result.best
   return '<p>'+esc(conditions())+'</p>'+line(result.ok?'符合候选':'未符合 · 最高分模板',r.id)+line('网络 ρ',f(r.score,5))+line('L1 − H1',f((r.time.L1-r.time.H1)*1000,5)+' ms')+
     rows10(['台站','单站 ρ','峰时 / s'],result.ids.map(k=>[k,f(r.snr[k],4),f(r.time[k],7)]))+
     (grid()?summary(grid().summary,'网格')+line('相干 90% 天区',loc?.ok?f(loc.area90,4)+' 平方度':'无'):'')+
     '<p>峰时从分析窗起点计。质量以探测器参考系 M☉ 表示。'+(grid()?esc(menus9.prior[o.prior])+'。':'')+(settings.notch?'已屏蔽谱线。':'未屏蔽谱线。')+'</p>'
 }
 function report(sub,doc){
   if(!result)return
   const r=result.best,m=mcmc
   const a=['# 引力波探测虚拟实验室 · v1.1 实验报告','','## 数据与搜索','',indent10(source.id+'　'+conditions()),'']
   if(doc)a.push(indent10(doc.payload.title+'　'+doc.id+'\n'+doc.payload.prompt+'\n'+sub.author),'')
   if(byId(o.id)&&!source.external)a.push('[GWOSC · GWTC-1]('+byId(o.id).url+')，H1、L1 校准应变，CC BY 4.0。','')
   if(source.gps!=null)a.push('分析起点 GPS '+source.gps+' s，姿态来源 '+source.epochSource+'。','')
   if(source.fingerprint)a.push('外部数据文本 SHA-256 '+source.fingerprint+'。','')
   if(o.source)a.push(indent10(JSON.stringify(o.source)),'')
   a.push('采样率 4096 Hz，分析窗长 4 s。'+(settings.notch?'已屏蔽谱线。':'未屏蔽谱线。')+'相干振幅先验尺度 '+settings.amplitude+'。','')
   for(const k of result.ids)a.push('- '+k+'　ρ '+f(r.snr[k],5)+'，峰时 '+f(r.time[k],7)+' s')
   a.push('','## 网格检索与定位','','模板 '+r.id+'。先验 '+menus9.prior[o.prior]+'。',pdf10(result,loc,o.prior),'',loc?.warning||'')
   if(m){
     a.push('## 多链采样','','每链 '+m.steps+' 步，预热 '+m.burn+' 步，每 '+m.thin+' 步抽取，'+m.chains+' 链共保留 '+m.samples.length+' 点。种子 '+m.seed+'。','',
       '接受率 '+f(m.acceptance*100)+'%，最大 R̂ '+f(m.rhat,4)+'，最小 ESS '+f(m.ess,1)+'，与离散目标的总变差 '+f(m.tv,5)+'。'+m.warning,'')
     for(const k in fields)a.push('- '+fields[k]+'　'+range(m.summary[k],4))
     const z=sample(),b=orbitWorld10(z,0)
     a.push('','## 三维观察','','第 '+(o.index+1)+' 个样本，模板 '+z.id+'，m₁ '+f(z.m1)+' M☉，m₂ '+f(z.m2)+' M☉，χeff '+f(z.chi,3)+'。牛顿圆轨道半径 '+b.orbit.map(x=>f(x)).join('、')+' km。')
     if(pick)a.push('点选 α '+f(pick.ra)+'°，δ '+f(pick.dec)+'°，相对权重 '+f(pick.weight,5)+'。')
   }
   a.push('','内禀参数局限于离散模板。天区以最佳模板为条件，未做天空与质量联合采样。单次搜索不足以确定长期误警率。')
   if(records().length)a.push('','## 对照记录','',...records().map((x,i)=>indent10((i+1)+'. '+x)))
   if(sub)a.push('','## 作答','',...course10.rules.map(([k,title])=>'- '+title+'　'+sub.answers[k]),'','## 判断依据','',indent10(sub.note))
   saveContent(a.join('\n')+'\n','md','text/markdown;charset=utf-8','GWLab-v11-'+(taskId?.slice(0,8)||state().id))
 }
 const pupil=classroom10({ui,msg,analyse:(data,id)=>load(data,id),visit,evidence,report,current})
 function catalogPage(){
   const query=ui('find').value.toUpperCase().trim(),rows=catalog.filter(z=>(z.id+' '+z.kind).includes(query))
   if(rows.length&&!rows.includes(chosen))chosen=rows[0]
   const z=chosen
   html('events',rows.length?'<table><thead><tr><th>事件</th><th>类型</th><th>m₁ / M☉</th><th>m₂ / M☉</th><th>距离 / Mpc</th><th>数据</th></tr></thead><tbody>'+rows.map(e=>'<tr data-id10="'+e.id+'" class="'+(e===z?'u-select':'')+'"><td><button>'+e.id+'</button></td><td>'+e.kind+'</td><td>'+e.m1+'</td><td>'+e.m2+'</td><td>'+e.distance+'</td><td>'+(e.strain?'<b>应变</b>':'摘要')+'</td></tr>').join('')+'</tbody></table>':'没有相符的事件。')
   html('details',!rows.length?'':head(z.id+'　·　'+z.kind)+line('目录网络 SNR',z.snr)+rows10(['公布量','中位数 [90% 区间]'],Object.entries({m1:'m₁ / M☉',m2:'m₂ / M☉',mc:'ℳ / M☉',chi:'χeff',distance:'距离 / Mpc',z:'红移'}).map(([k,l])=>[l,z[k]+' ['+z.interval[k].join(', ')+']']))+
     '<p>GPS '+z.gps+'　<a target="_blank" rel="noopener" href="'+z.url+'">数据来源 ↗</a></p>'+(z.strain?'<button class="u-primary" id="gw-u-open">重新分析双站应变 →</button>':'<p>仅供查阅。本页没有该事件的应变记录。</p>'))
   if(ui('open'))ui('open').onclick=()=>selectEvent(z.id)
   const peSel=ui('pe-event');
   const sessionRecord=(patch,reason)=>{const store=globalThis.GWLabSession17;if(!store)return;try{store.record(patch,reason)}catch(err){console.warn('GWLabSession17',err)}};
   renderPE12=e=>{if(!e)return;activePE12=e;sessionRecord({event:e,source:e.source,posterior:e.posterior,sky:activeHEAL14},'posterior-render');if(peSel)peSel.value=e.event||'imported-event';txt('pe-badge',e.model==='PublicationSamples'?'PublicationSamples · preview only':'imported posterior · validated');html('pe-meta',typeof realData12Meta==='function'?realData12Meta(e,e.source?.archive||'local import'):realData11Meta(e));realData11(ui('realcorner'),e);html('pe-summary',realData11Summary(e));html('taiji-meta',tdciiMeta11());if(activeHEAL14&&globalThis.healpix14){try{const lev=Number(ui('pe-level')?.value||.9),hr=activeHEAL14.regions[lev]||activeHEAL14.regions[String(lev)]||activeHEAL14.regions[.9];healpix14.draw(ui('healpix'),activeHEAL14,lev,{maxPoints:18000});txt('healpix-status','HEALPix '+Math.round(lev*100)+'% · nside '+activeHEAL14.nside+' · 面积 '+(hr?.area_deg2?.toFixed(3)||'—')+' deg² · '+(activeHEAL14.nest?'NESTED':'RING')+' · '+(activeHEAL14.source?.backend||'browser'))}catch(errH){txt('healpix-status','HEALPix 天区不可用 · '+errH.message)}}try{const x=ui('pe-x')?.value||'chirp_mass_source',y=ui('pe-y')?.value||'chi_eff',level=Number(ui('pe-level')?.value||.9),norm=posteriorAdapter12.normalizeEvent(e),reg=drawPosterior12Joint(ui('realjoint'),norm,x,y,level);txt('joint-status','二维 '+Math.round(level*100)+'% HPD 近似 · 样本质量 '+reg.credibleMass.toFixed(4)+' · 面积 '+reg.area.toPrecision(5)+' '+x+'×'+y);if(globalThis.posteriorAdapter13){try{const vol=posteriorAdapter13.jointVolume(norm.posterior.preview_samples,Number(ui('3d-level')?.value||.9),18),jp=posteriorAdapter13.jointPosterior(norm.posterior.preview_samples);if(globalThis.sky3d16||globalThis.sky3d15||globalThis.sky3d14){const skyApi=globalThis.sky3d16||globalThis.sky3d15||globalThis.sky3d14;sky14=sky14||skyApi.create(ui('real3d'),ui('3d-status'));sky14.set({rows:norm.posterior.preview_samples,level:Number(ui('3d-level')?.value||.9),volume:vol});sessionRecord({metrics:{sky3d:sky14.metrics?.()||{credibleMass:vol.credibleMass,points:vol.points?.length||0}},approximation:{threeD:'posteriorAdapter13 jointVolume; GPU sky3d16 when available'}},'sky3d-render')}else{posteriorAdapter13.drawSky3d(ui('real3d'),vol,{samples:norm.posterior.preview_samples});txt('3d-status','三维天区 '+Math.round(level*100)+'% HPD · 可信质量 '+vol.credibleMass.toFixed(4)+' · 选中网格 '+vol.points.length+' · 联合 '+jp.keys.length+'D · Mpc')} }catch(err3){txt('3d-status','三维天区不可用 · '+err3.message)}}}catch(err){txt('joint-status','联合区域不可用 · '+err.message)}};
   if(peSel&&typeof posteriorCatalog11!=='undefined'){
     const entries=posteriorCatalog11.catalog||[];
     peSel.innerHTML=entries.map(e=>'<option value="'+esc(e.event)+'">'+esc(e.event)+'</option>').join('');
     const selected=entries.find(e=>e.event===peSel.value)||entries[0];
     renderPE12(selected); peSel.onchange=()=>renderPE12(entries.find(x=>x.event===peSel.value));
   }
 }
 function draw(){
   if(o.active&&o.page==='corner'&&mcmc&&ui('corner').clientWidth)inverse=drawCorner10(ui('corner'),mcmc,{axes:o.axes,sample:sample()})
 }
 const inspect=()=>{
   if(!ui('pick'))return
   html('pick',pick?line('α · δ',f(pick.ra)+'°　'+f(pick.dec)+'°')+line(pick.in90?'90% 天区内':'90% 天区外','权重 '+f(pick.weight,4)):'<p>点选天球，查询方向权重。</p>')
 }
 function point(i){
   if(!mcmc)return
   const n=mcmc.samples.length
   o.index=(i+n)%n
   const z=sample(),b=orbitWorld10(z,0)
   txt('which','第 '+(1+Math.floor(o.index/mcmc.kept))+' 链　'+(1+o.index%mcmc.kept)+' / '+mcmc.kept)
   ui('sample').max=n-1;ui('sample').value=o.index
   html('values',[['m₁',f(z.m1)+' M☉'],['m₂',f(z.m2)+' M☉'],['ℳ',f(z.mc)+' M☉'],['q',f(z.q,3)],['χeff',f(z.chi,3)]].map(([k,v])=>'<span>'+k+' <b>'+v+'</b></span>').join(''))
   if(ui('orbit'))html('orbit',line('质心半径 r₁ / r₂',b.orbit.map(x=>f(x,1)).join(' / ')+' km')+line('引力波频率',f(b.frequency,1)+' Hz'))
   if(o.page==='world')world?.set({sample:z})
   else draw()
 }
 function render(){
   const corner=o.page==='corner',inLab=corner||o.page==='world',m=mcmc,p=grid(),sky=loc?.ok,interactive=!!m&&inLab
   for(const page of ['catalog','teacher','class'])showEl(page,o.page===page)
   for(const el of all('[data-tab10]')){const active=el.dataset.tab10===o.page;el.classList.toggle('on',active);if(el.getAttribute('role')==='tab')el.setAttribute('aria-selected',active?'true':'false')}
   showEl('lab',inLab);showEl('control',inLab)
   showEl('banner',inLab&&!!taskId);txt('btext',taskId?'课堂 '+taskId.slice(0,8)+'　·　已锁定检索条件与先验':'')
   if(!inLab){if(o.page==='class'&&!pupil.busy)pupil.ready();if(o.page==='catalog')catalogPage();return}
   const events=Object.fromEntries(known.map(e=>[e.id,e.id]))
   if(source?.external||o.source)events.current=source?.external?source.id:menus9.data[o.source.data]+' · 推断'
   html('event',options10(events,events.current?'current':o.id))
   ui('event').disabled=!!taskId
   if(taskId)html('event','<option>课堂数据</option>')
   txt('title',corner?'质量与自旋后验':source?.id||o.id)
   txt('meta',source?conditions():'')
   showEl('views',interactive&&!corner);showEl('chart',interactive&&corner)
   showEl('world',interactive&&!corner);showEl('corner',interactive&&corner)
   showEl('track',interactive);showEl('tune',interactive&&corner)
   showEl('extra',!!result);showEl('empty',!!result&&!m)
   ui('report').disabled=!result;showEl('report',!taskId);ui('csv').disabled=!m
   txt('tip','');html('info','');html('stats','')
   refreshLog()
   if(!result)return
   html('raw',evidence())
   if(!m){
     html('empty',head('没有符合候选')+'<p>各站峰值或到时差未通过联合检验。请检查各站读数。此时不计算后验和天区。</p>'+(taskId?'<button data-go10="class">继续作答</button>':'<button data-go10="catalog">切换事件</button>'))
     html('info',evidence());return
   }
   ui('axes').value=o.axes;ui('mode').value=sky?o.mode:'binary';ui('mode').disabled=!sky
   html('prior',options10(menus9.prior,o.prior));ui('prior').disabled=!!taskId
   params.forEach(k=>ui(k).value=o[k])
   const diag=line('最大 R̂  /  最小 ESS',f(m.rhat,4)+' / '+f(m.ess,0))+line('接受率  /  总变差',f(100*m.acceptance,1)+'% / '+f(m.tv,4))
   const tag=head('后验样本　·　'+m.samples.length)+summary(m.summary,'MCMC')+warn(m.warning)
   const boundary=Object.keys(p.edge).filter(k=>p.edge[k]>.1).map(k=>fields[k])
   const warning=boundary.length?warn(boundary.join('、')+' 的端点概率超过 10%，请检查模板范围。'):''
   if(corner){
     html('stats',diag+tag+warning+'<p>在固定离散网格上运行 Metropolis–Hastings。下方展开网格摘要可核对采样误差。</p>')
     txt('tip','点选直方图或散点，取最近的实际保留样本。质量单位为 M☉。右上角显示各链预热后的轨迹。')
   }else{
     html('info',head('网络相干定位')+line('模板 '+result.best.id+'　·　网络 ρ',f(result.best.score,3))+
       (sky?line('90% 天区',f(loc.area90,1)+' 平方度')+line('峰向 α · δ',f(loc.best.ra,1)+'°　'+f(loc.best.dec,1)+'°')+'<div id="gw-u-pick"></div>':warn('没有可用的天区。请核对时间或姿态。'))+
       warn(loc?.warning)+(source.epochSource==='approx'?warn('外部 GPS 使用近似地球姿态。'):''))
     html('stats',tag+'<div id="gw-u-orbit"></div>'+warning+'<button data-go10="corner" class="u-primary">查看角图与链诊断 →</button><p>双星用探测器系质量。天区固定在最佳模板上，与内禀参数分别推断。</p>')
     txt('tip','拖动旋转，滚轮缩放，双击复位。亮弧标出可能方向。轨道环带覆盖半径的中间 90%，箭头假设两星自旋投影相同。牛顿圆轨道慢放 100 倍。')
     if(!world)world=createWorld10(ui('world'),{onPick:p=>{pick=p;inspect()}})
     world.set({loc:sky?loc:null,rows:result.rows,weights:m.histogram,sample:sample(),mode:sky?o.mode:'binary',pick,playing});world.resize()
     inspect()
   }
   point(o.index)
 }
 function visit(page){
   msg('');o.page=page;host.scrollTop=0;render()
 }
 function clear(){
   world?.set({loc:null,rows:null,weights:null,sample:null,pick:null});job?.cancel();job=result=loc=mcmc=inverse=pick=taskId=null
 }
 function resample(a){
   if(!result?.ok)return
   const m=sampler10(result.rows,result.posts[a.prior].weights,a)
   mcmc=m;o=a
 }
 async function load(data,id=null){
   clear();source=data;taskId=id
   if(id)o={...defaults10,page:'class',active:o.active}
   settings={...base9,...o.source,cut:data.cut??o.source?.cut??5,bank:data.bank||o.source?.bank||'full',notch:data.notch??o.source?.notch??true}
   if(id&&typeof data.R==='number')settings.data='empty'
   msg('');showEl('busy',true);render()
   const active=job=run10(data,settings,x=>txt('busy',x))
   try{
     const out=await active.promise
     if(job!==active)throw new DOMException('已切换','AbortError')
     result=out.result;loc=out.loc
     resample(o);render();return out
   }catch(e){
     if(active===job){result=mcmc=loc=null;msg('分析失败。'+e.message);render()}
     if(id)throw e
   }finally{if(job===active){job=null;showEl('busy',false)}}
 }
 function selectEvent(id,external=null){
   o={...o,source:null,id:external?defaults10.id:id,page:'world',index:0}
   chosen=byId(id)||chosen;host.scrollTop=0
   load(external||catalog10.load(id))
 }
 host.addEventListener('click',e=>{
   const t=e.target.closest('[data-tab10],[data-go10],[data-id10]')
   if(!t)return
   if(t.dataset.id10){chosen=byId(t.dataset.id10);catalogPage()}
   else {visit(t.dataset.tab10||t.dataset.go10);t.closest('details')?.removeAttribute('open')}
 })
 ui('find').oninput=catalogPage
 ui('event').onchange=e=>{if(e.target.value!=='current')selectEvent(e.target.value)}
 const redrawPE12=()=>renderPE12(activePE12);
 ui('pe-redraw').onclick=redrawPE12;ui('pe-x').onchange=redrawPE12;ui('pe-y').onchange=redrawPE12;ui('pe-level').onchange=redrawPE12;const level14=ui('3d-level'),slice14=ui('3d-slice');if(level14){level14.oninput=()=>{ui('3d-level-value').textContent=Math.round(Number(level14.value)*100)+'%';if(sky14)sky14.setLevel(level14.value);else renderPE12(activePE12)}}if(slice14){slice14.oninput=()=>{ui('3d-slice-value').textContent=Math.round(Number(slice14.value)*100)+'%';sky14?.setSlice(slice14.value)}}ui('3d-reset').onclick=()=>{sky14?.reset();if(slice14){slice14.value=.5;ui('3d-slice-value').textContent='50%'}};
 ui('pe-import').onchange=async e=>{const file=e.target.files[0];if(!file)return;e.target.value='';try{let imported;if(/\.(?:h5|hdf5)$/i.test(file.name)){if(!globalThis.GWLabHDF5Posterior13)throw new Error('浏览器 HDF5 解析器未加载');const parsed=await (globalThis.GWLabHDF5Worker15?GWLabHDF5Worker15.parseFile(file,{maxSamples:20000,onProgress:p=>{if(p.phase==='read')txt('pe-import-status',(p.worker?'Worker ':'')+'读取 HDF5 '+Math.round(100*p.fraction)+'%')}}):(globalThis.GWLabHDF5Stream14?GWLabHDF5Stream14.parseFileStream(file,{maxSamples:20000,onProgress:p=>{if(p.phase==='read')txt('pe-import-status','读取 HDF5 '+Math.round(100*p.fraction)+'%')}}):GWLabHDF5Posterior13.parseFile(file,{maxSamples:20000})));let heal14=null;if(globalThis.GWLabHEALPixWorker16||globalThis.healpix14){try{txt('pe-import-status','Worker 解析 HEALPix 天区概率图');heal14=await (globalThis.GWLabHEALPixWorker16?GWLabHEALPixWorker16.parseFile(file,{path:'PublicationSamples/skymap',levels:[.5,.9],onProgress:p=>{if(p.phase==='read')txt('pe-import-status','Worker 读取 HEALPix '+Math.round(100*p.fraction)+'%')}}):healpix14.parseH5(file,{path:'PublicationSamples/skymap',levels:[.5,.9]}))}catch(errH){txt('pe-import-status','后验已读取，HEALPix 未找到 · '+errH.message)}}activeHEAL14=heal14;const rows=posteriorAdapter13.canonicalizeRows(parsed.rows).filter(r=>Number.isFinite(Number(r.mass_1_detector))&&Number.isFinite(Number(r.mass_2_detector))&&Number(r.mass_1_detector)>=Number(r.mass_2_detector)&&Number(r.mass_2_detector)>0&&Number.isFinite(Number(r.ra_rad))&&Number.isFinite(Number(r.dec_rad))&&Number.isFinite(Number(r.luminosity_distance_mpc))&&Number(r.luminosity_distance_mpc)>0);if(rows.length<2)throw new Error('HDF5 后验缺少可用质量、距离或天区字段');const summary13=posteriorAdapter13.summarize(rows,['chirp_mass_source','mass_1_detector','mass_2_detector','chi_eff','luminosity_distance_mpc','redshift']),quantiles13=Object.fromEntries(Object.entries(summary13).map(([k,v])=>[k,{'0.05':v.q05,'0.5':v.q50,'0.95':v.q95}]));const event={event:parsed.event_id,release:'local HDF5',model:'HDF5 posterior',source:{...parsed.source,preview_only:rows.length<parsed.source.n_raw},posterior:{n_finite:parsed.source.n_raw,preview_only:rows.length<parsed.source.n_raw,preview_samples:rows,quantiles:quantiles13}};imported=posteriorAdapter12.importDocument({schema:'gwlab.posterior.v1',catalog:[event]})}else{activeHEAL14=null;imported=await posteriorAdapter12.importFile(file)}if(imported.kind==='hdf5-metadata-required'){txt('pe-import-status',imported.warning);return}activePE12=imported.events[0];sessionRecord({event:activePE12,source:activePE12.source,posterior:activePE12.posterior,sky:activeHEAL14,metrics:{posterior_import:{backend:activePE12.source?.backend||'browser',preview_count:activePE12.posterior?.preview_samples?.length||activePE12.posterior?.row_count||0}},approximation:{posterior_preview:!!activePE12.posterior?.preview_only},provenance:[{kind:'posterior-import',format:/\.(?:h5|hdf5)$/i.test(file.name)?'HDF5':'JSON',name:file.name,backend:activePE12.source?.backend||'browser'}]},'posterior-import');txt('pe-import-status',/\.(?:h5|hdf5)$/i.test(file.name)?'HDF5 · '+activePE12.posterior.preview_samples.length+' 行已解析 · '+(activePE12.source?.backend||'browser'):posterior12ImportStatus(imported));renderPE12(activePE12)}catch(err){txt('pe-import-status','导入失败 · '+err.message)}};
 ui('upload').onchange=async e=>{
   const file=e.target.files[0];if(!file)return
   e.target.value=''
   try{const raw=await read10(file),d=catalog10.parse(raw);d.fingerprint=await course10.hash(raw);selectEvent('',d)}
   catch(err){msg('导入失败。'+err.message)}
 }
 ui('mode').onchange=e=>{o.mode=e.target.value;render()}
 ui('play').onclick=()=>{playing=!playing;txt('play',playing?'暂停':'播放');world?.set({playing})}
 ui('reset').onclick=()=>{pick=null;world?.set({pick});world?.reset();inspect()}
 ui('apply-world').onclick=()=>{if(o.mode==='sky')o.mode='both';visit('world')}
 ui('sample').oninput=e=>point(+e.target.value)
 ui('next').onclick=()=>point(o.index+1);ui('back').onclick=()=>point(o.index-1)
 ui('axes').onchange=e=>{o.axes=e.target.value;draw()}
 ui('corner').onclick=e=>{
   const b=e.currentTarget.getBoundingClientRect(),row=inverse?.(e.clientX-b.left,e.clientY-b.top)
   if(row)point(mcmc.samples.indexOf(row))
 }
 new ResizeObserver(draw).observe(ui('corner'))
 function run(){
   try{
     const a={...o,index:0,prior:taskId?'flat':ui('prior').value}
     for(const k of params)a[k]=ui(k).valueAsNumber
     resample(check10(a));msg('');render()
   }catch(e){msg('未改变采样。'+e.message+' 每链 100–50000 步，预热后至少保留 40 步，2–8 链，间距 1–10，种子 0–999999。')}
 }
 ui('run').onclick=run;ui('prior').onchange=run
 ui('csv').onclick=()=>saveContent(csv(),'csv','text/csv;charset=utf-8','GWLab-MCMC-'+(taskId?.slice(0,8)||state().id))
 ui('report').onclick=()=>report()
 function show(yes,restored=false){
   if(yes&&GW29.guard('teach',()=>show(yes,restored)))return
   let incoming=null
   if(yes&&!restored){
     if(infer.active&&infer.state().page!=='space')incoming=infer.state()
     else if(lab.active){
       const a=lab.state()
       if(a.mode!=='tdi'){
         incoming={...base9,data:a.mode==='real'?'real':a.inject?'sim':'empty'}
         for(const k of ['triple','seed','scale','gain','peak','lo','hi','cut','notch'])incoming[k]=a[k]
         for(const k of ['ra','dec','inc','psi','distFactor','day'])incoming[k]=s[k]
       }
     }
   }
   o.active=yes;host.hidden=!yes;$('r-teach').classList.toggle('on',yes);$('r').classList.toggle('teach10',yes)
   if(!yes)return
   stop();document.querySelectorAll('#gw-header [data-tour]').forEach(e=>e.classList.remove('on'))
   host.scrollTop=0
   if(incoming)o={...defaults10,active:true,id:incoming.data==='real'?'GW150914':'sim',source:check9(incoming),prior:incoming.prior}
   else if(!restored&&(result||job)){render();return}
   load(o.id==='sim'?simInput10(o.source):catalog10.load(o.id))
 }
 return {show,get active(){return o.active},tick(dt){if(o.page==='world'&&mcmc)world?.tick(dt)},state,
   restore(a){clear();source=null;o={...(a||defaults10)}},csv,portable,hasCSV,hint}
}

;