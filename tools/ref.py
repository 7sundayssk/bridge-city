import json,urllib.request,urllib.parse,concurrent.futures as cf,re,time
Q={'bess':'Delta Bessborough Saskatoon','midtown':'Midtown Plaza Saskatoon','remai':'Remai Modern Saskatoon','univbridge':'University Bridge Saskatoon','broadway':'Broadway Bridge Saskatoon','traffic':'Traffic Bridge Saskatoon','cityhall':'Saskatoon City Hall','sturdy':'Sturdy Stone Building Saskatoon','knox':'Knox United Church Saskatoon','stjohns':"St. John's Cathedral Saskatoon",'vimy':'Vimy Memorial Saskatoon Kiwanis Park','canada':'Canada Building Saskatoon','downtown':'downtown Saskatoon street 2nd Avenue','skyline':'Saskatoon skyline river','mendel':'Mendel Art Gallery Saskatoon','cityhosp':'Saskatoon City Hospital','citypark':'City Park Saskatoon neighbourhood','third':'Third Avenue United Church Saskatoon','riverlanding':'River Landing Saskatoon Nutrien Tower','bus':'Saskatoon Transit bus','cpr':'CPR Bridge Saskatoon','senator':'Hotel Senator Saskatoon'}
def api(p):
  u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p)
  return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'reference-fetch/1.0'}),timeout=30))
def go(kv):
  import os
  k,q=kv;out=[]
  if os.path.exists(k+'_0.jpg'):return k+' have'
  time.sleep(6)
  try:
    d=api(dict(action='query',format='json',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=4,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=960))
    for i,p in enumerate(sorted(d.get('query',{}).get('pages',{}).values(),key=lambda p:p['index'])[:3]):
      ii=p['imageinfo'][0]
      for a in range(2):
        try:
          time.sleep(4);b=urllib.request.urlopen(urllib.request.Request(ii['thumburl'],headers={'User-Agent':'reference-fetch/1.0'}),timeout=40).read();open(f'{k}_{i}.jpg','wb').write(b);out.append(f"{k}_{i} {p['title']} {len(b)//1024}K");break
        except Exception as e:
          time.sleep(2+a*2)
      else: out.append(f'{k}_{i} failed')
  except Exception as e: out.append(f'{k} {e}')
  return '\n'.join(out)
with cf.ThreadPoolExecutor(1) as ex:
  for r in ex.map(go,Q.items()):print(r,flush=True)
