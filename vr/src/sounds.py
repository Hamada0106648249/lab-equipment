# All instrument and room sounds are synthesised here, so there are no licence questions.
import numpy as np, subprocess, os
from scipy.signal import butter, sosfilt
from scipy.io import wavfile
SR=44100; R=np.random.default_rng(5); os.makedirs('wavs',exist_ok=True); os.makedirs('site/snd/v',exist_ok=True)
T=lambda d: np.arange(int(d*SR))/SR
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[max(20,lo),min(hi,SR/2-100)],'band',fs=SR,output='sos'),x)
def nz(d,lo=100,hi=8000): return bp(R.standard_normal(int(d*SR)+2000),lo,hi)[2000:]
def ding(d,f,tau,a=1,ph=0): t=T(d); return a*np.sin(2*np.pi*f*t+ph)*np.exp(-t/tau)
def put(b,x,at,a=1): i=int(at*SR); n=min(len(x),len(b)-i); b[i:i+n]+=a*x[:n]
def chirp(d,f0,f1,tau): t=T(d); f=f0+(f1-f0)*t/d; return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/tau)*np.minimum(1,t/.002)
def pnoise(d,shape): n=int(d*SR); f=np.fft.rfftfreq(n,1/SR); s=shape(np.maximum(f,1))*np.exp(1j*R.uniform(0,2*np.pi,len(f))); s[0]=0; x=np.fft.irfft(s,n); return x/np.std(x)
def env(x,a=.004,r=.02): n=len(x); e=np.ones(n); i,j=int(a*SR),int(r*SR); e[:i]=np.linspace(0,1,i); e[-j:]*=np.linspace(1,0,j); return x*e
def save(n,x,peak=.8,loop=False,br='80k'):
    if loop: k=int(.3*SR); x=np.concatenate([x[-k:],x,x[:k]])
    x=x/np.abs(x).max()*peak; wavfile.write(f'wavs/{n}.wav',SR,(x*32767).astype(np.int16)); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'wavs/{n}.wav','-ac','1','-b:a',br,f'site/snd/{n}.mp3'],check=True)
band=lambda f,c,w: np.exp(-(np.log2(f/c)/w)**2)
t=T(10); save('amb_hvac',pnoise(10,lambda f:f**-.62*(1/(1+(f/1500)**4))*(f>45)+.012*band(f,330,.5))+.28*np.sin(2*np.pi*100*t)*(1+.2*np.sin(2*np.pi*.3*t)),.5,True)
t=T(6); save('amb_fridge',sum(a*np.sin(2*np.pi*f*t+p) for f,a,p in ((50,.5,0),(100,1,1),(150,.35,2),(200,.5,.4),(300,.24,1.7),(400,.13,.2),(500,.07,1)))*(1+.08*np.sin(2*np.pi*.5*t))+.22*pnoise(6,lambda f:1/(1+(f/260)**3)),.6,True)
t=T(4); save('amb_itc',pnoise(4,lambda f:band(f,720,1.5))+.35*np.sin(2*np.pi*190*t)+.2*np.sin(2*np.pi*380*t+1),.5,True)
t=T(2.4); p=np.maximum(0,np.sin(2*np.pi*25*t))**2; save('pump',p*pnoise(2.4,lambda f:band(f,420,1.4))*.8+sum(np.sin(2*np.pi*25*k*t+k*k)*(.9/k**.8) for k in range(1,17))*.55+.25*pnoise(2.4,lambda f:band(f,1600,1.2)),.75,True)
def wet(d,n,lo,hi,l0,l1): 
    b=np.zeros(int(d*SR)); 
    for _ in range(n):
        f=R.uniform(lo,hi); L=R.uniform(l0,l1); c=chirp(L,f,f*R.uniform(1.25,1.9),L*.35)*R.uniform(.25,1); i=R.integers(len(b)); b[(i+np.arange(len(c)))%len(b)]+=c
    return b
