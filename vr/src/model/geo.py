# Small modelling toolkit. Coordinates are those of the headset: x right, y up, z towards the viewer, metres.
# Every part carries its own rectangular light-map charts, so the baked light needs no automatic unwrapping.
import numpy as np, math
from contextlib import contextmanager
PARTS=[]; _M=[np.eye(4)]; _G=['room']; _LM=[1.0]
def T(x=0,y=0,z=0): m=np.eye(4); m[:3,3]=[x,y,z]; return m
def Rx(a): c,s=math.cos(a),math.sin(a); m=np.eye(4); m[1:3,1:3]=[[c,-s],[s,c]]; return m
def Ry(a): c,s=math.cos(a),math.sin(a); m=np.eye(4); m[0,0]=c; m[0,2]=s; m[2,0]=-s; m[2,2]=c; return m
def Rz(a): c,s=math.cos(a),math.sin(a); m=np.eye(4); m[:2,:2]=[[c,-s],[s,c]]; return m
def S(s): return np.diag([s,s,s,1.0]) if np.isscalar(s) else np.diag([*s,1.0])
@contextmanager
def at(x=0,y=0,z=0,ry=0,rx=0,rz=0,s=1):
    _M.append(_M[-1]@T(x,y,z)@Ry(ry)@Rx(rx)@Rz(rz)@S(s))
    try: yield
    finally: _M.pop()
@contextmanager
def group(g,lm=1.0):
    _G.append(g); _LM.append(_LM[-1]*lm)
    try: yield
    finally: _G.pop(); _LM.pop()
@contextmanager
def dense(lm):
    _LM.append(_LM[-1]*lm)
    try: yield
    finally: _LM.pop()
@contextmanager
def node(name,x=0,y=0,z=0,ry=0,rx=0,rz=0):
    # a movable object: geometry is stored around its own origin, the home position is stored beside it
    _G.append('dyn:'+name); home=_M[-1]@T(x,y,z)@Ry(ry)@Rx(rx)@Rz(rz); NODES[name]=home; _M.append(np.eye(4))
    try: yield
    finally: _M.pop(); _G.pop()
NODES={}; MARKS={}
PMETA=[None]; _P=[0]; _BEH=[0]; _OP=[0]                      # moving parts of the room; number 0 = fixed
@contextmanager
def part(name,kind,x=0,y=0,z=0,axis=None,grp='mov',parent=0,grip=None,**k):
    # the geometry keeps its place in the room; pivot, axis and handle are stored beside it
    A=_M[-1]; w=lambda a:[round(float(v),4) for v in (A@np.array([*a,1.0]))[:3]]; q=dict(id=len(PMETA),name=name,kind=kind,piv=w((x,y,z)),ry=round(math.atan2(A[0,2],A[2,2]),4),parent=parent,behind=_BEH[-1],**k)
    if axis is not None: a=A[:3,:3]@np.array(axis,float); q['axis']=[round(float(v),4) for v in a/np.linalg.norm(a)]
    if grip is not None: q['grip']=w(grip)
    PMETA.append(q); _P.append(q['id']); _G.append(grp)
    try: yield q
    finally: _P.pop(); _G.pop()
@contextmanager
def opened(v=1):
    # surfaces that are only seen when a drawer or door is open: their light is computed in the open position (2: fixed, behind a door)
    _OP.append(v)
    try: yield
    finally: _OP.pop()
def tray(q,x,y,z,hx,hz):
    # floor of a drawer: things can be put into it
    A=_M[-1]; c=(A@np.array([x,y,z,1.0]))[:3]; e=np.abs(A[:3,:3]@np.array([hx,0,hz])); q['tray']=[round(float(v),4) for v in (*c,e[0],e[2])]
@contextmanager
def behind(i):
    _BEH.append(i)
    try: yield
    finally: _BEH.pop()
def mark(name,x,y,z): MARKS[name]=[round(float(v),4) for v in (_M[-1]@np.array([x,y,z,1.0]))[:3]]+[round(math.atan2(_M[-1][0,2],_M[-1][2,2]),4)]
def hexc(h):
    if not isinstance(h,int): return tuple(h)
    c=[((h>>s)&255)/255 for s in (16,8,0)]; return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c)

