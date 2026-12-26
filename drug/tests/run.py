import sys, json, time, argparse, os
from playwright.sync_api import sync_playwright
IWER=os.environ.get('IWER','/home/claude/m1/node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/'); a.add_argument('--only',default=''); a.add_argument('--start',default='0,1.62,0,0'); a.add_argument('--hz',type=float,default=72)
a.add_argument('--fault',default=''); a.add_argument('--mutate',default=''); a.add_argument('--shots',default=''); a.add_argument('--size',default='420x240'); a.add_argument('--layers',action='store_true'); o=a.parse_args()
W,H=map(int,o.size.split('x')); x,y,z,yaw=map(float,o.start.split(','))
ORDER=['start','reachObjects','reachButtons','press','triggerCubes','grab','grabNear','touchWins','throw','comesHome','twoHands','roll','walk','turn','teleport','panels','follow','reconnect','hands','blur','standsUp','recentre','acceptance']
MUT={ # faults put in on purpose, to see that the suite notices
 'shadow-at':('testpanel.js','  get finished()','  at(station, step) { this.s = station; }\n  get finished()'),
 'axes-0-1':('input.js','a.length >= 4 ? 2 : 0','0'),
 'hidden-blocks':('interactive.js','if (!shown(h.object)) continue;',''),
 'nothing-grabbable':('room.js','grabbable: true','grabbable: false'),
 'no-attach':('grab.js','slot.controller.attach(object);                             // keeps the world transform, so nothing jumps','slot.controller.add(object);')}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':W,'height':H}); g=c.new_page(); g.set_default_timeout(600000)
    reqs=[]; bad=[]; g.on('request', lambda r: reqs.append(r.url)); g.on('requestfailed', lambda r: bad.append(r.url)); g.on('response', lambda r: r.status>=400 and bad.append(f'{r.status} {r.url}'))
    errs=[]; g.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None); g.on('pageerror', lambda e: errs.append('uncaught '+str(e)[:300]))
    if o.mutate:
        f,old,new=MUT[o.mutate]
        def swap(route):
            s=route.fetch().text(); assert old in s, 'mutation target not found'; route.fulfill(body=s.replace(old,new,1),content_type='text/javascript')
        g.route('**/'+f, swap)
    g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script(f"window.xr=new IWER.XRDevice(IWER.metaQuest3,{{stereoEnabled:true}}); xr.installRuntime({{forceInstall:true,polyfillLayers:{str(o.layers).lower()}}}); xr.position.set({x},{y},{z}); xr.quaternion.set(0,Math.sin({yaw}/2),0,Math.cos({yaw}/2));")
    if o.fault=='silent':     # the Quest fault: controllers are there, but no inputsourceschange event ever comes
        g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(e.type==='inputsourceschange' && e.constructor!==Event){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.fault=='mute':       # controllers are there, but select and squeeze events never come
        g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    g.add_init_script(path='suite.js')
    g.goto(o.url); g.wait_for_function('window.READY===true', timeout=60000)
    g.evaluate("""async()=>{ const {THREE,INTERACTIVE}=M1; CLOCK.hz=%f; }"""%o.hz)
    # hand the clock to the test, then press the real button
    g.evaluate("()=>{CLOCK.now=performance.now(); CLOCK.manual=true; const pump=()=>{}; }")
    g.evaluate("()=>{ window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }")
    g.click('#enter'); g.wait_for_function('M1.renderer.xr.isPresenting', timeout=20000)
    g.evaluate("async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(60); await new Promise(r=>setTimeout(r,1200)); await D.home(); await D.step(20); }")
    names=[n for n in ORDER if not o.only or n in o.only.split(',')]; ok=0; out=[]
    for n in names:
        t=time.time()
        try:
            if n!='start': g.evaluate("T.reset()")
            r=g.evaluate(f"T.{n}()")
        except Exception as e: r=[False,'threw '+str(e).split('\n')[0][:300]]
        ok+=bool(r[0]); print(('PASS ' if r[0] else 'FAIL ')+n.ljust(13), r[1], f'[{time.time()-t:.1f}s]', flush=True)
        if o.shots: g.screenshot(path=f'{o.shots}-{n}.png')
    print('drawing through', g.evaluate("(l=>l instanceof XRWebGLLayer?'a plain WebGL layer':l?'a projection layer, as on the headset':'none')(M1.renderer.xr.getBaseLayer())"))
    print(f'{ok} of {len(names)} checks passed at {o.hz:g} frames/s; swallowed events', g.evaluate('window.SWALLOWED||0'), '; repairs', g.evaluate('M1.input.repairs'), '; presses from', g.evaluate("M1.input.slots.map(s=>s.trigger.from+'/'+s.squeeze.from).join()"))
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:5], '| recorded by the page', g.evaluate('ERRORS.total'), '| failed requests', len(bad), bad[:4], '| outside requests', len(out), out[:3])
    b.close()
