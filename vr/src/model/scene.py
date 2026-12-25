# The laboratory. Room 8.4 x 6.6 x 2.9 m. North = -z (calorimeter), west = -x (sample preparation),
# east = +x (window, troubleshooting screen), south = +z (door, safety station).
from geo import *
import geo, json, random
geo.ATLAS.update(json.load(open('/home/claude/lab3d/atlas.json')))
pi=math.pi; rnd=random.Random(4)
XW,XE,ZN,ZS,CH,TOP=-4.2,4.2,-2.6,4.0,2.9,.92
WHITE,OFF,LGREY,MGREY,DGREY,INK=0xf3f4f1,0xe4e8e8,0xcdd4d7,0x8d989e,0x3a4247,0x15191c
FRONT,TEAL,BLUE,RED,YEL,ORA,STEEL,GREEN,PUR=0xdce2e4,0x138a8d,0x1d5fb4,0xc0342b,0xf0c21f,0xe06a14,0xc9ced2,0x2b9a57,0x8a2d6b

def wall(L,H,holes,col,x,y,z,ry):
    us=sorted({0,L,*[h[0] for h in holes],*[h[2] for h in holes]}); vs=sorted({0,H,*[h[1] for h in holes],*[h[3] for h in holes]})
    with at(x,y,z,ry):
        for a,b in zip(us,us[1:]):
            for c,d in zip(vs,vs[1:]):
                if any(h[0]<=a and b<=h[2] and h[1]<=c and d<=h[3] for h in holes): continue
                plane(b-a,d-c,'wall',col,(a+b)/2,(c+d)/2,0)
def handle(x,y,z,w=.16,vert=False):
    with at(x,y,z,rz=pi/2 if vert else 0):
        cyl(.0045,w,'metal',STEEL,rz=pi/2,z=.022,seg=8);
        for s in (-1,1): box(.008,.008,.022,'metal',STEEL,s*(w/2-.015),0,.011)

def free(name,x,y,z,snd='plastic',**k): return part(name,'free',x,y,z,snd=snd,**k)
def recess(w,h,d,y,col=0x9aa5aa,lm=.35,z=0):
    # hollow inside of a cupboard, open towards +z
    with at(0,y,z): plane(w,h,'satin',col,0,h/2,-d,lm=lm); plane(d,h,'satin',col,-w/2,h/2,-d/2,ry=pi/2,lm=lm); plane(d,h,'satin',col,w/2,h/2,-d/2,ry=-pi/2,lm=lm); plane(w,d,'satin',col,0,0,-d/2,rx=-pi/2,lm=lm)
rs=random.Random(11)
def stuff(x,y,z,k=None,on=0):
    # things kept in drawers and cupboards; all of them can be taken out
    k=k or rs.choice(('tips','box','book','tips10','gloves','box','wipes')); kw=dict(on=on) if on else {}
    with free({'book':'book','box':'carton'}.get(k,'box'),x,y,z,{'book':'book','box':'card','tips':'plastic','tips10':'plastic'}.get(k,'card'),**kw):
        if k in('tips','tips10'): box(.12,.07,.08,'satin',BLUE if k=='tips' else RED,x,y+.035,z,lm=.6); decal(k,.07,x=x,y=y+.0705,z=z,rx=-pi/2,lm=.6)
        elif k=='box': box(.15,.07,.12,'matte',0xd8b98c,x,y+.035,z,lm=.6); decal('exbox',.09,x=x,y=y+.0705,z=z,rx=-pi/2,lm=.6)
        elif k=='book': box(.15,.03,.2,'satin',rs.choice((TEAL,0x7b8a92,0x8a2d6b,0x33424a)),x,y+.015,z,lm=.6); decal('icon',.06,x=x,y=y+.0305,z=z,rx=-pi/2,lm=.6)
        elif k=='gloves': box(.2,.07,.11,'satin',BLUE,x,y+.035,z,lm=.6); decal('gloves',.19,.1,x=x,y=y+.0705,z=z,rx=-pi/2,lm=.6)
        else: box(.13,.07,.13,'satin',0xe2f5f1,x,y+.035,z,lm=.6); decal('wipes',.12,x=x,y=y+.0705,z=z,rx=-pi/2,lm=.6)
def drawer(w,y,h,dep,col=None,full=True):
    mx=round(min(.36,dep-.1),3)
    with part('drawer','slide',0,y,0,axis=(0,0,1),rng=[0,mx],grip=(0,y+h/2-.035,.031),snd='drawer') as D:
        box(w-.012,h-.008,.018,'satin',col or FRONT,0,y,0,b=.003)['edge']=1; handle(0,y+h/2-.035,.009,.14)
        t=min(h-.05,.11); d=min(.45,dep-.05); wi=w-.07; y0=max(y-h/2+.018,.1195)
        with opened():
            plane(wi,d,'satin',0xb9c1c4,0,y0,-d/2-.009,rx=-pi/2,lm=.5); plane(wi,d,'satin',0xa9b2b6,0,y0-.002,-d/2-.009,rx=pi/2,lm=.25)
            for s in (-1,1): box(.01,t,d,'satin',0xb6bec2,s*wi/2,y0+t/2,-d/2-.009,skip='-y',lm=.5)
            box(wi,t,.01,'satin',0xb6bec2,0,y0+t/2,-d-.004,skip='-y',lm=.5)
        tray(D,0,y0,-d/2-.009,wi/2-.006,d/2-.006)
    with opened():
        for i in range(rs.choice((0,1,2,2))): stuff(-wi/2+.13+i*.22+rs.uniform(-.02,.02),y0+.001,-.12-rs.random()*.08,on=D['id'])
def leaf(w,h,x,y,s,hx,hy,name='cupboard',mx=1.85,col=None,hl=.14,z=0,t=.018,extra=None):
    # cupboard door; s=-1: hinge on its left side, +1: on its right side; hx,hy = handle
    with part(name,'hinge',x+s*(w/2-.002),y,z,axis=(0,s,0),rng=[0,mx],grip=(hx,hy,z+.031),snd='cup') as D:
        box(w,h,t,'satin',col or FRONT,x,y,z,b=.003,skip='-z')['edge']=1; handle(hx,hy,z+t/2,hl,True)
        if extra: extra()
        with opened(): plane(w-.006,h-.006,'satin',col or FRONT,x,y,z-t/2,ry=pi)
    return D['id']
