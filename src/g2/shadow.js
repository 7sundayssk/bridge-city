// Street shadows: a stack of square shadow maps around the camera, the sharp ones near the feet, the wide ones out to the skyline.
// Each pixel takes the sharpest map that really contains it, so late refreshes and quick turns never leave holes. Far maps refresh less often.
// Edges are contact-hardening on WebGPU: a shoe is crisp, a tower's roof line is soft. WebGL2 uses plain soft edges.
import * as THREE from 'three/webgpu';
import {Fn,If,uniform,float,vec2,vec3,vec4,max,abs,min,smoothstep,step,clamp,dot,texture,positionWorld,normalWorldGeometry,shadow,screenCoordinate,ivec2,textureLoad,interleavedGradientNoise,vogelDiskSample,renderGroup} from 'three/tsl';
// R: half width in metres, ahead: how far in front of the camera the square sits, every/on: refresh rhythm in frames and its beat (beats never meet, so no frame draws more than two maps)
const SETS=[
  [{R:26,ahead:16,every:2,on:0,size:1024},{R:150,ahead:70,every:6,on:1,size:1024}],
  [{R:20,ahead:13,every:1,on:0,size:2048},{R:80,ahead:46,every:3,on:0,size:2048},{R:350,ahead:120,every:12,on:1,size:2048}],
  [{R:15,ahead:10,every:1,on:0,size:2048},{R:46,ahead:30,every:2,on:0,size:2048},{R:135,ahead:84,every:4,on:1,size:2048},{R:390,ahead:130,every:12,on:3,size:2048}]];
