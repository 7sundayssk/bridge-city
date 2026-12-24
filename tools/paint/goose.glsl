vec4 goosePaint(vec3 p,vec2 part,vec4 a,float nv){float pt=floor(part.x+.5);float gloss=0.;float n=kn(p*26.);float f=kn(p*vec3(150.,150.,46.));vec3 blk=mix(vec3(.010,.010,.013),vec3(.026,.022,.020),f);vec3 c=vec3(.5);
  if(pt==9.){c=(p.y<1.236?vec3(.90,.86,.78):mix(vec3(.55,.035,.035),vec3(.90),step(.6,fract(p.y*28.))))*(.68+.5*abs(sin(atan(p.x,p.z+.38)*26.)));}
  else if(pt==10.){c=vec3(.92,.90,.84)*(.65+.55*f);}
  else if(pt==11.){c=mix(vec3(.55,.035,.035),vec3(.90,.86,.78),step(.62,fract(p.y*17.)))*(.7+.5*step(.4,fract(p.y*140.)));}
  else if(pt==4.){gloss=1.;c=vec3(.012,.008,.005)+vec3(1.2)*step(length(p.yz-vec2(1.1875,-.4215)),.0026);}
  else if(pt==3.){gloss=.45;c=vec3(.022)*(.7+.6*n);}
  else if(pt==7.){c=p.y>.285?vec3(.44,.37,.28)*(.70+.5*f):vec3(.030,.029,.028)*(.6+.8*step(.45,fract(p.y*90.)));gloss=p.y>.285?0.:.25;}
  else if(pt==1.||pt==2.){c=pt==2.?blk:mix(mix(vec3(.66,.60,.50),vec3(.52,.45,.35),n)*(.82+.36*f),blk,smoothstep(.652,.672,p.y+n*.022+(f-.5)*.016));
    float ch=length(vec2((p.z+.374+(p.y-1.150)*.50)/.0310,(p.y-1.146)/.0500));c=mix(c,vec3(.86,.85,.82)*(.86+.2*f),smoothstep(1.06,.94,ch+(f-.5)*.10)*step(1.075,p.y));}
  else if(pt==8.){c=mix(vec3(.86,.85,.82),blk*(.8+.5*step(.4,fract(p.x*62.))),smoothstep(.385,.40,p.z+(f-.5)*.03));}
  else{float fe=scallop(pt==6.?vec2(p.x*13.,p.z*19.):vec2(atan(abs(p.x),p.y-.42)*7.5,p.z*(pt==5.?17.:21.)));float shaft=.88+.24*kn(p*vec3(40.,40.,220.));
    c=mix(vec3(.170,.122,.082),vec3(.105,.075,.052),n)*shaft;c=mix(c,vec3(.44,.360,.265),fe*.62);if(pt==5.)c=mix(c,vec3(.040,.034,.030)*shaft,smoothstep(.265,.30,p.z+(f-.5)*.03));
    if(pt==0.){vec3 breast=mix(vec3(.66,.60,.50),vec3(.40,.325,.240),smoothstep(-.20,.10,p.z)*(.35+fe*.5)+n*.18);c=mix(breast,c,smoothstep(.44,.56,p.y+n*.05));c=mix(c,vec3(.86,.85,.82),smoothstep(.235,.27,p.z+(p.y-.5)*.35+(f-.5)*.02));c*=mix(.66,1.,smoothstep(.33,.50,p.y));}
    if(pt==6.)c=mix(c,vec3(.050,.040,.034)*shaft,max(step(.13,p.z),step(.86,abs(p.x))));c*=.84+.32*f;}
  c*=1.+(1.-gloss)*.45*pow(1.-nv,3.);
  return vec4(c,gloss);}
