from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'src/pgen/z4c'
s=(p/'z4c_one_puncture.cpp').read_text()
s=s.replace('#include <cmath>','#include <cmath>\n#include <fstream>')
a=s.index('  Real ADM_mass =');b=s.index('  adm::ADM::ADM_vars',a)
s=s[:a]+'''  std::ifstream f("correction.bin",std::ios::binary);
  double par[12]; f.read((char*)par,sizeof(par));
  std::vector<double> data(320*320*320);
  f.read((char*)data.data(),sizeof(double)*data.size());
  if (!f) std::abort();
  const double *U=data.data();
''' +s[b:]
a=s.index('    x1v -=');b=s.index('  });',a)
s=s[:a]+'''    const double X[3]={x1v,x2v,x3v};
    double p=1, A[3][3]={};
    for (int c=0;c<2;++c){
      const double *v=par+4+4*c;
      const double R=sqrt((X[0]-v[0])*(X[0]-v[0])+X[1]*X[1]+X[2]*X[2]);
      const double n[3]={(X[0]-v[0])/R,X[1]/R,X[2]/R};
      const double P[3]={v[1],v[2],0},B[3]={-v[3]*n[1],v[3]*n[0],0};
      double D=P[0]*n[0]+P[1]*n[1];
      p+=0.5*par[c+2]/R;
      for(int a=0;a<3;++a)for(int b=a;b<3;++b)
       A[a][b]+=1.5/(R*R)*(P[a]*n[b]+P[b]*n[a]-((a==b)-n[a]*n[b])*D)+3/(R*R*R)*(B[a]*n[b]+B[b]*n[a]);
    }
    double rho=sqrt(X[0]*X[0]+X[1]*X[1]+X[2]*X[2]);
    if(rho<8.8){
      int i0[3]; double w[3][4];
      for(int a=0;a<3;++a){
       double t=X[a]/par[0]+160;
       i0[a]=(int)t-1;t=t-i0[a]-1;
       w[a][0]=-t*(t-1)*(t-2)/6;w[a][1]=(t+1)*(t-1)*(t-2)/2;
       w[a][2]=-(t+1)*t*(t-2)/2;w[a][3]=(t+1)*t*(t-1)/6;
      }
      double u=0;
      for(int j0=0;j0<4;++j0)for(int j1=0;j1<4;++j1)for(int j2=0;j2<4;++j2)
        u+=U[i0[0]+j0+320*(i0[1]+j1+320*(i0[2]+j2))]*w[0][j0]*w[1][j1]*w[2][j2];
      double mix=fmin(1.,fmax(0.,(rho-6.)/2.8));mix=mix*mix*(3.-2.*mix);
      p+=(1.-mix)*u+mix*par[1]/rho;
    }else p+=par[1]/rho;
    adm.psi4(m,k,j,i)=p*p*p*p;
    for(int a=0;a<3;++a)for(int b=a;b<3;++b){
      adm.g_dd(m,a,b,k,j,i)=(a==b?p*p*p*p:0.);
      adm.vK_dd(m,a,b,k,j,i)=A[a][b]/(p*p);
    }
'''+s[b:]
(p/'gwlab25.cpp').write_text(s.replace('OnePuncture initialized','GWLab BY binary initialized'))