import {shadeBegin,shadeEnd,MAPS} from './cull.js';
const UP=new THREE.Vector3(0,1,0),X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3(),P=new THREE.Vector3(),F=new THREE.Vector3(),A=new THREE.Vector3(),V=new THREE.Vector3();
class Lamp extends THREE.Object3D{constructor(){super();this.target=new THREE.Object3D()}}
export class StreetShadow extends THREE.ShadowBaseNode{
  static get type(){return 'StreetShadow'}
  constructor(light,{quality=2,frame=null,soft=true}={}){super(light);this.level=quality;this.frameU=frame||uniform(0);this.soft=soft&&quality>0;this.sunSize=.017;this.camera=null;this.n=-1;this.az=uniform(new THREE.Vector3(0,1,0)).setGroup(renderGroup);this.C=SETS[quality].map(s=>({...s,ax:uniform(new THREE.Vector3(1,0,0)).setGroup(renderGroup),ay:uniform(new THREE.Vector3(0,0,1)).setGroup(renderGroup),at:uniform(new THREE.Vector3()).setGroup(renderGroup),cam:new THREE.Vector3(1e9,0,0)}))}
  _init({camera,renderer}){this.camera=camera;const gpu=!!renderer.backend.isWebGPUBackend;MAPS.C=this.C;
    for(const c of this.C){const l=c.lamp=new Lamp();l.castShadow=true;const s=l.shadow=this.shadow.clone();s.autoUpdate=false;s.needsUpdate=true;s.mapSize.set(c.size,c.size);const k=s.camera;c.back=420+c.R;c.deep=c.back+c.R*1.6+60;k.left=k.bottom=-c.R;k.right=k.top=c.R;k.near=0;k.far=c.deep;k.updateProjectionMatrix();c.texel=2*c.R/c.size;s.normalBias=c.texel*.35+.003;s.bias=-(c.texel*.4+.004)/c.deep;s.radius=1.6;
      if(gpu)s.filterNode=this._filter(c);c.node=shadow(l,s);const draw=c.node.renderShadow;c.node.renderShadow=function(f){shadeBegin(c);draw.call(this,f);shadeEnd(c)}}}
  // blockers between this point and the sun set how wide the edge is
  _filter(c){const W=2*c.R,D=c.deep,q=this.level,NB=this.soft?(q>1?7:5):0,N=q>1?9:6,wide=min(float(c.texel*13),float(1.1)),soft=this.soft,tan=this.sunSize,fr=this.frameU;
    return Fn(({depthTexture,shadowCoord})=>{const u=shadowCoord.xy.toVar(),z=shadowCoord.z.toVar(),phi=interleavedGradientNoise(screenCoordinate.xy.add(fr.mul(5.588238))).mul(6.2831853).toVar(),out=float(1).toVar();
      // the surface's own slope as the sun sees it, so a road at sunset never shades itself
      const nw=normalWorldGeometry,slope=vec2(dot(nw,c.ax),dot(nw,c.ay).negate()).div(max(dot(nw,this.az),.04)).clamp(-24,24).div(D).toVar();z.subAssign(abs(slope.x).add(abs(slope.y)).mul(c.texel*.8));const zAt=o=>z.add(dot(slope,o));
      const taps=w=>{let s=float(0);for(let i=0;i<N;i++){const o=vogelDiskSample(i,N,phi).mul(w).toVar();s=s.add(texture(depthTexture,u.add(o.div(W))).compare(zAt(o).sub(o.length().mul(.25/D))))}return s.div(N)};
      if(!soft){out.assign(taps(float(c.texel*1.3)));return out}
      const raw=q=>textureLoad(depthTexture,ivec2(q.mul(c.size).clamp(0,c.size-1))).r,sum=float(0).toVar(),n=float(0).toVar();for(let i=0;i<NB;i++){const o=vogelDiskSample(i,NB,phi.add(1.7)).mul(wide).toVar(),d=raw(u.add(o.div(W))).toVar(),hit=step(d,zAt(o).sub(o.length().mul(.4/D))).toVar();sum.addAssign(d.mul(hit));n.addAssign(hit)}
      const d0=raw(u).toVar(),h0=step(d0,z);sum.addAssign(d0.mul(h0));n.addAssign(h0);
      If(n.greaterThan(.5),()=>{const pen=z.sub(sum.div(n)).mul(D*tan).toVar();out.assign(taps(clamp(pen,c.texel*1.05,wide)))});return out})}
  build(b){b.addSequentialNode(this);return super.build(b)}
  setup(b){if(!this.camera)this._init(b);
    return Fn(b=>{this.setupShadowPosition(b);const sum=float(0).toVar('stSum'),left=float(1).toVar('stLeft'),last=this.C.length-1;
      this.C.forEach((c,i)=>{const p=positionWorld.sub(c.at),a=max(abs(dot(p,c.ax)),abs(dot(p,c.ay))).div(c.R).toVar(),k=left.mul(i===last?smoothstep(.98,.80,a):smoothstep(.97,.88,a)).toVar();
        If(k.greaterThan(.001),()=>{sum.addAssign(c.node.mul(k));left.subAssign(k)})});return sum.add(left).clamp(0,1)})()}
  updateBefore(f){const r=f.renderer;if(r._precompilationState!=null||!this.camera)return;if(this.frameId===f.frameId)return;this.frameId=f.frameId;
    const L=this.light,cam=this.camera,par=L.parent;if(!par)return;this.n++;Z.subVectors(L.position,L.target.position).normalize();X.crossVectors(UP,Z).normalize();Y.crossVectors(Z,X);
    cam.getWorldPosition(P);cam.getWorldDirection(F);const flat=Math.hypot(F.x,F.z);F.y*=.35;F.normalize();
    // squares slide in whole texels measured from a nearby fixed point, so edges never swim while the camera moves or the sun creeps
    A.set(Math.round(P.x/48)*48,Math.round(P.y/48)*48,Math.round(P.z/48)*48);
    this.az.value.copy(Z);this.C.forEach((c,i)=>{const l=c.lamp;if(l.parent===null)par.add(l,l.target);const jump=c.cam.distanceToSquared(P)>(c.R*.12)**2;if(!jump&&!this.force&&this.n%c.every!==c.on)return;c.cam.copy(P);
      V.copy(P).addScaledVector(F,c.ahead*Math.max(.35,flat)).sub(A);const t=c.texel*4,x=Math.round(V.dot(X)/t)*t,y=Math.round(V.dot(Y)/t)*t,z=V.dot(Z);
      l.target.position.copy(A).addScaledVector(X,x).addScaledVector(Y,y).addScaledVector(Z,z);c.at.value.copy(l.target.position);c.ax.value.copy(X);c.ay.value.copy(Y);l.position.copy(l.target.position).addScaledVector(Z,c.back);l.updateMatrixWorld();l.target.updateMatrixWorld();l.shadow.needsUpdate=true});this.force=false}
  dispose(){for(const c of this.C)if(c.lamp){c.lamp.parent?.remove(c.lamp.target);c.lamp.parent?.remove(c.lamp);c.node?.dispose?.();c.lamp.shadow.dispose?.()}super.dispose()}
}