class Mesh:
    def __init__(s): s.v=[]; s.n=[]; s.uv=[]; s.f=[]; s.ch=[]; s.c=0
    def add(s,v,n,f,uv=None,chart=None):
        v=np.asarray(v,float).reshape(-1,3); n=np.asarray(n,float).reshape(-1,3); f=np.asarray(f,int).reshape(-1,3)
        s.v.append(v); s.n.append(n); s.uv.append(np.zeros((len(v),2)) if uv is None else np.asarray(uv,float).reshape(-1,2)); s.f.append(f+s.c)
        if chart is None: raise ValueError('chart')
        q,w,h=chart; s.ch.append((s.c,len(v),np.asarray(q,float).reshape(-1,2),max(w,1e-5),max(h,1e-5))); s.c+=len(v)
def emit(m,mat,col=0xffffff,uvscale=None,lm=1.0,noshadow=False):
    v=np.vstack(m.v); n=np.vstack(m.n); f=np.vstack(m.f); uv=np.vstack(m.uv); A=_M[-1]; sc=abs(np.linalg.det(A[:3,:3]))**(1/3)
    v=v@A[:3,:3].T+A[:3,3]; N=np.linalg.inv(A[:3,:3]).T; n=n@N.T; n/=np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
    if np.linalg.det(A[:3,:3])<0: f=f[:,::-1]
    ch=[(a,k,q*sc,w*sc,h*sc) for a,k,q,w,h in m.ch]
    PARTS.append(dict(v=v,n=n,f=f,uv=uv if uvscale is None else uv*uvscale,ch=ch,mat=mat,col=hexc(col),g=_G[-1],lm=_LM[-1]*lm,ns=noshadow,pt=_P[-1],op=_OP[-1])); return PARTS[-1]
def quadgrid(nu,nv,off=0,flip=False):
    i=np.arange(nu-1)[:,None]*nv+np.arange(nv-1)[None]; i=i.ravel()+off; q=np.stack([i,i+nv,i+nv+1,i+1],1)
    f=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]]); return f[:,::-1] if flip else f

# ---- boxes -------------------------------------------------------------------------------------------
_AX={'+x':((0,0,-1),(0,1,0),(1,0,0)),'-x':((0,0,1),(0,1,0),(-1,0,0)),'+y':((1,0,0),(0,0,-1),(0,1,0)),'-y':((1,0,0),(0,0,1),(0,-1,0)),'+z':((1,0,0),(0,1,0),(0,0,1)),'-z':((-1,0,0),(0,1,0),(0,0,-1))}
def _face(m,ax,hw,hh,hd,ext=0.0,extn=None,sides='lrbt'):
    # one flat face plus optional bevel strips of width ext, whose outer normals point to the neighbouring faces
    U,V,N=[np.array(a,float) for a in _AX[ax]]; r=ext; iu,iv=hw-r,hh-r
    P=[(-iu,-iv),(iu,-iv),(iu,iv),(-iu,iv)]; v=[U*a+V*b+N*hd for a,b in P]; n=[N]*4; uv=[(a+hw,b+hh) for a,b in P]; f=[(0,1,2),(0,2,3)]
    if r>0:
        k=4
        def strip(i,j,nd,du,dv):
            nonlocal k
            v.extend([U*(P[i][0]+du)+V*(P[i][1]+dv)+N*(hd-r),U*(P[j][0]+du)+V*(P[j][1]+dv)+N*(hd-r)]); n.extend([nd,nd]); uv.extend([(P[i][0]+du+hw,P[i][1]+dv+hh),(P[j][0]+du+hw,P[j][1]+dv+hh)]); f.extend([(i,k,k+1),(i,k+1,j)]); k+=2; return k-2
        s={}
        if 'b' in sides: s['b']=strip(0,1,-V,0,-r)
        if 'r' in sides: s['r']=strip(1,2,U,r,0)
        if 't' in sides: s['t']=strip(2,3,V,0,r)
        if 'l' in sides: s['l']=strip(3,0,-U,-r,0)
        if sides=='lrbt':
            for c,a,b in ((1,s['b']+1,s['r']),(2,s['r']+1,s['t']),(3,s['t']+1,s['l']),(0,s['l']+1,s['b'])): f.append((c,a,b))
    m.add(v,n,f,uv,(uv,2*hw,2*hh))
