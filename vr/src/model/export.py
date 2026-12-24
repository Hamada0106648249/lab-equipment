# Writes everything the headset needs into one compressed file: static rooms, movable objects, positions, reflections.
import sys, json, gzip, pickle, struct, math, numpy as np
sys.path.insert(0,'/home/claude/lab3d/bl'); from geo import merge
from PIL import Image
ROOT='/home/claude/lab3d/'; S=pickle.load(open(ROOT+'parts.pkl','rb')); D=pickle.load(open(ROOT+'parts2.pkl','rb'))
ROUGH=dict(matte=.85,cloth=.95,satin=.4,gloss=.1,metal=.3,chrome=.06,wall=.92,floor=.3,ceiling=.95,wood=.42,bench=.28,posters=.45,labels=.4)
CLS={**{k:'solid' for k in ('matte','cloth','satin','gloss','wall')},'metal':'metal','chrome':'metal','lamp':'glow','lampbar':'glow','glow':'glow','dglass':'glass','smoke':'smoke'}
buf=bytearray(); 
def put(a): 
    while len(buf)%4: buf.append(0)
    o=len(buf); buf.extend(a.tobytes()); return o
def d16(a): # one row per component: difference coding, high and low bytes apart
    a=np.asarray(a,np.uint16).T; d=np.diff(np.concatenate([np.zeros((a.shape[0],1),np.uint16),a],1).astype(np.int32),axis=1)&65535; d=d.astype(np.uint16).ravel(); return dict(o=put(np.concatenate([(d>>8).astype(np.uint8),(d&255).astype(np.uint8)])),n=a.shape[1])
def geom(parts,frame,lm,tex):
    for p in parts:
        r=ROUGH.get(p['mat'],.5); p['rr']=np.full(len(p['v']),r)
    M=merge(parts); rr=np.concatenate([p['rr'] for p in parts]); o,s=frame; q=np.clip(np.round((M['v']-o)/s*65535),0,65535).astype(np.uint16); n=np.clip(np.round(M['n']*127),-127,127).astype(np.int8); c=np.clip(np.round(np.hstack([np.sqrt(np.clip(M['col'],0,1)),rr[:,None]])*255),0,255).astype(np.uint8)
    u1=np.clip(np.round(np.stack([M['uv1'][:,0],1-M['uv1'][:,1]],1)*65535),0,65535).astype(np.uint16); u0=np.stack([M['uv'][:,0],1-M['uv'][:,1]],1).astype(np.float32)
    key=np.hstack([q,n.astype(np.int64),c]+([u1] if lm else [])+([np.round(u0*8192).astype(np.int64)] if tex else [])); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); order=np.argsort(ix); rank=np.empty_like(order); rank[order]=np.arange(len(order)); ix=ix[order]; f=rank[inv][M['f']]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
    i=f.astype(np.int64).ravel(); d=np.diff(np.concatenate([[0],i])); z=np.where(d<0,-d*2-1,d*2).astype(np.uint32); g=dict(pos=d16(q[ix]),nor=dict(o=put(np.hstack([n[ix],np.zeros((len(ix),1),np.int8)])),n=len(ix)),col=dict(o=put(c[ix]),n=len(ix)),idx=dict(o=put(np.concatenate([(z>>16).astype(np.uint8),((z>>8)&255).astype(np.uint8),(z&255).astype(np.uint8)])),n=len(i)))
    if lm: g['uv1']=d16(u1[ix])
    if tex: g['uv']=dict(o=put(u0[ix]),n=len(ix))
    return g
out=dict(statics=[],nodes={},marks=json.load(open(ROOT+'marks.json'))); tris=0
allv=np.vstack([p['v'] for g in S for p in S[g]]+[p['v'] for p in D if not p['g'].startswith('dyn:')]); lo=allv.min(0)-.01; ext=float((allv.max(0)-lo).max())+.01; fr=(lo,ext); out['frame']=[*map(float,lo),ext]
def split(parts):
    G={}
    for p in parts: G.setdefault(CLS.get(p['mat'],p['mat']),[]).append(p)
    return G
