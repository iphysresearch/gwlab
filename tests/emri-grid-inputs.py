"""Prepare the browser grid. This is independent of the static site build.
python3 tests/emri-grid-inputs.py --work cache --workers 4
"""
import argparse
import itertools
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'static/emri'))
from teukolsky_modes import solve

domain = ((.4, .8, 6), (7.5, 10.5, 7), (.14, .44, 6))
wide_domain = ((-.8, .8, 8), (0, 1, 13), (.05, .65, 9))


def from_log_radius(params):
    a, z, e = params
    lo, hi = 1+e, 12
    for _ in range(52):
        p = (lo+hi)*.5
        if p*(6+2*e-p)-8*a*np.sqrt((1+e)*p)+a*a*(3+2*e-e*e) > 0:
            lo = p
        else:
            hi = p
    sep = (lo+hi)*.5
    return a, min(25., sep + .4*((25-sep)/.4)**z), e


N, L, nr = 256, 6, 24


def nodes(a, b, n):
    return np.clip(a+(b-a)*(.5-.5*np.cos(np.pi*np.arange(n)/(n-1))),a,b)


def generate(item):
    key, params, work, width = item
    path = work/f'node{key:0{width}d}.npy'
    if path.exists():
        return
    omega, pairs, v = solve(*params, N, L, nr)
    assert len(pairs) == L*(2*nr+1)+nr
    x = np.cos(np.pi*(np.arange(25)+.5)/25)
    fit = np.polynomial.chebyshev.chebfit(x, v[:,0].T, 24)
    np.save(path, fit.T)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work', type=Path, required=True)
    parser.add_argument('--workers', type=int, default=4)
    parser.add_argument('--wide', action='store_true', help='Use a separate work folder for the extended grid')
    args = parser.parse_args()
    width = 4 if args.wide else 3
    if args.wide:
        domain = wide_domain
    args.work.mkdir(exist_ok=True, parents=True)
    cases = list(itertools.product(*(nodes(*s) for s in domain)))
    if args.wide:
        cases = [from_log_radius(p) for p in cases]
    start = time.monotonic()
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        for i, _ in enumerate(pool.map(generate, ((j,p,args.work,width) for j,p in enumerate(cases)))):
            print(i+1, len(cases), 'elapsed sec', round(time.monotonic()-start, 1), flush=True)
    from scipy.fft import dct
    data = np.stack([np.load(args.work/f'node{i:0{width}d}.npy') for i in range(len(cases))])
    shape = tuple(s[2] for s in domain)
    data = data.reshape(*shape, *data.shape[1:])
    for axis, n in enumerate(shape):
        # The ascending Lobatto nodes correspond to the reversed DCT-I order.
        data = dct(np.flip(data,axis), axis=axis, type=1)/(n-1)
        edge = [slice(None)]*data.ndim
        edge[axis] = [0,-1]
        data[tuple(edge)] *= .5
    coeffs = data.transpose(3,4,0,1,2).ravel()
    np.save(args.work/'coeffs.npy', coeffs)
    nonzero = np.flatnonzero(abs(coeffs) > (1e-8 if args.wide else 2e-10))
    wire = np.zeros(len(nonzero), dtype=[('idx','<u4'),('real','<f4'),('imag','<f4')])
    wire['idx'] = nonzero
    wire['real'] = coeffs[nonzero].real
    wire['imag'] = coeffs[nonzero].imag
    wire.tofile(root/'static/emri'/('kerr-wide.bin' if args.wide else 'kerr-modes.bin'))
    print('Nonzero complex coefficients', len(nonzero), 'bytes', wire.nbytes)
