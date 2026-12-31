"""GWLab v3.6 assembly. Data are built separately. CI only needs Python."""
import re,base64,hashlib,json,shutil,sys,subprocess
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
    audit=base/'nr/run28/results.json'
    r=json.loads(audit.read_bytes())
    if r['schema']!='gwlab-nr28/1' or r['run']['tEnd']!=30 or len(r['run']['frames'])!=31:
        raise ValueError('Incomplete NR28 pilot')
    shutil.copyfile(audit,dest/'evidence/run28.json')
    for name,token in [('RUN28',json.dumps(r,allow_nan=False,separators=(',',':'))),('LONG',json.dumps(long_run,allow_nan=False,separators=(',',':'))),('AMR',json.dumps(amr,allow_nan=False,separators=(',',':'))),('STUDY',study),('WASM',base64.b64encode((base/'nr'/'dynamic.wasm').read_bytes()).decode())]:
        assert html.count('@@'+name+'@@')==1
        html=html.replace('@@'+name+'@@',token)
    return deduplicate(sensor(html))
def localize(out):
    for path in out.rglob('*.html'):
        section=path.parent.relative_to(out).as_posix()
        prefix='../' if section!='.' else './'
        js=['locale/runtime.js','locale/public-en.js']
        if section=='legacy':js.extend(['locale/workspace-en.js','locale/analysis-en.js','locale/merger-en.js','locale/scenes-en.js','locale/physics-en.js'])
        if section=='legacy':js.append('locale/terms30.js')
        if section=='sources':js.append('locale/sources-en.js')
        if section in ('emri','tdi','nr'):js.append(section+'/en.js')
        if not all((out/f).is_file() for f in js):raise ValueError("Missing language catalog")
        scripts=''.join(f'<script src="{prefix}{file}"></script>' for file in js)
        markup=scripts+f'<link rel="stylesheet" href="{prefix}locale/ui.css">'
        text=path.read_text()
        if section!='legacy':
            page=section if section!='.' else ('workspace' if path.name=='workspace.html' else 'home')
            bar=(base/'src/ui/sitebar.html').read_text().replace('@BASE@',prefix).replace('@PAGE@',page)
            text,count=re.subn(r'(<body\b[^>]*>)',lambda m:m[1]+bar,text,count=1)
            if count!=1:raise ValueError('No body: '+str(path))
            text=text.replace('<html lang=',f'<html data-gw-page="{page}" lang=',1)
            markup+=f'<link rel="stylesheet" href="{prefix}components/sitebar.css"><link rel="stylesheet" href="{prefix}components/lab30.css"><script defer src="{prefix}components/catalog30.js"></script><script defer src="{prefix}components/sitebar.js"></script>'

            markup+=f'<link rel="stylesheet" href="{prefix}components/studio31.css">'
            if section in ('emri','tdi'):
                # The same path between geometry, phase metrology and source
                # response on all four pages. Preserve the live journey links.
                current=('instrument' if path.name=='instrument.html' else
                         'inclined' if path.name=='inclined.html' else section)
                items=[('space','workspace.html#space','星座','Constellation'),
                       ('mosa','workspace.html?view=mosa#space','MOSA','MOSA'),
                       ('tdi','tdi/','时延组合','Delay paths'),
                       ('instrument','tdi/instrument.html','仪器读出','Readouts'),
                       ('emri','emri/?preset=kerr','赤道轨道','Equatorial'),
                       ('inclined','emri/inclined.html','倾斜轨道','Inclined')]
                links=[]
                for key,href,zh,en in items:
                    attrs=' aria-current="page"' if key==current else ''
                    if section=='tdi' and key in ('tdi','mosa','instrument') and key!=current:
                        attrs+=f' data-target="{key}"'
                    links.append(f'<a href="../{href}" data-path31="{key}" data-en="{en}"{attrs}>{zh}</a>')
                rail='<nav class="path31" translate="no" aria-label="Taiji">'+''.join(links)+'</nav>'
                # Replace old one-off cross-links. Keep methods, export and
                # feedback bindings in place and avoid a second row of menus.
                def header(m):
                    original=m[0]
                    tools=original[original.index('<nav>'):]
                    tools=re.sub(r'<a [^>]*href="(?!#)[^"]*"[^>]*>.*?</a>','',tools)
                    return '<header><div class="wrap nav strip31">'+rail+tools
                text,count=re.subn(r'<header>.*?</header>',header,text,count=1,flags=re.S)
                if count!=1:raise ValueError('Missing instrument header')
        if section=='legacy':markup+=f'<link rel="stylesheet" href="{prefix}components/work30.css">'
        assert '</head>' in text,path
        path.write_text(text.replace('</head>',markup+'</head>',1))

