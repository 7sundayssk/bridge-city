// Grows every plant: limbs reach for light inside each species' own crown shape (space colonisation), thicken by the
// pipe rule, then carry leaf sprays. One skeleton gives the close model, the street-distance model and the winter tree.
import {Y,TILE,BARK0,rnd} from './flora-tex.js';
const {sin,cos,min,max,abs,floor,hypot,PI,sqrt,exp,pow,round}=Math,TAU=PI*2,GOLD=2.39996323;
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
function noise3(seed){const h=(x,y,z)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,2147483647)+Math.imul(seed,1274126177);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
  return(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z);let a=x-i,b=y-j,c=z-k;a*=a*(3-2*a);b*=b*(3-2*b);c*=c*(3-2*c);let s=0;for(let q=0;q<8;q++){const u=q&1,v=q>>1&1,w=q>>2;s+=h(i+u,j+v,k+w)*(u?a:1-a)*(v?b:1-b)*(w?c:1-c)}return s}}
// quads only: [4 corners][normals][uv][layer, sky light, sway, hue]
export class Quads{
  constructor(){this.p=[];this.n=[];this.uv=[];this.k=[];this.count=0}
  v(p,n,u,v,layer,ao,flex,hue,sh){this.p.push(p[0],p[1],p[2]);this.n.push(n[0],n[1],n[2]);this.uv.push(u,v);this.k.push(layer,ao,flex,hue,sh)}
  end(){this.count++}
}
const nrm=a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
// One twig = one square card standing on its corner: foot, two sides, tip. The fold runs from side to side, so the tip hangs and the sides droop, and no empty corner is drawn.
// base: where it leaves the wood; dir: toward the tip; right: across; k: size against life (1 = as modelled). ao: sky light at the tip
export function kite(Q,base,dir,right,k,name,N,ao,hue,flex=1,sh=ao,droop=.12,flip=false,inner=.72){
  const[layer,u0,v0,w,D]=TILE[name],L=D*k,h=L/2,e=w*.012,c=[base,add(add(base,dir,h),right,h),add(add(base,dir,h),right,-h),add(base,dir,L)];c[1][1]-=droop*L*.10;c[2][1]-=droop*L*.10;c[3][1]-=droop*L*.55;c[1]=[...c[1]];
  const uv=[[u0+e,v0+w-e],[u0+w-e,v0+w-e],[u0+e,v0+e],[u0+w-e,v0+e]];if(flip){const t=uv[1];uv[1]=uv[2];uv[2]=t}
  for(let j=0;j<4;j++){const s=j===1?1:j===2?-1:0,t=j===0?-.45:j===3?.40:0,n=nrm([N[0]+right[0]*s*.42+dir[0]*t,N[1]+right[1]*s*.42+dir[1]*t,N[2]+right[2]*s*.42+dir[2]*t]);Q.v(c[j],n,uv[j][0],uv[j][1],layer,ao*(j?j===3?1:.92:inner),flex*(j?j===3?1:.85:.6),hue,sh)}Q.end()}