t=T(4); save('wash',wet(4,46,320,950,.05,.15)+.25*pnoise(4,lambda f:band(f,1900,1.1))*(1+.5*np.sin(2*np.pi*.75*t))+.5*np.sin(2*np.pi*100*t)+.3*np.sin(2*np.pi*200*t),.7,True)
save('fill',wet(2,60,900,2700,.018,.05)+.10*pnoise(2,lambda f:band(f,3000,.9)),.6,True)
t=T(1.2); save('motor',(np.sin(2*np.pi*360*t)+.6*np.sin(2*np.pi*720*t+1)+.4*np.sin(2*np.pi*1080*t+2)+.2*np.sin(2*np.pi*1800*t))*(1+.35*np.sin(2*np.pi*30*t))+.35*pnoise(1.2,lambda f:band(f,2100,.9)),.5,True)
t=T(8.6); k=t/8; s=np.clip(np.where(k<.22,k/.22,np.where(k>.74,(1-k)/.26,1)),0,1); s=np.convolve(s,np.ones(4000)/4000,'same'); ph=2*np.pi*np.cumsum(38+840*s)/SR; x=(np.sin(ph)+.5*np.sin(2*ph+.4)+.22*np.sin(3.01*ph))*s**1.3*.5+nz(8.6,300,5200)*s**2*1.6+.12*np.sin(2*np.pi*100*t)*(s>.01); put(x,ding(.12,240,.03)+nz(.12,900,5000)*np.exp(-T(.12)/.006)*3,0,.5); put(x,ding(.12,300,.03),8.05,.35); save('spin',env(x,.005,.2),.75)
save('click',ding(.05,1900,.006)+.7*ding(.05,720,.011),.6); b=ding(.16,230,.022)+.5*ding(.16,2400,.005); put(b,.5*(ding(.08,320,.014)+.5*ding(.08,3000,.004)),.07); save('button',b,.7)
save('pick',env(nz(.1,1500,6500)*np.exp(-T(.1)/.03)+.5*ding(.1,260,.02)),.45); save('place',ding(.14,170,.03)+.55*ding(.14,1250,.008)+.4*nz(.14,600,4000)*np.exp(-T(.14)/.009),.7)
save('cap',chirp(.07,850,1650,.014)+.5*nz(.07,2000,8000)*np.exp(-T(.07)/.004),.6); b=np.zeros(int(.34*SR)); put(b,ding(.26,215,.05)+.7*ding(.26,430,.03)+.4*nz(.26,500,5000)*np.exp(-T(.26)/.011),0); put(b,.35*ding(.2,235,.035),.075); save('lid',b,.75)
save('seat',.6*ding(.3,310,.04)+.45*ding(.3,870,.055)+.3*ding(.3,2130,.045)+.5*nz(.3,800,6000)*np.exp(-T(.3)/.006)+.6*ding(.3,150,.03),.7)
t=T(.36); g=nz(.36,450,2800)*np.clip(t/.26,0,1)**2*(t<.27)*(1+.8*np.sign(np.sin(2*np.pi*74*t))); put(g,ding(.09,165,.02)*1.6+nz(.09,900,9000)*np.exp(-T(.09)/.006)*3,.27); save('glove',g,.8)
def pip(up): d=.46; t=T(d); b=np.zeros(int(d*SR)); put(b,ding(.05,1500,.006)+.5*ding(.05,420,.012),0); e=np.sin(np.pi*np.clip((t-.05)/.32,0,1))**1.3; b+=bp(R.standard_normal(len(t)),700 if up else 500,3800 if up else 2600)*e*.6; put(b,.7*ding(.05,1200,.007),.39); return b
save('draw',pip(True),.6); save('dispense',pip(False),.6); b=env(nz(.3,900,6000)*np.exp(-T(.3)/.05),.004,.05)+0; b+=wet(.3,6,800,2200,.02,.05)*np.exp(-T(.3)/.12); save('burst',b,.65); save('tick',ding(.22,3250,.035)+.6*ding(.22,5130,.025)+.2*ding(.22,1500,.012),.5)
t=T(1.15); save('wipe',env(nz(1.15,1800,7500)*(np.sin(np.pi*np.clip(t/.42,0,1))**2+np.sin(np.pi*np.clip((t-.6)/.45,0,1))**2)),.5); b=np.zeros(int(.8*SR)); put(b,ding(.25,520,.04)+.5*ding(.25,1380,.05)+.4*nz(.25,500,4000)*np.exp(-T(.25)/.02),0,.6); put(b,ding(.35,130,.06)+.6*ding(.35,350,.05)+.4*ding(.35,900,.06),.38); save('bin',b,.75)
save('beep',env(np.sin(2*np.pi*1000*T(.1))+.15*np.sin(2*np.pi*3000*T(.1)),.004,.012),.45); b=np.zeros(int(.4*SR)); put(b,env(np.sin(2*np.pi*880*T(.11)),.004,.012),0); put(b,env(np.sin(2*np.pi*1320*T(.17)),.004,.03),.15); save('beep2',b,.45)
b=np.zeros(int(1.1*SR)); 
for f,a in ((783.99,0),(1174.66,.12)): put(b,ding(.95,f,.26)+.25*ding(.95,2*f,.13)+.08*ding(.95,3*f,.07),a)
save('ok',env(b,.003,.1),.5); b=np.zeros(int(.5*SR)); put(b,env(ding(.24,330,.16)+.3*ding(.24,660,.08),.008,.05),0); put(b,env(ding(.3,262,.2)+.3*ding(.3,524,.1),.008,.08),.17); save('no',b,.5)
t=T(.62); save('inject',env((np.sin(2*np.pi*470*t)+.5*np.sin(2*np.pi*940*t+1)+.3*np.sin(2*np.pi*1410*t))*(1+.3*np.sin(2*np.pi*34*t))+.3*nz(.62,1500,4000),.03,.09),.4)
b=np.zeros(int(4.6*SR))
for i in range(8): put(b,(ding(.16,95,.03)*1.3+ding(.16,210,.018)*.5+nz(.16,700,3200)*np.exp(-T(.16)/.018)*.5),.1+i*.53+R.uniform(-.02,.02),np.sin(np.pi*(i+.8)/8.8)**1.2)
save('steps',b,.7); b=np.zeros(int(2.2*SR)); put(b,ding(.12,900,.012)+.5*ding(.12,2300,.01),.05,.6); put(b,nz(.7,150,700)*np.hanning(int(.7*SR))[:int(.7*SR)],.2,.25); put(b,ding(.5,72,.09)*1.5+ding(.5,190,.05)+nz(.5,300,2500)*np.exp(-T(.5)/.02),1.15); put(b,ding(.1,1100,.012),1.28,.4); save('door',b,.8)
b=np.zeros(int(3.0*SR)); x=.05
while x<2.7: put(b,ding(.06,R.uniform(2300,3300),.005)*.6+ding(.06,R.uniform(330,460),.012)+nz(.06,1500,7000)*np.exp(-T(.06)/.004),x,R.uniform(.5,1)); x+=R.choice((.09,.12,.15,.2,.36))
save('typing',b,.6); b=np.zeros(int(1.5*SR))
for at,m,a in ((0,1,1),(.34,1.09,.6)): put(b,sum(ding(1.1,f*m,d,q) for f,d,q in ((2210,.24,1),(3890,.17,.6),(6120,.1,.35),(7710,.07,.2))),at,a)
save('glassclink',b,.5); t=T(1.5); save('paper',env(nz(1.5,1200,7800)*np.maximum(0,np.convolve(R.standard_normal(len(t))*(R.random(len(t))<.002),np.hanning(2600),'same'))),.5)
b=np.zeros(int(3.4*SR)); r=env((np.sin(2*np.pi*440*T(.4))+np.sin(2*np.pi*480*T(.4)))*(1+.5*np.sign(np.sin(2*np.pi*22*T(.4)))),.01,.03)
for at in (0,.58,2.0,2.58): put(b,r,at)
save('phone',b,.5); b=np.zeros(int(3.2*SR))
for at,a in ((0,1),(1.2,.7),(2.5,.85)): put(b,chirp(.2,680,1500,.035)+.4*chirp(.2,1300,2500,.02),at,a)
save('drip',b,.5); t=T(1.5); save('chair',env(nz(1.5,70,420)*(1+.6*np.sin(2*np.pi*11*t))*np.sin(np.pi*t/1.5)+.2*nz(1.5,900,2500)*np.sin(np.pi*t/1.5)**2),.6)
# ---- doors, drawers, stools, water and loose objects
def mix(d,*parts):
    b=np.zeros(int(d*SR))
    for x,at,a in parts: put(b,x,at,a)
    return b
