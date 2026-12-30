// Shared public navigation. The outer workspace owns the bar, including when
// an experiment opens a modal dialog inside the scene iframe.
(()=>{
 const start=()=>{
  const bar=document.getElementById('sitebar')
  if(!bar)return
  const page=bar.dataset.page
  const menu=bar.querySelector('.sb-mobile'),nav=bar.querySelector('#sb-links')
  const names=[...bar.querySelectorAll('[data-en]'),...document.querySelectorAll('.path31 [data-en]')].map(node=>[node,node.textContent])
  const links=[...nav.querySelectorAll('a')]
  const wide=matchMedia('(min-width: 1031px)')
  const active=()=>{
    const current=page==='workspace'?(location.hash.slice(1)||'teach'):page
    const route=page==='lab'?'labdir':page!=='workspace'?page:['lab','roam','classic','ground','space','solar'].includes(current)?'solar':
      ['chain','joint','teach','discovery'].includes(current)?'labdir':current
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
    const search=bar.querySelector('#sb-search')
    const tip=en?'Find an experiment':'查找实验'
    search.title=tip+'  ·  '+(/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K')
    search.setAttribute('aria-label',tip)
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
  window.addEventListener('popstate',active)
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
     if(location.hash!==link.hash && location.search){
       const dest=new URL(location.href)
       for(const k of ['view','field','frame','study','run','nr','sample'])dest.searchParams.delete(k)
       const oldURL=location.href
       dest.hash=link.hash
       history.pushState(history.state,'',dest)
       window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL,newURL:dest.href}))
       return
     }
     if(location.hash===link.hash){
       frame.contentWindow.dispatchEvent(new Event('hashchange'))
     }else location.hash=link.hash
     active()
    })
   }
  }
  nav.addEventListener('click',()=>toggle(false))
  const catalog=window.GWCatalog30
  if(catalog){
   catalog.setup(bar,()=>toggle(false))
   window.addEventListener('gw-route',catalog.track)
   window.addEventListener('hashchange',catalog.track)
   window.addEventListener('popstate',catalog.track)
   window.addEventListener('pageshow',catalog.track)
  }
  if(page==='home'){
   const buttons=bar.ownerDocument.querySelectorAll('.topics30 button')
   for(const button of buttons)button.addEventListener('click',()=>{
    const k=button.dataset.filter
    for(const b of buttons)b.setAttribute('aria-pressed',String(b===button))
    for(const item of document.querySelectorAll('#gallery [data-topic]'))item.hidden=k!=='all'&&k!==item.dataset.topic
   })
  }
  if(page==='sources'){
   const input=document.getElementById('ref-query'),counts=document.getElementById('ref-count')
   const records=[...document.querySelectorAll('main section[id]')].map(section=>{
    const link=document.querySelector('main nav a[href="#'+section.id+'"]')
    return {section,link,raw:section.textContent,urls:[...section.querySelectorAll('a')].map(a=>a.href)}
   })
   function find(){
    const words=input.value.toLowerCase().trim().split(/\s+/)
    let n=0
    for(const {section,link,raw,urls} of records){
     const corpus=[raw,section.id,section.textContent,...urls].join(' ').toLowerCase()
     const visible=words.every(w=>corpus.includes(w))
     if(link)link.hidden=!visible
     section.hidden=!visible
     if(visible)n++
    }
    counts.textContent=n? n+' / '+records.length : (window.GWEnglish.lang==='en'?'No results':'未找到匹配项')
   }
   input.oninput=find
   window.addEventListener('gw-language',find)
   window.addEventListener('hashchange',()=>{if(location.hash){input.value='';find()}})
   find()
  }
  labels();active()
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start)
 else start()
})()