// sweep a ring along points [x,y,z,r]
function tube(Q,pts,sides,layer,rep,o={}){
  const n=pts.length;let E=null,v0=o.v0||0,prev=null;const flare=o.flare||0,seed=o.seed||0;
  for(let i=0;i<n;i++){const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)],d=nrm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);if(!E)E=abs(d[0])<.8?[1,0,0]:[0,0,1];E=nrm(add(E,d,-dot(E,d)));const F=cross(d,E),p=pts[i],ring=[];
    if(i)v0+=hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1],p[2]-pts[i-1][2]);
    for(let j=0;j<=sides;j++){const A=TAU*j/sides,c=cos(A),s=sin(A),e=[E[0]*c+F[0]*s,E[1]*c+F[1]*s,E[2]*c+F[2]*s];let r=p[3];
      if(flare){const y=max(0,p[1]),k=exp(-y/.42);r*=1+flare*k*(.62+.5*pow(max(0,cos(A*2.5+seed)),2)+.38*max(0,cos(A*3.7+seed*2)))+.05*sin(A*3+p[1]*.8+seed)}
      const ao=o.ao?o.ao(p,e,r):1;ring.push({q:add(p,e,r),n:e,u:j/sides*rep,ao,fx:o.flex?o.flex(p):0})}
    if(prev)for(let j=0;j<sides;j++){const V=floor((i?v0-hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1],p[2]-pts[i-1][2]):v0)/o.tile),va=ring.va,A=prev.r[j],B=prev.r[j+1],C=ring[j],D=ring[j+1],y0=prev.v/o.tile-V,y1=v0/o.tile-V,uo=floor(A.u);
        for(const[z,y]of[[A,y0],[B,y0],[C,y1],[D,y1]])Q.v(z.q,z.n,min(7.9,z.u-uo),min(7.9,max(0,y)),layer,z.ao,z.fx,o.hue??.5,0);Q.end()}
    prev={r:ring,v:v0}}
}
function rdp(p,tol){const keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;const go=(a,b)=>{let m=0,k=-1;const A=p[a],B=p[b],d=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],L=dot(d,d)||1;for(let i=a+1;i<b;i++){const q=p[i],w=[q[0]-A[0],q[1]-A[1],q[2]-A[2]],t=cl(dot(w,d)/L),e=hypot(w[0]-d[0]*t,w[1]-d[1]*t,w[2]-d[2]*t);if(e>m){m=e;k=i}}if(m>tol){keep[k]=1;go(a,k);go(k,b)}};go(0,p.length-1);return p.filter((_,i)=>keep[i])}
// ---------- species
const dome=(t,m,p=.5)=>t<m?0:pow(max(0,1-pow((t-m)/(1.02-m),2)),p);
export const SPEC={
  elm:{n:4,H:[16.4,15.4,17.6,14.2],R:[8.5,7.9,8.9,7.2],b:[3.1,2.6,3.6,2.4],low:2.3,arch:1,tr:[.42,.38,.47,.35],lead:[3,4,3,2],A:1350,kill:1.0,step:.42,gap:.40,up:.10,
    shape:t=>t<.58?.26+.74*pow(t/.58,.62):dome(t,.58),hollow:.62,skirt:.36,leaf:['elm','elm2'],mid:'elmC',size:.90,cards:3000,bark:0,droop:.30,mc:300,msz:1.0},
  ash:{n:3,H:[12.8,11.4,13.6],R:[4.3,4.0,4.6],b:[2.7,2.4,3.0],tr:[.24,.21,.26],lead:[1,2,1],A:760,kill:.92,step:.38,gap:.34,up:.16,low:.9,shape:t=>pow(sin(PI*cl(t*.84+.12)),.62),hollow:.5,leaf:['ash'],mid:'ashC',size:.82,cards:1650,bark:1,droop:.05,mc:210,msz:.92},
  maple:{n:2,H:[10.6,9.4],R:[5.4,5.0],b:[1.7,1.3],tr:[.30,.27],lead:[3,2],A:740,kill:.95,step:.4,gap:.42,up:.05,lean:.9,shape:t=>pow(sin(PI*cl(t*.8+.17)),.55),hollow:.5,skirt:.2,leaf:['ash'],mid:'ashC',size:.90,cards:1600,bark:1,droop:.15,mc:210,msz:.98},
  poplar:{n:2,H:[20.5,18],R:[6.0,5.2],b:[4.2,3.6],tr:[.46,.38],lead:[2,1],A:980,kill:1.1,step:.48,gap:.44,up:.18,shape:t=>pow(sin(PI*cl(t*.82+.14)),.7),hollow:.5,leaf:['poplar'],mid:'poplarC',size:1.05,cards:2300,bark:0,droop:.02,mc:290,msz:1.0},
  aspen:{n:3,H:[12.4,10.6,13.6],R:[2.5,2.2,2.6],b:[4.6,3.4,5.2],tr:[.135,.115,.15],lead:[1,1,1],A:430,kill:.8,step:.36,gap:.36,up:.10,shape:t=>pow(sin(PI*cl(t*.84+.12)),.6),hollow:.3,leaf:['poplar'],mid:'poplarC',size:.80,cards:1150,bark:2,droop:0,mc:110,msz:.78},
  willow:{n:2,H:[8.8,7.2],R:[5.0,4.4],b:[.8,.6],tr:[.26,.22],lead:[4,5],A:700,kill:.95,step:.4,gap:.34,up:.04,shape:t=>pow(sin(PI*cl(t*.74+.24)),.5),hollow:.55,skirt:.3,leaf:['willow'],mid:'willowC',size:1.0,cards:1700,bark:0,droop:.75,mc:210,msz:.92},
  crab:{n:2,H:[5.2,4.6],R:[2.8,2.6],b:[1.35,1.2],tr:[.115,.10],lead:[3,4],A:420,kill:.58,step:.25,gap:.34,up:.04,shape:t=>pow(sin(PI*cl(t*.78+.2)),.5),hollow:.4,skirt:.1,leaf:['crab'],mid:'crabC',size:1.0,cards:1000,bark:5,droop:.1,mc:110,msz:.92},
  young:{n:3,H:[8.4,7.4,9.2],R:[3.1,2.7,3.4],b:[2.5,2.3,2.7],tr:[.12,.10,.135],lead:[3,3,4],A:430,kill:.68,step:.3,gap:.36,up:.22,shape:t=>pow(sin(PI*cl(t*.82+.14)),.62),hollow:.25,leaf:['ash'],mid:'ashC',size:.70,cards:1150,bark:5,droop:0,mc:130,msz:.76},
  youngelm:{n:2,H:[8.6,7.6],R:[2.9,2.5],b:[2.7,2.5],tr:[.115,.10],lead:[2,3],A:430,kill:.72,step:.3,gap:.36,up:.16,shape:t=>t<.6?.3+.7*pow(t/.6,.7):dome(t,.6),hollow:.4,skirt:.1,leaf:['elm','elm2'],mid:'elmC',size:.76,cards:1150,bark:5,droop:.12,mc:110,msz:.72},
  pine:{n:2,H:[14.2,12],R:[3.7,3.3],b:[4.6,3.2],tr:[.24,.20],lead:[1,1],A:360,kill:1.15,step:.42,gap:.46,up:.02,shape:t=>pow(sin(PI*cl(t*.70+.27)),.6),hollow:.35,leaf:['pine'],mid:'pineC',size:.98,cards:800,bark:4,droop:-.25,mc:120,msz:.92,ever:1},
  lilac:{n:2,H:[3.3,2.7],R:[1.8,1.6],b:[.12,.1],tr:[.05,.045],lead:[9,8],A:330,kill:.42,step:.2,gap:.28,up:.12,shape:t=>pow(sin(PI*cl(t*.66+.3)),.5),hollow:.3,leaf:['lilac'],mid:'lilacC',size:1.0,cards:620,bark:5,droop:0,mc:80,msz:.78,bush:1},
  dogwood:{n:2,H:[1.9,1.5],R:[1.25,1.1],b:[.05,.05],tr:[.018,.016],lead:[14,12],A:220,kill:.3,step:.16,gap:.2,up:.14,shape:t=>pow(sin(PI*cl(t*.62+.34)),.5),hollow:.2,leaf:['lilac'],mid:'lilacC',size:.85,cards:430,bark:5,red:1,droop:0,mc:70,msz:.62,bush:1},
  shrub:{n:3,H:[1.55,1.2,.95],R:[1.05,.95,.8],b:[.05,.05,.04],tr:[.016,.014,.012],lead:[12,12,10],A:200,kill:.27,step:.14,gap:.22,up:.06,shape:t=>pow(sin(PI*cl(t*.6+.36)),.45),hollow:.1,leaf:['hedge'],mid:'hedge',size:1.0,cards:520,bark:5,droop:0,mc:80,msz:1.7,bush:1},
  spruce:{n:3,H:[15.6,12.8,9.4],R:[3.25,3.0,2.6],make:spruce,ever:1},blue:{n:2,H:[11.6,8.2],R:[2.75,2.35],make:spruce,ever:1},
  cedar:{n:2,H:[6.4,4.6],R:[.95,.78],make:cedar,ever:1},juniper:{n:2,H:[.62,.5],R:[1.25,1.0],make:juniper,ever:1},hedge:{n:2,H:[1.1,1.1],R:[.9,.9],make:hedge}};
