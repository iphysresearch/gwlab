"""NR26 assembly. Data are built separately. CI only needs Python."""
import base64,hashlib,json,shutil,sys,subprocess
from pathlib import Path
from nr.assemble import install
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
    for name,token in [('STUDY',install(dest)),('WASM',base64.b64encode((base/'nr'/'dynamic.wasm').read_bytes()).decode())]:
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
    trajectory=out/'tdi/orbit.bin'
    assert trajectory.read_bytes()==(base/'src/data/orbit.bin').read_bytes()
    doc['sources'].extend([
        dict(id='Z4c-26',kind='Independent three-grid comparison, target plunge, MOTS candidates',url='https://github.com/iphysresearch/gwlab/tree/main/nr',audit='components/nr/evidence/comparison.json'),
        dict(id='AthenaK-CCE',kind='Superrest h22 at null infinity, N128 and N192',license='CC0-1.0',notice='licenses/AthenaK-CCE-CC0.txt',url='https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/data',doi='10.1088/1361-6382/adfffa',audit='components/nr/evidence/cce.json'),
        dict(id='TDI',kind='Triangle positions, six simulated directed phase readouts, synthetic noise',url='https://github.com/TriangleDataCenter/Triangle-Simulator/tree/e6c7d0d6caa29232139d8b8a6947c211f6a676d7',method='https://arxiv.org/abs/2212.05967',sha256=hashlib.sha256(trajectory.read_bytes()).hexdigest()),
        dict(id='gallery',kind='Six captures of running GWLab scenes',path='gallery/')])
    with p.open('a',encoding='utf-8') as fp:
        fp.write('\n## AthenaK CCE waveforms\n\nRadice, Gamba, Zhu & Rashti, [CQG 42, 185003](https://doi.org/10.1088/1361-6382/adfffa). N128 and N192 resampled strain, [CC0](AthenaK-CCE-CC0.txt). [SpECTRE](https://doi.org/10.5281/zenodo.16906840) and [scri](https://doi.org/10.5281/zenodo.4041972).\n')
    dump(s,doc)
    subprocess.run([sys.executable,str(base/'manifest20.py'),str(out)],check=True)
    release=json.loads((out/'RELEASE.json').read_bytes())
    dump(out/'ROLLBACK.json',dict(schema='gwlab.rollback.v2',current=dict(version='NR26',manifest_sha256=release['manifest']['sha256']),
        previous=dict(commit='32b61c833b226bd897f15d79a7d0d8fe79e078d9',path='https://github.com/iphysresearch/gwlab/tree/nr25'),
        original='https://github.com/iphysresearch/iphysresearch.github.io/tree/eaa39b12d5cf9650435b33c86258e01072b11881/gwlab'))
