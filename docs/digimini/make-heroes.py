# DigiMini: the Seven Sundays block and the Clubhouse corner as building facts (Street View May 2026, notes in dt_2nd_n-notes.md and dt_south-notes.md) -> heroes.json
import json
def win(type='fixed',n=3,w=1.2,h=1.8,sill=.9,frame='#26262a',**k):return dict(type=type,n=n,w=w,h=h,sill=sill,frame=frame,lintel=k.pop('lintel','none'),sillMat=k.pop('sillMat','none'),**k)
def sign(text,x,w,y,h,style='channel',font='sans',col='#f4f2ee',bg=None,lit=False):return dict(text=text,x=x,w=w,y=y,h=h,style=style,font=font,col=col,bg=bg,lit=lit)
def pier(w,mat,col):return dict(type='pier',w=w,mat=mat,col=col)
def shop(w,knee=.45,mull=2,frame='#1c1c1e',transom=False,**k):return dict(type='shop',w=w,knee=knee,mull=mull,transom=transom,frame=frame,**k)
def rec(w,depth=1.2,frame='#1c1c1e',door='glass',**k):return dict(type='recess',w=w,depth=depth,door=door,frame=frame,**k)
def band(y,h,out,mat,col):return dict(y=y,h=h,out=out,mat=mat,col=col)
def roof(parapet=.6,cornice='metalcap',col='#2c2b2a',units=('hvac','vent'),mat='gravel'):return dict(type='flat',mat=mat,parapet=parapet,cornice=cornice,corniceCol=col,units=list(units))
def face(dir,street,ground,upper=(),signs=(),awnings=(),extras=()):return dict(dir=dir,street=street,ground=ground,upper=list(upper),signs=list(signs),awnings=list(awnings),extras=list(extras))
def G(h,mat,col,*bays):return dict(h=h,mat=mat,col=col,bays=list(bays))
def U(storeys,h,mat,col,w,bands=(),piers=None):return dict(storeys=storeys,h=h,mat=mat,col=col,win=w,bands=list(bands),piers=piers)
def B(name,addr,storeys,height,wall,faces,r=None,notes=''):return dict(name=name,addr=addr,seen=True,storeys=storeys,height=height,roof=r or roof(),wall=dict(mat=wall[0],col=wall[1]),faces=faces,notes=notes)
A2='2nd Avenue South';A3='3rd Avenue South';S21='21st Street East';BK='#1c1c1e';AL='#a5a4a1'
o={}
CH='#4c493f'
o['w467673365']=B('Dominion Building (Seven Sundays)','249 2nd Ave S',2,6.6,('stucco','#6d675d'),[face('E',A2,
  G(4.1,'panel',CH,pier(.3,'panel',BK),shop(1.7,.4,1,BK,display=True),rec(1.7,.9,BK,'doors2'),shop(1.7,.4,1,BK,display=True),pier(.3,'panel',BK)),
  [U(1,2.5,'panel',CH,win('fixed',5,.75,.95,.3,BK,group=5),[band(1.5,.03,.01,'metal','#1a1916')])],
  [],extras=[])],
  roof(.35,'metalcap','#1f1e1b'),'cafe at 255 left, shop at 249 right')
o['w467673364']=B('Escape Manor','245 2nd Ave S',1,5.5,('brick','#5a4841'),[face('E',A2,
  G(2.9,'brick','#5a4841',dict(type='door',w=1.0,frame=BK),pier(.4,'brick','#5a4841'),rec(2.2,.8,BK),pier(.4,'brick','#5a4841'),dict(type='garage',w=2.6,frame=BK),pier(.7,'brick','#5a4841')),
  [U(1,2.6,'panel','#23272f',win('none',0,1,1))],[sign('ESCAPE MANOR',.5,5.2,4.1,.85,'board','serif','#c9a45c','#2e2620')],extras=['gooseneck_lamps'])],roof(.3,'metalcap','#1b1d22'))
