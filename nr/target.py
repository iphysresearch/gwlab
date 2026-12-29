"""Generate independent short-separation GW150914 analog (input to gen25.py).
Targets from dradice/athenak-tutorial-gw150914/assets/gw150914.athinput.
The orbital separation and momenta are different, chosen for a short plunge.
Usage: python target.py path/to/new/run-directory
"""
from pathlib import Path
import subprocess,sys
nr=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve()
out.mkdir(exist_ok=True,parents=True)
if any((out/n).exists() for n in ('initial.json','correction.bin','input')):
    raise SystemExit('Choose an empty run directory')
D=3.5
xp,xm=.45055*D,-.54945*D
initial=(nr/'initial.py').read_text()
a=initial.index('bodies='); b=initial.index('bare=',a)
initial=initial[:a]+f"""bodies=np.array([[{xp},-.060,.145,.09963],[{xm},.060,-.145,-.08932]])
m=np.array([.54945,.45055]);"""+initial[b:]
(out/'solve.py').write_text(initial)
subprocess.run([sys.executable,'solve.py'],cwd=out,check=True)
inp=subprocess.check_output([sys.executable,nr/'input25.py','32'],text=True)
inp=inp.replace('25.6','35.2').replace('1.55','2.15').replace('0.55\n','0.54945\n').replace('0.45\n','0.45055\n')
inp=inp.replace(' = 1.26',' = '+str(xp)).replace(' = -1.54',' = '+str(xm))
inp=inp.replace('rk4','rk3').replace(' = 0.24',' = 0.32').replace(' = 40.0',' = 56.0').replace('dt = 0.5','dt = 0.75')
(out/'input').write_text(inp)
