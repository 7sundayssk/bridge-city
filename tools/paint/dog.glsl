vec4 dogPaint(vec3 p,vec2 part,vec4 a,float nv){float pt=floor(part.x+.5);float k=floor(a.x+.5);float gloss=0.;float n=kn(p*17.+a.y*9.);float f=kn(p*vec3(170.,170.,56.));vec3 c=vec3(.5);
  if(pt==4.){gloss=1.;c=vec3(.016,.008,.004)+vec3(.7)*step(length(p.xy-vec2(sign(p.x)*.041-.004,.632)),.0032);}
  else if(pt==5.){gloss=.6;c=vec3(.012);}
  else if(pt==8.){c=vec3(.45,.05,.04)*(.8+.4*step(.5,fract(p.y*200.)));gloss=.2;}
  else if(pt==9.){c=vec3(.60,.20,.20);gloss=.5;}
  else{vec3 base=k==0.?vec3(.52,.29,.115):k==1.?vec3(.022,.019,.018):k==2.?vec3(.36,.19,.085):vec3(.70,.66,.58);vec3 pale=k==0.?vec3(.74,.55,.33):k==1.?vec3(.030,.024,.021):vec3(.80,.76,.68);
    float low=smoothstep(.36,.26,p.y+(n-.5)*.08);float feather=pt==3.?smoothstep(.02,-.03,p.y-.46-(p.z-.2)*.4):0.;c=mix(base,pale,max(low*(k==2.?1.:.75),feather*.7));
    if(k==2.){c=mix(c,vec3(.020,.018,.018),smoothstep(.36,.40,p.y+(n-.5)*.09)*step(-.20,p.z)*(pt==0.||pt==3.?1.:0.));if(pt==1.)c=mix(c,vec3(.82,.79,.72),smoothstep(.022,.012,abs(p.x))+smoothstep(-.36,-.38,p.z));if(pt==2.)c=vec3(.10,.06,.035);}
    else{if(pt==2.)c=base*.62;if(pt==1.)c=mix(c,pale,smoothstep(-.35,-.42,p.z)*.6);}
    if(p.y<.055&&pt==6.&&k!=1.)c=mix(c,vec3(.80,.77,.70),k==2.?1.:.3);c*=.56+.80*f;}
  c*=1.+(1.-gloss)*.55*pow(1.-nv,3.);
  return vec4(c,gloss);}
