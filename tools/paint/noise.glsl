float kh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float kn(vec3 p){vec3 i=floor(p);vec3 g=fract(p);vec3 f=g*g*(3.-2.*g);return mix(mix(mix(kh(i),kh(i+vec3(1.,0.,0.)),f.x),mix(kh(i+vec3(0.,1.,0.)),kh(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(kh(i+vec3(0.,0.,1.)),kh(i+vec3(1.,0.,1.)),f.x),mix(kh(i+vec3(0.,1.,1.)),kh(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
float scallop(vec2 u){float r=floor(u.y);vec2 f=vec2(fract(u.x+.5*mod(r,2.))-.5,fract(u.y));return smoothstep(.36,.60,length(f*vec2(1.,.62)))*smoothstep(0.,.25,f.y);}