export const BIG=new Set(['elm','ash','maple','poplar','aspen','willow','crab','young','youngelm','pine','spruce','blue']);
// limbs grow toward scattered light points; a limb that has reached one uses it up
function colonize(S,v,r,sd){
  const H=S.H[v],R=S.R[v],b=S.b[v],no=noise3(sd),px=[],py=[],pz=[],pa=[],T=[];const N=(x,y,z,p)=>{px.push(x);py.push(y);pz.push(z);pa.push(p);return px.length-1};
  const lean=(S.lean||.25)*(r()-.3),la=r()*TAU,D=S.step;let k=N(0,-.25,0,-1);const bx=cos(la)*lean,bz=sin(la)*lean;const L=S.lead[v];
  if(S.bush){for(let i=0;i<L;i++){const a=i*GOLD+r()*.6,q=.05+.16*sqrt(r())*R;let j=N(cos(a)*q,0,sin(a)*q,k),x=px[j],z=pz[j],y=0;const t=.25+.5*r();for(let m=0;m<3;m++){x+=cos(a)*D*t;z+=sin(a)*D*t;y+=D*(1-t*.4);j=N(x,y,z,j)}}}
  else{const m=max(2,round((b+.25)/D));let wob=r()*9;for(let i=1;i<=m;i++){const t=i/m;k=N(bx*t*t+.05*sin(wob+t*5),-.25+(b+.25)*t,bz*t*t+.05*cos(wob*1.7+t*4),k)}
    if(L===1){let x=px[k],y=py[k],z=pz[k];const top=H*.80,n=round((top-y)/D);let j=k;for(let i=0;i<n;i++){x+=(r()-.5)*.09*D*3;z+=(r()-.5)*.09*D*3;y+=D;j=N(x,y,z,j)}}
    else for(let i=0;i<L;i++){const a=la+i*TAU/L+(r()-.5)*.7,spread=.36+.26*r();let x=px[k],y=py[k],z=pz[k],j=k,A=a;
      if(S.arch){ // elm limbs: heavy, winding, steep in the middle, bending out over the street at the end
        const n=round((H-b)*(.74+.12*r())/D),w1=r()*9,w2=r()*9,f1=.8+.5*r(),in0=.72+.22*r();for(let q=0;q<n;q++){const t=q/n,m=q*D,hd=A+.62*sin(m*f1+w1)*min(1,t*4)+.25*sin(m*2.3+w2),s=cl((t<.18?lerp(in0,.42,t/.18):lerp(.42,.80,pow((t-.18)/.82,1.5)))+.20*sin(m*1.15+w2),.12,.93);x+=cos(hd)*D*s;z+=sin(hd)*D*s;y+=D*sqrt(1-s*s);if(y>H*.95)break;j=N(x,y,z,j)}continue}
      const n=round((H-b)*(.42+.16*r())/D);for(let q=0;q<n;q++){const t=q/n,s=spread*(1+.35*sin(t*3+i*2));x+=cos(A)*D*s;z+=sin(A)*D*s;y+=D*sqrt(max(.2,1-s*s));A+=(r()-.5)*.24;j=N(x,y,z,j)}}}
  // light points: thicker near the crown surface, with open pockets where no foliage grows
  const ax=[],ay=[],az=[];let tries=0;while(ax.length<S.A&&tries++<S.A*60){const x=(r()*2-1)*R,z=(r()*2-1)*R,sk=S.skirt||0,y=b*(1-sk*.6)+r()*(H-b*(1-sk*.6)),t=(y-b)/(H-b),q=hypot(x-bx,z-bz),lump=.82+.36*no(x*.42+7,y*.42,z*.42+3),e=(t>0?S.shape(cl(t)):0)*R*lump;let ok=q<e;if(!ok&&sk&&t<.42&&q>R*.52*lump&&q<R*.97*lump&&y>H*sk*.62+(R-q)*.25)ok=r()<.7;if(!ok)continue;const f=e>0?q/e:1;if(f<S.hollow&&t<.72&&r()>.16+f*.5)continue;if(no(x*.62+20,y*.62,z*.62)<S.gap)continue;if(S.low&&y<b+S.low-(q>R*.66?S.low*.42:0))continue;ax.push(x);ay.push(y);az.push(z)}
  const n=ax.length,ne=new Int32Array(n),nd=new Float32Array(n).fill(1e9),dead=new Uint8Array(n);let from=0,alive=n;const kid=new Map();
  for(let it=0;it<140&&alive>n*.02;it++){const to=px.length;for(let i=0;i<n;i++){if(dead[i])continue;for(let j=max(1,from);j<to;j++){const d=(ax[i]-px[j])**2+(ay[i]-py[j])**2+(az[i]-pz[j])**2;if(d<nd[i]){nd[i]=d;ne[i]=j}}if(nd[i]<S.kill*S.kill){dead[i]=1;alive--}}from=to;const g=new Map();for(let i=0;i<n;i++){if(dead[i])continue;const j=ne[i],d=sqrt(nd[i])||1;let q=g.get(j);if(!q)g.set(j,q=[0,0,0,0]);q[0]+=(ax[i]-px[j])/d;q[1]+=(ay[i]-py[j])/d;q[2]+=(az[i]-pz[j])/d;q[3]++}
    if(!g.size)break;let made=0;for(const[j,q]of g){if((kid.get(j)||0)>2)continue;const p=pa[j];let ix=0,iy=0,iz=0;if(p>=0){ix=px[j]-px[p];iy=py[j]-py[p];iz=pz[j]-pz[p]}const il=hypot(ix,iy,iz)||1;let dx=q[0]/q[3]+ix/il*.42+(r()-.5)*.26,dy=q[1]/q[3]+iy/il*.42+S.up+(r()-.5)*.22,dz=q[2]/q[3]+iz/il*.42+(r()-.5)*.26;const l=hypot(dx,dy,dz)||1;const x=px[j]+dx/l*D,y=py[j]+dy/l*D,z=pz[j]+dz/l*D;N(x,max(.1,y),z,j);kid.set(j,(kid.get(j)||0)+1);made++}if(!made)break;if(px.length>5200)break}
  return{px,py,pz,pa,n:px.length,cx:bx,cz:bz}}
