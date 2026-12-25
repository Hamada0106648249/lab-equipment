# Writes everything the headset needs into one compressed file: the fixed room, all moving parts, the tools, positions, reflections.
# export.py [folder with the light computation]
import sys, os, json, gzip, pickle, struct, math, numpy as np
sys.path.insert(0,'/home/claude/lab3d/bl'); from geo import merge
from PIL import Image
ROOT='/home/claude/lab3d/'; IN=sys.argv[1] if len(sys.argv)>1 else ROOT+'f4/'; S=pickle.load(open(IN+'parts.pkl','rb')); D=pickle.load(open(IN+'parts2.pkl','rb')); META=S.pop('meta')
ROUGH=dict(matte=.85,cloth=.95,satin=.4,gloss=.1,metal=.3,chrome=.06,wall=.92,floor=.3,ceiling=.95,wood=.42,bench=.28,posters=.45,labels=.4)
# "pack" holds everything without a picture: plain surfaces and metal are drawn in one go
CLS={**{k:'pack' for k in ('matte','cloth','satin','gloss','wall','metal','chrome')},'lamp':'glow','lampbar':'glow','glow':'glow','glowlabel':'glow'}
DYN={**{k:'solid' for k in ('matte','cloth','satin','gloss','wall')},'metal':'metal','chrome':'metal','lamp':'glow','lampbar':'glow','glow':'glow','dglass':'glass','smoke':'smoke'}
WHITE=(1900.5/2048,1960.5/2048)                      # a white spot of the label sheet
buf=bytearray()
def put(a):
    while len(buf)%4: buf.append(0)
    o=len(buf); buf.extend(a.tobytes()); return o
def d16(a): # one row per component: difference coding, high and low bytes apart
    a=np.asarray(a,np.uint16).T; d=np.diff(np.concatenate([np.zeros((a.shape[0],1),np.uint16),a],1).astype(np.int32),axis=1)&65535; d=d.astype(np.uint16).ravel(); return dict(o=put(np.concatenate([(d>>8).astype(np.uint8),(d&255).astype(np.uint8)])),n=a.shape[1])
# surfaces that are only seen while something is open come last, so that they can be left out: 1 = inside of drawers and doors, 2 = corridor
rank=lambda p: 2 if not p['pt'] and p['v'][:,2].min()>4.05 else 1 if p['op']==1 and p['pt'] and META[p['pt']]['kind']!='free' else 0
def geom(parts,frame,lm,tex,pack=False,pid=False,sheet=False,cut=False):
    # tex: own picture coordinates; sheet: coordinates on the label sheet; pack: metal marked in the roughness byte; pid: number of the moving part
    rr=[];uu=[];pp=[]
    if cut: parts=sorted(parts,key=rank); fk=np.concatenate([np.full(len(p['f']),rank(p)) for p in parts])
    for p in parts:
        k=len(p['v']); r=ROUGH.get(p['mat'],.5); a=round(r*255)
        if pack: a=round(r*127)+(128 if p['mat'] in('metal','chrome') else 0)
        if p['mat']=='lamp': a=0
        elif p['mat'] in('lampbar','glow','glowlabel'): a=255
        rr.append(np.full(k,a)); pp.append(np.full(k,p['pt']+(32768 if p['op']==1 and p['pt'] else 0))); u=np.stack([p['uv'][:,0],1-p['uv'][:,1]],1)
        uu.append(u if not sheet or p['mat'] in('labels','glowlabel') else np.tile(WHITE,(k,1)))
    M=merge(parts); rr=np.concatenate(rr); pp=np.concatenate(pp); u0=np.vstack(uu).astype(np.float32); o,s=frame; q=np.clip(np.round((M['v']-o)/s*65535),0,65535).astype(np.uint16); n=np.clip(np.round(M['n']*127),-127,127).astype(np.int8); c=np.clip(np.round(np.hstack([np.sqrt(np.clip(M['col'],0,1))*255,rr[:,None]])),0,255).astype(np.uint8)
    u1=np.clip(np.round(np.stack([M['uv1'][:,0],1-M['uv1'][:,1]],1)*65535),0,65535).astype(np.uint16); uq=np.clip(np.round(u0*65535),0,65535).astype(np.uint16)
    key=np.hstack([q,n.astype(np.int64),c]+([u1] if lm else [])+([uq] if sheet else [np.round(u0*8192).astype(np.int64)] if tex else [])+([pp[:,None]] if pid else [])); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); order=np.argsort(ix); rk=np.empty_like(order); rk[order]=np.arange(len(order)); ix=ix[order]; f=rk[inv][M['f']]; ok=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]); f=f[ok]
    i=f.astype(np.int64).ravel(); d=np.diff(np.concatenate([[0],i])); z=np.where(d<0,-d*2-1,d*2).astype(np.uint32); g=dict(pos=d16(q[ix]),nor=dict(o=put(np.hstack([n[ix],np.zeros((len(ix),1),np.int8)])),n=len(ix)),col=dict(o=put(c[ix]),n=len(ix)),idx=dict(o=put(np.concatenate([(z>>16).astype(np.uint8),((z>>8)&255).astype(np.uint8),(z&255).astype(np.uint8)])),n=len(i)))
    if lm: g['uv1']=d16(u1[ix])
    if sheet: g['uvn']=d16(uq[ix])
    elif tex: g['uv']=dict(o=put(u0[ix]),n=len(ix))
    if pid: g['part']=d16(pp[ix][:,None])
    if cut and (fk>0).any(): g['cut']=[int((fk[ok]<=k).sum())*3 for k in (0,1)]
    return g
