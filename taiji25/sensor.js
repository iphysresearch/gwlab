// Ideal point-sampled DWS. Never write phase or tilt into the event/TDI state.
const dws25=(()=>{
  const get=k=>ui('dws'+k),card=get(''),toggle=get('Toggle'),x=get('X'),y=get('Y')
  const scale=2*Math.PI/1064e-9*.5e-3*1e-6*1e3 // mrad per microradian
  const tint=v=>{
    const a=[24,51,70],b=v<0?[21,117,146]:[164,93,32]
    const w=Math.min(1,Math.abs(v)/(200*scale))
    return '#'+a.map((c,i)=>Math.round(c+w*(b[i]-c)).toString(16).padStart(2,'0')).join('')
  }
  function draw(){
    const dx=Number(x.value),dy=Number(y.value)
    const fmt=(n,d=1)=>(n>0?'+':'')+n.toFixed(d).replace('-','−')
    const q={A:scale*(dx+dy),B:scale*(dx-dy),C:scale*(-dx-dy),D:scale*(-dx+dy)}
    for(const k of 'ABCD'){
      const color=iscDws25.tints[k]=tint(q[k])
      get(k).value=fmt(q[k])
      get(k).parentNode.style.backgroundColor=color
    }
    get('H').value=fmt((q.A+q.B-q.C-q.D)/2)
    get('V').value=fmt((q.A+q.D-q.B-q.C)/2)
    for(const [k,v] of [['X',dx],['Y',dy]]){
      const angle=fmt(v,0)+' µrad'
      get(k+'val').value=angle
      get(k).setAttribute('aria-valuetext',angle)
    }
    needs=true
  }
  function close(restoreFocus=false){
    if(card.hidden)return
    card.hidden=true;iscDws25.active=false;needs=true
    toggle.setAttribute('aria-expanded','false')
    if(restoreFocus)toggle.focus({preventScroll:true})
  }
  toggle.onclick=()=>{
    if(!card.hidden)return close(true)
    halt()
    panel.classList.remove('scopeOpen')
    toggle.setAttribute('aria-expanded','true')
    card.hidden=false;iscDws25.active=true
    card.scrollTop=0;draw()
    get('Close').focus({preventScroll:true})
  }
  get('Close').onclick=()=>close(true)
  get('Zero').onclick=()=>{x.value=y.value='0';draw()}
  x.oninput=y.oninput=draw
  ui('open').addEventListener('click',()=>close())
  window.addEventListener('keydown',e=>{
    if(card.hidden||e.key!=='Escape'||root.querySelector('dialog[open],#gw-header details[open]'))return
    close(true);e.preventDefault();e.stopImmediatePropagation()
  },true)
  return {show(on){
    if(toggle.hidden===on)toggle.hidden=!on
    if(!on)close()
  }}
})()