function plant(S,v,sd,win){
  const r=rnd(sd),t=colonize(S,v,r,sd),{px,py,pz,pa,n}=t,H=S.H[v],R=S.R[v],TR=S.tr[v];
  // twigs droop at the rim on elm and willow
  if(S.droop>0)for(let i=1;i<n;i++){const q=hypot(px[i]-t.cx,pz[i]-t.cz)/R;if(q>.5)py[i]-=S.droop*pow((q-.5)*2,2)*1.5*(py[i]/H)}
  const kids=Array.from({length:n},()=>[]);for(let i=1;i<n;i++)kids[pa[i]].push(i);const rr=new Float32Array(n),rt=S.bush?.004:.0075,E=2.35;for(let i=n-1;i>=0;i--){if(!kids[i].length){rr[i]=rt;continue}let s=0;for(const k of kids[i])s+=pow(rr[k],E);rr[i]=pow(s,1/E)*1.004}
  let top=rt*1.5;if(S.bush){for(const k of kids[0])top=max(top,rr[k])}else top=max(top,rr[0]);const g=Math.log(TR/rt)/Math.log(top/rt);for(let i=0;i<n;i++)rr[i]=min(TR*1.05,rt*pow(rr[i]/rt,g));
  for(let i=1;i<n;i++){const p=pa[i];if(p>=0&&!S.bush){let m=true;for(const k of kids[p])if(rr[k]>rr[i]||(rr[k]===rr[i]&&k<i))m=false;if(m)rr[i]=max(rr[i],rr[p]*(rr[p]>TR*.5?.90:.82))}}
  const main=i=>{let b=-1,m=-1;for(const k of kids[i])if(rr[k]>m){m=rr[k];b=k}return b};
  for(let q=0;q<6;q++){const X=px.slice(),Yy=py.slice(),Z=pz.slice();for(let i=1;i<n;i++){if(q>2&&rr[i]<TR*.4)continue;const m=main(i);if(m<0)continue;const p=pa[i];if(p<0)continue;px[i]=X[i]*.5+(X[p]+X[m])*.25;py[i]=Yy[i]*.5+(Yy[p]+Yy[m])*.25;pz[i]=Z[i]*.5+(Z[p]+Z[m])*.25}}
  const chains=[],stack=[[0,-1]];while(stack.length){const[s,p]=stack.pop(),c=[];if(p>=0)c.push([px[p],py[p],pz[p],min(rr[p]*.86,rr[s]*1.7)]);let i=s,q=0;while(i>=0){c.push([px[i],py[i],pz[i],p>=0&&q<2?min(rr[p]*.8,rr[i]*[1.3,1.1][q]):rr[i]]);q++;const m=main(i);for(const k of kids[i])if(k!==m)stack.push([k,i]);i=m}if(c.length>1)chains.push({c,r:rr[s],s})}
  chains.sort((a,b)=>b.r-a.r);
  // where the leaves sit: along young wood only
  const thin=S.bush?.012:max(.016,TR*.075),leaves=[];let tot=0;const seg=[];for(const q of chains)for(let i=1;i<q.c.length;i++){const a=q.c[i-1],b=q.c[i];if(b[3]>thin)continue;const l=hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),w=l*(i>q.c.length-3?1.9:1);seg.push([a,b,w]);tot+=w}
  const want=win&&!S.ever?S.cards*.66:S.cards;let acc=0;const per=tot/want;for(const[a,b,w]of seg){acc+=w;while(acc>per){acc-=per;const f=r(),p=[lerp(a[0],b[0],f),lerp(a[1],b[1],f),lerp(a[2],b[2],f)];leaves.push({p,d:nrm([b[0]-a[0],b[1]-a[1],b[2]-a[2]])})}}
  if(S.arch&&!win&&v%2){for(let i=0;i<70;i++){const y=S.b[v]*(.72+r()*.9),a=r()*TAU,q=TR*.8;let e=1e9,c=[0,0];for(const p of chains[0].c){const d=abs(p[1]-y);if(d<e){e=d;c=[p[0],p[2]]}}leaves.push({p:[c[0]+cos(a)*q,y,c[1]+sin(a)*q],d:nrm([cos(a),.35-r()*.6,sin(a)])})}}
  // sky light through the crown: a coarse volume of leaf density, marched upward
  const C=max(.3,R/8),nx=ceil2(R*2.4/C),ny=ceil2(H*1.1/C)+2,G=new Float32Array(nx*nx*ny),at=(x,y,z)=>{const i=floor(x/C+nx/2),j=floor(y/C),k=floor(z/C+nx/2);return i<0||j<0||k<0||i>=nx||k>=nx||j>=ny?-1:(j*nx+k)*nx+i};
  const area=S.size*S.size*.5/(C*C*C);for(const q of leaves){const m=[q.p[0]+q.d[0]*S.size*.4,q.p[1]+q.d[1]*S.size*.4,q.p[2]+q.d[2]*S.size*.4],i=at(...m);if(i>=0)G[i]+=area}
  let B=G;for(let q=0;q<2;q++){const A=B;B=new Float32Array(A.length);for(let j=0;j<ny;j++)for(let k=0;k<nx;k++)for(let i=0;i<nx;i++){let s=0,c=0;for(const[u,w,z]of N7){const I=i+u,J=j+w,K=k+z;if(I<0||J<0||K<0||I>=nx||K>=nx||J>=ny)continue;s+=A[(J*nx+K)*nx+I]*(u||w||z?1:2);c+=u||w||z?1:2}B[(j*nx+k)*nx+i]=s/8}}
  const den=(x,y,z)=>{const i=at(x,y,z);return i<0?0:B[i]};
  const sky=(p)=>{let s=0,w=0;for(const[dx,dy,dz,k]of DIRS){let tau=0;for(let q=1;q<=6;q++)tau+=den(p[0]+dx*C*q,p[1]+dy*C*q,p[2]+dz*C*q)*C;s+=exp(-tau*.42)*k;w+=k}return s/w};
  const cy=S.b[v]+(H-S.b[v])*.42;const outN=p=>{const e=C*1.1;let g=[den(p[0]-e,p[1],p[2])-den(p[0]+e,p[1],p[2]),den(p[0],p[1]-e,p[2])-den(p[0],p[1]+e,p[2]),den(p[0],p[1],p[2]-e)-den(p[0],p[1],p[2]+e)];g=hypot(...g)>1e-4?nrm(g):[0,1,0];const c=nrm([p[0]-t.cx,(p[1]-cy)*1.05,p[2]-t.cz]);return nrm([g[0]*.75+c[0]*.62,g[1]*.75+c[1]*.62+.26,g[2]*.75+c[2]*.62])};
  const near=new Quads(),mid=new Quads(),bl=BARK0+S.bark,aoW=(p,e,rad)=>{const s=sky(p);return cl((.35+.65*s)*(.72+.28*cl(p[1]*1.6))*(.86+.14*e[1]))},flex=p=>pow(cl(p[1]/H),1.5)*cl(.25+hypot(p[0]-t.cx,p[2]-t.cz)/R*.75),hueW=S.red?.95:.5;
  let W=0;for(const q of chains){const R0=q.r,first=q===chains[0]&&!S.bush;const lim=win&&!S.ever?.0105:(S.bush?.006:.013);if(R0<lim&&!first)break;if(!win&&!S.ever&&near.count>(S.bush?200:1150))break;if(near.count>(win?1900:1500))break;const sd2=R0>.2?12:R0>.09?8:R0>.04?6:R0>.02?4:3;const p=rdp(q.c,max(.012,R0*(first?.12:.3)));tube(near,first?dense(p):p,first?14:sd2,bl,max(1,round(TAU*R0/(S.bark===2?.7:.85))),{tile:S.bark===2?.9:1.05,ao:aoW,flex,hue:hueW,flare:first?.85:0,seed:sd%7,v0:r()*3})}
  const ml=win&&!S.ever?(S.bush?.007:TR*.075):(S.bush?.012:TR*.16);for(const q of chains){if(q.r<ml&&q!==chains[0])break;if(mid.count>(win?300:120))break;const first=q===chains[0]&&!S.bush;tube(mid,rdp(q.c,max(.05,q.r*.8)),first?6:q.r>TR*.35?4:3,bl,1,{tile:1.05,ao:aoW,flex,hue:hueW,flare:first?.6:0,seed:sd%7})}
  // leaf sprays: from the twig outward and down, most of them lying flat like a real one, some rolled so the crown has a face from every side
  const D0=TILE[S.leaf[0]][4],reach=S.size*D0*.5,L=[];for(const q of leaves){const N=outN(q.p),lay=S.leaf[r()*S.leaf.length|0],a=r()*TAU;let d=nrm([q.d[0]*.70+N[0]*.60+cos(a)*.50,q.d[1]*.50+N[1]*.30-(S.droop||0)*(.4+.9*r())+(r()-.45)*.45,q.d[2]*.70+N[2]*.60+sin(a)*.50]);let rt2=nrm(cross(d,abs(d[1])>.95?[1,0,0]:[0,1,0]));const u=cross(rt2,d),ro=r()<.55?(r()-.5)*1.1:(r()-.5)*3;rt2=nrm(add([rt2[0]*cos(ro),rt2[1]*cos(ro),rt2[2]*cos(ro)],u,sin(ro)));const k=S.size*(.72+.50*r()),c=add(q.p,d,k*D0*.5),ao=sky(c);
    L.push({q,N,lay,d,rt:rt2,k,c,ao,sh:ao*ao,hue:cl(r()*.7+.3*c[1]/H),e:hypot(c[0]-t.cx,c[1]-cy,c[2]-t.cz)})}
  L.sort((a,b)=>b.e-a.e);for(const l of L){let f=cross(l.rt,l.d);if(dot(f,l.N)<0)f=f.map(v=>-v);const N=nrm([l.N[0]*.72+f[0]*.46+(r()-.5)*.2,l.N[1]*.72+f[1]*.46+(r()-.5)*.2,l.N[2]*.72+f[2]*.46+(r()-.5)*.2]);kite(near,l.q.p,l.d,l.rt,l.k,l.lay,N,.10+.90*l.ao,l.hue,.55+.45*cl(l.c[1]/H),l.sh,.10+(S.droop||0)*.8,r()<.5)}
  midCards(mid,L,S.mc,S.msz,S.mid,r,H,sky,outN,win&&!S.ever);
  return{near,mid,H,R:R*1.05}}