def box(w,h,d,mat='satin',col=0xffffff,x=0,y=0,z=0,b=0.0,skip='',lm=1.0,ry=0,rx=0,rz=0,uvs=None):
    m=Mesh(); b=min(b,w*.45,h*.45,d*.45); W,H,D=w/2,h/2,d/2
    if b<=0:
        for ax,(a,c,e) in {'+x':(D,H,W),'-x':(D,H,W),'+y':(W,D,H),'-y':(W,D,H),'+z':(W,H,D),'-z':(W,H,D)}.items():
            if ax not in skip.split(','): _face(m,ax,a,c,e)
    else:
        for ax in ('+y','-y'): 
            if ax not in skip.split(','): _face(m,ax,W,D,H,b)
        for ax in ('+z','-z'):
            if ax not in skip.split(','): _side(m,ax,W,H-b,D,b)
        for ax in ('+x','-x'):
            if ax not in skip.split(','): _face(m,ax,D-b,H-b,W)
    with at(x,y,z,ry,rx,rz): return emit(m,mat,col,uvs,lm)
def _side(m,ax,hw,hh,hd,r):
    U,V,N=[np.array(a,float) for a in _AX[ax]]; iu=hw-r
    P=[(-iu,-hh),(iu,-hh),(iu,hh),(-iu,hh)]; v=[U*a+V*b+N*hd for a,b in P]; n=[N]*4; uv=[(a+hw,b+hh) for a,b in P]
    v+=[U*hw-V*hh+N*(hd-r),U*hw+V*hh+N*(hd-r),-U*hw+V*hh+N*(hd-r),-U*hw-V*hh+N*(hd-r)]; n+=[U,U,-U,-U]; uv+=[(2*hw,0),(2*hw,2*hh),(0,2*hh),(0,0)]
    m.add(v,n,[(0,1,2),(0,2,3),(1,4,5),(1,5,2),(3,6,7),(3,7,0)],uv,(uv,2*hw,2*hh))
def rbox(w,h,d,r=.02,seg=3,mat='satin',col=0xffffff,x=0,y=0,z=0,ry=0,rx=0,rz=0,lm=1.0):
    # truly rounded box for hero objects
    m=Mesh(); r=min(r,w*.499,h*.499,d*.499); H=np.array([w,h,d])/2; I=H-r; t=np.linspace(-math.pi/4,0,seg+1)
    for ax in _AX:
        U,V,N=[np.array(a,float) for a in _AX[ax]]; hu,hv,hn=[abs(a@I) for a in (U,V,N)]
        a=np.concatenate([t,-t[::-1]]); base_u=np.concatenate([np.full(seg+1,-hu),np.full(seg+1,hu)]); base_v=np.concatenate([np.full(seg+1,-hv),np.full(seg+1,hv)])
        arc=np.concatenate([t+math.pi/4,math.pi/4-t[::-1]+0]); lu=np.concatenate([(t+math.pi/4)*r,2*hu+r*math.pi/4+(-t[::-1])*r]); lv=np.concatenate([(t+math.pi/4)*r,2*hv+r*math.pi/4+(-t[::-1])*r])
        A,B=np.meshgrid(np.tan(a),np.tan(a),indexing='ij'); BU,BV=np.meshgrid(base_u,base_v,indexing='ij'); LU,LV=np.meshgrid(lu,lv,indexing='ij')
        n=A[...,None]*U+B[...,None]*V+N; n/=np.linalg.norm(n,axis=-1,keepdims=True); p=BU[...,None]*U+BV[...,None]*V+N*hn+n*r
        k=len(a); uv=np.stack([LU,LV],-1).reshape(-1,2); m.add(p.reshape(-1,3),n.reshape(-1,3),quadgrid(k,k),uv,(uv,lu[-1],lv[-1]))
    with at(x,y,z,ry,rx,rz): return emit(m,mat,col,None,lm)