def slide(d,lo,hi,a,rattle=30):
    t=T(d); e=np.sin(np.pi*np.clip(t/d,0,1)**.8)**1.2; x=nz(d,lo,hi)*e*a*(1+.35*np.sin(2*np.pi*rattle*t+3*np.sin(9*t))); return x
def thud(f,tau,n=.3): return ding(.4,f,tau)+.5*ding(.4,f*2.3,tau*.6)+n*nz(.4,200,2600)*np.exp(-T(.4)/(tau*.35))
def tick(f,a=1): return a*(ding(.05,f,.005)+.6*ding(.05,f*.43,.009)+.35*nz(.05,1500,9000)*np.exp(-T(.05)/.002))
save('drawer_o',mix(.62,(tick(1300),.0,.5),(slide(.5,260,2100,.5,34),.02,.8),(thud(150,.028),.47,.7)),.6); save('drawer_c',mix(.6,(slide(.34,260,2100,.5,38),0,.7),(thud(118,.04),.3,1.3),(tick(900),.325,.5)),.75)
save('cup_o',mix(.42,(tick(1700),0,.8),(thud(210,.02,.2),.006,.5),(slide(.32,350,1500,.1,18),.05,.6)),.55); save('cup_c',mix(.42,(thud(165,.034),0,1.2),(tick(1500),.012,.6),(.4*thud(170,.02),.085,.5)),.7)
save('door_o',mix(1.1,(tick(820),0,.9),(ding(.2,310,.03)+.5*ding(.2,1240,.02),.03,.6),(tick(1100),.15,.8),(thud(95,.03,.4),.17,.8),(slide(.8,90,620,.35,7),.22,.8)),.65)
save('door_c',mix(1.0,(slide(.25,90,700,.3,9),0,.7),(thud(68,.075,.5),.2,1.7),(ding(.5,190,.05),.2,.7),(tick(950),.235,.9),(.35*thud(74,.05),.33,.8),(ding(.3,1330,.03),.24,.25)),.85)
g=lambda f: ding(.5,f,.07)+.5*ding(.5,f*1.76,.045)+.25*ding(.5,f*2.77,.03)
save('fridge_o',mix(.9,(nz(.09,150,1400)*np.exp(-T(.09)/.02),0,1.1),(ding(.2,92,.03),.01,1.2),(slide(.35,1200,5200,.12,60),.02,.8),(g(2350),.2,.10),(g(2980),.27,.07),(g(2100),.38,.05)),.6)
save('fridge_c',mix(.9,(thud(84,.05,.4),.05,1.4),(slide(.12,500,2600,.2,40),0,.6),(g(2300),.09,.12),(g(2830),.13,.10),(g(1990),.2,.07)),.75)
save('bin_o',mix(.35,(thud(240,.018,.3),0,.7),(slide(.25,500,2200,.12,22),.02,.6)),.45); save('bin_c',mix(.4,(thud(205,.028,.5),0,1),(.5*thud(260,.02,.4),.075,.6),(.3*thud(230,.02,.3),.13,.5)),.65)
save('sash',mix(.7,(slide(.62,420,3000,.45,46),0,1),(ding(.3,640,.05)*.3,.02,.6),(thud(170,.03),.6,.4)),.5)
save('set_glass',mix(.4,(ding(.35,2620,.042)+.6*ding(.35,4180,.026)+.35*ding(.35,6100,.016)+.6*ding(.35,640,.011)+.4*nz(.35,900,7000)*np.exp(-T(.35)/.003),0,1),(.25*ding(.2,2700,.03),.055,1)),.55)
save('set_plastic',mix(.3,(ding(.25,430,.016)+.6*ding(.25,1080,.010)+.3*ding(.25,190,.022)+.45*nz(.25,500,4200)*np.exp(-T(.25)/.005),0,1),(.3*ding(.12,470,.012),.05,1)),.6)
save('set_card',mix(.3,(ding(.25,150,.022)+.9*nz(.25,180,1700)*np.exp(-T(.25)/.014),0,1)),.6); save('set_book',mix(.35,(ding(.3,104,.034)+.4*ding(.3,240,.016)+.7*nz(.3,150,1900)*np.exp(-T(.3)/.010),0,1)),.75)
save('set_metal',mix(.7,(ding(.65,430,.13)+.6*ding(.65,1130,.10)+.4*ding(.65,2390,.06)+.25*ding(.65,3970,.035)+.5*ding(.65,180,.03)+.5*nz(.65,500,6000)*np.exp(-T(.65)/.004),0,1)),.6)
save('switch',mix(.2,(tick(2100),0,.7),(ding(.1,520,.012)+.6*tick(1500).repeat(2)[:int(.1*SR)],.03,.9)),.65); save('knob',mix(.16,(tick(1500),0,.7),(tick(1150),.05,.5)),.45)
save('keys',mix(.18,(ding(.08,2700,.005)*.5+ding(.08,390,.012)+nz(.08,1200,7000)*np.exp(-T(.08)/.004),0,1),(.5*ding(.06,460,.009)+.4*nz(.06,1800,8000)*np.exp(-T(.06)/.003),.075,.8)),.5)
t=T(.42); save('soap',env(nz(.42,500,3200)*np.sin(np.pi*np.clip(t/.3,0,1))**1.5*.7+wet(.42,14,500,1700,.02,.05)*np.exp(-((t-.2)/.1)**2)*.8,.01,.06),.55)
b=np.zeros(int(.8*SR))
for i in range(16): put(b,ding(.12,R.uniform(1900,4600),.014)+.4*ding(.12,R.uniform(700,1100),.012),.01+i*.032+R.uniform(0,.018),np.exp(-i/9)*R.uniform(.4,1))
put(b,thud(260,.03,.3),.03,.6); save('chain',b,.5)
t=T(.7); save('cloth',env(nz(.7,350,3400)*(np.sin(np.pi*np.clip(t/.34,0,1))**2+.55*np.sin(np.pi*np.clip((t-.3)/.38,0,1))**2),.01,.08),.4)
t=T(1.6); save('seatspin',env((nz(1.6,300,1500)*.8+.35*np.sin(2*np.pi*np.cumsum(150*np.exp(-t/1.1))/SR))*np.exp(-t/.55)*(1+.5*np.sin(2*np.pi*np.cumsum(26*np.exp(-t/.9))/SR)),.02,.2),.45)
save('taploop',wet(2,70,700,2300,.012,.04)*.7+.55*pnoise(2,lambda f:band(f,2600,1.3)),.6,True); save('showerloop',.8*pnoise(2,lambda f:band(f,3300,1.6))+wet(2,120,900,3600,.008,.022)*.5,.7,True)
t=T(1.6); save('rollloop',(pnoise(1.6,lambda f:band(f,170,1.1))+.45*pnoise(1.6,lambda f:band(f,900,1.0)))*(1+.4*np.sin(2*np.pi*10*t)+.25*np.sin(2*np.pi*22.5*t)),.6,True)
t=T(1.0); save('vortexloop',sum(np.sin(2*np.pi*47*k*t+k)/k**.9 for k in range(1,14))*(1+.25*np.sin(2*np.pi*6*t))+.5*pnoise(1.0,lambda f:band(f,1300,1.1)),.5,True)
print(len(os.listdir('site/snd'))-1,'sounds', sum(os.path.getsize('site/snd/'+f) for f in os.listdir('site/snd') if f.endswith('.mp3'))//1024,'KB')
