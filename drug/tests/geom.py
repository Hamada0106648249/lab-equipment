# Measures the receptor and writes site/data/pocket.json. Everything here is measured from the file,
# except the membrane thickness, which was measured in an earlier session and is quoted from the brief.
import json, math
SRC='site/data/b1ar.pdb'; OFF=1000; BELT=31.5; PP=41.7     # hydrophobic belt and phosphate-to-phosphate, angstrom
AA={'ALA':'A','ARG':'R','ASN':'N','ASP':'D','CYS':'C','GLN':'Q','GLU':'E','GLY':'G','HIS':'H','ILE':'I','LEU':'L',
    'LYS':'K','MET':'M','PHE':'F','PRO':'P','SER':'S','THR':'T','TRP':'W','TYR':'Y','VAL':'V'}
prot=[];lig=[]
for l in open(SRC):
    if l[:6] in ('ATOM  ','HETATM'):
        a=dict(name=l[12:16].strip(),resn=l[17:20].strip(),resi=int(l[22:26])-OFF,
               x=float(l[30:38]),y=float(l[38:46]),z=float(l[46:54]))
        (lig if l[:6]=='HETATM' else prot).append(a)
ca={a['resi']:(a['x'],a['y'],a['z']) for a in prot if a['name']=='CA'}
res={a['resi']:a['resn'] for a in prot if a['name']=='CA'}
nums=sorted(ca); d=lambda p,q: math.dist(p,q)
h=set()
for i in nums:
    if i+4 in ca and i+3 in ca and 4.8<d(ca[i],ca[i+3])<6.5 and 5.6<d(ca[i],ca[i+4])<7.0: h.update(range(i,i+5))
runs=[];cur=[]
for i in nums:
    if i in h and (not cur or i==cur[-1]+1): cur.append(i)
    else:
        if len(cur)>=10: runs.append(cur)
        cur=[i] if i in h else []
if len(cur)>=10: runs.append(cur)
W=6; segs=[]
for r in runs:
    sg=[]
    for k,i in enumerate(r):
        j=r[min(k+W,len(r)-1)]
        sg.append(1 if ca[j][2]>ca[i][2]+0.6 else -1 if ca[j][2]<ca[i][2]-0.6 else 0)
    s=0
    while s<len(r):
        if sg[s]==0: s+=1; continue
        e=s
        while e+1<len(r) and sg[e+1] in (sg[s],0): e+=1
        segs.append(r[s:min(e+1+W,len(r))]); s=e+1
tm=sorted([[g[0],g[-1]] for g in segs if abs(ca[g[0]][2]-ca[g[-1]][2])>=20 and len(g)>=18])
for i in range(len(tm)-1):                                   # a residue belongs to one helix only
    if tm[i][1]>=tm[i+1][0]:
        m=(tm[i][1]+tm[i+1][0])//2; tm[i][1]=m; tm[i+1][0]=m+1
L=[a for a in lig if a['resn']=='CAU']
lc=[sum(a[k] for a in L)/len(L) for k in 'xyz']
near={}
for p in prot:
    dd=min(d((p['x'],p['y'],p['z']),(q['x'],q['y'],q['z'])) for q in L)
    if dd<4.5: near[p['resi']]=min(near.get(p['resi'],99),dd)
asp=[p for p in prot if p['resi']==138 and p['name'] in ('OD1','OD2')]
bridge=min(d((a['x'],a['y'],a['z']),(q['x'],q['y'],q['z'])) for a in asp for q in L if q['name'].startswith('N'))
extent=[[round(min(a[k] for a in prot),1),round(max(a[k] for a in prot),1)] for k in 'xyz']
out=dict(source='7BVQ, human beta1 adrenergic receptor with carazolol', offset=OFF,
    membrane=dict(midplane=0.0, belt=BELT, headToHead=PP),
    helices=[dict(n=i+1,a=a,b=b) for i,(a,b) in enumerate(tm)],
    pocket=dict(centre=[round(c,2) for c in lc], saltBridge=round(bridge,2),
        key=[138,228,229,232,363],
        residues=[dict(resi=k,resn=res[k],code=AA.get(res[k],'X'),d=round(v,2)) for k,v in sorted(near.items())]),
    asp138=dict(od=[round(sum(a[k] for a in asp)/len(asp),2) for k in 'xyz']),
    extent=extent)
json.dump(out,open('site/data/pocket.json','w'),indent=1)
print('%d helices %s'%(len(tm),' '.join(f'{a}-{b}' for a,b in tm)))
print('pocket %.2f A above midplane, %d contacts, salt bridge %.2f A'%(lc[2],len(near),bridge))
print('receptor extent x %s y %s z %s angstrom'%tuple(extent))
