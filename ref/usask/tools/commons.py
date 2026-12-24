# Lists openly licensed Wikimedia Commons photos of the campus (name, credit, licence, place). Downloads no pictures.
import json,urllib.parse,urllib.request,urllib.error,time,re,collections
def api(**k):
  k.update(format='json',action='query',formatversion=2,prop='imageinfo|coordinates',colimit=50,iiprop='extmetadata|size|url',iiextmetadatafilter='LicenseShortName|Artist|DateTimeOriginal');time.sleep(3)
  try:return json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(k),headers={'User-Agent':'asset-fetch/1.0'}),timeout=30)).get('query',{}).get('pages',[])
  except urllib.error.HTTPError as e:print('HTTP',e.code,'retry-after',e.headers.get('Retry-After'),flush=True);time.sleep(8);return []
P={}
def take(L,src):
  for p in L:
    if not p.get('imageinfo') or not re.search(r'\.(jpe?g|png|tiff?)$',p['title'],re.I):continue
    ii=p['imageinfo'][0];m=ii.get('extmetadata',{});tx=lambda k:re.sub('<[^>]+>|\\s+',' ',str(m.get(k,{}).get('value',''))).strip();c=(p.get('coordinates') or [{}])[0]
    P.setdefault(p['title'],dict(title=p['title'][5:],src=src,at=[round((c['lon']+106.662)*68340),round((52.13-c['lat'])*111320)] if c else None,lic=tx('LicenseShortName'),credit=tx('Artist')[:60],date=tx('DateTimeOriginal')[:10],w=ii['width'],h=ii['height'],page=ii['descriptionurl']))
for c in('University of Saskatchewan','Buildings of the University of Saskatchewan','College Building (University of Saskatchewan)','University of Saskatchewan campus','Griffiths Stadium'):take(api(generator='categorymembers',gcmtitle='Category:'+c,gcmtype='file',gcmlimit=50),c);print(c,len(P),flush=True)
for la,lo in((52.1325,-106.6335),(52.1300,-106.6420),(52.1345,-106.6260),(52.1260,-106.6320),(52.1230,-106.6400)):take(api(generator='geosearch',ggscoord=f'{la}|{lo}',ggsradius=500,ggsnamespace=6,ggslimit=50),'near');print('near',la,lo,len(P),flush=True)
for q in('"University of Saskatchewan" building','"Place Riel"','"University of Saskatchewan" library interior','"University of Saskatchewan" residence hall'):take(api(generator='search',gsrsearch=q,gsrnamespace=6,gsrlimit=50),'search');print(q,len(P),flush=True)
out=sorted(P.values(),key=lambda o:o['title']);json.dump(out,open('ref/usask/commons_photos.json','w'),indent=0,ensure_ascii=False)
print(collections.Counter(o['lic'] for o in out))
for o in out:print(o['title'][:62],'|',o['lic'],'|',o['w'],'|',o['date'][:4],'|',o['at'])
