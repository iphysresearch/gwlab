"""Parameters for the BY25 mesh study and GW150914 long-orbit pilot."""
from pathlib import Path
import sys, subprocess
def config(n,end):
    src = subprocess.check_output([sys.executable,Path(__file__).resolve().parents[1]/'input25.py',str(n)],text=True)
    src=src.replace('refinement = static','''refinement = adaptive
max_nmb_per_rank = 1024
num_levels = 5
refinement_interval = 6
<amr_criterion1>
method = user
<z4c_amr>
method = tracker
radius_0_rad = 1.35
radius_0_reflevel = 4''')
    return (src.replace('co_0_type = BH','co_0_type = BH\nco_0_radius = 0.85')
               .replace('co_1_type = BH','co_1_type = BH\nco_1_radius = 0.85')
               .replace('x1min = -1.55','x1min = -2.40').replace('x1max = 1.55','x1max = 2.40')
               .replace('rk4','rk3').replace('0.24','0.32').replace('40.0',str(float(end))).replace('ndiag = 20','ndiag = 10'))
if __name__=='__main__': print(config(int(sys.argv[1]),float(sys.argv[2])))
