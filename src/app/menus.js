// The same controls serve the 3D scene and the analysis panels. Route changes
// invoke their existing handlers, including the experiment/session handoff.
function setupWorkspaceNav(){
 const header=$('header'),menus=all('#gw-header details,#gw-u-tools17'),buttons=all('#gw-header [data-route]')
 const home=header.querySelector('.gw-brand')
 if(location.protocol==='file:'){
   home.href='#teach';home.target='_self'
   home.title='返回实验工作区';home.setAttribute('aria-label','GWLab 实验工作区')
 }
 // The shortcuts delegate to the live experiment. No scene, detector state
 // or lazy-loaded worker is recreated just to change the active tool.
 const quick=$('quick31')
 let previousView=null
 function syncAddress(hash,view){
   try{
     if(window===parent||window.frameElement?.id!=='gw20-legacy')return
     const next=new URL(parent.location.href)
     if(next.hash===hash&&view===undefined)return
     for(const key of ['view','field','frame','study','run','nr','sample'])next.searchParams.delete(key)
     if(view)next.searchParams.set('view',view)
     next.hash=hash
     if(next.href===parent.location.href)return
     parent.history.replaceState(parent.history.state,'',next)
     parent.dispatchEvent(new parent.Event('gw-route'))
   }catch(_){/* A sandboxed or file:// frame can have an opaque origin. */}
 }
 function switchTool(name){
   closeMenus()
   if(name==='solar'){
     roam5.exit()
     root.classList.remove('clean')
     go('solar')
     reflect()
   }else if(['space','ground','mosa'].includes(name)){
     const where=name==='mosa'?3:name==='ground'?2:1
     const path=name==='mosa'?'space':name
     buttons.find(b=>b.dataset.tour===path).click()
     roam5.select(path,where)
     // The formation and MOSA share #space but have different deep links.
     if(path==='space')syncAddress('#space',name==='mosa'?'mosa':'formation')
   }else{
     const link=buttons.find(b=>b.dataset.route===name)
     // Open the same GWOSC dialog from the workbench. Its Close action
     // returns to the live panel, including file selections and fitted data.
     if(name==='gw150914'){
       try{
         const {hash,searchParams}=new URL(parent.location.href)
         previousView={hash,view:searchParams.get('view')}
       }catch(_){previousView=null}
       $('real').click()
     }else link?.click()
   }
 }
 function indicate(name){
   const tour=name==='ground'||name==='space'
   const group=tour?'tour':['lab','solar'].includes(name)?'scene':'analysis'
   const active=tour&&name==='space'&&Math.round(roam5.state().p)===3?'mosa':name
   if(header.dataset.group31!==group)header.dataset.group31=group
   for(const b of quick.querySelectorAll('button')){
     const on=group===b.parentNode.dataset.group31&&active===b.dataset.jump31
     if(on&&b.getAttribute('aria-current')!=='page')b.setAttribute('aria-current','page')
     if(!on)b.removeAttribute('aria-current')
   }
 }
 // Keep the alternate view of the data and the explanatory text in sync
 // with the existing controls. Labels change only on input, never per frame.
 function configureEvent31(){
   const dialog=$('event'),top=dialog.querySelector('.gw-evtop'),head=dialog.querySelector('.sc-head')
   const stamp=head.querySelector('.gw-evstamp')
   top.insertBefore(stamp,top.lastElementChild)
   const hint=document.createElement('p')
   hint.id='gw-eventHint31'
   hint.setAttribute('translate','no')
   hint.setAttribute('role','status')
   head.append(hint)
   const tabs=head.querySelector('.ev-actions')
   tabs.setAttribute('role','group')
   tabs.setAttribute('aria-label','双站分析视图')
   const modes=[...tabs.querySelectorAll('button')]
   tabs.addEventListener('keydown',e=>{
     if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
     const i=modes.indexOf(e.target)
     if(i<0)return
     const next={Home:0,End:modes.length-1,ArrowLeft:(i+modes.length-1)%modes.length,ArrowRight:(i+1)%modes.length}[e.key]
     if(next===undefined)return
     e.preventDefault();e.stopPropagation()
     modes[next].focus({preventScroll:true})
     modes[next].click()
   })
   function update(){
     if(!dialog.open)return
     const t=(zh,en)=>window.GWEnglish?.lang==='en'?en:zh
     const det=dialog.querySelector('[data-det][aria-pressed=true]')?.dataset.det||'H1'
     const site=det==='H1'?'Hanford':'Livingston'
     const station=det+' · '+site
     const level=$('sci').value
     const selected=$('nrfield').value
     const guidance={
       compare:station+'　'+(level==='0'?t('已隐藏后验带','Posterior band hidden'):level+'% '+t('逐时后验可信带','pointwise credible band')),
       network:station+'　Q = '+$('qvalue').value+' · '+t('比较相干扣除前后的能量','Compare energy before and after subtraction'),
       merger:['mots','curved','dynamic'].includes(selected)?
        t('Z4c 近场模拟 · 按峰值对时','Z4c near zone · aligned at peak'):
        ['volume','rays'].includes(selected)?t('近场解析近似 · 按峰值对时','Analytic near zone · aligned at peak'):
        'SXS:BBH:'+ $('nrcase').value+' · '+t('按辐射峰对时','aligned at the radiation peak'),
       manual:t('时差定义为 L1 到时减去 H1 到时','Delay is the L1 arrival time minus the H1 arrival time')
     }
     const value=guidance[dialog.dataset.view]||''
     if(hint.textContent!==value)hint.textContent=value
     hint.dataset.station=['compare','network'].includes(dialog.dataset.view)?det:''
   }
   const state=new MutationObserver(update)
   state.observe(dialog,{attributes:true,attributeFilter:['data-view','open']})
   for(const b of dialog.querySelectorAll('[data-det]'))state.observe(b,{attributes:true,attributeFilter:['aria-pressed']})
   dialog.addEventListener('change',update)
   window.addEventListener('gw-language',update)
 }
 configureEvent31()
 $('evSource').addEventListener('click',()=>{if(roam5.active)roam5.exit()},true)
 // A language change need not resize the plotted area. Ask the existing
 // corner renderer to redraw with the same samples, axes and selection.
 window.addEventListener('gw-language',()=>{
   const axes=$('u-axes')
   if(axes?.offsetWidth)axes.dispatchEvent(new Event('change'))
   reflect()
 })
 function closeMenus(except){
   for(const menu of menus)if(menu!==except&&menu.open)menu.open=false
 }
 function dismissOutside(e){closeMenus(e.target.closest('#gw-header details,#gw-u-tools17'))}
 $('u-tools17').addEventListener('click',e=>{
   if(e.target.closest('button')){
     closeMenus()
     $('u-tools17').querySelector('summary').focus({preventScroll:true})
   }
 })
 document.addEventListener('pointerdown',dismissOutside,true)
 document.addEventListener('focusin',dismissOutside,true)
 document.addEventListener('keydown',e=>{
   const menu=menus.find(el=>el.open)
   if(menu&&e.key==='Escape'){
     e.preventDefault();e.stopPropagation();closeMenus();menu.querySelector('summary').focus()
   }
 },true)
 header.addEventListener('click',e=>{
   const menu=e.target.closest('details'),button=e.target.closest('button')
   if(!button){closeMenus(menu);return}
   if(menu?.open){
     menu.open=false
     menu.querySelector('summary').focus({preventScroll:true})
   }
   closeSceneControls()
   $('r').classList.remove('scopeOpen')
   if(button.dataset.jump31){
     switchTool(button.dataset.jump31)
   }else if(button.dataset.scene22){
     roam5.exit();root.classList.remove('clean');go(button.dataset.scene22);reflect()
   }else if(button===$('observe'))roam5.exit()
   else if(button.dataset.route)roam5.open(true)
 },true)

 // Keep a copied workspace URL meaningful, including toolbar exits, restored
 // scenes and dialog closes. Only touch the embedding page when it is our shell.
 function reflect(){
   const active=roam5.active
   const selected=$('event').open?$('observe'):active?buttons.find(b=>b.classList.contains('on')):null
   if(active&&!selected)return // wait for the next frame's tour HUD
   write('current',selected===$('observe')?'GW150914':selected?.textContent||'三维场景')
   for(const b of buttons){
     if(b===selected)b.setAttribute('aria-current','page')
     else b.removeAttribute('aria-current')
   }
   const name=selected?.dataset.route||(s.mode==='solar'?'solar':'lab')
   indicate(name)
   const alias=selected?.dataset.tour&&['#classic','#roam'].includes(location.hash)&&roam5.state().route===name
   const hash=alias?location.hash:'#'+name
   if(location.hash===hash||(!location.hash&&name==='teach'))return
   try{
     history.replaceState(history.state,'',hash)
     syncAddress(hash,previousView?.hash===hash?previousView.view:undefined)
     if(hash!=='#gw150914')previousView=null
   }catch(_){/* Opaque local file and sandboxed iframe origins may forbid this. */}
 }
 const observer=new MutationObserver(reflect)
 for(const button of buttons)observer.observe(button,{attributes:true,attributeFilter:['class']})
 observer.observe($('nav').querySelector('[data-go="solar"]'),{attributes:true,attributeFilter:['class']})
 observer.observe($('r'),{attributes:true,attributeFilter:['hidden']})
 const mosaMark=$('r-marks').querySelector('[data-land="3"]')
 if(mosaMark)observer.observe(mosaMark,{attributes:true,attributeFilter:['class']})
 observer.observe($('event'),{attributes:true,attributeFilter:['open']})

 function navigate(){
   previousView=null
   closeSceneControls();closeMenus()
   const name=location.hash.slice(1)
   for(const modal of all('dialog[open]'))modal.close()
   if(name==='solar'||name==='lab'){
     roam5.exit()
     if(name==='solar'){root.classList.remove('clean');go('solar')}
     else if(s.mode==='solar')go('source')
     reflect();return
   }
   if(name==='classic'||name==='roam'){
     roam5.exit();sync6.advanced=name!=='classic';roam5.open(true)
   }else{
     if(!sync6.advanced){roam5.exit();sync6.advanced=true}
     const button=buttons.find(b=>b.dataset.route===name)||$('r-teach')
     button.click()
     if(button.dataset.tour){
       roam5.select(button.dataset.tour,button.dataset.tour==='ground'?2:1)
       for(const b of buttons)if(b.dataset.tour)b.classList.toggle('on',b===button)
     }
   }
   reflect()
 }
 window.addEventListener('hashchange',navigate)
 navigate()
}
setupWorkspaceNav()

;
