"""Restore a reviewed Pages snapshot from a complete public Git clone."""
from pathlib import Path
import hashlib, json, os, re, shutil, subprocess, tempfile, zipfile

ROOT = Path(__file__).resolve().parent

def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def check(cond, label):
    if not cond:
        raise ValueError(label)

def verify(tree, pin):
    metadata = {'MANIFEST.sha256', 'RELEASE.json', 'ROLLBACK.json'}
    check(set(pin['hashes']) == metadata, 'Incomplete pin')
    for key in metadata:
        check(digest(tree/key) == pin['hashes'][key], key)
    doc = json.loads((tree/'RELEASE.json').read_bytes())
    check(doc['version'] == pin['version'] and doc['api_modes'] == ['static'], 'Unexpected release')
    files = {x['path']: x for x in doc['files']}
    check(len(files) == len(doc['files']) and not (files.keys() & metadata), 'Duplicate files')
    paths = {x.relative_to(tree).as_posix() for x in tree.rglob('*') if x.is_file() or x.is_symlink()}
    check(paths == files.keys() | metadata, 'Tree does not match manifest')
    for key, entry in files.items():
        item=tree/key
        check(not item.is_symlink() and item.stat().st_size==entry['bytes'] and digest(item)==entry['sha256'], key)

def restore(out):
    pin = json.loads((ROOT/'PAGES_BUILD.json').read_bytes())
    revision = pin['commit']
    check(re.fullmatch('[a-f0-9]{40}', revision), 'Bad commit')
    if os.environ.get('GITHUB_ACTIONS') == 'true':
        subprocess.run(['git','merge-base','--is-ancestor',revision,'refs/remotes/origin/gh-pages'], cwd=ROOT, check=True)
    check(not out.is_symlink() and (not out.exists() or (out.is_dir() and not any(out.iterdir()))), 'Use an empty output directory')
    out=out.resolve()
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        z=Path(temp)/'site.zip'
        tree=Path(temp)/'site'
        subprocess.run(['git','archive','--format=zip','--output',str(z),revision],cwd=ROOT,check=True)
        with zipfile.ZipFile(z) as archive:
            for entry in archive.infolist():
                name=entry.filename
                check(not name.startswith('/') and '..' not in Path(name).parts and chr(92) not in name
                      and (entry.external_attr >> 28) in (0,4,8), 'Unsafe entry '+name)
            archive.extractall(tree)
        verify(tree,pin)
        if out.exists():
            out.rmdir()
        tree.rename(out)
    print('Verified Pages build', revision, pin['version'])
