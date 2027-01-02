// Check the actual artifact and both entry points, without network requests.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const root = path.resolve(process.argv[2] || 'dist')
const read = name => fs.readFileSync(path.join(root, name))
const json = name => JSON.parse(read(name))
const hash = data => createHash('sha256').update(data).digest('hex')
const release = json('RELEASE.json'), rollback = json('ROLLBACK.json')
const sources = json('sources/SOURCES.json')
assert.equal(release.version, 'v5.0')
assert.equal(release.revision, 'gwlab-' + release.version)
assert.equal(sources.release, release.version)
assert.equal(rollback.current.version, release.version)
assert.equal(rollback.previous.commit, '6c5fc642c8fef8d32b2cdf6816e7fd03300e7803')
assert.equal(rollback.current.manifest_sha256, release.manifest.sha256)
assert.equal(hash(read(release.manifest.path)), release.manifest.sha256)
const files = new Map()
let bytes = 0
for (const entry of release.files) {
  const file = entry.path
  assert(!files.has(file) && !/\.map$|(^|\/)\.\.|^\//.test(file), file)
  const body = read(file)
  assert.equal(hash(body), entry.sha256, file)
  assert.equal(body.length, entry.bytes, file)
  files.set(file, entry.sha256)
  bytes += body.length
}
assert.equal(bytes, release.total_bytes)
assert.equal(read(release.manifest.path).toString(), [...files].map(([file,sha]) => sha+'  '+file+'\n').join(''))
for (const exp of ['blind','joint','inference','global','challenge']) {
  const src = sources.sources.find(s => s.path === 'network/'+exp+'-model.mjs')
  assert(src && files.has(src.method) && src.sha256 === files.get(src.path), exp)
  for (const suffix of ['.html','.css','.mjs',exp==='challenge'?'-worker.js':'-worker.mjs','-plots.mjs']) assert(files.has('network/'+exp+suffix))
}
for (const p of ['events/selection-model.mjs','events/selection36.json']) {
  const src = sources.sources.find(s => s.path === p)
  assert(src && files.has(src.method) && files.get(p) === src.sha256, p)
}
assert(files.has('legacy/chunks/h5wasm-b46c921ef1b69639.js'))
for (const key of ['events/hierarchy-model.mjs','events/hierarchy37.json','network/transband-model.mjs','network/challenge37-model.mjs','network/mixing37-model.mjs','network/calibration37.json']) {
  const src = sources.sources.find(s=>s.path===key)
  assert(src && files.has(src.method) && src.sha256===files.get(key),key)
}
for(const file of ['instruments/dws50-model.mjs','instruments/dfacs50-model.mjs','instruments/servo50-model.mjs','tdi/dynamic50-model.mjs','instruments/optical49-model.mjs','instruments/control49-model.mjs','instruments/ground49-model.mjs','tdi/chain49-model.mjs','instruments/bench48-model.mjs', 'network/aliases48-coverage.mjs', 'network/flux48-data.mjs', 'network/flux48-model.mjs', 'events/compare48-model.mjs', 'events/compare48.json','network/windows47.mjs','network/flux47-data.mjs','network/aliases47-model.mjs','network/aliases47-coverage.mjs','events/compare47-model.mjs','events/compare47.json','network/teuk46-data.mjs','network/teuk46-clock.mjs','network/coherent46-model.mjs','events/far46.json','network/teuk45-data.mjs','network/intrinsic45-model.mjs','network/mission45.mjs','events/noise45.json','network/teuk44-data.mjs','network/intrinsic44-model.mjs','network/wave44.mjs','events/background44.json','network/flux43.mjs','network/emri42-model.mjs','network/evolution41-model.mjs','network/sky41-model.mjs','events/coherent41-model.mjs','network/mission40-model.mjs','network/orbit40.mjs','events/stations40-model.mjs','network/fit39-model.mjs','network/fit39-response.mjs','network/validation39.json','network/validation39-model.mjs','network/joint39-model.mjs','events/evolution39.json','events/evolution39-model.mjs','network/fit38-model.mjs','network/raw38-model.mjs','network/raw38-orbit.mjs','network/calibration38-model.mjs','network/refresh38-model.mjs','network/calibration38.json','events/evolution38-model.mjs','events/evolution38.json']){
 const entry=sources.sources.find(s=>s.path===file)
 assert(entry&&files.has(entry.method)&&entry.sha256===files.get(file),file)
}
for(const name of files.keys()){
 if(!name.endsWith('.html')||name.startsWith('legacy/')||name==='components/visitors.html')continue
 const content=read(name).toString()
 assert.equal((content.match(/id="foot38"/g)||[]).length,1,name)
 assert(content.includes('class="version38">'+release.version+'</span>'),name)
 assert(content.includes('components/footer38.mjs'),name)
 assert(!/与博客共用访客统计|停用统计|shares the blog.s visitor counter|Disable visitor map/.test(content),name)
 assert(!content.includes('mapmyvisitors.com/map.js'),name)
}
assert(read('components/visitors.html').includes('mapmyvisitors.com/map.js'))
assert(read('legacy/gwlab-v1.7.html').includes('if(self===top)location.replace'))
const pkg=json('DISTRIBUTION.json')
assert.equal(pkg.sourceMaps,false)
const core=json('legacy/chunks.json').workspace
assert(pkg.workspace.outputBytes<pkg.workspace.sourceBytes)
assert.equal(core.sha256,pkg.workspace.sha256)
assert.equal(core.bytes,pkg.workspace.outputBytes)
assert.equal(files.get('legacy/chunks/workspace-'+core.sha256.slice(0,16)+'.mjs'),core.sha256)
assert(!read('legacy/chunks/workspace-'+core.sha256.slice(0,16)+'.mjs').includes('sourceMappingURL='))
assert(pkg.outputBytes<pkg.inputBytes)
assert.equal(rollback.previous.path,'https://github.com/iphysresearch/gwlab/tree/'+rollback.previous.commit)
for(const module of pkg.modules){
  assert(files.has(module) && !read(module).includes('sourceMappingURL='),module)
}
for(const dest of ['network/transband-model.mjs','events/hierarchy-model.mjs','network/challenge37-model.mjs','network/mixing37-model.mjs']){
  assert(pkg.modules.includes(dest) && read(dest).length>256)
}
const base = 'https://iphysresearch.github.io/gwlab/'
const decode = href => new URL(href.replaceAll('&amp;', '&'), base).href
const gallery = new Map()
for (const [,href,image] of read('index.html').toString().matchAll(/<a data-topic="[^"]+" href="([^"]+)">\s*<img src="\.\/(gallery\/[^"]+)"/g)) {
  gallery.set(decode(href), image)
  assert(files.has(image), image)
  const url = new URL(decode(href))
  const link = url.pathname.slice('/gwlab/'.length)
  assert(files.has(link.endsWith('/') ? link+'index.html' : link), href)
}
assert.equal(gallery.size, 27)
const cards = new Set()
for (const [,href,image] of fs.readFileSync('README.md','utf8').matchAll(/<a href="([^"]+)">\s*<img src="static\/(gallery\/[^"]+)"/g)) {
  assert.equal(gallery.get(decode(href)), image, href)
  assert.equal(hash(fs.readFileSync('static/'+image)), files.get(image))
  cards.add(href)
}
assert.equal(cards.size, 12)
console.log(JSON.stringify({passed:true, version:release.version, manifest:release.manifest.sha256,
  bytes, files:files.size, gallery:gallery.size, readme:cards.size}))
