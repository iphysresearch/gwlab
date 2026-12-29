"""ADM -> electric/magnetic Weyl curvature and constraint residuals, single slice.

The argument arrays are covariant g_ij and K_ij, component order
xx,xy,xz,yy,yz,zz, storage (6,nz,ny,nx) on a uniform Cartesian grid.
K_ij = -L_n g_ij/2, orientation epsilon_xyz = +sqrt(det g), c = G = M = 1.
Absolute curvature is insensitive to the choice of orientation / sign of K_ij.
Vacuum equations are assumed, hence the outputs represent Weyl invariants even
when constraint violations preclude interpreting them as full Riemann invariants.
No extrapolation or smoothing of singularities. Keep boundary and puncture masks
when displaying the result. Only the centered interior has full fourth order.
"""
import ctypes
import functools
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import numpy as np

_SOURCE = r"""
#include <algorithm>
#include <atomic>
#include <cmath>
#include <thread>
#include <vector>
#include <cstddef>
using namespace std;
using I = ptrdiff_t;
using T = double[3][3];
#define FOR(i) for(int i=0;i<3;++i)
#define SYM(i,j) FOR(i) for(int j=i;j<3;++j)
static constexpr int c[3][3] = {{0,1,2},{1,3,4},{2,4,5}};

// Five-point stencils on [i-a, i+4-a].  Subtract the central value before
// differentiating, so flat metrics including arbitrary constants cancel exactly.
static constexpr double deriv[5][5] = {
  {-25,48,-36,16,-3},{-3,-10,18,-6,1},{1,-8,0,8,-1},
  {-1,6,-18,10,3},{3,-16,36,-48,25}
};
static constexpr double deriv2[5][5] = {
  {35,-104,114,-56,11},{11,-20,6,4,-1},{-1,16,-30,16,-1},
  {-1,4,6,-20,11},{11,-56,114,-104,35}
};
static inline int offset(int i,int n){return i<2?i:(i>=n-2?i-n+5:2);}
static inline void left(T a,T b,T o){
  FOR(i) FOR(j) o[i][j]=a[i][0]*b[0][j]+a[i][1]*b[1][j]+a[i][2]*b[2][j];
}
static inline double contract(T a,T b){
  double v=0;FOR(i) FOR(j) v+=a[i][j]*b[j][i];return v;
}
static inline double tr(T a){return a[0][0]+a[1][1]+a[2][2];}
extern "C" int gw_curvature(const double *g,const double *k,double *out,
                              int nx,int ny,int nz,double h,int workers){
  I m=I(nx)*ny,n=m*nz,stride[3]={1,nx,m};
  double w=1/(12*h),w2=w/h;
  atomic<int> next{0},bad{0};
  auto evaluate=[&](){
    for(;;){
      int z=next.fetch_add(1);if(z>=nz)return;
      for(int y=0;y<ny;++y)for(int x=0;x<nx;++x){
        int offset0[3]={offset(x,nx),offset(y,ny),offset(z,nz)};
        I p=m*z+nx*y+x;
        T G,K,Q,dk[3],dg[3],dd[3][3],A[3],Gamma[3],R,U,V,E,B,Bu,Eu,Ru;
        SYM(i,j){
          const double *v=g+c[i][j]*n+p,*l=k+c[i][j]*n+p;
          G[j][i]=G[i][j]=*v;K[j][i]=K[i][j]=*l;
          FOR(d){
            int a=offset0[d];
            double dv=0,dl=0,ddv=0;
            for(int r=0;r<5;++r){
              I q=stride[d]*(r-a);
              dv+=deriv[a][r]*(v[q]-*v);dl+=deriv[a][r]*(l[q]-*l);
              ddv+=deriv2[a][r]*(v[q]-*v);
            }
            dg[d][i][j]=dg[d][j][i]=dv*w;
            dk[d][i][j]=dk[d][j][i]=dl*w;
            dd[d][d][i][j]=dd[d][d][j][i]=ddv*w2;
            for(int e=d+1;e<3;++e){
              int b=offset0[e];double mix=0;
              for(int r=0;r<5;++r){
                if(r==a)continue;
                I u=stride[d]*(r-a);
                for(int s=0;s<5;++s){
                  if(s==b)continue;
                  I t=stride[e]*(s-b);
                  mix+=deriv[a][r]*deriv[b][s]*((v[u+t]-v[t])-(v[u]-*v));
                }
              }
              dd[d][e][i][j]=dd[d][e][j][i]=dd[e][d][i][j]=dd[e][d][j][i]=mix*w*w;
            }
          }
        }
        // Positive definite gamma and its inverse Q by cofactors.
        SYM(i,j){
          int u=(i+1)%3,v=(i+2)%3,s=(j+1)%3,t=(j+2)%3;
          Q[i][j]=Q[j][i]=G[u][s]*G[v][t]-G[u][t]*G[v][s];
        }
        double det=G[0][0]*Q[0][0]+G[0][1]*Q[0][1]+G[0][2]*Q[0][2];
        if(!(det>0&&G[0][0]>0&&Q[2][2]>0)){bad++;continue;}
        FOR(i) FOR(j) Q[i][j]/=det;
        // A_mij = Gamma_mij, Gamma[m][i][j] = Gamma^m_ij.
        FOR(a) SYM(i,j) A[a][i][j]=A[a][j][i]=.5*(dg[i][a][j]+dg[j][a][i]-dg[a][i][j]);
        FOR(a) SYM(i,j){
          double t=0;FOR(b)t+=Q[a][b]*A[b][i][j];Gamma[a][i][j]=Gamma[a][j][i]=t;
        }
        left(Q,K,U);
        double tau=tr(U),k2=contract(U,U);
        SYM(i,j){
          double r=0;
          FOR(a) FOR(b){
            double v=.5*(dd[a][i][b][j]+dd[a][j][b][i]-dd[i][j][a][b]-dd[a][b][i][j]);
            FOR(u) v+=A[u][i][b]*Gamma[u][j][a]-A[u][i][j]*Gamma[u][a][b];
            r+=Q[a][b]*v;
          }
          R[i][j]=R[j][i]=r;
          double e=r+tau*K[i][j];
          FOR(u)e-=K[i][u]*U[u][j];
          E[i][j]=E[j][i]=e;
        }
        left(Q,R,Ru);
        double scalar=tr(Ru),H=scalar+tau*tau-k2;
        // C_abc = D_a K_bc - D_b K_ac. V_ij = C_(i+1)(i+2)j.
        T C[3];
        FOR(i) FOR(j){
          int a=(i+1)%3,b=(i+2)%3;
          double u=dk[a][b][j]-dk[b][a][j];
          FOR(l)u+=Gamma[l][b][j]*K[a][l]-Gamma[l][a][j]*K[b][l];
          C[a][b][j]=u;C[b][a][j]=-u;C[i][i][j]=0;V[i][j]=u;
        }
        double momentum[3]={};
        FOR(i) FOR(j) FOR(a) momentum[i]+=Q[j][a]*C[j][i][a];
        double m2=0;
        FOR(i) FOR(j) m2+=Q[i][j]*momentum[i]*momentum[j];
        T curl;
        left(G,V,curl);
        double inv=1/sqrt(det);
        FOR(i) FOR(j){
          B[i][j]=.5*inv*(curl[i][j]+curl[j][i]);
          E[i][j]-=H/3*G[i][j];
        }
        left(Q,B,Bu);left(Q,E,Eu);
        double bt=tr(Bu)/3;
        FOR(i)Bu[i][i]-=bt;
        double e2=contract(Eu,Eu),b2=contract(Bu,Bu),eb=contract(Eu,Bu);
        double psi=8*(e2-b2),dual=16*eb;
        // Near-flat zones can have tiny denominators. Hrel is diagnostic only.
        double rel=abs(H)/(sqrt(max(0.,contract(Ru,Ru)))+tau*tau+k2+1e-30);
        double vals[]={hypot(psi,dual),H,psi,dual,e2,b2,sqrt(max(m2,0.)),scalar,rel};
        for(unsigned v=0;v<sizeof(vals)/sizeof(double);v++){
          if(!isfinite(vals[v]))bad++;
          out[n*v+p]=vals[v];
        }
      }
    }
  };
  vector<thread> pool;
  for(int w=1;w<workers;++w)pool.emplace_back(evaluate);
  evaluate();
  for(auto &w:pool)w.join();
  return bad;
}
"""
_FIELDS = ('absKP','H','Kretschmann','Pontryagin','E2','B2','momentum','R3','Hrel')

