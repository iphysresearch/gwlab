"""Cross-check a default browser run with NumPy and SciPy.

Usage from the repository root after tests/global36.cjs:
    python3 tests/global36-verify.py /path/to/browser-artifacts

Only geometry, the fixed foreground kernel and unmodulated plus/cross response
come from JavaScript. Recompute complex phase, amplitude fits, residuals, log
likelihood and the spectral maximum independently from downloaded JSON.
"""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.optimize import minimize

folder = Path(sys.argv[1]).resolve()
observed = json.loads((folder / 'GWLab-global-AE.json').read_text())
report_path = folder / 'GWLab-global-iterations.json'
fit = json.loads(report_path.read_text())
assert fit['mode'] == 'shared'
assert fit['duration_s'] == observed['days'] * 86400
assert [b['carrier_Hz'] for b in observed['bands']] == fit['carriers_Hz']
assert 'truth' not in fit
script = """
import {readFileSync, writeFileSync} from 'node:fs'
import {receiver} from './static/network/global-model.mjs'
import {template} from './static/network/blind-model.mjs'
const fit=JSON.parse(readFileSync(process.argv[1],'utf8'))
const m=fit.carriers_Hz.map((_,i)=>receiver(i,fit.duration_s/86400))
const binary=[]
for(const r of m)binary.push(r.R,r.I)
for(const frame of fit.frames)frame.bands.forEach(({components},i)=>{
 for(const {l,b} of components)binary.push(...template(m[i],{l,b}))
})
writeFileSync(1,Buffer.concat(binary.map(x=>Buffer.from(x.buffer))))
"""
raw = subprocess.check_output(['node', '--input-type=module', '-e', script, str(report_path)],
                              cwd=Path(__file__).resolve().parents[1])
n = observed['N']
cov_size = 4 * 2 * n * 6 * 6 * 8
kernels = np.frombuffer(raw[:cov_size], np.float64).reshape(4, 2, n, 6, 6)
responses = iter(np.frombuffer(raw[cov_size:], np.complex128).reshape(-1, 2, n, 6))
lower = kernels[:, 0] + 1j * kernels[:, 1]
H = lower + np.tril(lower, -1).conj().swapaxes(-1, -2)
eigen, basis = np.linalg.eigh(H)
x = np.array(fit['carriers_Hz']) / .003
times = (np.arange(n) + .5) / n - .5
maximum = dict(amplitude=0., residual=0., likelihood=0., power=0., tilt=0., polar=0.)


def compare(key, a, b):
    assert np.all(np.isfinite(a)) and np.all(np.isfinite(b)), key
    maximum[key] = max(maximum[key], float(np.max(np.abs(a-b))))


for frame in fit['frames']:
    scales = frame['spectrum']['scales']
    loss = 0.
    residuals = []
    for i, (band, inp) in enumerate(zip(frame['bands'], observed['bands'])):
        data = np.asarray(inp['data']).view(np.complex128).reshape(n, 6)
        columns, estimated = [], []
        for s in band['components']:
            phase = np.exp(2j * np.pi * s['f'] * times)
            columns.extend(next(responses) * phase[None, :, None])
            amp = np.array(s['amp']).view(np.complex128)
            estimated.extend(amp)
            c, u, v = s['cosI'], np.cos(2*s['psi']), np.sin(2*s['psi'])
            p = (1+c*c)/2
            physical = [p*u+1j*c*v, p*v-1j*c*u]
            compare('polar', amp, np.array(physical) * s['h0'] * 1e22 * np.exp(1j*s['phi']))
        if columns:
            B = np.stack(columns, axis=-1)
            # The exported previousScales are the precise final signal-fit weights.
            L = np.linalg.cholesky(np.eye(6) + frame['previousScales'][i]*H[i])
            R = np.linalg.solve(L, B).reshape(-1, B.shape[-1])
            y = np.linalg.solve(L, data[..., None]).ravel()
            amp = np.linalg.lstsq(R, y, rcond=None)[0]
            compare('amplitude', amp, estimated)
            r = data - B @ amp
        else:
            r = data
        residuals.append(r)
        compare('residual', r, np.array(band['residual']).view(np.complex128).reshape(n, 6))
        C = np.eye(6) + scales[i]*H[i]
        v = np.linalg.solve(C, r[..., None])[..., 0]
        chol = np.linalg.cholesky(C)
        logdet = 2 * np.log(chol.diagonal(axis1=-2, axis2=-1).real).sum()
        loss += np.vdot(r, v).real / 2 + logdet
    compare('likelihood', loss, frame['spectrum']['loss'])

    # Complex Hermitian basis, independent of the real Jacobi basis in the app.
    z = basis.conj().swapaxes(-1, -2) @ np.array(residuals)[..., None]
    powers = .5 * np.abs(z[..., 0])**2

    def nll(params):
        A, g = params
        variances = 1 + (A*x**g)[:, None, None]*eigen
        return (np.log(variances) + powers/variances).sum()

    best = min([minimize(nll, start, method='Nelder-Mead', bounds=[(0, None), (-3, 3)],
                         options=dict(xatol=1e-9, fatol=1e-9))
                for start in ([.5, -1], [2., 1])], key=lambda r: r.fun)
    assert best.success
    compare('power', best.x[0], frame['spectrum']['A'])
    compare('tilt', best.x[1], frame['spectrum']['beta'])

assert next(responses, None) is None
assert max(maximum[k] for k in ('amplitude', 'residual', 'polar')) < 1e-10, maximum
assert maximum['likelihood'] < 1e-8, maximum
assert max(maximum['tilt'], maximum['power']) < 1e-4, maximum
print(json.dumps(dict(passed=True, frames=len(fit['frames']), max_absolute_errors=maximum)))
