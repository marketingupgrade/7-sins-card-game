// The rules of a game and the players that play it, without any library, for the browser (weigh.cpp) and for the test bench (sim.cpp).
// server/weigh.test.ts replays its games in the real engine, move for move.
#pragma once
#include <stdint.h>
#ifndef TL
#define TL
#endif
template<class A,class B> static inline auto min(A a,B b)->decltype(a+b){return a<b?a:b;}
template<class A,class B> static inline auto max(A a,B b)->decltype(a+b){return a>b?a:b;}
enum T{DMG,SELF,HEAL,HSTEAL,WARD,WSTEAL,REGEN,ESTEAL,EBLOCK,AMP,DRAW,DRED,BURN,XFER,HBLOCK,WBLOCK,NT};
enum M{ONE,DUO,ALL,ME};
enum S{WRATH,SLOTH,GREED,ENVY,PRIDE,LUST,GLUT};
static const int NTH=26; enum H{FADE=16,KEEP,FUEL,HFULL,HLOW,WLOW,FIN,DEBTW,OFFER,AOEW};
struct Ef{int8_t t,m;int16_t b,d;}; struct Card{int8_t sin,cost,pat,ne,skip;Ef e[4];};
static Card C[512]; static int OFA[7],LEN[7];
static double VENG,ENDM,ENDC,ENDA,TAX,JEAL,HUB,TEMPT,DEVO;
static const int TK[3][10]={{1,1,2,3,5,8,13,21,34,55},{1,2,4,8,16,32,64,128,256,512},{1,1,1,1,2,2,3,3,4,5}};
static inline int rnd(double x){return (int)__builtin_floor(x+.5);}
static inline int mn(int a,int b){return a<b?a:b;} static inline int mx_(int a,int b){return a>b?a:b;}
template<class A> static inline void sw(A&a,A&b){A t=a;a=b;b=t;}
template<class A,class F> static inline void isort(A*a,int n,F lt){for(int i=1;i<n;i++){A x=a[i];int j=i;while(j>0&&lt(x,a[j-1])){a[j]=a[j-1];j--;}a[j]=x;}}
static inline int tv(double b,int p,int i){return rnd(b*TK[p][mn(i,9)]);}
struct Rng{uint64_t s[2];uint64_t next(){uint64_t a=s[0],b=s[1];s[0]=b;a^=a<<23;s[1]=a^b^(a>>17)^(b>>26);return s[1]+b;}double u(){return (next()>>11)*(1.0/9007199254740992.0);}int below(int n){return (int)(u()*n);}
 Rng(uint64_t x){for(int i=0;i<2;i++){x+=0x9e3779b97f4a7c15ULL;uint64_t z=x;z=(z^(z>>30))*0xbf58476d1ce4e5b9ULL;z=(z^(z>>27))*0x94d049bb133111ebULL;s[i]=z^(z>>31);}for(int i=0;i<20;i++)next();}};
