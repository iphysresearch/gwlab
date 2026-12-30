// One registry per workspace. Preserve data precision, never cache a failed
// download, and only commit a pending view while it is still the latest request.
(() => {
  'use strict'
  const manifest = /* ASSETS29 */{}
  const data = Object.create(null), pending = new Map(), failures = new Set()
  const groups = {
    raw: ['gw150914-raw'],
    observe: ['gw150914-raw','gw150914'],
    compare: ['gw150914'],
    network: ['gw150914','network','q'],
    merger: ['gw150914','orbit','projection','horizons','propagation','volume','study'],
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
  async function read(key) {
    const {url,bytes,sha256} = manifest[key]
    const control = new AbortController()
    const timeout = setTimeout(() => control.abort(), 45000)
    try {
      const response = await fetch(url, {signal:control.signal,cache:failures.has(key) ? 'reload' : 'default'})
      if (!response.ok) throw Error('HTTP ' + response.status)
      const buf = await response.arrayBuffer()
      if (buf.byteLength !== bytes) throw Error('size')
      if (!crypto.subtle) throw Error('HTTPS or localhost required')
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buf))
      if (Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('') !== sha256) throw Error('SHA-256')
      if (/\.(jpg|png)$/i.test(url))
        return new Blob([buf],{type:url.endsWith('.jpg') ? 'image/jpeg' : 'image/png'})
      const text = new TextDecoder('utf-8',{fatal:true}).decode(buf)
      return url.endsWith('.json') ? JSON.parse(text) : text
    } catch (error) {
      failures.add(key)
      throw Error(key + ' · ' + error.message)
    } finally { clearTimeout(timeout) }
  }
  function get(key) {
    if (key in data) return Promise.resolve(data[key])
    if (!pending.has(key)) pending.set(key,read(key).then(value => {
      failures.delete(key)
      data[key] = value
      if (key === 'posterior-catalog') window.dispatchEvent(new Event('gw29catalog'))
      return value
    }).finally(() => pending.delete(key)))
    return pending.get(key)
  }
  function cancel() { seq++; progress?.remove(); progress = null }
  function enter(keys, next, startup) {
    cancel()
    if (keys.every(key => key in data)) { next(); return }
    const id = seq
    if (!startup) progress = notice(zh() ? '正在载入实验数据…' : 'Loading experiment data…')
    Promise.all(keys.map(get)).then(() => {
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
    cancel()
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
  let all = false, earth = false
  function texture(load,key,onLoad,onProgress,onError) {
    function request() {
      get(key).then(image => {
        const url = URL.createObjectURL(image)
        load(url, tex => {
          URL.revokeObjectURL(url)
          onLoad(tex)
          dispatchEvent(new Event('gw29texture'))
        }, onProgress, e => { URL.revokeObjectURL(url); onError?.(e) })
      }, error => notice((zh() ? '纹理载入失败 · ' : 'Texture unavailable · ') + error.message, request))
    }
    const terrestrial = key.includes('earth')
    if (all || earth && terrestrial) request()
    else queue.push({request,terrestrial})
  }
  function textures(scope) {
    if (all || earth && scope === 'earth') return
    all = scope === 'all'
    earth = true
    for (let j = queue.length - 1; j >= 0; --j)
      if (all || queue[j].terrestrial) queue.splice(j,1)[0].request()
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
  window.GW29 = {data,ready,start,done,guard,hdf5,texture,textures,dwd,get}
  start()
  // Failed ES module imports cannot execute their own catch.
  addEventListener('error', e => {
    if (started || e.target?.tagName && e.target.tagName !== 'SCRIPT') return
    done()
  }, true)
})()
