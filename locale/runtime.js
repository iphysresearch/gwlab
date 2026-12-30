// Offline, same-origin localization. Neither the URL nor a source sample is sent to a translator.
(()=>{
 'use strict'
 const root=document.documentElement,key='gwlab.lang.v28',dict=new Map(),memo=new Map(),original=new WeakMap()
 let parentUI=null,preferred,button,caption
 try{if(parent!==window) parentUI=parent.GWEnglish}catch{}
 try{preferred=localStorage.getItem(key)}catch{}
 const valid=v=>['zh','en'].includes(v)
 const lang=parentUI?.lang || (valid(preferred)?preferred:/^zh\b/i.test(navigator.languages?.[0]||navigator.language||'en')?'zh':'en')
 root.lang=lang==='zh'?'zh-CN':'en'
 const han=/[\u3400-\u9fff]/, attrs=['title','placeholder','alt','aria-label','aria-description','aria-valuetext','data-label']
 const normalize=x=>x.trim().replace(/\s+/g,' ')
 const blocked='script,style,noscript,textarea,template,.katex,math,[translate=no],#gw-language,[contenteditable=true]'
 const read=(el,k='')=>k?el.getAttribute(k):el.data
 const rules=[]
 let max=0
 function add(words){
   for(const [k,v] of Object.entries(words)){
     const id=normalize(k)
     if(id&&typeof v==='string'){dict.set(id,v);max=Math.max(max,id.length)}
   }
   memo.clear()
 }
 function convert(s){
   const id=normalize(s)
   for(const [pattern,format] of rules){
     const hit=pattern.exec(id)
     if(hit)return s.replace(s.trim(),()=>format(...hit))
   }
   if(dict.has(id))return s.replace(s.trim(),()=>dict.get(id))
   if(memo.has(s))return memo.get(s)
   // Scientific values, units and user-provided non-Chinese text remain literal.
   let result='',i=0
   while(i<s.length){
     if(!han.test(s[i])){result+=s[i++];continue}
     let j=Math.min(i+max,s.length),part
     while(j>i){
       if(dict.has(s.slice(i,j))){part=dict.get(s.slice(i,j));break}
       j--
     }
     if(j===i){result+=s[i++];continue}
     if(part&&/[\w)%°⁰-⁹]$/.test(result))result+=' '
     result+=part
     if(part&&/[\w(]/.test(s[j]||''))result+=' '
     i=j
   }
   result=result.replace(/，/g,', ').replace(/。/g,'. ').replace(/：/g,': ').replace(/；/g,' · ').replace(/、/g,', ').replace(/（/g,' (').replace(/）/g,')').replace(/([.,:])  +/g,'$1 ')
   if(memo.size>2500)memo.clear()
   memo.set(s,result)
   return result
 }
 function t(s){return ui.lang==='en'&&typeof s==='string'&&han.test(s)?convert(s):s}
 function localize(el,k=''){
   const cur=read(el,k)
   if(!cur)return
   let state=original.get(el)
   const prev=state?.[k], raw=prev?.display===cur?prev.raw:cur
   if(!han.test(raw)){if(state)delete state[k];return}
   if(!state){state=Object.create(null);original.set(el,state)}
   const display=t(raw)
   state[k]={raw,display}
   if(display===cur)return
   if(k)el.setAttribute(k,display)
   else{
     const option=el.parentElement
     if(option?.tagName==='OPTION'&&!option.hasAttribute('value'))option.value=option.text
     el.data=display
   }
 }
 function visit(el){
   if(el.nodeType===3){localize(el);return}
   if(el.nodeType!==1||el.matches(blocked))return
   for(const k of attrs)if(el.hasAttribute(k))localize(el,k)
   for(let child=el.firstChild;child;child=child.nextSibling)visit(child)
 }
 function label(){
   if(!button)return
   const zh=ui.lang==='zh'
   caption.textContent=zh?'English':'中文'
   button.lang=zh?'en':'zh-CN'
   button.title=zh?'Switch to English':'切换至中文'
   button.setAttribute('aria-label',button.title)
 }
 function set(code,save=false){
   if(!valid(code))return
   if(save){try{localStorage.setItem(key,code)}catch{}}
   ui.lang=code
   root.lang=code==='zh'?'zh-CN':'en'
   visit(root);label()
   for(const f of document.querySelectorAll('iframe')){
     try{f.contentWindow.GWEnglish?.set(code)}catch{}
   }
   window.dispatchEvent(new CustomEvent('gw-language',{detail:code}))
   window.dispatchEvent(new Event('resize'))
 }
 const ui=window.GWEnglish={lang,add,t,set,patterns(entries){rules.push(...entries);memo.clear()}}
 const ctx=window.CanvasRenderingContext2D?.prototype
 if(ctx)for(const name of ['fillText','measureText','strokeText']){
   const draw=ctx[name]
   ctx[name]=function(s,...args){return draw.call(this,t(s),...args)}
 }
 document.addEventListener('DOMContentLoaded',()=>{
   if(parentUI){root.dataset.embedded='true'}else{
     button=document.createElement('button')
     button.id='gw-language'
     button.setAttribute('translate','no')
     button.innerHTML='<svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.4"/><ellipse cx="10" cy="10" rx="3.8" ry="8.4"/><path d="M2 10h16"/></svg>'
     caption=document.createTextNode('')
     button.append(caption)
     button.type='button'
     button.addEventListener('click',()=>set(ui.lang==='zh'?'en':'zh',true))
     const slot=document.querySelector('#sitebar .sb-slot')||document.body
     slot.append(button);label()
   }
   if(ui.lang==='en')visit(root)
   new MutationObserver(records=>{
     if(ui.lang!=='en')return
     for(const r of records){
       const target=r.target
       if(!target.isConnected||(target.nodeType===1?target:target.parentElement)?.closest(blocked))continue
       if(r.type==='attributes')localize(target,r.attributeName)
       else if(r.type==='characterData')localize(target)
       else for(const n of r.addedNodes)if(n.isConnected)visit(n)
     }
   }).observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs})
 })
})()