out=dict(statics=[],nodes={},marks=json.load(open(IN+'marks.json'))); tris=0; stat=0
allv=np.vstack([p['v'] for g in S for p in S[g]]+[p['v'] for p in D if not p['g'].startswith('dyn:')]); lo=allv.min(0)-.01; ext=float((allv.max(0)-lo).max())+.01; fr=(lo,ext); out['frame']=[*map(float,lo),ext]
def split(parts,C):
    G={}
    for p in parts: G.setdefault(C.get(p['mat'],p['mat']),[]).append(p)
    return G
cnt=lambda ps: sum(len(p['f']) for p in ps)
for g in ('room','furn','inst','mov'):
    for c,ps in split(S[g],CLS).items(): out['statics'].append(dict(lm=g,cls=c,**geom(ps,fr,True,c not in('pack','labels'),c=='pack',g=='mov',c=='labels',True))); stat+=cnt(ps)
for c,ps in split(S['unlit'],CLS).items():
    for p in ps: p['col']=(1,1,1) if p['mat'] in('lamp','lampbar') else p['col']
    out['statics'].append(dict(lm=None,cls=c,**geom(ps,fr,False,c!='glow',False,False,c=='glow',True))); stat+=cnt(ps)
gl=[p for p in D if p['mat']=='glass' and not p['g'].startswith('dyn:')]; out['statics'].append(dict(lm=None,cls='glass',**geom(gl,fr,False,False,False,True))); stat+=cnt(gl)
for n in sorted({p['g'][4:] for p in D if p['g'].startswith('dyn:')}):
    ps=[p for p in D if p['g']=='dyn:'+n]; v=np.vstack([p['v'] for p in ps]); o=v.min(0)-1e-4; s=float((v.max(0)-o).max())+1e-4; out['nodes'][n]=dict(frame=[*map(float,o),s],parts=[dict(cls=c,**geom(q,(o,s),False,c not in('solid','metal','glass','smoke','glow'))) for c,q in split(ps,DYN).items()]); tris+=cnt(ps)
# the moving parts: pivot, axis, range, handle, and a box around the outer faces in the direction of the furniture
V={}
for p in [*S['mov'],*gl]:
    if p['pt'] and not p['op'] or p['pt'] and META[p['pt']]['kind']=='free': V.setdefault(p['pt'],[]).append(p['v'])
r4=lambda a: [round(float(v),4) for v in a]; out['parts']=[0]
for m in META[1:]:
    v=np.vstack(V[m['id']])-np.array(m['piv']); c,s=math.cos(-m['ry']),math.sin(-m['ry']); l=np.stack([v[:,0]*c+v[:,2]*s,v[:,1],-v[:,0]*s+v[:,2]*c],1); q={k:w for k,w in m.items() if k!='id' and w not in(0,None,[])}; q['box']=r4([*l.min(0),*l.max(0)]); out['parts'].append(q)
# loose objects can be turned over: their undersides, dark on the shelf, get a part of the light of the other sides
def undersides(a):
    n=a.shape[0]; C={}
    for p in S['mov']:
        if META[p['pt']]['kind']!='free': continue
        for i,k,_,w,h in p['ch']: q=p['uv1'][i:i+k]*n; x0,y0=np.floor(q.min(0)-.6).astype(int); x1,y1=np.ceil(q.max(0)+.6).astype(int); C.setdefault(p['pt'],[]).append((slice(max(0,y0),y1),slice(max(0,x0),x1),w*h))
    for L in C.values():
        m=[(a[s].mean((0,1)),w) for *s,w in [(y,x,w) for y,x,w in L] for s in [tuple(s)]]; t=np.array([v for v,_ in m]); w=np.array([w for _,w in m]); lum=t.mean(1); k=lum>=np.quantile(np.repeat(lum,np.maximum(1,(w/w.max()*20).astype(int))),.5); ref=(t[k]*w[k,None]).sum(0)/w[k].sum()
        for (y,x,_),v in zip(L,lum): a[y,x]=np.maximum(a[y,x],ref*.5)
    return a