const ceil2=v=>Math.ceil(v),N7=[[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const DIRS=[[0,1,0,1.5],[.7,.7,0,1],[-.7,.7,0,1],[0,.7,.7,1],[0,.7,-.7,1],[.92,.3,.3,.6],[-.92,.3,-.3,.6],[.3,.3,-.92,.6],[-.3,.3,.92,.6]];
const dense=p=>{const o=[p[0]];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],y0=a[1],y1=b[1];if(y0<1.1)for(const y of[-.02,.12,.3,.55,.9])if(y>y0+.05&&y<y1-.05){const f=(y-y0)/(y1-y0);o.push(a.map((v,k)=>v+(b[k]-v)*f))}o.push(b)}return o};
// street-distance crown: gather near sprays into boughs, biggest groups first
function midCards(mid,L,want,size,layer,r,H,sky,outN,win){
  const D0=TILE[layer][4]*.70;let cell=D0*size*.62,G;for(let t=0;t<7;t++){G=new Map();for(const l of L){const k=floor(l.c[0]/cell+500)*1e6+floor(l.c[1]/cell+500)*1e3+floor(l.c[2]/cell+500);let g=G.get(k);if(!g)G.set(k,g={n:0,c:[0,0,0],d:[0,0,0],ao:0,sh:0});g.n++;for(let q=0;q<3;q++){g.c[q]+=l.c[q];g.d[q]+=l.d[q]}g.ao+=l.ao;g.sh+=l.sh}if(G.size<want*.66)break;cell*=1.12}
  const gs=[...G.values()].sort((a,b)=>b.n-a.n);let left=want;const mean=L.length/gs.length;for(const g of gs){if(left<=0)break;const c=g.c.map(v=>v/g.n),N=outN(c),d=nrm([g.d[0]/g.n*.8+N[0]*.7,g.d[1]/g.n*.8+N[1]*.4+.1,g.d[2]/g.n*.8+N[2]*.7]);const m=g.n>mean*.9?2:1,s=size*cl(.62+.30*g.n/mean,.62,1.12)*(cell/(D0*size*.62))**.5;for(let q=0;q<m&&left>0;q++,left--){let rt=nrm(cross(d,abs(d[1])>.95?[1,0,0]:[0,1,0]));const u=cross(rt,d),ro=q*1.45+(r()-.5)*1.1;rt=nrm(add(rt.map(v=>v*cos(ro)),u,sin(ro)));const len=TILE[layer][4]*s;let F=cross(rt,d);if(dot(F,N)<0)F=F.map(v=>-v);kite(mid,add(c,d,-len*.5),d,rt,s,layer,nrm([N[0]*.75+F[0]*.4+(r()-.5)*.2,N[1]*.75+F[1]*.4+(r()-.5)*.2,N[2]*.75+F[2]*.4+(r()-.5)*.2]),.10+.90*g.ao/g.n,.25+.5*r()+.2*c[1]/H,.55+.45*c[1]/H,g.sh/g.n,.14,r()<.5)}}}
