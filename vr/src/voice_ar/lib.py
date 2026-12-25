import sherpa_onnx as S, soundfile as sf, numpy as np, glob, re, difflib
D=glob.glob('/home/claude/ar/m_sherpa*/sherpa*')[0]+'/'
def tts(th=2):
    c=S.OfflineTtsConfig(); m=c.model.supertonic; m.duration_predictor=D+'duration_predictor.int8.onnx'; m.text_encoder=D+'text_encoder.int8.onnx'; m.vector_estimator=D+'vector_estimator.int8.onnx'; m.vocoder=D+'vocoder.int8.onnx'; m.tts_json=D+'tts.json'; m.unicode_indexer=D+'unicode_indexer.bin'; m.voice_style=D+'voice.bin'; c.model.num_threads=th; return S.OfflineTts(c)
def say(T,text,sid=0,speed=1.0,steps=16,lang='ar',sil=.2):
    g=S.GenerationConfig(); g.sid=sid; g.speed=speed; g.num_steps=steps; g.silence_scale=sil; g.extra={'lang':lang}; a=T.generate(text,g); return np.asarray(a.samples,'f'),a.sample_rate
A=glob.glob('/home/claude/ar/asr/*')[0]+'/'
def asr(lang='ar',th=2): return S.OfflineRecognizer.from_whisper(encoder=A+'turbo-encoder.int8.onnx',decoder=A+'turbo-decoder.int8.onnx',tokens=A+'turbo-tokens.txt',num_threads=th,language=lang,task='transcribe',tail_paddings=300)
def hear(R,a,sr):
    s=R.create_stream(); s.accept_waveform(sr,np.concatenate([np.zeros(int(.3*sr),'f'),a,np.zeros(int(.4*sr),'f')])); R.decode_stream(s); return s.result.text.strip()
MARK=re.compile('[\u0610-\u061a\u064b-\u065f\u0670\u0640]')
def norm(t):
    t=MARK.sub('',t); t=re.sub('[أإآٱ]','ا',t).replace('ى','ي').replace('ة','ه').replace('ؤ','و').replace('ئ','ي').replace('ء',''); t=re.sub(r'[^\u0600-\u06ffa-zA-Z0-9 ]+',' ',t); t=re.sub('[،؛؟]',' ',t); return t.split()
def cer(a,b):
    a,b=' '.join(norm(a)),' '.join(norm(b)); p=list(range(len(b)+1))
    for i,x in enumerate(a):
        q=[i+1]
        for j,y in enumerate(b): q.append(min(p[j]+(x!=y),p[j+1]+1,q[j]+1))
        p=q
    return p[-1]/max(1,len(a))
