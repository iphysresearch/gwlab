// Link only to public experiments. Persist identifiers, never event data or URL parameters.
(()=>{
 'use strict'
 const groups=[
  ['detectors','探测器与漫游','Detectors & tours','solar','从太阳系到检验质量','From solar orbits to test masses'],
  ['event','地面观测与推断','Ground data & inference','chirp31','用双站数据检验波形','Test a waveform against two detectors'],
  ['gravity','强场引力','Strong gravity','mots','追踪双黑洞并合','Follow a black hole merger'],
  ['space','空间引力波','Space interferometry','tdi','从轨道演化到相位读出','From orbital dynamics to phase readout'],
  ['research','后验与数据','Posteriors & data','ray','复核参数与原始数据','Inspect parameters and source data']
 ]
 const routes=[
 // id, group, route, localized title, explanatory line, search aliases
 ['solar',0,'workspace.html#solar','三维太阳系','Solar System','跟随地球与太极星座的日心轨道','Follow Earth and Taiji in heliocentric orbit','orbit 星历 太极'],
 ['ground',0,'workspace.html#ground','地面干涉仪','Ground interferometer','从台站进入臂腔与悬挂系统','Enter the arm cavity and mirror suspension','LIGO 光腔 地基'],
 ['space',0,'workspace.html#space','太极三星编队','Taiji constellation','沿双向激光链路走近卫星','Trace bidirectional laser links between spacecraft','空基 constellation'],
 ['mosa',0,'workspace.html?view=mosa#space','MOSA 光学组件','Inside a MOSA','查看望远镜、光学平台与检验质量','Inspect the telescope, optical bench and test mass','GRS sensor laser'],
 ['response',0,'workspace.html?view=field#lab','时空形变','Spacetime strain','转动偏振角，观察自由质点的相对位移','Rotate the polarization and compare test particle displacements','polarization spacetime'],
 ['joint',0,'workspace.html#joint','地空联测','Ground–space network','比较同一波前在地球与太极的到时','Compare the arrival times at Earth and Taiji','传播时差 delay'],
 ['chain',0,'workspace.html#chain','测量链与噪声','Measurement chain','从入射应变追踪到仪器输出','Follow the signal from strain to instrument readout','PSD noise 传递函数'],
 ['coherent41',1,'events/coherent41.html','相干重建与残差检验','Coherent signal and residuals','比较实测应变、时频能量与相干分量','Compare measured strain, time-frequency energy and coherent signals','GWOSC GW170814 HLV 相干 重建 残差'],
 ['stations40',1,'events/stations40.html','多台站波形与到时','Strain and arrival times','对齐 H1、L1 与 V1 的实测信号，检查共同残差','Align H1, L1 and V1 data and inspect residuals','GW170814 GWOSC GWTC 时延 多站 地面 三站'],
 ['evolution39',1,'events/evolution39.html','黑洞群体如何随红移演化','Black hole populations across redshift','比较质量峰、自旋和选择函数的不确定性','Explore evolving mass peaks, spins and selection uncertainty','GWTC-3 BBH hierarchical bootstrap redshift 后验 层次贝叶斯'],
 ['evolution38',1,'events/evolution38.html','质量、自旋与红移','Mass, spin and redshift','比较黑洞自旋分布与并合率演化','Explore black hole spins and merger-rate evolution','GWTC-3 BBH Bayesian hierarchical 后验 选择效应'],
 ['hierarchy',1,'events/hierarchy.html','双黑洞层次推断','Hierarchical inference','用事件后验与搜索注入约束质量谱','Constrain the mass spectrum with event posteriors and search injections','GWTC-3 BBH population 选择效应'],
 ['selection',1,'events/selection.html','探测选择效应','Detection selection effects','用公开注入比较质量分布','Compare mass distributions using public injections','GWTC-3 BBH population efficiency 注入 质量'],
 ['populations',1,'events/populations.html','并合事件群体','Merger populations','联动筛选 GWTC-3 的质量、自旋和红移','Filter GWTC-3 by mass, spin and redshift','GWTC-3 LIGO Virgo redshift spin population'],
 ['gwtc3',1,'events/gwtc3.html','GWTC-3 事件目录','GWTC-3 catalog','按事件查看质量、自旋、距离和公开应变数据','Explore masses, spin, distance and available strain data','GWOSC O3b GW200311 GW200129 gravitational wave catalog 后验'],
 ['timing',1,'events/?view=timing&event=GW170814','三站到时比较','Three-detector timing','比较三站实测相关峰和事件外背景','Compare delay peaks with off-event data','GW170814 H1 L1 V1 Virgo 时差'],
 ['events',1,'events/','地面事件对照','Compare ground events','查看五次并合的应变、噪声谱与时频图','Explore the strain, noise and spectrograms of five mergers','GWOSC LIGO Virgo GW170104 GW170809 GW170814 GW170818 V1 H1 L1'],
 ['strain',1,'workspace.html#gw150914','GW150914 双站实测','GW150914 strain','比较 H1、L1 白化应变、后验波形与残差','Compare whitened H1 and L1 strain with the posterior','GWOSC PSD LIGO residual'],
 ['network',1,'workspace.html?view=network#gw150914','相干重建与时频图','Coherence and Q transform','比较两站的时频能量与残差','Compare time–frequency energy and residuals','Q-transform Q扫描 GW150914 H1 L1'],
 ['manual',1,'workspace.html?view=manual#gw150914','双站波形对齐','Waveform alignment','调整时差、相位与振幅，核对匹配度','Adjust delay, phase and amplitude, then check the match','GW150914 H1 L1'],
 ['discovery',1,'workspace.html#discovery','信号发现','Signal detection','白化数据，比较模板与噪声背景','Whiten the data and inspect the noise background','injection 匹配滤波'],
 ['inference',1,'workspace.html#inference','科学推断','Inference','搜索模板、估计误警率并定位波源','Search templates, estimate false alarm rates and localize sources','Bayes 后验 SNR'],
 ['horizons',2,'workspace.html?view=merger&field=enn&frame=752#gw150914','双黑洞视界演化','Apparent horizons','在辐射峰附近查看三个共存视界','Inspect three coexisting horizons near peak radiation','SXS GW150914 共同视界'],
 ['rays',2,'workspace.html?view=merger&field=dynamic&frame=773#gw150914','广义相对论光线追迹','Relativistic ray tracing','在时变度规中改变观测方向','Change viewing direction in a time-dependent metric','NR GW150914 lens'],
 ['curve',2,'workspace.html?view=merger&field=curved&frame=754#gw150914','近区曲率体绘制','Curvature volume','切开强场区域，查看曲率随时间演化','Slice the near zone and follow its evolution','NR Z4c GW150914'],
 ['amr',2,'workspace.html?view=merger&field=mots&frame=769&study=amr#gw150914','移动网格与共同视界','Mesh refinement and MOTS','比较不同网格上的候选边缘外俘获面','Compare candidate surfaces at different resolutions','AMR 收敛'],
 ['nr',2,'nr/','数值相对论归档','Numerical relativity archive','复核多分辨率演化和 MPI 重分区','Review resolution and MPI restart tests','NR31 convergence 收敛 NR30 AthenaK Z4c HPC 网格'],
 ['voyage41',3,'network/voyage41.html','四类波源的联合观测','Four sources across the network','跟随频率演化，从双星飞向三座星座，查看全天区定位','Follow the evolving frequency from a binary to the space network and localize it across the sky','EMRI TDI Taiji LISA TianQin MBHB J0651 全天区 多频段'],
 ['mission40',3,'network/mission40.html','三座星座的四年观测','Four years with three constellations','追踪太极、LISA 和天琴轨道、累计信噪比与定位天区','Track orbits, accumulated SNR and sky localization for Taiji, LISA and TianQin','TDI space network Fisher 轨道 时间 观测 长时程 联测 天琴'],
 ['fit39',3,'network/challenge.html#fit39','连续变维联合拟合','Continuous Global Fit','追踪频带间的泄漏和双星混淆前景','Trace spectral leakage and infer the confusion foreground','TDI LDC Sangria TDCII trans-dimensional RJMCMC 变维 混淆'],
 ['joint39',3,'network/joint39.html','LISA 与太极长时程联测','LISA and Taiji over time','沿同一时间轴比较两星座的累积信息','Compare the two constellations on one time axis','TDCII LDC Sangria long baseline 轨道 长期 联合'],
 ['validation39',3,'network/validation39.html','我们能数清多少对双星','Counting overlapping binaries','检验源数后验与多峰采样','Test count posteriors and explore mixing between modes','coverage validation SBC calibration Rhat ESS 覆盖率 收敛'],
 ['fit38',3,'network/challenge.html#fit38','原始数据联合拟合','Fit raw observations','从 Sangria 或 TDCII 时序联合推断多个频带','Fit multiple bands of Sangria or TDCII data','TDI Raw Global Fit 轨道调制'],
 ['transband',3,'network/transband.html','跨频带变维拟合','Trans-dimensional global fit','分辨双星、银河系前景和仪器噪声','Separate binaries, Galactic foreground and instrument noise','DWD RJMCMC Global Fit 变维 噪声'],
 ['globalFit',3,'network/global.html','多频带全局拟合','Multi-band global fit','联合搜索四个频带，重建混淆前景谱','Search four bands and reconstruct the confusion foreground','DWD PSD 双白矮星 全局拟合'],
 ['mixture',3,'network/inference.html','混合观测联合推断','Bayesian mixture inference','直接从混合数据推断源数和全天区位置','Infer counts and sky positions from the original data','MCMC reversible jump 多峰 全天区 后验'],
 ['challenge',3,'network/challenge.html','空间数据挑战','Space data challenges','从本地 TDI 时序推断谱线参数','Infer spectral line parameters from local TDI data','MLDC LDC1 LDC2 TDCII Sangria Spritz HDF5'],
 ['blind',3,'network/blind.html','双白矮星多源盲搜','Blind binary search','从残差估计前景，联合重拟合多颗双星','Estimate the foreground from residuals and refit several binaries','DWD 双星 盲搜 迭代 分离 blind search subtraction'],
 ['frequencySky',3,'network/joint.html','频率与天区联合后验','Frequency and sky posterior','边缘化振幅，用重复注入检验可信区覆盖率','Marginalize amplitudes and test coverage with repeated injections','Bayesian 贝叶斯 未知频率 覆盖率 Fisher coverage injection joint frequency'],
 ['bayes',3,'network/bayes.html','贝叶斯天区定位','Bayesian sky localization','对比全天后验与局部 Fisher 预测','Compare a sky posterior with a local Fisher forecast','Bayesian 太极 天琴 LISA Fisher DWD'],
 ['subtract',3,'network/subtract.html','双白矮星逐源扣除','Subtract Galactic binaries','固定公共天区与取向，逐轮拟合邻近谱线','Refit nearby lines with a shared sky position and orientation','DWD 迭代搜索 subtraction frequency'],
 ['galaxy',3,'network/galaxy.html','银河系双星定位','Galactic binary localization','旋转天球，跟踪双白矮星的联合定位和前景调制','Follow sky ellipses and a time-dependent Galactic foreground','DWD galaxy covariance 数值 相干 双星 交叉谱 correlation'],
 ['skyatlas',3,'network/sky.html','全天区探测能力','All-sky observatory','联动天球、信噪比、天线方向图与定位面积','Map SNR, antenna response and localization on the celestial sphere','银河系 前景 双白矮星 太极 天琴 LISA confusion foreground sky map'],
 ['constellations',3,'network/','三座空间探测器联合观测','Space detector network','比较太极、LISA 和天琴的灵敏度、信噪比与定位','Compare Taiji, LISA and TianQin sensitivity, SNR and sky localization','TDI X2 XYZ AET constellation 轨道 响应 联测 空间联合观测 噪声 占空比 Fisher duty cycle noise orbit response'],
 ['inclined',3,'emri/inclined.html','倾斜 Kerr 轨道','Inclined Kerr orbits','追踪连续相位与太极长期响应','Follow the accumulated phase and long-term Taiji response','EMRI Teukolsky 三频'],
 ['kerr',3,'emri/?preset=kerr','赤道 EMRI 波形','Equatorial EMRIs','改变自旋与偏心率，计算太极响应','Vary spin and eccentricity and inspect the Taiji response','Kerr Teukolsky 旋近'],
 ['tdi',3,'tdi/','时延干涉','Time-delay interferometry','拼接虚拟光路，比较激光噪声抵消效果','Build delayed paths and compare laser noise cancellation','TDI X2'],
 ['instrument',3,'tdi/instrument.html','太极仪器与 A/E/T','Taiji instrument and A/E/T','追踪六台激光器和十八路干涉读数','Inspect six lasers and eighteen interferometric readouts','TDI 时钟 PLL 锁相 边带'],
 ['dwd',3,'workspace.html?view=dwd#inference','分离双白矮星','Resolve white dwarf binaries','联合拟合多个波源并检查残差谱','Fit several binaries and inspect the residual spectrum','DWD 太极 银河系'],
 ['teach',4,'workspace.html#teach','探索公开事件','Explore events','查看双星参数与网络定位天区','View binary parameters and sky localization','课堂实验 GWTC'],
 ['posterior',4,'workspace.html?view=single#teach','单事件后验','Single-event posteriors','查看参数联合分布与角图','Inspect joint distributions and corner plots','MCMC 样本'],
 ['compare',4,'workspace.html?view=multi#teach','多事件比较','Compare events','并排检查质量、自旋和天区','Compare masses, spins and sky maps','catalog GWTC'],
 ['import',4,'workspace.html?view=import#teach','导入与诊断','Import and diagnostics','读取本地后验、应变和天区概率图','Read local posteriors, strain and probability maps','CSV HDF5 HEALPix FITS'],
 ['report',4,'workspace.html?view=class#teach','实验记录与报告','Lab reports','记录分析结果并导出报告','Record results and export your report','课堂实验 评分'],
 ['sources',4,'sources/','数据与文献','Data and references','查看数据来源、引用与许可','Check sources, citations and licenses','DOI licenses']
 ]
 const lang=()=>window.GWEnglish.lang==='en'?1:0
 const say=(zh,en)=>lang()?en:zh
 const lookup=new Map(routes.map(r=>[r[0],r]))
 const storage=k=>'gwlab.v30.'+k
 const read=k=>{try{return [...new Set(JSON.parse(localStorage.getItem(storage(k))||'[]').filter(id=>lookup.has(id)))]}catch{return []}}
 const save=(k,v)=>{try{localStorage.setItem(storage(k),JSON.stringify(v))}catch{}}
 const node=(tag,cls='',label='')=>{
  const n=document.createElement(tag)
  if(cls)n.className=cls
  if(label)n.textContent=label
  return n
 }
 const matches=(item,words)=>words.trim().toLowerCase().split(/\s+/).every(w=>item.concat(groups[item[1]]).join(' ').toLowerCase().includes(w))
 function link(item,cls=''){
  const a=node('a',cls);a.href=new URL(item[2],base).href;a.dataset.experiment=item[0]
  return a
 }
 let base,bar,opened,filter='all',stars=read('stars'),last=read('last'),dialog,query,body,indexQuery
 function track(){
  if(!base)return
  const u=new URL(location.href)
  const found=routes.filter(item=>{
    const d=new URL(item[2],base)
    return d.pathname===u.pathname&&d.hash===u.hash&&[...d.searchParams].every(([k,v])=>u.searchParams.get(k)===v)
  }).sort((a,b)=>b[2].length-a[2].length)[0]
  if(!found)return
  last=[found[0],...last.filter(k=>k!==found[0])].slice(0,4)
  save('last',last)
 }
 function refresh(){
  if(!indexQuery)return
  const root=document.querySelector('#library')
  const preview=root.querySelector('#previews31')
  if(preview)preview.hidden=!!indexQuery.value.trim()||filter!=='all'||!preview.childElementCount
  root.classList.toggle('is-filtered',filter!=='all'||!!indexQuery.value.trim())
  const label=say('实验工作区','Workspace')
  root.querySelector('h1').textContent=label
  document.title=label+' · GWLab'
  indexQuery.placeholder=say('搜索实验、仪器或数据','Search experiments, instruments or data')
  indexQuery.setAttribute('aria-label',indexQuery.placeholder)
  const menu=root.querySelector('#lib-groups')
  menu.setAttribute('aria-label',say('实验分类','Categories'))
  menu.replaceChildren()
  for(const [id,zh,en] of [['all','全部实验','All experiments'],['stars','我的收藏','Favorites'],...([3,1,0,4,2].map(i=>groups[i]))]){
   const b=node('button','',say(zh,en))
   b.dataset.filter=id;b.setAttribute('aria-pressed',String(filter===id))
   b.append(node('span','',String(id==='stars'?stars.length:id==='all'?routes.length:routes.filter(r=>groups[r[1]][0]===id).length)))
   b.onclick=()=>{filter=id;indexQuery.value='';refresh();menu.querySelector('[data-filter="'+id+'"]').focus({preventScroll:true})}
   menu.append(b)
  }
  const recent=root.querySelector('.lib-recent')
  recent.hidden=!last.length
  recent.querySelector('h2').textContent=say('最近打开','Recently opened')
  const recentLinks=recent.querySelector('div')
  recentLinks.replaceChildren(...last.map(k=>{const a=link(lookup.get(k));a.textContent=lookup.get(k)[3+lang()];return a}))
  const host=root.querySelector('#lib-results')
  host.replaceChildren()
  for(const i of [3,1,0,4,2]){
   const g=groups[i]
   if(filter!=='all'&&filter!=='stars'&&filter!==g[0])continue
   const list=routes.filter(r=>r[1]===i&&matches(r,indexQuery.value)&&(filter!=='stars'||stars.includes(r[0])))
   if(!list.length)continue
   const section=node('section','lib-section')
   const header=node('div','lib-lead'),img=node('img')
   img.src='../gallery/'+(g[3]==='chirp31'?'chirp.svg':g[3]+'.webp');img.alt='';img.loading=i?'lazy':'eager'
   header.append(img,node('h2','',g[1+lang()]),node('p','',g[4+lang()]))
   section.append(header)
   for(const r of list){
    const a=link(r,'lib-link'),row=node('div','lib-row'),button=node('button','lib-star')
    a.append(node('strong','',r[3+lang()]),node('span','',r[5+lang()]))
    const on=stars.includes(r[0])
    button.setAttribute('aria-pressed',String(on))
    button.title=(on?say('取消收藏','Remove favorite'):say('收藏','Favorite'))+' · '+r[3+lang()]
    button.setAttribute('aria-label',button.title)
    button.innerHTML='<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="m10 2 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7L4.8 18l1-5.8-4.2-4.1 5.8-.8Z"/></svg>'
    button.onclick=()=>{
     stars=on?stars.filter(k=>k!==r[0]):[...stars,r[0]];save('stars',stars);refresh()
     const next=host.querySelector('[data-experiment="'+r[0]+'"]')?.nextElementSibling
     ;(next||indexQuery).focus({preventScroll:true})
    }
    row.append(a,button);section.append(row)
   }
   host.append(section)
  }
  if(!host.childElementCount){
   const empty=node('div','lib-empty')
   empty.append(node('h2','',filter==='stars'&&!stars.length?say('点击星标收藏实验','Use the star to save an experiment'):say('没有匹配的实验','No matching experiments')))
   const reset=node('button','',say('查看全部实验','Show all experiments'))
   reset.onclick=()=>menu.querySelector('button').click()
   empty.append(reset);host.append(empty)
  }
 }
 function paint(){
  if(!dialog)return
  const title=say('查找实验','Find an experiment')
  dialog.setAttribute('aria-label',title);query.setAttribute('aria-label',title)
  query.placeholder=say('输入实验名称或关键词','Search by name or keyword')
  dialog.querySelector('button').title=say('关闭','Close')
  body.replaceChildren()
  const list=routes.filter(r=>matches(r,query.value))
  const ordered=query.value.trim()?list:[...last.map(k=>lookup.get(k)),...list.filter(r=>!last.includes(r[0]))]
  for(const r of ordered){
   const a=link(r);a.append(node('b','',r[3+lang()]),node('span','',groups[r[1]][1+lang()]))
   a.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    dialog.close()
    const dest=new URL(a.href)
    if(dest.pathname===location.pathname&&bar.dataset.page==='workspace'&&!dest.search){
      const target=bar.querySelector('[data-route29="'+dest.hash.slice(1)+'"]')
      if(target){e.preventDefault();target.click()}
    }
   }
   body.append(a)
  }
  if(!ordered.length)body.append(node('p','',say('没有匹配的实验，请尝试其他关键词。','No results. Try another term.')))
  body.scrollTop=0
 }
 function open(){
  if(dialog.open)return
  opened();query.value='';paint();dialog.showModal();query.focus()
 }
 function shortcut(e){
  if(e.defaultPrevented||e.isComposing||e.altKey)return
  if(e.key.toLowerCase()==='k'&&(e.metaKey||e.ctrlKey)){e.preventDefault();open()}
 }
 function setup(el,close){
  bar=el;base=new URL(el.dataset.base,location.href);opened=close
  const trigger=bar.querySelector('#sb-search')
  dialog=node('dialog');dialog.id='gw-finder';dialog.setAttribute('translate','no')
  const head=node('div','finder-head');query=node('input');query.type='search'
  const x=node('button','','Esc');x.type='button';x.onclick=()=>dialog.close()
  head.append(query,x);body=node('div','finder-items')
  dialog.append(head,body);document.body.append(dialog)
  trigger.addEventListener('click',open)
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
  query.oninput=paint
  dialog.addEventListener('keydown',e=>{
   const items=[...body.querySelectorAll('a')]
   if(e.key==='Enter'&&e.target===query){e.preventDefault();items[0]?.click();return}
   if(!['ArrowDown','ArrowUp'].includes(e.key)||!items.length)return
   e.preventDefault()
   const i=items.indexOf(document.activeElement),next=i+(e.key==='ArrowDown'?1:-1)
   ;(next<0?query:items[next]||items[0]).focus()
  })
  document.addEventListener('keydown',shortcut,true)
  const frame=document.querySelector('#gw20-legacy')
  function attach(){try{frame?.contentDocument?.addEventListener('keydown',shortcut,true)}catch{}}
  frame?.addEventListener('load',attach);attach()
  indexQuery=document.getElementById('lab-query')
  if(indexQuery){
   indexQuery.oninput=()=>{filter='all';refresh()}
   window.addEventListener('pageshow',()=>{last=read('last');stars=read('stars');refresh()})
  }
  window.addEventListener('gw-language',()=>{refresh();if(dialog.open)paint()})
  track();refresh()
 }
 window.GWCatalog30={setup,track}
})()
