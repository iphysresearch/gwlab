typedef unsigned int u32;
typedef struct {double x,y,z;} V;
typedef struct {V x,p;} Phase;
static V eye,right,down;
static double sc,clipDepth;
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
// Uniform spacing 0.30 M or 0.25 M in x,y,z. Equatorial parity, actual dump times.
// Variables: lapse, shift, inverse spatial metric, log10 M^4 |K+iP|.
enum {B=11, NT=84, CAP=49*49*25*50*B};
static int N=41,STEP=41*41*21*B;
static double dx=.30;
int layout(int n,int frames){
 if((n!=41&&n!=49)||frames<2||frames>NT||n*n*(n/2+1)*frames*B>CAP)return 0;
 N=n; STEP=N*N*(N/2+1)*B; dx=12./(N-1);
 return STEP;
}
static short data[CAP];
static double times[NT], report[12];
static u32 image[880*540];
static int nt;
static double tObs;
short *grid(void){return data;}
double *clockptr(void){return times;}
double *info(void){return report;}
u32 *pixels(void){return image;}
typedef struct {double v,dx,dy,dz;} Field;
static inline V mat(double *g,V p){
 return (V){g[0]*p.x+g[1]*p.y+g[2]*p.z,g[1]*p.x+g[3]*p.y+g[4]*p.z,g[2]*p.x+g[4]*p.y+g[5]*p.z};
}
typedef struct {short *p; double u,x,y,z,sg;} Cell;
static inline Cell locate(V r,double t){
 double X=N/2+r.x/dx,Y=N/2+r.y/dx,L=absd(r.z)/dx;
 int i=X,j=Y,k=L,a=0,b=nt-1;
 while(b-a>1){int m=(a+b)/2;if(times[m]<=t)a=m;else b=m;}
 return (Cell){data+a*STEP+B*((k*N+j)*N+i),(t-times[a])/(times[a+1]-times[a]),X-i,Y-j,L-k,r.z<0?-1.:1.};
}
static inline double lerp(double a,double b,double u){return a+(b-a)*u;}
static inline Field interp(Cell c,int v,int odd){
 short *s=c.p+v;
 #define R(i) lerp(s[i],s[(i)+STEP],c.u)
 double p=R(0),q=R(B),r=R(B*N),l=R(B*N+B);
 double f=R(B*N*N),g=R(B*N*N+B),h=R(B*N*N+B*N),j=R(B*N*N+B*N+B);
 #undef R
 double a=lerp(p,q,c.x),b=lerp(r,l,c.x),d=lerp(f,g,c.x),e=lerp(h,j,c.x);
 double lo=lerp(a,b,c.y),hi=lerp(d,e,c.y);
 double deriv=lerp(lerp(q-p,l-r,c.y),lerp(g-f,j-h,c.y),c.z);
 double scale=(odd?c.sg:1)/8192.,m=scale/dx;
 return (Field){lerp(lo,hi,c.z)*scale,deriv*m,lerp(b-a,e-d,c.z)*m,(hi-lo)*m*c.sg};
}
static inline V grad(Field a){return (V){a.dx,a.dy,a.dz};}
// Past-directed ray. s=tObs-t, p is the spatial covector of the past null tangent.
// H=alpha sqrt(gamma^ij p_i p_j)+beta^i p_i. Spatial derivatives at fixed t.
static inline int rhs(Phase u,double t,Phase *du){
 if(!(dot(u.x,u.x)<33.64))return 3;
 Cell c=locate(u.x,t);
 if(u.x.z==0 && u.p.z<0)c.sg=-1.;
 Field a=interp(c,0,0);
 if(a.v<.27)return 1;
 Field x=interp(c,1,0),y=interp(c,2,0),z=interp(c,3,1);
 V p=u.p;
 Field m[6];double g[6];
 for(int i=0;i<6;i++){m[i]=interp(c,4+i,i==2||i==4);g[i]=m[i].v;}
 V w=mat(g,p);double q=root(dot(p,w));
 if(!(q>0))return 3;
 du->x=add(mul(w,a.v/q),(V){x.v,y.v,z.v});
 V d=mul(grad(a),q);
 d=add(d,add(add(mul(grad(x),p.x),mul(grad(y),p.y)),mul(grad(z),p.z)));
 double v[6]={p.x*p.x,2*p.x*p.y,2*p.x*p.z,p.y*p.y,2*p.y*p.z,p.z*p.z};
 for(int i=0;i<6;i++)d=add(d,mul(grad(m[i]),.5*a.v*v[i]/q));
 du->p=mul(d,-1);
 // Reflection parity fixes the derivative on the equatorial interpolation seam.
 if(u.x.z==0 && p.z==0){du->p.z=0;du->x.z=0;}
 return 0;
}
static V pos,forward,e1,e2;
static inline V norm(V a,double *g){return mul(a,1/root(dot(mat(g,a),a)));}
static inline V perpendicular(V a,V n,double *g){return sub(a,mul(n,dot(mat(g,a),n)));}
void setup(int n,double t,double ca,double sa,double ct,double st,double size,double slice){
 if(absd(ct)<1e-14)ct=0;
 nt=n;tObs=t;sc=size;clipDepth=slice;
 eye=(V){sa*st,ca*st,ct};right=(V){ca,-sa,0};down=(V){sa*ct,ca*ct,-st};
 pos=mul(eye,5);
 Cell c=locate(pos,t);
 double g[6];
 for(int i=0;i<6;i++)g[i]=interp(c,4+i,i==2||i==4).v;
 // Cofactors are proportional to gamma_ij. Orthonormal covector triad
 // of an Eulerian observer instantaneously at coordinate radius 5 M.
 double a=g[0],b=g[1],d=g[2],e=g[3],f=g[4],h=g[5];
 double inv[6]={e*h-f*f,d*f-b*h,b*f-d*e,a*h-d*d,b*d-a*f,a*e-b*b};
 forward=norm(mat(inv,mul(eye,-1)),g);
 e1=norm(perpendicular(mat(inv,right),forward,g),g);
 e2=norm(perpendicular(perpendicular(mat(inv,down),forward,g),e1,g),g);
}
// Trilinear spatial derivatives jump at a cell boundary. Predict the first
// face encountered along the current tangent and split the step there.
// Tiny crossings are advanced by a short step, avoiding a zero-length loop.
static inline double face(double a,double v,double h){
 if(absd(v)<1.e-10)return h;
 double i=a/dx;
 double edge=v>0?__builtin_floor(i+1.e-10)+1:-__builtin_floor(-i+1.e-10)-1;
 return min(h,max(.00001,(dx*edge-a)/v));
}
static int trace(double x,double y,double step,V *end){
 Phase u={pos,add(forward,add(mul(e1,x),mul(e2,y)))},d,dd;
 double t=tObs,rmin=5;
 int status=2;
 while(t>times[0]+1.e-9){
  double h=min(step,t-times[0]);
  int v=rhs(u,t,&d);
  if(v){status=v;break;}
  if(step<=.12){
   h=face(u.x.x,d.x.x,h);
   h=face(u.x.y,d.x.y,h);
   h=face(u.x.z,d.x.z,h);
  }
  v=rhs(move(u,d,h*.5),t-h*.5,&dd);
  if(v){status=v;break;}
  Phase next=move(u,dd,h);
  if(dot(next.x,next.x)>=5.1*5.1){
   // Dense output: solve the boundary equation by redoing the partial
   // midpoint step. Safeguarded secant, including nonstationary fields.
   double low=0,high=h,f0=dot(u.x,u.x)-5.1*5.1,f1=dot(next.x,next.x)-5.1*5.1;
   for(int k=0;k<44 && f1>2e-14;k++){
    double mid=low-f0*(high-low)/(f1-f0);
    if(!(mid>low && mid<high)||k>8)mid=(low+high)*.5;
    Phase dm;
    if(rhs(move(u,d,mid*.5),t-mid*.5,&dm))break;
    Phase w=move(u,dm,mid);
    double val=dot(w.x,w.x)-5.1*5.1;
    if(absd(val)<2e-14){high=mid;next=w;break;}
    if(val>0){f1=val;high=mid;next=w;}else{f0=val;low=mid;}
   }
   u=next;t-=high;status=0;break;
  }
  u=next;t-=h;
  double rr=dot(u.x,u.x);rmin=min(rmin,root(rr));

 }
 *end=unit(u.x);
 report[0]=t;report[1]=rmin;report[2]=u.x.x;report[3]=u.x.y;report[4]=u.x.z;
 return status;
}
int probe(double x,double y,double h){V final;return trace(x,y,h,&final);}
// Interpolate premultiplied validity in space and time. Missing grid
// values are never interpreted as physical samples or as zero curvature.
// Stop before the majority of support is lost. Require full support for probes.
static inline double scalar(V r,double *weight){
 if(!(dot(r,r)<5.60*5.60))return -20;
 Cell c=locate(r,tObs);
 double sum=0,w=0;
 for(int k=0;k<2;k++)for(int j=0;j<2;j++)for(int i=0;i<2;i++){
  short *p=c.p+B*(i+N*(j+N*k))+10;
  double v=(k?c.z:1-c.z)*(j?c.y:1-c.y)*(i?c.x:1-c.x);
  if(*p!=-32768){sum+=v*(1-c.u)*p[0];w+=v*(1-c.u);}
  if(p[STEP]!=-32768){sum+=v*c.u*p[STEP];w+=v*c.u;}
 }
 if(w<=.5)return -20;
 *weight=cut(2*w-1);return sum/(2048*w);
}
double sample(double x,double y,double z){
 double u=0,v=scalar((V){x,y,z},&u);return u>.999999?v:-20;
}
static V volume(double x,double y,double step){
 V origin=add(mul(right,x),mul(down,y));
 V color={0,0,0};
 double tau=1;
 for(double z=5.6*clipDepth;z>=-5.6&&tau>.005;z-=step){
  double weight=0,v=scalar(add(origin,mul(eye,z)),&weight);
  if(v<-3.5)continue;
  double a=cut((v+3.5)/4.15);
  V c=a<.48?mix((V){11,38,118},(V){50,203,226},a/.48):
      a<.77?mix((V){50,203,226},(V){244,153,65},(a-.48)/.29):mix((V){244,153,65},(V){255,250,193},(a-.77)/.23);
  double f=cut(step*weight*(.018+4.4*a*a*a*a*a*a));
  color=add(color,mul(c,tau*f));tau*=1-f;
 }
 return add(color,mul((V){4,13,26},tau));
}
void render(int rays,int w,int h,int row,int count,double step){
 for(int i=row;i<row+count;i++)for(int j=0;j<w;j++){
  double x=(j+.5-.5*w)*sc,y=(i+.5-.5*h)*sc;
  V c;
  if(!rays)c=volume(x,y,step);
  else{
   V n;int fate=trace(x,y,step,&n);
   if(fate==0)c=sky(n);
   else if(fate==1)c=(V){1,3,8};
   else if(fate==2)c=mix((V){27,25,50},(V){82,76,115},cut(report[1]/4));
   else c=(V){250,70,40};
  }
  image[i*w+j]=tint(c);
 }
}
