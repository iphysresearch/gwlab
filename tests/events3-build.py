"""Derive the public comparison from GWOSC HDF5 files. See static/events/METHODS.md."""
from pathlib import Path
from fractions import Fraction
from argparse import ArgumentParser
from hashlib import sha256
import json
import numpy as np
from scipy import signal
import h5py

FS = 4096
N = FS * 32
CATALOG = 'https://gwosc.org/eventapi/json/GWTC-1-confident/'
KEYS = ['GW150914-v3', 'GW170104-v2', 'GW170809-v1', 'GW170814-v3', 'GW170818-v1']
SITES = ['H1', 'L1', 'V1']
BEFORE = FS*3//4
AFTER = FS//2
TF_FREQS = np.arange(40, 345, 8)
REFERENCE = [slice(2*FS, 13*FS), slice(19*FS, 30*FS)]


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False,
                               separators=(',', ':'))+'\n', encoding='utf-8')


def wire(values):
    return [float(f'{v:.7g}') for v in values]


def noise_reference(x):
    """Mean Welch PSD of the two disjoint 14-second intervals."""
    blocks = [x[:14*FS], x[18*FS:]]
    estimates = [signal.welch(block, FS, window='hann', nperseg=2*FS,
                              noverlap=FS, detrend='constant', average='mean')
                 for block in blocks]
    f = estimates[0][0]
    psd = np.mean([item[1] for item in estimates], axis=0)
    assert np.all(psd > 0)
    return f, psd


def tf_reference(x):
    w = signal.windows.hann(256, sym=False)
    powers = []
    for section in REFERENCE:
        frames = np.lib.stride_tricks.sliding_window_view(x[section], 256)[::128]
        z = np.fft.rfft(w * frames, n=512, axis=1)[:, TF_FREQS // 8]
        powers.append(np.abs(z)**2)
    return np.mean(np.concatenate(powers), axis=0)


def extract(path, site, start, zero, source):
    with h5py.File(path) as f:
        h = f['strain/Strain']
        assert f['meta/Detector'][()].decode()==site and f['meta/Duration'][()]==32
        assert h.attrs['Xspacing']==1/FS and int(h.attrs['Xstart'])==start==f['meta/GPSstart'][()]
        assert h.shape==(N,) and np.isfinite(h[:]).all()
        source['dqMask'] = list(map(int,np.unique(f['quality/simple/DQmask'][:])))
        source['injMask'] = list(map(int,np.unique(f['quality/injections/Injmask'][:])))
        for key, flags in [('simple/DQ', ('DATA','CBC_CAT1','CBC_CAT2')),
                           ('injections/Inj', ('NO_CBC_HW_INJ',))]:
            names = [a.decode() for a in f['quality/'+key+'Shortnames'][:]]
            for flag in flags:
                assert np.all(f['quality/'+key+'mask'][:] & (1 << names.index(flag)))
        x = h[:]
    return condition(x,zero)


def condition(x, zero):
    """Condition a validated 32 s, 4096 Hz series. Keep its original sample clock."""
    assert x.shape==(N,) and np.isfinite(x).all() and BEFORE<=zero<N-AFTER
    freq, psd = noise_reference(x)
    f = np.fft.rfftfreq(N, 1/FS)
    # Real nonnegative transfer with cosine shoulders, no lag adjustment.
    window = (np.sin(np.pi/2 * np.clip((f-35)/10,0,1))**2 *
              np.sin(np.pi/2 * np.clip((350-f)/15,0,1))**2)
    spectrum = np.fft.rfft((x - x.mean())*signal.windows.tukey(N, 1/8)) * window
    band = np.fft.irfft(spectrum)
    white = np.fft.irfft(spectrum / np.sqrt(np.interp(f, freq, psd)*FS/2))
    norm = np.sqrt(np.mean(np.concatenate([white[s] for s in REFERENCE])**2))
    assert np.isfinite(norm) and norm>0
    white /= norm
    bounds = slice(zero-BEFORE, zero+AFTER+1)
    return dict(strain=wire(band[bounds]*1e21), white=wire(white[bounds]),
                rms=float(norm), psd=wire(psd[70:701]),
                background=wire(tf_reference(white)))


def main():
    parser = ArgumentParser()
    parser.add_argument('catalog', type=Path, help='GWTC-1 JSON and 2017 HDF5 directory')
    parser.add_argument('losc', type=Path, help='LOSC_4_V2 HDF5 directory')
    parser.add_argument('out', type=Path)
    parser.add_argument('--verify', type=Path, help='Pinned comparison directory')
    a = parser.parse_args()
    records = []
    cat = a.catalog / 'GWTC-1-confident.json'
    table = json.loads(cat.read_bytes())['events']
    a.out.mkdir(parents=True,exist_ok=True)
    for key in KEYS:
        event = table[key]
        name = event['commonName']
        epoch = Fraction(str(event['GPS']))
        if name=='GW150914':
            urls = {s:'https://gwosc.org/GW150914data/'+s[0]+'-'+s+'_LOSC_4_V2-1126259446-32.hdf5'
                    for s in SITES[:2]}
            directory = a.losc
        else:
            details = a.catalog/('GWTC-1-confident_'+key.replace('-','_')+'.json')
            data = json.loads(details.read_bytes())['events'][key]
            assert data['GPS']==event['GPS']
            urls = {x['detector']:x['url'] for x in data['strain'] if
                    x['format']=='hdf5' and x['sampling_rate']==FS and x['duration']==32}
            directory = a.catalog
        assert 'H1' in urls and 'L1' in urls
        start = int(next(iter(urls.values())).split('-')[-2])
        zero = round((epoch-start)*FS)
        assert 15*FS <= zero <= 17*FS
        streams, sources = {}, {}
        for site in SITES:
            if site not in urls:
                continue
            url = urls[site]
            raw = directory / url.split('/')[-1]
            sources[site] = dict(url=url, sha256=digest(raw))
            streams[site] = extract(raw, site, start, zero, sources[site])
        file = a.out/(name+'.json')
        dump(file,dict(key=key,streams=streams))
        records.append(dict(key=key,name=name,gps=str(event['GPS']),start=start,zero=zero,
                            snr=event['network_matched_filter_snr'],mc=[event['chirp_mass_source'+suffix]
                             for suffix in ('','_lower','_upper')],catalog=event['jsonurl'],
                            files=sources,sha256=digest(file)))
        print(name, start, zero, ','.join(streams), file.stat().st_size)
    dump(a.out/'catalog.json',dict(schema='gwlab.events/1',fs=FS,before=BEFORE,after=AFTER,
        catalog=CATALOG,sourceSha256=digest(cat),events=records,
        doi=['10.7935/82H3-HH23','10.7935/K5MW2F23'],license='https://creativecommons.org/licenses/by/4.0/'))
    if a.verify:
        source = json.loads((a.verify/'catalog.json').read_bytes())
        for orig, row in zip(source['events'],records,strict=True):
            assert row['files']==orig['files'] and row['gps']==orig['gps']
            name = row['name']+'.json'
            old, new = [json.loads((d/name).read_bytes())['streams'] for d in (a.verify,a.out)]
            for site in new:
                for k in new[site]:
                    np.testing.assert_allclose(old[site][k],new[site][k],rtol=2e-6,atol=1.e-52)
        print('All stream inputs and derived samples verified.')


if __name__ == '__main__':
    main()
