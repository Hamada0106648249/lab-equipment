# Tileable surface pictures: vinyl floor, ceiling tile, beech, epoxy bench top
import numpy as np
from PIL import Image
r=np.random.default_rng(3)
def noise(n,cells,oct=4,ax=(1,1)):
    out=np.zeros((n,n)); amp=1; tot=0
    for o in range(oct):
        cx,cy=int(cells*ax[0]*2**o),int(cells*ax[1]*2**o); g=r.random((cy,cx)); y=np.arange(n)/n*cy; x=np.arange(n)/n*cx; y0=y.astype(int); x0=x.astype(int); fy=(y-y0)[:,None]; fx=(x-x0)[None]; fy=fy*fy*(3-2*fy); fx=fx*fx*(3-2*fx)
        a=g[y0%cy][:,x0%cx]; b=g[y0%cy][:,(x0+1)%cx]; c=g[(y0+1)%cy][:,x0%cx]; d=g[(y0+1)%cy][:,(x0+1)%cx]; out+=amp*((a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy); tot+=amp; amp*=.5
    return out/tot
def save(a,name): Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(name)
n=1024; f=np.array([158,168,174.])[None,None]+(noise(n,5,5)[...,None]-.5)*16
def flecks(img,count,lo,hi,cols):
    N=img.shape[0]
    for _ in range(count):
        x,y=r.integers(0,N,2); w,h=r.integers(lo,hi,2); c=cols[r.integers(len(cols))]; a=.35+.5*r.random(); ys=(y+np.arange(h))%N; xs=(x+np.arange(w))%N; img[np.ix_(ys,xs)]=img[np.ix_(ys,xs)]*(1-a)+np.array(c)*a
flecks(f,15000,1,6,[(122,134,142),(196,203,206),(104,118,128),(182,188,186),(140,156,162)]); f[:2]*=.93; f[:,:2]*=.93; f+=r.normal(0,1.2,f.shape); save(f,'t_floor.png')
n=512; c=np.full((n,n,3),241.); c+=(noise(n,24,3)[...,None]-.5)*9
for _ in range(620): x,y=r.integers(12,n-14,2); L=r.integers(1,7); c[y:y+r.integers(1,3),x:x+L]-=r.integers(20,60)
e=7; c[:e]=c[-e:]=[236,238,238]; c[:,:e]=c[:,-e:]=[236,238,238]; 
for k in (e,e+1): c[k]=c[-k-1]=200; c[:,k]=c[:,-k-1]=200
save(c,'t_ceiling.png')
n=1024; g=noise(n,3,5,(14,1)); ring=np.sin((g*7+noise(n,2,2,(3,.5))*3)*6.283)*.5+.5; w=np.array([205,176,138.])[None,None]*(1-.10*ring[...,None])-(noise(n,60,2,(6,.25))[...,None]-.5)*20; save(w,'t_wood.png')
n=512; b=np.array([50,56,61.])[None,None]+(noise(n,8,4)[...,None]-.5)*7; flecks(b,2600,1,3,[(70,77,83),(38,43,47),(88,96,101)]); save(b,'t_bench.png')
