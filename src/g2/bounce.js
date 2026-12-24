// Light that has bounced once, and how much open sky each place sees. A block of 48 x 48 x 8 points (5 m apart, 4 m in height) travels with the camera.
// For every point the widest sun shadow map is read as a picture of all that the sun hits: each spot sends its light on, so a shaded wall glows across from a lit one and an alley stays dim.
// The sky part marches over the roofs. One layer of points is renewed per frame (2304 pixels); materials read two blended samples, so nothing flickers and it costs next to nothing.
// On phones and WebGL2 the same light falls back to one number for the whole street.
import * as THREE from 'three/webgpu';
import {Fn,If,Loop,cos,cross,dot,exp2,float,int,ivec2,max,min,mix,mod,normalWorld,normalize,positionWorld,pow,screenCoordinate,select,sin,smoothstep,sqrt,step,texture3D,textureLoad,uniform,vec2,vec3,vec4,asin,floor,abs} from 'three/tsl';
import {ENV} from './env.js';
const N=48,S=5,NL=8,H=4,M=96,G=N*S/M,SPAN=N*S,{PI}=Math,quad=new THREE.QuadMesh();
class BounceNode extends THREE.AnalyticLightNode{
  static get type(){return'BounceNode'}
  setup(b){const V=this.light.vol,I=b.context.irradiance;if(!I)return;const n=normalWorld,up=n.y.mul(.5).add(.5),ground=up.oneMinus().mul(V.flat); // open country: half of what a wall sees is lit ground
    if(!V.on){I.addAssign(this.colorNode.mul(ground));return}
    const p=positionWorld.add(n.mul(1.6)).toVar(),q=abs(p.xz.sub(V.org)).toVar(),far=smoothstep(SPAN*.40,SPAN*.48,max(q.x,q.y)).max(V.ok.oneMinus()).toVar(),E=ground.toVar(),sky=float(.86).toVar();
    If(far.lessThan(.999),()=>{const w=p.y.sub(V.base).div(H).clamp(.5,NL-.5).div(NL*2),uv=p.xz.div(SPAN),A=texture3D(V.rt.texture,vec3(uv,w)).level(0).toVar(),B=texture3D(V.rt.texture,vec3(uv,w.add(.5))).level(0).toVar();
      E.assign(mix(max(A.x.mul(.25).add(dot(A.yzw,n).mul(.5)),0),E,far));sky.assign(mix(clamp01(max(B.x.mul(.25).add(dot(B.yzw,n).mul(.5)),0).add(.16).div(up.mul(PI).add(.16))),sky,far))});
    I.mulAssign(sky.mul(.72).add(.28));I.addAssign(this.colorNode.mul(E))}
}
const clamp01=v=>v.clamp(0,1);
class BounceLight extends THREE.Light{constructor(vol){super(0,1);this.name='bounced light';this.vol=vol;this.matrixAutoUpdate=false}}
BounceLight.prototype._lightNode=BounceNode;
export class Bounce{
  constructor(engine){this.e=engine;this.on=engine.isGPU&&engine.quality>0;this.org=uniform(new THREE.Vector2(1e6,1e6));this.base=uniform(0);this.ok=uniform(0);this.flat=uniform(.08);this.c0=uniform(new THREE.Vector2());this.turn=uniform(0);this.i=0;this.burst=4;
    // three builds lights in the order of their numbers; this one must come after the sky picture, which it dims
    this.light=Object.create(new BounceLight(this),{id:{value:1e9}});if(!this.on)return;
    const rt=this.rt=new THREE.RenderTarget3D(N,N,NL*2,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});const t=rt.texture;t.name='bounce';t.wrapS=t.wrapT=THREE.RepeatWrapping;t.wrapR=THREE.ClampToEdgeWrapping;
    // ground height and roof height every 2.5 m, kept by the CPU
    this.d=new Float32Array(M*M*4);this.tag=new Int32Array(M*M).fill(-1e9);const h=this.h=new THREE.DataTexture(this.d,M,M,THREE.RGBAFormat,THREE.FloatType);h.minFilter=h.magFilter=THREE.NearestFilter;h.generateMipmaps=false}
  relief(cx,cz){const w=this.world,b=w.d.bld,x0=Math.floor(cx/G)-M/2,z0=Math.floor(cz/G)-M/2,{d,tag}=this;let n=0;
    for(let j=z0;j<z0+M;j++)for(let i=x0;i<x0+M;i++){const k=((j%M+M)%M)*M+(i%M+M)%M,id=(j+4e4)*8e4+i>>0;if(tag[k]===id)continue;tag[k]=id;n++;const x=(i+.5)*G,z=(j+.5)*G,y=w.terrain(x,z);let top=y;for(const q of w.bgrid.at(x,z)||[]){const a=b[q];if(a.skip||x<a.box[0]||x>a.box[1]||z<a.box[2]||z>a.box[3])continue;let inn=false;const r=a.ring;for(let e=0,f=r.length-1;e<r.length;f=e++)if((r[e][1]>z)!==(r[f][1]>z)&&x<(r[f][0]-r[e][0])*(z-r[e][1])/(r[f][1]-r[e][1])+r[e][0])inn=!inn;if(inn)top=Math.max(top,(a.y0??y)+a.h)}d[k*4]=y;d[k*4+1]=top}
    if(n)this.h.needsUpdate=true}
  make(c){const D=c.lamp.shadow.map.depthTexture,tx=2*c.R/c.size,win=ENV.season==='winter',K=this.e.quality>1?144:80,RM=52,P=1.7,lay=this.lay=uniform(0),az=this.e.csm.az,hT=this.h;
    const cell=()=>{const q=floor(screenCoordinate.xy),xz=this.c0.add(mod(q.sub(this.c0),N)).add(.5).mul(S).toVar(),g=textureLoad(hT,ivec2(mod(floor(xz.div(G)),M))).r;return vec3(xz.x,max(this.base.add(lay.add(.5).mul(H)),g.add(1.2)),xz.y).toVar()};
    const mk=f=>{const m=new THREE.NodeMaterial();m.fragmentNode=Fn(f)();m.blending=THREE.CustomBlending;m.blendSrc=THREE.ConstantColorFactor;m.blendDst=THREE.OneMinusConstantColorFactor;m.depthTest=m.depthWrite=false;return m};
    this.sunM=mk(()=>{const C=cell(),v=C.sub(c.at).toVar(),l=vec2(dot(v,c.ax),dot(v,c.ay)).toVar(),out=vec4(0).toVar();
      const at=o=>{const t=vec2(o.x.div(tx).add(c.size/2),float(c.size/2).sub(o.y.div(tx)));return textureLoad(D,ivec2(t.clamp(0,c.size-1))).r};
      Loop({start:int(0),end:int(K),type:'int',condition:'<'},({i})=>{const f=float(i).add(.5).div(K),a=float(i).mul(2.399963).add(this.turn),r=pow(f,P).mul(RM),o=l.add(vec2(cos(a),sin(a)).mul(r)).toVar(),d=at(o).toVar();
        If(d.lessThan(.9999).and(abs(o.x).lessThan(c.R-2)).and(abs(o.y).lessThan(c.R-2)),()=>{const e=tx*2,dx=at(o.add(vec2(e,0))).sub(d).mul(-c.deep),dy=at(o.add(vec2(0,e))).sub(d).mul(-c.deep);
          // the spot the sun hits there, and which way it faces
          const Q=c.at.add(c.ax.mul(o.x)).add(c.ay.mul(o.y)).add(az.mul(float(c.back).sub(d.mul(c.deep)))),n=normalize(az.mul(e).sub(c.ax.mul(dx)).sub(c.ay.mul(dy))),w=Q.sub(C).toVar(),q=dot(w,w).toVar(),dir=w.div(sqrt(q)).toVar();
          const area=pow(f,2*P-1).mul(2*P*PI*RM*RM/K),alb=mix(float(win?.34:.27),float(win?.74:.17),smoothstep(.5,.9,n.y)),k=area.mul(alb).mul(max(dot(n,dir).negate(),0)).div(max(q,2.5).mul(PI)).mul(smoothstep(70,40,sqrt(q)));out.addAssign(vec4(k,dir.mul(k)))})});return out});
    this.skyM=mk(()=>{const C=cell(),out=vec4(0).toVar();Loop({start:int(0),end:int(10),type:'int',condition:'<',name:'j'},({j})=>{const a=float(j).add(this.turn).mul(PI*2/10),dir=vec2(cos(a),sin(a)).toVar(),tn=float(0).toVar(),free=float(0).toVar();
        Loop({start:int(0),end:int(9),type:'int',condition:'<'},({i})=>{const r=pow(1.42,float(i)).mul(3.2),h=textureLoad(hT,ivec2(mod(floor(C.xz.add(dir.mul(r)).div(G)),M))).g.sub(C.y).toVar();free.assign(max(free,step(h,0)));tn.assign(max(tn,h.div(r).mul(free)))});
        const e=tn.atan().toVar(),s=sin(e).toVar(),k=2*PI/10;out.addAssign(vec4(s.oneMinus(),dir.x.mul(float(PI/2).sub(e).mul(.5).sub(sin(e.mul(2)).mul(.25))),s.mul(s).oneMinus().mul(.5),dir.y.mul(float(PI/2).sub(e).mul(.5).sub(sin(e.mul(2)).mul(.25)))).mul(k))});return out})}
  layer(r,i,k){this.lay.value=i;for(const[m,o]of[[this.sunM,0],[this.skyM,NL]]){m.blendColor.setRGB(k,k,k);m.blendAlpha=k;quad.material=m;r.setRenderTarget(this.rt,i+o);quad.render(r)}}
  // colour: sunlight times its colour. sy: height of the sun (sine)
  look(key,I,sy,winter){this.light.color.copy(key).multiplyScalar(I);if(!winter){this.light.color.g*=.95;this.light.color.b*=.86}this.flat.value=(winter?.60:.13)*sy+(winter?.05:.035)}
  jump(){this.burst=4}
  reset(){this.sunM?.dispose();this.skyM?.dispose();this.sunM=null;this.tag?.fill(-1e9)}
  update(cam,speed=0){if(!this.on||!this.world)return;const c=this.e.csm?.C.at(-1),map=c?.lamp?.shadow.map;if(!map?.depthTexture)return;const p=cam.position,x=Math.floor(p.x/S),z=Math.floor(p.z/S),b=(Math.floor((this.world.terrain(p.x,p.z)-5)/H))*H;
    if(x!==this.x||z!==this.z){if(Math.hypot(x-(this.x??1e9),z-(this.z??1e9))>9)this.burst=4;this.x=x;this.z=z;this.org.value.set(x*S,z*S);this.c0.value.set(x-N/2,z-N/2);this.relief(x*S,z*S)}
    if(b!==this.base.value){this.base.value=b;this.burst=4}
    if(!this.sunM)this.make(c);const r=this.e.renderer,prev=r.getRenderTarget(),ac=r.autoClear;r.autoClear=false;this.turn.value=(this.turn.value+.618034)%1*1;
    if(this.burst>0){const k=1/(5-this.burst--);for(let i=0;i<NL;i++)this.layer(r,i,k);this.ok.value=1}else{this.i=(this.i+1)%NL;this.layer(r,this.i,Math.min(1,.2+speed*.02))}
    r.setRenderTarget(prev);r.autoClear=ac}
}
