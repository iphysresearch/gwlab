"""Add public LIGO strain from BayesWave frame releases to gwtc33-build.py output."""
from argparse import ArgumentParser
from fractions import Fraction
from hashlib import sha256,md5
from pathlib import Path
import json,runpy,re,html
import lal,lalframe
import numpy as np
from scipy.signal import resample_poly

condition=runpy.run_path(str(Path(__file__).with_name('events3-build.py')))['condition']
dump=runpy.run_path(str(Path(__file__).with_name('gwtc33-build.py')))['dump']
ids={'O3a':'6477076','O3b':'5546680'}
# Named in the release notes, with a unique event epoch inside the corresponding frame.
expected={'GW190425':'L','GW190503_185404':'L','GW190513_205428':'L','GW190514_065416':'L',
          'GW190701_203306':'L','GW190924_021846':'L','GW191109_010717':'HL','GW191113_071753':'H',
          'GW191127_050227':'H','GW191219_163120':'HL','GW200115_042309':'L'}


def derive(folder,site,start,manifest):
    matches=[]
    for f in folder.glob(site[0]+'-'+site+'_*_T1700406_v4-*.gwf'):
        a,duration=map(int,f.stem.split('-')[-2:])
        if a<=start-1 and start+33<=a+duration:matches.append(f)
    assert len(matches)==1,(site,start,matches)
    path=matches[0]
    m=md5(usedforsecurity=False)
    h=sha256()
    with path.open('rb') as fh:
        for block in iter(lambda:fh.read(4*1024*1024),b''):
            m.update(block)
            h.update(block)
    ref=manifest[path.name]
    assert ref['checksum']=='md5:'+m.hexdigest() and ref['size']==path.stat().st_size,path
    base=site+':DCS-CALIB_STRAIN_CLEAN_SUB60HZ_C01'
    channel=base+'_T1700406_v4'
    def read(key):
        stream=lalframe.FrStreamOpen(str(folder),path.name)
        series=lalframe.FrStreamReadREAL8TimeSeries(stream,key,lal.LIGOTimeGPS(start-1),34,0)
        assert series.epoch==lal.LIGOTimeGPS(start-1) and series.deltaT==1/16384
        samples=series.data.data.copy()
        assert len(samples)==34*16384 and np.isfinite(samples).all()
        return samples
    original=read(base)
    glitch=read(base+'_glitch')
    cleaned=read(channel)
    residual=np.max(np.abs(cleaned-(original-glitch)))/np.max(np.abs(original))
    print(path.name,float(residual),np.std(cleaned),flush=True)
    assert np.std(cleaned)>0 and residual<1.e-6
    # Odd-length symmetric anti-aliasing FIR with delay compensated by resample_poly.
    # Discard one second at each edge; the middle 32 s begin at integer GPS start.
    x=resample_poly(cleaned,1,4,window=('kaiser',8.6))[4096:-4096]
    return x,dict(file=path.name,channel=channel,sha256=h.hexdigest(),md5=m.hexdigest(),
                  rate=16384,relativeSubtractionError=residual)


def main():
    parser=ArgumentParser()
    for name in ['raw','o3a','o3b','out']:parser.add_argument(name,type=Path)
    options=parser.parse_args()
    out=options.out
    c=json.loads((out/'gwtc3.json').read_bytes())
    found=set()
    for run,id in ids.items():
        folder=options.o3a if run=='O3a' else options.o3b
        data=options.raw/(id+'.json')
        if data.exists() and data.stat().st_size:
            ref=json.loads(data.read_bytes())
            assert ref['doi']=='10.5281/zenodo.'+id and ref['metadata']['license']['id']=='cc-by-4.0'
            manifest={r['key']:r for r in ref['files']}
        else:
            text=data.with_suffix('.html').read_text()
            ref=json.loads(html.unescape(re.search("data-record='(.*?)'",text)[1]))
            assert ref['pids']['doi']['identifier']=='10.5281/zenodo.'+id
            assert ref['metadata']['rights'][0]['id']=='cc-by-4.0'
            manifest=ref['files']['entries']
        for e in c['events']:
            name=e['name']
            if e['run']!=run or name not in expected:continue
            found.add(name)
            t=Fraction(e['gps'])
            start=int(t)-16
            zero=round((t-start)*4096)
            files={}
            streams={}
            for letter in expected[name]:
                site=letter+'1'
                x,info=derive(folder,site,start,manifest)
                info['url']='https://zenodo.org/records/'+id+'/files/'+info['file']
                files[site]=info
                streams[site]=condition(x,zero)
            target=out/'records'/(name+'.json')
            dump(target,dict(key=e['key'],streams=streams))
            e['strain']=dict(key=e['key'],name=name,start=start,zero=zero,gps=e['gps'],files=files,
                            omitted={},sha256=sha256(target.read_bytes()).hexdigest(),product='BayesWave',
                            archive='https://doi.org/10.5281/zenodo.'+id)
    assert found==set(expected)
    dump(out/'gwtc3.json',c)


if __name__=='__main__':
    main()