BF='#a59983'
o['w467673363']=B('Royal Bank 1912 (243)','243 2nd Ave S',3,14,('brick_buff','#b59e85'),[face('E',A2,
  G(4.6,'stone',BF,dict(type='window',w=1.5,h=2.6,sill=1.2,mull=1,frame=BK),pier(1.2,'stone',BF),dict(type='window',w=1.5,h=2.6,sill=1.2,mull=1,frame=BK),pier(1.0,'stone',BF),dict(type='doors2',w=2.6,frame=BK),pier(1.0,'stone',BF),dict(type='window',w=1.5,h=2.6,sill=1.2,mull=1,frame=BK),pier(1.2,'stone',BF),dict(type='window',w=1.5,h=2.6,sill=1.2,mull=1,frame=BK)),
  [U(2,3.9,'stone',BF,win('sash',5,1.35,2.3,.8,BK,lintel='stone',sillMat='stone'),[band(0,.4,.18,'stone','#b3a78f'),band(7.5,.3,.12,'stone','#b3a78f')],dict(n=6,w=.9,out=.35,mat='stone',col='#ada18a'))])],
  roof(1.5,'dentil',BF),'fluted Ionic columns either side of the centre door, balustrade on top')
o['w467673362']=B('Coors Event Centre','241 2nd Ave S',1,7,('stucco','#4d4b4a'),[face('E',A2,
  G(3.6,'stucco','#3f3d3d',dict(type='blank',w=2.6),dict(type='window',w=1.6,h=1.8,sill=1.0,mull=1,frame='#e8e6e0'),pier(.6,'stucco','#3f3d3d'),rec(4.6,1.6,BK,'doors2'),pier(.6,'stucco','#3f3d3d'),dict(type='window',w=1.8,h=1.8,sill=.9,mull=1,frame=BK),dict(type='blank',w=2.4)),
  [U(1,3.4,'stucco','#4d4b4a',win('none',0,1,1),[band(2.6,.35,.22,'stucco','#5a5856')])],[sign('Coors',.5,3.2,5.6,.9,'channel','script','#c3202c'),sign('EVENT CENTRE',.5,4.6,4.5,.6,'channel','bold','#161616')])],roof(.4,'simple','#5a5856'))
o['w467673361']=B('Studio Hon / La Milanza','227 2nd Ave S',2,7,('stucco','#2b2b2c'),[face('E',A2,
  G(3.5,'stone_rough','#d8d4ca',dict(type='door',w=1.1,frame=BK),pier(.5,'stone_rough','#d8d4ca'),shop(2.4,.5,2,BK),rec(1.5,.9,BK),pier(.5,'stone_rough','#d8d4ca')),
  [U(1,3.5,'panel','#1f1f21',win('fixed',3,1.9,1.7,1.0,BK))],[sign('STUDIO HON TATTOOING COMPANY',.5,6.2,3.75,.38,'channel','sans','#efece4'),sign('La Milanza',.5,2.4,2.95,.34,'channel','script','#c9a45c')],extras=['gooseneck_lamps'])],roof(.4,'metalcap','#1a1a1c'))
o['w467673360']=B('Bon Temps Cafe','223 2nd Ave S',2,10,('brick','#6b4a3a'),[face('E',A2,
  G(4.2,'stone','#d6cbb2',shop(3.0,.5,2,BK),rec(1.7,1.0,BK),shop(3.0,.5,2,BK)),
  [U(1,5.8,'brick','#6d4b3b',win('arched',3,1.8,3.0,1.0,BK,lintel='arch',sillMat='stone'),[band(0,.35,.15,'stone','#d6cbb2')],dict(n=4,w=.7,out=.2,mat='stucco',col='#9a5a44'))],[sign('bon temps cafe',.5,4.6,3.8,.55,'board','serif','#f1ead8','#18181a')])],roof(.7,'bracket','#1b1a1a'))
