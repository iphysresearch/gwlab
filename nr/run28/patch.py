"""Instrument a pinned AthenaK driver for CPU-only, single-rank vacuum Z4c.
Write a new source file instead of changing the original checkout.
"""
import sys
from pathlib import Path

helpers=r'''
// GWLab NR28. A periodic RST is emitted *before* the AMR transition,
// whereas the end-of-job RST follows that transition. Preserve both cases.
static void GW28Check(bool ok) {
  if (!ok) DriverFatalError(__FILE__,__LINE__,"invalid GW28 continuation state");
}

static void GW28Mode(Mesh *m) {
  auto *q = m->pmb_pack;
  GW28Check(global_variable::nranks == 1 && m->adaptive && q->pz4c &&
            !q->phydro && !q->pmhd && !q->prad && !m->pzoom && !q->pdyngr);
  GW28Check(Kokkos::SpaceAccessibility<Kokkos::HostSpace,
            decltype(q->pz4c->coarse_u0)::memory_space>::accessible);
}
static void GW28Write(Mesh *m, int pending) {
  GW28Mode(m);
  if (m->ncycle==0) return; // restart from input for cycle zero
  Kokkos::fence();
  auto &v=m->pmb_pack->pz4c->coarse_u0;
  const std::string file="rst/gw28-"+std::to_string(m->ncycle)+
                        (pending?"-pre":"-post")+".state";
  std::ofstream fp(file+".partial", std::ios::binary|std::ios::trunc);
  const std::int64_t hdr[]={280001,m->ncycle,m->nmb_total,
                          static_cast<std::int64_t>(v.size()),pending};
  fp.write(reinterpret_cast<const char *>(hdr),sizeof(hdr));
  fp.write(reinterpret_cast<const char *>(&m->time),sizeof(Real));
  fp.write(reinterpret_cast<const char *>(m->pmr->ncyc_since_ref.data()),
           sizeof(int)*m->nmb_total);
  fp.write(reinterpret_cast<const char *>(v.data()),sizeof(Real)*v.size());
  fp.close();
  GW28Check(fp.good() && std::rename((file+".partial").c_str(), file.c_str())==0);
}
static bool GW28Read(Mesh *m) {
  GW28Mode(m);
  auto &v=m->pmb_pack->pz4c->coarse_u0;
  auto *filename=std::getenv("GWLAB_AMR_STATE");
  GW28Check(filename!=nullptr);
  std::ifstream fp(filename, std::ios::binary);
  std::int64_t hdr[5]={};
  Real time{};
  fp.read(reinterpret_cast<char *>(hdr),sizeof(hdr));
  fp.read(reinterpret_cast<char *>(&time),sizeof(time));
  GW28Check(fp.good() && hdr[0]==280001 && hdr[1]==m->ncycle &&
            hdr[2]==m->nmb_total && hdr[3]==v.size() &&
            (hdr[4]==0||hdr[4]==1) && time==m->time);
  fp.read(reinterpret_cast<char *>(m->pmr->ncyc_since_ref.data()),
          sizeof(int)*m->nmb_total);
  fp.read(reinterpret_cast<char *>(v.data()),sizeof(Real)*v.size());
  GW28Check(fp.good() && fp.peek()==std::char_traits<char>::eof());
  return hdr[4]!=0;
}
'''

def patch(text):
    def change(old,new):
        nonlocal text
        if text.count(old)!=1: raise ValueError('AthenaK driver revision mismatch: '+old)
        text=text.replace(old,new)
    change('#include <iostream>','#include <iostream>\n#include <fstream>\n#include <cstdio>\n#include <cstdint>')
    s='void Driver::Initialize(Mesh *pmesh, ParameterInput *pin, Outputs *pout, bool res_flag) {'
    change(s,helpers+'\n'+s)
    change('  InitBoundaryValuesAndPrimitives(pmesh);','''  GW28Mode(pmesh);
  // Fine ghost cells are already present in the native restart.
  bool pending=false;
  if (!res_flag) InitBoundaryValuesAndPrimitives(pmesh);
  else pending=GW28Read(pmesh);''')
    change('    pmesh->NewTimeStep(tlim);\n    RefreshSTSCycleState(pmesh);','''    if (pending) pmesh->pmr->AdaptiveMeshRefinement(this, pin);
    pmesh->NewTimeStep(tlim);
    RefreshSTSCycleState(pmesh);''')
    change('          out->WriteOutputFile(pmesh, pin);\n        }\n      }\n\n      // AMR','''          out->WriteOutputFile(pmesh, pin);
          if (out->out_params.file_type=="rst") GW28Write(pmesh,1);
        }
      }

      // AMR''')
    change('    out->WriteOutputFile(pmesh, pin);\n  }\n\n  // call any problem','''    out->WriteOutputFile(pmesh, pin);
    if (out->out_params.file_type=="rst") GW28Write(pmesh,0);
  }

  // call any problem''')
    return text

if __name__=='__main__':
    src,dest=map(Path,sys.argv[1:])
    if src.resolve()==dest.resolve(): raise ValueError('Keep the original source')
    dest.write_text(patch(src.read_text()))
