import sys, time, argparse, os
from playwright.sync_api import sync_playwright
IWER=os.environ.get('IWER','/home/claude/m1/node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/pocket/')
a.add_argument('--only',default=''); a.add_argument('--hz',type=float,default=72); a.add_argument('--fault',default=''); o=a.parse_args()
ORDER=['start','reach','buttons','walkSteps','naming','oneNote','carry','numbers','scoreFollows','deviceCheck','compare','reset','dolly','cutaway','board']
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':420,'height':420}); g=c.new_page(); g.set_default_timeout(900000)
    reqs=[]; bad=[]; errs=[]
    g.on('request', lambda r: reqs.append(r.url)); g.on('requestfailed', lambda r: bad.append(r.url))
    g.on('response', lambda r: r.status>=400 and bad.append(f'{r.status} {r.url}'))
    g.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None)
    g.on('pageerror', lambda e: errs.append('uncaught '+str(e)[:300]))
    g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script("window.xr=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:true}); xr.installRuntime({forceInstall:true}); xr.position.set(0,1.62,0);")
    if o.fault=='mute':
        g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    g.add_init_script(path='suite2.js')
    t=time.time(); g.goto(o.url); g.wait_for_function('window.READY===true', timeout=120000)
    print('loaded in %.1f s'%(time.time()-t))
    g.evaluate("window.M1=window.M2")
    g.evaluate(f"CLOCK.hz={o.hz}")
    g.evaluate("()=>{CLOCK.now=performance.now(); CLOCK.manual=true; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }")
    g.click('#enter'); g.wait_for_function('M2.renderer.xr.isPresenting', timeout=60000)
    g.evaluate("async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(20); await new Promise(r=>setTimeout(r,1500)); await D.home(); await D.step(10) }")
    names=[n for n in ORDER if not o.only or n in o.only.split(',')]; ok=0
    for n in names:
        t=time.time()
        try: r=g.evaluate(f"T2.{n}()")
        except Exception as e: r=[False,'threw '+str(e).split('\n')[0][:300]]
        ok+=bool(r[0]); print(('PASS ' if r[0] else 'FAIL ')+n.ljust(13), r[1], f'[{time.time()-t:.0f}s]', flush=True)
    print(f'{ok} of {len(names)} checks passed at {o.hz:g} frames/s')
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:4], '| recorded by the page', g.evaluate('ERRORS.total'), '| failed requests', len(bad), bad[:3], '| outside requests', len(out), out[:3])
    print('frame', g.evaluate("JSON.stringify(M2.pace)"), '| draw calls', g.evaluate('M2.renderer.info.render.calls'), '| triangles', g.evaluate('M2.renderer.info.render.triangles'))
    b.close()
