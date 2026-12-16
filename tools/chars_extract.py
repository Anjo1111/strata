# Flatten Kenney Toon Characters (CC0) vector parts + pose rigs into compact JS data. Data only.
import sys, re, json, xml.etree.ElementTree as ET
SV='{http://www.w3.org/2000/svg}'; XL='{http://www.w3.org/1999/xlink}href'
base=sys.argv[1]; out=sys.argv[2]
CHARS=[('Male person','malePerson'),('Female person','femalePerson'),('Male adventurer','maleAdventurer'),('Female adventurer','femaleAdventurer'),('Robot','robot')]
PARTS=['Symbol_1','leg','legBend','arm','body','hand','head','headFocus','headShock','shadow']
POSES=['idle','walk0','walk1','walk2','walk3','walk4','walk5','walk6','walk7','run0','run1','run2','attack0','attack1','attack2','hold','drag','shove','shoveBack','interact','switch0','switch1','cheer0','cheer1','talk','think','show','hurt','duck','down','wide','behindBack','side']
def pm(t):
    m=re.search(r'matrix\(([^)]*)\)',t or '')
    return [float(x) for x in re.split(r'[ ,]+',m.group(1).strip()) if x] if m else [1,0,0,1,0,0]
def mul(A,B):
    a,b,c,d,e,f=A; A2,B2,C2,D2,E2,F2=B
    return [a*A2+c*B2, b*A2+d*B2, a*C2+c*D2, b*C2+d*D2, a*E2+c*F2+e, b*E2+d*F2+f]
def app(M,x,y): a,b,c,d,e,f=M; return a*x+c*y+e, b*x+d*y+f
def fnum(v):
    s=f'{v:.1f}'.rstrip('0').rstrip('.')
    return '0' if s in('-0','') else s
def tpath(dstr,M):
    toks=re.findall(r'[MLQZ]|-?\d*\.?\d+',dstr); outp=[]; i=0; cmd=None; last=None
    while i<len(toks):
        t=toks[i]
        if t in 'MLQZ':
            cmd=t; i+=1
            if t=='Z': outp.append('Z'); last='Z'
            continue
        n=2 if cmd in('M','L') else 4
        vals=list(map(float,toks[i:i+n])); i+=n
        pts=[app(M,vals[j],vals[j+1]) for j in range(0,n,2)]
        c=cmd if cmd!=last else ''
        outp.append(c+' '.join(fnum(p[0])+' '+fnum(p[1]) for p in pts)); last=cmd
    return ' '.join(outp).replace(' Z','Z')
res={'chars':{},'rig':None,'parts':PARTS,'poses':POSES}
for folder,key in CHARS:
    root=ET.parse(f'{base}/{folder}/Vector/character_{key}.svg').getroot()
    defs={}
    for d in root.iter(SV+'defs'):
        for g in d:
            if g.get('id'): defs[g.get('id')]=g
    pal=[]; parts={}
    def colidx(c):
        c=c.upper()
        if c not in pal: pal.append(c)
        return pal.index(c)
    def sym(sid,M,acc):
        g=defs.get(sid)
        if g is None: return
        M=mul(M,pm(g.get('transform')))
        for node in g.iter():
            if node.tag==SV+'path':
                f=node.get('fill','')
                if f.startswith('url'): acc.append(['G',tpath(node.get('d',''),M)]); continue
                acc.append([colidx(f),tpath(node.get('d',''),M)])
    def walk(el,M,acc,names):
        for ch in el:
            if ch.tag==SV+'g': walk(ch,mul(M,pm(ch.get('transform'))),acc,names)
            elif ch.tag==SV+'use':
                sid=ch.get(XL,'')[1:]; names.add(sid.split('_0_')[0]); sym(sid,mul(M,pm(ch.get('transform'))),acc)
    poses_g=[g for g in root.iter(SV+'g') if g.get('id')=='poses'][0]
    P0=pm(poses_g.get('transform'))
    xy={}
    for l in open(f'{base}/{folder}/Tilesheet/character_{key}_sheet.xml').read().split('<SubTexture')[1:]:
        nm=re.search(r'name="([^"]+)"',l).group(1); x=int(re.search(r' x="(\d+)"',l).group(1)); y=int(re.search(r' y="(\d+)"',l).group(1)); xy[(x//96,y//128)]=nm
    rig={}
    for ch in poses_g:
        if ch.tag!=SV+'g': continue
        M=mul(P0,pm(ch.get('transform'))); acc=[]; names=set()
        walk(ch,[1,0,0,1,0,0],acc,names)
        if not names: continue
        name=sorted(names)[0]
        if name in PARTS and name not in parts and name!='shadow': parts[name]=acc
        cx,cy=int(M[4]//96),int(M[5]//128); pn=xy.get((cx,cy),'?')
        if pn in POSES and name in PARTS:
            rig.setdefault(pn,[]).append([PARTS.index(name)]+[round(v,4) for v in M[:4]]+[round(M[4]-cx*96,2),round(M[5]-cy*128,2)])
    res['chars'][key]={'pal':pal,'parts':parts}
    if key=='femalePerson': res['rig']=rig
js='// Kenney Toon Characters 1 (CC0, www.kenney.nl): vector parts and pose rigs, flattened for canvas\nconst TOON='+json.dumps(res,separators=(',',':'))+';\n'
open(out,'w').write(js)
print(len(js), {k:(len(v['pal']),sum(len(p[1]) for pa in v['parts'].values() for p in pa)) for k,v in res['chars'].items()}, len(res['rig']))
for k,v in res['chars'].items(): print(k, v['pal'], sorted(v['parts'].keys()))
