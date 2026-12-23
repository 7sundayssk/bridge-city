# DigiMini's small edits to files the other chat owns, re-applied after every sync. Prints what did not fit any more.
import sys,re,os
T=sys.argv[1]
def sub(path,old,new,why):
    p=os.path.join(T,path)
    try:s=open(p).read()
    except OSError:print('NO FILE',path);return
    if new in s:return
    if old not in s:print('DOES NOT FIT',path,why);return
    open(p,'w').write(s.replace(old,new,1));print('ok',why)
# downtown paving stops at Spadina Crescent; the riverbank is grass (Street View). CORE itself stays: relief and streets use it.
sub('src/world/world.js',"[-250,770],[-420,800],[-480,600],[-420,300]];","[-250,770],[-420,800],[-480,600],[-420,300]];\n// what is paved wall to wall: the same outline, but its river side follows the walk along Spadina Crescent East\nexport const PAVED=[[-385,-60],[-60,-255],[330,-215],[698,-172],[675,-126],[603,-38],[522,40],[420,131],[371,187],[281,302],[233,376],[198,398],[181,420],[178,446],[188,482],[167,560],[60,640],[-60,700],[-250,770],[-420,800],[-480,600],[-420,300]];",'paved outline')
sub('src/world/world.js',"return inRing(x,z,CORE)?'sidewalk':'grass'","return inRing(x,z,PAVED)?'sidewalk':'grass'",'surfaceAt uses it')
g=open(os.path.join(T,'src/g2/ground-bake.js')).read()
m=re.search(r"import \{([^}]*)\bCORE\b([^}]*)\} from '([^']*world\.js)'",g)
if m and 'PAVED as CORE' not in g:open(os.path.join(T,'src/g2/ground-bake.js'),'w').write(g.replace(m.group(0),"import {%sPAVED as CORE%s} from '%s'"%m.groups(),1));print('ok ground paint uses it')
elif not m and 'PAVED as CORE' not in g:print('DOES NOT FIT ground-bake.js import')
