"""Split assembled workspace into immutable, independently verifiable assets.

Only the build product is transformed. The original solar and HDF5 sources stay
pinned. Missing anchors are build errors rather than partially split releases.
"""
import base64
import hashlib
import json
from pathlib import Path
import re

SRC = Path(__file__).resolve().parent / 'src'


def replace(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Expected a single workspace marker: {before[:64]!r}")
    return text.replace(before, after, 1)


def script(text, tag):
    start = text.index(tag) + len(tag)
    return text[start:text.index('</script>', start)]


def apply(out):
    page = out / 'legacy/gwlab-v1.7.html'
    html = page.read_text(encoding='utf-8')
    chunks = page.parent / 'chunks'
    chunks.mkdir()
    manifest = {}

    def emit(key, ext, raw):
        if key in manifest:
            raise ValueError(f"Duplicate workspace chunk {key}")
        data = raw.encode('utf-8') if isinstance(raw, str) else raw
        digest = hashlib.sha256(data).hexdigest()
        dest = chunks / f'{key}-{digest[:16]}.{ext}'
        dest.write_bytes(data)
        url = './chunks/' + dest.name
        manifest[key] = dict(url=url, bytes=len(data), sha256=digest)
        return url

    def integrity(key):
        digest = bytes.fromhex(manifest[key]['sha256'])
        return 'sha256-' + base64.b64encode(digest).decode('ascii')

    tag = '<script type="importmap">'
    body = script(html, tag)
    imports = json.loads(body)
    for name, encoded in imports['imports'].items():
        src = encoded.removeprefix('data:text/javascript;base64,')
        imports['imports'][name] = emit(Path(name).stem, 'mjs', base64.b64decode(src, validate=True))
    imports['integrity'] = {entry['url']: integrity(key) for key, entry in manifest.items()}
    html = replace(html, body, json.dumps(imports))

    tag = '<script>window.__TEX_B64='
    encoded = script(html, tag)
    images = json.loads(encoded.rstrip(';'))
    html = replace(html, tag + encoded, '<script>/* GW29 loader */')
    start = html.index('const EMBEDDED_TEX={') + len('const EMBEDDED_TEX=')
    end = html.index(',textureLoader=', start)
    image_map = html[start:end]
    names = re.findall(r"'(textures/[^']+)':", image_map)
    indices = [int(k, 16) for k in re.findall(r"\[(0x[0-9a-f]+)\]", image_map)]
    if len(names) != len(images) or indices != list(range(len(images))):
        raise ValueError("Unexpected solar texture map")
    paths = {}
    for name, value in zip(names, images):
        p = Path(name)
        key = p.stem
        emit(key, p.suffix[1:], base64.b64decode(value, validate=True))
        paths[name] = key
    html = html[:start] + json.dumps(paths) + html[end:]
    html = replace(html, 'return _origTexLoad(EMBEDDED_TEX[_0x421016]||_0x421016,',
                   'return GW29.texture(_origTexLoad,EMBEDDED_TEX[_0x421016],')
    tag = '<script type="module">'
    solar = script(html, tag)
    url = emit('solar', 'mjs', solar)
    sri = integrity('solar')
    html = replace(html, tag + solar, f'<script type="module" src="{url}" integrity="{sri}">')

    for key, tag in [('h5wasm', '<script id="gw-h5-runtime">'),
                     ('engine', '<script id="gw-engine9" type="text/plain">')]:
        body = script(html, tag)
        emit(key, 'js', body)
        marker = '<script id="gw-h5-runtime" type="text/plain">' if key == 'h5wasm' else tag
        html = replace(html, tag + body, marker)

    tag = '<script type="module">'
    core = script(html, tag)
    main = core
    for key in ('gw150914', 'network', 'q', 'orbit', 'projection', 'horizons',
                'propagation', 'volume', 'gw150914-records', 'posterior-catalog',
                'earth', 'gw150914-raw'):
        data = (SRC / 'data' / f'{key}.json').read_text(encoding='utf-8')
        emit(key, 'json', data)
        ref = f'GW29.data["{key}"]'
        if key == 'gw150914-raw':
            # Viewer setup needs time metadata. Large strain arrays are read
            # only in the measurement dialog or on real-background injection.
            meta = json.loads(data)
            props = []
            for field in ('raw', 'filtered', 'bg'):
                del meta[field]
                props.append(f'get {field}(){{return {ref}.{field}}}')
            ref = '{...' + json.dumps(meta) + ',' + ','.join(props) + '}'
        if key in ('gw150914-records', 'posterior-catalog'):
            # Access the data only after entering the feature, including scene restore.
            var = 'records8' if key == 'gw150914-records' else 'posteriorCatalog11'
            main = replace(main, f'const {var}={data};', '')
            main = re.sub(r'(?<!\.)\b' + var + r'\b', ref, main)
        else:
            main = replace(main, data, ref)
    data = (SRC / 'data/gwtc1.json').read_text(encoding='utf-8')
    catalog = json.loads(data)
    emit('gwtc1', 'json', json.dumps(catalog.pop('networks'), separators=(',', ':')))
    main = replace(main, data, json.dumps(catalog, ensure_ascii=False))
    main = replace(main, 'rows:events,networks,start', 'rows:events,start')
    main = replace(main, 'info=networks[id][k]', 'info=GW29.data.gwtc1[id][k]')
    pos = main.index('const study26=') + len('const study26=')
    study = main[pos:main.index('\n', pos)]
    json.loads(study)
    emit('study', 'json', study)
    main = replace(main, 'const study26=' + study, 'let study26')
    main = replace(main, 'const clock25=study26.runs.base', 'let clock25')
    main = replace(main, 'function setupReplay23(state,tools){',
                   'function setupReplay23(state,tools){\n study26=GW29.data.study;clock25=study26.runs.base')
    main = 'await GW29.start();\n' + main + '\n;GW29.done()\n'
    url = emit('workspace', 'mjs', main)
    sri = integrity('workspace')
    html = replace(html, tag + core,
                   f'<script type="module" id="gw-core29" src="{url}" integrity="{sri}">')
    loader = (SRC / 'app/lazy29.js').read_text(encoding='utf-8')
    index = json.dumps(manifest, sort_keys=True, separators=(',', ':'))
    (page.parent / 'chunks.json').write_text(index + '\n', encoding='utf-8')
    html = replace(html, '/* GW29 loader */', replace(loader, '/* ASSETS29 */{}', index))
    page.write_text(html, encoding='utf-8')
