"""Independent comparison of the SXS:BBH:0305 v1 horizon tracks (CC BY 4.0)."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import h5py
import numpy as np

# (Horizons.h5, metadata.json), from https://zenodo.org/api/records/1215528
MD5 = [
    ('06e3319be7047dc3a6bfb14e176cf5ec', 'b51cdc22f0741d6d0e84bfded42aa7c6'),
    ('ef78e88e17d90d0734772b3aef7b6b26', '49c4c3ca11f27d8e2eba280ef12503fa'),
    ('89f0c127a1acc2dae39490a0378ec37e', '7e694d7e3a08914f7f6453236a993dd4'),
    ('eb123e3ca2fda1b09702909839de0638', '5fd79007a0051837b267e6b6aeddb9a3'),
    ('0b6fd859e1e6b9f204e453e9ab254a5c', '6015e1dc9f4e195d63fb053921c20796'),
    ('d1e13bc439f3bc71a912cce697783ba6', '9f0185511cb458fa2ec831ed8737865c'),
    ('13a181e9d1c87478c4a1be76c5c5d546', 'a12bdea8cdc64fdde6917c34674413c8'),
]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def files(raw, lev, fetch):
    sources, paths = {}, []
    for name, extension, md5 in zip(('Horizons.h5', 'metadata.json'), ('h5', 'json'), MD5[lev]):
        path = raw / f'Lev{lev}.{extension}'
        url = f'https://zenodo.org/records/1215528/files/SXS%3ABBH%3A0305%2FLev{lev}%2F{name}?download=1'
        if fetch and not path.exists():
            raw.mkdir(parents=True, exist_ok=True)
            temp = path.with_suffix(path.suffix + '.part')
            subprocess.run(['curl', '--fail', '-LsS', '--connect-timeout', '12', '--max-time', '90',
                            '--retry', '3', url, '-o', str(temp)], check=True)
            require(hashlib.md5(temp.read_bytes()).hexdigest() == md5, str(temp))
            temp.replace(path)
        data = path.read_bytes()
        require(hashlib.md5(data).hexdigest() == md5, f'{path} differs from Zenodo v1')
        sources[name] = dict(url=url, md5=md5, sha256=hashlib.sha256(data).hexdigest())
        paths.append(path)
    return paths, sources


def load(raw, lev, fetch):
    (horizon, metadata), sources = files(raw, lev, fetch)
    m = json.loads(metadata.read_text())
    with h5py.File(horizon) as h:
        a, b = (h[f'Ah{x}.dir/CoordCenterInertial.dat'][:] for x in 'AB')
        t, mirr = h['AhC.dir/ArealMass.dat'][:].T
        mt, mass = h['AhC.dir/ChristodoulouMass.dat'][:].T
        st, spin = h['AhC.dir/DimensionfulInertialSpinMag.dat'][:].T
    # Independent check of the interpretation of ArealMass in these files.
    require(np.array_equal(t, mt) and np.array_equal(t, st), 'C sample times differ')
    relation = np.sqrt(mirr**2 + spin**2/(4*mirr**2))
    require(np.max(abs(mass-relation)) < 1e-9, 'Christodoulou identity')
    require(np.array_equal(a[:, 0], b[:, 0]), 'A/B sample times differ')
    require(np.all(np.diff(t) > 0) and np.all(np.diff(a[:, 0]) == .5), 'time grid')
    require(abs(t[0]-m['common_horizon_time']) < 1e-6, 'AhC onset vs metadata')
    require(abs(m['initial_mass1']+m['initial_mass2']-1) < 1e-6, 'mass normalization')
    x, y, z = (a[:, 1:] - b[:, 1:]).T
    phase = np.unwrap(np.arctan2(y, x))
    step = np.max(abs(np.diff(phase)))
    require(step < np.pi/2 and np.min(np.hypot(x, y)) > 0, 'phase sampling')
    area = 16*np.pi*mirr**2
    stats = dict(lev=lev, tRelax=m['relaxed_measurement_time'], tFirst=t[0], tLast=t[-1],
                 areaFirst=area[0], areaLast=area[-1], nAB=len(a), nC=len(t), tABLast=a[-1, 0],
                 phaseStepMax=step, maxTiltProxy=np.max(abs(z)/np.hypot(x, y)),
                 christodoulouResidual=np.max(abs(mass-relation)))
    return a[:, 0], phase, t, area, stats, sources


def rows(times, values, differences, stride, ref_tol, delta_tol):
    # Preserve extrema and add knots until the linear plot fits the dense
    # comparison grid. The summary statistics never use this reduced table.
    table = np.column_stack((times, values[-1], differences.T))
    keep = set(np.r_[np.arange(0, len(times), stride), len(times)-1,
                     np.argmin(differences, axis=1), np.argmax(differences, axis=1)])
    ticks = sorted(keep)
    stack = list(zip(ticks, ticks[1:]))
    while stack:
        lo, hi = stack.pop()
        if hi <= lo+1:
            continue
        weights = (times[lo+1:hi]-times[lo])/(times[hi]-times[lo])
        fit = table[lo, 1:] + weights[:, None]*(table[hi, 1:] - table[lo, 1:])
        error = abs(fit - table[lo+1:hi, 1:])
        score = np.maximum(error[:, 0]/ref_tol, error[:, 1:].max(axis=1)/delta_tol)
        j = score.argmax()
        if score[j] > 1:
            k = lo+1+j
            keep.add(k)
            stack.extend([(lo, k), (k, hi)])
    return table[sorted(keep)].tolist()


def compare(raw, fetch):
    levels = list(range(7))
    ab, phi, ct, areas, stats, inputs = zip(*(load(raw, i, fetch) for i in levels))
    start = max(s['tRelax'] for s in stats)
    stop = min(t[0] for t in ct)
    tp = ab[-1][(ab[-1] >= start) & (ab[-1] < stop)]
    require(all(np.array_equal(tp, t[(t >= start) & (t < stop)]) for t in ab), 'A/B overlap')
    require(tp[0] == start and tp[-1] == 3684., 'unexpected overlap')
    phase = np.array([p[(t >= start) & (t < stop)] for t, p in zip(ab, phi)])
    phase -= phase[:, :1].copy()
    dp = phase - phase[-1]
    # A union of all knots captures extrema of the ratio of the positive
    # piecewise-linear interpolants, including short-lived near-onset changes.
    t0, t1 = max(t[0] for t in ct), min(t[-1] for t in ct)
    ta = np.unique(np.concatenate([t[(t >= t0) & (t <= t1)] for t in ct]))
    require(ta[0] == t0 and ta[-1] == t1, 'C overlap')
    area = np.array([np.interp(ta, t, a) for t, a in zip(ct, areas)])
    da = (area-area[-1])/area[-1]
    tail = ta >= t0+100
    adjacent = []
    for i, entry in enumerate(stats):
        entry.update(dPhaseEnd=dp[i,-1], maxAbsPhase=np.max(abs(dp[i])),
                     maxAbsArea=np.max(abs(da[i])), maxAbsAreaLate=np.max(abs(da[i,tail])),
                     dAreaEnd=da[i,-1], dtFirst=ct[i][0]-ct[-1][0])
        if i:
            rel = (area[i-1]-area[i])/area[i]
            adjacent.append(dict(pair=[i-1, i], maxAbsPhase=np.max(abs(phase[i-1]-phase[i])),
                                 maxAbsArea=np.max(abs(rel)), maxAbsAreaLate=np.max(abs(rel[tail]))))
    return dict(source='SXS:BBH:0305 v1 · Kidder et al. · SpEC',
                doi='10.5281/zenodo.1215528', license='CC-BY-4.0', inputs=inputs,
                levels=levels, referenceLevel=levels[-1], tRef=start, nPhase=len(tp), nArea=len(ta),
                columns=dict(phase=['t/M', 'phi6_rad', 'phi_i - phi6 in rad, i = 0..6'],
                             area=['t/M', 'A6/M^2', '(Ai-A6)/A6, i = 0..6']),
                phase=rows(tp, phase, dp, 24, 5e-4, 1e-5), area=rows(ta, area, da, 125, 1e-5, 1e-5),
                stats=stats, adjacent=adjacent)


def compact(obj):
    if isinstance(obj, dict):
        return {k: compact(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [compact(v) for v in obj]
    return float(f'{obj:.11g}') if isinstance(obj, (np.floating, float)) else obj


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('raw', type=Path, help='directory for Lev0.h5, Lev0.json, ..., Lev6.json')
    parser.add_argument('--fetch', action='store_true', help='download missing v1 files into raw')
    parser.add_argument('--out', type=Path, default=Path(__file__).with_name('long.json'))
    args = parser.parse_args()
    result = compact(compare(args.raw, args.fetch))
    args.out.write_text(json.dumps(result, ensure_ascii=False, allow_nan=False, separators=(',', ':'))+'\n')
    print(result['nPhase'], result['nArea'], args.out.stat().st_size, 'bytes')
