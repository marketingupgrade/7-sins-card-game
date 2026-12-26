// test bench: many games at once, for measuring. usage: sim cards.txt lineups.txt th.txt N seed out threads
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <array>
#include <string>
#include <thread>
#include <algorithm>
#define TL thread_local
#include "core.h"
using std::vector;using std::array;using std::string;using std::thread;using std::to_string;using std::pair;using std::partial_sort;using std::copy;
static double gauss(Rng&R){return sqrt(-2*log(1-R.u()))*cos(6.283185307179586*R.u());}
struct LU{int n;int s[4];double b[4];double f;};
static vector<LU> LL;static double THT[5][7][NTH];static vector<vector<vector<int>>> POOL(7);static vector<array<double,3>> CW;
static double envd(const char*k,double d){const char*v=getenv(k);return v?atof(v):d;}
static void deckof(int s,int*out,Rng&R,double tilt,double pp){int L=LEN[s],o=OFA[s];int c[70];for(int i=0;i<L;i++)c[i]=o+i;
 if(POOL[s].size()&&R.u()<pp){auto&d=POOL[s][R.below(POOL[s].size())];bool in[70]={};for(int x:d)in[x-o]=true;if(R.u()<.5){int k=1+R.below(8);int a[30],b[70],na=0,nb=0;for(int i=0;i<L;i++)(in[i]?a[na++]:b[nb++])=i;shuf(a,na,R);shuf(b,nb,R);for(int i=0;i<k&&i<nb;i++){in[a[i]]=false;in[b[i]]=true;}}int k=0;for(int i=0;i<L;i++)if(in[i])out[k++]=o+i;return;}
 if(R.u()>tilt){shuf(c,L,R);memcpy(out,c,30*sizeof(int));return;}
 double t=.5+R.u()*2,wc=gauss(R)*.5*t,du=gauss(R)*.4*t,ty[NT],ta[4],pa[3];for(double&x:ty)x=gauss(R)*t;for(double&x:ta)x=gauss(R)*t;for(double&x:pa)x=gauss(R)*.7*t;
 pair<double,int> z[70];for(int i=0;i<L;i++){const Card&k=C[o+i];const Ef&e=k.e[0];z[i]={-(wc*k.cost+ty[e.t]+ta[e.m]+pa[k.pat]+du*e.d+gauss(R)*.5-log(-log(R.u()))),o+i};}
 partial_sort(z,z+30,z+L);for(int i=0;i<30;i++)out[i]=z[i].second;}