o['w1449267337']=B('House of Braids and Flint','259 2nd Ave S',1,4.8,('brick','#7a4438'),[face('E',A2,
  G(4.6,'tile','#5b5756',dict(type='garage',w=2.4,mat='batten',col='#5d4a3c',frame='#e9e7e1'),pier(1.0,'batten','#5d4a3c'),pier(.5,'tile','#5b5756'),dict(type='door',w=1.1,frame='#e9e7e1'),shop(1.6,.8,1,'#e9e7e1'),pier(.6,'tile','#5b5756')),
  [],[sign('House of Braids',.74,2.6,4.2,.5,'box','serif','#1b1b1b','#f3f1ec')],extras=['planter'])],roof(.3,'metalcap','#3c3a39'),'open parking lot to the south')
o['w292387117']=B('250 2nd Ave S','250 2nd Ave S',2,8,('brick_buff','#b9a07c'),[face('W',A2,
  G(4.2,'concrete','#bdb5a5',*sum([[shop(2.5,.4,2,'#3a3a3c'),pier(.45,'concrete','#cfc8b9')] for _ in range(5)],[])),
  [U(1,3.8,'concrete','#b7a386',win('fixed',5,1.9,1.9,.9,'#2c2c2e',group=1),[band(-1.2,1.2,.45,'wood','#b98d5c'),band(2.9,.9,.45,'wood','#b98d5c')])])],roof(.4,'metalcap','#5a4a38'))
o['w469326865']=B('National Bank','244 2nd Ave S',1,5.9,('stucco','#3a4350'),[face('W',A2,
  G(3.6,'tile','#22304a',pier(.5,'tile','#22304a'),shop(4.6,.4,4,AL),rec(2.2,1.0,AL,'doors2'),shop(4.6,.4,4,AL),pier(2.6,'tile','#22304a')),
  [U(1,2.3,'tile','#22304a',win('none',0,1,1))],[sign('NATIONAL BANK',.42,6.0,4.3,.6,'board','bold','#f3f3f3','#141416')],[dict(x=.38,w=5.5,y=3.5,h=.9,out=1.2,shape='slope',col='#6d7074',text='')])],roof(.3,'metalcap',AL))
o['w469326864']=B('Blue building','242 2nd Ave S',2,7.7,('stucco','#6f9fbd'),[face('W',A2,
  G(3.6,'stucco','#7fb0cf',shop(2.4,.6,2,'#e9ecee'),rec(1.3,.8,'#e9ecee'),shop(1.9,.6,1,'#e9ecee')),
  [U(1,3.9,'brick','#7fb0cf',win('arched',2,1.5,2.0,.9,'#eef1f2',lintel='arch',sillMat='stone'))])],roof(.5,'simple','#5d8dac'))
o['w469326863']=B('St. Tropez Bistro','238 2nd Ave S',2,8.6,('brick','#a3603f'),[face('W',A2,
  G(3.7,'wood','#e4d9b8',shop(2.9,.6,3,'#e4c65a'),rec(1.3,.9,'#e4c65a'),shop(2.4,.6,2,'#e4c65a')),
  [U(1,4.2,'brick','#a8623f',win('sash',3,1.1,1.9,.9,'#efe7cf',lintel='stone',sillMat='stone'))],[sign('St. Tropez Bistro',.5,4.2,3.4,.4,'awning','script','#f3e7c8')],[dict(x=.5,w=6.6,y=3.3,h=1.0,out=1.2,shape='slope',col='#6d1f28',text='')])],roof(.6,'bracket','#d9cfa8'))
