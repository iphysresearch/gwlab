// The same controls serve the 3D scene and the analysis panels. Route changes
// invoke their existing handlers, including the experiment/session handoff.
function setupWorkspaceNav(){
 const header=$('header'),menus=all('#gw-header details,#gw-u-tools17'),buttons=all('#gw-header [data-route]')
 const home=header.querySelector('.gw-brand')
 if(location.protocol==='file:'){
   home.href='#teach';home.target='_self'
   home.title='返回实验工作区';home.setAttribute('aria-label','GWLab 实验工作区')
 }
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
   if(button.dataset.scene22){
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
   const alias=selected?.dataset.tour&&['#classic','#roam'].includes(location.hash)&&roam5.state().route===name
   const hash=alias?location.hash:'#'+name
   if(location.hash===hash||(!location.hash&&name==='teach'))return
   try{
     history.replaceState(history.state,'',hash)
     if(window!==parent&&window.frameElement?.id==='gw20-legacy'&&parent.location.hash!==hash){
       const next=new URL(parent.location.href)
       for(const key of ['view','field','frame','study','run','nr'])next.searchParams.delete(key)
       next.hash=hash
       parent.history.replaceState(parent.history.state,'',next)
       parent.dispatchEvent(new parent.Event('gw-route'))
     }
   }catch(_){/* Opaque local file and sandboxed iframe origins may forbid this. */}
 }
 const observer=new MutationObserver(reflect)
 for(const button of buttons)observer.observe(button,{attributes:true,attributeFilter:['class']})
 observer.observe($('nav').querySelector('[data-go="solar"]'),{attributes:true,attributeFilter:['class']})
 observer.observe($('r'),{attributes:true,attributeFilter:['hidden']})
 observer.observe($('event'),{attributes:true,attributeFilter:['open']})

 function navigate(){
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
