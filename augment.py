"""NR25 assembly. Data are built separately. CI only needs Python."""
import base64,hashlib,json,shutil,sys,subprocess
from pathlib import Path
from optimize import apply as deduplicate
from taiji25.patch import apply as sensor
base=Path(__file__).resolve().parent
bundle=base/'nr'/'bundle'
def dump(p,data):
    p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def apply(html,out):
    meta=json.loads((bundle/'clock.json').read_bytes())
    data=bundle/meta['file']
    if hashlib.sha256(data.read_bytes()).hexdigest()!=meta['sha256']:
        raise ValueError('Invalid metric payload')
    dest=out/'components'/'nr'
    shutil.copyfile(data,dest/data.name)
    shutil.copyfile(bundle/'audit.json',dest/'audit.json')
    for name,token in [('CLOCK',json.dumps(meta)),('WASM',base64.b64encode((base/'nr'/'dynamic.wasm').read_bytes()).decode())]:
        assert html.count('@@'+name+'@@')==1
        html=html.replace('@@'+name+'@@',token)
    return deduplicate(sensor(html))
def finalize(out):
    shutil.copytree(base/'notices',out/'licenses',dirs_exist_ok=True)
    p=out/'licenses/THIRD_PARTY.md'
    p.write_text(p.read_text().replace('Apache-2.0 notice is retained in the project vendor directory','[NIST license statement and bundled HDF5 notices](h5wasm-0.11.1.txt)')+
        '\n## Independent Z4c run\n\nGWLab evolved its own binary initial data with [AthenaK](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2). Data shown are a reduced short-window experiment. No SXS metric or private attachments are included. Original rights and distribution restrictions for the supplied solar-system component remain in force.\n')
    s=out/'sources/SOURCES.json'
    doc=json.loads(s.read_bytes())
    for dep in doc['sources']:
        if dep['id']=='h5wasm':
            dep.update(license='NIST license statement and bundled HDF5 notices',notice='licenses/h5wasm-0.11.1.txt')
    doc['sources'].append(dict(id='BY25',kind='Independent finite-domain numerical experiment',url='https://github.com/iphysresearch/gwlab/tree/main/nr',audit='components/nr/audit.json'))
    dump(s,doc)
    subprocess.run([sys.executable,str(base/'manifest20.py'),str(out)],check=True)
    release=json.loads((out/'RELEASE.json').read_bytes())
    dump(out/'ROLLBACK.json',dict(schema='gwlab.rollback.v2',current=dict(version='NR25',manifest_sha256=release['manifest']['sha256']),
        previous=dict(commit='07a78b815f11ca084a35dfafedac85627d898b56',path='https://github.com/iphysresearch/gwlab/tree/nr24'),
        original='https://github.com/iphysresearch/iphysresearch.github.io/tree/eaa39b12d5cf9650435b33c86258e01072b11881/gwlab'))
