"""Frozen equatorial Kerr waveform, in the GWLab detector-frame convention.

Install numpy, scipy and pybhpt==1.1.1. No ephemeris or FEW data required.
Example: python3 teukolsky_modes.py --spin .43 --p 9.06 --e .31 -o orbit.json
Reference: https://pybhpt.readthedocs.io/en/latest/notebooks/waveform.html
"""
import argparse
import json
from pathlib import Path

import numpy as np
from pybhpt.geo import KerrGeodesic
from pybhpt.swsh import SpinWeightedSpheroidalHarmonic
from pybhpt.teuk import TeukolskyMode


def stable(a, p, e):
    return (abs(a) <= .8 and 1e-4 <= e <= .65 and 1+e < p <= 25 and
            p*(6+2*e-p)-8*a*np.sqrt((1+e)*p)+a*a*(3+2*e-e*e) < 0)


def solve(a, p, e, N=256, L=6, nr=24, angles=None, check=False):
    if not stable(a, p, e):
        raise ValueError('Select a stable bound equatorial orbit within the GWLab slider limits.')
    # pybhpt requires nonnegative Kerr spin. Rotate the basis by pi about
    # the periapsis axis for negative signed spin (observer at azimuth zero).
    side = 1 if a >= 0 else -1
    orbit = KerrGeodesic(abs(a), p, e, side, N)
    omega = np.array(orbit.frequencies)
    omega[2] *= side
    if angles is None:
        angles = np.pi * (1 + np.cos(np.pi*(np.arange(25)+.5)/25))/2
    theta = angles if side > 0 else np.pi - angles
    modes, values = [], []
    for m in range(L + 1):
        for n in range(-nr if m else 1, nr+1):
            pair = np.zeros((2, len(theta)), dtype=complex)
            # At a commensurability, a static mode carries no radiative
            # strain. Very small nonzero frequencies must still be solved.
            freq = m*omega[2] + n*omega[0]
            if abs(freq) > 1e-14:
                for j in range(max(2, m), L+1):
                    x = TeukolskyMode(-2, j, side*m, 0, n, orbit)
                    x.solve(orbit)
                    if abs(x.frequency-freq) > 2e-13:
                        raise ValueError('Mode frequency mismatch')
                    z = -2*x.amplitude('Up')/freq**2
                    pair[0] += z*SpinWeightedSpheroidalHarmonic(-2, j, side*m, abs(a)*freq)(theta)
                    if check:
                        pair[1] += (-1)**j*np.conj(z)*SpinWeightedSpheroidalHarmonic(
                            -2, j, -side*m, -abs(a)*freq)(theta)
            modes.append((m, n))
            values.append(pair)
    values = np.asarray(values)
    if not np.isfinite(values).all():
        raise ValueError('Nonfinite Teukolsky amplitude')
    return omega, modes, values


def snapshot(a, p, e, N, L, nr):
    omega, pairs, values = solve(a, p, e, N, L, nr, check=True)
    x = np.cos(np.pi*(np.arange(25)+.5)/25)
    modes = []
    for (m, n), v in zip(pairs, values):
        c, d = np.polynomial.chebyshev.chebfit(x, v.T, 24).T
        modes.append([m, n, c.real.tolist(), c.imag.tolist(), d.real.tolist(), d.imag.tolist()])
    return dict(schema='gwlab-equatorial-modes/1', code='pybhpt 1.1.1', a=a, p=p, e=e,
                N=N, lmax=L, nmax=nr, omega=omega.tolist(), modes=modes)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--spin', type=float, required=True, help='Signed spin, positive for prograde')
    parser.add_argument('--p', type=float, required=True)
    parser.add_argument('--e', type=float, required=True)
    parser.add_argument('--N', type=int, default=512, choices=[256, 512, 1024, 2048])
    parser.add_argument('--ell', type=int, default=7, choices=range(4, 11))
    parser.add_argument('--n', type=int, default=32, choices=range(12, 65))
    parser.add_argument('-o', '--output', type=Path, default=Path('kerr-modes.json'))
    args = parser.parse_args()
    model = snapshot(args.spin, args.p, args.e, args.N, args.ell, args.n)
    args.output.write_text(json.dumps(model, allow_nan=False, separators=(',', ':'))+'\n')
    print('Wrote', args.output, len(model['modes']), 'mode pairs')
