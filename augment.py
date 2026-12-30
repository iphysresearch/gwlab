"""NR27 assembly. Data are built separately. CI only needs Python."""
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
    study=install(dest)
    amr=json.loads((base/'nr/amr27/results.json').read_bytes())
    if amr['partial'] or {r['id']:len(r['frames']) for r in amr['runs']+[amr['stress']]} != {'by16':33,'by24':33,'by32':33,'orbit':19} or len(amr['comparison'])!=17:
        raise ValueError('Incomplete moving grid data')
    shutil.copyfile(base/'nr/amr27/results.json',dest/'evidence/amr.json')
    series=base/'nr/long27/long.json'
    long_run=json.loads(series.read_bytes())
    if long_run['levels']!=list(range(7)) or long_run['referenceLevel']!=6:
        raise ValueError('Invalid SpEC comparison')
    shutil.copyfile(series,dest/'evidence/long.json')
    for name,token in [('LONG',json.dumps(long_run,allow_nan=False,separators=(',',':'))),('AMR',json.dumps(amr,allow_nan=False,separators=(',',':'))),('STUDY',study),('WASM',base64.b64encode((base/'nr'/'dynamic.wasm').read_bytes()).decode())]:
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
        dict(id='AMR27',kind='Three moving-grid plunges, common MOTS candidates and a separate 18 M pilot',url='https://github.com/iphysresearch/gwlab/tree/main/nr/amr27',method='https://arxiv.org/abs/2409.10383',audit='components/nr/evidence/amr.json'),
        dict(id='SXS-long27',kind='Kidder et al., SXS:BBH:0305 v1, Lev0–6 Horizons.h5. Resampled coordinate phase and common apparent horizon area differences',url='https://doi.org/10.5281/zenodo.1215528',license='CC BY 4.0',audit='components/nr/evidence/long.json'),
        dict(id='TDI-instrument',kind='Six laser phases, 18 readouts, injected clocks, bench motion, XYZ and AET',url='https://arxiv.org/abs/2211.02539',channels='https://arxiv.org/abs/2303.15929',clock='https://arxiv.org/abs/2005.02430',path='tdi/instrument.html'),
        dict(id='FEW-EMRI',kind='Schwarzschild flux table, FEW data v2, and local quadrupole snapshots',url='https://doi.org/10.5281/zenodo.15624459',method='https://arxiv.org/abs/2104.04582',path='emri/FluxNewMinusPNScaled_fixed_y_order.dat',license='MIT',notice='emri/FEW-LICENSE.txt',sha256='c551ace42fbc79febbda132a78868e20900a0a97a06fa4f4d4bf23b12cc1517c'),
        dict(id='gallery',kind='Nine captures of running GWLab scenes',path='gallery/')])
    with p.open('a',encoding='utf-8') as fp:
        fp.write('\n## AthenaK CCE waveforms\n\nRadice, Gamba, Zhu & Rashti, [CQG 42, 185003](https://doi.org/10.1088/1361-6382/adfffa). N128 and N192 resampled strain, [CC0](AthenaK-CCE-CC0.txt). [SpECTRE](https://doi.org/10.5281/zenodo.16906840) and [scri](https://doi.org/10.5281/zenodo.4041972).\n')
    few=next(dep for dep in doc['sources'] if dep['id']=='FEW-EMRI')
    if hashlib.sha256((out/few['path']).read_bytes()).hexdigest()!=few['sha256']:
        raise ValueError('FEW data hash mismatch')
    with p.open('a',encoding='utf-8') as fp:
        fp.write('\n## FEW and SXS data\n\n[FEW V2](https://doi.org/10.5281/zenodo.15624459) flux table, [MIT](../emri/FEW-LICENSE.txt). [SXS:BBH:0305 v1](https://doi.org/10.5281/zenodo.1215528), Kidder et al., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). GWLab resampled horizons at seven levels and computed coordinate phase and area differences. [Provenance](../sources/).\n')
    dump(s,doc)
    subprocess.run([sys.executable,str(base/'manifest20.py'),str(out)],check=True)
    release=json.loads((out/'RELEASE.json').read_bytes())
    dump(out/'ROLLBACK.json',dict(schema='gwlab.rollback.v2',current=dict(version='NR27',manifest_sha256=release['manifest']['sha256']),
        previous=dict(commit='9531844de6cbae2f255e587eb1bb6b57ebb5e82d',path='https://github.com/iphysresearch/gwlab/tree/nr26'),
        original='https://github.com/iphysresearch/iphysresearch.github.io/tree/eaa39b12d5cf9650435b33c86258e01072b11881/gwlab'))
