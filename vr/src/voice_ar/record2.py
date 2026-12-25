# weak clips once more: more variants (speed, number of steps); the best one replaces the old clip only if it is understood better
import sys, os
sys.argv=[sys.argv[0]]+['__none__']+sys.argv[1:]; ids=sys.argv[2:]
exec(open('/home/claude/ar/record.py').read().split("for cid,who,text in L:")[0].replace('T=tts(); R=asr()','T=tts(1); R=asr("ar",1)'))
def score(K,t):
    k=key(t); d=lev(K,k)
    if len(K)<16:                       # the recogniser repeats very short clips: only the beginning counts
        d=min([lev(K,k[:n]) for n in range(max(1,len(K)-3),min(len(k),len(K)+3)+1)] or [d])
    return d
for cid,who,text in L:
    if cid not in ids: continue
    h=hashlib.md5((who+text).encode()).hexdigest(); sid,sp0=WHO[who]; K=key(text); spoken=pausal(text); old=log.get(cid,{}); best=None; short=len(K)<16 and who=='guide'
    if old.get('h')==h:
        a,sr=sf.read(f'wav/{cid}.wav',dtype='float32'); t=old['t']; best=(score(K,t)/max(8,len(K)),a,sr,t,'old')
        if short: best=None
    V=[(sp0,16),(sp0-.06,16),(sp0+.05,20),(sp0-.03,24),(sp0-.1,20),(sp0+.02,12)] if not short else [(1.12,16),(1.05,20),(1.18,20),(1.0,16),(1.1,24)]
    for sp,st in V:
        if best and best[0]<=.02: break
        a,sr=say(T,spoken,sid,sp,st); a=trim(a,sr); t=listen(R,a,sr); c=score(K,t)/max(8,len(K))
        if best is None or c<best[0]-1e-9: best=(c,a,sr,t,f'{sp:.2f}/{st}')
    if best[4]!='old': sf.write(f'wav/{cid}.wav',best[1],best[2])
    log[cid]={'h':h,'d':round(best[0]*max(8,len(K))),'c':round(best[0],3),'t':best[3],'s':round(len(best[1])/best[2],2),'n':9}; json.dump(log,open('log.json','w'),ensure_ascii=False,indent=0)
    print(cid,'was',old.get('c'),'now',round(best[0],3),best[4],log[cid]['s'],'s |',best[3][:150],flush=True)
print('DONE')
