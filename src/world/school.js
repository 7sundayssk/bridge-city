import * as THREE from 'three/webgpu';
import {materialEmissive,attribute} from 'three/tsl';
import {Geo} from '../g2/geo.js';
import {materials} from '../g2/mat.js';
import {L,dots} from '../house/scan.js';
import {Buf,Frame,U,kitMaterial,inside as inPoly} from './school-kit.js';
import {atlas} from './school-art.js';
import {buildInside,roomAt,F1,ROOMS,WALLS} from './school-inside.js';
import {buildOutside,buildHoly,buildNext,EXITS} from './school-outside.js';
import {buildGrounds} from './school-grounds.js';
// Willowgrove School: the real footprint and grounds, a building you can walk into, and things to do in it.
const A=27.8*Math.PI/180,{abs,hypot,min,max,sin,cos}=Math,sm=(a,b,v)=>{v=(v-a)/(b-a);v=v<0?0:v>1?1:v;return v*v*(3-2*v)};
export class School{
  constructor(ctx){
    this.ctx=ctx;const w=ctx.world,d=w.d;this.group=new THREE.Group();this.group.name='school';ctx.scene.add(this.group);
    const by=(re,x,z)=>{let b=null,m=1e9;for(const q of d.bld)if(re.test(q.name||'')){const e=hypot(q.ring[0][0]-x,q.ring[0][1]-z);if(e<m){m=e;b=q}}return m<200?b:null};
    this.b=by(/willowgrove/i,7000,-2000);this.h=by(/holy family/i,6990,-2090);this.p=by(/preston/i,7010,-2060);if(!this.b){this.off=true;return}
    let hi=-1e9;for(const p of this.b.ring)hi=max(hi,w.terrain(p[0],p[1]));for(let x=6955;x<7060;x+=4)for(let z=-2055;z<-1935;z+=4)if(inPoly(x,z,this.b.ring))hi=max(hi,w.terrain(x,z));
    this.FY=hi+.12;const F=this.F=new Frame(7000,this.FY,-2000,A);const loc=r=>r.map(p=>F.L(p[0],p[1],[0,0]));this.ring=F.ring=loc(this.b.ring);
    this.S={hoops:[],toys:[],exits:[],blind:[],jets:[],G:null};this.exit={x:0,z:0,heading:0};{const p=F.W(44,6.5);this.exit={x:p[0],z:p[1],heading:Math.PI/2-A}}
    this.b.skip=true;this.b.nosolid=true;for(const q of[this.h,this.p])if(q)q.skip=true;if(this.p)this.p.top=this.FY+4.4;this.plan={ROOMS,WALLS,EXITS,F1};this.prompt='';this.fr=[F];this.night=-1;this.score=0;
    this.build();this.wrap();this.dress();
    ctx.events?.on?.('punch',()=>{if(this.ball?.held)this.shoot();else this.toy(true)});
    const hud=ctx.hud,up=hud?.update?.bind(hud);if(up)hud.update=(...a)=>{if(this.prompt&&ctx.missions&&!ctx.missions.prompt)ctx.missions.prompt=this.prompt;return up(...a)};
  }
  // ---- geometry
  mesh(buf,mat,cast=true,o={}){const m=new THREE.Mesh(buf.isBufferGeometry?buf:buf.geo(),mat);m.castShadow=cast;m.receiveShadow=true;m.matrixAutoUpdate=false;Object.assign(m,o);return m}
  root(F){const g=new THREE.Group();g.position.set(F.x,F.y,F.z);g.rotation.y=F.a;g.updateMatrix();g.matrixAutoUpdate=false;this.group.add(g);return g}
  build(){ // collision and outside at once; the inside picture waits until someone is close
    const t0=performance.now(),{F,S}=this;this.mat=kitMaterial();this.mat.shadowSide=THREE.DoubleSide;this.gmat=kitMaterial({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    this.R=this.root(F);S.G=new Frame(F.x,F.y,F.z,F.a);const out=buildOutside(F,this.ring,S);this.inn=buildInside(F,this.ring,S);for(const k in out.I){const a=this.inn.Z[k]??=new Buf(1),b=out.I[k],n=a.p.length/3;for(const q of['p','n','c','s'])for(const v of b[q])a[q].push(v);for(const i of b.i)a.i.push(i+n)}
    this.R.add(this.shell=this.mesh(out.B,this.mat));
    if(this.h){const L=r=>r.map(p=>F.L(p[0],p[1],[0,0])),h=buildHoly(L(this.h.ring),this.p?L(this.p.ring):[[0,0],[0,1]],this.h.top-F.y,S);this.R.add(this.mesh(h.B,this.mat));this.pane=new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:.14,envMapIntensity:1.3,emissive:0xffffff,emissiveIntensity:0});this.pane.emissiveNode=materialEmissive.mul(attribute('color','vec3'));const g=h.pane.geo();g.setAttribute('color',new THREE.Float32BufferAttribute(h.pane.c,3));this.R.add(this.mesh(g,this.pane))}
    if(this.p){const L=r=>r.map(p=>F.L(p[0],p[1],[0,0]));this.R.add(this.mesh(buildNext(L(this.p.ring),[this.ring,...(this.h?[L(this.h.ring)]:[])],4.7,S),this.mat))}
    const quads=(l,out)=>{const b=new Buf(0);for(const[e,a,c,y0,y1,d]of l){b.equad(e,a,c,y0,y1,d,1,'#ffffff');if(!out)b.equad(e,a,c,y0,y1,d-.01,-1,'#ffffff')}return b};
    this.dark=new THREE.MeshStandardMaterial({color:0x1a242a,roughness:.07,envMapIntensity:1.25,emissive:0xffc27a,emissiveIntensity:0});this.glass=new THREE.MeshStandardMaterial({color:0x24343c,roughness:.05,envMapIntensity:1.1,transparent:true,opacity:.95,emissive:0xffc27a,emissiveIntensity:0});
    const sheets=l=>{const g=new Geo();for(const[e,a,c,y0,y1,d]of l){const n=Math.max(1,Math.round((c-a)/1.6)),P=(t,y)=>[e.o[0]+e.d[0]*t+e.n[0]*d,y,e.o[1]+e.d[1]*t+e.n[1]*d];for(let i=0;i<n;i++){const s=a+(c-a)*i/n,t=a+(c-a)*(i+1)/n;g.m(L.glass,[1,1,1],0,0);g.seed=Geo.room('work',((a*7.13+i*.37+y0)%1+1)%1);g.pane(P(s,y0),P(t,y0),P(t,y1),P(s,y1),[e.n[0],0,e.n[1]])}}return g.build()};
    if(S.blind.length)this.R.add(this.mesh(sheets(S.blind),materials().arch,false));if(out.GL.length)this.R.add(this.far=this.mesh(sheets(out.GL),materials().arch,false));this.R.add(this.pg=this.mesh(quads(out.GL),this.glass,false,{renderOrder:3}));this.pg.visible=false;this.inGL=quads(this.inn.GL);
    {const c=document.createElement('canvas');c.width=1024;c.height=128;const g=c.getContext('2d');g.fillStyle='#fff';g.font='500 104px "Helvetica Neue",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('Willowgrove School',512,68,1000);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const s=S.sign,m=this.mesh(new THREE.PlaneGeometry(s.w,s.w/8),new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.6,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.12,polygonOffset:true,polygonOffsetFactor:-3}),false);m.position.set(s.x,s.y,s.v);m.rotation.y=Math.PI/2;m.updateMatrix();this.R.add(m)}
    S.apron=(u,v)=>this.apron(u,v);this.ms=[performance.now()-t0]
  }
  apron(u,v){let h=-1e9;const l=this.ty(u,v);for(const x of this.S.exits){const du=u-x.u,dv=v-x.v,d=du*x.n[0]+dv*x.n[1];if(d<-.7||d>7.4)continue;const t=abs(du*x.d[0]+dv*x.d[1])-x.w/2-(x.main?6:.8);if(t>2)continue;h=max(h,l+(-.005-l)*(1-sm(1.9,7.2,d))*(1-sm(0,2,t)))}return h}
  ty(u,v){const w=this.F.W(u,v);return this.ctx.world.terrain(w[0],w[1])-this.F.y}
  yard(){ // ground pieces depend on the season
    const{F,S,ctx}=this,w=ctx.world,win=ctx.settings.season;if(this.yd){for(const g of this.yd){g.traverse(o=>o.geometry?.dispose());this.group.remove(g)}}const keep=S.G0??=S.G;S.jets=[];S.hoops=S.hoops.filter(h=>h.f===F);
    const g=buildGrounds(F,(x,z)=>w.terrain(x,z),win,S);for(const l of[keep.b])for(const b of l)if(!g.G.b.includes(b)){g.G.box(b.u0,b.u1,b.v0,b.v1,b.y0,b.y1,b)}S.G=g.G;this.zones=g.zones;this.fr=[F,g.G,g.Rk];
    const a=this.root(F),b=this.root(g.Rk);a.add(this.mesh(g.D,this.gmat,false,{renderOrder:-1}),this.mesh(g.B,this.mat));b.add(this.mesh(g.RB,this.mat));this.yd=[a,b];
    {const c=document.createElement('canvas');c.width=256;c.height=128;const k=c.getContext('2d');k.fillStyle='#fff';k.fillRect(0,0,256,128);k.fillStyle='#d52b1e';k.fillRect(0,0,64,128);k.fillRect(192,0,64,128);k.beginPath();[[0,-52],[9,-33],[22,-40],[17,-10],[31,-24],[34,-14],[50,-17],[43,0],[50,5],[26,26],[29,36],[3,32],[3,54],[-3,54],[-3,32],[-29,36],[-26,26],[-50,5],[-43,0],[-50,-17],[-34,-14],[-31,-24],[-17,-10],[-22,-40],[-9,-33]].forEach((p,i)=>i?k.lineTo(128+p[0],64+p[1]):k.moveTo(128+p[0],64+p[1]));k.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;this.flag=this.mesh(new THREE.PlaneGeometry(2.2,1.1,14,3).translate(1.1,0,0),new THREE.MeshStandardMaterial({map:t,side:THREE.DoubleSide,roughness:.8}),true);this.flag.matrixAutoUpdate=true;this.flag.position.set(S.flag.u+.08,S.flag.y-.6,S.flag.v);a.add(this.flag);this.flag0=this.flag.geometry.attributes.position.array.slice()}
    this.jets=null;if(win==='summer'&&S.jets.length){this.jets=dots(new THREE.InstancedBufferAttribute(new Float32Array(S.jets.length*48),3),{size:.13,color:[.82,.90,.95],opacity:.7});a.add(this.jets)}
  }
  interior(){const t0=performance.now(),{Z,P}=this.inn;this.I=new THREE.Group();this.I.matrixAutoUpdate=false;for(const k in Z)if(!Z[k].empty){const m=this.mesh(Z[k],this.mat,k[0]==='a');m.name=k;this.I.add(m)}
    this.I.add(this.mesh(P.pics.geo(),this.pmat=new THREE.MeshStandardMaterial({map:atlas(),roughness:.75,emissive:0xffffff,emissiveMap:atlas(),emissiveIntensity:.3,polygonOffset:true,polygonOffsetFactor:-1}),false));
    this.igl=new THREE.MeshStandardMaterial({color:0x9fb6bc,roughness:.05,transparent:true,opacity:.13,envMapIntensity:.6,depthWrite:false});if(!this.inGL.empty)this.I.add(this.mesh(this.inGL,this.igl,false,{renderOrder:2}));
    const B=new Buf(0);B.blob(0,0,0,.122,.122,.122,'#d2692a',0,0,0,20,14);for(const a of[0,1.5708])for(let i=0;i<24;i++){const p=t=>[Math.cos(t)*.1225*cos(a),Math.sin(t)*.1225,Math.cos(t)*.1225*sin(a)];B.tube(p(i/24*6.283),p((i+1)/24*6.283),.0035,'#22181a',4,0,0,.0035,false)}
    this.ball={m:this.mesh(B,this.mat),p:new THREE.Vector3(),v:new THREE.Vector3(),held:false,spin:0};this.ball.m.matrixAutoUpdate=true;this.group.add(this.ball.m);{const p=this.F.W(-9,-33);this.ball.p.set(p[0],this.FY+.13,p[1])}
    this.R.add(this.I);this.ms.push(performance.now()-t0);this.night=-1}
  // ---- the world as people feel it
  near(x,z){return x>6700&&x<7110&&z>-2260&&z<-1880}
  wrap(){
    const w=this.ctx.world,H=w.heightAt.bind(w),C=w.collide.bind(w),T=w.surfaceAt.bind(w),Q=w.raycast.bind(w),res={nx:0,nz:0,depth:0,kind:''},l=[0,0];this.H=H;
    w.heightAt=(x,z,y)=>{let h=H(x,z,y);if(!this.near(x,z))return h;this.F.L(x,z,l);const u=l[0],v=l[1],ins=inPoly(u,v,this.ring);if(ins){const a=this.F.height(x,z,y);return a===null?h:a}
      const a=this.apron(u,v)+this.F.y;if(a>h&&(y===undefined||a<=y+.6))h=a;for(const f of this.fr){const q=f.height(x,z,y);if(q!==null&&q>h)h=q}return h};
    w.collide=(p,r,y=p.y)=>{if(!this.near(p.x,p.z))return C(p,r,y);this.b.nosolid=r<=.55;const c=C(p,r,y);this.b.nosolid=true;const Y=y===undefined?w.terrain(p.x,p.z):y;res.depth=0;let any=false;for(const f of this.fr)if(f.push(p,r,Y,_t)){any=true;if(_t.depth>res.depth)Object.assign(res,_t)}return any&&(!c||res.depth>=c.depth)?res:c};
    w.surfaceAt=(x,z,y)=>{if(!this.near(x,z))return T(x,z,y);this.F.L(x,z,l);if(inPoly(l[0],l[1],this.ring))return'sidewalk';for(const q of this.zones||[]){const b=q.b;if(q.surf&&l[0]>b[0]&&l[0]<b[1]&&l[1]>b[2]&&l[1]<b[3]&&inPoly(l[0],l[1],q.ring))return q.surf}const R=this.S.rink;if(R){R.F.L(x,z,l);if(abs(l[0])<8.4&&abs(l[1])<17.9)return'path'}return T(x,z,y)};
    w.raycast=(ax,ay,az,bx,by,bz)=>{let t=Q(ax,ay,az,bx,by,bz);if(this.near(ax,az)||this.near(bx,bz))for(const f of this.fr)t=min(t,f.ray(ax,ay,az,bx,by,bz));return t}
  }
  dress(){ // after the city is (re)built for a season: take the plain block away, clear trees out of the rink and courts
    const{ctx}=this,w=ctx.world,vis=this.vis=ctx.vis;this.yard();const B=vis?.buildings;if(B){for(const c of B.chunks.values()){const n=c.list.length;c.list=c.list.filter(q=>q!==this.b&&q!==this.h&&q!==this.p);if(c.list.length!==n){for(const k of['near','far','sign'])if(c[k]){B.free(c[k]);c[k]=null}B.todo=true}}}
    const l=[0,0],hit=(x,z)=>{if(!this.near(x,z))return false;this.F.L(x,z,l);const[u,v]=l;for(let i=0;i<9;i++){const a=u+(i%3-1)*1.1,b=v+((i/3|0)-1)*1.1;if(inPoly(a,b,this.ring))return true;for(const q of this.zones)if(a>q.b[0]&&a<q.b[1]&&b>q.b[2]&&b<q.b[3]&&inPoly(a,b,q.ring))return true}return false};
    for(const p of w.props)if(!p.dead&&hit(p.x,p.z))p.dead=true;const s=vis?.scatter;if(!s)return;for(const k in s.types)for(const o of s.types[k].items)if(!o.dead&&hit(o.x,o.z))o.dead=true;const f=s.forest;if(f?.mx){f.items.forEach((o,i)=>{if(hit(o.x,o.z)){o.dead=true;for(let k=0;k<11;k++)f.mx[i*16+k]=0}});f.at=[1e9,1e9];f.fa=[1e9,1e9]}s.grass?.cells?.clear();if(s.grass)s.grass.at=[1e9,1e9];s.dirty=true}
  inside(p){if(this.off||!p||!this.near(p.x,p.z)||p.y<this.FY-1.2||p.y>this.FY+8.25)return false;const l=this.F.L(p.x,p.z,[0,0]);return inPoly(l[0],l[1],this.ring)}
  room(p=this.ctx.player.pos){if(!this.inside(p))return null;const l=this.F.L(p.x,p.z,[0,0]);return roomAt(l[0],l[1],p.y-this.FY>F1-.9?1:0)}
  // ---- things to do
  at(u,v,y=0){const p=this.F.W(u,v);return{x:p[0],y:this.FY+y,z:p[1]}}
  ring_(){const a=this.ctx.audio;if(!a?.ac)return;const t=a.ac.currentTime;for(let i=0;i<34;i++){const q=t+i*.062;a.note(q,'square',1480,.05,.05);a.note(q,'sine',2210,.06,.05);a.note(q,'triangle',3310,.04,.03)}}
  sound(k,n=0){const a=this.ctx.audio;if(!a?.ac)return;const t=a.ac.currentTime;if(k==='drum'){const s=this.beat=((this.beat||0)+1)%4;a.note(t,'sine',s%2?190:96,.28,.42,a.fx,s%2?120:44);a.noise(t,s%2?.16:.05,.2,s%2?2400:700);if(s===3)a.noise(t+.12,.5,.1,7200,'highpass')}else if(k==='piano')[0,4,7,12].forEach((q,i)=>a.note(t+i*.13,'triangle',261.6*2**(([0,5,7,-3][(this.beat=((this.beat||0)+1))%4]+q)/12),.9,.13));else if(k==='xylo')[0,2,4,7,9].forEach((q,i)=>a.note(t+i*.09,'sine',523*2**((q+n*2)/12),.5,.14));else if(k==='bounce'){a.note(t,'sine',140,.09,.16*n,a.fx,70);a.noise(t,.04,.06*n,500)}else if(k==='net')a.noise(t,.2,.12,3200)}
  toy(punch){const p=this.ctx.player.pos,l=this.F.L(p.x,p.z,[0,0]),y=p.y-this.FY;let b=null,m=1.35;for(const t of this.S.toys){const d=hypot(t.u-l[0],t.v-l[1]);if(d<m&&abs(y-t.y)<1.2){m=d;b=t}}if(!b)return null;if(punch!==undefined){if(b.kind==='bell'){this.ring_();if(!punch)this.ctx.events.emit('toast',{text:'BRRRRING',sub:'Nobody comes. It is the holidays.'})}else this.sound(b.kind,b.n);this.rang=b.kind}return b}
  shoot(){const b=this.ball,p=this.ctx.player;b.held=false;const f=[sin(p.heading),-cos(p.heading)];let best=null,m=.45;for(const h of this.S.hoops){const w=h.f.W(h.u,h.v),dx=w[0]-p.pos.x,dz=w[1]-p.pos.z,d=hypot(dx,dz);if(d>15||d<.3)continue;const k=(dx*f[0]+dz*f[1])/d;if(k>m){m=k;best={x:w[0],z:w[1],y:h.f.y+h.y,d}}}
    b.p.set(p.pos.x+f[0]*.35,p.pos.y+(p.look?.height??1.8)*1.08,p.pos.z+f[1]*.35);if(best){const dx=best.x-b.p.x,dz=best.z-b.p.z,d=hypot(dx,dz),g=9.8,up=max(best.y+.9,b.p.y+.8),vy=Math.sqrt(2*g*(up-b.p.y)),t=vy/g+Math.sqrt(2*(up-best.y)/g),miss=max(0,(d-4)*.016+(1-m)*.12),r=Math.random()*6.28,q=Math.sqrt(Math.random())*miss;b.v.set((dx+cos(r)*q)/t,vy,(dz+sin(r)*q)/t)}else b.v.set(f[0]*6,3.6,f[1]*6);this.last=this.ball.p.clone();this.shots=(this.shots||0)+1}
  play(dt){const{ctx,ball:b}=this,p=ctx.player,foot=p.onFoot&&!p.vehicle,g=ctx.input?.pressed?.('interact')&&foot;this.prompt='';if(!b)return;const w=ctx.world;
    if(b.held){if(!foot||!this.inside(p.pos)&&hypot(p.pos.x-7000,p.pos.z+2000)>120){b.held=false}else{b.t+=dt;const f=[sin(p.heading),-cos(p.heading)],s=[-f[1],f[0]],k=(p.look?.height??1.8)/1.8,q=abs(cos(b.t*7.2)),mv=p.speed>.4;b.p.set(p.pos.x+f[0]*.42+s[0]*.24,p.pos.y+(mv?.13+q*.78*k:1.02*k),p.pos.z+f[1]*.42+s[1]*.24);if(mv&&q<.12&&b.t-(b.tb||0)>.25){b.tb=b.t;this.sound('bounce',.8)}b.v.set(0,0,0);this.prompt='G  /  Shoot';if(g)this.shoot()}}
    else{const n=dt>.02?2:1,h=dt/n;for(let i=0;i<n;i++){const y0=b.p.y;b.v.y-=9.8*h;const pp=b.p.clone();b.p.addScaledVector(b.v,h);
          for(const H of this.S.hoops){const c=H.f.W(H.u,H.v),hy=H.f.y+H.y;if(abs(b.p.x-c[0])+abs(b.p.z-c[1])>4)continue;const L0=H.f.L(pp.x,pp.z,[0,0]),L=H.f.L(b.p.x,b.p.z,[0,0]);if((L0[0]-H.bu)*(L[0]-H.bu)<0&&abs(L[1]-H.v)<.95&&b.p.y>hy-.1&&b.p.y<hy+1.05){const nx=cos(A),nz=-sin(A),k=b.v.x*nx+b.v.z*nz;b.v.x-=1.6*k*nx;b.v.z-=1.6*k*nz;b.p.x=pp.x;b.p.z=pp.z;this.sound('bounce',1)}
            const d=hypot(L[0]-H.u,L[1]-H.v);if(y0>hy&&b.p.y<=hy){if(d<.2){this.score++;this.sound('net');b.v.x*=.25;b.v.z*=.25;b.v.y*=.5;const far=this.last?hypot(this.last.x-c[0],this.last.z-c[1]):0;ctx.events.emit('toast',{text:far>6.2?'Three!':'Good shot',sub:`Baskets: ${this.score}`})}else if(d<.36){b.v.y=abs(b.v.y)*.45;b.p.y=hy+.02;const e=1.6/d;b.v.x+=(b.p.x-c[0])*e;b.v.z+=(b.p.z-c[1])*e;this.sound('bounce',.9)}}}
          const f=w.heightAt(b.p.x,b.p.z,b.p.y)+.122;if(b.p.y<f){const v=-b.v.y;b.p.y=f;b.v.y=v>.7?v*.74:0;b.v.x*=.94;b.v.z*=.94;if(v>1)this.sound('bounce',min(1,v/5))}
          if(b.v.x||b.v.z){const c=w.collide(b.p,.13,b.p.y-.1);if(c){const k=b.v.x*c.nx+b.v.z*c.nz;if(k<0){b.v.x-=1.6*k*c.nx;b.v.z-=1.6*k*c.nz}}}if(b.p.y-f<.02&&hypot(b.v.x,b.v.z)<.12)b.v.x=b.v.z=0}
      const d=hypot(b.p.x-p.pos.x,b.p.z-p.pos.z),near=foot&&d<1.45&&abs(b.p.y-p.pos.y)<1.9;if(near){this.prompt='G  /  Pick up the ball';if(g){b.held=true;b.t=0;b.tb=0}}else if(foot&&d<.5&&p.speed>1){b.v.x+=sin(p.heading)*2;b.v.z-=cos(p.heading)*2}}
    if(foot&&!this.prompt&&this.inside(p.pos)){const t=this.toy();if(t){this.prompt={bell:'G  /  Ring the bell',drum:'G  /  Play the drums',piano:'G  /  Play the piano',xylo:'G  /  Play the xylophone'}[t.kind];if(g)this.toy(false)}}
    b.m.position.copy(b.p);b.spin+=dt*(hypot(b.v.x,b.v.z)*5+(b.held?6:0));b.m.rotation.set(b.spin,0,b.spin*.3)}
  update(dt){
    if(this.off)return;const{ctx}=this,p=ctx.player.pos,f=ctx.free,c=f?{x:f[0],y:f[1],z:f[2]}:p;if(ctx.vis!==this.vis)this.dress();
    const l=this.F.L(c.x,c.z,_l),d=hypot(max(-39-l[0],0,l[0]-30),max(-42-l[1],0,l[1]-61));this.dist=d;this.group.visible=d<2600;if(d<250&&!this.I)this.interior();
    if(this.I){const on=d<75;this.I.visible=on;if(this.glOn!==on){this.glOn=on;this.glass.opacity=.3;this.glass.depthWrite=false;this.pg.visible=on;if(this.far)this.far.visible=!on}this.ball.m.visible=d<75;if(d<75)this.play(dt);else this.prompt=''}
    const sky=ctx.vis?.sky,n=ctx.night??sky?.night??0,isIn=this.inside(c);if(abs(n-this.night)>.004){this.night=n;U.uIn.value=.40+.24*n;U.uLamp.value=1.3+.1*n;if(this.pmat)this.pmat.emissiveIntensity=.24+.3*n;this.dark.emissiveIntensity=n*.05;this.glass.emissiveIntensity=0;this.pane.emissiveIntensity=n*.7}
    const h=sky?.hemi;if(h){if(h.intensity!==this.hs)this.h0=h.intensity;h.intensity=this.hs=isIn?max(this.h0,1.15):this.h0}
    if(d<160&&this.flag){const a=this.flag.geometry.attributes.position,o=this.flag0,t=ctx.time||0;for(let i=0;i<a.count;i++){const x=o[i*3];a.array[i*3+2]=sin(x*3.1-t*5)*.13*x*.7+sin(x*1.3-t*2.3)*.1*x;a.array[i*3+1]=o[i*3+1]-.05*x*x}a.needsUpdate=true;this.flag.geometry.computeVertexNormals();this.flag.rotation.y=.35+.12*sin(t*.4)}
    if(this.jets){const on=this.jets.visible=d<130;if(on){const a=this.jets.geometry.attributes.iAt,J=this.S.jets,t=ctx.time||0;let k=0;for(let j=0;j<J.length;j++){const q=J[j],T=q[4]>1?.68:.62,pul=q[4]>1?.65+.35*sin(t*1.3+j*.8):1;for(let i=0;i<16;i++){const s=((t*1.15+i/16*T+j*.13)%T);a.array[k++]=q[0]+q[3]*s+sin(i*9+j)*.05*s;a.array[k++]=max(q[4]>1?q[1]:this.jy??=this.ty(-66,43)+.05,q[1]+q[4]*pul*s-4.9*s*s);a.array[k++]=q[2]+q[5]*s+cos(i*7+j)*.05*s}}a.needsUpdate=true}}
    if(!this.met&&this.inside(p)){this.met=true;ctx.events.emit('toast',{text:'Willowgrove School',sub:'Closed for the holidays, doors open. Have a look around.'})}
  }
}
const _t={nx:0,nz:0,depth:0,kind:''},_l=[0,0];
