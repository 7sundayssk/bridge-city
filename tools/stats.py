import json,collections
for n in('bld','roads','land','nodes','poi'):
  try:d=json.load(open(n+'.json'))['elements']
  except Exception as e:print(n,e);continue
  c=collections.Counter()
  for e in d:
    t=e.get('tags',{})
    for k in('building','highway','leisure','natural','landuse','amenity','railway'):
      if k in t:c[k+'='+t[k]]+=1
  print(n,len(d),c.most_common(30))
  if n=='bld':print('height',sum('height' in e['tags'] for e in d),'levels',sum('building:levels' in e['tags'] for e in d))
