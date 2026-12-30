"""Run with the independent solver output directory as the only argument."""
from pathlib import Path
import json
import sys
import subprocess

if __name__ == '__main__':
    files = Path(__file__).resolve().parent
    data = {}
    for name in ['pro','retro']:
        for cut,n in [('same',4),('same',8),('wide',8)]:
            key = f'{name}-{cut}-{n}'
            row = json.loads((Path(sys.argv[1])/(key+'.json')).read_bytes())
            if len(row['path'])!=n+1 or row['path'][-1]['day']!=90:
                raise ValueError('Incomplete reference '+key)
            data[key]=row
    dest=files/'emri-phase31-reference.json'
    dest.write_text(json.dumps(data,allow_nan=False,separators=(',',':'))+'\n')
    subprocess.run([sys.executable,'-B',str(files/'emri-phase31-resonance.py'),str(dest),
                    str(files/'emri-phase31-low.json')],check=True)