o['w469326862']=B("O'Shea's Irish Pub and SULU",'222 2nd Ave S',1,5.2,('brick','#5d4236'),[face('W',A2,
  G(4.0,'brick','#5d4236',pier(.7,'brick','#5d4236'),shop(3.6,.7,3,BK),rec(1.8,1.2,BK),pier(.7,'brick','#5d4236'),shop(3.6,.7,3,BK),rec(1.6,1.0,BK),pier(.7,'brick','#5d4236')),
  [U(1,1.2,'panel','#2a2523',win('none',0,1,1))],[sign("O'SHEA'S IRISH PUB",.32,5.2,4.45,.6,'board','serif','#e7c777','#5a1b1c'),sign('SULU',.82,2.0,4.45,.7,'board','bold','#f4efe6','#b1262b')],extras=['pergola','planter'])],roof(1.1,'metalcap','#26221f',('vent',)),'roof deck with timber pergola and glass rail')
# ---- Clubhouse corner
ST='#b3a792';BR='#705a4c';DB='#2b2523';KN='#19181a'
def av(n,first,entry):
  b=[]
  for i in range(n):b+=[pier(.7,'stone',ST)]+(first[i] if i<len(first) else [shop(2.9,.7,3,DB)])
  return b+[pier(.7,'stone',ST)]