for g in ('room','furn','inst'):
    for c,ps in split(S[g]).items(): out['statics'].append(dict(lm=g,cls=c,**geom(ps,fr,True,c not in('solid','metal')))); tris+=sum(len(p['f']) for p in ps)
for c,ps in split(S['unlit']).items(): 
    for p in ps: p['col']=(1,1,1) if p['mat'] in('lamp','lampbar') else p['col']
    out['statics'].append(dict(lm=None,cls=c,**geom(ps,fr,False,c!='glow'))); tris+=sum(len(p['f']) for p in ps)
gl=[p for p in D if p['mat']=='glass' and not p['g'].startswith('dyn:')]; out['statics'].append(dict(lm=None,cls='glass',**geom(gl,fr,False,False))); tris+=sum(len(p['f']) for p in gl)
for n in sorted({p['g'][4:] for p in D if p['g'].startswith('dyn:')}):
    ps=[p for p in D if p['g']=='dyn:'+n]; v=np.vstack([p['v'] for p in ps]); o=v.min(0)-1e-4; s=float((v.max(0)-o).max())+1e-4; out['nodes'][n]=dict(frame=[*map(float,o),s],parts=[dict(cls=c,**geom(q,(o,s),False,c not in('solid','metal','glass','smoke','glow'))) for c,q in split(ps).items()]); tris+=sum(len(p['f']) for p in ps)
# light maps: 8 bit with a common scale
out['lm']={}
for g in ('room','furn','inst'):
    try: a=np.load(ROOT+f'lm_{g}.npy').astype(np.float32)
    except FileNotFoundError: a=np.full((64,64,3),.8,np.float32)
    k=float(np.percentile(a.max(2),99.93)); k=max(k,.5); e=np.clip(a/k,0,1); e=np.where(e<=.0031308,e*12.92,1.055*np.power(np.maximum(e,1e-9),1/2.4)-.055); im=Image.fromarray(np.round(e[::-1]*255).astype(np.uint8)); im.save(ROOT+f'site/data/lm_{g}.webp',quality=92,method=6); out['lm'][g]=k; print(g,'light-map scale',round(k,2),im.size)
# reflections and soft light at the bench
try: E=np.load(ROOT+'env.npy').astype(np.float32)
except FileNotFoundError: E=np.full((64,128,3),.8,np.float32)
h,w=E.shape[:2]; m=np.maximum(E.max(2),1e-9); ex=np.ceil(np.log2(m)); rgbe=np.dstack([np.clip(E/np.exp2(ex)[...,None]*255,0,255),ex+128]).astype(np.uint8); out['env']=dict(w=w,h=h,o=put(np.ascontiguousarray(np.roll(rgbe,-w//4,axis=1)[::-1])))   # layout expected by the headset engine
th=(np.arange(h)+.5)/h*math.pi; ph=(np.arange(w)+.5)/w*2*math.pi; st=np.sin(th)[:,None]; y=np.cos(th)[:,None]*np.ones((1,w)); az=(np.arange(w)+.5)/w*2*math.pi-math.pi; x=st*np.sin(az)[None]; z=-st*np.cos(az)[None]     # centre of the picture looks along -z
dw=(2*math.pi/w)*(math.pi/h)*st*np.ones((1,w)); Y=[.282095*np.ones_like(x),.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)]; A=[math.pi]+[2*math.pi/3]*3+[math.pi/4]*5
out['sh']=[[float((E[...,c]*b*dw).sum()*a*k/math.pi) for c in range(3)] for b,a,k in zip(Y,A,[.282095,.488603,.488603,.488603,1.092548,1.092548,.315392,1.092548,.546274])]
J=json.dumps(out,separators=(',',':')).encode(); raw=struct.pack('<I',len(J))+J; raw+=b'\0'*((4-len(raw)%4)%4)+bytes(buf); open(ROOT+'site/data/lab.pack','wb').write(gzip.compress(raw,9))
import os; print('triangles',tris,' raw',len(raw)//1024,'KB  file',os.path.getsize(ROOT+'site/data/lab.pack')//1024,'KB  static draws',len(out['statics']),' movable',len(out['nodes']))