template<class A> void shuf(A*a,int n,Rng&r){for(int i=n-1;i>0;i--){int j=r.below(i+1);sw(a[i],a[j]);}}
// marks: 0 none 1 debt 2 pact 3 offer 4 oath 5+v vow
enum V{KINDLING,CLEAN,LONG,FORGIVEN,HOARD,IRON,MALICE};
struct Row{int id;int8_t tgt,src,t,pat,mark;bool dbl;int b,ap,dur,tick;};
struct Pile{int16_t a[96];int n=0;void push(int x){if(n<96)a[n++]=x;}void del(int x){int k=0;for(int i=0;i<n;i++)if(a[i]!=x)a[k++]=a[i];n=k;}bool has(int x)const{for(int i=0;i<n;i++)if(a[i]==x)return true;return false;}void cut(int k){__builtin_memmove(a,a+k,(n-k)*2);n-=k;}};
// what an effect adds up to over its rites, later rites counting less
static void effects(int sin,double fade,double(*kv)[4]){double fd=1-min(.6,fade);for(int c=0;c<LEN[sin];c++){const Card&cd=C[OFA[sin]+c];for(int e=0;e<cd.ne;e++){const Ef&f=cd.e[e];double k=0,g=1;if(f.t==WARD)k=f.b*(f.d>1?2:1);else if(f.t==HBLOCK||f.t==WBLOCK||f.t==EBLOCK)k=f.d;else for(int i=0;i<f.d;i++){k+=tv(f.b,cd.pat,i)*g;g*=fd;}kv[c][e]=k;}}}
struct P{double(*kv)[4];int hp,mx,en;bool al,used;int8_t sin;Pile hand,deck,disc;uint64_t up;char pid[12];double th[NTH];bool old;int pol,tgt;/*sealed*/int np;int pc[12];int8_t pt[12];int offc,offm;int ask;bool stab;};
struct Seat{int debt=0,drites=0,pp=-1,psince=0,puntil=0;uint8_t vows=0;int nv=0;bool oath=false;int from[4],nf=0;int bet[4],bat[4],nb=0;};
struct G{
 int n,round,winner;bool over;P p[4];Row r[400];int nr,rid;Rng*R;char gid[12];int*lg=nullptr;int lgn=0;double wob=0;uint32_t tr[4];int trr=-1;int js[600],jn=0;uint8_t barH=0,barW=0,barE=0;
 int base(const P&q,int c,int k)const{int b=C[c].e[k].b;if(wob==0)return b;int t=C[c].e[k].t;if(t==REGEN||t==ESTEAL||t==EBLOCK||t==DRAW||t==DRED||t==BURN)return b;double m=(q.up>>(c-OFA[q.sin])&1)?1+wob:1/(1+wob);return max(1L,rnd(b*m));}
 static char*num(char*e,int v){if(v>=10)*e++='0'+v/10;*e++='0'+v%10;return e;}
 static void hex(char*o,char c,uint32_t v){*o++=c;for(int i=28;i>=0;i-=4)*o++="0123456789abcdef"[v>>i&15];*o=0;}
 static uint32_t hs(uint32_t h,const char*s){for(;*s;s++)h=(h^(uint8_t)*s)*0x01000193u;return h;}
 uint32_t tie(int i,int rd){char b[16];char*e=b;*e++='|';e=num(e,rd);*e++='|';*e=0;uint32_t h=hs(hs(hs(0x811c9dc5u,gid),b),p[i].pid);h=(h^(h>>16))*0x85ebca6bu;h=(h^(h>>13))*0xc2b2ae35u;return h^(h>>16);}
 // who has the smaller share of their HP left: below 0 is a, above 0 is b
 int less(int a,int b){return p[a].hp*p[b].mx-p[b].hp*p[a].mx;}
 void order(int*o,int rd){if(trr!=rd){for(int i=0;i<n;i++)tr[i]=tie(i,rd);trr=rd;}for(int i=0;i<n;i++){int j=i;while(j>0){int a=o[j-1];int c=less(a,i);if(c>0||(c==0&&tr[a]>tr[i])){o[j]=a;j--;}else break;}o[j]=i;}}
 int standing(){int k=0;for(int i=0;i<n;i++)k+=p[i].al;return k;}
 void ins(int tgt,int src,int t,int b,int ap,int dur,int tick,int pat,int mark=0){if(nr>=400)__builtin_trap();r[nr++]={rid++,(int8_t)tgt,(int8_t)src,(int8_t)t,(int8_t)pat,(int8_t)mark,false,b,ap,dur,tick};}
 void rm(int k){__builtin_memmove(r+k,r+k+1,(nr-k-1)*sizeof(Row));nr--;}
 int find(int id){int lo=0,hi=nr-1;while(lo<=hi){int m=(lo+hi)/2;if(r[m].id==id)return m;if(r[m].id<id)lo=m+1;else hi=m-1;}return -1;}
 void rmid(int id){int k=find(id);if(k>=0)rm(k);}
 void draw(int i){P&q=p[i];if(q.deck.n==0&&q.disc.n>0){Pile d=q.disc;for(int a=d.n-1;a>0;a--){int j=R->below(a+1);if(lg&&jn<598){js[jn++]=j;js[jn++]=a+1;}sw(d.a[a],d.a[j]);}if(q.hand.n>=10)return;q.deck=d;q.disc.n=0;}
  if(q.hand.n>=10||q.deck.n==0)return;q.hand.push(q.deck.a[0]);q.deck.cut(1);}
 int worst(int i){int w=-1;for(int k=0;k<nr;k++)if(r[k].tgt==i&&!r[k].mark&&(r[k].t==DMG||r[k].t==SELF)&&(w<0||r[k].b>r[w].b))w=k;return w;}
 void apply(int t,int v,int g,int s){P&q=p[g];switch(t){
  case DMG:case SELF:{int rem=v;for(int k=0;k<nr&&rem>0;){if(r[k].tgt==g&&r[k].t==WARD){if(r[k].b<=rem){rem-=r[k].b;rm(k);continue;}r[k].b-=rem;rem=0;}k++;}
   if(rem>0){q.hp=max(0,q.hp-rem);q.al=q.hp>0;if(q.sin==WRATH&&q.al&&s>=0&&s!=g){int d=rnd(rem*VENG);if(d>0&&p[s].al){p[s].hp=max(0,p[s].hp-d);p[s].al=p[s].hp>0;}}}break;}
  case HEAL:if(barH>>g&1)break;q.hp=min(q.mx,q.hp+v);break;
  case HSTEAL:{int k=min(v,q.hp);q.hp-=k;q.al=q.hp>0;if(s>=0&&!(barH>>s&1))p[s].hp=min(p[s].mx,p[s].hp+k);break;}
  case WARD:if(!(barW>>g&1))ins(g,s>=0?s:g,WARD,v,0,1,0,0);break;
  case WSTEAL:{int st=0;for(int k=0;k<nr&&st<v;){if(r[k].tgt==g&&r[k].t==WARD){int a=min(r[k].b,v-st);st+=a;if(a>=r[k].b){rm(k);continue;}r[k].b-=a;}k++;}if(st>0&&s>=0&&!(barW>>s&1))ins(s,s,WARD,st,0,1,0,0);break;}
  case REGEN:if(barE>>g&1)break;q.en=min(7,q.en+v);break;
  case ESTEAL:{int d=min(v,q.en);q.en-=d;if(s>=0&&!(barE>>s&1))p[s].en=min(7,p[s].en+d);break;}
  case AMP:{int w=worst(g);if(w>=0)r[w].b+=v;break;}
  case XFER:{if(s<0)break;int w=worst(s);if(w>=0)r[w].tgt=g;break;}
  case BURN:{int k=min(v,q.disc.n);if(k>0){q.disc.cut(k);if(s>=0&&p[s].sin==GLUT&&!(barE>>s&1))p[s].en=min(7L,p[s].en+rnd(k*DEVO));}break;}
  case DRAW:for(int i=0;i<v;i++)draw(g);break;
  case DRED:{int k=min(v,q.hand.n);if(k>0){for(int i=0;i<k;i++)q.disc.push(q.hand.a[i]);q.hand.cut(k);}break;}
 }}
 void seats(Seat*s,bool live=false){for(int i=0;i<4;i++)s[i]=Seat();for(int k=0;k<nr;k++){Row&x=r[k];if(!x.mark)continue;if(live&&!p[x.tgt].al)continue;Seat&a=s[x.tgt];bool so=!live||p[x.src].al;
  if(x.mark==1){if(x.b>0){a.debt=x.b;a.drites=x.tick;}}else if(x.mark==2){a.pp=x.src;a.psince=x.ap;a.puntil=x.ap+x.dur;}else if(x.mark==3)a.from[a.nf++]=x.src;else if(x.mark==4){a.oath=true;if(so){Seat&v=s[x.src];int z=-1;for(int j=0;j<v.nb;j++)if(v.bet[j]==x.tgt)z=j;if(z<0){z=v.nb++;v.bet[z]=x.tgt;}v.bat[z]=x.ap;}}
  else{int v=x.mark-5;if(!(a.vows>>v&1)){a.vows|=1<<v;a.nv++;}}}}
 int remain(int b,int pat,int t,int d){int s=0;for(t=max(0,t);t<d;t++)s+=tv(b,pat,t);return s;}
 int remain(const Row&x){return remain(x.b,x.pat,x.tick,x.dur);}
 int saves(const Row&x){return remain(x)-remain(x.b>>1,x.pat,x.tick,x.dur);}
 int adds(const Row&x){return tv(x.b,x.pat,x.dur);}
 int sever(int i){int w=-1,wr=0;for(int k=0;k<nr;k++){Row&x=r[k];if(x.mark||x.tgt!=i||(x.t!=DMG&&x.t!=SELF)||x.tick>=x.dur)continue;int a=remain(x);if(w<0||a>wr||(a==wr&&x.b>r[w].b)){w=k;wr=a;}}return w;}
 int stoke(int i){int w=-1,wa=0,wr=0;for(int k=0;k<nr;k++){Row&x=r[k];if(x.mark||x.src!=i||x.tgt==i||x.t!=DMG||x.tick>=x.dur||!p[x.tgt].al)continue;int a=adds(x),b=remain(x);if(w<0||a>wa||(a==wa&&b>wr)){w=k;wa=a;wr=b;}}return w;}
 static int stack(int h){int s=0;for(int i=0;i<min(h,6);i++)s+=10*TK[0][i];return s;}
 bool aims(int c){for(int k=0;k<C[c].ne;k++)if(C[c].e[k].m==ONE&&C[c].e[k].t==DMG)return true;return false;}
 void amps(int g){int w=worst(g);if(w>=0)r[w].b=rnd(r[w].b*(1+JEAL));}
 void resolve(){
  int o[4];order(o,round);Seat s[4];
  struct Pl{int w,c,t;};Pl L[48],Q[48];int nl=0;for(int z=0;z<n;z++){P&q=p[o[z]];if(!q.al)continue;for(int k=0;k<q.np;k++)L[nl++]={o[z],q.pc[k],q.pt[k]};}
  int rk[4];for(int z=0;z<n;z++)rk[o[z]]=z;__builtin_memcpy(Q,L,sizeof(Pl)*nl);
  isort(Q,nl,[&](const Pl&a,const Pl&b){int x=C[a.c].skip,y=C[b.c].skip;if(x!=y)return x>y;if(a.w!=b.w)return rk[a.w]<rk[b.w];return C[a.c].cost<C[b.c].cost;});
  int top=-1;bool hub[4]={0,0,0,0};for(int k=0;k<nl;k++)top=max(top,(int)C[L[k].c].cost);for(int k=0;k<nl;k++)if(C[L[k].c].cost==top&&p[L[k].w].sin==PRIDE)hub[L[k].w]=true;
  // reveal
  int al[4],na=0;for(int z=0;z<n;z++)if(p[o[z]].al)al[na++]=o[z];seats(s);
  for(int m=0;m<3;m++)for(int z=0;z<na;z++){int i=al[z];P&q=p[i];if(q.offc<0||!q.hand.has(q.offc)||q.offm!=m)continue;int md=m,k=-1;if(md==0)k=sever(i);if(md==1)k=stoke(i);if(k<0)md=2;
   for(int j=0;j<q.hand.n;j++)if(q.hand.a[j]==q.offc){__builtin_memmove(q.hand.a+j,q.hand.a+j+1,(q.hand.n-j-1)*2);q.hand.n--;break;}
   q.used=true;if(md==0){int b=(s[i].vows>>CLEAN&1)?0:r[k].b>>1;if(b<=0)rm(k);else r[k].b=b;}else if(md==1)r[k].dur+=(s[i].vows>>LONG&1)?2:1;else q.en=min(7,q.en+((s[i].vows>>KINDLING&1)?2:1));}
  int sb[4],so[4],ss[4],ns=0;bool fresh[4][4]={};
  for(int z=0;z<na;z++){int i=al[z];if(s[i].pp<0)continue;int a=s[i].pp;bool in=false;for(int y=0;y<na;y++)in|=al[y]==a;if(!in)continue;bool mean=p[i].stab;for(int k=0;k<nl;k++)if(L[k].w==i&&L[k].t==a&&aims(L[k].c))mean=true;if(mean){sb[ns]=i;so[ns]=a;ss[ns]=stack(max(0,round-s[i].psince));ns++;}}
  for(int x=0;x<ns;x++){int k=0;for(int z=0;z<na;z++)k+=p[al[z]].al;if(k<=1)break;bool mu=false;for(int y=0;y<ns;y++)mu|=sb[y]==so[x];int dr=mu?0:rnd(ss[x]*.5);P&on=p[so[x]],&by=p[sb[x]];on.hp=max(0,on.hp-ss[x]);on.al=on.hp>0;if(dr>0)by.hp=min(by.mx,by.hp+dr);ins(sb[x],so[x],DMG,0,round,99,0,0,4);fresh[so[x]][sb[x]]=true;}
  if(ns){bool br[4]={0,0,0,0};for(int x=0;x<ns;x++)br[sb[x]]=br[so[x]]=true;for(int k=0;k<nr;)if(r[k].mark==2&&br[r[k].tgt])rm(k);else k++;}
  seats(s);bool st[4]={0,0,0,0};
  for(int z=0;z<na;z++){int i=al[z],a=p[i].ask;if(a<0||st[i])continue;bool in=false;for(int y=0;y<na;y++)in|=al[y]==a;if(!in||a==i)continue;if(na<=2||s[i].oath||s[a].oath||s[i].pp>=0||s[a].pp>=0)continue;
   bool mu=p[a].ask==i;for(int j=0;j<s[i].nf;j++)mu|=s[i].from[j]==a;for(int k=0;k<nr;)if(r[k].mark==3&&(r[k].src==i||(mu&&r[k].src==a)))rm(k);else k++;
   if(mu){ins(i,a,DMG,0,round,6,0,0,2);ins(a,i,DMG,0,round,6,0,0,2);st[i]=st[a]=true;}else ins(a,i,DMG,0,round,1,0,0,3);seats(s);}
  for(int z=0;z<na;z++){int i=al[z];P&q=p[i];int c=0;for(int k=0;k<nl;k++)if(L[k].w==i&&q.hand.has(L[k].c))c+=C[L[k].c].cost;if(c<=q.en)continue;int ow=s[i].debt,b=min(c-q.en,max(0,2-ow));if(b<=0)continue;int e=-1;for(int k=0;k<nr;k++)if(r[k].mark==1&&r[k].tgt==i){e=k;break;}if(e>=0)r[e].b=ow+b;else ins(i,i,DMG,b,round,99,0,0,1);q.en+=b;}
  int pa[4];double gr[4][4];bool jo[4][4]={};for(int i=0;i<4;i++){pa[i]=-1;for(int j=0;j<4;j++)gr[i][j]=1;}
  for(int i=0;i<n;i++)if(s[i].pp>=0&&!st[i])pa[i]=s[i].pp;
  for(int i=0;i<n;i++){int m=pa[i];if(m<0||i>m)continue;for(int g=0;g<n;g++){if(g==i||g==m)continue;bool a=false,b=false;for(int k=0;k<nl;k++)if(L[k].t==g&&aims(L[k].c)){a|=L[k].w==i;b|=L[k].w==m;}if(a&&b&&p[g].al&&p[i].al&&p[m].al)jo[i][g]=jo[m][g]=true;}}
  for(int i=0;i<n;i++)for(int j=0;j<s[i].nb;j++){int t=s[i].bet[j];if(!fresh[i][t])gr[i][t]=min(2.,1.25+.1*max(0,round-s[i].bat[j]-1));}
  readb();
  for(int k=0;k<nl;k++){int i=Q[k].w,c=Q[k].c;P&q=p[i];if(!q.al)continue;if(standing()<=1)break;const Card&cd=C[c];int oo[4];order(oo,round);
   if(q.hand.has(c)){q.hand.del(c);q.disc.push(c);}q.en=max(0,q.en-cd.cost);bool risky=false;for(int e=0;e<cd.ne;e++)risky|=cd.e[e].t==SELF;for(int j=0;j<n;j++)risky|=j!=i&&p[j].al&&p[j].sin==WRATH;
   
   for(int e=0;e<cd.ne;e++){if(risky&&e&&(standing()<=1||!q.al))break;const Ef&f=cd.e[e];int g[4],ng=0;
    if(f.m==ME)g[ng++]=i;else if(f.m==ONE&&Q[k].t>=0){if(p[Q[k].t].al)g[ng++]=Q[k].t;}
    else{for(int z=0;z<n;z++){int j=oo[z];if(p[j].al&&j!=i&&j!=pa[i])g[ng++]=j;}if(f.m!=ALL){isort(g,ng,[&](int a,int b){return less(a,b)<0;});ng=min(ng,f.m==ONE?1:2);}}
    int cb=base(q,c,e);if(hub[i]&&!(f.t==REGEN||f.t==ESTEAL||f.t==EBLOCK||f.t==DRAW||f.t==DRED||f.t==BURN))cb=rnd(cb*HUB);
    for(int z=0;z<ng;z++){int j=g[z],b=cb;if(f.t==DMG&&j!=i){double x=cb;if(s[i].vows>>MALICE&1)x*=1.25;x*=gr[i][j];if(jo[i][j])x*=1.25;b=rnd(x);}
     apply(f.t,tv(b,cd.pat,0),j,i);if(q.sin==ENVY&&f.t==DMG&&j!=i)amps(j);
     bool bl=f.t==HBLOCK||f.t==WBLOCK||f.t==EBLOCK;if(bl)(f.t==HBLOCK?barH:f.t==WBLOCK?barW:barE)|=1<<j;if(f.d>1||bl)ins(j,i,f.t,b,round,f.d,1,cd.pat);}}}
  advance();}
 void readb(){barH=barW=barE=0;for(int k=0;k<nr;k++){if(r[k].t==HBLOCK)barH|=1<<r[k].tgt;else if(r[k].t==WBLOCK)barW|=1<<r[k].tgt;else if(r[k].t==EBLOCK)barE|=1<<r[k].tgt;}}
 void tickall(int rd){int st=standing();static TL Row z[400];int m=0;for(int k=0;k<nr;k++)if(!r[k].mark&&r[k].t!=WARD&&r[k].t<HBLOCK&&r[k].t!=EBLOCK)z[m++]=r[k];int o[4],pl[4];order(o,rd);for(int i=0;i<n;i++)pl[o[i]]=i;
  isort(z,m,[&](const Row&a,const Row&b){if(a.tgt!=b.tgt)return pl[a.tgt]<pl[b.tgt];if(a.ap!=b.ap)return a.ap<b.ap;return a.id<b.id;});
  for(int k=0;k<m;k++){Row&x=z[k];if(x.mark)continue;if(st<=1)break;if(x.t==WARD||x.t==HBLOCK||x.t==WBLOCK||x.t==EBLOCK)continue;if(x.tick>=x.dur){rmid(x.id);continue;}int g=-1;{int q=find(x.id);(void)q;}g=x.tgt;if(!p[g].al){rmid(x.id);continue;}
   int v=tv(x.b,x.pat,x.tick);apply(x.t,v,g,x.src);if(!p[g].al||p[g].hp<=0||p[g].sin==WRATH)st=standing();
   P&c=p[x.src];if(x.t==DMG&&c.sin==LUST&&c.al){int h=rnd(v*TEMPT);if(h>0)apply(HEAL,h,x.src,x.src);}
   if(x.t==DMG&&x.tick==2&&c.sin==GREED&&c.al){int w=rnd(v*TAX);if(w>0&&!(barW>>x.src&1))ins(x.src,x.src,WARD,w,rd,1,0,0);}
   if(x.tick+1>=x.dur)rmid(x.id);else{int q=find(x.id);if(q>=0)r[q].tick=x.tick+1;}}}
 void close(int nw){static TL Row z[64];int m=0;for(int k=0;k<nr;k++)if(r[k].mark&&m<64)z[m++]=r[k];if(!m)return;int o[4],pl[4];order(o,nw);for(int i=0;i<n;i++)pl[o[i]]=i;Seat s[4];seats(s);int ac=standing();
  isort(z,m,[&](const Row&a,const Row&b){if(a.tgt!=b.tgt)return pl[a.tgt]<pl[b.tgt];if(a.ap!=b.ap)return a.ap<b.ap;return a.id<b.id;});
  for(int k=0;k<m;k++){Row&x=z[k];P&q=p[x.tgt];if(x.mark==1){if(!q.al){rmid(x.id);continue;}int pd=min(q.en,x.b),lf=x.b-pd;q.en-=pd;if(lf<=0){rmid(x.id);continue;}int f=find(x.id);if(standing()<=1){r[f].b=lf;continue;}
    double raw=lf*8*TK[0][min(max(0,x.tick),9)];int bl=max(1L,rnd((s[x.tgt].vows>>FORGIVEN&1)?raw/2:raw));q.hp=max(0,q.hp-bl);q.al=q.hp>0;r[f].b=lf;r[f].tick=x.tick+1;}
   else if(x.mark==2){P&a=p[x.src];bool ov=nw>x.ap+x.dur;if(ov&&q.al&&a.al&&ac>2)q.hp=min(q.mx,q.hp+(int)rnd(stack(x.dur)*.35));if(ov||!q.al||!a.al||ac<=2)rmid(x.id);}
   else if(x.mark==3){if(nw>x.ap+1||!q.al)rmid(x.id);}}}
 void end(int w){over=true;winner=w;}
 bool decided(){if(standing()>1)return false;int w=-1;for(int i=0;i<n;i++)if(p[i].al)w=i;end(w);return true;}
 void advance(){if(decided())return;int o[4];int nw=round+1;
  if(round>=20){order(o,round);int al[4],na=0;for(int i=0;i<n;i++)if(p[o[i]].al)al[na++]=o[i];for(int a=0;a<na;a++){P&q=p[al[a]];int t=-1;for(int b=0;b<na;b++)if(b!=a&&(t<0||less(al[b],t)<0))t=al[b];for(int h=0;h<q.hand.n;h++){const Card&cd=C[q.hand.a[h]];for(int e=0;e<cd.ne;e++)ins(cd.e[e].m==ME?al[a]:t,al[a],cd.e[e].t,base(q,q.hand.a[h],e),round,cd.e[e].d,0,cd.pat);}q.hand.n=0;}
   tickall(round);order(o,20);int w=-1;for(int i=0;i<n;i++)if(p[o[i]].al&&(w<0||p[o[i]].hp>p[w].hp||(p[o[i]].hp==p[w].hp&&tie(o[i],20)>tie(w,20))))w=o[i];end(w);return;}
  if(nw==16)for(int k=0;k<nr;k++)if((r[k].t==DMG||r[k].t==SELF)&&!r[k].mark&&!r[k].dbl){r[k].b*=2;r[k].dbl=true;}
  tickall(nw);close(nw);order(o,nw);int al[4],na=0;for(int i=0;i<n;i++)if(p[o[i]].al)al[na++]=o[i];if(decided())return;
  for(int a=0;a<na;a++){int i=al[a];P&q=p[i];if(!q.al)continue;if(q.sin==SLOTH){int en=q.en;int w=min((double)rnd(en*q.hand.n*ENDM),ENDC);if(w>0&&!(barW>>i&1))ins(i,i,WARD,w,nw,1,0,0);int d=rnd(en*ENDA);if(d>0)for(int b=0;b<na;b++)if(b!=a&&p[al[b]].al)apply(DMG,d,al[b],i);}
   if(!(barE>>i&1))q.en=min(7,q.en+1);draw(i);}
  if(decided())return;
  {bool any=false;for(int k=0;k<nr;k++)any|=r[k].mark!=0;if(any){int lv=standing();for(int k=0;k<nr;)if(r[k].mark==2&&(lv<=2||!p[r[k].tgt].al||!p[r[k].src].al))rm(k);else k++;Seat s[4];seats(s,true);bool pc=false;for(int i=0;i<n;i++)pc|=p[i].al&&s[i].pp>=0;for(int i=0;i<n;i++){if(!p[i].al)continue;if(s[i].pp<0&&lv>2&&pc)p[i].en=min(7,p[i].en+1);if(s[i].vows>>HOARD&1)draw(i);}}}
  for(int k=0;k<nr;)if((r[k].t==HBLOCK||r[k].t==WBLOCK||r[k].t==EBLOCK)&&nw-r[k].ap>=r[k].dur)rm(k);else k++;
  barH=barW=barE=0;for(int i=0;i<n;i++)p[i].used=false;round=nw;}
 int vowopt(int i,int slot,uint8_t held,int*out){char b[16]={':','g','p'};char*e=num(b+3,i);*e++='#';e=num(e,slot);*e=0;uint32_t h=hs(hs(2166136261u,gid),b);uint32_t a=h;int pl[7],m=0;for(int v=0;v<7;v++)if(!(held>>v&1))pl[m++]=v;
  for(int x=m-1;x>0;x--){a+=0x6d2b79f5u;uint32_t t=a;t=(t^(t>>15))*(t|1);t^=t+(t^(t>>7))*(t|61);double u=(t^(t>>14))/4294967296.0;int j=(int)__builtin_floor(u*(x+1));sw(pl[x],pl[j]);}m=min(m,3);for(int x=0;x<m;x++)out[x]=pl[x];return m;}
 // ── the players
 double val(P&q,int c,double hp,int foes,int fhp){const Card&cd=C[c];double v=0;if(q.old){static const double W[16]={1,-.8,.8,.8,.9,.9,2,1.5,.6,.7,1.5,.5,.4,.7,.6,.6};bool low=q.hp<166;for(int e=0;e<cd.ne;e++){const Ef&f=cd.e[e];double k=0;for(int i=0;i<f.d;i++)k+=tv(f.b,cd.pat,i);double w=low&&(f.t==HEAL||f.t==HSTEAL)?1.5:W[f.t];v+=k*w*(f.m==ALL?foes:f.m==DUO?min(2,foes):1);}return v;}
  for(int e=0;e<cd.ne;e++){const Ef&f=cd.e[e];double k=q.kv[c-OFA[q.sin]][e];double w=q.th[f.t];if(f.t==SELF)w=-w*(hp<.4?1.5:1);if(f.t==HEAL)w*=hp>.85?q.th[HFULL]:hp<.5?q.th[HLOW]:1;if(f.t==WARD&&hp<.5)w*=q.th[WLOW];if(f.t==DMG&&fhp<90)w*=q.th[FIN];int m=f.m==ALL?foes:f.m==DUO?min(2,foes):1;v+=k*w*(m>1?1+(m-1)*min(1.3,q.th[AOEW]):1);}return v;}
 // whom to attack: anyone, or the one who looks weakest or strongest. Nobody tells 333 HP from 340 at a glance.
 int pick(int how,int*e,int m){if(how==2)return e[R->below(m)];int w=0;double b=0;for(int i=0;i<m;i++){double x=p[e[i]].hp+(R->u()-.5)*90;if(how)x=-x;if(!i||x<b){b=x;w=e[i];}}return w;}
 void act(int i){P&q=p[i];q.np=0;q.offc=-1;q.ask=-1;q.stab=false;Seat s[4];seats(s);int slots=round>=13?3:round>=7?2:1;int vw=-1;
  if(s[i].nv<slots){int o[3];int m=vowopt(i,s[i].nv,s[i].vows,o);vw=o[R->below(m)];ins(i,i,DMG,0,round,99,0,0,5+vw);if(vw==IRON){q.mx+=40;q.hp+=40;}s[i].vows|=1<<vw;s[i].nv++;}
  int en[4],m=0;for(int j=0;j<n;j++)if(p[j].al&&j!=i)en[m++]=j;int one=pick(q.tgt,en,m);Seat&me=s[i];
  if(q.pol<3){if(me.pp>=0){int a=me.pp,held=round-(me.puntil-6);bool last=round>=me.puntil,lead=true;for(int j=0;j<m;j++)lead&=p[en[j]].hp<=p[a].hp;static const int PT[7]={0,1,2,4,7,12,20};int hit=10*PT[min(6,max(0,held))];
     bool go=m>1&&held>=1&&((q.pol==1&&last)||(q.pol==2&&(hit>=p[a].hp||(last&&lead))));if(m>1){int e2[4],k=0;for(int j=0;j<m;j++)if(en[j]!=a)e2[k++]=en[j];one=pick(q.tgt,e2,k);}if(go)q.stab=true;}
   else if(!me.oath&&m>1){int c=-1;bool of=false;for(int j=0;j<me.nf&&c<0;j++){int a=me.from[j];if(p[a].al&&!s[a].oath&&s[a].pp<0){c=a;of=true;}}if(c<0){int e2[4],k=0;for(int j=0;j<m;j++)if(s[en[j]].pp<0&&!s[en[j]].oath)e2[k++]=en[j];if(k)c=e2[R->below(k)];}if(c>=0&&(of||R->u()<.5))q.ask=c;}}
  int h[12],nh=min(q.hand.n,12);for(int k=0;k<nh;k++)h[k]=q.hand.a[k];double v[12];double hf=(double)q.hp/max(1,q.mx);auto vals=[&]{for(int k=0;k<nh;k++)v[k]=val(q,h[k],hf,m,p[one].hp);};vals();int e=q.en;
  if(nh>=2&&!q.used){int w=0;for(int k=1;k<nh;k++)if(v[k]<v[w])w=k;double lose=q.old?-1:v[w]*q.th[OFFER];int sv=sever(i),st=stoke(i);int fg=(me.vows>>KINDLING&1)?2:1;double a=sv>=0?((me.vows>>CLEAN&1)?remain(r[sv]):saves(r[sv])):0,b=st>=0?adds(r[st])*((me.vows>>LONG&1)?2.3:1):0,c=e>=7?0:(q.old?16:q.th[FUEL])*fg;int md=a>=b&&a>c?0:b>c?1:2;
   if(q.old||max(a,max(b,c))>lose){q.offc=h[w];q.offm=md;for(int k=w;k<nh-1;k++){h[k]=h[k+1];v[k]=v[k+1];}nh--;if(md==2)e=min(7,e+fg);}}
  int cr=me.debt==0&&q.hp>120?2:0,bud=e+cr;
  if(q.old){for(;;){int b=-1;for(int k=0;k<nh;k++)if(h[k]>=0&&C[h[k]].cost<=bud&&(b<0||v[k]>v[b]))b=k;if(b<0||v[b]<=0)break;bud-=C[h[b]].cost;q.pc[q.np]=h[b];q.pt[q.np++]=one;h[b]=-1;}}
  else{int K=min(nh,9);double kp=q.th[KEEP],bs=-1e9;int bm=0;static TL double sv[512];static TL int sc[512];sv[0]=0;sc[0]=0;for(int x=0;x<1<<K;x++){if(x){int l=__builtin_ctz(x);sv[x]=sv[x&(x-1)]+v[l];sc[x]=sc[x&(x-1)]+C[h[l]].cost;}if(sc[x]>bud)continue;int lf=e-sc[x];double z=sv[x]+(lf>=0?kp*min(7,lf+1):kp*(1+lf*q.th[DEBTW]));if(z>bs){bs=z;bm=x;}}
   int o[9],k2=0;for(int k=0;k<K;k++)if(bm>>k&1)o[k2++]=k;isort(o,k2,[&](int a,int b){return v[a]>v[b];});for(int k=0;k<k2;k++){q.pc[q.np]=h[o[k]];q.pt[q.np++]=one;}}
  if(lg){int*w=lg+lgn;*w++=1;*w++=i;*w++=vw;*w++=q.offc;*w++=q.offm;*w++=q.ask;*w++=q.stab;*w++=q.np;for(int k=0;k<q.np;k++){*w++=q.pc[k];*w++=q.pt[k];}lgn=w-lg;}}
 void state(){int*w=lg+lgn;*w++=2;*w++=round;*w++=over;*w++=winner;for(int i=0;i<n;i++){P&q=p[i];*w++=q.hp;*w++=q.mx;*w++=q.en;*w++=q.al;*w++=q.hand.n;for(int k=0;k<q.hand.n;k++)*w++=q.hand.a[k];*w++=q.deck.n;*w++=q.disc.n;}
  *w++=nr;for(int k=0;k<nr;k++){*w++=r[k].tgt;*w++=r[k].t;*w++=r[k].b;*w++=r[k].dur;*w++=r[k].tick;*w++=r[k].mark;}*w++=jn;for(int k=0;k<jn;k++)*w++=js[k];jn=0;lgn=w-lg;}
 int play(){over=false;round=1;nr=0;rid=0;winner=-1;trr=-1;barH=barW=barE=0;for(int g=0;g<40&&!over;g++){int o[4],m=0;for(int i=0;i<n;i++)if(p[i].al)o[m++]=i;shuf(o,m,*R);for(int k=0;k<m;k++)act(o[k]);resolve();if(lg)state();}return winner;}
};
