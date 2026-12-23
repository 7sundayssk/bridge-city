export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)},damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt)),D2R=Math.PI/180;
export const wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI};
export function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const h2=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
export function noise2(x,y){const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return lerp(lerp(h2(i,j),h2(i+1,j),f),lerp(h2(i,j+1),h2(i+1,j+1),f),g)}
// frame: origin + yaw; s = forward metres, l = metres to the LEFT
export function frame(ox,oz,yaw){const sn=Math.sin(yaw),cs=Math.cos(yaw);return{ox,oz,yaw,s:(x,z)=>(x-ox)*sn+(z-oz)*cs,l:(x,z)=>(x-ox)*cs-(z-oz)*sn,x:(s,l)=>ox+s*sn+l*cs,z:(s,l)=>oz+s*cs-l*sn}}
// profile: height along horizontal distance from pieces. ['line',dx,deg] or ['arc',dx,deg to end at]; deg>0 = up. returns fn(s) + .end,.marks
export function profile(y0,parts,step=.05){let y=y0,s=0,a=0;const Y=[y0],marks=[0];for(const[k,dx,deg]of parts){const a0=a,n=Math.max(1,Math.round(dx/step)),a1=deg*D2R;if(k==='line')a=a1;for(let i=0;i<n;i++){if(k==='arc'){const t=(i+.5)/n;a=Math.asin(lerp(Math.sin(a0),Math.sin(a1),t))}y+=Math.tan(a)*step;s+=step;Y.push(y)}a=a1;marks.push(s)}
  const N=Y.length-1;const f=q=>{q=q/step;if(q<=0)return Y[0];if(q>=N)return Y[N];const i=q|0;return Y[i]+(Y[i+1]-Y[i])*(q-i)};f.end=s;f.marks=marks;return f}
