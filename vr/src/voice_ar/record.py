# Records the Arabic clips. Every clip is written down again by a speech recogniser; a clip with differences is recorded again, and the best take is kept.
import json, os, hashlib, sys, time, re, numpy as np, soundfile as sf
sys.path.insert(0,'/home/claude/ar')
from lib import tts, say, asr, hear, norm
from pausal import pausal
os.makedirs('/home/claude/ar/wav',exist_ok=True); os.chdir('/home/claude/ar')
WHO={'guide':(5,1.34),'a':(7,1.15),'b':(1,1.3),'c':(8,1.3)}
NUM=set(' '.join(norm('واحد واحدا اثنان اثنين ثلاث ثلاثة اربع اربعة خمس خمسة ست ستة سبع ثمان ثماني تسع تسعة عشر عشرة عشرين عشرون وعشرين وعشرون ثلاثين اربعين خمسين وخمسين وخمسون تسعين وتسعين وتسعون وثمانين مئة مئه مائه مئتين مئتي مائتين الف اربعمئه اربعمائه ثلاثمئه ثلاثمائه سبعمئه سبعمائه وخمسه وخمسا ومئه ومائه بمئه وواحد اعشار وعشر عشرا وعشرا بالمئه بالمائه')).split())
SP=set('دي ام اس او سي كي بي تي ان اتش جي ايه اي وكي ود ودلتا دلتا ميكرو مولار ميكرومولار لتر لترا كالوري كيلو كيدي سيبي'.split())
def key(t): return ''.join(w for w in norm(re.sub('مائ','مئ',t)) if w not in NUM and w not in SP and not re.search('[0-9a-zA-Z]',w))
def lev(a,b):
    p=list(range(len(b)+1))
    for i,x in enumerate(a):
        q=[i+1]
        for j,y in enumerate(b): q.append(min(p[j]+(x!=y),p[j+1]+1,q[j]+1))
        p=q
    return p[-1]
def trim(a,sr):
    i=np.where(np.abs(a)>.006)[0]; a=a[max(0,i[0]-int(.04*sr)):i[-1]+int(.18*sr)].copy(); n=int(.02*sr); a[:n]*=np.linspace(0,1,n); a[-n:]*=np.linspace(1,0,n); return a
def listen(R,a,sr):          # the recogniser takes at most 30 s: longer clips are divided at a pause
    if len(a)/sr<27: return hear(R,a,sr)
    n=int(.02*sr); e=np.sqrt((a[:len(a)//n*n].reshape(-1,n)**2).mean(1)); e=np.convolve(e,np.ones(9)/9,'same'); lo,hi=int(.35*len(e)),int(.65*len(e)); c=(lo+int(np.argmin(e[lo:hi])))*n; return hear(R,a[:c],sr)+' '+hear(R,a[c:],sr)
L=json.load(open('/home/claude/lab3d/voice_list_ar.json')); only=set(sys.argv[1:]); T=tts(); R=asr(); log=json.load(open('log.json')) if os.path.exists('log.json') else {}; t0=time.time()
for cid,who,text in L:
    if only and cid not in only: continue
    h=hashlib.md5((who+text).encode()).hexdigest()
    if not only and log.get(cid,{}).get('h')==h and os.path.exists(f'wav/{cid}.wav'): continue
    sid,sp=WHO[who]; best=None; spoken=pausal(text); K=key(text)
    for take in range(3):
        a,sr=say(T,spoken,sid,sp+[0,-.05,.05][take],16); a=trim(a,sr); t=listen(R,a,sr); d=lev(K,key(t)); c=(d/max(8,len(K)),d)
        if best is None or c<best[0]: best=(c,a,sr,t)
        if best[0][1]<=2 or best[0][0]<=.045: break
    sf.write(f'wav/{cid}.wav',best[1],best[2]); log[cid]={'h':h,'d':best[0][1],'c':round(best[0][0],3),'t':best[3],'s':round(len(best[1])/best[2],2),'n':take+1}; json.dump(log,open('log.json','w'),ensure_ascii=False,indent=0)
    print(cid,best[0][1],round(best[0][0],3),log[cid]['s'],'takes',take+1,flush=True)
print('DONE',round((time.time()-t0)/60,1),'min',round(sum(v['s'] for v in log.values())/60,1),'min of speech',flush=True)
