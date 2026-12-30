"""Spot-check the generic Kerr tables with extra pybhpt solves.

python3 tests/emri-inclined-check.py --work /path/to/output --workers 4
Checks use independent non-node points, 512 geodesic samples, sampled geodesics,
unpruned modes of both frequency signs, and a separate higher truncation.
"""
import argparse
import json
from pathlib import Path
import sys
import time
import numpy as np
from scipy.integrate import quad
from concurrent.futures import ProcessPoolExecutor

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'static/emri'))
import kerr_inclined as engine
from pybhpt.swsh import SpinWeightedHarmonic
# Independent C++ angular solve for the waveform comparison.
engine.S=lambda s,l,m,w: lambda theta: SpinWeightedHarmonic(s,l,m,w,theta).solutions
from kerr_inclined import geodesic, radiation, flux_at, D, T_SUN, ch, half


def calculate(args):
    o,work,name,day,higher=args
    gtime = T_SUN*o['mass']
    # Compute the secular phases by quadrature of the interpolated frequencies.
    def at(t,arr):
        z=2*(t+o['pad'])/(o['days']*D+2*o['pad'])-1
        return np.array([ch.chebval(z,c) for c in o[arr]])
    t = day*D
    phase=np.array([quad(lambda s:at(s,'omega')[j]/gtime,0,t,epsrel=1.e-12)[0] for j in range(3)])
    y=at(t,'elements')
    g=geodesic(o['a'],y,512)
    w=g.frequencies
    cut=(8,13,19) if higher else tuple(o['cut'])
    dy=flux_at((o['a'],y,512,cut,work))[:3]
    h=radiation((o['a'],y,512,cut,o['view'],not higher))
    pairs=np.array(list(half(*cut)))[:,::-1]
    # The direct h(t) at a held-out epoch uses independent amplitudes and
    # a common slow-time phase convention, without an alignment fit.
    def series(terms,terms_phase):
        b=np.exp(-1j*(terms @ terms_phase))
        return (h[:,0] @ b)+(h[:,1] @ b.conj())
    direct=series(pairs,phase)
    offset=np.arange(241)*gtime*9
    local=series(pairs,phase[:,None]+w[:,None]*offset[None,:]/gtime)
    data=dict(day=day,cut=cut,phase=phase.tolist(),omega=w.tolist(),rates=dy.tolist(),
              h=[direct.real,-direct.imag],series=[local.real.tolist(),(-local.imag).tolist()])
    if not higher:
        # Test fast-angle orbit reconstruction using a constant geodesic.
        delta=np.arange(101)*17.432
        data['orbit']=[delta.tolist(),*g.position_of_t(delta).tolist()]
    dest=work/f"{name}-{day}-{'high' if higher else 'full'}.json"
    dest.write_text(json.dumps(data,allow_nan=False,separators=(',',':')))
    print('saved',dest,time.strftime('%H:%M:%S'),flush=True)
    return data


if __name__ == '__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--work',type=Path,required=True)
    p.add_argument('--workers',type=int,default=3)
    p.add_argument('--inputs',type=Path,default=root/'static/emri')
    args=p.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    jobs=[]
    for key in ['pro','retro']:
        f=args.inputs/f'inclined-{key}.json'
        o=json.loads(f.read_bytes())
        for day in [0,31.71,89.75]:
            for high in [False,True]:
                jobs.append((o,args.work,key,day,high))
    with ProcessPoolExecutor(args.workers) as pool:
        result=list(pool.map(calculate,jobs))
    report={}
    for i in range(0,len(result),2):
        _,_,key,day,_=jobs[i]
        row,more=result[i:i+2]
        a,b=np.array(row['series']),np.array(more['series'])
        row.update(higherCut=more['cut'],higherRMS=float(np.linalg.norm(b-a)/np.linalg.norm(b)),
                   higherRates=more['rates'])
        report.setdefault(key,[]).append(row)
    (root/'tests/emri-inclined-reference.json').write_text(json.dumps(report,allow_nan=False,separators=(',',':'))+'\n')
