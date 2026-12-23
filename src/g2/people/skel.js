// The 22 animated bones plus half-way joints, eyes and lids, worked out on the CPU once per frame per person.
import * as THREE from 'three/webgpu';
import {JOINTS,HELP,B,NB,A,S,DX,DY,LX,LY,SHY,UA,FA,HIPY,TH,SN,bindOf} from './rig.js';
const {Matrix4,Bone,Skeleton}=THREE,m0=new Matrix4(),m1=new Matrix4(),m2=new Matrix4(),NJ=JOINTS.length;
const HALF=[];for(const[h,p,c]of[['shH','clavicle','upperArm'],['elH','upperArm','forearm'],['hpH','hips','thigh'],['knH','thigh','shin']])for(const s of['L','R'])HALF.push([B[h+s],B[p==='hips'?p:p+s],B[c+s]]);
// out = orientation half way between a and b (matrices with even scale), at the place of p
function half(a,b,p,out,k=.5){const x=a.elements,y=b.elements,o=out.elements,j=1-k;let ax=x[0]*j+y[0]*k,ay=x[1]*j+y[1]*k,az=x[2]*j+y[2]*k,bx=x[4]*j+y[4]*k,by=x[5]*j+y[5]*k,bz=x[6]*j+y[6]*k;const s=Math.hypot(x[0],x[1],x[2]);
 let cx=ay*bz-az*by,cy=az*bx-ax*bz,cz=ax*by-ay*bx,l=Math.hypot(cx,cy,cz)||1;cx/=l;cy/=l;cz/=l;l=Math.hypot(bx,by,bz)||1;bx/=l;by/=l;bz/=l;ax=by*cz-bz*cy;ay=bz*cx-bx*cz;az=bx*cy-by*cx;const e=p.elements;
 o[0]=ax*s;o[1]=ay*s;o[2]=az*s;o[3]=0;o[4]=bx*s;o[5]=by*s;o[6]=bz*s;o[7]=0;o[8]=cx*s;o[9]=cy*s;o[10]=cz*s;o[11]=0;o[12]=e[12];o[13]=e[13];o[14]=e[14];o[15]=1}
export class Rig extends Skeleton{
 constructor(bones,shoulder,leg,eye){const all=bones.concat(HELP.map(()=>new Bone()));super(all,all.map(()=>new Matrix4()));this.seed=Math.random()*1000;this.gaze=[0,0,0,0];this.next=0;this.blink=0;this.look=null;this.fit(shoulder,leg,eye)}
 fit(shoulder,leg,eye){this.eye=eye;const names=JOINTS.map(j=>j[0]).concat(HELP);names.forEach((n,i)=>{const b=bindOf(n),s=n.endsWith('L')?-1:1;if(/^(upperArm|forearm|hand|fingers|shH|elH)[LR]/.test(n))b[0]+=s*(shoulder-.202);if(/^(thigh|shin|foot|hpH|knH)[LR]/.test(n))b[0]+=s*(leg-.094);this.boneInverses[i].makeRotationZ(b[3]).setPosition(b[0],b[1],b[2]).invert()})}
 update(){const W=this.bones,I=this.boneInverses,O=this.boneMatrices;for(let i=0;i<NJ;i++)m0.multiplyMatrices(W[i].matrixWorld,I[i]).toArray(O,i*16);
  for(let i=0;i<8;i++){const h=HALF[i];half(W[h[1]].matrixWorld,W[h[2]].matrixWorld,W[h[2]].matrixWorld,m1);m0.multiplyMatrices(m1,I[h[0]]).toArray(O,h[0]*16)}
  half(W[B.thighL].matrixWorld,W[B.thighR].matrixWorld,W[B.hips].matrixWorld,m2);half(W[B.hips].matrixWorld,m2,W[B.hips].matrixWorld,m1,.55);m0.multiplyMatrices(m1,I[B.hem]).toArray(O,B.hem*16);
  // eyes dart and hold; lids close for a blink every few seconds
  const t=performance.now()/1000+this.seed,g=this.gaze,e=this.eye;if(t>this.next){const r=Math.random();g[2]=(Math.random()-.5)*(r<.3?.62:.16);g[3]=(Math.random()-.5)*.14;this.next=t+.7+Math.random()*2.6;if(r<.45||t-this.blink>4.5)this.blink=t+.02}
  g[0]+=(g[2]-g[0])*.45;g[1]+=(g[3]-g[1])*.45;const q=(t-this.blink)/.17,lid=q>0&&q<1?Math.sin(q*Math.PI):0;m1.multiplyMatrices(W[B.head].matrixWorld,I[B.head]);
  for(const[n,s]of[['L',-1],['R',1]]){const x=s*e[0],y=e[1],z=e[2],cy=Math.cos(g[0]),sy=Math.sin(g[0]),cx=Math.cos(g[1]),sx=Math.sin(g[1]);m2.set(cy,sy*sx,sy*cx,0,0,cx,-sx,0,-sy,cy*sx,cy*cx,0,0,0,0,1);const k=m2.elements;k[12]=x-(k[0]*x+k[4]*y+k[8]*z);k[13]=y-(k[1]*x+k[5]*y+k[9]*z);k[14]=z-(k[2]*x+k[6]*y+k[10]*z);m0.multiplyMatrices(m1,m2).toArray(O,B['eye'+n]*16);
   const a=-1.12*lid+g[1]*.4,c=Math.cos(a),d=Math.sin(a);m2.set(1,0,0,x-x,0,c,-d,y-(c*y-d*z),0,d,c,z-(d*y+c*z),0,0,0,1);m0.multiplyMatrices(m1,m2).toArray(O,B['lid'+n]*16)}
  if(this.boneTexture)this.boneTexture.needsUpdate=true}
}