function spruce(S,v,sd,win){
  const r=rnd(sd),H=S.H[v],R=S.R[v],near=new Quads(),mid=new Quads(),bl=BARK0+3,lean=(r()-.5)*.2,tp=t=>[lean*t*t,H*t,0];const ao0=p=>cl(.25+.5*p[1]/H);
  const tr=[];for(let i=0;i<=9;i++){const t=i/9;tr.push([...tp(t*.985),lerp(.022*H*.62,.012,pow(t,.8))])}tr[0][1]=-.2;tube(near,dense(tr),9,bl,1,{tile:.9,ao:ao0,flare:.5,seed:sd%5});tube(mid,rdp(tr,.03),4,bl,1,{tile:.9,ao:ao0});
  const ph=r()*9,lv=round(H*1.95),dirt=.045+.02*r();for(let i=0;i<lv;i++){const t=dirt+(1-dirt)*pow(i/lv,.94),m=t>.86?5:7;for(let j=0;j<m;j++){const a=i*GOLD+j*TAU/m+(r()-.5)*.5,k=1+.17*sin(a*2+ph)+.12*sin(a*3.3+ph*2+t*7),len=max(.22,R*pow(1-t,.86)*k*(.80+.34*r())+.10),y=H*t+(r()-.5)*.25,dr=lerp(-.30,.55,pow(t,1.5))+(r()-.5)*.14;const o=[tp(t)[0],y,0],dir=nrm([cos(a),dr,sin(a)]),side=[-sin(a),0,cos(a)],up=nrm(cross(side,dir)[1]>0?cross(side,dir):cross(dir,side));const N=nrm([cos(a)*.9,.62,sin(a)*.9]),li=.34+.66*pow(t,.6),hue=r();
      const f0=cl(1-1.5/len,0,.62);// needles only on the outer part of a long bough
      if(len>1)tube(near,[[...o,.014*len+.008],[...add(o,dir,len*.55),.008*len+.004],[...add(add(o,dir,len*.93),[0,1,0],len*.05),.004]],3,bl,1,{tile:.6,ao:()=>.3,flex:()=>.3});
      const kt=min(1.12,.34+len*.42);kite(near,add(o,dir,max(0,len-kt*1.10)),nrm(add(dir,[0,1,0],.10)),nrm(add(side,up,(r()-.5)*.5)),kt,'spruce',N,li*(.72+.3*r()),hue,.35+.4*t,li*.35,.10,r()<.5);
      const ns=t>.9?2:len>2?8:len>1.1?6:4;for(let q=0;q<ns;q++){const f=lerp(max(.12,f0*.8),.96,(q+r()*.7)/ns),s=q%2?1:-1,hang=q%4>1,b=add(o,dir,len*f);b[1]+=len*.05*f*f;const L2=(hang?.42:.62)*min(1.35,.34+len*.30)*(1.1-.35*f);const d=hang?nrm([dir[0]*.55+side[0]*s*.35,-.75+t*.9,dir[2]*.55+side[2]*s*.35]):nrm([dir[0]*.8+side[0]*s*.85,dir[1]*.8-.10+t*.4,dir[2]*.8+side[2]*s*.85]);let rt=nrm(cross(d,hang?N:[0,1,0]));rt=nrm(add(rt,cross(rt,d),(r()-.5)*.9));const dp=lerp(.34,1,f);kite(near,b,d,rt,L2*1.20,'spruce',nrm(add(N,d,.35)),cl(li*dp*(hang?.72:1)*(.8+.35*r())),hue*.5+r()*.5,.3+.5*f,li*dp*.35,.15,r()<.5)}
      if(j%2===i%2||len<1.2||m===5){const kc=min(1.25,.22+len*.40),q0=add(o,dir,max(0,len-kc*2.35));kite(mid,q0,dir,nrm(add(side,up,(r()-.5)*.7)),kc,'spruceC',N,li*(.62+.25*r()),hue,.4,li*.3,.12);kite(mid,add(o,dir,len*.22),nrm([dir[0],dir[1]-.42+t*.5,dir[2]]),nrm(add(up.map(v=>v*.9),side,(r()-.5)*1.2)),kc*.86,'spruceC',N,li*(.75+.3*r()),hue,.4,li*.3,.12)}}}
  // the inside: old hanging twigs in deep shade, so no bare pole shows
  for(const[Q,n,k]of[[near,230,1],[mid,64,1.75]])for(let i=0;i<n;i++){const t=.03+.90*pow((i+.5)/n,1.25),a=i*GOLD,q=R*pow(1-t,.86)*(.26+.34*r()),d=nrm([cos(a)*.45,-1,sin(a)*.45]);let rt=nrm(cross(d,[cos(a),0,sin(a)]));rt=nrm(add(rt,[cos(a),0,sin(a)],(r()-.5)*.8));const s=min(1.5,(.45+1.05*(1-t))*k),nm=Q===mid?'spruceC':'spruce',kk=s*1.35/TILE[nm][4];kite(Q,[tp(t)[0]+cos(a)*q,H*t+s*.55,sin(a)*q],d,rt,kk,nm,nrm([cos(a),.45,sin(a)]),.20+.30*t*r()+.12*q/R,r(),.2,.06)}
  for(const Q of[near,mid])for(let q=0;q<3;q++)kite(Q,tp(.935),nrm([.06*cos(q*2),1,.06*sin(q*2)]),[cos(q*1.05),0,sin(q*1.05)],(H*.075+.42)/TILE.spruce[4],'spruce',[0,1,0],1,.6,.8,.4,0);
  return{near,mid,H:H*1.03,R:R*1.18}}
