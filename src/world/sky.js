import * as THREE from 'three';
const NOISE=`float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
const lerpC=(a,b,t)=>a.clone().lerp(b,t),c=h=>new THREE.Color(h);
export class Sky{
  constructor(scene,renderer,opt){
    this.scene=scene;this.r=renderer;this.season=opt.season;this.dir=new THREE.Vector3();this.hour=-1;this.night=0;
    this.u={uSun:{value:this.dir},uZen:{value:c('#2f6fb8')},uHor:{value:c('#cfe0ea')},uGlow:{value:c('#ffd9a0')},uSunC:{value:c('#fff')},uNight:{value:0},uT:{value:0},uCl:{value:.5},uClC:{value:c('#fff')},uClD:{value:c('#9ab')}};
    this.mat=new THREE.ShaderMaterial({uniforms:this.u,side:THREE.BackSide,depthWrite:false,fog:false,vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
      fragmentShader:NOISE+`varying vec3 vD;uniform vec3 uSun,uZen,uHor,uGlow,uSunC,uClC,uClD;uniform float uNight,uT,uCl;
      void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float s=max(dot(d,uSun),0.);vec3 col=mix(uHor,uZen,pow(smoothstep(0.,.75,y),.62));
      float az=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5)),0.);col=mix(col,uGlow,exp(-y*7.)*(.25+.75*pow(az,3.))*.85*(1.-uNight*.8));
      col+=uSunC*(pow(s,900.)*14.+pow(s,60.)*.35+pow(s,8.)*.16)*step(-.08,uSun.y);
      if(d.y>.015){vec2 p=d.xz/(d.y+.12);float f=fbm(p*1.25+uT*.006);float g=fbm(p*3.1-uT*.004+7.);float k=smoothstep(.60-uCl*.26,.80-uCl*.2,f*.76+g*.3);float th=fbm(p*1.25+uSun.xz*.22+uT*.006);float th2=fbm(p*2.3+uSun.xz*.30+uT*.006);vec3 cc=mix(uClC*1.12,uClD*.92,smoothstep(.34,.78,th*.72+th2*.30))+uSunC*(pow(s,6.)*.45+pow(s,40.)*.8*(1.-k));col=mix(col,cc,k*smoothstep(.015,.16,d.y)*.92);
        if(uNight>.1){vec2 q=floor(d.xz/(d.y+.3)*170.);float st=step(.9968,hs(q))*hs(q+3.);col+=st*uNight*(1.-k)*vec3(.9,.95,1.);
          float a=fbm(vec2(atan(d.x,-d.z)*2.4,uT*.02));float cur=exp(-pow((d.y-.28-a*.18)*7.,2.))*smoothstep(.2,.9,-d.z);float ray=.6+.4*sin(atan(d.x,-d.z)*70.+a*18.+uT*.3);col+=cur*ray*uNight*mix(vec3(.10,.62,.36),vec3(.35,.2,.55),smoothstep(.3,.6,d.y))*.42;}}
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
    this.dome=new THREE.Mesh(new THREE.SphereGeometry(10,48,24),this.mat);this.dome.frustumCulled=false;this.dome.renderOrder=-10;scene.add(this.dome);
    this.sun=new THREE.DirectionalLight(0xffffff,3);this.sun.castShadow=opt.quality!=='low';const S=4096;this.sun.shadow.mapSize.set(S,S);const k=this.sun.shadow.camera;this.R=opt.quality==='high'?132:124;k.left=k.bottom=-this.R;k.right=k.top=this.R;k.near=10;k.far=620;this.sun.shadow.bias=-.0002;this.sun.shadow.normalBias=.22;this.sun.shadow.radius=1.15;scene.add(this.sun,this.sun.target);
    this.hemi=new THREE.HemisphereLight(0xbcd4ee,0x6d6450,1);scene.add(this.hemi);scene.fog=new THREE.FogExp2(0xcfdde6,.00042);
    this.pm=new THREE.PMREMGenerator(renderer);this.es=new THREE.Scene();this.ed=new THREE.Mesh(this.dome.geometry,this.mat);this.ed.frustumCulled=false;this.es.add(this.ed);this.envH=-99;
  }
  set(hour){
    this.hour=hour;const win=this.season==='winter';const dec=(win?-23.2:21)*Math.PI/180,lat=52.13*Math.PI/180,ha=(hour-13.1)*15*Math.PI/180;
    const sy=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(ha);const el=Math.asin(sy);const az=Math.atan2(-Math.cos(dec)*Math.sin(ha),Math.sin(dec)*Math.cos(lat)-Math.cos(dec)*Math.sin(lat)*Math.cos(ha));
    this.dir.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));const e=el*57.3;
    const day=THREE.MathUtils.smoothstep(e,-7,14),gold=Math.exp(-Math.pow((e-3)/8.5,2)),n=1-THREE.MathUtils.smoothstep(e,-9,1);this.night=n;this.gold=gold*(1-n);const U=this.u;
    U.uZen.value.copy(lerpC(lerpC(c('#050a18'),c(win?'#5f93c4':'#1c5cae'),day),c('#4a5f94'),gold*.55));U.uHor.value.copy(lerpC(lerpC(c('#101a2c'),c(win?'#dde7ee':'#c4dcea'),day),c('#eeb27e'),gold*.62));U.uGlow.value.copy(lerpC(lerpC(c('#1a2236'),c('#e8eef0'),day),c('#ff9347'),gold));
    U.uSunC.value.copy(lerpC(c('#fff3dd'),c('#ff9a4d'),gold)).multiplyScalar(Math.max(0,1-n*1.4));U.uNight.value=n;U.uClC.value.copy(lerpC(lerpC(c('#141b2a'),c('#ffffff'),day),c('#ffc08f'),gold*.8));U.uClD.value.copy(lerpC(lerpC(c('#0b101b'),c('#9fb2c2'),day),c('#8a6680'),gold*.8));U.uCl.value=win?.62:.46;
    const up=Math.max(0,Math.min(1,(e+1.5)/9));if(e>-1.5){this.sun.color.copy(lerpC(c('#fff0da'),c('#ff9d5a'),gold*.85));this.sun.intensity=6.9*up;this.lightDir=this.dir}else{this.sun.color.set('#7f9ad0');this.sun.intensity=1.05*n;this.lightDir=(this._m||(this._m=new THREE.Vector3())).set(-.45,.78,-.35).normalize()}
    this.hemi.color.copy(lerpC(lerpC(c('#33456e'),c('#cfdcea'),day),c('#e6cdb8'),gold*.55));this.hemi.groundColor.copy(lerpC(c('#2a2624'),c(win?'#c9d2dc':'#7a7058'),day));this.hemi.intensity=.36+day*.06+n*1.7;
    this.scene.fog.color.copy(U.uHor.value).lerp(U.uGlow.value,.22);this.scene.fog.density=win?.00046:.00026;this.r.toneMappingExposure=1.44+n*.22;
    if(Math.abs(this.envH-hour)>.2){this.envH=hour;const old=this.rt;this.rt=this.pm.fromScene(this.es,0,.1,60);this.scene.environment=this.rt.texture;this.scene.environmentIntensity=.50;old?.dispose()}
  }
  update(p,t){this.u.uT.value=t;const S=this.R*2/this.sun.shadow.mapSize.x;const l=this.lightDir;const x=Math.round(p.x/S/8)*S*8,z=Math.round(p.z/S/8)*S*8;this.sun.target.position.set(x,p.y,z);this.sun.position.set(x+l.x*300,p.y+l.y*300,z+l.z*300)}
}
export class Water{
  constructor(world,sky,opt){
    const b=world.bounds;const g=new THREE.PlaneGeometry(b.maxX-b.minX+1600,b.maxZ-b.minZ+1600,1,1);g.rotateX(-Math.PI/2);const wn=opt.season==='winter'?1:0;
    this.u={uT:{value:0},uSun:sky.u.uSun,uZen:sky.u.uZen,uHor:sky.u.uHor,uGlow:sky.u.uGlow,uSunC:sky.u.uSunC,uNight:sky.u.uNight,uWin:{value:wn},fogColor:{value:new THREE.Color()},fogDensity:{value:.0004}};
    const m=new THREE.ShaderMaterial({uniforms:this.u,fog:true,vertexShader:`varying vec3 vW;
#include <fog_pars_vertex>
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,fragmentShader:NOISE+`varying vec3 vW;uniform vec3 uSun,uZen,uHor,uGlow,uSunC;uniform float uT,uNight,uWin;
#include <fog_pars_fragment>
void main(){vec2 fl=normalize(vec2(.62,-.78));vec2 p=vW.xz;vec3 V=normalize(cameraPosition-vW);float d=length(cameraPosition-vW);float k=1./(1.+d*.012);
 vec2 q=p-fl*uT*1.1;float e=.35;float a=ns(q*.55)+.6*ns(q*1.7+uT*.5)+.3*ns(q*4.1-uT*.9)*k;float ax=ns((q+vec2(e,0))*.55)+.6*ns((q+vec2(e,0))*1.7+uT*.5)+.3*ns((q+vec2(e,0))*4.1-uT*.9)*k;float az=ns((q+vec2(0,e))*.55)+.6*ns((q+vec2(0,e))*1.7+uT*.5)+.3*ns((q+vec2(0,e))*4.1-uT*.9)*k;
 vec2 rp=q*9.+uT*vec2(.9,-1.3);vec2 rr=(vec2(ns(rp),ns(rp+31.))-.5+.6*(vec2(ns(rp*2.7-uT),ns(rp*2.7+9.))-.5))*smoothstep(45.,2.,d)*.16;vec3 N=normalize(vec3((a-ax)*(.13+.35*k)+rr.x,1.,(a-az)*(.13+.35*k)+rr.y));vec3 R=reflect(-V,N);R.y=abs(R.y);float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);
 vec3 sky=mix(uHor,uZen,pow(smoothstep(0.,.75,R.y),.62));sky=mix(sky,uGlow,exp(-R.y*7.)*(.25+.75*pow(max(dot(normalize(R.xz+1e-5),normalize(uSun.xz+1e-5)),0.),3.))*.7);
 float day=1.-uNight*.93;vec3 deep=mix(vec3(.10,.155,.13),vec3(.20,.21,.145),fbm(p*.011+fl*uT*.01))*day;vec3 col=mix(deep,sky,clamp(F+.08,0.,1.));col+=uSunC*pow(max(dot(R,uSun),0.),220.)*2.6;
 float stk=smoothstep(.62,.8,fbm(vec2(dot(p,fl)*.02-uT*.03,dot(p,vec2(-fl.y,fl.x))*.16)));col+=stk*.035*day;
 // the weir: white water just downstream
 vec2 w0=vec2(1231.,-1258.),w1=vec2(1529.,-1190.);vec2 wd=w1-w0;float L=length(wd);wd/=L;vec2 r=p-w0;float al=dot(r,wd),ac=dot(r,vec2(wd.y,-wd.x));if(al>-4.&&al<L+4.){float fo=exp(-abs(ac-6.)*.06)*step(-1.5,ac);float n=fbm(q*vec2(1.2,1.2)-fl*uT*2.);col=mix(col,vec3(.93,.95,.94)*day,clamp(fo*(n*1.9-.25),0.,1.));}
 if(uWin>.5){float ice=fbm(p*.02+3.)*.6+fbm(p*.09)*.4;float open=smoothstep(520.,60.,length(p-vec2(1420.,-1330.)));float m=smoothstep(.36,.42,ice)*(1.-open);vec3 ic=mix(vec3(.80,.86,.90),vec3(.93,.95,.97),fbm(p*.3))*day;col=mix(col,ic*(.75+.25*max(uSun.y*2.,0.)),m);}
 gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`});this.mesh=new THREE.Mesh(g,m);this.mesh.position.set((b.minX+b.maxX)/2,0,(b.minZ+b.maxZ)/2);this.mesh.name='water'}
  update(t){this.u.uT.value=t}
}
export function buildPonds(world,season){ // storm ponds and park lakes above river level
  const G=new THREE.Group(),win=season==='winter',mat=new THREE.MeshStandardMaterial({color:win?0xdfe8ee:0x24414a,roughness:win?.6:.09,metalness:win?0:.25,envMapIntensity:1.6});
  for(const p of world.d.ponds){let f=[];const cs=p.ring.map(q=>new THREE.Vector2(q[0],q[1]));try{f=THREE.ShapeUtils.triangulateShape(cs,[])}catch(e){}if(!f.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.ring.flatMap(q=>[q[0],p.y,q[1]]),3));g.setAttribute('normal',new THREE.Float32BufferAttribute(p.ring.flatMap(()=>[0,1,0]),3));g.setIndex(f.flatMap(t=>[t[0],t[2],t[1]]));const m=new THREE.Mesh(g,mat);m.receiveShadow=true;m.matrixAutoUpdate=false;G.add(m)}
  G.name='ponds';return G}
export function outskirts(world,season){ // prairie beyond the mapped area so the horizon never ends
  const b=world.bounds,R=9000,g=new THREE.BufferGeometry(),P=[],C=[],I=[];const col=new THREE.Color();const edge=(x,z)=>Math.max(1.2,world.terrain(x,z));
  const ring=[];const n=48;for(let i=0;i<n;i++)ring.push([b.minX+(b.maxX-b.minX)*i/n,b.minZ]);for(let i=0;i<n;i++)ring.push([b.maxX,b.minZ+(b.maxZ-b.minZ)*i/n]);for(let i=0;i<n;i++)ring.push([b.maxX-(b.maxX-b.minX)*i/n,b.maxZ]);for(let i=0;i<n;i++)ring.push([b.minX,b.maxZ-(b.maxZ-b.minZ)*i/n]);
  const cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2,rows=[0,120,420,1100,2600,R];const cols=season==='winter'?['#e6ebf0','#dfe5ea','#eef1f5']:['#7f8748','#b39f58','#8f9a52','#c8b068','#6f7d44'];
  rows.forEach((d,k)=>ring.forEach((p,i)=>{const dx=p[0]-cx,dz=p[1]-cz,l=Math.hypot(dx,dz);P.push(p[0]+dx/l*d,k===0?edge(p[0],p[1])-.05:k===1?Math.max(8,edge(p[0],p[1])):18,p[1]+dz/l*d);col.set(cols[(i*7+k*3)%cols.length]);C.push(col.r,col.g,col.b)}));
  const m=ring.length;for(let k=0;k<rows.length-1;k++)for(let i=0;i<m;i++){const a=k*m+i,c=k*m+(i+1)%m;I.push(a,c,a+m,c,c+m,a+m)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();const o=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));o.name='outskirts';return o}