def finalize(out):
    import split29
    split29.apply(out)
    localize(out)
    # Preserve detector timestamps, signs, normalization and all 4096-Hz samples.
    from decimal import Decimal
    gw=json.loads((base/'src/data/gw150914.json').read_bytes())
    meta=gw['meta']
    series={d:gw['sites'][d]['welch']['data'] for d in ('H1','L1')}
    if not all(len(a)==meta['n']==1126 for a in series.values()):raise ValueError('GW150914 sample grid')
    zero=float(Decimal(str(meta['gps']))-Decimal(str(meta['segmentGps'])))
    dump(out/'lab/strain.json',dict(**series,epoch=meta['gps'],fs=meta['sampleHz'],start=meta['first'],zero=zero))
    shutil.copytree(base/'notices',out/'licenses',dirs_exist_ok=True)
    p=out/'licenses/THIRD_PARTY.md'
    p.write_text(p.read_text().replace('Apache-2.0 notice is retained in the project vendor directory','[NIST license statement and bundled HDF5 notices](h5wasm-0.11.1.txt)')+
        '\n## Independent Z4c run\n\nGWLab evolved its own binary initial data with [AthenaK](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2). Data shown are a reduced short-window experiment. No SXS metric or private attachments are included. Original rights and distribution restrictions for the supplied solar-system component remain in force.\n')
    s=out/'sources/SOURCES.json'
    doc=json.loads(s.read_bytes())
    for key,asset,url,method in [
            ('Preview-H1-L1','lab/strain.json','https://gwosc.org/eventapi/html/GWTC-1-confident/GW150914/v3/','Unshifted Welch-whitened samples from the two detector timelines, matching the GW150914 viewer'),
            ('Preview-Taiji','tdi/orbit.bin','https://github.com/TriangleDataCenter/Triangle-Simulator/tree/e6c7d0d6caa29232139d8b8a6947c211f6a676d7','Daily directed one-way light times at t = day * 86400 s + 1536 s computed from the same moving-arm ephemeris as the TDI viewer')]:
        doc['sources'].append(dict(id=key,path=asset,url=url,kind=method,sha256=hashlib.sha256((out/asset).read_bytes()).hexdigest()))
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
        dict(id='gallery',kind='Twelve captures of running GWLab scenes',path='gallery/')])
    with p.open('a',encoding='utf-8') as fp:
        fp.write('\n## AthenaK CCE waveforms\n\nRadice, Gamba, Zhu & Rashti, [CQG 42, 185003](https://doi.org/10.1088/1361-6382/adfffa). N128 and N192 resampled strain, [CC0](AthenaK-CCE-CC0.txt). [SpECTRE](https://doi.org/10.5281/zenodo.16906840) and [scri](https://doi.org/10.5281/zenodo.4041972).\n')
    few=next(dep for dep in doc['sources'] if dep['id']=='FEW-EMRI')
    if hashlib.sha256((out/few['path']).read_bytes()).hexdigest()!=few['sha256']:
        raise ValueError('FEW data hash mismatch')
    with p.open('a',encoding='utf-8') as fp:
        fp.write('\n## FEW and SXS data\n\n[FEW V2](https://doi.org/10.5281/zenodo.15624459) flux table, [MIT](../emri/FEW-LICENSE.txt). [SXS:BBH:0305 v1](https://doi.org/10.5281/zenodo.1215528), Kidder et al., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). GWLab resampled horizons at seven levels and computed coordinate phase and area differences. [Provenance](../sources/).\n')
    for name,asset,checksum,url,kind,method in [
        ('FEW-Kerr','kerr-flux.bin','3f95b27436320e0a017a33a87e5f807a37caf658bff70803be7b5b0089f02443','https://doi.org/10.5281/zenodo.15624459','Kerr eccentric equatorial fluxes from FEW V2','https://github.com/BlackHolePerturbationToolkit/FastEMRIWaveforms'),
        ('Teukolsky','teukolsky.json','6005442b344d3c46e1f30921e7087d4721e0101fc0c1b9e12887e4589e145b95','https://doi.org/10.5281/zenodo.18317623','Reference snapshot from pybhpt 1.1.1','https://pybhpt.readthedocs.io/en/latest/notebooks/waveform.html')]:
        path='emri/'+asset
        if hashlib.sha256((out/path).read_bytes()).hexdigest()!=checksum:
            raise ValueError('Incorrect EMRI asset: '+asset)
        data=dict(id=name,kind=kind,path=path,sha256=checksum,url=url,method=method)
        if name=='FEW-Kerr':
            data.update(license='MIT',notice='emri/FEW-LICENSE.txt',input='KerrEccEqFluxData.h5',inputSHA256='db332e617223a650eb9f890c610e928afd095edea1454b544ad06651c03a5014')
        doc['sources'].append(data)
    doc['sources'].extend([
        dict(id='NR28',kind='30 M pilot and short restart replays',url='https://github.com/iphysresearch/gwlab/tree/main/nr/run28',audit='components/nr/evidence/run28.json'),
        dict(id='TDI-control',kind='Clock sidebands and small-signal phase locking',url='https://arxiv.org/abs/2005.02430',plan='https://lisa-simulation.pages.in2p3.fr/frequency-plan/latest/locks.html',path='tdi/instrument.html'),
        dict(id='OPUS-MT',kind='Offline draft translation of workspace strings, Argos zh-en 1.9',url='https://aclanthology.org/2020.eamt-1.61/',model='https://argos-net.com/v1/translate-zh_en-1_9.argosmodel',license='CC BY 4.0')])
    with p.open('a',encoding='utf-8') as fp:
        fp.write('\n## NR28\n\nFEW V2 Kerr fluxes follow the FEW terms above. Reference modes were computed with [pybhpt](https://doi.org/10.5281/zenodo.18317623). [Model boundaries](../sources/#emri). English workspace copy includes edited offline drafts from Argos zh-en 1.9, based on [OPUS-MT, Tiedemann and Thottingal (2020)](https://aclanthology.org/2020.eamt-1.61/), original model [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).\n')
    results=base/'nr/run29/results.json'
    record=json.loads(results.read_bytes())
    if (record.get('schema')!='gwlab-nr29/1' or record.get('preview',True)
            or record['tEnd']!=record['frames'][-1]['t']
            or {test['label'] for test in record['runs']}!={'same','change','split','serial','long'}):
        raise ValueError('Incomplete MPI comparison')
    shutil.copyfile(results,out/'nr/results.json')
    doc['sources'].append(dict(id='NR29',kind='Single-node MPI continuation and decomposition checks',
        url='https://github.com/iphysresearch/gwlab/tree/main/nr/run29',
        engine='https://arxiv.org/abs/2409.10383',path='nr/results.json',
        sha256=hashlib.sha256(results.read_bytes()).hexdigest()))
    validation=json.loads((out/'emri/validation.json').read_bytes())
    for name,digest in [
        ('fine','711ef4f5b17ba4c0c74d6905f97aa5072654aac4d0a2c375fc91fac1ba15abf4'),
        ('extended','12a78afe637d8059ed390d624aae3882c2f460bb14ef6067a72d56e9de4183a0')]:
        grid=validation[name]
        asset='emri/'+grid['file']
        if (grid['sha256']!=digest or hashlib.sha256((out/asset).read_bytes()).hexdigest()!=digest
                or not grid['results'] or grid['worst']!=max(case['worst'] for case in grid['results'])):
            raise ValueError('Invalid Kerr grid or checks: '+name)
        doc['sources'].append(dict(id='Kerr-modes-'+name,kind=validation['model'],path=asset,
            domain=grid['domain'],sha256=digest,audit='emri/validation.json',generator='emri/teukolsky_modes.py',
            url=validation['references'][0],method=validation['references'][1],reproduce=validation['reproduce']))
    with p.open('a',encoding='utf-8') as fp:
        fp.write("""
## NR29

[Single-node AthenaK MPI tests](../nr/results.json) report a continuation and restart checks by domain decomposition. [Replication scripts](https://github.com/iphysresearch/gwlab/tree/main/nr/run29) include the cluster preparation steps.

[pybhpt 1.1.1](https://doi.org/10.5281/zenodo.18317623) was used offline to generate the finite-order equatorial Kerr mode tables. [Methods, domains and independent comparisons](../emri/validation.json). [Reproduction](https://github.com/iphysresearch/gwlab/blob/main/tests/emri-grid-report.py). The mode generator requires a separate local installation of pybhpt.
""")
    mpi30=base/'nr/run30/results.json'
    if hashlib.sha256((out/'emri/inclined-validation.json').read_bytes()).hexdigest()!='94d15aa3e6ea0abc1fba079e5d00a65ab242fc68414557c872006ba4551f3b7d':
        raise ValueError('Inclined mode check record has changed')
    new=json.loads(mpi30.read_bytes())
    if (new['schema']!='gwlab-nr30/1' or new['preview'] or
            new['oldSHA256']!=hashlib.sha256(results.read_bytes()).hexdigest() or
            new['patchSHA256']!=hashlib.sha256((mpi30.parent/'patch.py').read_bytes()).hexdigest() or
            not new['tests'] or new['frames'][0]!=record['frames'][-1]):
        raise ValueError('NR30 replay or continuation does not match the supplied inputs')
    shutil.copyfile(mpi30,out/'nr/mpi30.json')
    doc['sources'].append(dict(id='NR30',kind='Single-host MPI replays, TCP probe and six-rank continuation',
        url='https://github.com/iphysresearch/gwlab/tree/main/nr/run30',
        engine='https://arxiv.org/abs/2409.10383',path='nr/mpi30.json',
        sha256=hashlib.sha256(mpi30.read_bytes()).hexdigest()))
    for name,digest in [('pro','e129c7a4b3e7668c701a0e230d84dfc0c8db77b2bb886ca192db7812773dccf6'),
                        ('retro','d8ef76689c678c1eec7b5835a2a3ffb35b42bbd545ceda47d7d9caea05c8cef4')]:
        asset='emri/inclined-'+name+'.json'
        if hashlib.sha256((out/asset).read_bytes()).hexdigest()!=digest:
            raise ValueError('Inclined Kerr mode data mismatch: '+name)
        doc['sources'].append(dict(id='Inclined-Kerr-'+name,kind='Adiabatic three-frequency Kerr trajectory and truncated Teukolsky modes',
            url='https://arxiv.org/abs/gr-qc/0509101',engine='https://doi.org/10.5281/zenodo.18317623',
            path=asset,sha256=digest,audit='emri/inclined-validation.json',generator='emri/kerr_inclined.py'))
    with p.open('a',encoding='utf-8') as fp:
        fp.write("""
## NR30

[Single-host MPI restart checks](../nr/mpi30.json) and [reproduction scripts](https://github.com/iphysresearch/gwlab/tree/main/nr/run30).
[Inclined Kerr inspirals](../emri/inclined.html) use local [pybhpt](https://doi.org/10.5281/zenodo.18317623) calculations.
See [Drasco and Hughes](https://arxiv.org/abs/gr-qc/0509101) for the generic-orbit frequency-domain formalism and [validation](../emri/inclined-validation.json) for the tested domain.
""")
    # New checks are published with their exact input provenance. A source
    # checkout contains the derived data, so Pages needs no physics packages.
    study=base/'nr/run31/results.json'
    if hashlib.sha256(study.read_bytes()).hexdigest()!='772d0e5522bc2ee442135db75650032ad9c831742828cbc651628488d6c8f187':
        raise ValueError('NR31 study data checksum mismatch')
    proof=json.loads(study.read_bytes())
    if proof['schema']!='gwlab-nr31/1' or proof['preview'] or not proof['local']['rows']:
        raise ValueError('Invalid NR31 study')
    shutil.copyfile(study,out/'nr/results31.json')
    for name,url,license in [
            ('CCE',proof['cce']['source'],'CC0-1.0'),
            ('SXS','https://doi.org/'+proof['sxs']['doi'],'CC-BY-4.0'),
            ('local','https://github.com/iphysresearch/gwlab/tree/nr31/nr/run31','GWLab numerical experiment')]:
        doc['sources'].append(dict(id='NR31-'+name,path='nr/results31.json',
            sha256=hashlib.sha256(study.read_bytes()).hexdigest(),url=url,license=license,
            credit='Kidder et al., SXS:BBH:0305 v1' if name=='SXS' else 'AthenaK Z4c',
            method='https://github.com/iphysresearch/gwlab/tree/nr31/nr/run31'))
    phase=out/'emri/phase31.json'
    if hashlib.sha256(phase.read_bytes()).hexdigest()!='2faee31cfb4fd620e175a6f69cb26797498abaad567197908cde6fd1202ce6b0':
        raise ValueError('NR31 phase data checksum mismatch')
    doc['sources'].append(dict(id='EMRI-phase31',kind='Independent orbital evolution and phase tests with a shared modal solver',
        path='emri/phase31.json',sha256=hashlib.sha256(phase.read_bytes()).hexdigest(),
        url='https://github.com/BlackHolePerturbationToolkit/KerrGeoPy',solver='https://doi.org/10.5281/zenodo.18317623',
        script='https://github.com/iphysresearch/gwlab/blob/nr31/tests/emri-phase31.py'))
    with p.open('a',encoding='utf-8') as fp:
        fp.write("""
## NR31

[Convergence archive](../nr/results31.json). The waveform comparison uses public [AthenaK CCE data](https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/data), CC0. The remnant comparison gives common-interval time averages and adjacent-level differences derived from [Kidder et al., SXS:BBH:0305 v1](https://doi.org/10.5281/zenodo.1215528) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The three local Z4c runs used separate initial data.

[Phase checks](../emri/phase31.json) used [KerrGeoPy](https://github.com/BlackHolePerturbationToolkit/KerrGeoPy) and pybhpt offline. The [workspace](../lab/) uses the same released GWOSC data and Triangle Simulator ephemeris as the detector experiments. Details and provenance are on the [sources page](../sources/).
""")
    doc['release']='v3.6'
    def cite3(name,path,kind,url,**details):
        doc['sources'].append(dict(id=name,path=path,kind=kind,url=url,
            sha256=hashlib.sha256((out/path).read_bytes()).hexdigest(),**details))
    cite3('Space-network','network/model.mjs','Analytic Taiji, LISA and TianQin signal response',
          'https://arxiv.org/abs/2212.05967',references=['https://arxiv.org/abs/'+n for n in
          ['2010.00771','1803.03368','gr-qc/0209011','2103.06976']],method='network/METHODS.md')
    cite3('Space-noise','network/noise.mjs','Instrumental A/E noise and sky-averaged sensitivity',
          'https://arxiv.org/abs/1803.01944',references=['https://arxiv.org/abs/2008.05812','https://arxiv.org/abs/1803.03368'],
          method='network/NOISE.md')
    cite3('Space-forecast','network/forecast.mjs','Single and network SNR and local Fisher ellipses',
          'https://doi.org/10.1103/PhysRevD.103.103013',references=['https://arxiv.org/abs/2502.20138'],
          method='network/FORECAST.md')
    cite3('All-sky-forecast','network/science32.mjs','Galactic confusion, directional SNR, antenna and local Fisher surveys',
          'https://arxiv.org/abs/1803.01944',references=['https://arxiv.org/abs/gr-qc/0310125',
          'https://doi.org/10.1103/PhysRevD.103.103013','https://casa.nrao.edu/aips2_docs/memos/107/node5.html'],
          method='network/SCIENCE32.md')
    cite3('HYG-4.1','network/stars32.mjs','Bright stars filtered, quantized and rotated to ecliptic coordinates',
          'https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/hygdata_v41.csv',
          license='CC-BY-SA-4.0',credit='David Nash / Astronexus',
          input_sha256='d9f69fd86bbf90a4e4d52b4c5c53eacfa6dfc0bfdef85bfd94f095e0bebe4ebd')
    cite3('GWTC-1-timing','events/timing-background.json','Off-event timing comparisons for the 13 GWOSC strain streams',
          'https://gwosc.org/GWTC-1/',references=['https://arxiv.org/abs/1908.11170','https://arxiv.org/abs/1709.09660'],
          license='CC-BY-4.0',credit='GWOSC, LIGO Scientific Collaboration and Virgo Collaboration',method='events/METHODS.md')
    cite3('Galactic-binaries','network/population33.mjs','EM binaries and selected COSMIC CEb60 systems. Weak-source angular cubature.',
        'https://doi.org/10.5281/zenodo.13872540',license='CC-BY-4.0',
        references=['https://doi.org/10.3847/1538-4357/ad2068','https://arxiv.org/abs/1103.2354','https://arxiv.org/abs/2409.15230'],
        input_sha256='20fbd16742cca34b1b5cffd403e10a5f7ba2621b4ad35c3629e496becf9f8a62',
        credit='Delfavero et al. (2024), Kupfer et al. (2024), Kilic et al. (2011)',method='network/population33.md')
    cite3('Galactic-covariance','network/covariance33.mjs','Anisotropic six-channel Galactic covariance and cumulative localization',
        'https://arxiv.org/abs/2609.16477',references=['https://arxiv.org/abs/'+n for n in
        ['1803.01944','gr-qc/0504112','2009.03476']],method='network/COVARIANCE33.md')
    cite3('Galactic-foreground-34','network/evolution34-data.mjs','Frequency and subtraction-dependent CEb60 sky templates',
        'https://doi.org/10.5281/zenodo.13872540',license='CC-BY-4.0',credit='Delfavero et al. (2024)',
        references=['https://arxiv.org/abs/1803.01944'],method='network/evolution34.md')
    cite3('Galactic-global-36','network/global-model.mjs','Four narrow windows and a shared Galactic foreground power law',
        'https://arxiv.org/abs/2301.03673',references=['https://arxiv.org/abs/2103.09391'],method='network/global.md')
    cite3('Mixture-36','network/inference-model.mjs','All-sky trans-dimensional MCMC on six complex simulated channels',
        'https://arxiv.org/abs/2004.08464',references=['https://arxiv.org/abs/cond-mat/9512035'],method='network/inference.md')
    cite3('Challenges-36','network/challenge-model.mjs','Synthetic example and local MLDC, LDC and TDCII time-series reader',
        'https://arxiv.org/abs/gr-qc/0609106',references=['https://lisa-ldc.lal.in2p3.fr/challenge2b',
        'https://github.com/TriangleDataCenter/Taiji-Data-Challenge-II-Docs-Links','https://zenodo.org/records/17538642'],method='network/challenge.md')
    injection=json.loads((out/'events/selection36.json').read_bytes())
    if injection['retained']!=289620 or injection['inDomain']!=127472:
        raise ValueError('Unexpected BBH injection table')
    cite3('LVK-injections-36','events/selection36.json','Binned search-injection weights for selection effects',
        injection['source'],input_sha256=injection['sha256'],license='CC-BY-4.0',method='events/selection.md')
    cite3('Selection-36','events/selection-model.mjs','Mass-spectrum illustration conditioned on detection',
        'https://arxiv.org/abs/1903.08008',references=[injection['source']],method='events/selection.md')
    cite3('Galactic-blind-35','network/blind-model.mjs','Narrow-band multi-source search with residual foreground re-estimation',
        'https://arxiv.org/abs/2103.09391',references=['https://arxiv.org/abs/2004.08464'],method='network/blind.md')
    cite3('Joint-frequency-sky-35','network/joint-model.mjs','Frequency and sky inference on simulated A/E channels with injection tests',
        'https://arxiv.org/abs/2004.08464',references=['https://arxiv.org/abs/1409.7215','https://arxiv.org/abs/gr-qc/0703086'],method='network/joint.md')
    cite3('Galactic-subtraction-34','network/subtract-model.mjs','Iterative narrow-band search with refitting',
        'https://arxiv.org/abs/2103.09391',method='network/subtract.md')
    cite3('Bayesian-sky-34','network/bayes-model.mjs','Simulated fixed-frequency sky posterior and projected Fisher matrix',
        'https://arxiv.org/abs/2004.08464',references=['https://arxiv.org/abs/gr-qc/0703086'],method='network/BAYES34.md')
    cite3('GWTC-3-population-35','events/populations-model.mjs','ECDF comparisons, filters and histograms for 90 detected events',
        'https://arxiv.org/abs/2111.03606',references=['https://doi.org/10.5281/zenodo.6477076','https://doi.org/10.5281/zenodo.5546680'],
        method='events/GWTC3.md')
    gwtc=json.loads((out/'events/gwtc3.json').read_bytes())
    if gwtc['schema']!='gwlab.gwtc3/1' or len(gwtc['events'])!=90:
        raise ValueError('Incomplete GWTC-3 catalog')
    records={}
    for event in gwtc['events']:
        for kind,suffix in [('pe','-pe.json'),('strain','.json')]:
            if kind=='strain' and event.get(kind) and event[kind].get('legacy'):
                data=(out/'events'/(event['name']+suffix)).read_bytes()
                if hashlib.sha256(data).hexdigest()!=event[kind]['sha256']:
                    raise ValueError('GWTC-1 record mismatch')
                continue
            if event.get(kind):
                records[event['name']+suffix]=event[kind]['sha256']
    actual={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (out/'events/records').glob('*.json')}
    if (len(records)!=89+35 or sum(bool(e.get('strain')) for e in gwtc['events'])!=40
        or sum(len(e['strain']['files']) for e in gwtc['events'] if e.get('strain'))!=74
        or sum(bool(e.get('pe')) for e in gwtc['events'])!=89 or records!=actual):
        raise ValueError('Missing or modified GWTC-3 records')
    cite3('GWTC-3','events/gwtc3.json','O1–O3 catalog, 89 projected posteriors and 74 strain records from 40 events',
        'https://gwosc.org/GWTC-3/',references=['https://doi.org/10.7935/b024-1886','https://arxiv.org/abs/2111.03606',
        'https://doi.org/10.5281/zenodo.6513631','https://doi.org/10.5281/zenodo.5546663'],
        license='CC-BY-4.0',credit='GWOSC and the LIGO, Virgo and KAGRA collaborations',method='events/GWTC3.md',
        records='events/records/',index=gwtc['sources'])
    catalog=json.loads((out/'events/catalog.json').read_bytes())
    if catalog['schema']!='gwlab.events/1' or len(catalog['events'])!=5 or sum(len(e['files']) for e in catalog['events'])!=13:
        raise ValueError('Incomplete GWOSC comparison set')
    cite3('GWTC-1-grid','events/catalog.json','GWTC-1 strain sources and acquisition metadata',catalog['catalog'],license='CC-BY-4.0')
    for event in catalog['events']:
        cite3('GWOSC-'+event['key'],'events/'+event['name']+'.json','Derived 4096 Hz strain windows, spectra and diagnostics',
            event['catalog'],license='CC-BY-4.0',credit='GWOSC, LIGO Scientific Collaboration and Virgo Collaboration',
            method='events/METHODS.md',originals=event['files'])
    with p.open('a',encoding='utf-8') as fp:
        fp.write("""
## GWLab v3.6

[Four-band fits](../network/global.md) and [mixture MCMC](../network/inference.md) use synthetic observations and the Galactic covariance model documented below. See [Littenberg et al.](https://arxiv.org/abs/2004.08464) and [GLASS](https://arxiv.org/abs/2301.03673). The [challenge reader](../network/challenge.md) ships a synthetic demonstration only. Users provide MLDC, LDC or TDCII files under the corresponding access terms.

[Selection weights](../events/selection.md) are an adaptation of [LVK GWTC-3 population injections](https://doi.org/10.5281/zenodo.5636816), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), filtered and binned for a restricted binary black hole model. [Strain provenance](../events/GWTC3.md) lists the added GWOSC windows and data-quality limits.

## GWLab v3.5

[Blind binary search](../network/blind.md) and [frequency and sky inference](../network/joint.md) use simulations. See [Galactic binary inference](https://arxiv.org/abs/2004.08464), [iterative subtraction](https://arxiv.org/abs/2103.09391), and [injection tests](https://arxiv.org/abs/1409.7215). The [GWTC-3 event explorer](../events/GWTC3.md) identifies the source, data product and processing of each included record.

## GWLab v3.4

[Frequency-dependent weights](../network/evolution34.md) adapt the CC BY 4.0 COSMIC data below. [Iterative subtraction](../network/subtract.md) and [Bayesian sky inference](../network/BAYES34.md) simulate controlled experiments. The [population explorer](../events/populations.html) covers detected events. Its [strain records](../events/GWTC3.md) include CC BY 4.0 [LVK O3a](https://doi.org/10.5281/zenodo.6477076) and [O3b](https://doi.org/10.5281/zenodo.5546680) BayesWave data.

[Galactic binaries](../network/galaxy.html) includes [Delfavero et al.](https://doi.org/10.5281/zenodo.13872540) synthetic binaries and [Kupfer et al.](https://doi.org/10.3847/1538-4357/ad2068) EM measurements under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Sample cuts, coordinate conversion and angular compression](../network/population33.md) · [Time-dependent cross-spectra and localization](../network/COVARIANCE33.md).

[GWTC-3](../events/gwtc3.html) uses public LIGO, Virgo and KAGRA data from [GWOSC](https://gwosc.org/GWTC-3/), [GWTC-2.1](https://doi.org/10.5281/zenodo.6513631) and [GWTC-3](https://doi.org/10.5281/zenodo.5546663) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Projected posteriors, time-series processing and data quality](../events/GWTC3.md) · [File provenance](../events/gwtc3.json).

[All-sky maps](../network/sky.html) show predictions for three source models. [Methods and citations](../network/SCIENCE32.md). The [star table](../network/stars32.mjs) is adapted from [HYG v4.1](https://github.com/astronexus/HYG-Database/tree/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg) by David Nash / Astronexus. The filtered, rotated, quantized table is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

[Event comparisons](../events/) use derived [GWTC-1](https://gwosc.org/GWTC-1/) data from GWOSC, the LIGO Scientific Collaboration and Virgo Collaboration under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Processing and attribution](../events/METHODS.md) · [Originals and checksums](../events/catalog.json).

[Space detector network](../network/) uses analytic trajectories and a simulated monochromatic source. [Moving-arm model](../network/METHODS.md) · [Instrument noise](../network/NOISE.md) · [SNR and Fisher forecasts](../network/FORECAST.md).
""")
    dump(s,doc)
    subprocess.run([sys.executable,str(base/'manifest20.py'),str(out)],check=True)
    release=json.loads((out/'RELEASE.json').read_bytes())
    dump(out/'ROLLBACK.json',dict(schema='gwlab.rollback.v2',current=dict(version='v3.6',manifest_sha256=release['manifest']['sha256']),
        previous=dict(commit='bb993243b90880e36e3c0274fea43f5e5488fd1d',path='https://github.com/iphysresearch/gwlab/tree/v3.5'),
        original='https://github.com/iphysresearch/iphysresearch.github.io/tree/eaa39b12d5cf9650435b33c86258e01072b11881/gwlab'))
