// Shared public navigation. The outer workspace owns the bar, including when
// an experiment opens a modal dialog inside the scene iframe.
(()=>{
 const start=()=>{
  const bar=document.getElementById('sitebar')
  if(!bar)return
  const page=bar.dataset.page
  const menu=bar.querySelector('.sb-mobile'),nav=bar.querySelector('#sb-links')
  const names=[...bar.querySelectorAll('[data-en]')].map(node=>[node,node.textContent])
  const links=[...nav.querySelectorAll('a')]
  const wide=matchMedia('(min-width: 1031px)')
  const active=()=>{
    const current=page==='workspace'?(location.hash.slice(1)||'teach'):page
    const route=page!=='workspace'?page:['lab','roam','classic','ground','space','solar'].includes(current)?'solar':
      ['chain','joint','teach','discovery'].includes(current)?'inference':current
    const named=links.find(a=>a.dataset.route29===current)
    const chosen=!wide.matches&&named?named:links.find(a=>a.dataset.route29===route)
    for(const a of links){
     if(a===chosen)a.setAttribute('aria-current','page')
     else a.removeAttribute('aria-current')
    }
    const home=bar.querySelector('.sb-brand')
    if(page==='home')home.setAttribute('aria-current','page')
  }
  function labels(){
    const en=window.GWEnglish.lang==='en'
    for(const [el,zh] of names)el.textContent=en?el.dataset.en:zh
    nav.setAttribute('aria-label',en?'Main navigation':'全站导航')
    menu.title=en?'Browse experiments':'选择实验'
  }
  const toggle=open=>{
    menu.setAttribute('aria-expanded',String(open))
    bar.classList.toggle('sb-open',open)
  }
  menu.addEventListener('click',()=>toggle(!bar.classList.contains('sb-open')))
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&bar.classList.contains('sb-open')){toggle(false);menu.focus()}
  })
  for(const name of ['focusin','pointerdown'])document.addEventListener(name,e=>{
   if(!bar.contains(e.target))toggle(false)
  })
  window.addEventListener('blur',()=>toggle(false))
  wide.addEventListener('change',()=>{toggle(false);active()})
  window.addEventListener('hashchange',active)
  window.addEventListener('pageshow',active)
  window.addEventListener('gw-route',active)
  window.addEventListener('gw-language',labels)
  if(page==='workspace'){
   for(const link of links){
    if(new URL(link.href).pathname!==location.pathname)continue
    // Same-document route changes preserve the instrument, cursor and uploads.
    // Leave real URLs intact for keyboard access and opening in another tab.
    link.addEventListener('click',e=>{
     if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
     const frame=document.getElementById('gw20-legacy')
     if(frame?.dataset.ready!=='true')return
     e.preventDefault()
     if(location.hash===link.hash){
       frame.contentWindow.dispatchEvent(new Event('hashchange'))
     }else location.hash=link.hash
     active()
    })
   }
  }
  nav.addEventListener('click',()=>toggle(false))
  labels();active()
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start)
 else start()
})()
