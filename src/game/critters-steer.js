// Steering for hunters and flocks.
//
// lead() is the pursuit prediction, and flock() the separation, alignment and cohesion rules, adapted from
// yuka (https://github.com/Mugen87/yuka), src/steering/behaviors/PursuitBehavior.js, SeparationBehavior.js,
// AlignmentBehavior.js and CohesionBehavior.js, commit 10591304811222d6856020d5de129b39ef43b58d.
// Rewritten as plain functions on {pos,vel} records with no allocation; the maths is theirs.
//
// The MIT License. Copyright © 2023 Yuka authors
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
// documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
// rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
// persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and
// this permission notice shall be included in all copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
// WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
// COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
// OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

// Where will the prey be by the time the hunter gets there?
export function lead(hunter,maxSpeed,prey,out,factor=1){
  const dx=prey.pos.x-hunter.pos.x,dy=prey.pos.y-hunter.pos.y,dz=prey.pos.z-hunter.pos.z,v=prey.vel,speed=Math.hypot(v.x,v.y,v.z);
  const hx=Math.sin(hunter.h),hz=-Math.cos(hunter.h);
  // 1. prey ahead and coming straight at the hunter: just go for where it is now
  const ahead=dx*hx+dz*hz>0,facing=speed>.01&&(hx*v.x+hz*v.z)/speed<-.95;
  if(ahead&&facing)return out.copy(prey.pos);
  // 2. otherwise look ahead: time grows with the distance and shrinks with the two speeds
  const t=Math.hypot(dx,dy,dz)/(maxSpeed+speed)*factor;
  return out.set(prey.pos.x+v.x*t,prey.pos.y+v.y*t,prey.pos.z+v.z*t);
}
export function flock(b,mates,out,sep=1.5,ali=.9,coh=.55){
  let ax=0,ay=0,az=0,cx=0,cy=0,cz=0,n=0;out.set(0,0,0);
  for(let i=0;i<mates.length;i++){const m=mates[i];if(m===b||!m.fly)continue;n++;
    let x=b.pos.x-m.pos.x,y=b.pos.y-m.pos.y,z=b.pos.z-m.pos.z;const l=Math.max(.05,Math.hypot(x,y,z));
    if(l<2.2){const k=sep/(l*l);out.x+=x*k;out.y+=y*k;out.z+=z*k} // separation, inversely with distance
    const s=Math.hypot(m.vel.x,m.vel.y,m.vel.z)||1;ax+=m.vel.x/s;ay+=m.vel.y/s;az+=m.vel.z/s;cx+=m.pos.x;cy+=m.pos.y;cz+=m.pos.z}
  if(!n)return out;
  const s=Math.hypot(b.vel.x,b.vel.y,b.vel.z)||1;out.x+=ali*(ax/n-b.vel.x/s);out.y+=ali*(ay/n-b.vel.y/s);out.z+=ali*(az/n-b.vel.z/s);
  cx=cx/n-b.pos.x;cy=cy/n-b.pos.y;cz=cz/n-b.pos.z;const l=Math.hypot(cx,cy,cz)||1;out.x+=coh*cx/l;out.y+=coh*cy/l;out.z+=coh*cz/l;return out;
}
