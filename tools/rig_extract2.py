# Extract Kenney toon pose rigs (part transforms + local bboxes) from the vector source. Data only.
import sys, re, json, xml.etree.ElementTree as ET
svgf, outf, xmlf = sys.argv[1], sys.argv[2], sys.argv[3]
SV='{http://www.w3.org/2000/svg}'; XL='{http://www.w3.org/1999/xlink}href'
root=ET.parse(svgf).getroot()
def pm(t):
    m=re.search(r'matrix\(([^)]*)\)',t or '')
    return [float(x) for x in re.split(r'[ ,]+',m.group(1).strip()) if x] if m else [1,0,0,1,0,0]
def mul(A,B):
    a,b,c,d,e,f=A; A2,B2,C2,D2,E2,F2=B
    return [a*A2+c*B2, b*A2+d*B2, a*C2+c*D2, b*C2+d*D2, a*E2+c*F2+e, b*E2+d*F2+f]
def app(M,x,y): a,b,c,d,e,f=M; return a*x+c*y+e, b*x+d*y+f
defs={}
for d in root.iter(SV+'defs'):
    for g in d:
        if g.get('id'): defs[g.get('id')]=g
def pathpts(dstr):
    toks=re.findall(r'[MLQZ]|-?\d*\.?\d+',dstr); pts=[]; i=0; cmd=None; cur=(0,0)
    while i<len(toks):
        t=toks[i]
        if t in 'MLQZ': cmd=t; i+=1; continue
        if cmd in ('M','L'): cur=(float(toks[i]),float(toks[i+1])); pts.append(cur); i+=2
        elif cmd=='Q':
            cx,cy,x,y=map(float,toks[i:i+4]); x0,y0=cur
            for s in range(1,9):
                u=s/8; pts.append(((1-u)**2*x0+2*(1-u)*u*cx+u*u*x,(1-u)**2*y0+2*(1-u)*u*cy+u*u*y))
            cur=(x,y); i+=4
        else: i+=1
    return pts
def sym_pts(sid,M,out):
    g=defs.get(sid)
    if g is None: return
    M=mul(M,pm(g.get('transform')))
    for node in g.iter():
        if node.tag==SV+'path':
            for x,y in pathpts(node.get('d','')): out.append(app(M,x,y))
def walk(el,M,out,names):
    for ch in el:
        if ch.tag==SV+'g': walk(ch,mul(M,pm(ch.get('transform'))),out,names)
        elif ch.tag==SV+'use':
            sid=ch.get(XL,'')[1:]; names.add(sid.split('_0_')[0]); sym_pts(sid,mul(M,pm(ch.get('transform'))),out)
poses_g=[g for g in root.iter(SV+'g') if g.get('id')=='poses'][0]
P0=pm(poses_g.get('transform'))
xy={}
for l in open(xmlf).read().split('<SubTexture')[1:]:
    nm=re.search(r'name="([^"]+)"',l).group(1); x=int(re.search(r' x="(\d+)"',l).group(1)); y=int(re.search(r' y="(\d+)"',l).group(1)); xy[(x//96,y//128)]=nm
box={}; poses={}
for ch in poses_g:
    if ch.tag!=SV+'g': continue
    M=mul(P0,pm(ch.get('transform'))); pts=[]; names=set()
    walk(ch,[1,0,0,1,0,0],pts,names)
    if not names: continue
    name=sorted(names)[0]
    if pts and name not in box:
        xs=[p[0] for p in pts]; ys=[p[1] for p in pts]; box[name]=[min(xs),min(ys),max(xs),max(ys)]
    cx,cy=int(M[4]//96),int(M[5]//128); pn=xy.get((cx,cy),'?')
    poses.setdefault(pn,[]).append({'p':name,'m':[round(M[0],5),round(M[1],5),round(M[2],5),round(M[3],5),round(M[4]-cx*96,3),round(M[5]-cy*128,3)]})
json.dump({'box':{k:[round(v,3) for v in b] for k,b in box.items()},'poses':poses},open(outf,'w'))
print({k:[round(v,2) for v in b]+[round(b[2]-b[0],1),round(b[3]-b[1],1)] for k,b in box.items()})
