"""Apply to the pinned AthenaK mesh source, in addition to the NR29 driver patch."""
import sys, hashlib
from pathlib import Path

ORIGINAL='72d8b31fc904f20643eb83a6fa552a001f172ad32ea031efcc8579b720fdc8bc'

SEND=r"""
  // GWLab NR30. Preserve both time-level arrays of surviving Z4c blocks by
  // global identity, including their ghost/padding cells. Native load balance
  // only sends selected sub-boxes. Kokkos Serial double precision CPU only.
  static_assert(sizeof(Real)==8);
  auto &fa=pz4c->u0;
  auto &ca=pz4c->coarse_u0;
  const auto nf=fa.stride_0(), nc=ca.stride_0();
  const int me=global_variable::my_rank;
  const auto &ix=pm->mb_indcs;
  if(ix.nx1!=ix.nx2 || ix.nx1!=ix.nx3 || ix.ng!=4 || ix.nx1<6 ||
     ix.nx1%2 || !fa.span_is_contiguous() || !ca.span_is_contiguous() ||
     fa.stride_4()!=1 || ca.stride_4()!=1 || nf+nc>2147483647) MPI_Abort(amr_comm,51);
  auto check30=[](int rc){if(rc!=MPI_SUCCESS) MPI_Abort(MPI_COMM_WORLD,52);};
  MPI_Comm halo30;
  check30(MPI_Comm_dup(amr_comm,&halo30));
  struct Transfer { int m,peer; std::vector<Real> payload; MPI_Request rq; };
  std::vector<Transfer> send30,recv30;
  Kokkos::fence();
  // The identical global destination order matches receives for each peer.
  for(int dest=0;dest<new_nmb_total;dest++){
    const int src=newtoold[dest];
    if(refine_flag.h_view(src)!=0) continue;
    const int from=pm->rank_eachmb[src],to=new_rank_eachmb[dest];
    if(from==to) continue;
    if(from==me){
      const int m=src-pm->gids_eachrank[from];
      send30.push_back({m,to,std::vector<Real>(nf+nc),{}});
      Real *ptr=send30.back().payload.data();
      std::copy_n(fa.data()+m*nf,nf,ptr);
      std::copy_n(ca.data()+m*nc,nc,ptr+nf);
    }else if(to==me) {
      recv30.push_back({dest-new_gids_eachrank[to],from,std::vector<Real>(nf+nc),{}});
    }
  }
  for(auto &v:recv30) check30(MPI_Irecv(v.payload.data(),nf+nc,MPI_DOUBLE,v.peer,0,halo30,&v.rq));
  for(auto &v:send30) check30(MPI_Isend(v.payload.data(),nf+nc,MPI_DOUBLE,v.peer,0,halo30,&v.rq));
"""
RECV=r"""
  Kokkos::fence();
  for(auto &v:send30) check30(MPI_Wait(&v.rq,MPI_STATUS_IGNORE));
  for(auto &v:recv30){
    MPI_Status status;
    int done;
    check30(MPI_Wait(&v.rq,&status));
    check30(MPI_Get_count(&status,MPI_DOUBLE,&done));
    if(done!=nf+nc) MPI_Abort(halo30,53);
    auto ptr=v.payload.data();
    // Only the ghosts are missing. Fail if native active data disagree.
    const auto ng=ix.ng;
    for(int iv=0;iv<fa.extent_int(1);iv++)
    for(int k=ng;k<ng+ix.nx1;k++) for(int j=ng;j<ng+ix.nx1;j++){
      auto row=&fa(v.m,iv,k,j,ng);
      auto offset=row-(fa.data()+v.m*nf);
      if(std::memcmp(row,ptr+offset,ix.nx1*sizeof(Real))!=0) MPI_Abort(halo30,54);
    }
    std::copy_n(ptr,nf,fa.data()+v.m*nf);
    std::copy_n(ptr+nf,nc,ca.data()+v.m*nc);
  }
  int sent=send30.size(),moved=0;
  check30(MPI_Reduce(&sent,&moved,1,MPI_INT,MPI_SUM,0,halo30));
  if(!me) std::cout<<"GW30 regrid "<<pm->ncycle<<" "<<new_nmb_total<<" "<<moved<<std::endl;
  check30(MPI_Comm_free(&halo30));
"""
REFRESH=r"""
    // Changed levels have no surviving block. Seed their padding from the
    // newly restricted state, never from the previous occupant of the slot.
    // The native routines then apply physical and coarse/fine boundary data.
    auto pack30=pmy_mesh->pmb_pack;
    const int ng=pmy_mesh->mb_indcs.ng;
    auto init30=[&](DvceArray5D<Real> &u,int b,int m){
      const int n=b+2*ng;
      auto clamp30=[&](int x){return std::max(ng,std::min(ng+b-1,x));};
      for(int v=0;v<u.extent_int(1);v++)
      for(int k=0;k<n;k++) for(int j=0;j<n;j++) for(int i=0;i<n;i++){
        int z=clamp30(k),y=clamp30(j),x=clamp30(i);
        if(x==i&&y==j&&z==k)continue;
        u(m,v,k,j,i)=u(m,v,z,y,x);
#ifdef GW30_PADDING_PROBE
        u(m,v,k,j,i)+=0.0001;
#endif
      }
    };
    pack30->pz4c->RestrictU(pdriver,0);
    Kokkos::fence();
    for(int m=0;m<pmy_mesh->nmb_thisrank;m++){
      if(!fc_amr_repair.h_view(m+pack30->gids))continue;
      init30(pack30->pz4c->u0,pmy_mesh->mb_indcs.nx1,m);
      init30(pack30->pz4c->coarse_u0,pmy_mesh->mb_indcs.cnx1,m);
    }
    // In the legacy 6-cell pilot the restricted width is 3 and the halo
    // is 4. A second exchange refreshes donors of the outer layer.
    const int sweeps30=pmy_mesh->mb_indcs.cnx1<ng ? 2 : 1;
    for(int i=0;i<sweeps30;i++) pdriver->InitBoundaryValuesAndPrimitives(pmy_mesh);
"""

def patch(text):
    if hashlib.sha256(text.encode()).hexdigest()!=ORIGINAL:
        raise ValueError('Use an unmodified d59a54b mesh_refinement.cpp')
    for marker,change in [
        ('#include <cstdint>', '#include <cstring>\n#include <vector>\n#include <cstdint>'),
        ('  // Step 4.\n  // Allocate send', SEND+'\n  // Step 4.\n  // Allocate send'),
        ('    CopyCC(pz4c->u0);','    CopyCC(pz4c->u0);\n    CopyCC(pz4c->coarse_u0);'),
        ('  // Step 10.\n  // General', RECV+'\n  // Step 10.\n  // General'),
        ('    pdriver->InitBoundaryValuesAndPrimitives(pmy_mesh);', REFRESH)]:
        if marker not in text:raise ValueError(marker)
        text=text.replace(marker,change,1)
    return text

if __name__=='__main__':
    src,dst=map(Path,sys.argv[1:])
    if src.resolve()==dst.resolve():raise ValueError('Keep pristine source')
    dst.write_text(patch(src.read_text()))
