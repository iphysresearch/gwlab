// One registry per workspace. Preserve data precision, never cache a failed
// download, and only commit a pending view while it is still the latest request.
(() => {
  'use strict'
  const manifest = /* ASSETS29 */{}
  // Keep the legacy solar loop dormant until the first visible solar frame.
  window.__gwLocal = true
  const data = Object.create(null), pending = new Map(), failures = new Set()
  const groups = {
    raw: ['gw150914-raw'],
    observe: ['gw150914-raw','gw150914'],
    compare: ['gw150914'],
    network: ['gw150914','network','q'],
    merger: ['gw150914','orbit','projection','horizons','propagation','volume','study',
      'evidence-amr','evidence-long','evidence-run28'],
    discovery: ['gw150914-records'],
    inference: ['gw150914-records','engine'],
    teach: ['gw150914-records','engine','gwtc1','posterior-catalog']
  }
  let outer = window
  try { if (window.frameElement?.id === 'gw20-legacy') outer = parent } catch {}
  const view = new URL(outer.location.href).searchParams.get('view')
  const route = location.hash.slice(1) || 'teach'
  const dwd = route === 'inference' && view === 'dwd'
  const initial = route === 'gw150914' ?
    (['network','merger','manual'].includes(view) ? view : 'compare') : (dwd ? '' : route)
  let done, started = false, seq = 0, progress
  const ready = new Promise(resolve => { done = () => { started = true; resolve() } })
  const zh = () => window.GWEnglish?.lang === 'zh'
  function notice(message, retry) {
    const doc = started ? document : outer.document
    const box = doc.createElement('div')
    box.setAttribute('role',retry ? 'alert' : 'status')
    box.dataset.gw29 = retry ? 'error' : 'loading'
    box.style.cssText = 'position:fixed;left:50%;bottom:2rem;transform:translateX(-50%);z-index:2147483647;max-width:90vw;padding:12px 16px;background:#0d2132;color:#cef2ff;border:1px solid #498ca7;border-radius:8px;font:14px system-ui'
    box.textContent = message
    if (retry) {
      const b = doc.createElement('button')
      b.textContent = zh() ? '重试' : 'Retry'
      b.style.cssText = 'margin-inline-start:1em;cursor:pointer;color:#092233;background:#81e2fa;padding:.4em .8em;border:0;border-radius:5px'
      b.onclick = () => { box.remove(); retry() }
      box.appendChild(b)
    }
    ;(doc.querySelector('dialog[open]') || doc.body || doc.documentElement).appendChild(box)
    return box
  }
  async function read(key,control) {
    const {url,bytes,sha256} = manifest[key]
    const timeout = setTimeout(() => control.abort(), 45000)
    try {
      const response = await fetch(url, {signal:control.signal,cache:failures.has(key) ? 'reload' : 'default'})
      if (!response.ok) throw Error('HTTP ' + response.status)
      const buf = await response.arrayBuffer()
      if (buf.byteLength !== bytes) throw Error('size')
      if (!crypto.subtle) throw Error('HTTPS or localhost required')
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buf))
      if (Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('') !== sha256) throw Error('SHA-256')
      if (control.signal.aborted) throw new DOMException('Cancelled','AbortError')
      if (key === 'earth') {
        if (buf.byteLength !== 1457 * 26 * 8) throw Error('Earth orientation table')
        const view = new DataView(buf)
        const samples=Array.from({length:1457},(_,i)=>Array.from({length:26},
          (_,j)=>view.getFloat64((26*i+j)*8,true)))
        return {...manifest[key].meta,samples}
      }
      if (/\.(jpg|png)$/i.test(url))
        return new Blob([buf],{type:url.endsWith('.jpg') ? 'image/jpeg' : 'image/png'})
      const text = new TextDecoder('utf-8',{fatal:true}).decode(buf)
      return url.endsWith('.json') ? JSON.parse(text) : text
    } catch (error) {
      if (control.discarded) throw error
      failures.add(key)
      throw Error(key + ' · ' + error.message)
    } finally { clearTimeout(timeout) }
  }
  // A scene switch may interrupt a pending request at any point, including
  // during digest verification. Never discard a request another consumer owns
  // and never let an obsolete promise delete a fresh request with the same key.
  const cancelled = Object.create(null)
  function discard(owner,keep=[]) {
    for (const [key,item] of pending) {
      if (keep.includes(key) || !item.owners.delete(owner) || item.owners.size) continue
      pending.delete(key)
      item.control.discarded = true
      item.control.abort()
      cancelled[key] = (cancelled[key] || 0) + 1
    }
  }
  function get(key,owner='session') {
    if (key in data) return Promise.resolve(data[key])
    if (!pending.has(key)) {
      const item = {owners:new Set(),control:new AbortController()}
      item.promise = read(key,item.control).then(value => {
        if (item.control.discarded) throw new DOMException('Cancelled','AbortError')
        failures.delete(key)
        data[key] = value
        if (key === 'posterior-catalog') window.dispatchEvent(new Event('gw29catalog'))
        return value
      }).finally(() => { if (pending.get(key)===item) pending.delete(key) })
      pending.set(key,item)
    }
    const item=pending.get(key)
    item.owners.add(owner)
    return item.promise
  }
  function cancel(keep) {
    seq++
    progress?.remove()
    progress=null
    discard('view',keep)
  }
  function enter(keys, next, startup) {
    const id = seq
    if (!startup) progress = notice(zh() ? '正在载入实验数据…' : 'Loading experiment data…')
    Promise.all(keys.map(key=>get(key,startup?'session':'view'))).then(() => {
      if (id !== seq) return
      cancel()
      next()
    }, error => {
      if (id !== seq) return
      progress?.remove()
      progress = notice((zh() ? '载入失败 · ' : 'Could not load · ') + error.message, () => enter(keys,next,startup))
    })
  }
  function guard(group, retry) {
    const keys = groups[group] || []
    cancel(keys)
    if (keys.every(key => key in data)) return false
    enter(keys,retry,false)
    return true
  }
  document.addEventListener('click', e => {
    if (started && e.target.closest('#gw-header button, #gw-evClose')) cancel()
  },true)
  window.addEventListener('hashchange', () => { if (started) cancel() })

  // The original solar component constructs fallback maps synchronously.
  // Bind the actual texture to its original material only once it is visible.
  const queue = []
  let scope = 'none'
  // The source scene swaps its procedural placeholders for decoded JPEGs.
  // Release only detached textures, including shared cloud/ring alpha maps.
  function solarMaps() {
    const textures=new Set()
    window.__solar?.scene.traverse(node => {
      if (!node.material) return
      for (const m of [node.material].flat())
        for(const value of Object.values(m)) if(value?.isTexture) textures.add(value)
    })
    return textures
  }
  function texture(load,key,onLoad,onProgress,onError) {
    let ticket = 0, done = false, pending = false, warning
    function reset(){
      ticket++
      pending = false
      warning?.remove()
      warning = null
      // Three retains the decoded source used to repopulate a lost context.
      // The compressed blob is needed only until the image has been decoded.
      delete data[key]
    }
    function request() {
      if (done || pending) return
      const id = ++ticket
      pending = true
      const fail = error => {
        if (ticket !== id) return
        pending = false
        warning = notice((zh() ? '纹理载入失败 · ' : 'Texture unavailable · ') + (error.message || key),request)
      }
      get(key,'texture').then(image => {
        if (ticket !== id) return
        const url = URL.createObjectURL(image)
        load(url, tex => {
          URL.revokeObjectURL(url)
          if (ticket !== id) { tex.dispose(); return }
          done = true
          pending = false
          const old = solarMaps()
          onLoad(tex)
          for (const map of solarMaps()) old.delete(map)
          for (const map of old) map.dispose()
          dispatchEvent(new Event('gw29texture'))
        }, onProgress, e => {
          URL.revokeObjectURL(url)
          if (ticket !== id) return
          onError?.(e)
          fail(e)
        })
      },fail)
    }
    const selected = () => scope==='all' || scope==='earth' && key.includes('earth')
    queue.push({key,selected,request,reset})
    if (selected()) request()
  }
  function textures(next) {
    if (scope === next) return
    scope = next
    const keep = []
    for (const item of queue) {
      if (!item.selected()) item.reset()
      else { keep.push(item.key); item.request() }
    }
    discard('texture',keep)
  }

  async function hdf5(main) {
    const runtime = await get('h5wasm')
    const source = document.getElementById('gw-h5-runtime')
    if (!source.firstChild) source.textContent = runtime
    if (main && !window.h5wasm) {
      const script = document.createElement('script')
      script.textContent = runtime
      document.head.appendChild(script)
      script.remove()
    }
  }
  // Fetch the selected route while the parser loads the renderer and modules.
  // Keep one startup promise so module evaluation and the shell cannot race.
  let prepared
  function start() {
    const keys = ['earth',...(route==='gw150914'?groups.raw:[]),...(groups[initial] || [])]
    return prepared ??= new Promise(resolve => enter(keys,resolve,true))
  }
  window.GW29 = {data,ready,start,done,guard,hdf5,texture,textures,dwd,get,
    transfers:()=>({pending:[...pending.keys()],cancelled:{...cancelled},scope})
  }
  start()
  // Failed ES module imports cannot execute their own catch.
  addEventListener('error', e => {
    if (started || e.target?.tagName && e.target.tagName !== 'SCRIPT') return
    done()
  }, true)
})()
