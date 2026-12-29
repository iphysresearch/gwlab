"""Test exact time-symmetric Schwarzschild data on the real nested mesh."""
import sys, json
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'nr'))
import sample as s
b,t,c=s._read(root/'run/plunge/bin/binary.z4c.00000.bin')
b['v']=0.
b['v'][:,[1,4,6]]=1.
xyz=np.indices((8,)*3)[::-1]+.5
for block in b:
    grid=block['bounds'][::2,None,None,None]+1.6*xyz/2**block['logical'][3]
    radius=np.linalg.norm(grid,axis=0)
    block['v'][0]=(1+.5/radius)**-4
    block['v'][18]=(1-.5/radius)/(1+.5/radius)
s._read=lambda path: (b,t,c)
a,d=s.sample(None)
p=(np.indices((21,41,41))-np.array([0,20,20])[:,None,None,None])*.3
r=np.maximum(1e-30,np.linalg.norm(p,axis=0))
u=np.max(abs(p),axis=0)
ref=48/(r*(1+.5/r)**2)**6
rel=abs((10**a[10])/ref-1)
report={'diagnostics':d}
for label,mask in [('fine',u<1.5),('edge1',(u>=1.49)&(u<2)),('mid',(u>2)&(u<2.9)),('edge2',(u>=2.9)&(u<3.4)),('outer',(u>=3.4)&(u<5.9)),('last',u>=5.9),('all',(u>=0))]:
    m=mask&(a[10]>-19)
    err=np.quantile(rel[m],[.5,.9,.99,1]).tolist()
    diff=np.quantile(abs(a[4,m]-(1+.5/r[m])**-4),[.5,.9,.99,1]).tolist()
    print(label,err,diff)
    report[label]=dict(n=int(m.sum()),relativeKP=err,absGxx=diff)
assert report['all']['relativeKP'][1]<.1
Path('interface-audit.json').write_text(json.dumps(report,allow_nan=False,indent=2))