@functools.lru_cache(maxsize=1)
def _kernel():
    with tempfile.TemporaryDirectory(prefix='gwlab25-curvature-') as tmp:
        lib = Path(tmp)/'kernel.so'
        subprocess.run([os.getenv('CXX','c++'),'-std=c++17','-O3','-fPIC',
            '-dynamiclib' if sys.platform=='darwin' else '-shared','-pthread',
            '-x','c++','-','-o',str(lib)],input=_SOURCE,text=True,check=True)
        fn=ctypes.CDLL(str(lib)).gw_curvature
        fn.restype=ctypes.c_int
        fn.argtypes=[ctypes.c_void_p]*3+[ctypes.c_int]*3+[ctypes.c_double,ctypes.c_int]
        return fn

def curvature(g,k,h):
    """Compute local fields with fourth-order centered differences in the interior.

    absKP = |8(E:E - B:B) + i 16 E:B|. H = R3 + (tr K)^2 - K:K.
    momentum is the norm of the momentum constraint. Pontryagin uses +16 E:B.
    Hrel = abs(H) / (sqrt(R_ij R^ij) + (tr K)^2 + K:K + 1e-30).
    Radius-two centered stencil, biased derivatives in the two boundary layers.
    Returns float64 grids in [z,y,x] order without dropping boundary layers.
    """
    g,k=(np.ascontiguousarray(v,dtype=np.float64) for v in (g,k))
    if g.shape!=k.shape or g.ndim!=4 or g.shape[0]!=6 or min(g.shape[1:])<5:
        raise ValueError('Expected g and k shaped (6,nz,ny,nx), each spatial axis >= 5.')
    if not np.isfinite(h) or h<=0 or not np.isfinite(g).all() or not np.isfinite(k).all():
        raise ValueError('Nonfinite inputs or nonpositive grid spacing.')
    nz,ny,nx=g.shape[1:]
    out=np.empty((len(_FIELDS),nz,ny,nx),dtype=np.float64)
    workers=max(1,min(nz,os.cpu_count() or 1,int(os.getenv('GW_CURV_THREADS',8))))
    bad=_kernel()(g.ctypes.data,k.ctypes.data,out.ctypes.data,nx,ny,nz,float(h),workers)
    if bad:
        raise ValueError(f'Non-positive-definite spatial metric or invalid curvature ({bad}).')
    return dict(zip(_FIELDS,out))
