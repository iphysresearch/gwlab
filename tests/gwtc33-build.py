"""Rebuild the GWTC-3 explorer from public files. See static/events/GWTC3.md."""
from argparse import ArgumentParser
from fractions import Fraction
from hashlib import sha256, md5
from pathlib import Path
import json
import runpy
import numpy as np
import h5py

KEYS = ['mass_1_source', 'mass_2_source', 'chirp_mass_source', 'chi_eff',
        'luminosity_distance', 'network_matched_filter_snr', 'redshift']
PE_FIELDS = KEYS[:5]
PAIRS = [(0,1),(2,3),(4,2)]
ZENODO = {'2.1': '6513631', '3': '5546663'}
PORTAL = 'https://gwosc.org/eventapi/json/'
TARGETS = ['GW200112_155838','GW200224_222234','GW200311_115853','GW200115_042309','GW191204_171526','GW200129_065458']


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def dump(file, row):
    file.write_text(json.dumps(row,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n', encoding='utf-8')


def joint(x,y):
    """Equal-area cells on linear axes. Preserve full tails and ties."""
    n=max(6,min(38,int(np.sqrt(len(x)/12))))
    counts, xe, ye = np.histogram2d(x,y,bins=n)
    assert int(counts.sum())==len(x)
    return dict(n=n,bounds=[xe[0],xe[-1],ye[0],ye[-1]],counts=counts.T.astype(int).ravel().tolist())


def posterior(name, archive, manifest):
    patt='*-'+name+('_*' if len(name)==8 else '')+'_PEDataRelease_mixed_cosmo.h5'
    paths=list(archive.glob(patt))
    assert len(paths)==1,(patt,paths)
    path=paths[0]
    ref=manifest[path.name]
    assert path.stat().st_size==ref['size'],path
    # Match the public archive checksum and retain a SHA-256 digest as well.
    h=sha256()
    m=md5(usedforsecurity=False)
    with path.open('rb') as f:
        for block in iter(lambda:f.read(1048576),b''):
            h.update(block)
            m.update(block)
    assert ref['checksum']=='md5:'+m.hexdigest(),path.name
    label='C01:IMRPhenomPv2_NRTidal:HighSpin' if name.startswith('GW190425') else 'C01:Mixed'
    with h5py.File(path) as f:
        post=f[label+'/posterior_samples']
        items=post.fields(PE_FIELDS)[:]
    cols=[items[k] for k in PE_FIELDS]
    assert np.isfinite(cols).all() and len(items)>0 and np.all(cols[0]>=cols[1])
    return dict(file=path.name,sha256=h.hexdigest(),label=label,count=len(items),
                q=np.quantile(np.array(cols),[.05,.5,.95],axis=1).T.tolist(),
                pairs=[joint(cols[i],cols[j]) for i,j in PAIRS])


def strain(e,raw,out,extract):
    name=e['name']
    key=e['key']
    record=json.loads((raw/(key+'.json')).read_bytes())['events'][key]
    assert str(record['GPS'])==e['gps']
    streams={};sources={}
    starts=set()
    for entry in record['strain']:
        if (entry['format'],entry['sampling_rate'],entry['duration'])!=('hdf5',4096,32):
            continue
        site,url=entry['detector'],entry['url']
        path=raw/url.split('/')[-1]
        assert url.startswith(e['url']+'/')
        if not path.exists():
            raise FileNotFoundError(path)
        with h5py.File(path) as f:
            start=int(f['meta/GPSstart'][()])
            starts.add(start)
            dq=f['quality/simple/DQmask'][:]
            labels=list(f['quality/simple/DQShortnames'][:])
            rejected=any(not np.all(dq & (1<<labels.index(k))) for k in (b'DATA',b'CBC_CAT1',b'CBC_CAT2'))
        src=sources[site]=dict(url=url,sha256=digest(path))
        if rejected:
            src['excluded']='DQ'
            continue
        zero=round((Fraction(e['gps'])-start)*4096)
        assert 15*4096<=zero<=17*4096
        streams[site]=extract(path,site,start,zero,src)
    assert len(starts)==1 and streams
    record=out/'records'/(name+'.json')
    dump(record,dict(key=key,streams=streams))
    return dict(key=key,name=name,start=starts.pop(),zero=zero,gps=e['gps'],
                files={key:sources[key] for key in streams},
                omitted={key:v for key,v in sources.items() if key not in streams},sha256=digest(record))


def main():
    parser=ArgumentParser()
    parser.add_argument('raw',type=Path,help='GWOSC tables, event records, strain and Zenodo record metadata')
    parser.add_argument('pe21',type=Path)
    parser.add_argument('pe3',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--strain',nargs='*',choices=TARGETS,default=[])
    a=parser.parse_args()
    out=a.out
    out.mkdir(exist_ok=True,parents=True)
    (out/'records').mkdir(exist_ok=True)
    extract=runpy.run_path(str(Path(__file__).with_name('events3-build.py')))['extract']
    sources={}
    archive={'2.1':a.pe21,'3':a.pe3}
    all_events=[]
    for release in ['1','2.1','3']:
        slug='GWTC-'+release+'-confident'
        table=a.raw/(slug+'.json')
        source=sources[release]=dict(url=PORTAL+slug+'/',sha256=digest(table))
        if release in ZENODO:
            doi='10.5281/zenodo.'+ZENODO[release]
            z=json.loads((a.raw/(ZENODO[release]+'.json')).read_bytes())
            assert z['doi']==doi and z['metadata']['license']['id']=='cc-by-4.0'
            source['posterior']='https://doi.org/'+doi
            manifest={r['key']:r for r in z['files']}
        for key,v in json.loads(table.read_bytes())['events'].items():
            name=v['commonName']
            if release=='1' and name!='GW170817':
                continue
            assert key.startswith(name) and key.endswith('-v'+str(v['version'])) and v['jsonurl'].startswith(source['url'])
            run='O3b' if release=='3' else ('O3a' if name.startswith('GW19') else ('O1' if name.startswith('GW15') else 'O2'))
            fields=[[v[k+suffix] for suffix in ('','_lower','_upper')] for k in KEYS]
            event=dict(name=name,key=key,run=run,release=release,url=v['jsonurl'],
                       gps=str(v['GPS']),fields=fields,pastro=v['p_astro'])
            if release in ZENODO:
                pe=posterior(key.split('-')[0],archive[release],manifest)
                file=out/'records'/(name+'-pe.json')
                dump(file,pe)
                event['pe']=dict(count=pe['count'],sha256=digest(file),input=pe['sha256'],file=pe['file'],label=pe['label'])
            if name in a.strain:
                event['strain']=strain(event,a.raw,out,extract)
            all_events.append(event)
            print(run,key,'posterior',event.get('pe',{}).get('count'),','.join(event.get('strain',{}).get('files',{})),flush=True)
    all_events.sort(key=lambda r:float(r['gps']))
    assert len(set(x['name'] for x in all_events))==len(all_events)==90
    assert [sum(x['run']==run for x in all_events) for run in ('O1','O2','O3a','O3b')]==[3,8,44,35]
    dump(out/'gwtc3.json',dict(schema='gwlab.gwtc3/1',sources=sources,
         license='https://creativecommons.org/licenses/by/4.0/',fields=KEYS,pairs=PAIRS,events=all_events))


if __name__=='__main__':
    main()
