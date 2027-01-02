// Offline release check. Usage: node tests/sources.cjs site
// Accept a built Pages tree or its parent containing the /gwlab/ subdirectory.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const input = path.resolve(process.argv[2] || 'site')
const start = 'sources/index.html'
const root = fs.realpathSync(fs.existsSync(path.join(input,start)) ? input : path.join(input,'gwlab'))
const base = new URL('https://example.invalid/gwlab/sources/')
const sections = ['solar','taiji','tdi','emri','gw150914','nr','amr','ground','inference','software']
const files = new Set()
const text = new Map()

function local(url) {
  const pathname = decodeURIComponent(url.pathname)
  assert(pathname.startsWith('/gwlab/'), 'Link leaves the Pages project: '+url.href)
  const rel = pathname.slice('/gwlab/'.length) + (pathname.endsWith('/') ? 'index.html' : '')
  const file = fs.realpathSync(path.resolve(root,rel))
  assert(file.startsWith(root+path.sep),'File outside build: '+rel)
  const stat = fs.statSync(file)
  assert(stat.isFile() && stat.size>0,'Missing or empty file: '+rel)
  files.add(rel)
  if (rel.endsWith('.json')) JSON.parse(fs.readFileSync(file,'utf8'))
  return rel
}
function read(rel) {
  if (!text.has(rel)) text.set(rel,fs.readFileSync(path.join(root,rel),'utf8'))
  return text.get(rel)
}

// The workspace dispatches fragments through the embedded app, not HTML ids.
// Use the built app and shell, so a stale or missing release cannot pass here.
let app, shell
function workspace(url,hash) {
  if (!app) {
    const wrapper = read('workspace.html')
    const frame = wrapper.match(/legacyPath:\s*['"]([^'"]+)/)
    const loader = wrapper.match(/src=["']([^"']*shell20\.js[^"']*)/)
    assert(frame && loader,'Missing workspace configuration')
    app = read(local(new URL(frame[1],url)))
    const src=app.match(/<script type="module" id="gw-core29" src="([^"]+)"/)
    if(src)app+='\n'+read(local(new URL(src[1],new URL(frame[1],url))))
    shell = read(local(new URL(loader[1],url)))
  }
  assert(app.includes('data-route="'+hash+'"') ||
    // Verify the rendered control and a dispatcher branch in both dev and
    // minified modules. Local names and JS quote style are not API.
    (hash==='solar' && app.includes('data-go="solar"') && app.includes('id="gw-solar"') &&
      /===["']solar["']\)\{[^{}]{0,420}\(["']solar["']\)/.test(app)),
    'Unknown workspace fragment: '+hash)
  const q = url.searchParams
  const view = q.get('view')
  if (!view) return
  // Match the binding of searchParams.get("view") and the same identifier
  // in a route guard, even after compacting private identifiers.
  const binding=shell.match(/([\w$]+)\s*=\s*[\w$]+\.get\(["']view["']\)/)
  const guards=[...shell.matchAll(/[\w$]+\(\)\s*===\s*["']#([\w-]+)["']\s*&&\s*([\w$]+)\s*===\s*["']([\w-]+)["']/g)]
  assert(binding&&guards.some(m=>m[1]===hash&&m[2]===binding[1]&&m[3]===view),
    'Unrecognized workspace view: '+url.href)
  if (view==='merger') {
    const field = q.get('field')
    assert(app.includes('option value="'+field+'"') && [...shell.matchAll(/["']([a-zA-Z0-9_-]+)["']/g)].some(m=>m[1]===field),
      'Unknown merger field: '+field)
    const frame = q.get('frame')
    assert(/^\d{1,3}$/.test(frame) && Number(frame)<=916,'Invalid merger frame: '+frame)
  }
}

const html = read(local(base))
const ids = [...html.matchAll(/\sid=["']([^"']+)["']/gi)].map(m=>m[1])
assert.equal(ids.length,new Set(ids).size,'Duplicate id in sources/index.html')
const nav = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/i)
assert(nav,'Missing sources menu')
const menu = [...nav[1].matchAll(/\shref=["']#([^"']+)["']/gi)].map(m=>m[1])
let external = 0, internal = 0, anchors = 0
// Enumerate quoted and bare attributes in this static document. No HTTP requests.
for (const [,double,single,bare] of html.matchAll(/\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
  const value = (double ?? single ?? bare).replaceAll('&amp;','&')
  assert(value && !/[\s\\]|%(?![0-9a-f]{2})/i.test(value),'Invalid reference: '+value)
  const url = new URL(value,base)
  if (url.origin!==base.origin) {
    assert(/^https?:\/\//i.test(value) && url.hostname.includes('.') && !url.username && !url.password,
      'Invalid external URL: '+value)
    external++
    continue
  }
  const rel = local(url)
  internal++
  if (!url.hash) continue
  const hash = decodeURIComponent(url.hash.slice(1))
  if (rel==='workspace.html') workspace(url,hash)
  else {
    const actual = rel===start ? ids : [...read(rel).matchAll(/\sid=["']([^"']+)["']/gi)].map(m=>m[1])
    assert(actual.includes(hash),'Broken fragment: '+value)
  }
  anchors++
}
for (const id of sections) {
  assert(ids.includes(id) && menu.includes(id),'Missing required section or navigation link: '+id)
}
for (const file of ['sources/SOURCES.json','licenses/THIRD_PARTY.md','RELEASE.json']) {
  assert(files.has(file),'Missing reference to '+file)
}
assert(external>0,'No external references found')
console.log(JSON.stringify({ok:true,sections:sections.length,internal,anchors,files:files.size,externalFormatOnly:external}))
