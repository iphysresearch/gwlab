"""Reproduce the published spot checks, run from the repository root.

Use numpy, scipy and pybhpt==1.1.1. Use distinct, clean cache directories.
python3 tests/emri-grid-inputs.py --work ./fine-training
python3 tests/emri-grid-check.py --work ./fine-check
python3 tests/emri-grid-inputs.py --wide --work ./extended-training
python3 tests/emri-grid-check.py --wide --work ./extended-check
python3 tests/emri-grid-report.py ./fine-check ./extended-check

The small CI fixture is decimated by four. The full validation always reads
all 769 independent waveform samples for each of the eight inclinations.
To reproduce the imported retrograde case used in browser tests:
python3 static/emri/teukolsky_modes.py --spin -.355 --p 11.028 --e .283 --ell 5 --n 15 -o tests/emri-retro.json
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('fine', type=Path)
parser.add_argument('extended', type=Path, nargs='?')
args = parser.parse_args()
site = Path('static/emri')
metadata = dict(
    tool='pybhpt 1.1.1',
    references=['https://doi.org/10.5281/zenodo.18317623',
                'https://pybhpt.readthedocs.io/en/latest/notebooks/waveform.html'],
    reproduce='https://github.com/iphysresearch/gwlab/blob/main/tests/emri-grid-report.py',
    model='First-order perturbation of equatorial eccentric Kerr geodesics, detector-frame masses. Frozen snapshots only.',
    strain='h_plus - i h_cross, observer azimuth zero, t=0 at periapsis, normalized by G mu/(c² D_L).',
    grid='Chebyshev-Lobatto orbital nodes, 256 geodesic samples, 25 Chebyshev-Gauss viewing nodes, conjugate reflected modes. Float32 complex coefficients. Frequencies from browser geodesic integrals.',
    direct='Off-grid geodesics at 512 samples, with spin-weighted spheroidal harmonics at the indicated angles and both signs evaluated separately. Same radial solver, independent of interpolation.',
    inclinations_deg=[0,21,49,81,90,131,172,180],
    time_samples_inclusive=769, radial_periods=6, ell_max=6, abs_n_max=24,
    error='Relative L2 norm of complex strain at fixed physical parameters, no fit or alignment. rms pools eight angles. worst maximizes over angles. Top-level values maximize over the listed orbits.',
    higherRelativeRMS='Direct lower vs higher mode cutoff, normalized by the higher-cutoff strain, pooled over eight angles. Null means untested.',
    limits='Finite checks only. Neither interpolation nor truncation differences bound total waveform or detector error. No generic orbital inclination, self-force phasing or plunge.',
)
for key, folder, filename, shape, threshold, higher_n in (
        ('fine', args.fine, 'kerr-modes.bin', [6,7,6], 2e-10, 34),
        ('extended', args.extended, 'kerr-wide.bin', [8,13,9], 1e-8, 36)):
    if folder is None:
        continue
    reference = folder/'complete.json'
    data = json.loads(reference.read_text())
    assert data['inclinations'] == metadata['inclinations_deg'] and len(data['snapshots']) == 16
    assert all(len(s['plus'][0]) == 769 for s in data['snapshots'])
    argv = ['node', 'tests/emri-grid-model.cjs', str(reference)]
    if key == 'extended':
        argv.append('--wide')
    result = json.loads(subprocess.check_output(argv))
    result.update(file=filename, sha256=hashlib.sha256((site/filename).read_bytes()).hexdigest(),
                  shape=shape, threshold=threshold, higher_ell_max=7, higher_abs_n_max=higher_n)
    if key == 'fine':
        result.update(domain='0.4 <= a <= 0.8, 7.5 <= p <= 10.5, 0.14 <= e <= 0.44',
                      solver_note='AUTO reported an infinity-boundary warning at training node 134, ell=2, m=2, n=-3, M omega=-3.7443120378e-6. AUTO and MST agreed in -2Z/omega² to 5e-24 absolute for that mode (amplitude magnitude 5.0044e-11).')
    else:
        result.update(domain='-0.8 <= a <= 0.8, 0.05 <= e <= 0.65, 0.4 <= p-p_sep, p <= 25. Radial coordinate log((p-p_sep)/0.4)/log((25-p_sep)/0.4).')
    metadata[key] = result
(site/'validation.json').write_text(json.dumps(metadata, indent=2, ensure_ascii=False, allow_nan=False)+'\n')
