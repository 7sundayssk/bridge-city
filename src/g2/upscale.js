// Temporal upscaling: the 3D passes are drawn small and jittered, this pass rebuilds the picture at the full size of the canvas over time.
// It is three's TAAUNode (MIT) with five changes: a change of the inner size keeps the history (no flash of blur when the engine trades size for speed),
// the history is read with a sharp Catmull-Rom filter (no smear while driving), a locked thin detail lets go as soon as the history is a colour that is nowhere near it now
// (no trails of shadows and passers-by on leaves and brick), a newly seen spot settles in a few frames, and every size is known before the first frame.
import {HalfFloatType,Vector2,RenderTarget,RendererUtils,QuadMesh,NodeMaterial,Node,NodeUpdateType,Matrix4} from 'three/webgpu';
import {float,Fn,texture,uniform,uv,vec2,vec4,luminance,passTexture,velocity,ivec2,mix,context,max,min,OnBeforeRenderPipeline,OnAfterRenderPipeline,safeHalfFloat} from 'three/tsl';
import {clipAABB,flickerReduction,sampleCurrentDepth} from 'three/addons/tsl/utils/TAAUtils.js';import {haltonSequence} from 'three/addons/math/Halton.js';import {Reprojection} from 'three/addons/utils/Reprojection.js';
const quad=new QuadMesh(),size=new Vector2(),J=new Matrix4(),H=haltonSequence(2,3,32);let state;
export class Upscale extends Node{
  static get type(){return 'Upscale'}
  // color: a texture node of the small picture, target: its render target, crisp: Catmull-Rom history
  constructor(color,target,depth,vel,camera,crisp){super('vec4');Object.assign(this,{color,target,depth,vel,camera,crisp,updateBeforeType:NodeUpdateType.FRAME,step:0,moved:false});
    this.jit=uniform(new Vector2());this.nf=uniform(new Vector2());this.fresh=uniform(1);const mk=n=>{const t=new RenderTarget(1,1,{depthBuffer:false,type:HalfFloatType});t.texture.name='Upscale / '+n;return t};
    this.old=mk('A');this.now=mk('B');this.mat=new NodeMaterial();this.mat.name='Upscale';this.seed=new NodeMaterial();this.seed.name='Upscale seed';this.out=passTexture(this,this.now.texture);this.P=new Matrix4();this.oldT=texture(this.old.texture);this.rep=new Reprojection(depth,vel,camera)}
  getTextureNode(){return this.out}
  setSize(w,h){this.old.setSize(w,h);this.now.setSize(w,h)}
  jitterOn(){const c=this.camera,t=this.target,h=H[this.step];this.P.copy(c.projectionMatrix);this.moved=true;velocity.setProjectionMatrix(this.P);const x=h[0]-.5,y=h[1]-.5;this.jit.value.set(x,y);
    c.projectionMatrix.premultiply(J.makeTranslation(-2*x/t.width,2*y/t.height,0));c.projectionMatrixInverse.copy(c.projectionMatrix).invert()}
  jitterOff(){if(!this.moved)return;this.moved=false;const c=this.camera;c.projectionMatrix.copy(this.P);c.projectionMatrixInverse.copy(this.P).invert();velocity.setProjectionMatrix(null);this.step=(this.step+1)%H.length}
  updateBefore({renderer:r}){this.nf.value.set(this.camera.near,this.camera.far);const s=r.getDrawingBufferSize(size);state=RendererUtils.resetRendererState(r,state);
    const again=this.old.width!==s.width||this.old.height!==s.height;this.fresh.value=again||this.rep.needsHistoryReset()?1:0;this.setSize(s.width,s.height);
    [this.old,this.now]=[this.now,this.old];this.oldT.value=this.old.texture;this.out.value=this.now.texture;
    if(again){r.setRenderTarget(this.old);quad.material=this.seed;quad.name='Upscale seed';quad.render(r)}
    r.setRenderTarget(this.now);quad.material=this.mat;quad.name='Upscale';quad.render(r);r.setRenderTarget(null);this.rep.update(r);RendererUtils.restoreRendererState(r,state)}
  setup(b){this.depth.build(b);this.vel.build(b);this.color.build(b);
    if(b.renderPipeline&&!b.context.renderPipelineState.viewOffsetOwner){b.context.renderPipelineState.viewOffsetOwner=this;OnBeforeRenderPipeline(()=>this.jitterOn());OnAfterRenderPipeline(()=>this.jitterOff())}
    const old=this.oldT,read=p=>{if(!this.crisp)return safeHalfFloat(old.sample(p));
      // Catmull-Rom in five reads
      const n=vec2(old.size(0)).toConst(),q=p.mul(n).toConst(),c=q.sub(.5).floor().add(.5).toConst(),f=q.sub(c).toConst(),w0=f.mul(f.mul(f.mul(-.5).add(1)).sub(.5)).toConst(),w1=f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toConst(),w2=f.mul(f.mul(f.mul(-1.5).add(2)).add(.5)).toConst(),w3=f.mul(f).mul(f.mul(.5).sub(.5)).toConst(),
        w12=w1.add(w2).toConst(),a=c.sub(1).div(n).toConst(),m=c.add(w2.div(w12)).div(n).toConst(),z=c.add(2).div(n).toConst(),k=[[m.x,a.y,w12.x.mul(w0.y)],[a.x,m.y,w0.x.mul(w12.y)],[m.x,m.y,w12.x.mul(w12.y)],[z.x,m.y,w3.x.mul(w12.y)],[m.x,z.y,w12.x.mul(w3.y)]];
      const sum=vec4(0).toVar(),ws=float(0).toVar();let lo,hi;for(const[x,y,w]of k){const e=w.toConst(),t=safeHalfFloat(old.sample(vec2(x,y))).toConst();lo=lo?lo.min(t):t;hi=hi?hi.max(t):t;sum.addAssign(t.mul(e));ws.addAssign(e)}return sum.div(ws).clamp(lo,hi)}; // held inside what was read: no dark or bright rims
    const go=Fn(()=>{const p=uv(),n=this.color.size(),nf=vec2(n).toConst(),at=p.mul(nf).toConst(),tf=at.sub(vec2(.5).add(this.jit)).round().toConst(),tap=ivec2(tf).toConst();
      const d=sampleCurrentDepth(this.depth,tf,this.nf),near=d.get('closestDepth'),far=d.get('farthestDepth'),hp=this.rep.getHistoryUV(p,d.get('closestPositionTexel')).toConst(),was=this.rep.getPreviousDepth(hp,this.nf).toConst(),fresh=this.fresh.greaterThan(.5);
      const inside=hp.greaterThanEqual(0).all().and(hp.lessThanEqual(1).all()),good=inside.and(far.sub(near).greaterThan(.001).or(near.sub(was).greaterThan(.0005).not()).or(fresh)).toConst();
      // the new samples, weighed by how close they fall to this pixel
      let mid,lo,hi;const sum=vec4(0).toVar(),ws=float(0).toVar(),m1=vec4(0).toVar(),m2=vec4(0).toVar(),speed=p.sub(hp).mul(nf).length().div(128).saturate().toConst(),hist=read(hp).toConst(),had=good.select(hist.a,0).toConst(),
        ks=mix(vec2(.8),vec2(old.size(0)).div(nf).min(1.99),had.div(8).saturate().mul(speed.mul(6).oneMinus().max(0))).toConst(); // a narrow filter only where history fills the gaps: a new or fast spot is smooth, not jagged
      for(const[x,y]of[[0,0],[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]){const t=tap.add(ivec2(x,y)),e=at.sub(vec2(t).add(vec2(.5).add(this.jit))).mul(ks),d2=e.dot(e),q=d2.mul(.25).oneMinus().max(0),w=d2.oneMinus().mul(q.pow2()).mul(q).toConst(),c=safeHalfFloat(this.color.load(t.clamp(ivec2(0),ivec2(n).sub(1)))).toConst();
        if(!x&&!y)mid=lo=hi=c;else{lo=lo.min(c);hi=hi.max(c)}sum.addAssign(c.mul(w));ws.addAssign(w);m1.addAssign(c);m2.addAssign(c.pow2())}
      lo=lo.toConst();hi=hi.toConst();const any=ws.greaterThan(1e-5),cur=any.select(sum.div(ws.max(1e-5)).clamp(lo,hi),mid).toConst(),mean=m1.div(9).toConst();
      const dev=m2.div(9).sub(mean.pow2()).max(0).sqrt().mul(mix(.5,1,speed.oneMinus().pow2())).toConst();
      const clip=clipAABB(mean,hist,mean.sub(dev),mean.add(dev)).toConst();
      // thin or sharp things (a wire that this frame's few samples half miss) keep their history, unless it is a colour that is not here any more
      const l=luminance(mean.rgb).add(1e-4).toConst(),thin=max(luminance(cur.rgb).sub(l).abs().div(l).smoothstep(0,.2),luminance(hi.rgb).sub(luminance(lo.rgb)).div(l).smoothstep(.3,.9).mul(.8)),off=hist.rgb.sub(hist.rgb.clamp(lo.rgb,hi.rgb)).abs(),stale=max(off.x,max(off.y,off.z)).div(l).smoothstep(.04,.3).oneMinus();
      const lock=inside.and(near.sub(was).lessThanEqual(.0005).or(fresh)).select(thin.mul(stale),float(0));
      // alpha counts what the history is made of: a spot that just came into view averages its first frames evenly and is smooth within a few of them
      const add=any.select(ws.mul(ks.x.mul(ks.y)),0).max(0).toConst(),w=good.select(add.div(had.add(add).max(1e-4)).add(speed).saturate(),1).toConst();
      return vec4(flickerReduction(cur,mix(clip,hist,lock.mul(speed.mul(12).oneMinus().max(0))),w).rgb,had.add(add).clamp(.3,30))});
    const cx=context(b.getSharedContext());this.mat.contextNode=cx;this.mat.fragmentNode=go();this.seed.contextNode=cx;this.seed.fragmentNode=this.color.sample(uv());return this.out}
  dispose(){super.dispose();for(const o of[this.old,this.now,this.rep,this.mat,this.seed])o.dispose()}
}
