"""Cross-check new 4 kHz excerpts and all ECDF distances against alternate implementations."""
from argparse import ArgumentParser
from fractions import Fraction
from hashlib import sha256
from pathlib import Path
import json
import subprocess

import h5py
import numpy as np
from scipy import fft, signal, stats

HERE = Path(__file__).resolve().parent
STATIC = HERE.parent / 'static/events'
FS = 4096


def reference(x, zero, single=None):
    # Welch spectra from explicit, mean-subtracted Hann segments. Neither
    # events3-build.py nor its Welch call is used as the reference.
    nperseg = 2 * FS
    hann = np.hanning(nperseg + 1)[:-1]
    starts = [*range(13), *range(18, 31)] if single is None else range(single,single+21)
    segments = np.array([x[i*FS:i*FS+nperseg] for i in starts])
    segments -= segments.mean(axis=1)[:, None]
    psd = (abs(fft.rfft(segments*hann, axis=1))**2).mean(axis=0) / (FS * sum(hann**2))
    psd[1:-1] *= 2
    f = fft.rfftfreq(len(x), 1 / FS)
    window = np.ones_like(f)
    window[(f < 35) | (f > 350)] = 0
    for left, right, sign in [(35, 45, -1), (335, 350, 1)]:
        m = (f >= left) & (f <= right)
        window[m] = .5 * (1 + sign*np.cos(np.pi * (f[m]-left)/(right-left)))
    spectrum = fft.rfft((x-x.mean()) * signal.windows.tukey(len(x), .125 if single is None else .0625)) * window
    white = fft.irfft(spectrum/np.sqrt(np.interp(f, np.arange(len(psd)) / 2, psd)*FS*.5))
    intervals = [(2,13),(19,30)] if single is None else [(single,single+22)]
    off = np.concatenate([white[i*FS:j*FS] for i,j in intervals])
    white /= np.sqrt(np.mean(off**2))
    background = []
    w = np.hanning(257)[:-1]
    for i,end in intervals:
        for j in range(i * FS, end*FS - 255, 128):
            background.append(abs(fft.rfft(w * white[j:j+256], 512)[5:44])**2)
    sl = slice(zero - 3072, zero + 2049)
    return dict(strain=fft.irfft(spectrum)[sl]*1e21, white=white[sl], psd=psd[70:701],
                background=np.mean(background, axis=0))


def compare_streams(raw, events):
    sources = json.loads((HERE / 'gwtc35-inputs.json').read_text())
    residuals = []
    for e in events:
        if e['name'] not in sources:
            continue
        record = e['strain']
        exported = json.loads((STATIC / 'records' / (e['name']+'.json')).read_text())
        for site, meta in record['files'].items():
            path = raw / meta['url'].split('/')[-1]
            assert sha256(path.read_bytes()).hexdigest() == meta['sha256']
            with h5py.File(path) as h:
                assert h['meta/Detector'][()].decode() == site
                x = h['strain/Strain'][:].astype('float64')
                start = int(h['meta/GPSstart'][()])
                zero = round((Fraction(e['gps']) - start) * FS)
                assert len(x) == 32 * FS and zero == record['zero']
            ref = reference(x, zero)
            delta = {k: float(max(abs(exported['streams'][site][k] - a)) / max(abs(a))) for k, a in ref.items()}
            assert max(delta.values()) < 1.e-6, (e['name'], site, delta)
            residuals.append(dict(event=e['name'], site=site, relative_sup_error=delta))
    assert len(residuals) == 29
    return residuals


def compare_cdfs(events):
    js = json.loads(subprocess.check_output(['node', str(HERE / 'populations34-model.cjs')]))
    errors = []
    for parameter, column in dict(primary=0, secondary=1, chirp=2, spin=3, z=6).items():
        def values(predicate):
            return [x['fields'][column][0] for x in events if predicate(x)]
        for key, (a, b) in dict(
            O3=(values(lambda x: x['run']=='O3a'), values(lambda x: x['run']=='O3b')),
            epoch=(values(lambda x: x['run'] in ('O1','O2')), values(lambda x: x['run'].startswith('O3'))),
            wave=(values(lambda x: not x.get('strain')), values(lambda x: x.get('strain'))),
            loud=(values(lambda x: x['fields'][5][0] < 12), values(lambda x: x['fields'][5][0] >= 12))
        ).items():
            d = stats.ks_2samp(a, b, method='asymp').statistic
            # Only verify the empirical distance. Ties, cuts and selection
            # invalidate a naive interpretation of the corresponding p-value.
            error = abs(float(d)-js['coefficients'][key][parameter])
            assert error < 1.e-12
            errors.append(error)
    return dict(checked=len(errors), maximum_absolute_error=max(errors))


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Audit requires Python assertions')
    arg = ArgumentParser(description=__doc__)
    arg.add_argument('raw', type=Path)
    events = json.loads((STATIC / 'gwtc3.json').read_text())['events']
    print(json.dumps(dict(streams=compare_streams(arg.parse_args().raw, events),
                          distributions=compare_cdfs(events), passed=True), indent=2))
