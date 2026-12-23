import * as THREE from 'three';
// HDR frame -> contact shading, glow, film curve. One MSAA target, everything else at half size or less.
const VS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Post{
  constructor(renderer,quality){
    this.r=renderer;this.on=quality!=='low';this.q=quality;if(!this.on)return;
    this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.quad);
    const H={type:THREE.HalfFloatType,depthBuffer:false,stencilBuffer:false};
    this.main=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4,depthTexture:new THREE.DepthTexture(4,4,THREE.UnsignedIntType)});
    this.ao=new THREE.WebGLRenderTarget(4,4,{type:THREE.UnsignedByteType,depthBuffer:false});this.ao2=this.ao.clone();
    this.mips=[];for(let i=0;i<5;i++)this.mips.push(new THREE.WebGLRenderTarget(4,4,H));this.ups=[];for(let i=0;i<4;i++)this.ups.push(new THREE.WebGLRenderTarget(4,4,H));
    const M=(fs,u,def={})=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false,toneMapped:false,defines:def});
    const N=quality==='high'?14:9;
    this.mAO=M(`varying vec2 vUv;uniform sampler2D tD;uniform vec2 uPx,uP;uniform float uN,uF;
      float lz(vec2 u){float d=texture2D(tD,u).x;return uN*uF/(uF-d*(uF-uN));}
      vec3 vp(vec2 u,float z){return vec3((u*2.-1.)*uP*z,-z);}
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){float z=lz(vUv);if(z>260.){gl_FragColor=vec4(1.);return;}
        vec3 p=vp(vUv,z);vec2 e=uPx;float zl=lz(vUv-vec2(e.x,0.)),zr=lz(vUv+vec2(e.x,0.)),zd=lz(vUv-vec2(0.,e.y)),zu=lz(vUv+vec2(0.,e.y));
        vec3 dx=abs(zl-z)<abs(zr-z)?p-vp(vUv-vec2(e.x,0.),zl):vp(vUv+vec2(e.x,0.),zr)-p;vec3 dy=abs(zd-z)<abs(zu-z)?p-vp(vUv-vec2(0.,e.y),zd):vp(vUv+vec2(0.,e.y),zu)-p;
        vec3 n=normalize(cross(dx,dy));float ph=ign(gl_FragCoord.xy)*6.2831;float a=0.,w=0.;
        for(int i=0;i<NS;i++){float k=(float(i)+.5)/float(NS);float R=mix(.12,2.4,k*k);float t=ph+float(i)*2.39996;vec2 o=vec2(cos(t),sin(t))*R/(z*uP);vec2 u=vUv+o;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;
          vec3 q=vp(u,lz(u))-p;float d2=dot(q,q);float c=max(0.,dot(q,n)/sqrt(d2+1e-5)-.12-z*.0006);a+=c*(1.-smoothstep(R*R*2.2,R*R*7.+.2,d2));w+=1.;}
        float ao=1.-1.65*a/max(w,1.);gl_FragColor=vec4(mix(clamp(ao,0.,1.),1.,smoothstep(120.,250.,z)),fract(z*.25),0.,1.);gl_FragColor.y=clamp(z/260.,0.,1.);}`,
      {tD:{value:this.main.depthTexture},uPx:{value:new THREE.Vector2()},uP:{value:new THREE.Vector2()},uN:{value:.1},uF:{value:1}},{NS:N});
    this.mBl=M(`varying vec2 vUv;uniform sampler2D t;uniform vec2 uD;void main(){vec4 c=texture2D(t,vUv);float s=c.x*1.2,w=1.2;for(int i=-3;i<=3;i++){if(i==0)continue;vec4 q=texture2D(t,vUv+uD*float(i));float k=exp(-abs(q.y-c.y)*900./(1.+c.y*60.))*(1.-abs(float(i))*.2);s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`,{t:{value:null},uD:{value:new THREE.Vector2()}});
    this.mDn=M(`varying vec2 vUv;uniform sampler2D t;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uPx*.75;vec3 q=min(texture2D(t,vUv+o).rgb,vec3(24.));if(uTh>0.){float l=max(q.r,max(q.g,q.b));q*=smoothstep(uTh,uTh*2.4,l);}c+=q/(1.+(uTh>0.?dot(q,vec3(.25)):0.));}gl_FragColor=vec4(c*.25,1.);}`,{t:{value:null},uPx:{value:new THREE.Vector2()},uTh:{value:0}});
    this.mUp=M(`varying vec2 vUv;uniform sampler2D a,b;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(b,vUv+vec2(x,y)*uPx).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(texture2D(a,vUv).rgb+c/16.*.85,1.);}`,{a:{value:null},b:{value:null},uPx:{value:new THREE.Vector2()}});
    this.ssr=new THREE.WebGLRenderTarget(4,4,H);this.ray=new THREE.WebGLRenderTarget(4,4,H);
    // wet ground: the ground shader leaves (1 - wetness) in alpha; march the mirror ray through the depth buffer
    this.mSSR=M(`varying vec2 vUv;uniform sampler2D t,tD;uniform vec2 uP;uniform float uN,uF,uT;uniform vec3 uUp,uCam;uniform mat3 uC2W;
      float lz(vec2 u){float d=texture2D(tD,u).x;return uN*uF/(uF-d*(uF-uN));}float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){gl_FragColor=vec4(0.);float wet=1.-texture2D(t,vUv).a;if(wet<.03)return;float z=lz(vUv);if(z>140.)return;vec3 p=vec3((vUv*2.-1.)*uP*z,-z),V=normalize(p);
        vec3 w=uCam+uC2W*p;vec2 q=w.xz*3.1;float rough=mix(.085,.010,smoothstep(.45,.9,wet));vec3 nw=normalize(vec3((ns(q)-.5)*rough+(ns(q*5.3)-.5)*rough*.9,1.,(ns(q+17.)-.5)*rough+(ns(q*5.3+9.)-.5)*rough*.9));vec3 n=normalize(nw*uC2W);vec3 r=reflect(V,n);
        float F=.03+.97*pow(1.-max(dot(-V,n),0.),5.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float s=.25+z*.012,a=0.;vec2 hu=vUv;float prev=0.;
        for(int i=0;i<SS;i++){float d=prev+s*(i==0?j+.3:1.);vec3 x=p+r*d;if(x.z>-uN)break;vec2 u=x.xy/(-x.z*uP)*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float g=-x.z-lz(u);if(g>0.&&g<s*1.6+.35){float lo=prev,hi=d;for(int k=0;k<5;k++){float m=(lo+hi)*.5;vec3 y=p+r*m;vec2 uu=y.xy/(-y.z*uP)*.5+.5;if(-y.z-lz(uu)>0.){hi=m;u=uu;}else lo=m;}hu=u;a=1.;break;}prev=d;s*=1.32;}
        vec2 e=smoothstep(vec2(0.),vec2(.09),hu)*smoothstep(vec2(0.),vec2(.05,.09),1.-hu);a*=e.x*e.y*smoothstep(140.,80.,z);gl_FragColor=vec4(min(texture2D(t,hu).rgb,vec3(9.)),a*wet*clamp(F*1.25+.05,0.,1.));}`,
      {t:{value:null},tD:{value:this.main.depthTexture},uP:{value:new THREE.Vector2()},uN:{value:.1},uF:{value:1},uT:{value:0},uUp:{value:new THREE.Vector3()},uCam:{value:new THREE.Vector3()},uC2W:{value:new THREE.Matrix3()}},{SS:quality==='high'?18:14});
    // sun shafts: light from open sky smeared away from the sun
    this.mRay=M(`varying vec2 vUv;uniform sampler2D t,tD;uniform vec2 uS;uniform float uA;uniform vec3 uK;void main(){vec2 d=(uS-vUv)/float(RS)*.86;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec2 u=vUv+d*j;float s=0.,k=1.,w=0.;for(int i=0;i<RS;i++){vec2 q=(u-uS)*vec2(uA,1.);float near=exp(-dot(q,q)*5.);s+=k*near*step(.99995,texture2D(tD,u).x)*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);w+=k;k*=.965;u+=d;}gl_FragColor=vec4(uK*s/w,1.);}`,
      {t:{value:null},tD:{value:this.main.depthTexture},uS:{value:new THREE.Vector2()},uA:{value:1.7},uK:{value:new THREE.Color()}},{RS:quality==='high'?16:12});
    this.mOut=M(`varying vec2 vUv;uniform sampler2D t,tA,tB,tD,tR,tS;uniform float uE,uNight,uN,uF,uT,uGold,uHaze,uShaft;uniform vec2 uPx,uP;uniform vec3 uSunC,uSunW,uFogC,uCam;uniform mat3 uC2W;
      float lz(vec2 u){float d=texture2D(tD,u).x;return uN*uF/(uF-d*(uF-uN));}
      vec3 film(vec3 x){ // soft shoulder, neutral hues
        x=max(x,0.);const mat3 A=mat3(.856627,.137319,.111898,.0951212,.761242,.0767994,.0482516,.101439,.811302);const mat3 B=mat3(1.1271005,-.1413297,-.1413297,-.1106066,1.1578237,-.1106066,-.0164939,-.0164939,1.2519364);
        x=A*x;x=clamp((log2(max(x,1e-8))+12.47393)/16.5,0.,1.);vec3 x2=x*x,x4=x2*x2;x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
        float l=dot(x,vec3(.2126,.7152,.0722));x=pow(max(x,0.),vec3(1.34));x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.40);x=B*x;return pow(max(x,0.),vec3(2.2));}
      void main(){vec3 c=texture2D(t,vUv).rgb;
        vec3 bl=(texture2D(t,vUv+vec2(uPx.x,0.)).rgb+texture2D(t,vUv-vec2(uPx.x,0.)).rgb+texture2D(t,vUv+vec2(0.,uPx.y)).rgb+texture2D(t,vUv-vec2(0.,uPx.y)).rgb)*.25;c=max(vec3(0.),c+clamp(c-bl,-.12,.12)*.45);
        float a=texture2D(tA,vUv).x;float lum=dot(c,vec3(.3,.6,.1));vec3 ac=mix(vec3(.10,.095,.12),vec3(1.),a);c*=mix(ac,vec3(1.),smoothstep(.9,3.,lum)*.6);
        vec4 R=texture2D(tR,vUv);if(1.-texture2D(t,vUv).a>.02){vec2 o=uPx*2.;vec4 q=texture2D(tR,vUv+vec2(o.x,0.))+texture2D(tR,vUv-vec2(o.x,0.))+texture2D(tR,vUv+vec2(0.,o.y*1.6))+texture2D(tR,vUv-vec2(0.,o.y*1.6));R=R*.4+q*.15;c=mix(c,R.rgb,clamp(R.a,0.,.92));}
        float z=lz(vUv);vec3 v=uC2W*vec3((vUv*2.-1.)*uP,-1.);float L=length(v);v/=L;float D=min(z*L,2600.);float hy=max(uCam.y-uFogC.r*0.,0.);float dy=v.y*D;float fo=uHaze*D*exp(-max(uCam.y-28.,0.)*.022)*(abs(dy)>.5?(1.-exp(-clamp(dy,-60.,400.)*.022))/(clamp(dy,-60.,400.)*.022):1.);fo=1.-exp(-max(fo,0.));float sd=max(dot(v,uSunW),0.);vec3 air=mix(uFogC,uSunC*1.15,pow(sd,6.)*.42*(1.-uNight));c=mix(c,air,fo*step(texture2D(tD,vUv).x,.99995));
        c+=texture2D(tS,vUv).rgb*uShaft;
        c+=texture2D(tB,vUv).rgb*mix(.085,.24,uNight);c*=uE;c=film(c);
        float y=dot(c,vec3(.2126,.7152,.0722));c*=mix(mix(vec3(.965,1.,1.055),vec3(.90,.98,1.16),uNight),mix(vec3(1.022,1.004,.965),vec3(1.045,1.0,.94),uGold),smoothstep(.02,.45,y));
        {vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;}c=pow(max(c,0.),vec3(1./2.2));c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(c,1.);}`,
      {t:{value:null},tA:{value:null},tB:{value:null},tD:{value:null},uE:{value:1},uNight:{value:0},uN:{value:.1},uF:{value:1},uT:{value:0},uPx:{value:new THREE.Vector2()},uSunC:{value:new THREE.Color()},tR:{value:null},tS:{value:null},uGold:{value:0},uHaze:{value:.0004},uShaft:{value:0},uP:{value:new THREE.Vector2()},uSunW:{value:new THREE.Vector3(0,1,0)},uFogC:{value:new THREE.Color()},uCam:{value:new THREE.Vector3()},uC2W:{value:new THREE.Matrix3()}});
    this.w=this.h=0}
  size(){const v=this.r.getDrawingBufferSize(this._v||(this._v=new THREE.Vector2()));if(v.x===this.w&&v.y===this.h)return;this.w=v.x;this.h=v.y;this.main.setSize(v.x,v.y);const hw=Math.max(2,v.x>>1),hh=Math.max(2,v.y>>1);this.ao.setSize(hw,hh);this.ao2.setSize(hw,hh);this.ssr.setSize(hw,hh);this.ray.setSize(Math.max(2,hw>>1),Math.max(2,hh>>1));let a=hw,b=hh;this.mips.forEach((m,i)=>{m.setSize(a,b);if(i<4)this.ups[i].setSize(a,b);a=Math.max(2,a>>1);b=Math.max(2,b>>1)})}
  pass(m,to){this.quad.material=m;this.r.setRenderTarget(to);this.r.render(this.sc,this.cam)}
  render(scene,camera,night=0){
    const r=this.r;if(!this.on){r.setRenderTarget(null);r.render(scene,camera);return}
    this.size();const auto=r.autoClear;r.autoClear=true;r.setRenderTarget(this.main);r.render(scene,camera);const info={calls:r.info.render.calls,triangles:r.info.render.triangles};
    const sh=r.shadowMap.autoUpdate,nu=r.shadowMap.needsUpdate;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;
    const t=Math.tan(camera.fov*Math.PI/360),A=this.mAO.uniforms;A.uP.value.set(t*camera.aspect,t);A.uPx.value.set(1/this.w,1/this.h);A.uN.value=camera.near;A.uF.value=camera.far;this.pass(this.mAO,this.ao);
    const B=this.mBl.uniforms;B.t.value=this.ao.texture;B.uD.value.set(2/this.w,0);this.pass(this.mBl,this.ao2);B.t.value=this.ao2.texture;B.uD.value.set(0,2/this.h);this.pass(this.mBl,this.ao);
    const D=this.mDn.uniforms;let src=this.main;this.mips.forEach((m,i)=>{D.t.value=src.texture;D.uPx.value.set(1/src.width,1/src.height);D.uTh.value=i?0:1.15-night*.5;this.pass(this.mDn,m);src=m});
    const U=this.mUp.uniforms;let lo=this.mips[4];for(let i=3;i>=0;i--){U.a.value=this.mips[i].texture;U.b.value=lo.texture;U.uPx.value.set(1/lo.width,1/lo.height);this.pass(this.mUp,this.ups[i]);lo=this.ups[i]}
    const O=this.mOut.uniforms,S=this.sky,c2w=O.uC2W.value.setFromMatrix4(camera.matrixWorld);O.uP.value.set(t*camera.aspect,t);O.uCam.value.setFromMatrixPosition(camera.matrixWorld);O.uN.value=camera.near;O.uF.value=camera.far;O.tD.value=this.main.depthTexture;
    const R=this.mSSR.uniforms;R.t.value=this.main.texture;R.uP.value.copy(O.uP.value);R.uN.value=camera.near;R.uF.value=camera.far;R.uCam.value.copy(O.uCam.value);R.uC2W.value.copy(c2w);if(this.wet!==false)this.pass(this.mSSR,this.ssr);O.tR.value=this.ssr.texture;
    O.uShaft.value=0;if(S){O.uSunW.value.copy(S.dir);O.uSunC.value.copy(S.u.uSunC.value).lerp(S.u.uGlow.value,.45);O.uFogC.value.copy(scene.fog.color);O.uGold.value=S.gold||0;O.uHaze.value=(S.season==='winter'?.00040:.00024)*(1+(S.gold||0)*.25);
      const s=(this._s||(this._s=new THREE.Vector3())).copy(S.dir).multiplyScalar(1000).add(O.uCam.value).project(camera),f=camera.matrixWorld.elements,face=-(f[8]*S.dir.x+f[9]*S.dir.y+f[10]*S.dir.z);if(face>.15&&S.dir.y>-.02&&night<.7){const K=this.mRay.uniforms;K.uS.value.set(s.x*.5+.5,s.y*.5+.5);K.uA.value=camera.aspect;K.uK.value.copy(O.uSunC.value);this.pass(this.mRay,this.ray);O.uShaft.value=Math.min(1,(face-.15)*2)*(.26+(S.gold||0)*.14)*(1-night)}}O.tS.value=this.ray.texture;
    O.t.value=this.main.texture;O.tA.value=this.ao.texture;O.tB.value=lo.texture;O.uE.value=r.toneMappingExposure;O.uNight.value=night;O.uT.value=(O.uT.value+7.1)%997;O.uPx.value.set(1/this.w,1/this.h);this.pass(this.mOut,null);
    r.autoClear=auto;r.shadowMap.autoUpdate=sh;r.shadowMap.needsUpdate=nu;this.info=info}
}