function cedar(S,v,sd,win){const r=rnd(sd),H=S.H[v],R=S.R[v],near=new Quads(),mid=new Quads();const rad=t=>R*pow(sin(PI*cl(t*.62+.36)),.8)*(t>.75?1-pow((t-.75)/.27,2)*.75:1);const core=[];for(let i=0;i<=6;i++)core.push([0,H*.93*i/6,0,max(.03,rad(i/6)*.62)]);for(const Q of[near,mid])tube(Q,core,6,Y.cedar,2,{tile:.8,ao:()=>.22});
  for(const[Q,n,s,k]of[[near,820,.62,1],[mid,110,1.35,.9]])for(let i=0;i<n;i++){const t=pow((i+.5)/n,1.08),a=i*GOLD,q=rad(t)*(.70+.22*r()+.1*sin(a*3+t*9)),p=[cos(a)*q,H*t*.94,sin(a)*q],N=nrm([cos(a),.34,sin(a)]),d=nrm([cos(a)*.42+(r()-.5)*.3,1,sin(a)*.42+(r()-.5)*.3]);let rt=nrm(cross(d,N));rt=nrm(add(rt,N,(r()-.5)*1.5));kite(Q,add(p,d,-s*.45),d,rt,s*(1.15+.45*r())/TILE.cedar[4],'cedar',nrm([N[0]+(r()-.5)*.3,N[1],N[2]+(r()-.5)*.3]),(.42+.5*r())*(.6+.4*t),r(),.3*t,.3)}return{near,mid,H:H*1.06,R:R*1.4}}
