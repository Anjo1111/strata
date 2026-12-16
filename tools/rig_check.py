import sys, json, os
from PIL import Image
rig=json.load(open(sys.argv[1])); partsdir=sys.argv[2]; posesdir=sys.argv[3]; key=sys.argv[4]; out=sys.argv[5]
S=2.0
names=sys.argv[6].split(',')
row=[]
for pn in names:
    can=Image.new('RGBA',(192,256),(0,0,0,0))
    for it in rig['poses'][pn]:
        p=it['p']
        if p=='shadow': continue
        im=Image.open(os.path.join(partsdir,p+'.png')).convert('RGBA')
        bx,by=rig['box'][p][0],rig['box'][p][1]
        a,b,c,d,e,f=it['m']
        # local point L = (bx + u/S, by + v/S); world W = M*L ; HD = S*W
        # HD = S*(a*(bx+u/S)+c*(by+v/S)+e) => HDx = a*u + c*v + S*(a*bx+c*by+e)
        A,B,C,D=a,b,c,d; E=S*(a*bx+c*by+e); F=S*(b*bx+d*by+f)
        det=A*D-B*C; ia,ib,ic,id_=D/det,-B/det,-C/det,A/det
        ie=-(ia*E+ic*F); iff=-(ib*E+id_*F)
        t=im.transform((192,256),Image.AFFINE,(ia,ic,ie,ib,id_,iff),resample=Image.BICUBIC)
        can=Image.alpha_composite(can,t)
    ref=Image.open(os.path.join(posesdir,f'character_{key}_{pn}.png')).convert('RGBA')
    pair=Image.new('RGBA',(384,256),(230,230,230,255)); pair.alpha_composite(ref,(0,0)); pair.alpha_composite(can,(192,0))
    row.append(pair)
W=Image.new('RGBA',(384*len(row)//2 if len(row)>1 else 384, 256*((len(row)+1)//2)),(230,230,230,255))
for i,p in enumerate(row): W.alpha_composite(p,((i%2)*384,(i//2)*256))
W.save(out)