# ---- surfaces of revolution about y ---------------------------------------------------------------------
def lathe(pts,seg=28,mat='satin',col=0xffffff,x=0,y=0,z=0,b=0.0,thr=38,ry=0,rx=0,rz=0,arc=(0,2*math.pi),lm=1.0,uv01=False,flip=False):
    P=[np.array(p,float) for p in pts]; Q=[P[0]]; kind=[]          # kind of each segment: 0 surface, 1 bevel
    def d(a,c): e=c-a; return e/max(1e-12,np.linalg.norm(e))
    for i in range(1,len(P)):
        a=Q[-1]; c=P[i]
        if i<len(P)-1 and b>0 and math.degrees(math.acos(np.clip(d(P[i-1],c)@d(c,P[i+1]),-1,1)))>thr:
            k=min(b,.45*np.linalg.norm(c-P[i-1]),.45*np.linalg.norm(P[i+1]-c)); Q+= [c-d(P[i-1],c)*k,c+d(c,P[i+1])*k]; kind+=[0,1]
        else: Q.append(c); kind.append(0)
    Q=np.array(Q); D=np.diff(Q,axis=0); L=np.linalg.norm(D,axis=1); keep=L>1e-9; idx=[0]+[i+1 for i in range(len(L)) if keep[i]]; Q=Q[idx]; kind=[k for k,q in zip(kind,keep) if q]; D=np.diff(Q,axis=0); L=np.linalg.norm(D,axis=1); N=np.stack([D[:,1],-D[:,0]],1)/L[:,None]
    if flip: N=-N
    runs=[]; i=0
    while i<len(L):
        if kind[i]==1: i+=1; continue
        j=i
        while j+1<len(L) and kind[j+1]==0 and math.degrees(math.acos(np.clip(N[j]@N[j+1],-1,1)))<thr: j+=1
        runs.append((i,j)); i=j+1
    th=np.linspace(arc[0],arc[1],seg+1); C,Sn=np.cos(th),np.sin(th); m=Mesh()
    for a,e in runs:
        ps=[Q[i] for i in range(a,e+2)]; ns=[]
        for i in range(a,e+2):
            q=np.zeros(2)
            if i-1>=a: q=q+N[i-1]*L[i-1]
            if i<=e: q=q+N[i]*L[i]
            ns.append(q/np.linalg.norm(q))
        if e+1<len(kind) and kind[e+1]==1: ps.append(Q[e+2]); ns.append(N[e+2] if e+2<len(N) else N[e+1])
        ps=np.array(ps); ns=np.array(ns); s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(ps,axis=0),axis=1))]); k=len(ps)
        v=np.stack([ps[None,:,0]*C[:,None],np.broadcast_to(ps[None,:,1],(seg+1,k)),ps[None,:,0]*Sn[:,None]],-1); n=np.stack([ns[None,:,0]*C[:,None],np.broadcast_to(ns[None,:,1],(seg+1,k)),ns[None,:,0]*Sn[:,None]],-1)
        rm=ps[:,0].max(); f=quadgrid(seg+1,k,flip=not flip); 
        if abs(ns[:,1]).min()>.85 and arc[1]-arc[0]>6: q=np.stack([v[...,0]+rm,v[...,2]+rm],-1).reshape(-1,2); chart=(q,2*rm,2*rm)
        else: q=np.stack(np.broadcast_arrays((th-th[0])[:,None]*rm,s[None]),-1).reshape(-1,2); chart=(q,(th[-1]-th[0])*rm,s[-1])
        vv=v.reshape(-1,3); tri=vv[f]; ok=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)>1e-13
        uv=np.stack(np.broadcast_arrays(1-(th-th[0])[:,None]/(th[-1]-th[0]),s[None]/s[-1]),-1).reshape(-1,2) if uv01 else np.stack(np.broadcast_arrays((th-th[0])[:,None]*rm,s[None]),-1).reshape(-1,2)
        m.add(vv,n.reshape(-1,3),f[ok],uv,chart)
    with at(x,y,z,ry,rx,rz): return emit(m,mat,col,None,lm)
def cyl(r,h,mat='satin',col=0xffffff,x=0,y=0,z=0,r2=None,seg=28,b=0.0,top=True,bot=True,ry=0,rx=0,rz=0,lm=1.0):
    r2=r if r2 is None else r2; p=([(1e-6,-h/2)] if bot else [])+[(r,-h/2),(r2,h/2)]+([(1e-6,h/2)] if top else [])
    return lathe(p,seg,mat,col,x,y,z,b,30,ry,rx,rz,lm=lm)
def pipe(ro,ri,h,mat='satin',col=0xffffff,x=0,y=0,z=0,seg=28,b=0.0,rx=0,rz=0,ry=0,lm=1.0): return lathe([(ri,-h/2),(ro,-h/2),(ro,h/2),(ri,h/2),(ri,-h/2)],seg,mat,col,x,y,z,b,30,ry,rx,rz,lm=lm)
def ball(r,mat='satin',col=0xffffff,x=0,y=0,z=0,seg=20,lo=-90,hi=90,sy=1,lm=1.0):
    a=np.radians(np.linspace(lo,hi,max(4,int(seg*(hi-lo)/360)+1))); return lathe([(max(1e-6,r*math.cos(t)),r*math.sin(t)*sy) for t in a],seg,mat,col,x,y,z,thr=60,lm=lm)
