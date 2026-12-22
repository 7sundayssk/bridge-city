import * as THREE from 'three';
const {sin,cos,hypot,atan2,PI}=Math, clamp=THREE.MathUtils.clamp;
const up=new THREE.Vector3(0,1,0);

// One dynamic instance stream for birds, dogs, leads and phones.
export class Fauna {
  constructor(ctx){
    this.ctx=ctx;this.birds=[];this.time=this.hiss=0;
    this.mesh=new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,5),
      new THREE.MeshStandardMaterial({roughness:.88,vertexColors:false}),1024);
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
    if(length<.0001||this.mesh.count>=1024)return;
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
    this.begin(x,y+bounce,z,ped.heading);
    const amber=0xb67c45,cream=0xecd8b7,black=0x362724;
    this.segment(p.x+c*.277,p.y+.80*ped.char.scale,p.z+s*.277,x,y+.49,z,.007,.007,black);
    this.part(0,.39,-.21,0,.38,.23,.125,amber);
    this.part(0,.42,-.18,0,.62,-.27,.097,cream);
    this.part(0,.6,-.18,0,.59,-.39,.11,amber);
    this.part(0,.57,-.32,0,.555,-.46,.063,cream);
    this.part(0,.56,-.431,0,.565,-.49,.031,black);
    this.part(0,.51,-.212,0,.541,-.225,.104,0xba372b);
    this.part(0,.39,.17,.115*sin(t),.58,.42,.039,cream);
    for(let i=-1;i<=1;i+=2){
      this.part(i*.08,.652,-.24,i*.13,.504,-.24,.043,black);
      this.part(i*.056,.62,-.35,i*.056,.627,-.377,.014,black);
      for(let j=-1;j<=1;j+=2){
        const k=ped.speed>.1?i*j:0;
        this.part(i*.071,.36,j*.158,i*.079,.018+.061*Math.max(0,k*cos(t)),j*.158+.105*k*sin(t),.04,amber);
      }
    }
  }
  phone(ped){
    const p=ped.pos,H=ped.char.scale;
    this.begin(p.x,p.y,p.z,ped.heading);
    this.part(.125*H,1.445*H,-.043,.121*H,1.611*H,-.036,.037,0x1e2731);
  }
  flock(dt){
    this.time+=dt;this.hiss-=dt;this.mesh.count=0;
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
      const gait=sin(t*8), fly=b.flight?1:0,flap=sin(t*12);
      this.begin(p.x,p.y+.026*Math.abs(gait),p.z,b.h);
      const black=0x202125, white=0xefeae1, brown=0x776856;
      this.part(0,.257,-.262,0,.246,.319,.168,white);
      this.part(0,.313,-.263,0,.322,.33,.159,brown);
      this.part(0,.31,.22,0,.365,.48,.072,black);
      const z=-.285-.324*fly, y=.731-.29*fly+.035*gait;
      this.part(0,.325,-.206,0,y,z,.056,black);
      this.part(0,y,z+.042,0,y+.024,z-.105,.079,black);
      this.part(0,y+.009,z-.066,0,y-.011,z-.2,.034,black);
      for(let j=-1;j<=1;j+=2){
        this.part(.06*j,y-.02,z+.019,.064*j,y-.015,z-.069,.027,white);
        this.part(.065*j,y+.042,z-.06,.069*j,y+.042,z-.07,.011,0x050607);
        if(fly){
          this.part(j*.08,.34,0,j*.47,.4+flap*.31,.068,.083,brown);
          this.part(j*.42,.4+flap*.31,.063,j*.796,.39+flap*.58,.198,.064,black);
        }else{
          this.part(j*.124,.337,-.12,j*.104,.371,.359,.076,0x554b42);
          this.part(j*.071,.18,0,j*.074,.014,j*.094*gait,.019,black);
          this.part(j*.074,.014,j*.094*gait,j*.074,.014,j*.094*gait-.091,.023,black);
        }
      }
    }
  }
  finish(){this.mesh.instanceMatrix.needsUpdate=this.mesh.instanceColor.needsUpdate=true;}
  dispose(){this.mesh.removeFromParent();this.mesh.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
