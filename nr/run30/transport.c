#include <mpi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
/* Run under the same launcher and environment as the distributed job. */
int main(int argc, char **argv) {
  MPI_Init(&argc,&argv);
  int id,size,local,len;
  MPI_Comm shared;
  MPI_Comm_rank(MPI_COMM_WORLD,&id);
  MPI_Comm_size(MPI_COMM_WORLD,&size);
  MPI_Comm_split_type(MPI_COMM_WORLD,MPI_COMM_TYPE_SHARED,0,MPI_INFO_NULL,&shared);
  MPI_Comm_size(shared,&local);
  MPI_Comm_free(&shared);
  char name[MPI_MAX_PROCESSOR_NAME]={0};
  MPI_Get_processor_name(name,&len);
  char *hosts=calloc(size,sizeof(name));
  MPI_Allgather(name,sizeof(name),MPI_CHAR,hosts,sizeof(name),MPI_CHAR,MPI_COMM_WORLD);
  int nodes=0;
  for(int i=0;i<size;i++) {
    int first=1;
    for(int j=0;j<i;j++)
      if(strcmp(hosts+i*sizeof(name),hosts+j*sizeof(name))==0) first=0;
    nodes+=first;
  }
  free(hosts);
  int largest,smallest;
  MPI_Reduce(&local,&largest,1,MPI_INT,MPI_MAX,0,MPI_COMM_WORLD);
  MPI_Reduce(&local,&smallest,1,MPI_INT,MPI_MIN,0,MPI_COMM_WORLD);
  const int n=262144;
  double *a=malloc(n*sizeof(double)),*b=malloc(n*sizeof(double));
  for (int i=0;i<n;i++) a[i]=i+id;
  int left=(id+size-1)%size;
  MPI_Sendrecv(a,n,MPI_DOUBLE,(id+1)%size,1,b,n,MPI_DOUBLE,left,1,
               MPI_COMM_WORLD,MPI_STATUS_IGNORE);
  int good=1,all;
  for(int i=0;i<n;i++) if (b[i]!=i+left) good=0;
  free(a); free(b);
  MPI_Allreduce(&good,&all,1,MPI_INT,MPI_MIN,MPI_COMM_WORLD);
  if(!id) printf("{\"hosts\":%d,\"ranks\":%d,\"sharedMin\":%d,\"sharedMax\":%d,"
                 "\"bytesPerRank\":%d,\"correct\":%s}\n",nodes,size,smallest,largest,
                 (int)(sizeof(double)*n),all?"true":"false");
  MPI_Finalize();
  return all?0:1;
}