function juniper(S,v,sd){const r=rnd(sd),H=S.H[v],R=S.R[v],near=new Quads(),mid=new Quads();for(const[Q,n,s]of[[near,330,.55],[mid,46,1.0]])for(let i=0;i<n;i++){const a=i*GOLD+r()*.4,q=sqrt((i+.5)/n),l=q*R*.78,h=H*(1-q*q*.72)*(.55+.5*r()),p=[cos(a)*l,max(.02,h*.62),sin(a)*l],d=nrm([cos(a),.28+.5*r()-.2*q,sin(a)]);let rt=nrm(cross(d,[0,1,0]));rt=nrm(add(rt,cross(rt,d),(r()-.5)*1.4));kite(Q,add(p,d,-s*.35),d,rt,s*(1.15+.45*r())/TILE.cedar[4],'cedar',nrm([cos(a)*q*.8,1,sin(a)*q*.8]),(.35+.6*r())*(1-.25*q),r(),.15,.25)}return{near,mid,H:H*1.3,R:R*1.25}}
function hedge(S,v,sd,win){const r=rnd(sd),near=new Quads(),mid=new Quads(),L=1.8,W=.82,H=S.H[v];
  if(!win)for(const Q of[near,mid]){const w=W*.32,h=H*.84,l=L/2;const f=(a,b,c,d,n)=>{for(const[p,u,q]of[[a,0,0],[b,3,0],[c,0,1.8],[d,3,1.8]])Q.v(p,n,u,q,Y.hedge,.14,0,.2,0);Q.end()};f([-l,0,w],[l,0,w],[-l,h,w],[l,h,w],[0,0,1]);f([l,0,-w],[-l,0,-w],[l,h,-w],[-l,h,-w],[0,0,-1]);f([-l,h,w],[l,h,w],[-l,h,-w],[l,h,-w],[0,1,0])}
  for(const[Q,n,s]of[[near,760,.36],[mid,90,.8]])for(let i=0;i<n;i++){const f=r(),x=(r()-.5)*L;let p,N;if(f<.36){p=[x,H*(.90+.05*r()),(r()-.5)*W];N=[0,1,0]}else{const s2=f<.68?1:-1,y=H*pow(r(),.8)*.94;p=[x,y,s2*W*(.42+.07*r())];N=nrm([0,.22,s2])}const d=nrm([N[0]*.5+(r()-.5)*1.5,N[1]*.6+.5+(r()-.5)*.8,N[2]*.6+(r()-.5)*1.1]);let rt=nrm(cross(d,abs(d[1])>.95?[1,0,0]:[0,1,0]));rt=nrm(add(rt,cross(rt,d),(r()-.5)*2));kite(Q,add(p,d,-s*.62),d,rt,s*(1.05+.4*r())/TILE.hedge[4],'hedge',nrm([N[0]+(r()-.5)*.6,N[1]+(r()-.5)*.4+.1,N[2]+(r()-.5)*.4]),(.34+.66*cl(p[1]/H))*(.7+.3*r()),r(),.12,.4*p[1]/H)}return{near,mid,H:H*1.1,R:1.05}}
// every variant of every species in use, in a fixed order
export function growAll(season,only){const win=season==='winter',out=[];let sd=1201;for(const k in SPEC){const S=SPEC[k];for(let v=0;v<S.n;v++){sd+=7919;if(only&&!only.has(k))continue;const t=S.make?S.make(S,v,sd,win):plant(S,v,sd,win);t.kind=k;t.v=v;t.big=BIG.has(k);t.ever=!!S.ever||k==='hedge';out.push(t)}}return out}
