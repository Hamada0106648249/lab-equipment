"""Carazolol by hand, in an emulated Quest 3. It looks at the picture itself, and judges the pose from the coordinate files."""
import sys, io, time, argparse, os
from playwright.sync_api import sync_playwright
from PIL import Image
IWER=os.environ.get('IWER','node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/dock/'); a.add_argument('--only',default='')
a.add_argument('--start',default='0,1.65,0,0',help='where the person really stands: x,y,z,turn'); a.add_argument('--fault',default=''); a.add_argument('--mutate',default='')
a.add_argument('--layers',action='store_true',help='draw through a projection layer, as the headset does')
a.add_argument('--size',default='1200x600'); a.add_argument('--shots',default=''); o=a.parse_args()
W,H=map(int,o.size.split('x')); x,y,z,yaw=map(float,o.start.split(','))
ORDER=['start','frames','place','pixels','point','note','open','pointOpen','placeOpen','takeFar','takeNear','twoHands','home','move','miss','dock','placeDocked','again','callPanel','shut','zones','panels','teleport','leave']
MUT={'deep-laser':('mol.js','if (t < 0 || t - r >= bestT) continue;','if (t < 0 || t >= bestT) continue;'),'resize':('main.js','minScale: SCALE, maxScale: SCALE','minScale: 1, maxScale: 1'),'old-eye':('mol.js','m.uniforms.uEyeW.value.setFromMatrixPosition(cam.matrixWorld);','cam.getWorldPosition(m.uniforms.uEyeW.value);')}   # the fault of build M2.4, put back on purpose
# IWER 2.11 installs its layers polyfill and then replaces it with a binding that has none. Keep the first one.
KEEP="(()=>{let k;Object.defineProperty(window,'XRWebGLBinding',{configurable:true,get(){return k},set(v){if(k&&'createProjectionLayer' in k.prototype&&!(v&&'createProjectionLayer' in v.prototype))return;k=v}});Object.defineProperty(window,'XRMediaBinding',{configurable:true,writable:true,value:undefined})})();"
def orange(c): return c[0]>200 and 70<c[1]<190 and c[2]<110
def run(g,n):
    if n=='pixels':                                        # is the cursor in the picture where the page says it is?
        want=g.evaluate('TR.cursors()'); im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); ok=0; miss=[]
        for c in want:
            near=[im.getpixel((min(W-1,max(0,int(c['x'])+i)),min(H-1,max(0,int(c['y'])+j)))) for i in range(-2,3) for j in range(-2,3)]
            if any(orange(p) for p in near): ok+=1
            else: miss.append(f"{c['eye']} eye, {c['hand']} hand: no cursor at {c['x']:.0f},{c['y']:.0f}")
        return [ok==len(want)==4, f"{ok} of {len(want)} cursors found in the picture at their true place, two hands in two eyes {'; '.join(miss)}"]
    if n in('placeOpen','placeDocked'): return g.evaluate('TR.place()')
    if n=='leave':
        g.evaluate("async()=>{ await D.step(26) }")                       # the page checks its own drawing every 24th frame: let it see one, away from the start
        g.evaluate("R2.renderer.xr.getSession().end()"); g.wait_for_timeout(400)
        short=g.inner_text('#short'); g.click('#copy'); g.wait_for_timeout(200); clip=g.evaluate("navigator.clipboard.readText()"); full=g.evaluate("document.getElementById('full').textContent")
        if o.shots: g.screenshot(path=o.shots+'-left.png'); open(o.shots+'-report.txt','w').write(full)
        done=full.split('---- the receptor test')[0].count('[x]'); return [done==8 and 'settled from' in full and 'A REPORT FROM BEFORE' in full and 'No errors' in short and 'true place' in short and clip.replace('\r','')==full, f"card says: {short} Copied {len(clip)} characters."]
    return g.evaluate(f"TR.{n}()")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':W,'height':H},permissions=['clipboard-read','clipboard-write']); g=c.new_page(); g.set_default_timeout(900000)
    reqs=[]; bad=[]; errs=[]
    g.on('request', lambda r: reqs.append(r.url)); g.on('requestfailed', lambda r: bad.append(r.url)); g.on('response', lambda r: r.status>=400 and bad.append(f'{r.status} {r.url}'))
    g.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None); g.on('pageerror', lambda e: errs.append('uncaught '+str(e)[:300]))
    if o.mutate:
        f,old,new=MUT[o.mutate]
        def swap(route):
            s=route.fetch().text(); assert old in s, 'mutation target not found'; route.fulfill(body=s.replace(old,new,1),content_type='text/javascript')
        g.route('**/r2/'+f, swap)
    g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script((KEEP if o.layers else '')+f"window.xr=new IWER.XRDevice(IWER.metaQuest3,{{stereoEnabled:true}}); xr.installRuntime({{forceInstall:true,polyfillLayers:{str(o.layers).lower()}}}); xr.position.set({x},{y},{z}); xr.quaternion.set(0,Math.sin({yaw}/2),0,Math.cos({yaw}/2));")
    g.add_init_script("for(const k of ['M1','R1']) Object.defineProperty(window,k,{configurable:true,get(){return window.R2}}); if(!localStorage.getItem('receptor test report')) localStorage.setItem('receptor test report',JSON.stringify({text:'A REPORT FROM BEFORE',ended:true}));")
    if o.fault=='silent': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(e.type==='inputsourceschange' && e.constructor!==Event){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.fault=='mute': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    g.add_init_script(path='suite_r1.js'); g.add_init_script(path='suite_r2.js')      # the second replaces what differs
    g.goto(o.url); g.wait_for_function('window.READY===true', timeout=120000)
    print(g.evaluate("async()=>TR.load(await (await fetch('../data/b1ar.pdb')).text(), await (await fetch('../data/carazolol.pdb')).text())"))
    g.evaluate("()=>{CLOCK.hz=72; CLOCK.now=performance.now(); CLOCK.manual=true; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }")
    g.click('#enter'); g.wait_for_function('M1.renderer.xr.isPresenting', timeout=60000)
    g.evaluate("async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(60); await new Promise(r=>setTimeout(r,1500)); await D.home(); await D.step(20); }")
    names=[n for n in ORDER if not o.only or n in o.only.split(',')]; ok=0
    for n in names:
        t=time.time()
        try:
            g.evaluate(f"TR.blind({str(n not in ('start','place','pixels','placeOpen','placeDocked','leave')).lower()})")     # logic needs no pictures
            r=run(g,n)
            if n=='home': continue
        except Exception as e: r=[False,'threw '+str(e).split('\n')[0][:300]]
        ok+=bool(r[0]); print(('PASS ' if r[0] else 'FAIL ')+n.ljust(11), r[1], f'[{time.time()-t:.0f}s]', flush=True)
        if o.shots and n!='leave': g.evaluate("async()=>{TR.blind(false); await D.step(1)}"); g.screenshot(path=f'{o.shots}-{n}.png')
    print(f"{ok} of {len([n for n in names if n!='home'])} checks passed;", f' person starts at {o.start}; swallowed events', g.evaluate('window.SWALLOWED||0'), '; presses from', g.evaluate("M1.input.slots.map(s=>s.trigger.from+'/'+s.squeeze.from).join()"))
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:3], '| recorded by the page', g.evaluate('ERRORS.total'), g.evaluate('(ERRORS.full||[]).slice(0,3)'), '| failed requests', len(bad), bad[:3], '| outside requests', len(out), out[:2])
    b.close()