def logo3d(w,x=0,y=0,z=0,ry=0,depth=.02):
    # the Bioinformatika logo as raised letters
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    D=LOGO['wide3d']; k=w/D['w']; lift=dict(gd=.0025,bd=.0025,gl=.0045,bl=.0045)
    with at(x,y,z,ry):
        for l in D['layers']:
            d=depth+lift.get(l['name'],0) if not l['name'].startswith('w') else depth*.7; m=Mesh(); lo=depth if l['name'] in lift else 0
            for o,hs in l['poly']:
                R=[np.array(r,float)*[k,-k]+[-w/2,D['h']*k/2] for r in [o]+hs]; tri=np.array(tessellate_polygon([[Vector((p[0],p[1],0)) for p in r] for r in R])); P=np.vstack(R); a,b,c=P[tri[:,0]],P[tri[:,1]],P[tri[:,2]]; cr=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); tri=np.where(cr[:,None]<0,tri[:,::-1],tri); q=P-P.min(0); W,H=q.max(0); m.add(np.c_[P,np.full(len(P),d)],[(0,0,1)]*len(P),tri,q,(q,W,H))
                for i,r in enumerate(R):
                    A=np.sum(r[:,0]*np.roll(r[:,1],-1)-np.roll(r[:,0],-1)*r[:,1]); r=r if (A>0)==(i==0) else r[::-1]; e=np.roll(r,-1,0)-r; n=np.c_[e[:,1],-e[:,0]]; n/=np.maximum(1e-9,np.linalg.norm(n,axis=1))[:,None]; n=n+np.roll(n,1,0); n/=np.maximum(1e-9,np.linalg.norm(n,axis=1))[:,None]; r=np.vstack([r,r[:1]]); n=np.vstack([n,n[:1]]); s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(r,axis=0),axis=1))]); N=len(r); V=np.stack([np.c_[r,np.full(N,lo)],np.c_[r,np.full(N,d)]],1).reshape(-1,3); Q=np.stack([np.c_[s,np.zeros(N)],np.c_[s,np.full(N,d-lo)]],1).reshape(-1,2); j=np.arange(N-1)*2; m.add(V,np.repeat(np.c_[n,np.zeros(N)],2,0),np.vstack([np.c_[j,j+2,j+3],np.c_[j,j+3,j+1]]),Q,(Q,s[-1],d-lo))
            emit(m,'satin',tuple((v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in l['col']),lm=.5)
LOGO=json.load(open('/home/claude/lab3d/brand/logo.json'))

# ===================================================================== room shell
def room():
    with group('room'):
        plane(8.4,6.6,'floor',0xffffff,0,0,.7,rx=-pi/2)
        plane(8.4,6.6,'ceiling',0xffffff,0,CH,.7,rx=pi/2)
        wall(8.4,CH,[],WHITE,XW,0,ZN,0)                                             # north
        wall(6.6,CH,[],WHITE,XW,0,ZS,pi/2)                                          # west
        wall(6.6,CH,[(1.1,1.0,3.5,2.35)],0xb7c8cd,XE,0,ZN,-pi/2)                    # east, window z -1.5..0.9
        wall(8.4,CH,[(.45,0,1.45,2.12),(3.7,1.0,5.7,2.2)],WHITE,XE,0,ZS,pi)         # south, door x 2.75..3.75, frosted window x -1.5..0.5
        for x,z,w,d in ((0,ZN+.008,8.4,.016),(XW+.008,.7,.016,6.6),(XE-.008,.7,.016,6.6)): box(w,.1,d,'matte',0x6f7c83,x,.05,z,skip='-y')
        for a,b in ((XW,2.72),(3.78,XE)): box(b-a,.1,.016,'matte',0x6f7c83,(a+b)/2,.05,ZS-.008,skip='-y')
        # ceiling fittings
        for x in (-2.4,0,2.4):
            for z in (-1.1,.7,2.5):
                box(1.21,.014,.61,'satin',WHITE,x,CH-.004,z); plane(1.15,.55,'lamp',0xffffff,x,CH-.0125,z,rx=pi/2)
        for x,z in ((-1.5,1.3),(.9,-.5),(3.3,1.3)):
            for i,s in enumerate((.58,.46,.34,.22,.1)):
                with at(x,CH-.006-.003*i,z):
                    for a in range(4):
                        with at(ry=a*pi/2): box(s,.004,.035,'satin',WHITE,0,0,s/2-.017,rx=-.5)
            plane(.56,.56,'matte',0x59646a,x,CH-.002,z,rx=pi/2)
        for x,z in ((-3,.4),(1.2,1.6),(-.6,3.4),(3,-.4)): cyl(.03,.012,'satin',WHITE,x,CH-.006,z,b=.004); cyl(.008,.03,'metal',STEEL,x,CH-.025,z,seg=12); cyl(.016,.003,'metal',STEEL,x,CH-.042,z,seg=16)
        for x,z in ((-1.2,.1),(2.1,3.2)): cyl(.052,.032,'satin',WHITE,x,CH-.016,z,b=.01); cyl(.03,.012,'satin',LGREY,x,CH-.036,z,b=.004); box(.005,.004,.005,'glow',0xff3b30,x+.018,CH-.043,z)
        window(); door(); frosted(); safety(); south_wall(); clinic(); north_wall()

def window():
    x=XE; z0,z1,y0,y1=-1.5,.9,1.0,2.35; W=z1-z0; zc=(z0+z1)/2; yc=(y0+y1)/2
    plane(W+1.6,y1-y0+1.2,'sky',0xffffff,x+.75,yc,zc,ry=-pi/2)
    for z,w in ((z0+.02,.04),(z0+W/3,.05),(z0+2*W/3,.05),(z1-.02,.04)): box(.07,y1-y0,w,'satin',0xe9edee,x+.06,yc,z,b=.004)
    for y in (y0+.02,y1-.02): box(.07,.04,W,'satin',0xe9edee,x+.06,y,zc,b=.004)
    for a,b,c,d in ((0,y0,W,0),(0,y1,W,pi)): plane(W,.1,'wall',OFF,x+.05,a+b,zc,ry=-pi/2,rx=-pi/2 if d==0 else pi/2)
    for z,s in ((z0,1),(z1,-1)): plane(.1,y1-y0,'wall',OFF,x+.05,yc,z,ry=0 if s>0 else pi)
    box(.2,.03,W+.12,'satin',0xf0f1ee,x-.06,y0-.014,zc,b=.005)['op']=2
    plane(W-.04,y1-y0-.04,'glass',0xffffff,x+.07,yc,zc,ry=-pi/2)
    for i in range(3):                                                              # venetian blinds
        zz=z0+W*(i+.5)/3; box(.045,.035,W/3-.02,'satin',0xf4f4f0,x-.005,y1-.02,zz,b=.004); n=24
        for k in range(n): box(.044,.0014,W/3-.03,'satin',0xf2f2ec,x-.005,y1-.06-k*.0445,zz,rz=.62)
        box(.03,.014,W/3-.03,'satin',0xf4f4f0,x-.005,y1-.06-n*.0445,zz,b=.003)
        for s in (-.27,.27): box(.0015,n*.0445,.0015,'matte',0xd9d9d2,x-.027,y1-.05-n*.0222,zz+s)

def door():
    with at(3.25,0,ZS,pi):
        for s in (-1,1): box(.06,2.18,.14,'satin',0x66757d,s*.529,1.09,.0,b=.005)['op']=2
        box(1.12,.06,.14,'satin',0x66757d,0,2.15,.001,b=.005)['op']=2
        with part('door','hinge',-.495,1.05,-.02,axis=(0,1,0),rng=[0,1.72],grip=(.36,1.07,.05),grip2=1,snd='door') as D:
            for w,h,x,y in ((.61,2.1,-.185,1.055),(.11,2.1,.435,1.055),(.26,.21,.25,2.0),(.26,.94,.25,.475)): box(w,h,.045,'wood',0xffffff,x,y,-.02,uvs=1)
            for x in (.13,.37): box(.022,.95,.054,'satin',0x4b585f,x,1.42,-.02,b=.003)
            for y in (.955,1.885): box(.26,.022,.054,'satin',0x4b585f,.25,y,-.02,b=.003)
            plane(.22,.91,'glass',0xffffff,.25,1.42,-.02)
            for z,ry in ((.0035,0),(-.0435,pi)):
                with at(0,0,z,ry): box(.94,.2,.003,'metal',STEEL,0,.13,0); decal('door',.56,x=-.185 if ry==0 else .185,y=1.6,z=.0006)
            for z,q in ((.006,1),(-.046,-1)): box(.045,.19,.008,'metal',STEEL,.415,1.03,z,b=.003); cyl(.009,.012,'metal',0x9da4a8,.415,.97,z+q*.006,rx=pi/2,seg=16)
            box(.24,.05,.05,'satin',0x8f9aa0,-.32,2.03,.03,b=.008); box(.02,.012,.24,'metal',STEEL,-.22,2.065,.12,ry=.5)
        with part('lever','child',.425,1.07,-.02,axis=(0,0,1),parent=D['id']):
            for z in (.05,-.09): cyl(.0095,.13,'metal',STEEL,.365,1.07,z,rz=pi/2,seg=12,b=.003); cyl(.0095,.05,'metal',STEEL,.425,1.07,(z-.022) if z>0 else z+.022,rx=pi/2,seg=12)
        for y in (.3,1.05,1.85): cyl(.008,.09,'metal',STEEL,-.495,y,.008,seg=10)
        box(.46,.19,.05,'satin',0xeef2ef,0,2.42,.03,b=.006); decal('exit',.44,y=2.42,z=.0555)
        box(.09,.09,.01,'satin',WHITE,.63,1.15,.005,b=.003)
        with part('switch','press',.63,1.15,.01,axis=(1,0,0),turn=-.22,snd='switch'): box(.058,.056,.007,'satin',OFF,.63,1.15,.0125,b=.002)
        box(.09,.12,.02,'satin',WHITE,.63,1.45,.01,b=.004); decal('d_room',.072,x=.63,y=1.46,z=.0205); mark('switch',.63,1.15,.02)                                                                   # room thermostat
    with at(3.25,0,ZS-.52): box(1.04,.006,.64,'satin',0xffffff,0,.003,0,b=.002,skip='-y'); box(1.1,.003,.7,'matte',0x2f383d,0,.0015,0,skip='-y'); decal('logo',.86,y=.0064,rx=-pi/2)   # entrance mat
    corridor()
def corridor():
    # what you see when the door opens
    x0,x1,z0,z1,h=1.7,4.75,ZS+.07,6.1,2.55; W=x1-x0; xc=(x0+x1)/2; d=z1-z0; zc=(z0+z1)/2
    plane(W,d,'floor',0xffffff,xc,0,zc,rx=-pi/2,lm=.7); plane(1.0,.14,'floor',0xffffff,3.25,.0005,ZS,rx=-pi/2); plane(W,d,'ceiling',0xffffff,xc,h,zc,rx=pi/2,lm=.7)
    plane(W,h,'wall',WHITE,xc,h/2,z1,ry=pi,lm=.8); plane(d,h,'wall',0xb7c8cd,x0,h/2,zc,ry=pi/2,lm=.7); plane(d,h,'wall',WHITE,x1,h/2,zc,ry=-pi/2,lm=.7)
    for a,b,c,e in ((x0,2.7,0,h),(3.8,x1,0,h),(2.7,3.8,2.17,h)): plane(b-a,e-c,'wall',WHITE,(a+b)/2,(c+e)/2,z0-.001,lm=.7)['op']=2
    box(W,.1,.016,'matte',0x6f7c83,xc,.05,z1-.008,skip='-y'); box(.016,.1,d,'matte',0x6f7c83,x0+.008,.05,zc,skip='-y'); box(.016,.1,d,'matte',0x6f7c83,x1-.008,.05,zc,skip='-y')
    box(1.21,.014,.61,'satin',WHITE,3.25,h-.004,zc); plane(1.15,.55,'lampbar',0xffffff,3.25,h-.0125,zc,rx=pi/2)
    logo3d(1.75,3.25,1.62,z1,ry=pi); 
    with at(x0,1.5,zc+.1,pi/2): decal('ptable',1.15,z=.006)
    with at(x1,1.5,zc,-pi/2): decal('rules',.42,z=.006)
def frosted():
    with at(-.5,1.6,ZS,pi):
        for y in (-.62,.62): box(2.08,.05,.1,'satin',0x66757d,0,y,.0,b=.005)
        for x in (-1.02,0,1.02): box(.05,1.2,.1,'satin',0x66757d,x,0,0,b=.005)
        box(2.1,.025,.16,'satin',0xf0f1ee,0,-.655,.05,b=.005)
    plane(2.0,1.2,'frostpane',0xffffff,-.5,1.6,ZS+.012,ry=pi)
    mark('frost',-.5,1.6,ZS+.01)

def safety():
    # gloves, glasses, coats, signs
    with at(1.85,0,ZS,pi):
        box(.98,.028,.2,'satin',0xf0f1ee,0,1.1,.1,b=.005)
        for s in (-.4,.4): box(.03,.13,.16,'metal',STEEL,s,1.02,.085,b=.004)
        for i,(x,c) in enumerate(((.27,.0),)):
            pass
        for i in range(2): box(.245,.11,.125,'satin',BLUE,.27,1.17+i*.112,.1,b=.003); decal('gloves',.235,.105,x=.27,y=1.17+i*.112,z=.1635)
        torus(.04,.006,'satin',0xd9e6f5,.27,1.341,.1,rx=0); ball(.036,'matte',0x3f74d8,.27,1.33,.1,lo=0,hi=80,sy=1.1,seg=16)
        mark('gloves',.27,1.37,.1)
        box(.2,.012,.13,'gloss',0xdfe9ec,-.12,1.12,.1,b=.004); box(.02,.09,.02,'gloss',0xdfe9ec,-.12,1.17,.075,b=.004); mark('goggles',-.12,1.215,.1)
        for i,n in enumerate(('s_eye','s_glove','s_food')): decal(n,.2,x=.27-i*.26,y=1.74,z=.004)
        box(.3,.24,.2,'gloss',YEL,-.36,1.235,.1,b=.012); decal('sharps',.2,x=-.36,y=1.24,z=.2015); box(.31,.03,.21,'gloss',RED,-.36,1.37,.1,b=.006)
    with at(.93,0,ZS,pi):
        box(.62,.09,.02,'satin',0xc49a66,0,1.78,.01,b=.004)
        for x in (-.2,.0,.2): cyl(.006,.05,'chrome',STEEL,x,1.775,.045,rx=pi/2,seg=10); ball(.011,'chrome',STEEL,x,1.775,.07,seg=12)
        for cx,cc,ct in ((-.2,0xf6f6f2,.05),(.2,0xf2f3f0,-.08)):
            with part('coat','swing',cx,1.775,.06,grip=(cx,1.3,.17),snd='cloth'): coat(cx,1.76,.1,cc,ct)
def coat(x,y,z,col,tw):
    # hanging laboratory coat made from one folded sheet plus sleeves
    nu,nv=33,15; V=[];N=[];Q=[]
    def pt(a,t):
        w=.075+.17*min(1,t*4.2)**.7+.02*t; d=.028+.05*min(1,t*3)+.02*t; f=1+(.05+.13*t)*math.sin(a*7+t*1.7+tw*20)+.05*t*math.sin(a*13+tw*9)
        return np.array([x+w*math.cos(a)*f+tw*t*.2, y-t*1.06, z+d*math.sin(a)*f])
    for i in range(nu):
        a=2*pi*i/(nu-1)
        for j in range(nv):
            t=j/(nv-1); p=pt(a,t); da=pt(a+.02,t)-p; dt=pt(a,t+.01)-p; n=np.cross(da,dt); n/=max(1e-9,np.linalg.norm(n)); V.append(p);N.append(n);Q.append((i/(nu-1)*1.1,t*1.06))
    m=Mesh(); m.add(V,N,quadgrid(nu,nv),Q,(Q,1.1,1.06)); emit(m,'matte',col)
    for s in (-1,1): tube([(x+s*.17,y-.1,z+.01),(x+s*.235,y-.3,z+.03),(x+s*.225,y-.52,z+.05),(x+s*.235,y-.68,z+.045)],[.05,.05,.047,.05,.048]+[.047]*20,'matte',col,ring=10,k=8,caps=True)
    tube([(x-.05,y-.03,z+.03),(x-.03,y-.25,z+.085),(x,y-.42,z+.1)],.009,'matte',0xe4e5e0,ring=6); tube([(x+.05,y-.03,z+.03),(x+.03,y-.25,z+.085),(x,y-.42,z+.1)],.009,'matte',0xe4e5e0,ring=6)
    for k in range(4): cyl(.008,.004,'gloss',0xd8dcd8,x+tw*.1,y-.48-k*.13,z+.104+.012*k,rx=pi/2,seg=10)
    box(.09,.1,.004,'matte',0xe9eae6,x-.1,y-.3,z+.087,ry=-.35); decal('icon',.052,x=x-.1-.0008,y=y-.31,z=z+.0893,ry=-.35); box(.008,.09,.006,'gloss',BLUE,x-.11,y-.265,z+.093,ry=-.35)

def south_wall():
    with at(-2.3,1.55,ZS,pi):                                                       # notice board
        box(1.2,.9,.02,'matte',0xa9885c,0,0,.01);
        for s in (-1,1): box(1.24,.03,.03,'metal',STEEL,0,s*.45,.015,b=.003)['op']=2; box(.03,.9,.03,'metal',STEEL,s*.605,0,.014,b=.003)['op']=2
        decal('booking',.36,x=.36,y=.2,z=.0215,rz=.02); decal('notes',.27,x=-.02,y=.1,z=.0215,rz=-.02); decal('rules',.27,x=-.37,y=.12,z=.0215); decal('signature',.42,x=.3,y=-.24,z=.0218,rz=-.015); decal('inspect',.12,x=-.02,y=-.27,z=.0216,rz=.05); decal('book',.2,x=-.35,y=-.27,z=.0216,rz=.03)
        for x,y in ((.36,.36),(-.02,.29),(-.37,.31),(.3,-.1),(-.02,-.22),(-.35,-.2)): ball(.007,'gloss',rnd.choice((RED,BLUE,YEL,GREEN)),x,y,.026,seg=10)
    with at(-3.7,0,ZS,pi):                                                          # storage cupboard
        with opened(2):
            for sx in (-1,1): box(.02,2.0,.42,'satin',0xd3dadd,sx*.461,1.0,.22,b=.004)
            box(.94,.06,.42,'satin',0xd3dadd,0,1.97,.22,b=.004); box(.94,.08,.42,'satin',0xd3dadd,0,.04,.22,b=.004); recess(.896,1.86,.4,.081,0xdbe1e3,.4,.425)
            for y in (.5,.95,1.4):
                box(.898,.016,.38,'satin',0xd3dadd,0,y,.215,lm=.5)
        with behind([leaf(.455,1.88,sx*.231,1.02,sx,sx*.03,1.05,hl=.2,z=.437) for sx in (-1,1)]):
            for y,q in ((.081,3),(.508,3),(.958,2),(1.408,3)):
                for i in range(q): stuff(-.28+i*.26+rs.uniform(-.03,.03),y,.24+rs.uniform(-.04,.03))
        with free('carton',-.2,2.0,.22,'card'): box(.4,.26,.32,'matte',0xc7a678,-.2,2.13,.22,b=.004); decal('exbox',.24,x=-.2,y=2.14,z=.381)
        with free('carton',.24,2.0,.22,'card'): box(.34,.2,.3,'matte',0xcfae80,.24,2.1,.22,b=.004)
    with at(-3.05,1.5,ZS,pi):                                                       # first aid cabinet
        with opened(2):
            for sx in (-1,1): box(.012,.34,.11,'satin',0xf4f5f2,sx*.144,0,.055)
            for sy in (-1,1): box(.276,.012,.11,'satin',0xf4f5f2,0,sy*.164,.055)
            plane(.28,.32,'satin',0xe4e8e8,0,0,.002); box(.276,.006,.1,'satin',0xf4f5f2,0,.01,.052)
        with behind([leaf(.3,.34,0,0,-1,.115,0,'aid',1.9,0xf4f5f2,.05,.117,.012,lambda: decal('s_aid',.17,z=.1235,y=.02,x=-.02))]):
            for x,y,w,h,c in ((-.08,-.157,.09,.08,0xffffff),(.03,-.157,.08,.1,0x2b9a57),(-.07,.0135,.1,.06,0xf4f4f0),(.06,.0135,.07,.09,0xd8e6f2)):
                with free('box',x,y,.055,'card'): box(w,h,.07,'satin',c,x,y+h/2,.055,b=.003); box(.026,.007,.001,'matte',RED if c!=0x2b9a57 else 0xffffff,x,y+h/2,.0906); box(.007,.026,.001,'matte',RED if c!=0x2b9a57 else 0xffffff,x,y+h/2,.0907)
        mark('firstaid',0,.2,.06)
    with at(2.5,0,ZS,pi):                                                           # fire extinguisher
        box(.05,.1,.024,'metal',STEEL,0,.95,.012); box(.05,.03,.05,'metal',STEEL,0,1.0,.03,b=.004); decal('s_ext',.16,y=1.74,z=.004); mark('extinguisher',0,1.2,.1)
        with free('extinguisher',0,.62,.13,'metal'):
            with at(0,0,.035):
                lathe([(1e-6,0),(.068,0),(.075,.01),(.075,.36),(.066,.405),(.03,.435),(.02,.44),(.02,.46)],26,'gloss',0xc4231a,0,.62,.095,thr=50); cyl(.014,.03,'metal',STEEL,0,1.095,.095,seg=12); box(.02,.02,.1,'metal',0x22272a,0,1.115,.12,b=.004); box(.016,.012,.12,'metal',0x22272a,0,1.14,.125,b=.003,rx=.25); cyl(.017,.012,'metal',STEEL,.022,1.1,.115,rx=pi/2,seg=16)
                tube([(0,1.1,.11),(.06,1.08,.14),(.085,.95,.13),(.075,.78,.125)],.0095,'matte',INK,ring=8); cyl(.014,.09,'matte',INK,.075,.74,.125,r2=.009,seg=12); wrap('icon',.0756,.08,0,.86,.095,62)
def clinic():
    with at(XE,1.55,2.15,-pi/2): box(1.76,1.035,.05,'satin',INK,0,0,.045,b=.008); box(.7,.4,.03,'matte',0x20262a,0,0,.012)
    mark('clinic',XE-.0715,1.55,2.15); MARKS['clinic'][3]=round(-pi/2,4)
def north_wall():
    box(4.72,.026,.19,'satin',0xf0f1ee,-.18,1.565,ZN+.095,b=.005)                      # long shelf with the light bar below it
    for x in (-2.4,-1.2,0,1.2,2.05): box(.016,.045,.15,'metal',STEEL,x,1.53,ZN+.077,b=.003)
    box(4.4,.018,.035,'satin',OFF,-.18,1.543,ZN+.13); box(4.34,.004,.024,'lampbar',0xffffff,-.18,1.532,ZN+.13)
    box(1.62,.8,.022,'metal',0xb9c0c4,-.12,2.02,ZN+.012,b=.004); mark('board',-.12,2.02,ZN+.0245)       # progress board
    with at(-1.85,2.05,ZN): decal('how',.5,z=.006);
    with at(-1.27,2.05,ZN): decal('cval',.46,z=.006)
    cyl(.15,.03,'satin',0x2f383d,1.02,2.35,ZN+.015,rx=pi/2,seg=44,b=.006); cyl(.138,.004,'matte',0xfbfbf8,1.02,2.35,ZN+.0305,rx=pi/2,seg=44)
    for i in range(12):
        with at(1.02,2.35,ZN+.0335,rz=i*pi/6): box(.007 if i%3==0 else .004,.024 if i%3==0 else .014,.001,'matte',INK,0,.12,0)
    mark('clock',1.02,2.35,ZN+.036)
    with at(1.02,1.88,ZN): decal('read',.44,z=.006)
    # wall cabinet with glass doors
    with at(1.92,1.96,ZN):
        for x in (-.44,.44): box(.02,.78,.32,'satin',FRONT,x,0,.16,b=.003)
        for y in (-.38,0,.38): box(.86,.02,.31,'satin',FRONT,0,y,.155)
        plane(.86,.76,'satin',OFF,0,0,.004); ids=[]
        for s in (-1,1):
            with part('cabinet','hinge',s*.436,0,.329,axis=(0,s,0),rng=[0,1.75],grip=(s*.035,-.2,.36),snd='cup') as q:
                ids.append(q['id'])
                for y in (-.365,.365): box(.43,.04,.018,'satin',FRONT,s*.219,y,.328,b=.003)
                for x in (.02,.418): box(.04,.70,.018,'satin',FRONT,s*x+s*.0,0,.329,b=.003)
                plane(.36,.7,'glass',0xffffff,s*.219,0,.329); handle(s*.035,-.2,.338,.12,True)
        with behind(ids):
            for f,x,z,a in ((flask,-.3,.17,(.9,)),(flask,-.12,.16,(.7,)),(beaker,.06,.17,(.045,.1)),(beaker,.2,.15,(.036,.085)),(cylg,.34,.16,(.3,))):
                with free(f.__name__,x,-.37,z,'glass'): f(x,-.37,z,*a)
            for i in range(5):
                with free('bottle',-.33+i*.16,.01,.15,'glass'): bottle(-.33+i*.16,.01,.15,.8,rnd.choice(('amber','clear','white')),rnd.choice((BLUE,RED,INK)),rnd.choice(('b_gly','b_kcl','b_sucr','b_zn','b_imid','b_phos')))
    # things standing on the long shelf, on both sides of the board
    for i,(x,k,l) in enumerate(((-2.38,'white','b_nacl'),(-2.27,'white','b_tris'),(-2.16,'amber','b_hepes'),(-1.02,'clear','b_edta'))):
        with free('bottle',x,1.578,ZN+.1,'glass'): bottle(x,1.578,ZN+.1,.85,k,(BLUE,RED,INK,ORA)[i],l)

# ===================================================================== small glassware and bottles
def bottle(x,y,z,s=1.0,kind='clear',cap=BLUE,label=None,fill=.65,liq=0xbfe0e8,open_=False,face=0,ry=0):
    with at(x,y,z,ry,s=s):
        prof=[(1e-6,.002),(.036,0),(.0425,.006),(.0425,.112),(.037,.134),(.019,.15),(.0185,.166)]
        if kind=='clear':
            lathe(prof,20,'glass',0xffffff,thr=50); lathe([(1e-6,.005),(.038,.005),(.0402,.01),(.0402,.006+.106*fill),(1e-6,.006+.106*fill)],20,'gloss',liq,thr=30)
        elif kind=='amber': lathe(prof,20,'gloss',0x5a2c0c,thr=50)
        else: lathe(prof,20,'satin',0xf2f3ef,thr=50)
        if not open_: lathe([(1e-6,.186),(.02,.186),(.0225,.183),(.0225,.16),(.021,.158)][::-1],20,'satin',cap,b=0,thr=50)
        if label: wrap(label,.0431,.0495,0,.061,0,125,face)
def flask(x,y,z,s=1.0,liq=None):
    with at(x,y,z,s=s):
        lathe([(1e-6,.001),(.042,0),(.048,.006),(.046,.014),(.016,.095),(.0145,.13),(.018,.136)],26,'glass',0xffffff,thr=60)
        if liq: lathe([(1e-6,.004),(.043,.004),(.044,.012),(.031,.045),(1e-6,.045)],26,'gloss',liq,thr=30)
def beaker(x,y,z,r=.04,h=.095,liq=None,f=.55):
    with at(x,y,z):
        lathe([(1e-6,.0015),(r-.004,0),(r,.005),(r,h),(r+.0025,h+.002)],28,'glass',0xffffff,thr=60)
        if liq: lathe([(1e-6,.004),(r-.003,.004),(r-.003,h*f),(1e-6,h*f)],28,'gloss',liq,thr=30)
def cylg(x,y,z,h=.28,r=.014,liq=None):
    with at(x,y,z):
        lathe([(1e-6,.0),(.036,0),(.036,.006),(r+.002,.012),(r,.016),(r,h),(r+.003,h+.003)],22,'glass',0xffffff,thr=40)
        if liq: lathe([(1e-6,.016),(r-.0015,.016),(r-.0015,h*.5),(1e-6,h*.5)],18,'gloss',liq,thr=30)
def washbottle(x,y,z,col,label):
    with at(x,y,z): lathe([(1e-6,0),(.036,0),(.04,.005),(.04,.13),(.03,.155),(.018,.165)],24,'satin',0xf4f6f4,thr=45); cyl(.021,.026,'satin',col,0,.178,0,b=.003); tube([(0,.19,0),(0,.225,0),(.025,.235,0),(.075,.21,0)],[.004]*17+[.0018]*8,'satin',0xf4f6f4,ring=8); wrap(label,.0406,.05,0,.07,0,140)
def tipbox(x,y,z,ry,label,col):
    with at(x,y,z,ry): box(.125,.07,.085,'satin',col,0,.035,0,b=.005); box(.127,.03,.087,'gloss',0xe9f0f2,0,.087,0,b=.005); decal(label,.075,x=0,y=.035,z=.0428)
def book(x,y,z,ry,w,h,t,col):
    with at(x,y,z,ry): box(w,t,h,'satin',col,0,t/2,0,b=.002); box(w-.006,t-.006,h-.006,'matte',0xf4f1e6,.003,t/2,0)

# ===================================================================== benches
def socket(x,y,z):
    with at(x,y,z):
        box(.146,.086,.012,'satin',WHITE,0,0,.006,b=.003)
        for s in (-.036,.036):
            for dx,dy,w,h in ((0,.012,.004,.009),(-.011,-.01,.009,.004),(.011,-.01,.009,.004)): box(w,h,.002,'matte',INK,s+dx,dy-.004,.0122)
            box(.012,.02,.004,'satin',OFF,s+.0,.03,.0125,b=.001)
def bench(L,D,mods,trunk=True,both=False,hole=None):
    # local frame: x 0..L along the wall, wall at z=0, front towards +z
    if hole is None: box(L,.034,D,'bench',0xffffff,L/2,TOP-.017,D/2,b=.007,uvs=1)
    else:                                                                           # top with an opening for the sink
        x0,x1,z0,z1=hole; e=D-.013; box(L,.034,.02,'bench',0xffffff,L/2,TOP-.017,D-.01,b=.007,uvs=1)
        for a,b,c,d in ((0,x0,0,e),(x1,L,0,e),(x0,x1,0,z0),(x0,x1,z1,e)): plane(b-a,d-c,'bench',0xffffff,(a+b)/2,TOP,(c+d)/2,rx=-pi/2,uvs=1); plane(b-a,d-c,'satin',0x3a4146,(a+b)/2,TOP-.034,(c+d)/2,rx=pi/2,lm=.2)
    if trunk:
        box(L,.09,.012,'satin',0x4a5359,L/2,TOP+.045,.006); box(L,.1,.055,'satin',0xf0f1ee,L/2,1.12,.0275,b=.005)
        for i in range(int(L/.62)): socket(.33+i*.62,1.12,.055)
    if not both:
        for x in (.0075,L-.0075): box(.017,.77,D-.07,'satin',0xb9c2c6,x,.5,(D-.07)/2+.005,lm=.5)['op']=2
    x=0
    with dense(.55):
        for w,k in mods:
            c=x+w/2; x+=w
            if k=='gap': continue
            for f in ((1,) if not both else (1,-1)):
                zf=D-.055 if f>0 else .055; ry=0 if f>0 else pi; dep=(D-.09) if not both else D/2-.062
                with at(c,0,zf,ry):
                    recess(w-.038,.768,dep,.117,z=-.0105); box(w,.1,.02,'matte',0x3a4146,0,.05,-.06)
                    for sx in (-1,1): box(.018,.768,.012,'satin',0x7d888d,sx*(w/2-.009),.501,-.0165,lm=.4)
                    if k=='drawers':
                        for y,h in ((.79,.16),(.60,.2),(.385,.21),(.18,.18)): drawer(w,y,h,dep)
                    elif k=='door':
                        with behind([leaf(w-.012,.75,0,.495,-1,w/2-.05,.72)]): inside(w,dep)
                    elif k in('doors','sink'):
                        if k=='doors': drawer(w,.795,.158,dep)
                        else: box(w-.012,.15,.018,'satin',FRONT,0,.795,0,b=.003)
                        with behind([leaf(w/2-.009,.6,s*(w/4),.41,s,s*.035,.6) for s in (-1,1)]): inside(w,dep,.45 if k=='doors' else 0)
def inside(w,dep,sh=.5):
    if sh: box(w-.04,.014,dep-.06,'satin',0xc9d0d3,0,sh,-dep/2-.03,skip='-y',lm=.5)
    for y in ((.118,sh+.007) if sh else (.118,)):
        for i in range(rs.choice((1,2,2))): stuff(-w/2+.15+i*.24+rs.uniform(-.03,.03),y,-.14-rs.random()*.1)
def under_gap(x0,x1,D):
    with dense(.5):
        for x in (x0+.012,x1-.012): box(.024,.88,D-.1,'satin',0xb9c2c6,x,.44,D/2-.03)
        box(x1-x0,.88,.02,'satin',0xc5ccd0,(x0+x1)/2,.44,.03)

def north_bench():
    with group('furn'):
        with at(-2.55,0,ZN):
            bench(4.75,.8,[(.6,'drawers'),(.6,'doors'),(.6,'door'),(.6,'drawers'),(.2,'gap'),(.95,'gap'),(.6,'drawers'),(.6,'doors')]); under_gap(2.4,3.55,.8)
        # computer under the bench
        with at(.05,0,-2.25): box(.19,.42,.43,'satin',0x22282c,0,.24,0,b=.006); box(.17,.01,.004,'glow',0x4fc3ff,0,.40,.2165);
        for k in range(7): box(.13,.005,.003,'matte',0x3b4347,.05,.13+k*.017,-2.0335)
        for x,z,r in ((.78,-1.5,.4),(-1.5,-1.2,2.0)): stool(x,z,r)
        with at(-2.75,0,-1.96): bin_(YEL,'labwaste')
        with at(4.062,0,1.115,-pi/2): cylinder(0,0)
def stool(x,z,r=0,h=.62):
    with at(x,0,z,r):
        with part('stool','stool',0,0,0,grp='sto',snd='roll') as q:
            cyl(.026,.24,'metal',STEEL,0,h-.16,0,seg=16); cyl(.034,.22,'satin',0x2b3338,0,.24,0,seg=16); torus(.2,.009,'chrome',STEEL,0,.27,0,seg=28,ring=6)
            for i in range(5):
                a=i*2*pi/5; box(.27,.026,.036,'chrome',STEEL,math.cos(a)*.135,.088,math.sin(a)*.135,b=.005,ry=-a,rz=-.09); cyl(.024,.034,'matte',INK,math.cos(a)*.268,.024,math.sin(a)*.268,rx=pi/2,ry=-a,seg=14)
                if i<4: box(.2,.008,.008,'chrome',STEEL,math.cos(a)*.1,.27,math.sin(a)*.1,ry=-a)
        with part('seat','seat',0,h,0,grp='sto',parent=q['id']): lathe([(1e-6,h-.03),(.16,h-.03),(.178,h-.015),(.178,h+.012),(.16,h+.03),(1e-6,h+.026)],28,'satin',0x2b3338,thr=50); box(.05,.012,.09,'satin',0x4a555b,.13,h-.036,0)
def put_under():
    with opened(): lathe([(1e-6,.62),(.118,.61),(.165,.585),(.168,.556)],30,'gloss',0xd9d9d4,thr=60,lm=.4)
def bin_(col,label):
    lathe([(1e-6,.01),(.135,.01),(.15,.02),(.165,.55),(.17,.555)],36,'gloss',col,thr=50); box(.09,.018,.09,'satin',INK,0,.02,.17,b=.005); lathe([(.162,.552),(.15,.03),(1e-6,.028)],30,'matte',0x3a3f42,thr=60,lm=.4)
    with part('bin','hinge',0,.56,-.165,axis=(-1,0,0),rng=[0,1.35],grip=(0,.6,.16),snd='bin'): lathe([(1e-6,.625),(.12,.615),(.168,.59),(.172,.56),(.17,.555)][::-1],34,'gloss',0xf4f4f0,thr=50); put_under()
    if 1: wrap(label,.1615,.13,0,.36,0,70); mark('bin',0,.68,0)
def cylinder(x,z):
    with at(x,0,z): lathe([(1e-6,.0),(.1,0),(.112,.012),(.112,1.2),(.1,1.3),(.06,1.37),(.03,1.385),(.03,1.42)],32,'gloss',0x4b565c,thr=50); lathe([(.1125,1.17),(.1005,1.3),(.0605,1.37)],32,'gloss',0x101316,thr=60); cyl(.014,.09,'metal',0xb08d3c,0,1.46,0,seg=14); cyl(.028,.02,'metal',0xb08d3c,.05,1.46,0,rz=pi/2,seg=16)
    with at(x,0,z):
        for dx,dy in ((.09,.04),(.13,-.02)): cyl(.027,.018,'metal',STEEL,dx,1.46+dy,.035,rx=pi/2,seg=20); cyl(.024,.002,'matte',0xfafaf6,dx,1.46+dy,.045,rx=pi/2,seg=20)
        box(.3,.03,.004,'matte',0xe06a14,0,.95,.114); box(.03,.05,.2,'metal',STEEL,-.13,.95,.0); box(.03,.05,.2,'metal',STEEL,.13,.95,.0); tube([(.05,1.5,.02),(.03,1.62,-.05),(.0,1.85,-.12),(.0,2.9,-.12)],.005,'satin',0x1c62b8,ring=6)

def west_bench():
    with group('furn'):
        with at(XW,0,2.45,pi/2):
            bench(4.0,.78,[(.8,'sink'),(.6,'drawers'),(.6,'doors'),(.6,'drawers'),(.8,'doors'),(.6,'drawers')],hole=(.18,.62,.22,.58))
            # two reagent shelves with a light bar
            for y in (1.52,1.92): box(3.0,.024,.27,'satin',0xf0f1ee,2.45,y,.135,b=.005); box(3.0,.03,.006,'metal',STEEL,2.45,y+.03,.262)
            for x in (.96,1.95,2.95,3.94): box(.018,.52,.2,'metal',0xaab2b7,x,1.7,.1,b=.003)
            box(2.9,.018,.035,'satin',OFF,2.45,1.5,.2); box(2.84,.004,.024,'lampbar',0xffffff,2.45,1.489,.2)
            row=['b_nacl','b_phos','b_kcl','b_tris','b_hepes','b_imid','b_edta','b_gly','b_sucr','b_zn','b_bsa','b_naoh','b_hcl','b_etoh']
            x=1.06
            for i,l in enumerate(row):
                k=('white','white','white','amber','white','amber','clear','clear','white','amber','white','clear','clear','clear')[i]; s=.9+rnd.random()*.25; z=.13+rnd.random()*.02
                with free('bottle',x,1.533,z,'glass'): bottle(x,1.533,z,s,k,rnd.choice((BLUE,RED,INK,ORA)),l,.4+rnd.random()*.45,rnd.choice((0xbfe0e8,0xd9eef2,0xcfe9d6)))
                x+=.098*s+.012
            for i in range(3):
                with free('box',2.75+i*.145,1.533,.13): tipbox(2.75+i*.145,1.533,.13,rnd.uniform(-.06,.06),'tips' if i<2 else 'tips10',BLUE if i<2 else RED)
            with free('box',2.82,1.632,.13): tipbox(2.82,1.632,.13,.05,'tips10',RED)
            with free('carton',3.3,1.533,.13,'card'): box(.2,.13,.18,'matte',0xd8b98c,3.3,1.598,.13,b=.003); decal('exbox',.13,x=3.3,y=1.6,z=.2203)
            for i in range(3):
                with free('beaker',3.52+i*.12,1.533,.13,'glass'): beaker(3.52+i*.12,1.533,.13,.05-.008*i,.12-.015*i)
            for i in range(4):
                with free('flask',1.12+i*.135,1.933,.13,'glass'): flask(1.12+i*.135,1.933,.13,1.25-.12*i,(None,0xe8b7c8,None,0xbfe0e8)[i])
            for i in range(3):
                with free('cylinder',1.72+i*.1,1.933,.12,'glass'): cylg(1.72+i*.1,1.933,.12,.2+.03*i,.015+.003*i)
            with free('carton',2.2,1.933,.13,'card'): box(.3,.18,.2,'matte',0xd8b98c,2.2,2.023,.13,b=.003); decal('exbox',.15,x=2.2,y=2.02,z=.2303)
            with free('carton',2.5,1.933,.13,'card'): box(.26,.15,.2,'matte',0xcfae80,2.5,2.008,.13,b=.003)
            for i in range(9):
                hb=.24+.02*rnd.random(); cb=rnd.choice((TEAL,BLUE,0x7b8a92,0x8a2d6b,0xc98a2b,0x33424a))
                with free('book',2.978+i*.034,1.932,.13,'book'): box(.03,hb,.17,'satin',cb,2.978+i*.034,1.932+hb/2,.13,b=.002); decal('icon',.022,x=2.978+i*.034,y=1.932+hb*.8,z=.2153)
            with free('box',3.44,1.932,.13): box(.24,.2,.2,'satin',0xe7ecee,3.44,2.032,.13,b=.006)
            with free('box',3.72,1.932,.13): box(.2,.14,.2,'satin',0xdde5e8,3.72,2.002,.13,b=.006)
            with at(2.0,2.53,.0): logo3d(1.55,z=.0)
            sink(.4);
            with at(.4,1.55,0): purifier()
def sink(x):
    with at(x,TOP,.4):
        W,D,H=.42,.34,.17                                                            # basin: rim, four walls, floor, drain
        for w,d,px,pz in ((.52,.05,0,-.195),(.52,.05,0,.195),(.05,.34,-.235,0),(.05,.34,.235,0)): box(w,.006,d,'metal',STEEL,px,.003,pz,skip='-y')
        plane(W,H,'metal',0xaab1b5,0,-H/2+.004,-D/2); plane(W,H,'metal',0xaab1b5,0,-H/2+.004,D/2,ry=pi); plane(D,H,'metal',0xaab1b5,-W/2,-H/2+.004,0,ry=pi/2); plane(D,H,'metal',0xaab1b5,W/2,-H/2+.004,0,ry=-pi/2); plane(W,D,'metal',0x9ca4a8,0,-H+.004,0,rx=-pi/2)
        cyl(.024,.003,'chrome',STEEL,0,-H+.006,0,seg=20); cyl(.014,.004,'matte',INK,0,-H+.0065,0,seg=16); mark('drain',0,-H+.008,0)
        cyl(.022,.03,'chrome',STEEL,0,.02,-.2,b=.004); tube([(0,.03,-.2),(0,.26,-.2),(0,.33,-.15),(0,.33,-.06),(0,.27,-.03)],.0095,'chrome',STEEL,ring=12,k=10); cyl(.012,.02,'chrome',STEEL,0,.262,-.028,seg=14); mark('tapout',0,.25,-.028)
        for s in (-1,1):
            cyl(.012,.02,'chrome',STEEL,s*.052,.016,-.2,seg=14)
            with part('tap','press',s*.052,.04,-.2,axis=(0,1,0),turn=s*1.1,snd='tap'): cyl(.0125,.03,'chrome',STEEL,s*.052,.042,-.2,seg=14); box(.014,.011,.085,'chrome',STEEL,s*.052,.057,-.178,b=.003)
        lathe([(1e-6,0),(.034,0),(.036,.004),(.036,.12),(.02,.14)],22,'gloss',0xf2d9e4,.2,.004,-.27,thr=45)
        with part('soap','press',.2,.158,-.27,axis=(0,-1,0),move=.011,snd='soap'): cyl(.011,.03,'satin',WHITE,.2,.158,-.27,seg=12); box(.012,.01,.045,'satin',WHITE,.2,.176,-.255,b=.003)
        mark('sink',0,.34,0)
def purifier():
    box(.3,.42,.2,'satin',WHITE,0,.1,.1,b=.014); box(.24,.12,.004,'gloss',0x0c1b22,0,.2,.2015); box(.16,.012,.002,'glow',0x59d3ff,0,.17,.2042); cyl(.006,.04,'chrome',STEEL,0,-.1,.235,seg=12); decal('b_water',.12,x=0,y=.055,z=.2012); mark('purout',0,-.12,.235)
    with part('purifier','press',0,-.06,.2,axis=(0,-1,0),move=.012,snd='tap'): box(.05,.05,.06,'satin',DGREY,0,-.06,.22,b=.006)

def island():
    with group('furn'):
        with at(-1.5,0,1.5):
            bench(2.2,.95,[(.55,'drawers'),(.55,'doors'),(.55,'drawers'),(.55,'doors')],trunk=False,both=True)
            for s in (-.011,2.211): box(.022,.885,.95,'satin',0x4f8b92,s,.4425,.475,lm=.6,b=.003)
            for x in (.12,2.08): box(.035,.62,.035,'metal',0xaab2b7,x,TOP+.31,.475,b=.003)
            for y in (.27,.6): box(2.1,.02,.26,'satin',0xf0f1ee,1.1,TOP+y,.475,b=.004)
            box(1.9,.05,.06,'satin',0xf0f1ee,1.1,TOP+.03,.475,b=.004)
            for x in (.5,1.1,1.7): socket(x,TOP+.032,.505) if False else None
            y=TOP+.281
            for i,(k,l,c) in enumerate((('clear','b_meoh',RED),('clear','b_acn',YEL),('amber','b_hcl',INK),('white','b_naoh',RED),('clear','b_etoh',ORA),('white','b_sucr',BLUE))):
                with free('bottle',.3+i*.115,y,.475,'glass'): bottle(.3+i*.115,y,.475,1.0,k,c,l,.7)
            for f,a in ((flask,(1.12,y,.47,1.3,0x9fd7c3)),(flask,(1.27,y,.49,1.1,0xf0c987)),(cylg,(1.4,y,.46,.26,.016,0xbfe0e8)),(beaker,(1.55,y,.47,.045,.11)),(beaker,(1.67,y,.48,.036,.09)),(beaker,(1.78,y,.46,.03,.075))):
                with free(f.__name__,*a[:3],'glass'): f(*a)
            y=TOP+.611
            with free('carton',.4,y,.475,'card'): box(.32,.15,.2,'matte',0xd8b98c,.4,y+.075,.475,b=.003); decal('exbox',.18,x=.4,y=y+.075,z=.5755)
            with free('box',.78,y,.475): box(.3,.12,.2,'satin',0x9fc3cf,.78,y+.06,.475,b=.006)
            for x,c,l in ((1.1,RED,'b_meoh'),(1.22,BLUE,'b_water'),(1.34,ORA,'b_etoh')):
                with free('washbottle',x,y,.475): washbottle(x,y,.475,c,l)
            with free('box',1.7,y,.475): box(.3,.13,.18,'satin',0xe7ecee,1.7,y+.065,.475,b=.006)
        for x,z,r in ((-.95,1.1,.3),(.25,2.88,1.2)): stool(x,z,r)
def east_bench():
    with group('furn'):
        with at(XE,0,-1.62,-pi/2): bench(2.6,.62,[(.65,'doors'),(.65,'drawers'),(.65,'gap'),(.65,'doors')],trunk=False); under_gap(1.3,1.95,.62)
        stool(3.3,.05,.8)
    with group('inst'):
        with at(XE,TOP,-1.62,-pi/2): hplc(.36,.3);
        with at(XE,TOP,-1.62,-pi/2):
            with at(1.0,0,.28,-.25): box(.2,.012,.15,'satin',INK,0,.006,0,b=.004); box(.04,.16,.02,'satin',INK,0,.09,-.03); box(.5,.31,.022,'satin',INK,0,.28,0,b=.005); decal('d_hplc',.47,.277,y=.283,z=.0118)
            with at(1.02,0,.5,-.15): keyboard()
            with at(1.75,0,.3): box(.42,.2,.34,'satin',0xe7e9e7,0,.1,0,b=.018); box(.36,.012,.22,'satin',DGREY,0,.206,-.02,b=.004); box(.3,.003,.2,'matte',0xfdfdfb,0,.216,.06,rx=.05); box(.09,.03,.004,'gloss',0x0c1b22,.13,.15,.1715)
            
            with free('book',2.25,0,.33,'book'): book(2.25,0,.33,.2,.21,.29,.02,TEAL)
            with free('book',2.26,.02,.33,'book'): book(2.26,.02,.33,.05,.19,.26,.025,0x7b8a92)
def hplc(x,z):
    with at(x,0,z):
        y=0
        for h,k in ((.14,'pump'),(.13,'auto'),(.16,'oven'),(.13,'det')):
            box(.36,h-.006,.42,'satin',WHITE,0,y+h/2,0,b=.012); box(.34,h-.04,.004,'satin',0xd4dbde,0,y+h/2,.2105); box(.012,.012,.002,'glow',0x35d07f,.15,y+h-.03,.213)
            if k=='pump':
                for s in (-.07,.02): cyl(.017,.025,'metal',STEEL,s,y+h/2,.222,rx=pi/2,seg=16); cyl(.008,.02,'metal',0x8b9499,s,y+h/2,.24,rx=pi/2,seg=12)
                tube([(-.07,y+h/2,.25),(-.05,y+.12,.27),(.0,y+.13,.26),(.02,y+h/2,.25)],.0018,'satin',0xf0c27a,ring=6)
            if k=='auto': box(.2,.07,.003,'gloss',0x182126,-.04,y+h/2,.2135);
            if k=='oven': cyl(.006,.15,'metal',STEEL,0,y+h/2,.225,rz=pi/2,seg=12);
            for s in (-.085,.085):
                if k=='oven': cyl(.01,.02,'metal',0x9aa3a8,s,y+h/2,.225,rz=pi/2,seg=12)
            if k=='det': decal('d_timer',.0,.0) if False else box(.08,.035,.002,'glow',0x0f6d86,-.1,y+h/2,.213)
            y+=h
        box(.38,.05,.3,'satin',0xd4dbde,0,y+.02,0,b=.01)
        for i in range(4): bottle(-.13+i*.088,y+.02,-.02,.95,'clear' if i<3 else 'amber',(BLUE,RED,INK,YEL)[i],('b_acn','b_water','b_meoh','b_buf')[i],.75,open_=False); tube([(-.13+i*.088,y+.19,-.02),(-.13+i*.088,y+.26,.03),(.1,y+.15,.2),(.17,.5,.23),(.16,.2,.23),(.02+.02*i,.1,.23)],.0016,'satin',0xe9e9e4,ring=5,k=6)
        mark('hplc',0,y+.28,.1)

def fridge():
    with group('furn'):
        with at(-3.86,0,-2.22,pi/2):
            box(.72,.12,.66,'satin',DGREY,0,.06,0,b=.004);
            for x in (-.346,.346): box(.03,1.8,.66,'satin',WHITE,x,1.02,0,b=.004)['op']=2
            box(.72,.16,.66,'satin',WHITE,0,1.99,0,b=.006); plane(.66,1.76,'satin',0xe9eef0,0,1.0,-.3); box(.72,1.9,.02,'satin',WHITE,0,1.05,-.33); plane(.66,.6,'satin',0xe9eef0,0,.125,0,rx=-pi/2)
            for y in (.45,.82,1.17,1.52): box(.655,.008,.52,'gloss',0xdce8ec,0,y,-.02); box(.655,.022,.006,'metal',STEEL,0,y+.005,.24)
            with part('fridge','hinge',.35,1.0,.345,axis=(0,1,0),rng=[0,1.5],grip=(-.31,1.05,.4),snd='fridge') as q:
                for s in (-1,1): box(.05,1.76,.035,'satin',0x2f383d,s*.33,1.01,.35,b=.004)
                for y in (.15,1.87): box(.71,.05,.035,'satin',0x2f383d,0,y,.349,b=.004)
                plane(.62,1.68,'glass',0xffffff,0,1.01,.355); handle(-.31,1.05,.368,.5,True); decal('icon',.09,x=.25,y=1.76,z=.3575)
            decal('d_fridge',.14,x=.18,y=1.99,z=.3312); decal('coldonly',.16,x=-.17,y=1.99,z=.3312); box(.6,.012,.02,'lampbar',0xffffff,0,1.885,.28)
            with behind([q['id']]):
                for i in range(5):
                    with free('bottle',-.26+i*.13,.1255,.05,'glass'): bottle(-.26+i*.13,.1255,.05,1.15,('clear','white','clear','clear','amber')[i],(BLUE,RED,BLUE,ORA,INK)[i],('b_pbs','b_bsa','b_tris','b_dialysis','b_imid')[i],.8)
                for i in range(4):
                    with free('bottle',-.24+i*.125,.455,.05,'glass'): bottle(-.24+i*.125,.455,.05,.95,('white','clear','amber','clear')[i],(BLUE,INK,RED,BLUE)[i],('b_bsa','b_buf','b_zn','b_edta')[i],.6)
                beaker(.2,.825,0,.075,.17,0xcfe6ea,.8); cyl(.02,.12,'satin',0xf5efd8,.2,.91,0,rz=.5,seg=14)          # dialysis in progress
                for i in range(2):
                    with free('rack',-.16,.825,-.05+i*.13): rack(-.16,.825,-.05+i*.13,.1*i,(TEAL,ORA)[i],3)
                for i in range(3):
                    with free('box',-.2+i*.18,1.175,.05): tipbox(-.2+i*.18,1.175,.05,.02*i,'tips10',(0xdfe5e7,RED,BLUE)[i])
                for i in range(6):
                    with free('bottle',-.27+i*.105,1.525,.06,'glass'): bottle(-.27+i*.105,1.525,.06,.75,rnd.choice(('amber','white','clear')),rnd.choice((BLUE,RED,ORA)),rnd.choice(('b_bsa','b_hepes','b_kcl')),.5)
            mark('fridge',0,2.12,.3)
def rack(x,y,z,ry,col,tubes=5,holes=(6,3)):
    with at(x,y,z,ry):
        nx,nz=holes; W,D=nx*.0275+.016,nz*.0275+.012; pts=[((i-(nx-1)/2)*.0275,(j-(nz-1)/2)*.0275) for i in range(nx) for j in range(nz)]
        plate([(-W/2,-D/2),(W/2,-D/2),(W/2,D/2),(-W/2,D/2)],[(a,b,.0088) for a,b in pts],.006,'satin',col,0,.036,0,deep=.03,hcol=0x1d2a30)
        for s in (-1,1): box(.005,.036,D,'satin',col,s*(W/2-.0025),.018,0)
        for s in (-1,1): box(W-.0102,.034,.004,'satin',col,0,.017,s*(D/2-.0025))
        plane(W-.01,D-.008,'satin',col,0,.0008,0,rx=pi/2)
        for a,b in rnd.sample(pts,min(tubes,len(pts))): cyl(.0072,.014,'gloss',0xe4eef0,a,.044,b,seg=12); cyl(.0098,.005,'satin',rnd.choice((0xe9eef0,0xf0d36a,0x8fc7e8,0xf0a3b4)),a,.0515,b,seg=14,b=.001)
        return pts

def hood():
    with group('furn'):
        with at(3.32,0,ZN):
            W,D=1.5,.84
            with at(-W/2,0,0):
                with dense(.55):
                    with at(W/2,0,D-.05):
                        recess(W-.05,.768,D-.12,.117,z=-.0105); [box(.024,.78,D-.1,'satin',0xb9c2c6,sx*(W/2-.012),.5,-(D-.1)/2-.012,lm=.6) for sx in (-1,1)]; box(W,.1,.02,'matte',0x3a4146,0,.05,-.06); box(W-.02,.12,.018,'satin',YEL,0,.8,0,b=.003); decal('s_flam',.1,x=.5,y=.8,z=.0095)
                        with behind([leaf(W/2-.016,.6,s*(W/4),.42,s,s*.04,.55,col=YEL,hl=.16) for s in (-1,1)]):
                            for i,(k,l,c) in enumerate((('amber','b_hcl',RED),('clear','b_acn',YEL),('clear','b_meoh',RED),('white','b_naoh',INK),('amber','b_etoh',ORA))):
                                with free('bottle',-.44+i*.2,.118,-.24,'glass'): bottle(-.44+i*.2,.118,-.24,1.3,k,c,l,.7)
            box(W,.04,D,'satin',0xd9dedf,0,.9,D/2,b=.008)
            for s in (-1,1): box(.07,1.45,D-.1,'satin',WHITE,s*(W/2-.0365),1.645,(D-.1)/2,b=.006)['op']=2; box(.075,1.45,.09,'satin',0xb9c5ca,s*(W/2-.0385),1.645,D-.09,b=.012)['op']=2
            box(W,.46,D-.06,'satin',WHITE,0,2.41,(D-.06)/2,b=.01)['op']=2; box(.42,.3,.42,'satin',0xd4dbde,0,2.76,.36); plane(W-.14,1.5,'satin',0xe3e8ea,0,1.66,.03)
            for y in (1.15,1.6,2.05): box(W-.2,.02,.006,'matte',0x4a555b,0,y,.034)
            with part('sash','slide',0,1.52,D-.075,axis=(0,1,0),rng=[-.56,.3],grip=(0,1.52,D-.05),snd='sash'): box(W-.16,.03,.03,'metal',STEEL,0,1.52,D-.07,b=.004); box(.3,.02,.02,'metal',STEEL,0,1.518,D-.048,b=.004); plane(W-.16,.66,'glass',0xffffff,0,1.85,D-.075);
            box(.4,.012,.03,'lampbar',0xffffff,0,2.17,.42)
            decal('d_hood',.13,x=W/2-.0375,y=1.62,z=D-.0442);
            for i,c in enumerate((GREEN,YEL,RED)): cyl(.009,.01,'gloss',c,W/2-.0375,1.52-i*.03,D-.042,rx=pi/2,seg=14)
            for i,c in enumerate((BLUE,YEL,GREEN)): cyl(.013,.02,'gloss',c,-W/2+.0375,1.45-i*.06,D-.036,rx=pi/2,seg=16)
            decal('inspect',.11,x=.52,y=2.38,z=D-.059); decal('s_flam',.12,x=-.52,y=2.4,z=D-.059)
            for i,(x,z,k,l,c) in enumerate(((-.5,.25,'amber','b_hcl',RED),(-.38,.2,'clear','b_meoh',RED),(-.27,.27,'clear','b_acn',YEL),(.42,.22,'clear','b_etoh',ORA),(.54,.28,'amber','b_naoh',INK))):
                with free('bottle',x,.92,z,'glass'): bottle(x,.92,z,1.35,k,c,l,.7)
            with free('flask',.05,.92,.38,'glass'): flask(.05,.92,.38,1.8,0xe8d48a)
            with free('beaker',-.12,.92,.42,'glass'): beaker(-.12,.92,.42,.06,.14,0xbfe0e8,.4)
            with_stand(.2,.92,.3)
            mark('hood',0,2.0,D)
def with_stand(x,y,z):
    with at(x,y,z): box(.16,.012,.12,'satin',DGREY,0,.006,0,b=.003); cyl(.006,.55,'chrome',STEEL,0,.28,-.04,seg=12); cyl(.004,.14,'chrome',STEEL,0,.44,.03,rx=pi/2,seg=10); box(.02,.025,.025,'metal',0x8f989d,0,.44,-.04,b=.003); lathe([(.012,.0),(.013,.19),(.016,.2)],18,'glass',0xffffff,0,.31,.1,thr=60); torus(.015,.003,'metal',0x8f989d,0,.44,.1)

def shower():
    with group('room'):
        with at(3.86,0,3.42):
            cyl(.02,2.35,'satin',GREEN,.2,1.175,.2,seg=14); tube([(.2,2.33,.2),(.12,2.38,.12),(0,2.38,0),(0,2.33,0)],.016,'satin',GREEN,ring=10); lathe([(.016,.06),(.03,.04),(.12,.0),(.12,-.012),(1e-6,-.012)][::-1],30,'chrome',STEEL,0,2.27,0,thr=40)
            tube([(.2,2.1,.2),(.05,2.0,.1),(.0,1.95,.05)],.004,'metal',STEEL,ring=6); 
            with part('shower','press',0,1.9,.05,axis=(0,-1,0),move=.05,grip=(0,1.86,.05),snd='chain'): torus(.05,.006,'gloss',RED,0,1.86,.05,rx=pi/2,seg=20,ring=8)
            mark('showerhead',0,2.26,0); mark('eyewash',.02,1.1,.16)
            lathe([(1e-6,0),(.03,.0),(.12,.05),(.14,.09),(.143,.092),(.13,.08),(.04,.03),(1e-6,.02)],28,'chrome',STEEL,.02,.95,.16,thr=40);
            for s in (-.05,.05): cyl(.012,.05,'satin',GREEN,.02+s,1.06,.16,seg=14); cyl(.018,.01,'satin',YEL,.02+s,1.088,.16,seg=14)
            with part('eyewash','press',-.13,1.0,.16,axis=(0,-1,0),move=.02,snd='tap'): box(.05,.004,.16,'satin',YEL,-.13,1.0,.16,b=.002)
        with at(XE,2.0,3.3,-pi/2): decal('s_shower',.24,z=.004)
        mark('shower',3.8,1.4,3.5)

# ===================================================================== instruments
def keyboard():
    box(.44,.012,.135,'satin',0x262c30,0,.008,0,b=.004)
    for h in (-1,1):                                                                # left and right half
        with part('keys','press',h*.1,.0175,0,axis=(0,-1,0),move=.003,snd='keys'):
            for r in range(5):
                for c in range(15):
                    if (r==4 and 3<c<10) or (h<0)!=(c<7): continue
                    box(.0235,.007,.0195,'satin',0x3a4247,-.196+c*.028,.0175,-.05+r*.0245,b=.002,skip='-y')
            if h<0: box(.165,.007,.0195,'satin',0x3a4247,-.196+6.5*.028,.0175,-.05+4*.0245,b=.002,skip='-y')
def mouse(x,z):
    with at(x,0,z): lathe([(1e-6,.0),(.03,.0),(.032,.008),(.027,.024),(.014,.034),(1e-6,.036)],24,'satin',0x262c30,thr=60,rx=0) if False else rbox(.06,.034,.105,.016,3,'satin',0x262c30,0,.018,0); box(.006,.004,.02,'matte',0x59646a,0,.036,-.025,b=.001)
def funnel(r,h,hole,mat,col,x,y,z): lathe([(r+.004,0),(r+.004,h*.6),(r,h),(r*.8,h),(hole,h*.35)],36,mat,col,x,y,z,b=.0012,thr=30); lathe([(hole,h*.35),(hole,h*.1),(1e-6,h*.1)],24,'matte',0x05080a,x,y,z,thr=30)
def calorimeter():
    with group('inst',2.6), at(-.5,TOP,-2.07):
        for sx in (-1,1):
            for sz in (-1,1): cyl(.017,.014,'matte',INK,sx*.15,.007,sz*.2,seg=18)
        rbox(.372,.036,.472,.012,3,'satin',0x343c41,y=.031); box(.35,.01,.45,'matte',INK,y=.052)
        rbox(.386,.17,.486,.03,5,'satin',WHITE,y=.14)
        box(.326,.092,.003,'gloss',0x090d10,0,.166,.2432,b=.001); decal('itcname',.2,x=-.055,y=.1025,z=.2434)
        mark('itcdisplay',-.06,.166,.2452); mark('itcled',0,.2175,.2436)
        for i in range(3): cyl(.007,.004,'gloss',(0x1b2327,0x1b2327,TEAL)[i],.085+i*.027,.166,.2448,rx=pi/2,seg=18)
        for s in (-1,1):
            for i in range(11): box(.0016,.0035,.24,'matte',0x2a3136,s*.1928,.085+i*.0105,-.06)
        rbox(.342,.014,.44,.006,2,'metal',0xc3c9cc,y=.229)
        for sx in (-1,1):
            for sz in (-1,1): cyl(.0045,.002,'metal',0x8d969b,sx*.158,.2365,sz*.206,seg=12); box(.006,.0006,.0012,'matte',INK,sx*.158,.2378,sz*.206,ry=.6)
        cx,cz=-.085,.095
        funnel(.034,.02,.0062,'satin',0x39434a,cx,.236,cz); torus(.031,.0022,'satin',TEAL,cx,.2558,cz,seg=40,ring=8); mark('cell',cx,.2565,cz)
        funnel(.02,.016,.0052,'satin',0x39434a,.0,.236,cz); torus(.018,.0016,'satin',0x9fb2ba,.0,.2518,cz,seg=32,ring=8); mark('ref',0,.2525,cz)
        decal('p_cell',.066,x=cx,y=.2363,z=cz+.052,rx=-pi/2); decal('p_ref',.054,x=.0,y=.2363,z=cz+.052,rx=-pi/2)
        # holder column with arm, clamp and tube clip
        hx,hz=.105,.06
        rbox(.066,.4,.08,.014,4,'satin',WHITE,hx,.432,-.125); box(.01,.32,.002,'matte',0x2a3136,hx,.45,-.0846); rbox(.074,.05,.2,.014,4,'satin',0x343c41,hx,.63,-.06)
        pipe(.036,.0235,.03,'metal',0xc3c9cc,hx,.62,hz,seg=36,b=.002); box(.03,.024,.05,'metal',0xaab2b7,hx,.62,hz-.05,b=.003); decal('p_rest',.05,x=hx,y=.632,z=.0405); cyl(.008,.016,'satin',TEAL,hx+.042,.62,hz,rz=pi/2,seg=16,b=.002)
        mark('holder',hx,.52,hz)
        box(.012,.012,.14,'metal',0xaab2b7,hx,.378,-.025,b=.002); pipe(.0135,.0084,.009,'metal',0xc3c9cc,hx,.378,hz,seg=24,b=.001); mark('clip',hx,.384,hz)
        # wash probe stand
        cyl(.016,.02,'satin',0x39434a,.105,.246,-.0,seg=22,b=.003) if False else None
        # rear
        box(.12,.05,.02,'matte',INK,.05,.09,-.247); cyl(.012,.02,'matte',INK,-.1,.09,-.25,rx=pi/2)
        tube([(-.1,.09,-.255),(-.12,.03,-.33),(-.05,.02,-.42),(.0,.12,-.485)],.0045,'matte',INK,ring=8); tube([(.05,.09,-.255),(.12,.02,-.32),(.45,.012,-.34),(.72,.02,-.33),(.75,.015,-.15)],.003,'matte',0x3a4247,ring=6)
        mark('itc',0,.72,.05)
def itc_bench():
    calorimeter()
    with group('inst',1.7):
        with at(-.115,TOP,-2.36):                                                    # wash bottles
            box(.2,.014,.26,'satin',0x343c41,.0,.007,.0,b=.004); box(.2,.03,.006,'satin',0x343c41,0,.02,.127,b=.002)
            for i,(x,z,l,c,f,q) in enumerate(((-.048,.07,'b_deterg',ORA,.75,0xe6eef0),(.048,.07,'b_waste',RED,.2,0xd8d6b8),(-.048,-.055,'b_rinse',BLUE,.85,0xcfe6ec),(.048,-.055,'b_buf',TEAL,.8,0xcfe9e4))): bottle(x,.014,z,1.05,'clear',c,l,f,q); mark(('wdet','wwaste','wwat','wbuf')[i],x,.21,z)
            mark('washmod',0,.27,0)
        with at(.09,TOP,-2.27): cyl(.03,.012,'satin',0x343c41,0,.006,0,seg=28,b=.003); pipe(.016,.0115,.05,'satin',0x39434a,0,.036,0,seg=24,b=.002); mark('washhome',0,.064,0)
        with at(.55,TOP,-2.2,-.32):                                                   # monitor
            rbox(.25,.012,.19,.006,2,'satin',0x343c41,0,.006,-.02); box(.055,.27,.022,'satin',0x343c41,0,.14,-.06,b=.004); rbox(.752,.445,.026,.008,3,'satin',0x1d2327,0,.375,0); box(.74,.012,.002,'satin',0x2f383d,0,.158,.0135); box(.01,.002,.002,'glow',0x35d07f,.35,.157,.015); mark('screen',0,.379,.0142)
        with at(.47,TOP,-1.965,-.2): keyboard()
        with at(.86,TOP,-1.95,-.25):
            box(.27,.0024,.18,'satin',0xffffff,0,.0012,0); decal('logo',.2,y=.0027,z=.02,rx=-pi/2)
            with free('mouse',.06,.0026,.0): mouse(.06,0)
        with at(-1.02,TOP,-1.975): rack(0,0,0,0,0x5f7d8a,0,(5,2)); mark('rackA',-.055,.034,.01375); mark('rackB',0,.034,.01375); mark('rackC',.055,.034,.01375)
        with at(-.86,TOP,-2.25):                                                      # stand of the loading syringe
            rbox(.1,.012,.1,.005,2,'satin',0x343c41,0,.006,0); cyl(.005,.33,'chrome',STEEL,0,.17,-.03,seg=12); box(.012,.012,.04,'metal',0xaab2b7,0,.3,-.012,b=.002); pipe(.011,.0075,.01,'metal',0xaab2b7,0,.3,.016,seg=20,b=.001); cyl(.012,.02,'satin',0x39434a,0,.02,.016,seg=18,b=.002); mark('loaderhome',0,.03,.016)
        with at(-1.14,TOP,-2.3,.12): box(.13,.09,.13,'satin',0xe2f5f1,0,.045,0,b=.003); decal('wipes',.12,x=0,y=.045,z=.0655); box(.07,.002,.02,'matte',0x2a3136,0,.0908,0); mark('wipes',0,.1,0)
        with at(-1.62,TOP,-2.2):                                                      # base of the enlarged cell
            lathe([(1e-6,.0),(.25,0),(.262,.008),(.262,.035),(.25,.045),(.2,.05),(1e-6,.05)],52,'satin',0x2a3237,thr=35); torus(.225,.003,'glow',0x27c4c0,0,.0482,0,seg=60,ring=6); torus(.262,.0022,'metal',STEEL,0,.02,0,seg=60,ring=6); mark('xray',0,.05,0)
        with at(1.2,TOP,-2.05,-.35), free('book',0,0,0,'book'): book(0,0,0,0,.22,.3,.012,0x24333b); decal('book',.2,.28,y=.0128,x=.002,rx=-pi/2); cyl(.004,.14,'gloss',BLUE,.08,.018,.02,rx=pi/2,ry=.5,seg=10); cyl(.0035,.012,'chrome',STEEL,.046,.018,-.043,rx=pi/2,ry=.5,seg=8)
        with at(1.5,TOP,-2.3), free('pens',0,0,0): cyl(.035,.09,'satin',0x33424a,0,.045,0,b=.004); [cyl(.004,.15,'gloss',c,math.cos(a)*.015,.1,math.sin(a)*.015,rx=.12*math.cos(a),rz=.12*math.sin(a),seg=8) for a,c in ((0,BLUE),(1.6,RED),(3.1,INK),(4.5,GREEN))]
        with at(1.72,TOP,-2.2,.1): box(.3,.16,.2,'satin',0xe7e9e7,0,.08,0,b=.014); box(.1,.045,.004,'gloss',0x0c1b22,-.06,.1,.1005); box(.012,.012,.003,'glow',0x35d07f,.1,.115,.101); box(.16,.004,.03,'matte',INK,.02,.05,.1005)   # power backup
        with at(1.98,TOP,-1.98,-.1):
            with free('washbottle',0,0,0): washbottle(0,0,0,BLUE,'b_water')
            with free('washbottle',.1,0,-.03): washbottle(.1,0,-.03,ORA,'b_etoh')

def prep_items():
    with group('inst',1.7), at(XW,TOP,2.45,pi/2):
        # buffers on a tray, open, caps beside them
        with at(1.36,0,.4):
            box(.46,.008,.17,'satin',0xf0f1ee,0,.004,0,b=.003)
            for s in (-1,1): box(.46,.02,.004,'satin',0xf0f1ee,0,.01,s*.083); box(.004,.02,.17,'satin',0xf0f1ee,s*.228,.01,0)
            for i,(l,c) in enumerate((('b_pbs',BLUE),('b_dialysis',TEAL),('b_water',DGREY))): bottle(-.15+i*.15,.008,-.015,1.25,'clear',c,l,.72,open_=True); lathe([(1e-6,.022),(.024,.022),(.027,.018),(.027,.0),(.025,.0)][::-1],22,'satin',c,-.085+i*.15,.009,.055,thr=50); mark(('buf_pbs','buf_dial','buf_water')[i],-.15+i*.15,.22,-.015)
            mark('buffers',0,.3,0)
        with at(1.71,0,.27):                                                           # ice bucket
            lathe([(1e-6,0),(.085,0),(.092,.006),(.112,.14),(.118,.142),(.118,.15),(.105,.15),(.098,.1)],36,'satin',0x2f6fb0,thr=35)
            for i in range(110):
                a,r=rnd.uniform(0,2*pi),.094*math.sqrt(rnd.random()); s=rnd.uniform(.013,.024); box(s,s*.8,s*rnd.uniform(.7,1.1),'gloss',rnd.choice((0xf4fafc,0xe6f2f6,0xffffff)),math.cos(a)*r,.112+rnd.uniform(-.006,.014),math.sin(a)*r,ry=rnd.uniform(0,3),rx=rnd.uniform(-.6,.6),rz=rnd.uniform(-.6,.6),lm=.6)
            mark('icetube',.0,.142,.045); mark('ice',0,.2,0)
        with at(1.98,0,.5):
            rnd2=rack(0,0,0,0,0x4f7f8c,4,(7,3)); mark('rack1',-.055,.034,.0275); mark('rack2',0,.034,.0275); mark('rack3',.055,.034,.0275)
        with at(2.18,0,.24):                                                           # pipette stand
            lathe([(1e-6,0),(.07,0),(.078,.006),(.078,.014),(.02,.026),(.012,.03)],36,'satin',0x2f383d,thr=35); cyl(.0075,.3,'chrome',STEEL,0,.17,0,seg=16); lathe([(1e-6,.0),(.058,0),(.062,.004),(.062,.014),(1e-6,.018)],36,'satin',0x2f383d,0,.29,0,thr=35)
            for i in range(4):
                with at(ry=-(i-.5)*pi/2-pi/4): box(.016,.018,.024,'satin',0x3f4a50,0,.297,.068,b=.003)
            mark('pip1',-.056,.30,.056); mark('pip2',.056,.30,.056); mark('pipettes',0,.44,0)
            with at(ry=pi*.75): pipette(YEL,(0,.30,.079))
            with at(ry=-pi*.75): pipette(GREEN,(0,.30,.079))
        spectro(2.52,.33); centrifuge(2.92,.35); degasser(3.32,.35)
        with at(3.74,0,.35):
            lathe([(1e-6,0),(.06,0),(.07,.01),(.06,.075),(.045,.09),(1e-6,.092)],34,'satin',0xe9ecea,thr=40)
            with part('vortex','press',0,.1,0,axis=(0,-1,0),move=.004,snd='vortex'): lathe([(1e-6,.0),(.03,0),(.034,.006),(.032,.016),(.018,.01),(1e-6,.008)],28,'matte',INK,0,.092,0,thr=40)
            cyl(.009,.012,'gloss',TEAL,.03,.035,.055,rx=pi/2-.15,seg=14); mark('vortex',0,.17,0)
        with at(1.02,0,.32):                                                           # pH meter
            rbox(.16,.05,.18,.012,3,'satin',0xe9ecea,0,.03,0); box(.13,.07,.012,'gloss',0x0b1418,0,.075,-.02,rx=-.6); decal('d_ph',.112,.054,x=0,y=.0815,z=-.0138,rx=-.6); cyl(.006,.3,'chrome',STEEL,.115,.15,-.02,seg=12); box(.1,.012,.014,'satin',DGREY,.075,.29,0,b=.003,ry=.4)
            cyl(.0055,.12,'gloss',0x2a5d8c,.04,.225,.02,seg=12); cyl(.005,.06,'glass',0xffffff,.04,.135,.02,seg=12); tube([(.04,.285,.02),(.05,.34,.0),(.12,.33,-.05),(.09,.12,-.1),(.05,.03,-.1)],.0022,'matte',INK,ring=6); beaker(.04,0,.13,.028,.07,0xd9c0e6,.6) if False else None; mark('ph',0,.36,0)
        with at(3.02,0,.64), free('dish',0,0,0): cyl(.03,.016,'satin',0xf4f4f0,0,.008,0,seg=30,b=.003);
        with at(2.24,0,.62,.25), free('timer',0,0,0): box(.08,.055,.02,'satin',0xe9ecea,0,.03,0,b=.004,rx=-.35); decal('d_timer',.062,.024,x=0,y=.036,z=.0145,rx=-.35); [cyl(.006,.004,'gloss',c,x,.012,.0215,rx=pi/2-.35,seg=12) for x,c in ((-.02,GREEN),(0,DGREY),(.02,RED))]
        with at(.78,0,.22): box(.1,.24,.2,'satin',0xf4f5f2,0,.12,0,b=.008) if False else None
        with at(1.02,0,.62,.1), free('box',0,0,0): box(.12,.05,.1,'satin',0xf4f5f2,0,.025,0,b=.004);
        with at(2.62,0,.63,-.12): decal('book',.15,.2,y=.002,rx=-pi/2) if False else None
def pipette(col,home=None):
    # origin at the hook (top of the body); the tip points down
    if home:
        with at(*home): pipette(col); return
    rbox(.023,.105,.026,.0095,3,'satin',0xf4f5f2,0,-.045,0); box(.016,.008,.03,'satin',0xf4f5f2,0,.004,.014,b=.003); cyl(.0095,.05,'satin',0xf4f5f2,0,-.118,0,r2=.0112,seg=20); box(.012,.03,.002,'gloss',0x10181c,0,-.03,-.0132); cyl(.0055,.03,'satin',col,0,.022,0,seg=16,b=.001); cyl(.0085,.006,'satin',col,0,.038,0,seg=18,b=.002); torus(.0113,.0014,'satin',col,0,-.094,0,seg=22,ring=6); box(.009,.022,.006,'satin',col,.0,-.004,-.0145,b=.002); cyl(.0062,.06,'satin',0xe4e8e8,0,-.172,0,r2=.0088,seg=16); cyl(.0044,.02,'satin',0xe4e8e8,0,-.21,0,r2=.006,seg=14)
def spectro(x,z):
    with at(x,0,z):
        rbox(.17,.075,.24,.02,4,'satin',0xeef0ee,0,.042,0); rbox(.15,.02,.1,.008,3,'satin',0x39434a,0,.085,.045); cyl(.012,.012,'metal',STEEL,0,.1,.055,seg=22,b=.002); cyl(.0028,.0022,'chrome',STEEL,0,.107,.055,seg=14); mark('pedestal',0,.108,.055); mark('spechinge',0,.098,-.02); box(.12,.055,.01,'gloss',0x0b1418,0,.055,.119,rx=-.12,b=.002); mark('specdisplay',0,.0555,.1255); mark('spectro',0,.24,0)
        for s in (-1,1): box(.012,.03,.02,'satin',0x39434a,s*.045,.1,-.02,b=.002)
def centrifuge(x,z):
    with at(x,0,z):
        rbox(.25,.13,.3,.03,5,'satin',WHITE,0,.075,0); pass;
        pipe(.119,.108,.036,'satin',0x4a555b,0,.156,-.02,seg=48,b=.003); cyl(.108,.002,'satin',0x9aa3a7,0,.1405,-.02,seg=44); mark('rotor',0,.152,-.02); mark('cflid',0,.177,-.145)
        box(.13,.04,.004,'gloss',0x0b1418,-.04,.09,.1495,b=.001); mark('cfdisplay',-.04,.09,.1522); mark('cfbutton',.07,.09,.1515); mark('centrifuge',0,.3,0)
def degasser(x,z):
    with at(x,0,z):
        rbox(.22,.15,.28,.02,4,'satin',0xe9ecea,0,.085,0); rbox(.18,.02,.15,.008,3,'metal',0xc3c9cc,0,.166,-.03)
        for i,(a,b) in enumerate(((-.045,-.06),(.045,-.06),(-.045,0),(.045,0))): (pipe(.0125,.0088,.006,'satin',0x39434a,a,.179,b,seg=20,b=.001), cyl(.0088,.001,'matte',0x10161a,a,.1768,b,seg=18));
        mark('dg1',-.045,.182,0); mark('dg2',.045,.182,0); mark('dg3',-.045,.182,-.06); mark('dglid',0,.178,-.112)
        box(.1,.045,.004,'gloss',0x0b1418,-.045,.1,.1395,b=.001); mark('dgdisplay',-.045,.1,.1422); mark('dgbutton',.06,.1,.1415); tube([(.08,.05,-.14),(.12,.03,-.2),(.2,.02,-.25),(.24,.1,-.3)],.006,'satin',0xd9c27a,ring=8); mark('degasser',0,.36,0)
        with at(-.0,.0,.0): cyl(.026,.016,'satin',WHITE,.075,.178,.075,seg=26,b=.003) if False else None

def island_items():
    with group('inst',1.2), at(-1.5,TOP,1.5):
        with at(.34,0,.17,pi+.2): microscope()
        with at(.95,0,.2,pi): hotplate()
        with at(1.75,0,.78,.12): balance()
        with at(1.2,0,.76,-.1), free('rack',0,0,0): rack(0,0,0,0,0xd98a2b,9)
        with at(.55,0,.78):
            with free('box',0,0,0): tipbox(0,0,0,.1,'tips',BLUE)
            with free('box',.16,0,.02): tipbox(.16,0,.02,-.05,'tips10',RED)
            with free('beaker',.34,0,0,'glass'): beaker(.34,0,0,.04,.1,0xe8b7c8,.5)
        with free('book',1.62,0,.2,'book'): book(1.62,0,.2,pi-.2,.21,.29,.022,0x8a2d6b)
        with free('book',1.62,.022,.2,'book'): book(1.62,.022,.2,pi+.1,.19,.26,.02,0x33424a)
def microscope():
    rbox(.19,.05,.26,.018,3,'satin',0xeef0ee,0,.028,0); rbox(.07,.26,.07,.018,4,'satin',0xeef0ee,0,.17,-.085); rbox(.075,.06,.19,.02,4,'satin',0xeef0ee,0,.31,-.02); box(.17,.012,.15,'satin',INK,0,.155,.03,b=.003); box(.075,.002,.026,'glass',0xffffff,0,.163,.03)
    lathe([(1e-6,.0),(.032,0),(.034,.004),(.03,.02),(1e-6,.022)][::-1],26,'chrome',STEEL,0,.262,.03,thr=40,flip=True) if False else cyl(.032,.022,'chrome',STEEL,0,.27,.03,seg=26,b=.003)
    for a in range(3):
        with at(0,.255,.03,ry=a*2.094): cyl(.0095,.04,'metal',(0xc9ced2,0xc9ced2,0xc9ced2)[a],0,-.018,.017,seg=14,b=.002,rx=.28); torus(.0097,.0012,'satin',(RED,YEL,BLUE)[a],0,-.012,.0155,seg=14,ring=5,rx=.28)
    for s in (-1,1): cyl(.0135,.08,'satin',INK,s*.03,.37,.06,rx=.75,seg=18,b=.003); cyl(.016,.02,'satin',INK,s*.03,.398,.087,rx=.75,seg=18,b=.003); part_knob(s)
    cyl(.02,.012,'glow',0xfff3d0,0,.06,.03,seg=20); mark('microscope',0,.5,0)
def part_knob(s):
    with part('focus','press',s*.052,.07,-.05,axis=(1,0,0),turn=.9,snd='knob'):
        cyl(.02,.03,'satin',0x39434a,s*.052,.07,-.05,rz=pi/2,seg=20,b=.003); box(.026,.004,.003,'matte',0x8d989e,s*.052,.0895,-.05)
def hotplate():
    rbox(.17,.07,.24,.016,3,'satin',0xe9ecea,0,.045,0); box(.15,.01,.15,'gloss',0xf6f7f5,0,.087,-.035,b=.003); decal('d_hot',.08,x=0,y=.05,z=.1212)
    for s in (-1,1):
        with part('knob','press',s*.062,.05,.126,axis=(0,0,1),turn=-1.2,snd='switch'): cyl(.013,.014,'satin',0x39434a,s*.062,.05,.126,rx=pi/2,seg=20,b=.002); box(.003,.01,.003,'matte',WHITE,s*.062,.0565,.1335)
    beaker(0,.092,-.035,.045,.11,0x9ccfe0,.6); mark('stirbar',0,.1,-.035); cyl(.005,.3,'chrome',STEEL,-.07,.2,-.11,seg=10); mark('hotplate',0,.3,0)
def balance():
    rbox(.21,.07,.33,.018,4,'satin',0xeef0ee,0,.04,0); decal('d_bal',.12,x=0,y=.055,z=.1655) ;
    for sx in (-1,1):
        for sz in (-1,1): box(.012,.24,.012,'metal',0xaab2b7,sx*.096,.195,-.055+sz*.09,b=.002)
    box(.206,.014,.196,'satin',0x39434a,0,.32,-.055,b=.004)
    for ry,w,x,z in ((0,.18,0,.037),(pi,.18,0,-.147),(pi/2,.168,.098,-.055),(-pi/2,.168,-.098,-.055)): plane(w,.23,'glass',0xffffff,x,.195,z,ry=ry)
    cyl(.042,.004,'chrome',STEEL,0,.088,-.055,seg=36,b=.001); cyl(.008,.012,'metal',STEEL,0,.08,-.055,seg=12); mark('balance',0,.42,0)
def east_wall_posters():
    with group('room'):
        with at(XE,1.62,1.13,-pi/2): pass
        with at(XW,2.42,.5,pi/2): decal('ptable',.0) if False else None
        with at(XW,1.62,3.22,pi/2): decal('ca2',.72,z=.006)
        with at(XE,2.42,2.15,-pi/2): pass
        with at(1.9,2.32,ZS,pi): decal('ptable',.0) if False else None
        with at(XW,2.38,.45,pi/2): decal('ptable',1.15,z=.006) if False else None
        with at(XE,1.75,-2.05,-pi/2): pass

# ===================================================================== movable objects (own file, no baked light)
def movable():
    def tubebody(name,label,liq):
        with node(name), at(s=1.35):                                                  # origin: rim (where the rack holds it)
            lathe([(1e-6,-.0315),(.0016,-.0312),(.0036,-.027),(.0052,-.012),(.0054,.004),(.0066,.0045),(.0066,.0065)],20,'dglass',0xffffff,thr=60); box(.004,.0012,.006,'satin',0xeef2f3,0,.006,-.0085); wrap(label,.00553,.0095,0,-.004,0,200)
        with node(name+'_cap'), at(s=1.35): lathe([(1e-6,.0025),(.0068,.0025),(.0072,.0015),(.0072,-.0008),(.0052,-.001),(.0052,-.003),(1e-6,-.003)][::-1],20,'satin',0xf2f5f5,thr=40)
        with node(name+'_liq'), at(s=1.35): lathe([(1e-6,-.0308),(.0012,-.0305),(.0032,-.0268),(.0047,-.012),(.00475,0),(1e-6,0)],18,'gloss',liq,thr=50)
    tubebody('t_ca2','t_ca2',0xa9dde0); tubebody('t_cbs','t_cbs',0xf6c79c); tubebody('t_h2o','t_h2o',0xbcdcf2); tubebody('t_stock','t_stock',0xf0a868); tubebody('t_dmso','t_dmso',0xd9bfe0)
    for n,c in (('p1000',BLUE),('p10',RED)):
        with node(n): pipette(c)
        with node(n+'_tip'):
            L=.07 if n=='p1000' else .036; r=.0044 if n=='p1000' else .0031; lathe([(.0006,-L),(r*.55,-L*.45),(r,-.004),(r+.0006,0)],16,'dglass',0xffffff,0,0,0,thr=60)
        with node(n+'_liq'): L=.07 if n=='p1000' else .036; r=.0044 if n=='p1000' else .0031; lathe([(1e-6,-L+.001),(.0005,-L+.001),(r*.5,-L*.45),(1e-6,-L*.45)],14,'gloss',0xbfe0e8,thr=60)
    with node('injector'):                                                            # origin: seat of the collar on the cell
        lathe([(.0045,0),(.0215,0),(.0238,.004),(.0238,.02),(.0215,.022)],36,'metal',0xc3c9cc,thr=35); lathe([(.0205,.04),(.0212,.043),(.0212,.186),(.0195,.191)],36,'satin',WHITE,thr=35); lathe([(.0195,.191),(.0215,.193),(.0215,.212),(.018,.219),(1e-6,.22)],36,'satin',0x343c41,thr=35); lathe([(.0196,.022),(.0196,.04)],36,'satin',0x343c41); torus(.0212,.0011,'satin',TEAL,0,.15,0,seg=36,ring=6); box(.01,.03,.002,'glow',0x27c4c0,0,.11,.0207); cyl(.005,.02,'satin',INK,0,.228,0,seg=14)
        cyl(.0062,.01,'metal',0xc3c9cc,0,-.069,0,seg=18,b=.001); cyl(.0008,.1,'metal',0xd9dde0,0,-.124,0,seg=8); box(.0036,.014,.0006,'metal',0xd9dde0,0,-.169,0,ry=.5); cyl(.0055,.006,'metal',0xc3c9cc,0,-.003,0,seg=18)
    with node('inj_glass'): lathe([(.0045,-.064),(.0045,-.001)],20,'dglass',0xffffff)
    with node('inj_ring'):
        cyl(.0232,.016,'satin',TEAL,0,.031,0,seg=36,b=.0015)
        for i in range(18):
            with at(ry=i*pi/9): box(.0022,.0125,.0012,'satin',0x0c6e70,0,.031,.0234)
    with node('inj_plunger'): cyl(.0034,.0055,'matte',0xf4f4f0,0,.0028,0,seg=16,b=.0006); cyl(.0011,.062,'metal',STEEL,0,.036,0,seg=8)
    with node('inj_liq'): cyl(.0036,1.0,'gloss',0xf6c79c,0,-.5,0,seg=16)
    with node('loader'):                                                              # glass loading syringe, origin: needle tip
        cyl(.0009,.165,'metal',0xd9dde0,0,.0825,0,seg=8); cyl(.0055,.014,'metal',0xb08d3c,0,.171,0,seg=16,b=.001); torus(.0072,.0014,'metal',STEEL,0,.268,0,seg=20,ring=6); box(.03,.003,.013,'metal',STEEL,0,.27,0,b=.001)
        for i in range(9): box(.0002,.0005,.0048,'matte',INK,.0061,.19+i*.0085,0)
    with node('loader_glass'): lathe([(.0062,.178),(.0062,.268)],20,'dglass',0xffffff)
    with node('loader_liq'): cyl(.0048,1.0,'gloss',0xbcdcf2,0,.5,0,seg=16)
    with node('loader_plunger'): cyl(.0048,.006,'matte',0xf4f4f0,0,.003,0,seg=16,b=.0006); cyl(.0016,.1,'metal',STEEL,0,.053,0,seg=8); lathe([(1e-6,.103),(.008,.103),(.0095,.105),(.0095,.109),(1e-6,.111)],20,'metal',STEEL,thr=40)
    with node('washprobe'):                                                           # origin: seat on the cell
        lathe([(.003,0),(.0205,0),(.0225,.003),(.0225,.014),(.012,.02),(.011,.05),(.0125,.054),(.0125,.075),(1e-6,.08)],30,'satin',BLUE,thr=40); cyl(.001,.05,'metal',STEEL,.0012,-.025,0,seg=8); cyl(.001,.035,'metal',STEEL,-.0012,-.018,0,seg=8); torus(.0126,.001,'satin',0xf4f4f0,0,.062,0,seg=24,ring=6)
    with node('refcap'): lathe([(1e-6,.016),(.012,.016),(.014,.013),(.014,.003),(.0185,.002),(.0185,0),(.005,-.001),(.005,-.008),(1e-6,-.008)][::-1],28,'satin',0x2a3136,thr=40)
    with node('rotor'):
        lathe([(1e-6,.03),(.02,.03),(.034,.022),(.082,.012),(.09,.004),(.09,-.006),(1e-6,-.01)],44,'metal',0x9fa8ad,thr=35); cyl(.013,.012,'metal',0x59646a,0,.036,0,seg=22,b=.002)
        for i in range(12):
            with at(ry=i*pi/6): (pipe(.0112,.0088,.005,'metal',0x7f898e,0,.0165,.062,seg=16,rx=.35), cyl(.0088,.001,'matte',0x10161a,0,.0155,.062,seg=14,rx=.35))
    with node('cflid'):                                                               # origin: hinge
        lathe([(1e-6,.022),(.06,.022),(.105,.016),(.116,.004),(.116,0),(1e-6,0)][::-1],44,'dglass',0xffffff,0,.0,.125,thr=40) if False else lathe([(1e-6,.024),(.05,.022),(.1,.014),(.116,.002)][::-1],44,'smoke',0xffffff,0,.0,.125,thr=60); torus(.115,.0045,'satin',0x4a555b,0,.002,.125,seg=48,ring=8); box(.06,.016,.02,'satin',0x4a555b,0,.0,-.0,b=.003); box(.05,.008,.02,'satin',0x4a555b,0,.002,.244,b=.003)
    with node('dglid'):
        for ry,w,h,x,y,z in ((0,.17,.045,0,.0225,.15),(pi,.17,.045,0,.0225,.002),(pi/2,.148,.045,.085,.0225,.076),(-pi/2,.148,.045,-.085,.0225,.076)): plane(w,h,'dglass',0xffffff,x,y,z,ry=ry)
        plane(.17,.148,'dglass',0xffffff,0,.045,.076,rx=-pi/2); box(.176,.006,.156,'satin',0x39434a,0,.0,.076,b=.002) if False else [box(w,.006,d,'satin',0x39434a,x,.002,z,b=.0015) for w,d,x,z in ((.176,.006,0,.151),(.176,.006,0,.001),(.006,.15,.086,.076),(.006,.15,-.086,.076))]; box(.05,.008,.012,'satin',0x39434a,0,.045,.156,b=.002)
    with node('specarm'): rbox(.075,.02,.115,.008,3,'satin',0xeef0ee,0,.026,.055); cyl(.009,.012,'metal',STEEL,0,.012,.075,seg=20,b=.002); cyl(.007,.1,'satin',0x39434a,0,.012,0,rz=pi/2,seg=14)
    with node('goggles'):
        for s in (-1,1): rbox(.066,.042,.004,.0018,2,'dglass',0xffffff,s*.036,0,.0,ry=s*.18); tube([(s*.068,.012,-.004),(s*.076,.012,-.05),(s*.074,.004,-.12),(s*.068,-.02,-.145)],[.0024]*25,'satin',0x1c62b8,ring=8)
        tube([(-.068,.02,-.006),(-.036,.024,.002),(0,.018,.006),(.036,.024,.002),(.068,.02,-.006)],.0022,'satin',0x1c62b8,ring=8); tube([(-.01,-.008,.006),(0,.004,.01),(.01,-.008,.006)],.0018,'satin',0x1c62b8,ring=6)
    with node('tissue'):
        n=13; V=[];N=[];Q=[]; f=lambda a,b:.012*math.sin(a*38+b*11)+.009*math.sin(b*45-a*17)+.02*(1-abs(a)*12)*(1-abs(b)*12)*0+.018*math.cos(a*30)*math.cos(b*28)
        for i in range(n):
            for j in range(n): a,b=(i/(n-1)-.5)*.13,(j/(n-1)-.5)*.13; h=f(a,b); dx=(f(a+.001,b)-h)/.001; dz=(f(a,b+.001)-h)/.001; k=np.array([-dx,1,-dz]); V.append((a,h,b)); N.append(k/np.linalg.norm(k)); Q.append((a+.065,b+.065))
        m=Mesh(); m.add(V,N,quadgrid(n,n,flip=True),Q,(Q,.13,.13)); emit(m,'cloth',0xfafbfa)
    with node('stirbar'): cyl(.004,.032,'gloss',0xffffff,0,0,0,rz=pi/2,seg=14,b=.003)
    for n,L,w in (('hand_h',.075,.007),('hand_m',.112,.005),('hand_s',.12,.0018)):
        with node(n): box(w,L,.0012,'matte',RED if n=='hand_s' else INK,0,L/2-.014,0)
    with node('gloveball'): ball(.03,'cloth',0x3f74d8,seg=16,sy=.7); tube([(0,.01,0),(.03,.02,.01),(.045,-.004,.02)],.009,'cloth',0x3f74d8,ring=7); tube([(0,.01,0),(-.02,.02,.025),(-.03,0,.045)],.009,'cloth',0x3f74d8,ring=7)

def build():
    room(); shower(); north_bench(); west_bench(); island(); east_bench(); fridge(); hood(); itc_bench(); prep_items(); island_items(); east_wall_posters(); movable()
