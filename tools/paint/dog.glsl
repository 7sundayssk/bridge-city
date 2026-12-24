vec4 dogPaint(vec3 p,vec2 part,vec4 a,float nv){float pt=floor(part.x+.5);float k=floor(a.x+.5);float sd=a.y;float gloss=0.;float ax=abs(p.x);float n=kn(p*17.+sd*9.);vec3 c=vec3(.5);
  if(pt==4.){vec3 d=normalize(p-vec3(sign(p.x)*.0405,.680,-.3565));float s=sign(p.x);float r=dot(d,normalize(vec3(s*.50,.04,-.86)));gloss=1.;vec3 iris=k==3.?vec3(.22,.46,.72):vec3(.23,.095,.025);
    c=mix(vec3(.010,.008,.007),iris*(.55+.9*smoothstep(.95,.80,r)),smoothstep(.70,.76,r));c=mix(c,vec3(.003),smoothstep(.915,.935,r));c*=mix(1.,.40,smoothstep(.1,.6,d.y));c+=vec3(1.3)*smoothstep(.972,.985,dot(d,normalize(vec3(s*.50-.22,.44,-.86))));}
  else if(pt==5.){gloss=.55;c=vec3(.016,.014,.014)*(.6+.8*kn(p*420.));if(length(vec2(ax-.0085,p.y-.637))<.0042){c=vec3(.001);gloss=0.;}}
  else if(pt==8.){vec3 w=sd<.25?vec3(.50,.035,.03):sd<.5?vec3(.03,.12,.42):sd<.75?vec3(.62,.24,.02):vec3(.02,.27,.25);c=w*(.75+.4*step(.5,fract(atan(p.x,p.z+.258)*24.)));gloss=.2;}
  else if(pt==9.){c=vec3(.66,.20,.20)*(1.-.35*smoothstep(.003,.0,ax));gloss=.5;}
  else if(pt==40.){c=(k==1.||k==5.)?vec3(.020):vec3(.075,.062,.052);gloss=.35;}
  else if(pt==41.){c=vec3(.80,.62,.25);gloss=.8;}
  else{float leg=pt==6.?1.:0.;float body=pt==0.?1.:0.;float tail=pt==3.?1.:0.;float head=pt==1.?1.:0.;float ear=(pt==2.||pt==10.)?1.:0.;
    float f=kn(leg>.5?p*vec3(190.,60.,190.):p*vec3(190.,190.,60.));float g=kn(p*vec3(62.,62.,26.)+sd*5.);float w=(n-.5)*.06+(f-.5)*.025;
    float low=body*smoothstep(.37,.30,p.y+w);float chest=body*smoothstep(-.19,-.25,p.z+w)*smoothstep(.56,.50,p.y+(p.z+.25)*1.2);float muz=head*smoothstep(-.370,-.392,p.z+w*.3);float cheek=head*smoothstep(.668,.648,p.y+w*.4);
    float under=tail*smoothstep(.0,-.022,p.y-.482-(p.z-.26)*.56);float sock=leg*smoothstep(.17,.13,p.y+w);float inner=ear*(pt==10.?step(p.z+(p.y-.70)*.02,-.2935):0.);
    if(k==0.){c=mix(vec3(.53,.285,.100),vec3(.36,.165,.050),smoothstep(.35,.75,g)*.6);c=mix(c,vec3(.74,.53,.30),max(max(low,chest*.7),max(under,leg*smoothstep(.30,.10,p.y)*.55))*.8);c=mix(c,vec3(.68,.46,.24),max(muz,cheek)*.6);if(ear>.5)c=mix(vec3(.37,.170,.052),vec3(.26,.110,.032),g);}
    else if(k==1.){c=mix(vec3(.013,.012,.013),vec3(.034,.028,.025),g*f);}
    else if(k==2.){vec3 tan=mix(vec3(.44,.245,.095),vec3(.30,.150,.055),g);vec3 blk=vec3(.020,.017,.016);float sad=max(body*smoothstep(.395,.435,p.y+w-smoothstep(-.12,-.22,p.z)*.05),tail*(1.-under));c=mix(tan,blk,sad);c=mix(c,vec3(.55,.40,.24),max(low,chest*.4)*.6);
      if(head>.5){c=mix(tan,blk,max(smoothstep(-.352,-.385,p.z+w*.4)*step(.60,p.y+ax*.2),smoothstep(.700,.722,p.y+w*.4)*.75));c=mix(c,blk,smoothstep(.022,.010,length(p-vec3(sign(p.x)*.0405,.680,-.3565))-.010)*.8);}if(ear>.5)c=mix(blk,vec3(.30,.17,.11),inner);}
    else if(k==3.){vec3 dk=mix(vec3(.050,.052,.060),vec3(.200,.205,.220),smoothstep(.3,.8,g*.6+f*.4));vec3 wh=vec3(.80,.785,.75);float d=max(body*smoothstep(.385,.425,p.y+w)*(1.-chest),tail*(1.-under)*step(p.z,.53));d=max(d,leg*smoothstep(.33,.38,p.y+w)*.7);
      if(head>.5){float pk=.700-smoothstep(.024,.0,ax)*.034+smoothstep(.014,.030,ax)*smoothstep(.056,.042,ax)*.018;d=smoothstep(pk-.004,pk+.004,p.y+w*.25+smoothstep(-.34,-.29,p.z)*.05);d=max(d,smoothstep(-.30,-.26,p.z));d=max(d,smoothstep(.010,.004,ax)*step(-.44,p.z)*step(.64,p.y)*.7);}
      c=mix(wh,dk,d);if(ear>.5)c=mix(vec3(.045,.046,.052),vec3(.62,.50,.45),inner);}
    else if(k==4.){c=mix(vec3(.80,.74,.63),vec3(.66,.54,.38),smoothstep(.45,.75,g)*.45);c=mix(c,vec3(.60,.40,.22),body*smoothstep(.50,.56,p.y+w*2.)*.35);if(ear>.5)c=mix(vec3(.70,.55,.37),vec3(.70,.40,.34),inner);if(head>.5)c=mix(c,vec3(.58,.42,.27),smoothstep(.030,.012,length(p-vec3(sign(p.x)*.0405,.680,-.3565)))*.7);}
    else{vec3 blk=mix(vec3(.013,.012,.013),vec3(.038,.028,.022),g*f);float wh=max(max(chest,sock),max(low*step(p.z,-.02),tail*step(.50,p.z+w*.4)));wh=max(wh,body*smoothstep(-.205,-.225,p.z+w)*step(p.y,.60));if(head>.5)wh=max(smoothstep(.016,.010,ax+w*.15-smoothstep(-.36,-.40,p.z)*.05),smoothstep(-.395,-.41,p.z));c=mix(blk,vec3(.82,.79,.73),wh);if(ear>.5)c=blk;}
    if(head>.5){c=mix(c,vec3(.012,.010,.010),smoothstep(.0190,.0150,length(p-vec3(sign(p.x)*.0405,.680,-.3565)))*.9);c=mix(c,vec3(.020,.013,.012),smoothstep(.0035,.0015,abs(p.y-.6125-smoothstep(-.42,-.37,p.z)*.004))*step(p.z,-.365)*step(p.z,-.355)*.85);}
    c*=.62+.44*f+.30*g;c*=mix(1.,mix(.62,1.,smoothstep(.27,.40,p.y)),body);c*=mix(1.,mix(.60,1.,smoothstep(.02,.06,ax)),leg*smoothstep(.12,.34,p.y));}
  c*=1.+(1.-gloss)*.50*pow(1.-nv,3.);
  return vec4(c,gloss);}
float dogFur(vec3 p,vec2 part,vec4 a){float pt=floor(part.x+.5);float k=floor(a.x+.5);float l=0.;
  float eye=smoothstep(.017,.040,length(p-vec3(sign(p.x)*.0405,.680,-.3565)));
  if(pt==0.){l=.009+smoothstep(.40,.29,p.y)*.015+smoothstep(-.16,-.23,p.z)*.009;}
  else if(pt==1.){l=(.0024+smoothstep(-.43,-.31,p.z)*.0062)*eye;if(k==4.)l=max(l,(.006+.012*smoothstep(.635,.605,p.y))*eye*step(-.476,p.z));}
  else if(pt==2.){l=.0085;}
  else if(pt==3.){l=.027;}
  else if(pt==6.){l=.0026+smoothstep(.07,.30,p.y)*.0095;}
  else if(pt==10.){l=.0036;}
  return l*(k==0.?1.05:k==1.?.36:k==2.?.80:k==3.?1.0:k==4.?1.25:1.1);}
