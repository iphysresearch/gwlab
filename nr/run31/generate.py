"""Combine independently clocked records. Keep raw data outside the site."""
import argparse
from cce31 import analyze, Path, HERE, json, sha
from sxs31 import remnant
from local31 import local

def generate(native,cce,sxs,exe):
    source=('input.py','local31.py','cce31.py','sxs31.py','generate.py',
            '../amr27/orbit.py','../amr27/input.py','../amr27/inspect_grid.py',
            '../input25.py','../curvature.py','../run30/patch.py')
    return dict(schema='gwlab-nr31/1',preview=False,
                engineSHA256=sha(exe),scripts={k:sha(HERE/k) for k in source},
                local=local(native),cce=analyze(cce),sxs=remnant(sxs))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ['native','cce','sxs','exe','out']:p.add_argument(k,type=Path)
    a=p.parse_args()
    if a.out.exists(): raise FileExistsError(a.out)
    record=generate(a.native,a.cce,a.sxs,a.exe)
    a.out.write_text(json.dumps(record,separators=(',',':'),allow_nan=False)+'\n')
