"""Generate two diagnostic drivers for an isolated split at cycle 336.
Only for reproduction of this short test. Never continue a science run with them.
"""
import sys
from pathlib import Path

original,dest=map(Path,sys.argv[1:])
s=original.read_text()
line='  InitBoundaryValuesAndPrimitives(pmesh);'
if s.count(line)!=1:raise ValueError('AthenaK driver revision mismatch')
s=s.replace(line,'  if (!res_flag) InitBoundaryValuesAndPrimitives(pmesh);')
for d in ['v1','v2']:(dest/d).mkdir(exist_ok=True,parents=True)
(dest/'v1/driver.cpp').write_text(s)
s='#include <fstream>\n'+s
s=s.replace('  if (!res_flag) InitBoundaryValuesAndPrimitives(pmesh);','''  if (!res_flag) InitBoundaryValuesAndPrimitives(pmesh);
  if(res_flag && getenv("GW_LOAD")) {
    auto &v=pmesh->pmb_pack->pz4c->coarse_u0;
    std::ifstream fp(getenv("GW_LOAD"),std::ios::binary);
    fp.read((char*)v.data(),v.size()*sizeof(Real));
    if(!fp)abort();
  }
''')
s=s.replace('  // cycle through output Types and load data / write files','''  if(getenv("GW_SAVE")) {
    auto &v=pmesh->pmb_pack->pz4c->coarse_u0;
    std::ofstream fp(getenv("GW_SAVE"),std::ios::binary);
    fp.write((char*)v.data(),v.size()*sizeof(Real));
    if(!fp)abort();
  }
  // cycle through output Types and load data / write files''')
(dest/'v2/driver.cpp').write_text(s)
