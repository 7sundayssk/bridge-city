vec4 folkPaint(vec3 p,vec2 part,vec4 a,vec4 b,vec4 s,vec4 h,float nv){float pt=floor(part.x+.5);float w=kn(p*60.);float fold=kn(p*vec3(13.,7.,13.)+a.xyz*9.);float th=.92+.16*kn(p*vec3(420.,420.,420.));float gloss=0.;vec3 c=vec3(.5);
  if(pt==0.){c=s.rgb*mix(vec3(.82,.66,.60),vec3(1.06),smoothstep(.15,.75,w*.5+nv*.6));gloss=.12;}
  else if(pt==1.){c=a.rgb;if(a.w>.75)c=mix(c,vec3(.80,.78,.72),step(.6,fract(p.y*11.)));else if(a.w>.6)c=mix(c,c*.45,max(step(.6,fract(p.y*13.)),step(.6,fract(p.x*13.)))*.7);c*=(.62+.62*fold)*th;}
  else if(pt==2.){c=b.rgb*(.60+.64*fold)*th*(1.+.25*smoothstep(.10,.04,abs(p.y-.52)));}
  else if(pt==4.){c=vec3(.80);gloss=.8;}
  else if(pt==5.){c=vec3(.016);gloss=1.;}
  else if(pt==6.){c=p.y>1.578?vec3(.70):vec3(.060,.012,.014);gloss=.3;}
  else if(pt==7.){c=mix(vec3(.62),vec3(.050),step(.03,p.y)*step(.35,b.w));gloss=.2;}
  else if(pt==9.){c=(a.rgb*.7+vec3(.09,.035,.035))*(.66+.5*abs(sin(atan(p.x,p.z)*24.)));}
  else{c=h.rgb*(.55+.8*kn(p*vec3(230.,30.,230.)));gloss=.22;}
  c*=1.+(1.-gloss)*.3*pow(1.-nv,3.);
  return vec4(c,gloss);}
float folkHide(vec2 part,vec4 s,vec4 h){float pt=floor(part.x+.5);return ((pt==8.&&h.w<.5)||(pt==9.&&s.w<.5))?1.:0.;}
