// The Scales, for the browser: plays the decks on the table against each other, many thousands of times.
// Build with build.sh. Talks to shared/weigh.ts through the `io` numbers.
typedef __SIZE_TYPE__ size_t;
extern "C" {
void*memcpy(void*d,const void*s,size_t n){char*a=(char*)d;const char*b=(const char*)s;while(n>=8){*(unsigned long long*)a=*(const unsigned long long*)b;a+=8;b+=8;n-=8;}while(n--)*a++=*b++;return d;}
void*memmove(void*d,const void*s,size_t n){char*a=(char*)d;const char*b=(const char*)s;if(a<b)while(n--)*a++=*b++;else while(n--)a[n]=b[n];return d;}
void*memset(void*d,int c,size_t n){char*a=(char*)d;while(n--)*a++=(char)c;return d;}
}
#include "core.h"
#define API extern "C" __attribute__((visibility("default")))
static double io[8192];static int trace[1<<18];static short out[1<<17];static G game;static double kv[7][70][4],th[7][NTH];static Rng rng(1);
API double*io_at(){return io;}
API int*trace_at(){return trace;}
API short*out_at(){return out;}
/** io: number of cards, the nine passive numbers, then per card sin cost pattern skip nEffects (type value rites target)*, cards grouped by sin; then 7x26 player weights. */
API int setup(){double*q=io;int n=(int)*q++;VENG=*q++;ENDM=*q++;ENDC=*q++;ENDA=*q++;TAX=*q++;JEAL=*q++;HUB=*q++;TEMPT=*q++;DEVO=*q++;for(int s=0;s<7;s++)LEN[s]=OFA[s]=0;
 for(int i=0;i<n;i++){Card&c=C[i];c.sin=(int8_t)*q++;c.cost=(int8_t)*q++;c.pat=(int8_t)*q++;c.skip=(int8_t)*q++;c.ne=(int8_t)*q++;for(int e=0;e<c.ne;e++){c.e[e].t=(int8_t)*q++;c.e[e].b=(int16_t)*q++;c.e[e].d=(int16_t)*q++;c.e[e].m=(int8_t)*q++;}if(!LEN[c.sin])OFA[c.sin]=i;LEN[c.sin]++;}
 for(int s=0;s<7;s++){for(int k=0;k<NTH;k++)th[s][k]=*q++;effects(s,th[s][FADE],kv[s]);}return n;}
/** io: per player sin, HP, deck size, card numbers (0-based). Plays `games`, HP nudged by up to `jitter` each game; out: per game winner, then the HP of each. */
API int play(int n,int games,double jitter,double seed,int traced){double*q=io;int sin[4],hp[4],dn[4],dk[4][60];for(int i=0;i<n;i++){sin[i]=(int)*q++;hp[i]=(int)*q++;dn[i]=(int)*q++;for(int c=0;c<dn[i];c++)dk[i][c]=(int)*q++;}
 rng=Rng((uint64_t)seed);G&g=game;g.R=&rng;g.n=n;g.wob=0;int tn=0;short*o=out;int done=0;
 for(;done<games;done++){G::hex(g.gid,'g',(uint32_t)rng.next());int se[4]={0,1,2,3};shuf(se,n,rng);short*h=o+1;
  for(int i=0;i<n;i++){int k=se[i];P&p=g.p[i];p.sin=(int8_t)sin[k];G::hex(p.pid,'p',(uint32_t)rng.next());p.al=true;p.used=false;p.en=2;int x=hp[k]+(jitter>0?rnd((rng.u()*2-1)*jitter):0);p.hp=p.mx=max(20,x);h[k]=(short)p.hp;p.up=0;p.pol=rng.below(4);p.tgt=rng.below(3);p.old=false;p.kv=kv[p.sin];for(int z=0;z<NTH;z++)p.th[z]=th[p.sin][z];
   int d[60];for(int c=0;c<dn[k];c++)d[c]=dk[k][c];shuf(d,dn[k],rng);p.hand.n=p.deck.n=p.disc.n=0;for(int c=0;c<dn[k];c++)(c<5?p.hand:p.deck).push(d[c]);}
  if(traced){g.lg=trace+tn;int*w=g.lg;*w++=0;*w++=n;for(int k=1;k<9;k++)*w++=g.gid[k];for(int i=0;i<n;i++){P&p=g.p[i];*w++=p.sin;for(int k=1;k<9;k++)*w++=p.pid[k];*w++=p.hp;*w++=p.hand.n;for(int c=0;c<p.hand.n;c++)*w++=p.hand.a[c];*w++=p.deck.n;for(int c=0;c<p.deck.n;c++)*w++=p.deck.a[c];}g.lgn=(int)(w-g.lg);}else g.lg=nullptr;
  int win=g.play();*o=(short)(win<0?-1:se[win]);o+=1+n;if(traced){tn+=g.lgn;trace[tn]=-7;if(tn>(1<<18)-40000){done++;break;}}}
 return done;}
