"""Release gate for both the public Git tree and the deployed Pages directory."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
RULES = {
    'private key': rb'-----BEGIN [A-Z ]*PRIVATE KEY-----',
    'credential': rb'\b(?:gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[\w]{50,}|sk-[\w-]{32,}|(?:AKIA|ASIA)[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{20,})\b',
    'URL password': rb'https?://[a-zA-Z0-9._-]+:[^/@\s]{5,}@',
    'home path': rb'(?:/(?:Users|home)/[\w.-]+/|[A-Za-z]:\\Users\\[\w.-]+\\)',
    'HDF5 signature': b'\x89HDF\r\n\x1a\n'
}
RULES = {k: re.compile(v) for k, v in RULES.items()}
BLOCK = set('map pem key p12 pfx jks h5 hdf hdf5 nc npy npz fits xml zip tar gz tgz parquet sqlite db pickle pkl log'.split())
PINS = json.loads((ROOT/'tests/public-binaries.json').read_text())

def audit(name, data, area):
    path = Path(name)
    suffix = path.suffix.lower().lstrip('.')
    if suffix in BLOCK or re.match(r'^(?:\.env(?:\.|$)|\.netrc$|id_(?:rsa|ed25519)|\.npmrc$)',path.name):
        yield 'sensitive or raw file'
    if suffix in ('wasm', 'bin') and PINS[area].get(name) != hashlib.sha256(data).hexdigest():
        yield 'unreviewed binary'
    # h5wasm embeds upstream CI paths in C assertions. Restrict this exception
    # to the pinned vendor build and its generated chunk.
    if name in ('src/vendor/h5wasm.js','legacy/chunks/h5wasm-b46c921ef1b69639.js'):
        if hashlib.sha256(data).hexdigest() not in (
            'b46c921ef1b69639afebf290a18707ef3d0cf9af6d3b8542c44bafae4200f4b3',
            'b46c921ef1b69639afebf290a18707ef3d0cf9af6d3b8542c44bafae4200f4b3'):
            yield 'h5wasm build changed'
        data=data.replace(b'/home/' + b'runner/work/',b'upstream-ci/')
    for what, regex in RULES.items():
        if regex.search(data):
            yield what
    if area == 'pages' and re.search(rb'sourceMappingURL\s*=',data,re.I):
        yield 'source map reference'

def main():
    pages = Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
    for f, b in [('bad.js', b'ghp_'+b'X'*36), ('x.hdf5', b'raw'), ('d.dat',b'\x89HDF\r\n\x1a\n'),
                 ('x.bin',b''), ('x.js', b'sourceMappingURL'+b'=x'), ('.env.local',b'')]:
        if not list(audit(f,b,'pages')):
            sys.exit('failed negative control')
    release=json.loads((pages/'RELEASE.json').read_bytes())
    paths={entry['path'] for entry in release['files']} | {'MANIFEST.sha256','RELEASE.json','ROLLBACK.json'}
    actual={p.relative_to(pages).as_posix() for p in pages.rglob('*') if p.is_file() or p.is_symlink()}
    if paths != actual or release.get('api_modes') != ['static']:
        sys.exit('unlisted/missing Pages asset or non-static access mode')
    if (ROOT/'.git').exists():
        source=subprocess.check_output(['git','ls-files','-z','--cached','--others','--exclude-standard'],cwd=ROOT)
        files={os.fsdecode(n) for n in source.split(b'\0') if n}
    else:
        files={p.relative_to(ROOT).as_posix() for p in ROOT.rglob('*') if (p.is_file() or p.is_symlink()) and not {'node_modules','dist','__pycache__'}.intersection(p.relative_to(ROOT).parts)}
    problems=[]
    stats={}
    for area,root,names in [('source',ROOT,files), ('pages',pages,actual)]:
        scripts=0
        for name in sorted(names):
            p=root/name
            if p.is_symlink() or not p.is_file() or '..' in Path(name).parts:
                problems.append((area,name,'unexpected path'))
                continue
            data=p.read_bytes()
            if p.suffix in ('.js','.mjs','.wasm'):
                scripts+=len(data)
            problems.extend((area,name,what) for what in audit(name,data,area))
        stats[area]=dict(files=len(names),script_bytes=scripts)
    summary=dict(version=release['version'],copy_risk='high',visibility='public distribution',source_visibility='private development since v3.7',scope=stats,
                 negative_controls=6,passed=not problems,findings=problems)
    print(json.dumps(summary))
    if problems:
        sys.exit(1)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:
            print('Public release scan passed for',len(files),'source files and',len(actual),
                  'site files. Copy risk remains high. Browser code and public scientific products can be downloaded. Development sources remain private.',file=f)

if __name__=='__main__':
    main()