def torus(R,r,mat='satin',col=0xffffff,x=0,y=0,z=0,seg=36,ring=10,rx=0,ry=0,rz=0,lm=1.0):
    a=np.linspace(-math.pi,math.pi,ring+1); return lathe([(R+r*math.cos(t),r*math.sin(t)) for t in a],seg,mat,col,x,y,z,thr=80,rx=rx,ry=ry,rz=rz,lm=lm)

# ---- sweeps, plates, decals -------------------------------------------------------------------------------
def spline(P,k=8,closed=False):
    P=np.array(P,float); n=len(P); out=[]
    for i in range(n if closed else n-1):
        p0,p1,p2,p3=[P[(i+j)%n] if closed else P[min(max(i+j,0),n-1)] for j in (-1,0,1,2)]
        for t in np.linspace(0,1,k,endpoint=False): out.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
    if not closed: out.append(P[-1])
    return np.array(out)
def tube(P,r,mat='satin',col=0xffffff,ring=8,k=8,smooth=True,caps=False,lm=1.0):
    P=spline(P,k) if smooth else np.array(P,float); t=np.gradient(P,axis=0); t/=np.maximum(1e-9,np.linalg.norm(t,axis=1,keepdims=True)); u=np.cross(t[0],[0,1,0]); u=np.cross(t[0],[1,0,0]) if np.linalg.norm(u)<1e-3 else u; u/=np.linalg.norm(u)
    a=np.linspace(0,2*math.pi,ring+1); v=[]; n=[]
    for i in range(len(P)):
        u=u-t[i]*(u@t[i]); u/=np.linalg.norm(u); w=np.cross(t[i],u); d=np.cos(a)[:,None]*u+np.sin(a)[:,None]*w; v.append(P[i]+d*(r if np.isscalar(r) else r[i])); n.append(d)
    s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); rr=r if np.isscalar(r) else max(r); q=np.stack(np.broadcast_arrays(s[:,None],a[None]*rr),-1).reshape(-1,2); m=Mesh(); m.add(np.array(v).reshape(-1,3),np.array(n).reshape(-1,3),quadgrid(len(P),ring+1,flip=True),q,(q,s[-1],2*math.pi*rr))
    return emit(m,mat,col,None,lm)
def plane(w,h,mat='satin',col=0xffffff,x=0,y=0,z=0,ry=0,rx=0,rz=0,uv=None,lm=1.0,uvs=None):
    m=Mesh(); q=[(0,0),(w,0),(w,h),(0,h)]; u=q if uv is None else [(uv[0],uv[1]),(uv[2],uv[1]),(uv[2],uv[3]),(uv[0],uv[3])]
    m.add([(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,0,1)]*4,[(0,1,2),(0,2,3)],u,(q,w,h))
    with at(x,y,z,ry,rx,rz): return emit(m,mat,col,uvs,lm)
ATLAS={}                                            # name -> (u0,v0,u1,v1), filled from the poster and label sheets
def decal(name,w,h=None,x=0,y=0,z=0,ry=0,rx=0,rz=0,lm=1.0):
    u=ATLAS[name]; h=h or w*u['h']/u['w']; return plane(w,h,u['mat'],0xffffff,x,y,z,ry,rx,rz,u['uv'],lm)
def wrap(name,r,h,x=0,y=0,z=0,deg=150,face=0,seg=14,lm=1.0):
    # label around a bottle; face = heading of its middle
    u=ATLAS[name]; a=math.radians(deg); m0=len(PARTS); lathe([(r,-h/2),(r,h/2)],seg,u['mat'],0xffffff,x,y,z,arc=(math.pi/2-face-a/2,math.pi/2-face+a/2),uv01=True,lm=lm); p=PARTS[m0]; q=u['uv']; p['uv']=np.stack([q[0]+(q[2]-q[0])*p['uv'][:,0],q[1]+(q[3]-q[1])*p['uv'][:,1]],1)