uppA=lambda n:U(3,3.75,'brick',BR,win('sash',n,1.25,2.1,.85,DB,group=2,lintel='stone',sillMat='stone',spandrel=dict(h=.9,mat='stone',col='#b39c78')),[band(0,.35,.16,'stone','#b1a590')],dict(n=n//2+1,w=.9,out=.18,mat='brick',col=BR))
mez=dict(storeys=1,h=2.6,mat='stone',col=ST,win=win('fixed',9,1.0,1.2,.6,BK,group=3),bands=[],piers=None)
o['w427624847']=B('Avenue Building (The Clubhouse)','200 3rd Ave S',5,19.5,('brick',BR),[
  face('N',S21,G(4.4,'stone',ST,pier(.8,'stone',ST),shop(3.6,.7,3,DB),pier(.7,'stone',ST),shop(1.8,.7,2,DB),dict(type='door',w=1.2,frame=DB),pier(.7,'stone',ST),shop(4.0,.75,4,DB,display=True),pier(.6,'tile',KN),rec(2.6,1.0,DB,'doors2',soffit='wood'),pier(.6,'tile',KN),shop(5.4,.75,6,DB,display=True),pier(1.0,'stone',ST)),
    [dict(mez,win=win('fixed',7,1.0,1.2,.6,BK,group=1)),uppA(12)],[sign('CLUBHOUSE',.70,1.7,3.05,.24,'channel','serif','#2f5a43'),sign('200 Third',.70,.8,3.6,.18,'channel','sans','#efece4')]),
  face('W',A3,G(4.4,'stone',ST,pier(1.0,'stone',ST),shop(4.6,.75,5,DB,display=True),pier(.6,'stone',ST),shop(3.2,.7,3,DB),rec(1.7,1.1,DB),pier(.7,'stone',ST),shop(3.4,.7,3,DB),dict(type='door',w=1.2,frame=DB),pier(.7,'stone',ST),shop(3.4,.7,3,DB),dict(type='door',w=1.2,frame=DB),pier(.7,'stone',ST),shop(3.2,.7,3,DB),pier(1.2,'stone','#b8ad99'),rec(3.4,1.2,BK,'doors2'),pier(1.4,'stone','#b8ad99')),
    [dict(mez,win=win('fixed',21,.85,1.2,.6,BK,group=3)),uppA(20)],[sign('THE MIDNIGHT OIL',.26,3.0,3.95,.42,'channel','script','#1a1a1a'),sign('AVENUE BUILDING',.93,3.2,4.1,.28,'channel','serif','#2d2a26')])],
  roof(1.6,'metalcap','#5c5148'),'corner unit at 21st is the Clubhouse; its door is on 21st, second bay from the corner')
BB='#b79a73'
o['w467674290']=B('Birks Building','165 3rd Ave S',4,16.5,('brick_buff',BB),[
  face('S',S21,G(4.4,'panel',KN,pier(.4,'panel',KN),shop(4.2,.5,3,BK),rec(1.8,1.0,BK),shop(4.2,.5,3,BK),pier(.5,'panel',KN),shop(4.0,.5,3,BK),rec(1.8,1.0,BK),shop(3.6,.5,3,BK),pier(.4,'panel',KN)),
    [U(3,3.85,'brick_buff',BB,win('sash',7,1.25,2.0,.85,BK,lintel='none',sillMat='stone'),[band(0,.5,.12,'stone','#a8957a')])],[sign('THIRTEEN PIES',.94,1.0,9.5,5.0,'blade','condensed','#161616','#f2efe8')],[dict(x=.5,w=18,y=3.4,h=.3,out=1.5,shape='flat',col='#ece8dd',text='')]),
  face('E',A3,G(4.4,'stone','#a8957a',pier(.6,'stone','#a8957a'),shop(4.4,.6,3,BK,transom=True),pier(.6,'stone','#a8957a'),shop(4.0,.6,3,BK,transom=True),rec(2.0,1.0,BK,'doors2'),pier(.6,'stone','#a8957a'),shop(4.4,.6,3,BK,transom=True),pier(.6,'stone','#a8957a'),shop(4.4,.6,3,BK,transom=True),dict(type='door',w=1.2,frame=BK),pier(.6,'stone','#a8957a')),
    [U(3,3.85,'brick_buff',BB,win('sash',13,1.25,2.0,.85,BK,sillMat='stone'),[band(0,.5,.12,'stone','#a8957a')])])],roof(1.0,'stepped','#a8957a'))
SB='#b0885a';TP='#5a4d44'
o['w467661659']=B('Hotel Senator','243 21st St E',3,12,('brick_smooth',TP),[
  face('N',S21,G(4.0,'brick_buff',SB,pier(.7,'brick_buff',SB),dict(type='window',w=2.6,h=2.2,sill=.9,mull=3,frame='#3b2a20'),pier(.9,'brick_buff',SB),dict(type='window',w=2.6,h=2.2,sill=.9,mull=3,frame='#3b2a20'),pier(.9,'brick_buff',SB),rec(3.0,1.4,'#3b2a20','doors2'),pier(.9,'brick_buff',SB),dict(type='window',w=2.4,h=2.2,sill=.9,mull=3,frame='#3b2a20')),
    [U(2,3.7,'brick_smooth',TP,win('sash',8,1.1,1.9,.85,'#e6dcc2',lintel='stone',sillMat='stone'),[band(0,.3,.14,'stone','#8d7a63')])],[sign('HOTEL SENATOR',.66,4.6,4.2,.4,'board','serif','#2a211b','#b99a6e'),sign('HOTEL SENATOR EST. 1908',.95,1.0,8.4,4.6,'blade','serif','#f3efe6','#161616')],extras=['flagpole']),
  face('E',A3,G(4.0,'brick_buff',SB,*sum([[pier(.9,'brick_buff',SB),dict(type='window',w=2.8,h=2.2,sill=.9,mull=3,frame='#3b2a20')] for _ in range(4)],[]),pier(.9,'brick_buff',SB),rec(1.8,1.0,'#3b2a20'),*sum([[pier(.9,'brick_buff',SB),dict(type='window',w=2.8,h=2.2,sill=.9,mull=3,frame='#3b2a20')] for _ in range(3)],[])),
    [U(1,3.7,'brick_smooth',TP,win('sash',12,1.1,1.8,.9,'#e6dcc2',lintel='stone',sillMat='stone'),[band(0,.3,.14,'stone','#8d7a63')]),U(1,3.7,'brick_smooth',TP,win('arched',12,1.1,2.0,.8,'#e6dcc2',lintel='arch',sillMat='stone'))],[sign("WINSTON'S",.4,3.4,3.7,.42,'board','serif','#e9d9a8','#23180f')])],roof(.9,'bracket','#2a221d'))
TS='#b8a27d';BG='#28383b'
eat=lambda n:[U(1,4.2,'stone',TS,win('arched',n,1.5,2.7,.8,'#3a3a38',group=3,lintel='arch',sillMat='stone'),[band(0,.35,.18,'stone',TS)],None),U(1,3.4,'stone',TS,win('sash',n,1.4,1.9,.8,'#3a3a38',group=3,sillMat='stone'),[band(0,.4,.22,'stone',TS)])]
o['w292386352']=B("Eaton's Building (Board of Education)",'310 21st St E',3,13.0,('stone',TS),[
  face('S',S21,G(5.0,'stone',TS,*sum([[pier(1.2,'stone',TS),shop(5.0,.7,4,BG,transom=True)] for _ in range(4)],[]),pier(1.2,'stone',TS),rec(3.6,1.4,BG,'doors2'),*sum([[pier(1.2,'stone',TS),shop(5.0,.7,4,BG,transom=True)] for _ in range(4)],[]),pier(1.2,'stone',TS)),eat(27),[sign('SASKATOON BOARD OF EDUCATION',.5,16,4.75,.55,'channel','serif','#23211d')]),
  face('W',A3,G(5.0,'stone',TS,*sum([[pier(1.2,'stone',TS),shop(5.0,.7,4,BG,transom=True)] for _ in range(3)],[]),pier(1.2,'stone',TS),rec(3.4,1.4,BG,'doors2'),*sum([[pier(1.2,'stone',TS),shop(5.0,.7,4,BG,transom=True)] for _ in range(3)],[]),pier(1.2,'stone',TS)),eat(18),[sign('SASKATOON BOARD OF EDUCATION',.5,14,4.75,.55,'channel','serif','#23211d')],extras=['flagpole'])],roof(1.0,'dentil',TS))
def walkup(name,addr,h,col,corn,cc,dirs,sg):
  return B(name,addr,6,h,('brick',col),[face('E',A3,G(4.2,'stone','#b7a88e',pier(.7,'stone','#b7a88e'),shop(3.4,.6,3,BK),rec(1.8,1.2,BK,'doors2'),shop(3.4,.6,3,BK),pier(.7,'stone','#b7a88e')),[U(5,3.25,'brick',col,win('sash',4,1.2,1.8,.8,'#e8e2d2',lintel='stone',sillMat='stone'),[band(0,.35,.16,'stone','#b7a88e')])],[sg],[dict(x=.5,w=8,y=3.4,h=.9,out=1.1,shape='slope',col='#6a6c6e',text='')])],roof(1.2,corn,cc))
o['w1396028770']=walkup('Glengarry Building','245 3rd Ave S',20.7,'#8f5f42','bracket','#6d4a36','E',sign('GLENGARRY BUILDING',.5,6.0,4.2,.4,'channel','serif','#262019'))
o['w467661661']=walkup('Connaught Block','255 3rd Ave S',20.7,'#5c4234','bracket','#ddd6c6','E',sign('CONNAUGHT',.5,4.2,4.2,.4,'channel','serif','#ece4d2'))
TB='#8a6845'
o['w467662737']=B('Travellers Block','220 3rd Ave S',2,7.7,('brick_buff',TB),[face('W',A3,
  G(3.9,'stone_rough','#8f857a',*sum([[pier(1.0,'stone_rough','#8f857a'),shop(3.9,.6,3,BK),dict(type='door',w=1.1,frame=BK)] for _ in range(6)],[]),pier(1.0,'stone_rough','#8f857a')),
  [U(1,3.8,'brick_buff',TB,win('sash',12,1.3,1.9,.85,BK,group=2,sillMat='stone'),[band(0,.4,.14,'metal','#1f1e1d'),band(3.3,.4,.14,'metal','#1f1e1d')])],[sign('THE GALLERY',.2,3.0,3.55,.38,'channel','sans','#f0ede6')])],roof(.5,'metalcap','#1f1e1d'))
json.dump(o,open(__file__.replace('make-heroes.py','heroes.json'),'w'),separators=(',',':'));print(len(o),'buildings')
