(function (root) {
  'use strict';
  const template = document.getElementById('gw20-frame');
  const frame = template.content.firstElementChild;
  const loader = document.getElementById('loading');
  const cfg = root.GWLabV20Config;
  root.GWLabInference20.setConfig({mode:'static',endpoint:''});
  const route = () => root.location.hash || '#teach';
  const target = cfg.legacyPath;
  const status = loader.querySelector('span');
  const retry=document.getElementById('retry');
  retry.addEventListener('click',()=>location.reload());
  function delayed(){
    retry.hidden=false;
    status.textContent='场景仍在载入。请检查网络和浏览器的 WebGL 支持。';
  }
  const timer=setTimeout(delayed,30000);
  frame.addEventListener('load', async () => {
    clearTimeout(timer);
    try {
      if (frame.contentWindow.location.href === 'about:blank') return;
      await frame.contentWindow.GW29?.ready;
      if (!frame.contentWindow.gwLab) { delayed(); return; }
      function applyView(){
        // Apply a shared URL only after the matching scene is active.
        const query=new URL(root.location.href).searchParams,view=query.get('view');
        const doc=frame.contentDocument, el=k=>doc.getElementById('gw-'+k);
        const input=(elm,v,type)=>{
          if(!elm || elm.value===v)return;
          elm.value=v;
          elm.dispatchEvent(new frame.contentWindow.Event(type,{bubbles:true}));
        };
        if(route()==='#lab'&&view==='field')doc.querySelector('#gw-nav [data-go=field]')?.click();
        if(route()==='#teach'&&['single','multi','import','class'].includes(view)){
          el(view==='import'?'u-tool-import17':'u-nav-'+view+'17')?.click();
        }
        if(route()==='#inference'&&view==='dwd')doc.querySelector('[data-mode9=space]')?.click();
        if(route()==='#space'&&view==='mosa')input(el('r-path'),'30000','input');
        if(route()==='#gw150914'&&!view&&query.has('sample')){
          const index=query.get('sample'),slider=el('sindex');
          if(/^[0-9]{1,4}$/.test(index)&&slider&&Number(index)>=Number(slider.min)&&Number(index)<=Number(slider.max))
            input(slider,index,'input');
        }
        if(route()==='#gw150914'&&view==='merger'){
          const pos=query.get('frame'),field=query.get('field'),nr=query.get('nr');
          if(/^[0-9]{1,3}$/.test(pos)&&Number(pos)<=916)input(el('mindex'),pos,'input');
          const run=query.get('run');
          if(['coarse','fine','base','target'].includes(run))input(el('zrun'),run,'change');
          if(['ricci','enn','wave','rays','volume','radiation','curved','dynamic','mots'].includes(field))input(el('nrfield'),field,'change');
          if(['0180','0305','0306'].includes(nr))input(el('nrcase'),nr,'change');
          const panel=query.get('study');
          if(['amr','long','restart'].includes(panel)&&!el('study').hidden){
            requestAnimationFrame(()=>el(panel).scrollIntoView({block:'start'}));
          }
        }
      }
      const sync=()=>{
        // The embedded app reads the outer URL. Notify it without writing
        // a second history entry or reloading the live science workspace.
        const child=frame.contentWindow;
        if(frame.dataset.activeRoute!==route())child.dispatchEvent(new child.Event('hashchange'));
        applyView();
      };
      // A back/forward traversal that changes both search and hash can
      // emit only popstate. The outer URL owns history, even in Firefox.
      let current='';
      const restore=()=>{
        if(current===location.href)return;
        current=location.href;
        sync();
      };
      root.addEventListener('gw-route',()=>{current=location.href});
      root.addEventListener('popstate',restore);
      root.addEventListener('hashchange',restore);
      restore();
      frame.contentDocument.addEventListener('click',e=>{
        const tab=e.target.closest?.('[data-tab17]');
        if(!tab||route()!=='#teach')return;
        const next=new URL(root.location.href),value=tab.dataset.tab17;
        if(value==='explore')next.searchParams.delete('view');
        else next.searchParams.set('view',value);
        if(next.href!==root.location.href){
          history.replaceState(history.state,'',next);
          root.dispatchEvent(new Event('gw-route'));
        }
      });
    } catch (err) {
      // file:// frames have opaque origins. Initial route is in src.
      if (location.protocol!=='file:') { delayed(); return; }
    }
    frame.dataset.ready='true';
    loader.hidden=true;
  });
  // Set the initial scene before attaching the frame. During history traversal
  // an empty live iframe can start restoring its own URL and fetch twice.
  frame.src=target+route();
  template.replaceWith(frame);
  if(location.protocol!=='file:')fetch('./RELEASE.json',{cache:'no-store'})
    .then(r=>r.ok?r.json():null).then(value=>{root.GWLabV20Release=value}).catch(()=>{});
})(globalThis);
