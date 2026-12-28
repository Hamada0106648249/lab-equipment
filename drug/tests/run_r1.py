"""The receptor test page in an emulated Quest 3. Beside the usual checks it looks at the picture itself."""
import sys, io, time, argparse, os
from playwright.sync_api import sync_playwright
from PIL import Image
IWER=os.environ.get('IWER','node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/receptor/'); a.add_argument('--only',default='')
a.add_argument('--start',default='0,1.65,0,0',help='where the person really stands: x,y,z,turn'); a.add_argument('--fault',default=''); a.add_argument('--mutate',default='')
a.add_argument('--layers',action='store_true',help='draw through a projection layer, as the headset does'); a.add_argument('--shell',action='store_true',help='run the Milestone 1 checks on this page')
a.add_argument('--size',default='1200x600'); a.add_argument('--shots',default=''); a.add_argument('--pocket',action='store_true',help='only the picture checks, on the old pocket page'); o=a.parse_args()
W,H=map(int,o.size.split('x')); x,y,z,yaw=map(float,o.start.split(','))
ORDER=['start','frames','place','pixels','point','note','button','cube','move','arc','panels','close','placeAgain','teleport','leave']
SHELL=['grab','grabNear','touchWins','throw','twoHands','roll','walk','turn','comesHome','triggerCubes','follow','reconnect','hands','blur','standsUp','recentre']      # teleport has its own check here: the receptor stands in the old one's way
MUT={'old-eye':('mol.js','m.uniforms.uEyeW.value.setFromMatrixPosition(cam.matrixWorld);','cam.getWorldPosition(m.uniforms.uEyeW.value);')}   # the fault of build M2.4, put back on purpose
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
    if n=='placeAgain': return g.evaluate('TR.place()')    # after walking and turning, when the visitor has moved
    if n=='leave':
        g.evaluate("R1.renderer.xr.getSession().end()"); g.wait_for_timeout(400)
        short=g.inner_text('#short'); g.click('#copy'); g.wait_for_timeout(200); clip=g.evaluate("navigator.clipboard.readText()"); full=g.evaluate("document.getElementById('full').textContent")
        if o.shots: g.screenshot(path=o.shots+'-left.png'); open(o.shots+'-report.txt','w').write(full)
        done=full.count('[x]'); return [done==8 and 'No errors' in short and 'true place' in short and clip.replace('\r','')==full, f"card says: {short} Copied {len(clip)} characters."]
    if o.shell: return g.evaluate(f"T.{n}()")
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
        g.route('**/r1/'+f, swap)
    g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script((KEEP if o.layers else '')+f"window.xr=new IWER.XRDevice(IWER.metaQuest3,{{stereoEnabled:true}}); xr.installRuntime({{forceInstall:true,polyfillLayers:{str(o.layers).lower()}}}); xr.position.set({x},{y},{z}); xr.quaternion.set(0,Math.sin({yaw}/2),0,Math.cos({yaw}/2));")
    g.add_init_script("Object.defineProperty(window,'M1',{configurable:true,get(){return window.R1||window.M2}});"+("Object.defineProperty(window,'R1',{configurable:true,get(){return window.M2}});" if o.pocket else ''))
    if o.fault=='silent': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(e.type==='inputsourceschange' && e.constructor!==Event){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.fault=='mute': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.shell: g.add_init_script(path='suite.js')
    g.add_init_script(path='suite_r1.js')
    g.goto(o.url); g.wait_for_function('window.READY===true', timeout=120000)
    if not o.pocket: print('atoms read by the test', g.evaluate("async()=>TR.load(await (await fetch('../data/b1ar.pdb')).text())"))
    g.evaluate("()=>{CLOCK.hz=72; CLOCK.now=performance.now(); CLOCK.manual=true; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }")
    g.click('#enter'); g.wait_for_function('M1.renderer.xr.isPresenting', timeout=60000)
    g.evaluate("async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(60); await new Promise(r=>setTimeout(r,1500)); await D.home(); await D.step(20); }")
    if o.pocket:
        g.evaluate("""TR.cursors=async()=>{ for(const [s,k] of [['left',-1],['right',1]]) D.place(s,D.rest(s),M2.model.localToWorld(D.V(6*k,-20,4+9*k))); await D.step(4); const x=M2.renderer.xr,T3=M2.THREE,W=innerWidth/2,H=innerHeight,out=[];
          x.getCamera().cameras.forEach((eye,e)=>{ const view=new T3.Matrix4().multiplyMatrices(M2.rig.matrixWorld,eye.matrix).invert(); for(const s of M2.input.slots){ const v=s.cursor.position.clone().applyMatrix4(view),c=new T3.Vector4(v.x,v.y,v.z,1).applyMatrix4(eye.projectionMatrix); out.push({eye:e?'right':'left',hand:s.side,x:(e+.5+.5*c.x/c.w)*W,y:(.5-.5*c.y/c.w)*H}) } }); return out }""")
        globals()['orange']=lambda c: c[2]>170 and c[0]<130                       # its cursor on the receptor is blue
    names=['place','pixels'] if o.pocket else [n for n in (SHELL if o.shell else ORDER) if not o.only or n in o.only.split(',')]; ok=0
    for n in names:
        t=time.time()
        try:
            if o.shell: g.evaluate("T.reset()"); g.evaluate("TR.blind(true)")
            else: g.evaluate(f"TR.blind({str(n not in ('start','place','pixels','close','placeAgain','leave')).lower()})")     # logic needs no pictures
            r=run(g,n)
        except Exception as e: r=[False,'threw '+str(e).split('\n')[0][:300]]
        ok+=bool(r[0]); print(('PASS ' if r[0] else 'FAIL ')+n.ljust(11), r[1], f'[{time.time()-t:.0f}s]', flush=True)
        if o.shots and n!='leave': g.evaluate("async()=>{TR.blind(false); await D.step(1)}"); g.screenshot(path=f'{o.shots}-{n}.png')
    print(f'{ok} of {len(names)} checks passed; person starts at {o.start}; swallowed events', g.evaluate('window.SWALLOWED||0'), '; presses from', g.evaluate("M1.input.slots.map(s=>s.trigger.from+'/'+s.squeeze.from).join()"))
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:3], '| recorded by the page', g.evaluate('ERRORS.total'), g.evaluate('(ERRORS.full||[]).slice(0,3)'), '| failed requests', len(bad), bad[:3], '| outside requests', len(out), out[:2])
    b.close()
