# Kenney Background Elements Redux (CC0): pick, downscale, embed as data URIs. Data only.
import sys, os, io, base64, json
from PIL import Image
d=sys.argv[1]; out=sys.argv[2]
names=['cloud1','cloud2','cloud3','cloud4','sun','moon','moonFull','tree','treePine','treeLong','treeOrange','treePineOrange','treeSnow','treePineSnow','treeFrozen','treePalm','treeDead','cactus1','cactus2','bush1','bush2','bushAlt1','bushAlt2','bushOrange1','bushOrange2','houseAlt1','house2','houseSmall1','fence','mountains','hills','hillsLarge']
res={}; total=0
for n in names:
    p=os.path.join(d,'PNG','Retina',n+'.png')
    if not os.path.exists(p): p=os.path.join(d,'Backgrounds','Elements',n+'.png')
    im=Image.open(p); data=open(p,'rb').read(); total+=len(data)
    res[n]=[im.width,im.height,'data:image/png;base64,'+base64.b64encode(data).decode()]
open(out,'w').write('// Kenney Background Elements Redux (CC0, www.kenney.nl), retina PNGs as published\nconst BGIMG='+json.dumps(res,separators=(',',':'))+';\n')
print(len(names),'images',total,'bytes png')
