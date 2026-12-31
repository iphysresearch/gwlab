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
assert.equal(release.version, 'v3.5')
assert.equal(release.revision, 'gwlab-' + release.version)
assert.equal(sources.release, release.version)
assert.equal(rollback.current.version, release.version)
assert.equal(rollback.previous.commit, '2ea38b08b7bee2c75d84609039425270c1d8dc97')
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
for (const exp of ['blind','joint']) {
  const src = sources.sources.find(s => s.path === 'network/'+exp+'-model.mjs')
  assert(src && files.has(src.method) && src.sha256 === files.get(src.path), exp)
  for (const suffix of ['.html','.css','.mjs','-worker.mjs','-plots.mjs']) assert(files.has('network/'+exp+suffix))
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
assert.equal(gallery.size, 18)
const cards = new Set()
for (const [,href,image] of fs.readFileSync('README.md','utf8').matchAll(/<a href="([^"]+)">\s*<img src="static\/(gallery\/[^"]+)"/g)) {
  assert.equal(gallery.get(decode(href)), image, href)
  assert.equal(hash(fs.readFileSync('static/'+image)), files.get(image))
  cards.add(href)
}
assert.equal(cards.size, 8)
console.log(JSON.stringify({passed:true, version:release.version, manifest:release.manifest.sha256,
  bytes, files:files.size, gallery:gallery.size, readme:cards.size}))
