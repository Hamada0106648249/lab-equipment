# Reads voice_list.json and writes one wav per clip. Skips clips whose text did not change.
import json, os, hashlib, time, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
os.makedirs('wav',exist_ok=True)
L=json.load(open('/home/claude/lab3d/voice_list.json')); k=Kokoro('kokoro-v1.0.onnx','voices-v1.0.bin')
V={'guide':('af_heart',.92,'en-us'),'a':('bm_george',1.0,'en-gb'),'b':('bf_emma',1.0,'en-gb'),'c':('am_michael',1.0,'en-us')}
t0=time.time(); tot=0
for cid,who,text in L:
    h=hashlib.md5((who+text).encode()).hexdigest(); p=f'wav/{cid}.wav'
    if os.path.exists(p) and os.path.exists(p+'.h') and open(p+'.h').read()==h: continue
    v,sp,lang=V[who]; s,sr=k.create(text,voice=v,speed=sp,lang=lang); s=np.asarray(s,dtype=np.float32)
    idx=np.where(np.abs(s)>.006)[0]; s=s[max(0,idx[0]-int(.04*sr)):idx[-1]+int(.18*sr)]
    n=int(.02*sr); s[:n]*=np.linspace(0,1,n); s[-n:]*=np.linspace(1,0,n)
    sf.write(p,s,sr); open(p+'.h','w').write(h); tot+=len(s)/sr
    print(cid,round(len(s)/sr,1),'s',flush=True)
print('DONE',round(tot/60,1),'min of speech in',round((time.time()-t0)/60,1),'min',flush=True)
