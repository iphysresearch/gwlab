"""Make short-baseline Pearson correlation controls from the pinned 32 s records."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import runpy
from types import FunctionType
import numpy as np

core = runpy.run_path(str(Path(__file__).with_name('events3-build.py')))
FS = core['FS']
# Geocentric coordinates in metres, LALDetectors.h (LALSuite 7.26).
coords = dict(H1=(-2161414.92636,-3834695.17889,4600350.22664),
              L1=(-74276.0447238,-5496283.71971,3224257.01744),
              V1=(4546374.099,842989.697626,4378576.96241))
pairs = [('H1','L1'), ('H1','V1'), ('L1','V1')]
bins = [n * FS // 4 + FS // 4 for start in (2,19) for n in range(4*start,4*(start+11),2)]
widths = [410,820,1228]  # symmetric sample counts near 100, 200 and 300 ms
assert len(bins) == 44

def correlation(x,y,center,n,m):
    first = center - n//2
    a = x[first:first+n]
    b = np.lib.stride_tricks.sliding_window_view(y[first-m:first+n+m],n)
    a = a - a.mean()
    b = b - b.mean(axis=1,keepdims=True)
    return np.einsum('ij,j->i',b,a) / (np.linalg.norm(a)*np.linalg.norm(b,axis=1))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('catalog',type=Path)
    parser.add_argument('losc',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--samples',type=Path,default=Path('static/events'))
    parser.add_argument('--verify',type=Path)
    args = parser.parse_args()
    metadata = json.loads((args.samples/'catalog.json').read_bytes())
    data = {'schema':'gwlab.events.timing/1','fs':FS,'samples':widths,'centers':bins,'vertices':coords,'records':{}}
    for event in metadata['events']:
        name = event['name']
        series = {}
        wire = args.samples/(name+'.json')
        assert core['digest'](wire)==event['sha256']
        published = json.loads(wire.read_bytes())['streams']
        for key,src in event['files'].items():
            path = (args.losc if name=='GW150914' else args.catalog)/src['url'].split('/')[-1]
            assert core['digest'](path)==src['sha256']
            quality = {}
            # Re-use v3.0 checks, PSD, bandpass and scale, retaining all samples.
            base=core['extract']
            settings=dict(base.__globals__, BEFORE=event['zero'], AFTER=core['N']-event['zero']-1)
            extract=FunctionType(base.__code__,settings)
            stream=extract(path,key,event['start'],event['zero'],quality)
            assert all(src[k]==v for k,v in quality.items())
            series[key]=np.array(stream['white'])
            i=event['zero']-metadata['before']
            np.testing.assert_allclose(series[key][i:i+5121],published[key]['white'],atol=0,rtol=2e-6)
        record=data['records'][name]={'sha256':event['sha256'],'pairs':{}}
        for a,b in pairs:
            if b not in series:continue
            maxlag=math.floor(math.dist(coords[a],coords[b])*FS/299792458)
            controls=record['pairs'][a+b]={}
            for n in widths:
                trials = np.array([correlation(series[a],series[b],center,n,maxlag) for center in bins])
                q = np.quantile(trials,[.025,.975],axis=0,method='linear')
                peaks = np.max(np.abs(trials),axis=1)
                med,hi=np.quantile(peaks,[.5,.95],method='linear')
                obs=correlation(series[a],series[b],event['zero'],n,maxlag)
                peak=int(np.argmax(np.abs(obs)))
                controls[n]=dict(low=core['wire'](q[0]),high=core['wire'](q[1]),
                                 median=float(med),p95=float(hi),maxima=core['wire'](peaks),
                                 check=[peak-maxlag,float(obs[peak])])
                if n==820:
                    print(name,a,b,'peak',peak-maxlag,'lag(ms)',round((peak-maxlag)*1000/FS,3),
                          'r',round(obs[peak],3),'background',round(med,3),round(hi,3))
    core['dump'](args.out,data)
    if args.verify:
        assert args.out.read_bytes()==args.verify.read_bytes()
    print('13 stream inputs checked.',args.out.stat().st_size,'bytes',hashlib.sha256(args.out.read_bytes()).hexdigest())
if __name__=='__main__':
    main()
