// three's bumpMap() only works with textures: a height made from noise gives a FLAT normal. Use this for procedural heights.
// bumpMap(h,k): h*k = height in METRES (true scale). Drop-in name on purpose.
import {Fn,positionView,normalView,faceDirection,dFdx,dFdy,cross,dot,sign,abs,normalize} from 'three/tsl';
export const bumpMap=(h,k=1,N=normalView)=>Fn(()=>{const sx=dFdx(positionView).toVar(),sy=dFdy(positionView).toVar(),n=N.toVar(),r1=cross(sy,n),r2=cross(n,sx),d=dot(sx,r1).mul(faceDirection).toVar(),hv=h.mul(k).toVar(),g=sign(d).mul(dFdx(hv).mul(r1).add(dFdy(hv).mul(r2)));return normalize(abs(d).mul(n).sub(g))})();
export const bump=bumpMap;
