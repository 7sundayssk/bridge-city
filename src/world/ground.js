import * as THREE from 'three';
import {inRing,ringBox,mulberry,hash,Grid} from '../core/data.js';
import {CORE} from './world.js';
// Clip-mapped painted ground: one far texture for the whole city, sharp vector-painted tiles near the player.
const T=128,MID=1024;
export class Ground{
  constructor(world,opt){
    this.w=world;this.season=opt.season;this.near=opt.quality==='low'?512:1024;this.max=opt.quality==='low'?9:opt.quality==='high'?25:16;
    this.pal=opt.season==='winter'?{grass:'#e9edf2',grassB:['#dfe5ec','#f6f8fb','#cfd6de'],conc:'#c9ccd0',asph:'#8d9096',asph2:'#a3a6ab',alley:'#c7c8ca',curb:'#e3e6ea',path:'#cfd2d6',dirt:'#c9c5bd',park:'#e6ebf1',pitch:'#eef2f6',lot:'#a9acb1',yel:'rgba(190,160,60,.35)',whi:'rgba(255,255,255,.35)',flower:'#dfe5ec',play:'#d9d3c5',wood:'#d5dbe0',pool:'#dbe9f2'}
     :{grass:'#6d7842',grassB:['#5c6c37','#87894f','#7a8249'],conc:'#aea798',asph:'#565453',asph2:'#605d5a',alley:'#857b6e',curb:'#c3bfb3',path:'#b2aa9a',dirt:'#94825f',park:'#64793c',pitch:'#5e7f3a',lot:'#575553',yel:'rgba(222,178,52,.92)',whi:'rgba(238,238,232,.88)',flower:'#7d5a52',play:'#c7a876',wood:'#4f6132',pool:'#6d9fb0'};
    this.index();this.patterns();this.tiles=new Map();this.pool=[];this.group=new THREE.Group();this.group.name='ground';
    this.buildFar();this.buildMeshes();this.q=[];
  }
  index(){
    const w=this.w,d=w.d;const nd=w.graph.nodes;const deg=nd.map(()=>[]);w.streets.forEach(s=>{deg[s.a].push(s);deg[s.b].push(s)});this.deg=deg;
    const tr=(n,s)=>deg[n].length<3?0:Math.max(...deg[n].filter(o=>o!==s).map(o=>o.half))+1.2;
    w.streets.forEach((s,i)=>{s.tA=tr(s.a,s);s.tB=tr(s.b,s);s.box=ringBox(s.pts);s.core=inRing(s.pts[0][0],s.pts[0][1],CORE)&&inRing(s.pts[s.pts.length-1][0],s.pts[s.pts.length-1][1],CORE)});
    const mk=(l,p)=>{const g=new Grid(64);l.forEach((s,i)=>{const b=s.box||(s.box=ringBox(s.pts||s.ring));g.add(i,b[0]-p,b[1]+p,b[2]-p,b[3]+p)});return g};
    this.gS=mk(w.streets,14);this.gV=mk(d.svc,8);this.gP=mk(d.paths,4);this.gC=mk(d.cross,4);this.gL=mk(d.land,2);this.gB=mk(d.bld,20);this.rails=d.rails.map(p=>({pts:p}));this.gR=mk(this.rails,5);
  }
  patterns(){
    const P=this.pal,win=this.season==='winter',S=512,M=36;const mk=(fn,seed)=>{const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');fn(g,mulberry(seed));const p=g.createPattern(c,'repeat');p.setTransform(new DOMMatrix().scale(M/S));p._c=c;return p};
    const wrap=(g,f,x,y,r)=>{for(const a of[0,-S,S])for(const b of[0,-S,S])if(x+a>-r&&x+a<S+r&&y+b>-r&&y+b<S+r)f(x+a,y+b)};
    const blot=(g,r,cols,n,r0,r1,al)=>{for(let i=0;i<n;i++){const x=r()*S,y=r()*S,R=r0+r()*(r1-r0);const c=cols[r()*cols.length|0];wrap(g,(a,b)=>{const q=g.createRadialGradient(a,b,0,a,b,R);q.addColorStop(0,c);q.addColorStop(1,c+'00');g.globalAlpha=al;g.fillStyle=q;g.fillRect(a-R,b-R,2*R,2*R)},x,y,R)}g.globalAlpha=1};
    const speck=(g,r,n,a,l=0,h=255)=>{for(let i=0;i<n;i++){const v=r()<.5?l:h;g.fillStyle=`rgba(${v},${v},${v},${a*r()})`;g.fillRect(r()*S,r()*S,1+r()*1.4,1+r()*1.4)}};
    const base=(g,c)=>{g.fillStyle=c;g.fillRect(0,0,S,S)};
    const grass=(c)=>(g,r)=>{base(g,c);blot(g,r,P.grassB,90,14,70,.38);if(!win){for(let i=0;i<9000;i++){g.fillStyle=r()<.5?'rgba(40,55,20,.22)':'rgba(190,190,110,.18)';g.fillRect(r()*S,r()*S,1,1.6)}}else speck(g,r,3000,.05,120,255)};
    const asph=(c,cr)=>(g,r)=>{base(g,c);blot(g,r,win?['#ffffff','#777b80']:['#454443','#6b6966'],40,16,80,win?.35:.16);speck(g,r,15000,.07);
      g.lineCap='round';for(let i=0;i<cr;i++){let x=r()*S,y=r()*S,a=r()*6.28;g.strokeStyle=win?'rgba(60,62,66,.3)':'rgba(48,45,41,.3)';g.lineWidth=.35+r()*.4;g.beginPath();g.moveTo(x,y);for(let k=0;k<14;k++){a+=(r()-.5)*1.1;x+=Math.cos(a)*5;y+=Math.sin(a)*5;g.lineTo(x,y)}g.stroke()}
      for(let i=0;i<2;i++){g.fillStyle=win?'rgba(255,255,255,.12)':'rgba(70,66,60,.16)';g.fillRect(r()*S*.8,r()*S*.8,20+r()*40,14+r()*22)}};
    this.p={grass:mk(grass(P.grass),1),park:mk(grass(P.park),2),pitch:mk(grass(P.pitch),3),wood:mk(grass(P.wood),4),
      asph:mk(asph(P.asph,16),5),asph2:mk(asph(P.asph2,24),6),lot:mk(asph(P.lot,18),7),
      alley:mk((g,r)=>{base(g,P.alley);blot(g,r,win?['#ffffff','#9a9a9a']:['#6d6455','#a79b86'],50,10,50,.4);speck(g,r,16000,.2)},8),
      path:mk((g,r)=>{base(g,P.path);blot(g,r,['#8b877c','#c4c0b4'],20,20,60,.25);speck(g,r,6000,.08)},9),
      conc:mk((g,r)=>{base(g,P.conc);blot(g,r,['#8d897d','#c6c2b6'],36,18,70,.28);speck(g,r,9000,.08);const k=S/24;for(let i=0;i<24;i++)for(let j=0;j<24;j++){if(r()<.16){g.fillStyle=`rgba(${r()<.5?'60,58,52':'235,232,222'},.09)`;g.fillRect(i*k,j*k,k,k)}}g.strokeStyle='rgba(60,56,48,.33)';g.lineWidth=.9;g.beginPath();for(let i=0;i<=24;i++){g.moveTo(i*k,0);g.lineTo(i*k,S);g.moveTo(0,i*k);g.lineTo(S,i*k)}g.stroke()},10),
      field:mk((g,r)=>{base(g,win?P.grass:'#b39d5a');blot(g,r,win?P.grassB:['#c7b06a','#9b8a4c','#a99455'],60,20,80,.3);if(!win){g.strokeStyle='rgba(110,90,40,.16)';g.lineWidth=2;for(let i=0;i<S;i+=9){g.beginPath();g.moveTo(0,i);g.lineTo(S,i);g.stroke()}}},12),
      dirt:mk((g,r)=>{base(g,P.dirt);blot(g,r,['#7b6a4a','#b19d77'],40,10,50,.35);speck(g,r,9000,.15)},11)};
    // align downtown paving to the downtown street grid
    const s=this.w.streets.find(s=>s.name==='21st Street East')||this.w.streets[0];const a=Math.atan2(s.pts[1][1]-s.pts[0][1],s.pts[1][0]-s.pts[0][0]);this.p.conc.setTransform(new DOMMatrix().rotate(a*57.29578).scale(M/S));
  }
  paint(g,x0,z0,size,ppm,px=0,py=0){
    const w=this.w,d=w.d,p=this.p,P=this.pal,near=ppm>4;const X1=x0+size,Z1=z0+size;const win=this.season==='winter';
    g.setTransform(ppm,0,0,ppm,px-x0*ppm,py-z0*ppm);g.lineCap=g.lineJoin='round';g.setLineDash([]);
    const line=q=>{g.beginPath();g.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length;i++)g.lineTo(q[i][0],q[i][1])};
    const poly=q=>{g.beginPath();g.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length;i++)g.lineTo(q[i][0],q[i][1]);g.closePath()};
    const st=(q,wd,s)=>{g.lineWidth=wd;g.strokeStyle=s;line(q);g.stroke()};
    const get=(G,l,m)=>G.box(x0-m,X1+m,z0-m,Z1+m).sort((a,b)=>a-b).map(i=>l[i]);
    g.fillStyle=p.grass;g.fillRect(x0,z0,size,size);
    g.fillStyle=p.conc;poly(CORE);g.fill();
    const B=get(this.gB,d.bld,8),L=get(this.gL,d.land,2),S=get(this.gS,w.streets,10),V=get(this.gV,d.svc,6),W=get(this.gP,d.paths,3),C=get(this.gC,d.cross,3),R=get(this.gR,this.rails,5);
    for(const b of B)if(b.k===3||b.k===4||b.k===7){g.lineWidth=b.k===7?18:10;g.strokeStyle=b.k===7?p.lot:p.conc;poly(b.ring);g.stroke()}else if(b.k===6||b.k===5){g.lineWidth=5;g.strokeStyle=p.conc;poly(b.ring);g.stroke()}
    for(const l of L){const k=l.k;g.fillStyle=k===1?p.park:k===2?p.pitch:k===3?p.lot:k===4?P.flower:k===5?p.dirt:k===6?P.pool:k===7?p.wood:k===8?'#dfe8ee':k===9?(win?'#d6e0e7':'#4f6a72'):k===10?p.field:p.park;poly(l.ring);g.fill();
      if(near){if(k===3){g.lineWidth=.3;g.strokeStyle=P.curb;g.stroke()}
        if(k===4&&!win){g.save();g.clip();const r=mulberry(l.ring.length*7+(l.ring[0][0]|0));const b=l.box;for(let i=0;i<260;i++){g.fillStyle=['#d84f6a','#f0c33c','#e8e2d6','#b04fae','#5f7d3a'][i%5];g.fillRect(b[0]+r()*(b[1]-b[0]),b[2]+r()*(b[3]-b[2]),.3,.3)}g.restore()}
        if(k===2&&!win){g.lineWidth=.12;g.strokeStyle='rgba(255,255,255,.75)';g.stroke()}}
      if(k===2&&l.sport===1&&!win){const b=l.box;g.save();g.clip();g.fillStyle='#b08a5c';g.beginPath();g.arc(l.ring[0][0],l.ring[0][1],28,0,7);g.fill();g.restore()}}
    // river bed / shore
    g.fillStyle=win?'#cfd8df':'#7b7455';g.beginPath();for(const r of d.river){r.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath()}g.fill('evenodd');g.lineWidth=5;g.strokeStyle=win?'rgba(220,228,234,.7)':'rgba(120,112,80,.55)';g.stroke();
    for(const r of R){st(r.pts,4.4,win?'#b9b6b0':'#7d756a');if(near){g.setLineDash([.24,.36]);st(r.pts,2.5,'#4c4036');g.setLineDash([]);st(r.pts,1.62,win?'#c5c2bc':'#83796d');g.lineWidth=.1;for(const o of[-.75,.75]){this.off(g,r.pts,o,'#c8c4bd',.09)}}else st(r.pts,1.8,'#5a5148')}
    // service roads
    for(const s of V)st(s.pts,s.half*2+.1,s.alley?p.alley:p.lot);
    if(near)this.stalls(g,V,L,P);
    // front driveways and walks in the newer neighbourhoods
    if(near||ppm>.7)for(const b of B)if(b.drv){const q=b.drv;g.lineCap='butt';g.lineWidth=q[4]+.12;g.strokeStyle=win?'#b4b9bf':'#8f897c';g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(q[2],q[3]);g.stroke();g.lineWidth=q[4];g.strokeStyle=p.path;g.stroke();if(near&&q[5]!==undefined){g.lineWidth=1.1;g.beginPath();g.moveTo(q[5],q[6]);g.lineTo(q[7],q[8]);g.stroke()}g.lineCap='round'}
    // contact shadows
    if(near){for(const[k,a]of[[3.2,.07],[2,.09],[1,.13]]){g.lineWidth=k;g.strokeStyle=`rgba(18,18,22,${a})`;for(const b of B){poly(b.ring);g.stroke()}}}
    for(const s of W)if(s.k){st(s.pts,s.half*2,s.k===2?p.dirt:p.path)}
    // streets: kerb, then asphalt so junctions merge cleanly
    const S2=S.filter(s=>!s.ys);
    if(near)for(const s of S2)if(s.core&&s.cls<8)for(const o of[-1,1]){if(o<0&&s.oneway&&s.tw)continue;const q=o*(s.half+.98),A=(s.tA||0)*.6,U=(s.tB||0)*.6; // paver band between curb and sidewalk
      g.lineCap='butt';this.off(g,s.pts,q,win?'#c3bdb8':'#94705c',1.25,A,U);if(!win){g.setLineDash([.18,.22]);this.off(g,s.pts,q-.31,'rgba(60,38,30,.20)',.3,A,U);this.off(g,s.pts,q+.31,'rgba(230,190,160,.16)',.3,A,U);g.setLineDash([.03,.17]);this.off(g,s.pts,q,'rgba(50,34,28,.35)',1.25,A,U);g.setLineDash([])}g.lineCap='round'}
    for(const s of S2)st(s.pts,s.half*2+(near?.5:.9),P.curb);
    if(near)for(const s of S2)st(s.pts,s.half*2+.1,win?'#b9bdc3':'#4a4a4d');
    for(const s of S2)st(s.pts,s.half*2-(near?.25:0),s.cls>=4?p.asph:p.asph2);
    for(const s of W)if(!s.k){st(s.pts,s.half*2+.12,win?'#aeb3b9':'#8b867a');st(s.pts,s.half*2,p.path);if(near){g.lineCap='butt';g.setLineDash([.05,1.5]);st(s.pts,s.half*2,'rgba(60,56,48,.45)');g.setLineDash([]);g.lineCap='round'}}
    if(near&&w.pitGrid)for(const i of w.pitGrid.box(x0-2,X1+2,z0-2,Z1+2)){const q=w.pits[i],c=Math.cos(q[2]),n=Math.sin(q[2]);const R=k=>{g.beginPath();for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]])g.lineTo(q[0]+(a*c-b*n)*k,q[1]+(a*n+b*c)*k);g.closePath();g.fill()};g.fillStyle=win?'#d9dcdf':'#a39c8c';R(.72);g.fillStyle=win?'#e8ebef':'#5b4a38';R(.6)}
    // asphalt again across sidewalk stubs where a crossing meets the street is handled by crossings
    for(const s of S2)this.marks(g,s,near,P,win);
    g.lineCap='butt';for(const c of C){if(c.pts.length<2)continue;if(c.zebra){g.setLineDash([.5,.62]);st(c.pts,2.7,P.whi);g.setLineDash([])}else if(near&&inRing(c.pts[0][0],c.pts[0][1],CORE)){this.off(g,c.pts,1.35,P.whi,.16);this.off(g,c.pts,-1.35,P.whi,.16)}}
    if(win){ // ploughed windrows
      for(const s of S2)for(const o of[-1,1])this.off(g,s.pts,o*(s.half-.35),'rgba(250,252,255,.8)',.9,s.tA,s.tB)}
  }
  off(g,q,o,style,wd,tA=0,tB=0){const n=q.length;let L=0;const l=[0];for(let i=1;i<n;i++){L+=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);l.push(L)}if(L-tA-tB<1)return;g.lineWidth=wd;g.strokeStyle=style;g.beginPath();let on=false;
    for(let i=1;i<n;i++){const a=q[i-1],b=q[i],s=l[i]-l[i-1];if(s<.01)continue;const dx=(b[0]-a[0])/s,dz=(b[1]-a[1])/s;const t0=Math.max(0,tA-l[i-1]),t1=Math.min(s,L-tB-l[i-1]);if(t1<=t0)continue;const nx=-dz*o,nz=dx*o;const px=a[0]+dx*t0+nx,pz=a[1]+dz*t0+nz;on?g.lineTo(px,pz):g.moveTo(px,pz);on=true;g.lineTo(a[0]+dx*t1+nx,a[1]+dz*t1+nz)}g.stroke()}
  marks(g,s,near,P,win){
    g.lineCap='butt';const T=s.tA?s.tA+3.4:0,U=s.tB?s.tB+3.4:0;const lw=near?.13:.34;
    const nA=this.w.graph.nodes[s.a],nB=this.w.graph.nodes[s.b];
    if(s.cls>=4){
      if(!s.oneway){const lf=Math.max(1,s.lanes>>1);if(s.cls>=5){this.off(g,s.pts,-.14,P.yel,lw,T,U);this.off(g,s.pts,.14,P.yel,lw,T,U)}else{g.setLineDash([3,4.5]);this.off(g,s.pts,0,P.yel,lw,T,U);g.setLineDash([])}
        g.setLineDash([3,6]);for(let i=1;i<lf;i++){this.off(g,s.pts,i*3.4,P.whi,lw,T,U);this.off(g,s.pts,-i*3.4,P.whi,lw,T,U)}g.setLineDash([])}
      else{g.setLineDash([3,6]);for(let i=1;i<s.lanes;i++)this.off(g,s.pts,(i-s.lanes/2)*3.5,P.whi,lw,T,U);g.setLineDash([]);if(s.cls>=8){this.off(g,s.pts,s.half-.7,P.whi,lw,0,0);this.off(g,s.pts,-s.half+.7,P.yel,lw,0,0)}else if(s.tw){const m=s.tw/2;if(m<s.half-.7)this.off(g,s.pts,-m+.15,P.yel,lw,T,U);else this.off(g,s.pts,-s.half+.45,P.yel,lw,T,U)}}
    }
    if(near&&s.core&&s.half>5.2&&s.cls<8){g.setLineDash([.12,6.4]);for(const o of[-1,1])if(o>0||!s.oneway||!s.tw)this.off(g,s.pts,o*(s.half-1.15),P.whi,2.1,T+4,U+4);g.setLineDash([])}
    if(near){ // wheel wear
      if(!win){ // sand along the curb, sealed frost cracks across, oil down the lanes
        const cs=o=>o>0||!s.oneway||!s.tw;for(const o of[-1,1])if(cs(o)){this.off(g,s.pts,o*(s.half-.75),'rgba(170,154,124,.13)',1.5,0,0);this.off(g,s.pts,o*(s.half-.38),'rgba(168,150,118,.26)',.7,0,0);this.off(g,s.pts,o*(s.half-.2),'rgba(74,66,54,.34)',.2,0,0)}
        const lim=s.half-.25;let t=(s.tA||0)*.5+3+hash(s.id*3.3)*9;while(t<s.len-2){let acc=0;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],k=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+k>t){const f=t-acc,dx=(b[0]-a[0])/k,dz=(b[1]-a[1])/k,h0=hash(s.id*17+t*3.1),l0=h0<.6?-lim:-lim*h0*.4,l1=h0>.25?lim:lim*(.2+h0);g.lineWidth=.05+h0*.07;g.strokeStyle=h0<.7?'rgba(42,40,38,.62)':'rgba(60,56,50,.4)';g.beginPath();let e=0,u=l0;const N=Math.ceil((l1-l0)/.55);for(let q=0;q<=N;q++){u=l0+(l1-l0)*q/N;e+=(hash(s.id*7+t+q*1.7)-.5)*.3;const x=a[0]+dx*(f+e)-dz*u,z=a[1]+dz*(f+e)+dx*u;q?g.lineTo(x,z):g.moveTo(x,z)}g.stroke();break}acc+=k}t+=7+hash(s.id*5+t)*15}
        const lanes=s.lanes,sp=3.4;for(let i=0;i<lanes;i++)this.off(g,s.pts,(i-(lanes-1)/2)*sp,'rgba(52,48,43,.075)',.9,0,0);for(let i=0;i<lanes;i++){const c=(i-(lanes-1)/2)*sp;for(const o of[-.8,.8])this.off(g,s.pts,c+o,'rgba(40,37,33,.05)',.55,0,0)}}
      const bar=(n,atA)=>{if(!(n.signal||n.stop))return;const tr=atA?s.tA:s.tB;if(!tr)return;if(s.oneway&&atA)return;const q=atA?s.pts:[...s.pts].reverse();const L=s.len;const m=tr+3.1;if(L<m+4)return;let acc=0;for(let i=1;i<q.length;i++){const a=q[i-1],b=q[i],k=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+k>m){const t=m-acc,dx=(b[0]-a[0])/k,dz=(b[1]-a[1])/k,x=a[0]+dx*t,z=a[1]+dz*t;/* traffic arriving travels -d; its right side is */const rx=dz,rz=-dx;const h=Math.min(s.half-.4,s.lanes*1.75+.2);const l0=s.oneway?-h:.2;g.lineWidth=.45;g.strokeStyle=P.whi;g.beginPath();g.moveTo(x+rx*l0,z+rz*l0);g.lineTo(x+rx*h,z+rz*h);g.stroke();return}acc+=k}};
      bar(nA,true);bar(nB,false);
      const h=hash(s.id);for(let t=T+8+h*20;t<s.len-U-5;t+=38+h*30){let acc=0;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],k=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+k>t){const f=(t-acc)/k,o=(hash(s.id*31+t|0)-.5)*s.half;const dx=(b[0]-a[0])/k,dz=(b[1]-a[1])/k;const x=a[0]+(b[0]-a[0])*f-dz*o,z=a[1]+(b[1]-a[1])*f+dx*o;g.fillStyle='#3b3a3a';g.beginPath();g.arc(x,z,.42,0,7);g.fill();g.strokeStyle='#24242699';g.lineWidth=.07;g.beginPath();g.arc(x,z,.36,0,7);g.arc(x,z,.2,0,7);g.stroke();break}acc+=k}}
    }
    g.lineCap='round';
  }
  stalls(g,V,L,P){g.lineCap='butt';for(const s of V){if(s.alley||s.half!==2.9)continue;const a=s.pts;for(const o of[-1,1]){g.setLineDash([.11,2.65]);this.off(g,a,o*5.5,P.whi,5,4,4);g.setLineDash([])}}g.lineCap='round'}
  buildFar(){
    const b=this.w.bounds,W=b.maxX-b.minX,H=b.maxZ-b.minZ;this.farS=Math.max(W,H);const N=this.near===512?2048:4096;const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');this.paint(g,b.minX,b.minZ,this.farS,N/this.farS);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;this.farTex=t;this.farMat=this.mat(t);
  }
  detail(){if(this._dt)return this._dt;const N=256,a=new Uint8Array(N*N*4),r=mulberry(99);for(let i=0;i<N*N;i++){const v=110+r()*70|0;a[i*4]=a[i*4+1]=a[i*4+2]=v;a[i*4+3]=255}const t=new THREE.DataTexture(a,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return this._dt=t}
  // Evening showers: from supper on the streets are wet, by day only the low spots hold water.
  wet(hour,night){const h=(hour+24)%24,k=THREE.MathUtils.smoothstep;const e=h>12?k(h,17.2,19.5):1-k(h,6.5,9.5);this.uW.value=this.season==='winter'?.25*night:Math.max(e,night*.95)}
  mat(map){const m=new THREE.MeshStandardMaterial({map,roughness:.94,metalness:0,envMapIntensity:.55});const dt=this.detail();this.uW??={value:0};m.onBeforeCompile=s=>{s.uniforms.uD={value:dt};s.uniforms.uW=this.uW;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float crest;varying vec2 vWp;varying float vCr;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xz;vCr=crest;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uD;uniform float uW;varying vec2 vWp;varying float vCr;float gWet,gHard,gNear;float dq(vec2 p){return texture2D(uD,p).r;}').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=.635+texture2D(uD,vWp*.42).r*.34+texture2D(uD,vWp*.061).r*.2+texture2D(uD,vWp*.0093).r*.1; float gx=length(fwidth(vWp));float gn=1.-smoothstep(.012,.06,gx);float gr=smoothstep(.012,.05,diffuseColor.g-diffuseColor.r); float g1=texture2D(uD,vWp*1.9).r-.57,g2=texture2D(uD,vWp*vec2(5.1,4.3)).r-.57;diffuseColor.rgb*=1.+gn*(g1*.9+g2*.75)*(1.+gr*.8);float ag=texture2D(uD,vWp*.71).r;diffuseColor.rgb*=1.+(1.-gr)*(1.-smoothstep(.02,.09,gx))*(smoothstep(.655,.69,ag)*.22-smoothstep(.47,.44,ag)*.2); float g3=texture2D(uD,vWp*.0011).r-.57,g4=texture2D(uD,vWp*.0043+.31).r-.57,g5=texture2D(uD,vWp*vec2(.021,.027)).r-.57;float dry=clamp(.32+g3*2.6+g4*2.2+g5*1.4,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(vec3(.80,.93,.74),vec3(1.36,1.08,.74),dry),gr*.8);diffuseColor.rgb*=1.+gr*(g5*1.1+g4*.7);diffuseColor.rgb*=1.-gr*.08;diffuseColor.rgb*=mix(vec3(1.),vCr>0.?vec3(1.32,1.16,.92):vec3(.60,.70,.62),min(1.,abs(vCr)*1.25));'+`
 {float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));gHard=(1.-gr)*(1.-smoothstep(.42,.6,lum));gNear=1.-smoothstep(.010,.05,gx);float lo=dq(vWp*.0047+.2)*.55+dq(vWp*.0131)*.30+dq(vWp*.047)*.15;float pud=smoothstep(.588,.632,lo+(dq(vWp*.53)-.57)*.05)*step(.55,normalize(vNormal).y+1.);gWet=gHard*max(uW*.46,pud*(.42+.58*uW));diffuseColor.rgb*=mix(1.,.50,gWet*.95);
  float st=dq(vWp*.31)-.57,st2=dq(vWp*3.7)-.57;diffuseColor.rgb*=1.+gHard*(st*.35+st2*.55*gNear);}`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(roughness,.80+(dq(vWp*1.3)-.57)*.6,gHard),.15,smoothstep(.15,.85,gWet));')
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {float am=gNear*(1.-smoothstep(.4,.9,gWet));vec2 e=vec2(.0016,0.);vec2 u=vWp*1.9,u2=vWp*6.3;vec2 g=vec2(dq(u+e)-dq(u-e),dq(u+e.yx)-dq(u-e.yx))*.55+vec2(dq(u2+e*3.)-dq(u2-e*3.),dq(u2+e.yx*3.)-dq(u2-e.yx*3.))*.45;normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*am*mix(2.4,1.7,gHard));}`)
 .replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a=1.-gWet;')};m.customProgramCacheKey=()=>'ground2';return m}
  // Three rings: 16 m mesh blocks to the horizon, 1 m/px painted tiles out to ~900 m, then 128 m tiles with vector-sharp paint underfoot.
  buildMeshes(){
    const w=this.w,d=w.d;this.n=T/d.cs;this.nx=Math.ceil((d.nx-1)/this.n);this.nz=Math.ceil((d.nz-1)/this.n); // cover the last part-tile too: heights clamp at the border
    const n=this.n;
    this.H=(i,j)=>d.H[Math.min(d.nz-1,Math.max(0,j))*d.nx+Math.min(d.nx-1,Math.max(0,i))];
    this.idx=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;this.idx.push(a,a+n+2,a+1,a,a+n+1,a+n+2)}
    this.mids=new Map();this.midPool=[];this.midMax=this.near===512?6:9;this.midN=this.near===512?512:1024;
    this.blocks=[];const BN=4;for(let bz=0;bz<this.nz;bz+=BN)for(let bx=0;bx<this.nx;bx+=BN){const wx=Math.min(BN,this.nx-bx),wz=Math.min(BN,this.nz-bz);this.blocks.push(this.block(bx,bz,wx,wz))}
  }
  midOf(ox,oz){const b=this.w.bounds;return Math.floor((ox-b.minX)/MID+1e-6)+','+Math.floor((oz-b.minZ)/MID+1e-6)}
  geom(ox,oz,nx,nz,cs,st,skirt){ // grid patch with far + mid (+near) uv sets
    const b=this.w.bounds,gi0=Math.round((ox-b.minX)/this.w.d.cs),gj0=Math.round((oz-b.minZ)/this.w.d.cs),H=this.H,C=this.w.d.cs;const mx=b.minX+Math.floor((ox-b.minX)/MID+1e-6)*MID,mz=b.minZ+Math.floor((oz-b.minZ)/MID+1e-6)*MID;
    const P=[],N=[],F=[],M=[],U=[],K=[],D=this.w.d;const put=(i,j,dy)=>{const a=gi0+i*st,c=gj0+j*st;K.push((D.crest?.[Math.min(D.nz-1,Math.max(0,c))*D.nx+Math.min(D.nx-1,Math.max(0,a))]||0)/127);P.push(i*cs,H(a,c)-dy,j*cs);const x=H(a-1,c)-H(a+1,c)+H(a-2,c)-H(a+2,c),z=H(a,c-1)-H(a,c+1)+H(a,c-2)-H(a,c+2),l=Math.hypot(x,6*C,z);N.push(x/l,6*C/l,z/l);const X=ox+i*cs,Z=oz+j*cs;F.push((X-b.minX)/this.farS,(Z-b.minZ)/this.farS);M.push((X-mx)/MID,(Z-mz)/MID);U.push(i/nx,j/nz)};
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)put(i,j,0);let I=null;
    if(skirt){I=[];const q=(i,j)=>j*(nx+1)+i;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)I.push(q(i,j),q(i+1,j+1),q(i+1,j),q(i,j),q(i,j+1),q(i+1,j+1));
      const edge=(l)=>{let p=-1;for(const[i,j]of l){const k=P.length/3;put(i,j,1.6);if(p>=0){const a=q(...l[p]),c=q(i,j);I.push(a,c,k,a,k,k-1,a,k,c,a,k-1,k)}p++}};const A=[],B=[],D=[],E=[];for(let i=0;i<=nx;i++){A.push([i,0]);B.push([i,nz])}for(let j=0;j<=nz;j++){D.push([0,j]);E.push([nx,j])}[A,B,D,E].forEach(edge)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));const uf=new THREE.Float32BufferAttribute(F,2),um=new THREE.Float32BufferAttribute(M,2);g.setAttribute('uv',uf);g.setAttribute('crest',new THREE.Float32BufferAttribute(K,1));g.setIndex(I||this.idx);g.computeBoundingSphere();return{g,uf,um,un:I?null:new THREE.Float32BufferAttribute(U,2)}}
  mesh(q,ox,oz){const m=new THREE.Mesh(q.g,this.farMat);m.position.set(ox,0,oz);m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();return m}
  block(bx,bz,wx,wz){const b=this.w.bounds,ox=b.minX+bx*T,oz=b.minZ+bz*T,st=16/this.w.d.cs,cs=this.w.d.cs*st,q=this.geom(ox,oz,wx*T/cs,wz*T/cs,cs,st,true);const m=this.mesh(q,ox,oz);this.group.add(m);return{m,uf:q.uf,um:q.um,ox,oz,w:wx*T,h:wz*T,bx,bz,wx,wz,mid:this.midOf(ox,oz),tiles:null}}
  tile(tx,tz){const b=this.w.bounds,ox=b.minX+tx*T,oz=b.minZ+tz*T,q=this.geom(ox,oz,this.n,this.n,this.w.d.cs,1,false);const t={m:this.mesh(q,ox,oz),uf:q.uf,um:q.um,un:q.un,ox,oz,slot:null,key:tx+','+tz,mid:this.midOf(ox,oz)};this.group.add(t.m);this.tiles.set(t.key,t);this.base(t);return t}
  base(t){const q=this.mids.get(t.mid);if(q&&!q.job){t.m.material=q.mat;t.m.geometry.setAttribute('uv',t.um)}else{t.m.material=this.farMat;t.m.geometry.setAttribute('uv',t.uf)}}
  drop(t){if(t.slot){t.slot.t=null;t.slot=null}if(t.sharp){const j=t.sharp;t.sharp=null;j.t=null;j.job=0}for(const j of this.sh||[])if(j.t===t){j.t=null;j.job=0}this.group.remove(t.m);t.m.geometry.dispose();this.tiles.delete(t.key)}
  rebase(key){for(const b of this.blocks)if(b.mid===key)this.base(b);for(const t of this.tiles.values())if(t.mid===key&&!t.slot&&!t.sharp)this.base(t)}
  middle(x,z,burst){ // paint the 1 m/px ring a quarter tile at a time
    const b=this.w.bounds,want=[],R=this.near===512?620:900;const a0=Math.floor((x-R-b.minX)/MID),a1=Math.floor((x+R-b.minX)/MID),c0=Math.floor((z-R-b.minZ)/MID),c1=Math.floor((z+R-b.minZ)/MID);const NX=Math.ceil((b.maxX-b.minX)/MID),NZ=Math.ceil((b.maxZ-b.minZ)/MID);
    for(let c=Math.max(0,c0);c<=Math.min(NZ-1,c1);c++)for(let a=Math.max(0,a0);a<=Math.min(NX-1,a1);a++){const ox=b.minX+a*MID,oz=b.minZ+c*MID;want.push([Math.hypot(Math.max(ox-x,0,x-ox-MID),Math.max(oz-z,0,z-oz-MID)),a+','+c,ox,oz])}
    want.sort((p,q)=>p[0]-q[0]);want.length=Math.min(want.length,this.midMax);const keys=new Set(want.map(q=>q[1]));let n=burst>4?40:1;
    while(n-->0){let q=null;for(const m of this.mids.values())if(m.job&&keys.has(m.key)){q=m;break}
      if(!q){const t=want.find(t=>!this.mids.has(t[1]));if(!t)return;let s=null;if(this.midPool.length<this.midMax){const c=document.createElement('canvas');c.width=c.height=this.midN;const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.flipY=false;tx.anisotropy=8;s={g:c.getContext('2d',{alpha:false}),tx,mat:this.mat(tx)};this.midPool.push(s)}
        else{for(const m of this.midPool)if(!keys.has(m.key)){s=m;break}if(!s)return;this.mids.delete(s.key);this.rebase(s.key)}
        s.key=t[1];s.ox=t[2];s.oz=t[3];s.job=1;this.mids.set(s.key,s);q=s}
      const k=q.job-1,h=this.midN/2,qx=k&1,qz=k>>1,g=q.g;g.save();g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(qx*h,qz*h,h,h);g.clip();this.paint(g,q.ox+qx*MID/2,q.oz+qz*MID/2,MID/2,this.midN/MID,qx*h,qz*h);g.restore();if(++q.job>4){q.job=0;q.tx.needsUpdate=true;this.rebase(q.key)}}
  }
  update(x,z,burst=1){
    this.middle(x,z,burst);
    let made=0;for(const b of this.blocks){const D=Math.hypot(Math.max(b.ox-x,0,x-b.ox-b.w),Math.max(b.oz-z,0,z-b.oz-b.h));b.m.visible=!b.tiles&&D<5200;
      if(!b.tiles&&D<240&&(made<1||burst>4)){made++;b.tiles=[];for(let j=0;j<b.wz;j++)for(let i=0;i<b.wx;i++)b.tiles.push(this.tile(b.bx+i,b.bz+j));b.m.visible=false}else if(b.tiles&&D>330){for(const t of b.tiles)this.drop(t);b.tiles=null;b.m.visible=true}}
    if(this.near>=1024)this.sharp(x,z,burst);const list=[];for(const t of this.tiles.values()){const dx=Math.max(t.ox-x,0,x-t.ox-T),dz=Math.max(t.oz-z,0,z-t.oz-T);t.d=Math.hypot(dx,dz);if(t.d<170&&!t.sharp)list.push(t)}
    list.sort((a,b)=>a.d-b.d);list.length=Math.min(list.length,this.max);const keep=new Set(list);
    let done=0;for(const t of list){if(t.slot)continue;if(done>=burst)break;
      let s=null;if(this.pool.length<this.max){const c=document.createElement('canvas');c.width=c.height=this.near;const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.flipY=false;tx.anisotropy=12;s={c,g:c.getContext('2d',{alpha:false}),tx,mat:this.mat(tx),t:null};this.pool.push(s)}
      else{let far=null;for(const q of this.pool)if(!q.t||!keep.has(q.t)){if(!far||!q.t||q.t.d>far.t.d)far=q;if(!q.t)break}s=far;if(!s)break;if(s.t){s.t.slot=null;this.base(s.t)}}
      s.t=t;t.slot=s;this.paint(s.g,t.ox,t.oz,T,this.near/T);s.tx.needsUpdate=true;t.m.material=s.mat;t.m.geometry.setAttribute('uv',t.un);done++}
    return done}
  sharp(x,z,burst){ // four 2048px tiles underfoot; each painted a quadrant per frame, then swapped in
    const L=this.sh||(this.sh=[]);const want=[];for(const t of this.tiles.values()){const dx=Math.max(t.ox-x,0,x-t.ox-T),dz=Math.max(t.oz-z,0,z-t.oz-T);t.ds=Math.hypot(dx,dz);if(t.ds<34)want.push(t)}want.sort((a,b)=>a.ds-b.ds);want.length=Math.min(4,want.length);
    let n=burst>4?16:1;while(n-->0){let j=L.find(s=>s.job);if(!j){const t=want.find(t=>!L.some(s=>s.t===t));if(!t)return;if(L.length<4){const c=document.createElement('canvas');c.width=c.height=2048;const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.flipY=false;tx.anisotropy=16;j={g:c.getContext('2d',{alpha:false}),tx,mat:this.mat(tx),t:null};L.push(j)}else{j=L.find(s=>!s.t)||L.filter(s=>!want.includes(s.t)).sort((a,b)=>b.t.ds-a.t.ds)[0];if(!j)return;this.unsharp(j)}j.t=t;j.job=1}
      const q=j.job-1,qx=q&1,qz=q>>1,g=j.g;g.save();g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(qx*1024,qz*1024,1024,1024);g.clip();this.paint(g,j.t.ox+qx*T/2,j.t.oz+qz*T/2,T/2,2048/T,qx*1024,qz*1024);g.restore();
      if(++j.job>4){j.job=0;j.tx.needsUpdate=true;const t=j.t;if(t.slot){t.slot.t=null;t.slot=null}t.sharp=j;t.m.material=j.mat;t.m.geometry.setAttribute('uv',t.un)}}}
  unsharp(j){const t=j.t;if(!t)return;t.sharp=null;this.base(t)}
  dispose(){this.group.traverse(o=>o.geometry?.dispose());for(const s of[...this.pool,...this.midPool,...(this.sh||[])]){s.tx.dispose();s.mat.dispose()}this.farTex.dispose();this.farMat.dispose()}
}
