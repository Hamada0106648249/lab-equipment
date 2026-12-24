# Same loudness for every clip, then small mono MP3 files.
import numpy as np, soundfile as sf, subprocess, os, glob, json
os.makedirs('site/snd/v',exist_ok=True); tot=0; dur={}
ids=[x[0] for x in json.load(open('voice_list.json'))]
for f in glob.glob('site/snd/v/*.mp3'):
    if os.path.basename(f)[:-4] not in ids: os.remove(f)
for i in ids:
    s,sr=sf.read(f'/home/claude/voice/wav/{i}.wav',dtype='float32'); n=int(.05*sr); m=len(s)//n; r=np.sqrt((s[:m*n].reshape(m,n)**2).mean(1)); a=r[r>r.max()*.12]; g=.105/np.sqrt((a**2).mean()); s=s*g; pk=np.abs(s).max()
    if pk>.95: s=np.tanh(s*1.0/.95)*.95 if pk<1.4 else s*.95/pk
    sf.write('/tmp/v.wav',s,sr,subtype='PCM_16'); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/v.wav','-ac','1','-ar','24000','-b:a','48k',f'site/snd/v/{i}.mp3'],check=True); tot+=os.path.getsize(f'site/snd/v/{i}.mp3'); dur[i]=round(len(s)/sr,2)
json.dump(dur,open('voice_dur.json','w')); print(len(ids),'clips',round(sum(dur.values())/60,1),'min',tot//1024,'KB'); print('longest',sorted(dur.items(),key=lambda x:-x[1])[:6])
