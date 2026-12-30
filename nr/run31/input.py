"""Build a small fixed-hierarchy Z4c benchmark from the previous TwoPunctures deck."""
from pathlib import Path
import subprocess,sys

def make(n,end):
    assert n in [40,48,56]
    d=subprocess.check_output([sys.executable,'-B',Path(__file__).resolve().parents[1]/'amr27/orbit.py',str(float(end))], text=True)
    d=d[:d.index('<mesh_refinement>')]+'''<mesh_refinement>
refinement = adaptive
max_nmb_per_rank = 18
num_levels = 2
refinement_interval = 100000
<amr_criterion1>
method = user
<z4c_amr>
method = tracker
radius_0_rad = 8
radius_0_reflevel = 1
<refined_region1>
level = 1
x1min = -7.0
x1max = 7.0
x2min = -7.0
x2max = 7.0
x3min = -7.0
x3max = 7.0
'''+d[d.index('<z4c>'):]
    d=d[:d.index('<output2>')].replace('57.6','14.4').replace('extraction_radius_0 = 15.0','extraction_radius_0 = 9.0').replace('extraction_radius_1 = 20.0','extraction_radius_1 = 11.0').replace('extraction_nlev = 8','extraction_nlev = 6')
    for i in [1,2,3]:
        d=d.replace(f'nx{i} = 24',f'nx{i} = {n}').replace(f'nx{i} = 6',f'nx{i} = {n//4}')
    return d
if __name__=='__main__': print(make(int(sys.argv[1]),float(sys.argv[2])),end='')
