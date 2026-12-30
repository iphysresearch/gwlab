"""Instrument the NR28 CPU Z4c restart hooks for shared-file, GID-indexed MPI-IO."""
from pathlib import Path
import sys, hashlib
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from run28.patch import patch as serial

MPI=r"""
// The native RST contains the fine grid in global block order. This sidecar
// contains only active coarse blocks in that same order. Rank count is not a key.
static void GW29Transfer(MPI_File fp, MPI_Offset pos, void *ptr, MPI_Offset bytes, bool save) {
  char *buf=static_cast<char *>(ptr);
  while (bytes>0) {
    int count=static_cast<int>(std::min<MPI_Offset>(bytes,1LL<<26)),done=0;
    MPI_Status status;
    int rc=save?MPI_File_write_at(fp,pos,buf,count,MPI_BYTE,&status):
                MPI_File_read_at(fp,pos,buf,count,MPI_BYTE,&status);
    GW28Check(rc==MPI_SUCCESS && MPI_Get_count(&status,MPI_BYTE,&done)==MPI_SUCCESS
              && done==count);
    buf+=count; pos+=count; bytes-=count;
  }
}
static bool GW29IO(Mesh *m,int phase) {
  GW28Mode(m);
  static_assert(sizeof(Real)==8 && sizeof(int)==4,"binary64 and int32 required");
  Kokkos::fence();
  const bool save=phase>=0;
  const int rank=global_variable::my_rank;
  auto &v=m->pmb_pack->pz4c->coarse_u0;
  const std::int64_t stride=v.stride_0();
  const std::int64_t n=m->nmb_total;
  GW28Check(v.span_is_contiguous() && v.extent(0)>=m->nmb_thisrank &&
            v.stride_4()==1 && stride*v.extent(0)==v.size());
  std::int64_t hdr[5]={290001,m->ncycle,n,stride*n,phase};
  Real time=m->time;
  MPI_Offset ages=sizeof(int)*n, first=sizeof(hdr)+sizeof(time)+ages;
  MPI_Offset length=first+sizeof(Real)*stride*n;
  std::string file="rst/gw29-"+std::to_string(m->ncycle)+
                      (phase?"-pre":"-post")+".state";
  auto *name=std::getenv("GWLAB_AMR_STATE");
  GW28Check(save || name!=nullptr);
  std::string temp=save?file+".partial":std::string(name);
  MPI_File fp;
  int mode=save?(MPI_MODE_CREATE|MPI_MODE_WRONLY):MPI_MODE_RDONLY;
  GW28Check(MPI_File_open(MPI_COMM_WORLD,temp.c_str(),mode,MPI_INFO_NULL,&fp)==MPI_SUCCESS);
  if (save) GW28Check(MPI_File_set_size(fp,length)==MPI_SUCCESS);
  else {
    MPI_Offset size;
    GW28Check(MPI_File_get_size(fp,&size)==MPI_SUCCESS && size==length);
  }
  if (!save || rank==0) {
    GW29Transfer(fp,0,hdr,sizeof(hdr),save);
    GW29Transfer(fp,sizeof(hdr),&time,sizeof(time),save);
    GW28Check(hdr[0]==290001 && hdr[1]==m->ncycle && hdr[2]==n && hdr[3]==stride*n &&
            (hdr[4]==0||hdr[4]==1) && time==m->time);
    GW29Transfer(fp,sizeof(hdr)+sizeof(time),m->pmr->ncyc_since_ref.data(),ages,save);
  }
  MPI_Offset block=sizeof(Real)*stride;
  GW29Transfer(fp,first+block*m->gids_eachrank[rank],v.data(),block*m->nmb_thisrank,save);
  GW28Check(MPI_File_close(&fp)==MPI_SUCCESS);
  if (save && rank==0) GW28Check(std::rename(temp.c_str(),file.c_str())==0);
  GW28Check(MPI_Barrier(MPI_COMM_WORLD)==MPI_SUCCESS);
  if (!rank) {
    std::cout<<"GW29 "<<(save?"save":"restore")<<" "<<m->ncycle<<" "<<n
             <<" "<<hdr[4]<<" "<<global_variable::nranks;
    for (int r=0;r<global_variable::nranks;r++) std::cout<<" "<<m->nmb_eachrank[r];
    std::cout<<std::endl;
  }
  return hdr[4]!=0;
}
static void GW28Write(Mesh *m,int phase) {
  if (m->ncycle!=0) GW29IO(m,phase);
}
static bool GW28Read(Mesh *m) {return GW29IO(m,-1);}
"""

def patch(text):
    text=serial(text).replace('global_variable::nranks == 1 && m->adaptive','m->adaptive')
    start=text.index('static void GW28Write(')
    end=text.index('void Driver::Initialize(',start)
    return text[:start]+MPI+'\n'+text[end:]

if __name__=='__main__':
    src,dst=map(Path,sys.argv[1:])
    if src.resolve()==dst.resolve():raise ValueError('Keep a pristine source')
    dst.write_text(patch(src.read_text()))
