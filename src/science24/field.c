// All distances in code masses. The stationary snapshot is exact Kerr for
// one body. The binary ADM prescription is an illustrative Lorentzian metric.
// No fitted screen-space deflection or image displacement is used here.
typedef unsigned int u32;
typedef struct {double x,y,z;} V;
typedef struct {V c;double m,a,cut;} Body;
typedef struct {V x,p;} Phase;
typedef struct {V x,l,dr;double r,f,w,h,D,b;} Local;
static Body body[2]; static int nb;
static V eye,right,down;
static double sc,clipDepth;
static u32 buf[1000*520];
static double shell[401][10];
static double rInner=100,rOuter=200;
// The actual areal domain changes at each extraction time. Clip the last
// interpolation cell as well, even if its far endpoint is already zero.
void limits(double rmin,double rmax){
 rInner=rmin<100?100:rmin;
 rOuter=rmax>200?200:rmax;
}
static double dbg[32];
static inline double sq(double x){return x*x;}
static inline double min(double a,double b){return a<b?a:b;}
static inline double max(double a,double b){return a>b?a:b;}
static inline double cut(double x){return min(1,max(0,x));}
static inline double root(double x){return __builtin_sqrt(x);}
static inline double dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V add(V a,V b){return (V){a.x+b.x,a.y+b.y,a.z+b.z};}
static inline V mul(V a,double v){return (V){a.x*v,a.y*v,a.z*v};}
static inline V sub(V a,V b){return add(a,mul(b,-1));}
static inline V unit(V x){return mul(x,1/root(dot(x,x)));}
static inline Phase move(Phase a,Phase d,double t){return (Phase){add(a.x,mul(d.x,t)),add(a.p,mul(d.p,t))};}
static inline u32 rgb(double r,double g,double b){return 0xff000000u|((u32)min(max(0,b),255)<<16)|((u32)min(max(0,g),255)<<8)|(u32)min(max(0,r),255);}
static inline u32 tint(V p){return rgb(p.x,p.y,p.z);}
static inline V mix(V a,V b,double z){return add(a,mul(sub(b,a),cut(z)));}
static inline double absd(double x){return __builtin_fabs(x);}
void configure(double ca,double sa,double ct,double st,double size,double slice,int n){
 eye=(V){sa*st,ca*st,ct};right=(V){ca,-sa,0};down=(V){sa*ct,ca*ct,-st};sc=size;clipDepth=slice;nb=n;
}
void hole(int i,double x,double y,double z,double m,double spin){
 body[i]=(Body){{x,y,z},m,m*spin,m*(1+root(max(0,1-spin*spin)))};
}
u32 *pixels(void){return buf;}
double *modes(void){return &shell[0][0];}
double *info(void){return dbg;}
static inline double kerr(V x,double a,double *D){
 double b=dot(x,x)-a*a;
 *D=root(b*b+4*a*a*x.z*x.z);
 return root(max(1e-12,.5*(b+*D)));
}
// Dominant curvature magnitude in an isolated Kerr chart:
// |K + i P| = 48 m^2 / (r^2 + a^2 cos^2(theta))^3. D is Sigma.
// Add magnitudes only in the binary model, not a tensor superposition.
double strength(double x,double y,double z){
 V p={x,y,z};double total=0;
 for(int i=0;i<nb;i++){
  Body b=body[i];double D,r=kerr(sub(p,b.c),b.a,&D);
  if(r<b.cut)return -1;
  total+=48*sq(b.m)/(D*D*D);
 }
 return total;
}
// Past-directed Hamiltonian with s = -t. q is minus the future covariant
// spatial momentum. H=(sqrt(B |q|^2 - sum f_j(l_j.q)^2)+sum f_j l_j.q)/B.
static inline double rhs(Phase a,Phase *der,double *dist){
 Local src[2];
 double B=1,L=0,p2=dot(a.p,a.p),U=p2;
 V up=a.p,beta={0,0,0};*dist=1e6;
 for(int j=0;j<nb;j++){
  Body b=body[j];
  V x=sub(a.x,b.c);
  double spin=b.a,D,r=kerr(x,spin,&D);
  if(r<=b.cut*1.009)return -1;
  *dist=min(*dist,r);
  double h=r*r+spin*spin,f=2*b.m*r/D;
  V l={(r*x.x+spin*x.y)/h,(r*x.y-spin*x.x)/h,x.z/r};
  double w=dot(l,a.p);
  B+=f;L+=f*w;U+=f*(p2-w*w);
  up=add(up,mul(sub(a.p,mul(l,w)),f));beta=add(beta,mul(l,f));
  V dr={r*x.x/D,r*x.y/D,x.z*h/(r*D)};
  src[j]=(Local){x,l,dr,r,f,w,h,D,spin};
 }
 double v=root(U),H=(v+L)/B;
 der->x=mul(add(mul(up,1/v),beta),1/B);
 V dp={0,0,0};
 for(int j=0;j<nb;j++){
  Local s=src[j];double r=s.r,f=s.f,w=s.w,D=s.D,h=s.h,spin=s.b;
  V p=a.p,x=s.x,l=s.l;
  // grad Sigma = 4 r grad r - 2 x
  V df=mul(add(mul(s.dr,1/r-4*r/D),mul(x,2/D)),f);
  V dw={(r*p.x-spin*p.y)/h,(spin*p.x+r*p.y)/h,p.z/r};
  dw=add(dw,mul(s.dr,((x.x-2*r*l.x)*p.x+(x.y-2*r*l.y)*p.y)/h-l.z*p.z/r));
  dp=add(dp,add(mul(df,(H-w-(p2-w*w)/(2*v))/B),mul(dw,f*(w/v-1)/B)));
 }
 der->p=dp;
 return H;
}
// Orthographic bundle, initialized nearly parallel in the asymptotic region.
// Integrate with radial step control; classify capture at an excision surface.
// A ray exhausting the finite budget is reported separately.
static inline int trace(double x,double y,double step,int budget,V *out,int debug,int fine){
 Phase a={add(mul(eye,160),add(mul(right,x),mul(down,y))),mul(eye,-1)},d,e;
 // Normalize E=1 along the initial radial direction. For a central
 // Schwarzschild hole this leaves L=b and thus screen distance b=L/E.
 V radial=unit(a.x);
 for(int k=0;k<3;k++){
  double radius,energy=rhs(a,&d,&radius);
  a.p=add(a.p,mul(radial,(1-energy)/dot(d.x,radial)));
 }
 double maxerr=0,E=0,mind=1e6;
 for(int j=0;j<budget;j++){
  double r,energy=rhs(a,&d,&r);
  if(debug){dbg[0]=j;dbg[1]=maxerr;dbg[2]=mind;dbg[3]=a.x.x;dbg[4]=a.x.y;dbg[5]=a.x.z;}
  if(energy<0)return 1;
  if(j==0)E=energy;
  if(debug){mind=min(mind,r);maxerr=max(maxerr,absd(energy/E-1));}
  if(j>2 && dot(a.x,a.x)>160*160 && dot(a.x,d.x)>0){
   *out=unit(a.p);
   if(debug){dbg[6]=out->x;dbg[7]=out->y;dbg[8]=out->z;}
   return 0;
  }
  double ds=step*r;
  if(rhs(move(a,d,ds*.5),&e,&r)<0)return 1;
  if(fine){
   Phase f,g;
   if(rhs(move(a,e,ds*.5),&f,&r)<0||rhs(move(a,f,ds),&g,&r)<0)return 1;
   a=move(move(move(move(a,d,ds/6),e,ds/3),f,ds/3),g,ds/6);
  }else a=move(a,e,ds);
 }
 return 2;
}
int probe(double x,double y,double step,int budget){V q;return trace(x,y,step,budget,&q,1,1);}
static inline double fract(double x){return x-__builtin_floor(x);}
static inline double stripe(double x,double width){return cut(1-absd(fract(x+.5)-.5)/width);}
static inline double hash(int a,int b,int c){
 u32 p=(u32)a*1566083941u+(u32)b*3236612489u+(u32)c*214013u;
 p^=p>>16;p*=0x7feb352du;p^=p>>15;p*=0x846ca68bu;p^=p>>16;
 return p*(1./4294967296.);
}
// An original, static celestial calibration texture evaluated at escape direction.
// The displaced lines are great circles plus equally spaced declination bands.
static V sky(V n){
 double a=n.x*.69+n.y*.7238,b=n.z*.91+(n.y*.69-n.x*.7238)*.4146;
 double c=(n.y*.69-n.x*.7238)*.91-n.z*.4146;
 double milky=b+.24*a-.06;
 double band=1/(1+sq(milky*12));
 double grain=0;
 for(int k=6;k<90;k*=2){
  double xx=(a+2)*k,yy=(b+2)*k,zz=(c+2)*k;
  int X=xx,Y=yy,Z=zz;
  double A=fract(xx),B=fract(yy),C=fract(zz);
  A=A*A*(3-2*A);B=B*B*(3-2*B);C=C*C*(3-2*C);
  double noise=0;
  for(int i=0;i<=1;i++)for(int j=0;j<=1;j++)for(int z=0;z<=1;z++)
   noise+=hash(X+i,Y+j,Z+z)*(i?A:1-A)*(j?B:1-B)*(z?C:1-C);
  grain+=noise*.25;
 }
 band*=min(1.5,grain*grain*3.5);
 V p=mix((V){7,16,33},(V){32,78,115},grain*.73+band*.45);
 p=add(p,mul(mix((V){66,102,150},(V){238,144,63},.5+.5*a),band*.87));
 double g=0;
 for(int j=0;j<6;j++){
  const double cs[]={1,.8660254,.5,0,-.5,-.8660254},sn[]={0,.5,.8660254,1,.8660254,.5};
  g=max(g,cut(1-absd(a*cs[j]+c*sn[j])/.004));
 }
 double l=stripe(b*4,.017);
 p=add(p,mul((V){83,157,177},max(l,g)*.85));
 p=add(p,mul((V){222,135,41},cut(1-absd(b)/.008)));
 double xx=(a+1.1)*78,yy=(b+1.1)*78,zz=(c+1.1)*78;
 double h=hash((int)xx,(int)yy,(int)zz);
 double dist=sq(fract(xx)-.5)+sq(fract(yy)-.5)+sq(fract(zz)-.5);
 if(h>.90)p=add(p,mul((V){250,233,200},cut((h-.90)*16)*cut(1-dist/.13)));
 return p;
}
// Shell interpolation is performed at fixed retarded time in JS. Coefficients
// use the SXS spin-weight -2 basis, m=-2,-1,0,1,2. Return M^2 Re Psi4.
double wave(double x,double y,double z){
 double r=root(x*x+y*y+z*z),s2=x*x+y*y;
 if(!(r>=rInner&&r<=rOuter))return 0;
 double jf=(r-100)*4;int k=min(399,(int)jf);
 double d=jf-k;double *a=shell[k],*b=shell[k+1];
 double v=z/r,s=root(s2)/r,u=1-v,p=1+v;
 double c1=s2==0?1:x/root(s2),s1=s2==0?0:y/root(s2),c2=c1*c1-s1*s1,q2=2*s1*c1;
 double mask[10]={u*u*c2,u*u*q2,2*s*u*c1,2*s*u*s1,2.44948974278*s*s,0,2*s*p*c1,-2*s*p*s1,p*p*c2,-p*p*q2};
 double amp=0;
 for(int j=0;j<10;j++)amp+=((1-d)*a[j]+d*b[j])*mask[j];
 return .15769578262626*amp/r;
}
static V volume(V p,int kind,int steps){
 double R=kind==1?8:196,s=R*R-dot(p,p);
 V base={5,16,29};
 if(s<=0)return base;
 double near=root(s),dz=2*R/steps;
 double sum=0;V c={0,0,0};
 for(double z=min(near,clipDepth*R);z>=-near&&sum<.997;z-=dz){
  V a=add(p,mul(eye,z));
  double alpha; V ink;
  if(kind==1){
   double k=strength(a.x,a.y,a.z);
   if(k<0){alpha=1;ink=(V){2,5,12};}
   else{
    // map log10 K to colour, low density outlines at half decades
    union {double x;unsigned long long u;} bits={.x=k};int e=(int)(bits.u>>52)-1022;bits.u=(bits.u&((1ULL<<52)-1))|(1022ULL<<52);double t=bits.x;
    double value=(e-1+(t*2-1)*(1.34655-.34655*(t*2-1)))*.30103;
    double v=cut((value+4.3)/4.8);
    ink=v<.48?mix((V){17,63,145},(V){79,223,238},v/.48):mix((V){79,223,238},(V){255,148,56},(v-.48)/.52);
    ink=mix(ink,(V){255,244,190},(value+.45)*1.16);
    alpha=cut(dz*v*(.12+v*.75+1.95*stripe(value*2,.105)));
   }
  }else{
   double y=wave(a.x,a.y,a.z)*2600;
   double v=min(1,absd(y));
   ink=mix(y>0?(V){223,100,35}:(V){25,96,190},y>0?(V){255,235,145}:(V){112,246,255},root(v));
   // Fixed opacity transfer across cases, proportional to |Psi4|^(3/4).
   alpha=cut(dz*.146*root(v)*root(root(v)));
  }
  alpha*=1-sum;c=add(c,mul(ink,alpha));sum+=alpha;
 }
 return add(c,mul(base,1-sum));
}
void render(int kind,int w,int h,int first,int rows,int quality){
 double step=quality?.13:.135;
 int n=quality?320:275;
 for(int j=first;j<first+rows;j++)for(int i=0;i<w;i++){
  double x=(i+.5-w*.5)*sc,y=(j+.5-h*.5)*sc;
  V color;
  if(kind==0){
   V t;int code=trace(x,y,step,n,&t,0,quality);
   color=code==0?sky(t):code==1?(V){1,4,10}:(V){14,22,33};
  }else color=volume(add(mul(right,x),mul(down,y)),kind,quality?165:82);
  buf[(j-first)*w+i]=tint(color);
 }
}
