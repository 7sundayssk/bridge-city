import * as THREE from 'three';
import {GooseHerd} from '../game/critters-bird.js';
import {DogHerd,BREEDS} from './dog.js';
const {sin,cos,hypot,atan2,PI}=Math, clamp=THREE.MathUtils.clamp;
const up=new THREE.Vector3(0,1,0);

// River geese and dogs on the shared creature rig; leads and phones in one small instance stream.
export class Fauna {
  constructor(ctx){
    this.ctx=ctx;this.birds=[];this.time=this.hiss=0;
    this.mesh=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),
      new THREE.MeshStandardMaterial({roughness:.5}),128);
    this.geese=new GooseHerd(ctx.scene,18);this.dogs=new DogHerd(ctx.scene,16);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled=false;ctx.scene.add(this.mesh);
    this.mat=new THREE.Matrix4();this.scale=new THREE.Vector3();this.rot=new THREE.Quaternion();
    this.p=new THREE.Vector3();this.dir=new THREE.Vector3();this.color=new THREE.Color();
    this.mesh.setColorAt(0,this.color);this.mesh.count=0;
    const world=ctx.world,rand=ctx.rng||Math.random,sites=[];
    // Search walkable banks for grass within a short flight of open water.
    const nodes=world.walks?.nodes??[];
    for(let i=0;i<nodes.length&&sites.length<12;i++){
      const {x,z}=nodes[i];
      if(sites.some(q=>hypot(q.x-x,q.z-z)<60))continue;
      for(let j=0;j<8;j++){
        const dx=cos(j*PI/4),dz=sin(j*PI/4);
        if(world.surfaceAt(x+dx*42,z+dz*42)!=='water')continue;
        for(let k=5;k<=35;k+=5){
          const X=x+dx*k,Z=z+dz*k;
          if(world.surfaceAt(X,Z)==='grass'){sites.push({x:X,z:Z});break;}
        }
        if(sites.length&&hypot(sites.at(-1).x-x,sites.at(-1).z-z)<40)break;
      }
    }
    const origin=ctx.player?.pos??{x:0,z:0};
    if(!sites.length)sites.push(nodes[0]??origin);
    sites.sort((a,b)=>hypot(a.x-origin.x,a.z-origin.z)-hypot(b.x-origin.x,b.z-origin.z));
    for(let i=0;i<18;i++){
      const q=sites[Math.floor(i/6)%sites.length];
      let x=q.x,z=q.z;
      for(let j=0;j<16;j++){
        const X=q.x+(rand()-.5)*8,Z=q.z+(rand()-.5)*8;
        if(world.surfaceAt(X,Z)==='grass'){x=X;z=Z;break;}
      }
      this.birds.push({name:'Canada goose',pos:new THREE.Vector3(x,0,z),x,z,h:rand()*6.28,phase:rand()*6.28,flight:0});
    }
  }
  segment(x,y,z,X,Y,Z,w,d,color){
    const dir=this.dir.set(X-x,Y-y,Z-z), length=dir.length();
    if(length<.0001||this.mesh.count>=128)return;
    this.p.set((X+x)/2,(Y+y)/2,(Z+z)/2);this.scale.set(w,length*.55,d);
    this.rot.setFromUnitVectors(up,dir.normalize());
    this.mat.compose(this.p,this.rot,this.scale);
    const i=this.mesh.count++;
    this.mesh.setMatrixAt(i,this.mat);this.mesh.setColorAt(i,this.color.setHex(color));
  }
  begin(x,y,z,h){
    this.x=x;this.y=y;this.z=z;this.c=cos(h);this.s=sin(h);
  }
  part(x,y,z,X,Y,Z,r,color){
    const {c,s}=this;
    this.segment(this.x+c*x-s*z,this.y+y,this.z+s*x+c*z,this.x+c*X-s*Z,this.y+Y,this.z+s*X+c*Z,r,r,color);
  }
  dog(ped){
    const p=ped.pos,s=sin(ped.heading),c=cos(ped.heading),x=p.x+c*.74+s*.58,z=p.z+s*.74-c*.58;
    const y=this.ctx.world.heightAt(x,z,p.y), t=this.time*11+ped.id, bounce=ped.speed>.1?.019*sin(2*t):0;
    const d=ped._dog??={seed:(ped.id*.37)%1,coat:Math.floor(ped.id/12)%BREEDS.length},col=BREEDS[d.coat].collar; // the lead: hand to collar, hanging a little
    const hx=p.x+c*.277,hy=p.y+.80*ped.char.scale,hz=p.z+s*.277,nx=x+s*col[1],ny=y+col[0],nz=z-c*col[1],mx=(hx+nx)/2,my=(hy+ny)/2-.07,mz=(hz+nz)/2;
    this.segment(hx,hy,hz,mx,my,mz,.006,.006,0x5a1d1a);this.segment(mx,my,mz,nx,ny,nz,.006,.006,0x5a1d1a);
    d.x=x;d.y=y+bounce;d.z=z;d.h=ped.heading;d.t=t;d.speed=ped.speed;this.dogs.draw(d,this.time);
  }
  phone(ped){
    const p=ped.pos,H=ped.char.scale;
    this.begin(p.x,p.y,p.z,ped.heading);
    this.part(.125*H,1.445*H,-.043,.121*H,1.611*H,-.036,.037,0x1e2731);
  }
  flock(dt){
    this.time+=dt;this.hiss-=dt;this.mesh.count=0;const eye=this.ctx.camera?.position??this.ctx.player.pos;this.geese.begin(eye.x,eye.z);this.dogs.begin(eye.x,eye.z);
    const {world,player,events}=this.ctx,target=player.vehicle?.pos??player.pos;
    for(let i=0;i<this.birds.length;i++){
      const b=this.birds[i],p=b.pos,dx=p.x-target.x,dz=p.z-target.z,dist=hypot(dx,dz);
      if(dist>180&&!b.flight)continue;
      const t=this.time+b.phase;
      if(!b.flight&&dist<5.6){
        b.flight=.001;b.h=atan2(dx,-dz)+.32*sin(i);
        if(this.hiss<=0){
          events?.emit('goose',p);events?.emit('say',{ped:b,text:'HSSSSSS!'});this.hiss=3;
        }
      }
      if(b.flight){
        b.flight+=dt;
        if(b.flight>3.4){
          const angle=atan2(b.x-p.x,p.z-b.z)-b.h;
          b.h+=clamp(atan2(sin(angle),cos(angle)),-2.6*dt,2.6*dt);
          if(hypot(b.x-p.x,b.z-p.z)<2.8&&dist>7)b.flight=0;
        }
      }else{
        b.h+=dt*.41*sin(t*.9);
        if(hypot(p.x-b.x,p.z-b.z)>4.2)b.h=atan2(b.x-p.x,p.z-b.z);
      }
      const v=b.flight?5.2:.33;
      p.x+=sin(b.h)*v*dt;p.z-=cos(b.h)*v*dt;
      const lift=b.flight?Math.min(1,b.flight*.8,Math.max(.05,(hypot(p.x-b.x,p.z-b.z)-2.3)*.13)):0;
      const ground=Math.max(world.heightAt(p.x,p.z),world.waterY??-Infinity);
      p.y=ground+lift*(3.3+.32*sin(t*2));
      const g=b.g??={pos:new THREE.Vector3(),scale:.78+.08*sin(i*3.1)};g.pos.copy(p);g.h=b.h;g.speed=b.flight?0:v;g.flap=t*12;
      g.wing=THREE.MathUtils.damp(g.wing||0,b.flight?1:0,9,dt);g.neck=THREE.MathUtils.damp(g.neck||0,b.flight?1:0,6,dt);g.peck=b.flight?0:Math.max(0,sin(t*.37+i))**6*.9;this.geese.draw(g,dt,t);
    }
    this.geese.end();
  }
  finish(){this.dogs.end();this.mesh.instanceMatrix.needsUpdate=this.mesh.instanceColor.needsUpdate=true;}
  dispose(){this.geese.dispose();this.dogs.dispose();this.mesh.removeFromParent();this.mesh.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
