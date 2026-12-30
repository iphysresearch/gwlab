"""Generate independent direct harmonics and selected higher truncations for tests.
python3 tests/emri-grid-check.py --work cache --workers 2
"""
import argparse
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'static/emri'))
from teukolsky_modes import solve

cases = [
    (.421,7.603,.421), (.751,7.783,.312), (.542,8.752,.288), (.61,9.417,.369),
    (.69,8.233,.188), (.495,10.235,.42), (.79,9.834,.171), (.689,8.05,.36),
    (.429,8.431,.203), (.778,7.821,.412), (.629,9.603,.291), (.466,8.902,.385),
    (.55,8.35,.31), (.65,9.1,.2), (.75,8.55,.35), (.7,8,.35)]
extended = [
    (-.355,11.028,.283),(.70,6.45,.28),(.76,5.12,.42),(.53,8,.55),
    (-.524,12,.38),(-.785,23,.2),(-.741,10.75,.49),(.702,13.5,.6),
    (.005,7.72,.31),(0,11,.4),(.798,4.85,.601),(.453,20,.11),
    (-.234,8.432,.49),(.18,11.234,.187),(.2,14,.54),(-.409,21,.619)]
degrees = [0.,21.,49.,81.,90.,131.,172.,180.]
count = 769


def direct(params, L=6, nr=24):
    omega, pairs, amps = solve(*params, 512, L, nr, np.radians(degrees), True)
    times = np.linspace(0, 12*np.pi/omega[0], count)
    freq = np.array([m*omega[2]+n*omega[0] for m,n in pairs])
    phase = np.exp(-1j*freq[:,None]*times)
    return amps[:,0].T @ phase + amps[:,1].T @ phase.conj()


def check(item):
    i,work,wide = item
    params = extended[i] if wide else cases[i]
    path = work/f'ref{i}.npy'
    if not path.exists():
        np.save(path, direct(params))
    h = np.load(path)
    extra = None
    if i in ((3,6,10,14,0) if wide else (0,2,7,15)):
        alt = work/f'high{i}.npy'
        if not alt.exists():
            np.save(alt, direct(params, 7, 36 if wide else 34))
        more = np.load(alt)
        extra = np.linalg.norm(h-more)/np.linalg.norm(more)
    print(i, params, extra, flush=True)
    return dict(a=params[0], p=params[1], e=params[2], higherRelativeRMS=extra,
                plus=h.real[:,::4].tolist(), cross=(-h.imag[:,::4]).tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work', type=Path, required=True)
    parser.add_argument('--workers', type=int, default=2)
    parser.add_argument('--wide', action='store_true', help='Use a separate work folder for the extended grid')
    args = parser.parse_args()
    args.work.mkdir(exist_ok=True, parents=True)
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        data = list(pool.map(check, ((j,args.work,args.wide) for j in range(len(cases)))))
    complete = []
    for i, item in enumerate(data):
        h = np.load(args.work/f'ref{i}.npy')
        complete.append(dict(item, plus=h.real.tolist(), cross=(-h.imag).tolist()))
    (args.work/'complete.json').write_text(json.dumps(dict(inclinations=degrees,snapshots=complete),allow_nan=False))
    dest = root/'tests'/('emri-wide-reference.json' if args.wide else 'emri-grid-reference.json')
    dest.write_text(json.dumps(dict(inclinations=degrees,snapshots=data),separators=(',',':'),allow_nan=False)+'\n')
