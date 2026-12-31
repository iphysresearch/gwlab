"""Add six public GWOSC records to a v3.5 events directory. See GWTC3.md."""
import sys
import json
import runpy
import hashlib
from pathlib import Path
from fractions import Fraction
import h5py
import numpy as np
from scipy import signal

if not __debug__:
    raise RuntimeError('Checks require assertions')
here = Path(__file__).resolve().parent
base = runpy.run_path(str(here / 'events3-build.py'))
dump, digest = base['dump'], base['digest']
raw, out = map(Path, sys.argv[1:3])
catalog = json.loads((out / 'gwtc3.json').read_text())
events = {e['name']: e for e in catalog['events']}
fs = base['FS']
sources = {}
# Older GWpy extracts have asymmetric science coverage. Retain the complete
# event window outside the 1-second taper, about 3 s from the Welch region.
def long_series(path, offset, e, files):
    with h5py.File(path) as f:
        h = f['Strain']
        assert h.attrs['dx'] == 1/fs and h.shape == (1032*fs,)
        x0 = float(h.attrs['x0'])
        data = np.array(h[offset*fs:(offset+32)*fs], dtype='<f8')
    src = dict(url='https://gwosc.org/archive/'+e['run']+'/', file=path.name,
               x0=x0, offset=offset, sha256=hashlib.sha256(data.tobytes()).hexdigest())
    assert np.isfinite(data).all()
    site = path.name.split('-')[1][:2]
    files[site] = src
    return data, x0+offset

# As in events3-build.py, with one reference and 1 s edges.
FS, N, BEFORE, AFTER, TF_FREQS, wire = (base[k] for k in ('FS','N','BEFORE','AFTER','TF_FREQS','wire'))

def tf_reference(x, section):
    w = signal.windows.hann(256, sym=False)
    frames = np.lib.stride_tricks.sliding_window_view(x[section], 256)[::128]
    z = np.fft.rfft(w * frames, n=512, axis=1)[:, TF_FREQS // 8]
    return np.mean(np.abs(z)**2, axis=0)

def condition(x, zero, reference):
    """Condition a validated 32 s, 4096 Hz series. Keep its original sample clock."""
    assert x.shape==(N,) and np.isfinite(x).all() and BEFORE<=zero<N-AFTER
    freq, psd = signal.welch(x[reference], fs, window="hann", nperseg=2*fs, noverlap=fs)
    f = np.fft.rfftfreq(N, 1/FS)
    # Real nonnegative transfer with cosine shoulders, no lag adjustment.
    window = (np.sin(np.pi/2 * np.clip((f-35)/10,0,1))**2 *
              np.sin(np.pi/2 * np.clip((350-f)/15,0,1))**2)
    spectrum = np.fft.rfft((x - x.mean())*signal.windows.tukey(N, 1/16)) * window
    band = np.fft.irfft(spectrum)
    white = np.fft.irfft(spectrum / np.sqrt(np.interp(f, freq, psd)*FS/2))
    norm = np.sqrt(np.mean(white[reference]**2))
    assert np.isfinite(norm) and norm>0
    white /= norm
    bounds = slice(zero-BEFORE, zero+AFTER+1)
    return dict(strain=wire(band[bounds]*1e21), white=wire(white[bounds]),
                rms=float(norm), psd=wire(psd[70:701]),
                background=wire(tf_reference(white, reference)))


for name, token in zip(['GW151012','GW151226','GW170608','GW170729','GW170823'],
                       [1128677870,1135136344,1180921464,1185388777,1187528226]):
    e = events[name]
    offset = 0 if name == 'GW151226' else 1000
    reference = slice(5*fs,27*fs) if offset else slice(9*fs,31*fs)
    files, streams = {}, {}
    for path in sorted(raw.glob(f'*KHZ-{token}*-1032.hdf5')):
        data, begin = long_series(path,offset,e,files)
        start = int(begin)
        phase = round((begin-start)*fs)
        zero = round((Fraction(e['gps'])-start)*fs)
        k = zero-phase
        assert (29.9*fs < k < 30.1*fs if offset else 5.9*fs < k < 6.1*fs)
        # Use the same bandpass, whitening and reference transforms as the
        # legacy records with a shorter 1 s taper due to the asymmetric window.
        streams[path.name.split('-')[1][:2]] = condition(data, k, reference)
    assert len(files)==(3 if name=='GW170729' else 2)
    assert {s['x0'] for s in files.values()} == {begin-offset}
    sources[name] = files
    target = out/'records'/(name+'.json')
    dump(target,dict(key=e['key'],streams=streams))
    e['strain'] = dict(key=e['key'], name=name, gps=e['gps'], start=start, zero=zero,
                       phase=phase, files=files, omitted={}, gwpy=True, sha256=digest(target))
name = 'GW190421_213856'
e = events[name]
path = raw/'H-H1_GWOSC_4KHZ_R1-1239917939-32.hdf5'
start = 1239917939
zero = round((Fraction(e['gps'])-start)*fs)
assert 15*fs < zero < 17*fs
src = dict(url='https://gwosc.org/eventapi/json/GWTC-2/'+name+'/v1/'+path.name,sha256=digest(path))
streams = {'H1':base['extract'](path,'H1',start,zero,src)}
target = out/'records'/(name+'.json')
dump(target,dict(key=name+'-v1',streams=streams))
rejected = raw/'L-L1_GWOSC_4KHZ_R1-1239917939-32.hdf5'
with h5py.File(rejected) as h:
    assert h['meta/Detector'][()] == b'L1' and h['meta/GPSstart'][()] == start
    names = [x.decode() for x in h['quality/simple/DQShortnames'][:]]
    dq = h['quality/simple/DQmask'][:]
    assert not np.all(dq & (1 << names.index('CBC_CAT2')))
    excluded = dict(url=src['url'].replace(path.name,rejected.name), sha256=digest(rejected),
                    dqMask=list(map(int,np.unique(dq))))
sources[name] = {'H1':src,'excludedL1':excluded}
e['strain'] = dict(key=name+'-v1',name=name,gps=e['gps'],start=start,zero=zero,files={'H1':src},
                   omitted={},excludedDQ={'L1':'CBC_CAT2'},sha256=digest(target))
pin = here/'gwtc36-inputs.json'
if '--pin' in sys.argv:
    pin.write_text(json.dumps(sources,indent=2)+'\n')
assert json.loads(pin.read_text()) == sources
dump(out/'gwtc3.json',catalog)
print('Added',len(sources),'events and',sum(len(events[k]['strain']['files']) for k in sources),'streams')