int main(int ac,char**av){
 FILE*f=fopen(av[1],"r");int nc;if(fscanf(f,"%d %lf %lf %lf %lf %lf %lf %lf %lf %lf",&nc,&VENG,&ENDM,&ENDC,&ENDA,&TAX,&JEAL,&HUB,&TEMPT,&DEVO)!=10)return 1;memset(LEN,0,sizeof LEN);
 for(int i=0;i<nc;i++){Card c{};int s,co,pt,ne,sk;if(fscanf(f,"%d %d %d %d %d",&s,&co,&pt,&sk,&ne)!=5)return 1;c.sin=s;c.cost=co;c.pat=pt;c.ne=ne;c.skip=sk;for(int e=0;e<ne;e++){int t,b,d,m;if(fscanf(f,"%d %d %d %d",&t,&b,&d,&m)!=4)return 1;c.e[e]={(int8_t)t,(int8_t)m,(int16_t)b,(int16_t)d};}if(!LEN[s])OFA[s]=i;LEN[s]++;C[i]=c;}
 fclose(f);f=fopen(av[2],"r");int n;while(fscanf(f,"%d",&n)==1){LU l;l.n=n;for(int i=0;i<n;i++)if(fscanf(f,"%d %lf",&l.s[i],&l.b[i])!=2)return 1;if(fscanf(f,"%lf",&l.f)!=1)return 1;LL.push_back(l);}fclose(f);
 f=fopen(av[3],"r");for(int k=2;k<5;k++)for(int s=0;s<7;s++)for(int q=0;q<NTH;q++)if(fscanf(f,"%lf",&THT[k][s][q])!=1)return 1;fclose(f);
 if(const char*pf=getenv("POOLF")){f=fopen(pf,"r");int s;while(fscanf(f,"%d",&s)==1){vector<int>d(30);for(int&x:d)if(fscanf(f,"%d",&x)!=1)return 1;POOL[s].push_back(d);}fclose(f);}
 CW.assign(nc,{0,0,0});if(const char*pf=getenv("CWF")){f=fopen(pf,"r");for(auto&x:CW)if(fscanf(f,"%lf %lf %lf",&x[0],&x[1],&x[2])!=3)return 1;fclose(f);}
 vector<array<vector<int>,4>> FIX;if(const char*pf=getenv("FIXF")){f=fopen(pf,"r");for(auto&l:LL){array<vector<int>,4>a;for(int i=0;i<l.n;i++){a[i].resize(30);for(int&x:a[i])if(fscanf(f,"%d",&x)!=1)return 1;}FIX.push_back(a);}fclose(f);}
 long N=atol(av[4]);uint64_t seed=atoll(av[5]);string out=av[6];int nt=atoi(av[7]);double J=envd("JIT",0),WOB=envd("WOB",0),SIG=envd("SIG",0),TILT=envd("TILT",.6),PP=envd("PP",0);bool VS=getenv("VS"),OLDP=getenv("OLDP");const char*LOG=getenv("LOG");const char*VSTH=getenv("VSTH");
 double TH2[5][7][NTH];if(VSTH){f=fopen(VSTH,"r");for(int k=2;k<5;k++)for(int s=0;s<7;s++)for(int q=0;q<NTH;q++)if(fscanf(f,"%lf",&TH2[k][s][q])!=1)return 1;fclose(f);}
 static double KV[5][7][70][4];for(int k=2;k<5;k++)for(int s=0;s<7;s++)effects(s,THT[k][s][FADE],KV[k][s]);
 vector<thread> ths;vector<array<long,8>> tally(nt);
 auto work=[&](int t){Rng R(seed*1000003ULL+t*7919ULL+1);G*g=new G;g->R=&R;g->wob=WOB;FILE*o=out=="-"?nullptr:fopen((out+"_"+to_string(t)+".bin").c_str(),"wb");FILE*pt=SIG>0?fopen((out+"_"+to_string(t)+".pt").c_str(),"wb"):nullptr;FILE*LF=nullptr;if(LOG){LF=fopen((string(LOG)+to_string(t)).c_str(),"wb");g->lg=new int[1<<20];}double kvs[4][70][4];auto&T=tally[t];T={0,0,0,0,0,0,0,0};
  vector<long> W(LL.size()*5,0);long n0=N*t/nt,n1=N*(t+1)/nt;
  for(long x=n0;x<n1;x++){int li=x%LL.size();LU&l=LL[li];int n=g->n=l.n;int se[4]={0,1,2,3};shuf(se,n,R);uint8_t rec[8+4*28];memset(rec,0,sizeof rec);int RS=WOB>0?28:20;G::hex(g->gid,'g',(uint32_t)R.next());float pf[1+4*(NTH+1)];int pn=1;int dk[4][30];double w[4],av_=0;
   for(int k=0;k<n;k++){if(FIX.size())copy(FIX[li][k].begin(),FIX[li][k].end(),dk[k]);else deckof(l.s[k],dk[k],R,TILT,PP);w[k]=0;for(int c:dk[k])w[k]+=CW[c][n-2];av_+=w[k]/n;}
   double Z[4][NTH];
   for(int i=0;i<n;i++){int k=se[i];P&q=g->p[i];q.sin=l.s[k];G::hex(q.pid,'p',(uint32_t)R.next());q.al=true;q.used=false;q.en=2;int h=max(100L,rnd(333+l.b[k]-l.f*(w[k]-av_)))+(J>0?(int)rnd((R.u()*2-1)*J):0);q.hp=q.mx=max(20,h);q.up=WOB>0?R.next():0;q.pol=R.below(4);q.tgt=R.below(3);q.old=OLDP||(VS&&!VSTH&&i%2);
    for(int z=0;z<NTH;z++){double y=(VSTH&&i%2?TH2:THT)[n][q.sin][z];Z[i][z]=0;if(SIG>0){Z[i][z]=gauss(R);y*=exp(SIG*Z[i][z]);}q.th[z]=y;}
    if(SIG>0||VSTH){q.kv=kvs[i];effects(q.sin,q.th[FADE],q.kv);}else q.kv=KV[n][q.sin];
    int d[30];memcpy(d,dk[k],sizeof d);shuf(d,30,R);q.hand.n=q.deck.n=q.disc.n=0;for(int c=0;c<5;c++)q.hand.push(d[c]);for(int c=5;c<30;c++)q.deck.push(d[c]);
    int16_t hh=q.hp;uint16_t ss=q.sin;uint8_t*b=rec+8+k*RS;memcpy(b,&hh,2);memcpy(b+2,&ss,2);uint64_t bits=0;for(int c:d)bits|=1ULL<<(c-OFA[q.sin]);memcpy(b+4,&bits,8);if(WOB>0)memcpy(b+20,&q.up,8);}
   if(g->lg){int*w=g->lg;*w++=0;*w++=n;for(int k=1;k<9;k++)*w++=g->gid[k];for(int i=0;i<n;i++){P&q=g->p[i];*w++=q.sin;for(int k=1;k<9;k++)*w++=q.pid[k];*w++=q.hp;*w++=5;for(int c=0;c<5;c++)*w++=q.hand.a[c];*w++=25;for(int c=0;c<25;c++)*w++=q.deck.a[c];}g->lgn=w-g->lg;}
   int win=g->play();if(LF){fwrite(g->lg,4,g->lgn,LF);}T[0]++;T[1]+=g->round;if(win<0){T[2]++;continue;}if(VS)T[3+win%2]++;W[li*5+se[win]]++;W[li*5+4]++;uint16_t L16=li;memcpy(rec,&L16,2);rec[2]=se[win];rec[3]=n;rec[4]=g->round;if(o)fwrite(rec,1,8+4*RS,o);
   if(pt){memset(pf,0,sizeof pf);pf[0]=win;for(int i=0;i<n;i++){pf[pn++]=g->p[i].sin;for(int z=0;z<NTH;z++)pf[pn++]=Z[i][z];}fwrite(pf,4,1+n*(NTH+1),pt);}}
  if(o)fclose(o);if(pt)fclose(pt);if(LF)fclose(LF);if(getenv("WINS")){FILE*q=fopen((string(getenv("WINS"))+"_"+to_string(t)).c_str(),"w");for(size_t i=0;i<LL.size();i++)fprintf(q,"%ld %ld %ld %ld %ld\n",W[i*5],W[i*5+1],W[i*5+2],W[i*5+3],W[i*5+4]);fclose(q);}delete g;};
 for(int t=0;t<nt;t++)ths.emplace_back(work,t);for(auto&t:ths)t.join();long a[8]={};for(auto&x:tally)for(int i=0;i<8;i++)a[i]+=x[i];printf("games %ld rites %.2f nowinner %ld",a[0],(double)a[1]/a[0],a[2]);if(VS)printf(" new %.2f%%",100.*a[3]/(a[3]+a[4]));printf("\n");}
