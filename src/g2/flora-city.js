// Which plant stands where. Real mapped trees first, then boulevards by neighbourhood age, front yards, and the river valley.
// Species follow Saskatoon: elm and ash arches in the old streets, young ash downtown, spruce in yards, cottonwood, maple and willow by the water.
import {hash,inRing} from '../core/data.js';
import {CORE} from '../world/world.js';
import {yardOf} from './arch/handnotes.js';
const DENS={'Sutherland':.6,'Forest Grove':.6,'College Park':.62,'College Park East':.55,'Greystone Heights':.7,'Grosvenor Park':.75,'River Heights':.62,'Lawson Heights':.58,'Silverwood Heights':.55,'Silverspring':.5,'Erindale':.5,'Arbor Creek':.46,'Willowgrove':.42,'Evergreen':.4,'Aspen Ridge':.3,'Brighton':.32,'City Park':.86,'Nutana':.8,'Varsity View':.8,'Caswell Hill':.66,'North Park':.66,'University of Saskatchewan':.4,'Riversdale':.5};
const AGE={'Silverspring':.5,'Erindale':.5,'Arbor Creek':.42,'Willowgrove':.3,'Evergreen':.22,'Aspen Ridge':.15,'Brighton':.15,'University Heights Centre':.3};
const pick=(h,l)=>{let s=0;for(const[k,w]of l){s+=w;if(h<s)return k}return l[l.length-1][0]};
export const OLD=[['elm',.72],['ash',.14],['maple',.07],['poplar',.03],['spruce',.04]],MIDDLE=[['ash',.40],['elm',.22],['spruce',.14],['poplar',.08],['crab',.08],['aspen',.08]],YOUNG=[['young',.52],['youngelm',.12],['spruce',.12],['crab',.12],['aspen',.12]];
// w: World. Calls out(kind,x,z,rot,s,trunkRadius,height) for trees and shrubs alike.
export function cityPlants(w,out){
  const d=w.d,core=(x,z)=>inRing(x,z,CORE),near=(x,z,m,f)=>{for(const i of w.rgrid.box(x-m,x+m,z-m,z+m)){const s=w.rseg[i];if(f(s)&&w.segDist(s,x,z)<s.half+m)return true}return false};
  const onRoad=(x,z,m=0)=>near(x,z,m,s=>s.kind==='road'||s.kind==='lane'),onWalk=(x,z,m=0)=>near(x,z,m,s=>s.kind==='sidewalk'||s.kind==='path');
  const free=(x,z,r=1)=>{for(const i of w.bgrid.box(x-r,x+r,z-r,z+r)){const b=d.bld[i];if(x>b.box[0]-r&&x<b.box[1]+r&&z>b.box[2]-r&&z<b.box[3]+r){if(inRing(x,z,b.ring))return false;for(let k=0,j=b.ring.length-1;k<b.ring.length;j=k++){const a=b.ring[j],c=b.ring[k];if(w.segDist({ax:a[0],az:a[1],bx:c[0],bz:c[1]+1e-6},x,z)<r)return false}}}return true};
  const pits=[],TR={elm:.42,ash:.27,maple:.32,poplar:.48,aspen:.16,willow:.3,spruce:.3,blue:.26,pine:.26,crab:.14,young:.12,youngelm:.13};
  // open in the photos: the Bessborough's south-west corner, the Remai's door and roundabout, the spray park, the amphitheatre, the river walk
  const BARE=[[168,442,13],[-326,790,27],[-317,840,19],[-276,839,16],[-307,857,8],[-236,850,8],[-288,864,9],[-256,850,9],[-254,867,9],[-234,868,9],[-268,865,9],[-372,868,8],[-394,861,7]];
  // Market Square: young crab-apples and elms in a paved field. 20th Street downtown: slim young trees
  const small=(x,z)=>x>-622&&x<-566&&z>608&&z<692?1:near(x,z,5,s=>s.kind==='road'&&/^20th Street East/.test(s.ref.name))&&core(x,z)?2:0;
  const put=(k,x,z,s,id)=>{const m=small(x,z);if(m){s*=m===1?.80:.74;if(k!=='crab')k=m===1&&hash(id*13)<.55?'crab':m===1?'youngelm':k==='elm'||k==='ash'?'young':k}return BARE.some(q=>Math.hypot(x-q[0],z-q[1])<q[2])||out(k,x,z,hash(id+9)*6.283,s,(TR[k]||0)*s,TR[k]?6:0)};
  const along=(s,step,fn,m0=8)=>{let acc=0,next=(s.tA||0)+m0,k=0;const end=s.len-(s.tB||0)-m0;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)continue;const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;while(next<=acc+L&&next<end){const t=next-acc;fn(a[0]+dx*t,a[1]+dz*t,dx,dz,k++);next+=step}acc+=L}};
  let id=1;
  for(const[x,z]of d.trees){id++;if(!free(x,z,.8)||onRoad(x,z,1.2)||w.isWater(x,z))continue;const c=core(x,z),pn=c?'':w.placeName(x,z),sl=AGE[pn];const k=c?pick(hash(id*3),[['young',.5],['ash',.18],['youngelm',.18],['elm',.10],['spruce',.04]]):pick(hash(id*3),sl?YOUNG:OLD);put(k,x,z,.84+hash(id)*.28,id)}
  for(const s of w.streets){if(s.ys||s.cls>=8)continue;const mid=s.pts[s.pts.length>>1],inC=core(...mid)||/^Broadway/.test(s.name)&&mid[1]>1030,pn=w.placeName(...mid),dens=inC?0:DENS[pn]??.45,age=AGE[pn]??(pn==='City Park'||/Nutana|Varsity|Caswell|Riversdale|North Park|Mayfair|Westmount/.test(pn)?1:.72);
    if(!inC&&s.cls<=5)for(const g of[-1,1])along(s,age===1?10.5:12.5,(x,z,dx,dz)=>{id++;if(hash(id*7+s.id)>dens)return;for(const e of age===1?[1.4,1.9,2.4,3.9,4.6]:[1.6,2.0,2.4,3.9,4.6]){const o=s.half+e,px=x-dz*o*g,pz=z+dx*o*g;if(onRoad(px,pz,.5)||onWalk(px,pz,.35)||!free(px,pz,2.4)||w.isWater(px,pz))continue;const h=hash(id*3);put(pick(h,age===1?[['elm',.80],['ash',.14],['maple',.06]]:age>.6?MIDDLE:YOUNG),px,pz,(age===1?.88:.80)+hash(id*5)*.26,id);return}});
    if(inC&&s.cls<8){const lush=/^(2nd Avenue|21st|3rd Avenue S|20th|Spadina|Broadway)/.test(s.name)?.86:.5,big=/^Spadina|^24th|^25th/.test(s.name);for(const g of[-1,1]){if(g<0&&s.oneway&&s.tw)continue;along(s,9,(x,z,dx,dz,k)=>{if(k%3===0)return;id++;if(hash(id*19+s.id)>lush)return;const o=s.half+1,px=x-dz*o*g,pz=z+dx*o*g;if(onRoad(px,pz,.35)||!free(px,pz,1.5)||w.isWater(px,pz)||Math.hypot(px+215,pz-418)<9)return;put(big?pick(hash(id*3),[['elm',.62],['ash',.26],['maple',.12]]):pick(hash(id*3),[['young',.62],['youngelm',.24],['ash',.14]]),px,pz,big?.80+hash(id*5)*.24:.86+hash(id*5)*.28,id);if(!big)pits.push([px,pz,Math.atan2(dz,dx)])},5)}}}
  // front yards
  for(const b of d.bld){if(b.k!==0)continue;const h=hash(b.i*41),r=b.ring,i=b.front??0,a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<3)continue;const nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L,at=(t,o)=>[a[0]+(c[0]-a[0])*t+nx*o,a[1]+(c[1]-a[1])*t+nz*o];
    const Y=yardOf(b);if(Y){ // City Park: hedges along the walk with a gap for the gate, column cedars by the door, one big spruce
      let D=0;for(let q=1.5;q<14;q+=.25){const[x,z]=at(.5,q);if(onWalk(x,z,0)||onRoad(x,z,0)){D=q;break}}const rot=Math.atan2(-(c[1]-a[1]),c[0]-a[0]),go=(k,t,o,s,ro)=>{const[x,z]=at(t,o);if(!onWalk(x,z,.25)&&!onRoad(x,z,.5)&&free(x,z,.35))out(k,x,z,ro??hash(b.i*7+t*91|0)*6.28,s,0,0)};
      const row=(k,step,o,s,ro)=>{for(const e of[-1,1])for(let q=1.25+step*.4;q<L/2+1.7;q+=step)go(k,.5+e*q/L,o,s*(.9+.2*hash(b.i*5+q*17+e|0)),ro)};
      if(D>3)for(const k of Y.plants||[]){if(k==='lilac')row('lilac',1.45,D-1.35,.92);else if(k==='tall')row('lilac',1.05,D-1.05,.64);else if(k==='hedge')row('hedge',1.25,D-.8,1,rot);else if(k==='juniper')row('juniper',1.7,D-1.1,.9);
        else if(k==='cedars'){go('cedar',.5-2.0/L,1.3,.95);go('cedar',.5+(L/2+.5)/L,1.0,1.05)}else if(k==='bush')go('lilac',.5+(L/2-.6)/L*(b.i&1?1:-1),Math.min(D-1.6,2.6),.8);else if(D>4.4)go(k,k==='blue'?.96:.08,Math.min(D-2.2,4.2),k==='blue'?.8:.72)}
      if(Y.wall&&D>3)row('shrub',1.9,D-2.2,.85)}
    for(let k=0;k<3;k++){const q=hash(b.i*43+k),t=[.12,.88,.32][k];if(q>.52)continue;const[x,z]=at(t,.9+q);if(!onWalk(x,z,.3)&&!onRoad(x,z,.3)){const e=hash(b.i*47+k);out(pick(e,[['shrub',.42],['juniper',.2],['lilac',.12],['cedar',.10],['dogwood',.16]]),x,z,q*12,.8+q*.5,0,0)}}
    if(h<.15){const[x,z]=at(.15,4.6);if(!onWalk(x,z,1)&&!onRoad(x,z,1.6)&&free(x,z,1.8))put(h<.06?'blue':h<.12?'spruce':'crab',x,z,.7+h*3,b.i*3)}
    if(h>.70){const x=(a[0]+c[0])/2-nx*(16+h*4),z=(a[1]+c[1])/2-nz*(16+h*4);if(free(x,z,2.4)&&!onRoad(x,z,1.5)&&!onWalk(x,z,.6)&&!w.isWater(x,z))put(pick((h-.7)/.3,[['maple',.25],['elm',.25],['spruce',.18],['crab',.17],['poplar',.15]]),x,z,.75+hash(b.i)*.3,b.i*3)}}
  // the valley: cottonwood, maple and willow low down, aspen and brush up the banks
  // Kiwanis Memorial Park, between Spadina and the river: big elms and spruces 10 to 15 m apart, thick willow at the water's edge
  const kiw=(x,z)=>{if(x<205||x>720||z<-255||z>560)return false;for(let r=8;r<140;r+=12)if(w.isWater(x+r*.74,z+r*.67))return true;return false};
  const axis=(x,z)=>x<330&&Math.abs((x-190)*.256-(z-420)*.967)<10||x>236&&x<302&&z>424&&z<478; // the sunken garden and the long view to the hotel stay open
  for(const[ax,az,bx,bz]of[[257,414,301,428],[239,472,282,487]])for(let k=0;k<7;k++){id++;const x=ax+(bx-ax)*k/6,z=az+(bz-az)*k/6;if(free(x,z,1.6)&&!onRoad(x,z,1.2)&&!onWalk(x,z,.8))put(hash(id)<.7?'blue':'spruce',x,z,.95+hash(id*7)*.3,id)}
  const B=w.bounds;for(let x=B.minX+20;x<B.maxX-20;x+=10.5)for(let z=B.minZ+20;z<B.maxZ-20;z+=10.5){id++;const px=x+hash(id)*9,pz=z+hash(id*3)*9,h=w.terrain(px,pz);if(h<.5)continue;const sl=Math.hypot(w.terrain(px+5,pz)-w.terrain(px-5,pz),w.terrain(px,pz+5)-w.terrain(px,pz-5))/10,r=hash(id*17);const kw=kiw(px,pz);let p=0,park=false;if(sl>.17&&h<17)p=.62;else if(h<3.2)p=.24;if(kw){park=true;p=h<4?.85:axis(px,pz)?0:.60}for(const i of w.lgrid.at(px,pz)){const l=d.land[i];if((l.k===7||l.k===1&&(park=true))&&inRing(px,pz,l.ring))p=Math.max(p,l.k===7?.6:.13);if(l.k===2||l.k===3)p=0}
    if(r>p||!p||kw&&axis(px,pz)||core(px,pz)&&!park||!free(px,pz,3)||onRoad(px,pz,1.8)||onWalk(px,pz,1)||w.deckAt(px,pz,5))continue;const q=hash(id*23),e=hash(id*29),wild=kw?h<4:sl>.17||h<3.2;
    if(wild&&q<.42){for(let k=0;k<2;k++){const X=px+(hash(id*5+k)-.5)*5,Z=pz+(hash(id*6+k)-.5)*5;if(!onRoad(X,Z,1)&&!onWalk(X,Z,.8)&&w.terrain(X,Z)>.4)out(pick(hash(id*8+k),[['dogwood',.45],['shrub',.35],['lilac',.2]]),X,Z,q*20,.9+e*.7,0,0)}}
    else if(wild)put(h<2.6?pick(e,[['willow',.5],['maple',.25],['poplar',.25]]):pick(e,[['maple',.34],['poplar',.26],['aspen',.28],['elm',.08],['spruce',.04]]),px,pz,.72+hash(id*31)*.4,id);
    else if(kw)put(pick(e,[['elm',.60],['spruce',.18],['blue',.08],['ash',.09],['pine',.05]]),px,pz,.90+hash(id*31)*.3,id);
    else put(pick(e,park?[['elm',.48],['spruce',.16],['ash',.14],['pine',.08],['crab',.08],['poplar',.06]]:MIDDLE),px,pz,.86+hash(id*31)*.3,id)}
  return pits}
