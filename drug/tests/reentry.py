import sys, os
from playwright.sync_api import sync_playwright
IWER=os.environ.get('IWER','/home/claude/m1/node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8123/lab-equipment/drug/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':900,'height':800}).new_page(); g.set_default_timeout(120000); errs=[]
    g.on('console', lambda m: errs.append(m.text[:200]) if m.type=='error' else None); g.on('pageerror', lambda e: errs.append(str(e)[:200]))
    g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script("window.xr=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:false}); xr.installRuntime({forceInstall:true}); xr.fovy=1.0; xr.position.set(0,1.62,0); xr.controllers.left.connected=false; xr.controllers.right.connected=false;")
    g.add_init_script(path='suite.js'); g.goto(URL); g.wait_for_function('window.READY===true')
    kick="()=>{window.__driving=false; CLOCK.now=Math.max(CLOCK.now,1)+0; if(!CLOCK.manual){CLOCK.now=performance.now(); CLOCK.manual=true} window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }"
    take="async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(30); await new Promise(r=>setTimeout(r,1000)); await D.step(4) }"
    g.evaluate(kick); g.click('#enter'); g.wait_for_function('M1.renderer.xr.isPresenting'); g.evaluate(take)
    g.evaluate("D.step(200)"); print('no controllers: panel says', repr(g.evaluate('M1.panel.warning')), '| diagnostics', g.evaluate("M1.diagnostics.rows().filter(r=>r[2]==='warn').map(r=>r.slice(0,2).join(' ')).join('; ')")); g.screenshot(path='nocontrollers.png')
    g.evaluate("async()=>{ xr.controllers.right.connected=true; xr.controllers.left.connected=true; await D.step(10); await D.home() }"); print('switched on: panel says', repr(g.evaluate('M1.panel.warning')))
    act="""async()=>{ const b=M1.panel.buttons[1], n=b.count||0, c=M1.room.cubes[2], T3=M1.THREE; D.place('right',D.rest('right'),D.centre(M1.panel,b)); await D.step(2); await D.trigger('right',true); await D.trigger('right',false); await D.settle();
      D.place('left',D.rest('left'),D.world(c)); await D.step(2); await D.grip('left',true); const h=c.parent===D.slot('left').controller; await D.grip('left',false); await D.settle(); return 'pressed '+(b.count-n)+', grabbed '+h+', eyes '+M1.renderer.xr.getCamera().cameras.length+', home yaw '+M1.head.yaw.toFixed(3) }"""
    print('visit 1:', g.evaluate(act))
    # he leaves holding a cube
    g.evaluate("async()=>{ const c=M1.room.cubes[0]; D.place('right',D.rest('right'),D.world(c)); await D.step(2); await D.grip('right',true); window.HELD=D.slot('right').holding?.name; }")
    g.evaluate("M1.renderer.xr.getSession().end()"); g.evaluate("()=>{ xr.controllers.right.updateButtonValue('squeeze',0) }"); g.wait_for_timeout(300)
    print('left VR holding', g.evaluate('HELD'), '| card:', g.inner_text('#card').replace('\n',' | ')[:330]); g.click('#last-title'); g.evaluate("D.step(3)"); g.screenshot(path='afterwards.png')
    g.evaluate("xr.position.set(0.8,1.6,0.4)"); g.evaluate(kick); g.click('#enter'); g.wait_for_function('M1.renderer.xr.isPresenting'); g.evaluate(take); g.evaluate("D.home()")
    print('visit 2:', g.evaluate(act), '| cube he held:', g.evaluate("M1.room.cubes[0].parent.name+', '+M1.physics.items[0].state"))
    print('errors', errs, g.evaluate('ERRORS.total')); b.close()
