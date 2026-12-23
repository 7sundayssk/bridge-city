import {inRing} from '../core/data.js';
// A walking-distance field around one point: every cell knows how far it is, on foot and around the buildings, to the
// player. A crowd of any size then just walks downhill. Integer Dijkstra with a ring of buckets, 2 m cells, 256 m square.
export const CELL=2,N=128;const INF=65535;
const DX=[1,-1,0,0,1,1,-1,-1],DZ=[0,0,1,-1,1,-1,1,-1],DC=[10,10,10,10,14,14,14,14];
export class Flow{
  constructor(world){this.w=world;this.cost=new Uint16Array(N*N).fill(INF);this.pass=new Map();this.x0=this.z0=0;this.buckets=Array.from({length:15},()=>[]);this.ready=false}
  chunk(cx,cz){const k=(cx+4096)*8192+cz+4096;let c=this.pass.get(k);if(c)return c;if(this.pass.size>900)this.pass.clear();c=new Uint8Array(256);const w=this.w;
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){const x=(cx*16+i+.5)*CELL,z=(cz*16+j+.5)*CELL;let bad=w.isWater(x,z)?1:0;if(!bad)for(const b of w.bgrid.at(x,z)){const q=w.d.bld[b];if(q.nosolid)continue;if(x>q.box[0]&&x<q.box[1]&&z>q.box[2]&&z<q.box[3]&&inRing(x,z,q.ring)){bad=1;break}}c[j*16+i]=bad}
    this.pass.set(k,c);return c}
  blocked(gx,gz){return this.chunk(gx>>4,gz>>4)[(gz&15)*16+(gx&15)]}
  build(x,z){const gx=Math.floor(x/CELL),gz=Math.floor(z/CELL),x0=this.x0=gx-N/2,z0=this.z0=gz-N/2,C=this.cost,B=this.buckets;C.fill(INF);for(const b of B)b.length=0;
    const s=(N/2)*N+N/2;C[s]=0;B[0].push(s);let left=1,d=0,free=!this.blocked(gx,gz);this.cx=x;this.cz=z;this.reach=0;
    while(left>0){const b=B[d%15];while(b.length){const i=b.pop();left--;if(C[i]!==d)continue;this.reach++;const px=i%N,pz=(i/N)|0;
        for(let k=0;k<8;k++){const nx=px+DX[k],nz=pz+DZ[k];if(nx<1||nz<1||nx>=N-1||nz>=N-1)continue;const j=nz*N+nx,c=d+DC[k];if(c>=C[j])continue;
          if(this.blocked(x0+nx,z0+nz)){if(free||d>60)continue} // standing inside a wall or water: let the field find its way out
          else if(k>3&&(this.blocked(x0+px,z0+nz)||this.blocked(x0+nx,z0+pz)))continue; // no cutting corners
          C[j]=c;B[c%15].push(j);left++}}
      d++;if(d>60000)break}
    this.ready=true}
  idx(x,z){const i=Math.floor(x/CELL)-this.x0,j=Math.floor(z/CELL)-this.z0;return i<1||j<1||i>=N-1||j>=N-1?-1:j*N+i}
  metres(x,z){const i=this.idx(x,z);return i<0||this.cost[i]===INF?Infinity:this.cost[i]/10*CELL}
  // Point to walk toward from here: a few cells downhill. Returns false when the field has nothing to say.
  next(x,z,out,steps=3){let i=this.idx(x,z);if(i<0)return false;const C=this.cost;
    if(C[i]===INF){let b=INF,bj=-1;for(let k=0;k<8;k++){const j=i+DX[k]+DZ[k]*N;if(C[j]<b){b=C[j];bj=j}}if(bj<0)return false;i=bj}
    for(let n=0;n<steps;n++){let b=C[i],bj=-1;for(let k=0;k<8;k++){const j=i+DX[k]+DZ[k]*N;if(j<0||j>=C.length)continue;if(k>3&&(C[i+DX[k]]===INF||C[i+DZ[k]*N]===INF))continue;if(C[j]+DC[k]*.1<b){b=C[j]+DC[k]*.1;bj=j}}if(bj<0)break;i=bj}
    out.x=(this.x0+i%N+.5)*CELL;out.z=(this.z0+((i/N)|0)+.5)*CELL;return true}
  random(rng,lo,hi,out){for(let t=0;t<30;t++){const i=1+(rng()*(N-2)|0),j=1+(rng()*(N-2)|0),c=this.cost[j*N+i];if(c===INF)continue;const m=c/10*CELL;if(m<lo||m>hi)continue;out.x=(this.x0+i+rng())*CELL;out.z=(this.z0+j+rng())*CELL;return m}return 0}
}