# every small surface is smoothed on its own, so that the grain of the light computation does not look like stains
def calm(a,g,tag):
    n=a.shape[0]; N=0
    def blur(q,s,ax):
        r=min(q.shape[ax]-1,int(3*s)+1)
        if s<.4 or r<1: return q
        k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum(); z=np.pad(q,[(r,r) if i==ax else (0,0) for i in range(3)],mode='reflect'); return np.apply_along_axis(lambda v: np.convolve(v,k,'valid'),ax,z)
    for p in S[g]:
        if p['mat'] in('wall','floor','ceiling','bench','posters','wood'): continue
        for i,k,_,w,h in p['ch']:
            q=p['uv1'][i:i+k]*n; x0,y0=np.maximum(0,np.floor(q.min(0)-.6).astype(int)); x1,y1=np.ceil(q.max(0)+.6).astype(int); s=a[y0:y1,x0:x1]; H,W=s.shape[:2]
            if H*W<4: continue
            f=.17 if tag else .10 if g=='mov' and min(H,W)<14 else 0
            if f: a[y0:y1,x0:x1]=blur(blur(s,f*W,1),f*H,0); N+=1
    print('  calmed',tag+g,N,'surfaces'); return a
# light maps: 8 bit with a common scale
def maps(tag):
    L={}
    for g in ('room','furn','inst','mov'):
        f=IN+f'lm_{tag}{g}.npy'; a=np.load(f).astype(np.float32); a=calm(undersides(a) if g=='mov' else a,g,tag); k=float(np.percentile(a.max(2),99.93)); k=max(k,.5) if not tag else min(max(k,.2),1.7); e=np.clip(a/k,0,1); e=np.where(e<=.0031308,e*12.92,1.055*np.power(np.maximum(e,1e-9),1/2.4)-.055); im=Image.fromarray(np.round(e[::-1]*255).astype(np.uint8)); im.save(ROOT+f'site/data/lm_{tag}{g}.webp',quality=92 if not tag else 94,method=6); L[g]=k; print(tag+g,'light-map scale',round(k,2),im.size,os.path.getsize(ROOT+f'site/data/lm_{tag}{g}.webp')//1024,'KB')
    return L
# reflections and soft light at the bench
def surround(f,half=False):
    E=np.load(f).astype(np.float32)
    if half: E=(E[::2,::2]+E[1::2,::2]+E[::2,1::2]+E[1::2,1::2])/4
    h,w=E.shape[:2]; m=np.maximum(E.max(2),1e-9); ex=np.ceil(np.log2(m)); rgbe=np.dstack([np.clip(E/np.exp2(ex)[...,None]*255,0,255),ex+128]).astype(np.uint8); env=dict(w=w,h=h,o=put(np.ascontiguousarray(np.roll(rgbe,-w//4,axis=1)[::-1])))   # layout expected by the headset engine
    th=(np.arange(h)+.5)/h*math.pi; st=np.sin(th)[:,None]; y=np.cos(th)[:,None]*np.ones((1,w)); az=(np.arange(w)+.5)/w*2*math.pi-math.pi; x=st*np.sin(az)[None]; z=-st*np.cos(az)[None]     # centre of the picture looks along -z
    dw=(2*math.pi/w)*(math.pi/h)*st*np.ones((1,w)); Y=[.282095*np.ones_like(x),.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)]; A=[math.pi]+[2*math.pi/3]*3+[math.pi/4]*5
    return env,[[float((E[...,c]*b*dw).sum()*a*k/math.pi) for c in range(3)] for b,a,k in zip(Y,A,[.282095,.488603,.488603,.488603,1.092548,1.092548,.315392,1.092548,.546274])]
def write(name,J):
    J=json.dumps(J,separators=(',',':')).encode(); raw=struct.pack('<I',len(J))+J; raw+=b'\0'*((4-len(raw)%4)%4)+bytes(buf); open(ROOT+'site/data/'+name,'wb').write(gzip.compress(raw,9)); print(name,'raw',len(raw)//1024,'KB  file',os.path.getsize(ROOT+'site/data/'+name)//1024,'KB')
out['lm']=maps(''); out['env'],out['sh']=surround(IN+'env.npy'); write('lab.pack',out)
print('triangles',stat+tris,'(room',stat,') room draws',len(out['statics']),' movable parts',len(out['parts'])-1,' tools',len(out['nodes']))
if os.path.exists(IN+'env_off.npy'):                 # the same room with the ceiling lamps switched off, loaded only when the switch is used
    buf=bytearray(); off=dict(lm=maps('off_')); off['env'],off['sh']=surround(IN+'env_off.npy',True); write('off.pack',off)