def plate(outer,holes,t,mat='satin',col=0xffffff,x=0,y=0,z=0,ry=0,rx=0,rz=0,lm=1.0,deep=None,hcol=None):
    # flat plate in the xz plane with round holes: holes = [(x,z,r)]
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    rings=[np.array(outer,float)]+[np.array([(hx+hr*math.cos(a),hz+hr*math.sin(a)) for a in np.linspace(0,2*math.pi,14,endpoint=False)]) for hx,hz,hr in holes]
    tri=np.array(tessellate_polygon([[Vector((p[0],p[1],0)) for p in r] for r in rings])); P=np.vstack(rings); lo=P.min(0); W,H=P.max(0)-lo; m=Mesh(); a,b_,c=P[tri[:,0]],P[tri[:,1]],P[tri[:,2]]; cr=(b_[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b_[:,1]-a[:,1])*(c[:,0]-a[:,0]); tri=np.where(cr[:,None]>0,tri[:,::-1],tri)
    m.add(np.stack([P[:,0],np.full(len(P),t/2),P[:,1]],1),[(0,1,0)]*len(P),tri,P-lo,(P-lo,W,H))
    o=rings[0]; o=o if np.sum(o[:,0]*np.roll(o[:,1],-1)-np.roll(o[:,0],-1)*o[:,1])>0 else o[::-1]; o=np.vstack([o,o[:1]]); s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))])
    for i in range(len(o)-1):
        e=o[i+1]-o[i]; nn=np.array([e[1],0,-e[0]])/np.linalg.norm(e); L=np.linalg.norm(e); q=[(0,0),(L,0),(L,t),(0,t)]; m.add([(o[i][0],-t/2,o[i][1]),(o[i+1][0],-t/2,o[i+1][1]),(o[i+1][0],t/2,o[i+1][1]),(o[i][0],t/2,o[i][1])],[nn]*4,[(0,2,1),(0,3,2)],q,(q,L,t))
    with at(x,y,z,ry,rx,rz):
        emit(m,mat,col,None,lm); dd=deep or t
        for hx,hz,hr in holes: lathe([(hr,t/2),(hr,t/2-dd),(1e-6,t/2-dd)],13,mat,hcol or col,hx,0,hz,flip=False,lm=lm*.7)

# ---- light-map packing --------------------------------------------------------------------------------------
def pack(parts,size,pad=2,mn=3):
    R=[]
    for pi,p in enumerate(parts):
        for ci,(a,k,q,w,h) in enumerate(p['ch']): R.append((w*p['lm'],h*p['lm'],pi,ci))
    W=np.array([r[0] for r in R]); H=np.array([r[1] for r in R]); rot=H>W; Wa,Ha=np.where(rot,H,W),np.where(rot,W,H)
    def trial(d,out=False):
        w=np.maximum(mn,np.ceil(Wa*d)).astype(int)+pad; h=np.maximum(mn,np.ceil(Ha*d)).astype(int)+pad; o=np.lexsort((-w,-h)); x=y=0; sh=0; pos=np.zeros((len(o),2),int)
        if w.max()>size: return None
        for i in o:
            if x+w[i]>size: x=0; y+=sh; sh=0
            if sh==0: sh=h[i]
            if y+sh>size: return None
            pos[i]=(x,y); x+=w[i]
        return (pos,w-pad,h-pad) if out else y+sh
    lo,hi=1.0,4000.0
    for _ in range(40):
        mid=math.sqrt(lo*hi)
        if trial(mid) is None: hi=mid
        else: lo=mid
    pos,w,h=trial(lo,True)
    for p in parts: p['uv1']=np.zeros((len(p['v']),2))
    for i,(_,_,pi,ci) in enumerate(R):
        a,k,q,cw,chh=parts[pi]['ch'][ci]; s,t=q[:,0]/cw,q[:,1]/chh
        if rot[i]: s,t=t,s
        parts[pi]['uv1'][a:a+k]=np.stack([(pos[i,0]+pad/2+.5+np.clip(s,0,1)*(w[i]-1))/size,(pos[i,1]+pad/2+.5+np.clip(t,0,1)*(h[i]-1))/size],1)
    return lo
def merge(parts):
    c=0; F=[]
    for p in parts: F.append(p['f']+c); c+=len(p['v'])
    return dict(v=np.vstack([p['v'] for p in parts]),n=np.vstack([p['n'] for p in parts]),uv=np.vstack([p['uv'] for p in parts]),uv1=np.vstack([p.get('uv1',np.zeros((len(p['v']),2))) for p in parts]),col=np.vstack([np.tile(p['col'],(len(p['v']),1)) for p in parts]),f=np.vstack(F))
