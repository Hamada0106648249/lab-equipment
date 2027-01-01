"""The drawing work of two pages at the same places, in the same emulated Quest 3: python3 cost.py [before after]
It counts shader runs. It does not measure a frame rate: this computer has no graphics chip, and the headset is another one."""
import sys, os
from playwright.sync_api import sync_playwright
IWER=os.environ.get('IWER','node_modules/iwer/build/iwer.min.js'); BASE='http://localhost:8123/lab-equipment/drug/'
PAGES=sys.argv[1:] or ['score','membrane']
KEEP="(()=>{let k;Object.defineProperty(window,'XRWebGLBinding',{configurable:true,get(){return k},set(v){if(k&&'createProjectionLayer' in k.prototype&&!(v&&'createProjectionLayer' in v.prototype))return;k=v}});Object.defineProperty(window,'XRMediaBinding',{configurable:true,writable:true,value:undefined})})();"
PLACES=[('room centre',(0,1.65,0),(0,1.3,-1.9)),('1.0 m from the receptor',(0,1.65,-0.118),(0,1.3,-1.9)),('0.40 m from the receptor',(0,1.65,-0.718),(0,1.3,-1.9)),
        ('0.5 m from the cut, right of the receptor',(1.8,1.65,-1.4),(1.5,1.2,-1.9)),('0.5 m from the cut, along the sheet',(2.6,1.5,-1.4),(0,1.2,-2.0)),('0.3 m from the cut, along the sheet',(3.0,1.3,-1.6),(-1,1.1,-2.1)),('0.5 m from the pocket',(-0.1,1.6,-1.45),(-0.13,1.44,-1.95)),('room centre, looking at the stands',(0,1.65,0),(0.75,1.0,-0.37))]
def measure(p,page):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_context(viewport={'width':1200,'height':600}).new_page(); g.set_default_timeout(900000); g.on('pageerror',lambda e: print('PAGE',str(e)[:300]))
    g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script(KEEP+"window.xr=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:true}); xr.installRuntime({forceInstall:true,polyfillLayers:true}); xr.position.set(0,1.65,0); Object.defineProperty(window,'M1',{configurable:true,get(){return window.R7||window.R6||window.R5||window.R4||window.R3||window.R2||window.R1}});")
    g.add_init_script(path='cost.js'); g.goto(BASE+page+'/'); g.wait_for_function('window.READY===true',timeout=120000)
    g.evaluate("()=>{CLOCK.hz=72; CLOCK.now=performance.now(); CLOCK.manual=true; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }")
    g.click('#enter'); g.wait_for_function('M1.renderer.xr.isPresenting',timeout=60000)
    g.evaluate("async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(60); await new Promise(r=>setTimeout(r,1500)); for(const s of ['left','right']) D.place(s,D.rest(s),D.rest(s).add(D.V(0,-1,0.2))); await D.step(20); }")
    # the pages from R5.0 on start at human size: go down first, with the button
    g.evaluate("async()=>{ if(!M1.travel) return; const P=M1.check,b=P.buttons.find(b=>b.id==='travel'); D.place('right',D.rest('right'),D.centre(P,b)); await D.step(3); await D.trigger('right',true); await D.trigger('right',false); const r=M1.renderer.render; M1.renderer.render=()=>{}; await D.step(400); M1.renderer.render=r; await D.step(2); if(!M1.travel.here('protein')) throw new Error('it did not go down') }")
    out={}
    for state in ('closed','open'):
        if state=='open': g.evaluate("async()=>{ const u=D.toDevice(D.V(0,1.65,0)),k=D.turnDevice(new M1.THREE.Quaternion()); xr.position.set(u.x,u.y,u.z); xr.quaternion.set(k.x,k.y,k.z,k.w); await D.step(3); const P=M1.check,b=P.buttons.find(b=>b.id==='open'); D.place('right',D.rest('right'),D.centre(P,b)); await D.step(3); await D.trigger('right',true); await D.trigger('right',false); const r=M1.renderer.render; M1.renderer.render=()=>{}; await D.step(140); M1.renderer.render=r; await D.step(2); if(M1.receptor.opened!==1) throw new Error('the pocket did not open') }")
        for name,at,to in PLACES:
            if state=='closed' and 'pocket' in name: continue     # he would stand inside the receptor
            out[state,name]=g.evaluate("""async([p,t])=>{ const T=M1.THREE,m=new T.Matrix4().lookAt(D.V(...p),D.V(...t),D.V(0,1,0)),q=D.turnDevice(new T.Quaternion().setFromRotationMatrix(m)),v=D.toDevice(D.V(...p)); xr.position.set(v.x,v.y,v.z); xr.quaternion.set(q.x,q.y,q.z,q.w); await D.step(2);
              for(const s of ['left','right']) D.place(s,D.rest(s),D.rest(s).add(D.V(0,-1,0.2))); await D.step(2); return COST(M1) }""",[list(at),list(to)])
    b.close(); return out
with sync_playwright() as p:
    all=[measure(p,k) for k in PAGES]
    print('million shader runs in one frame, both eyes: atoms + everything else; thousand triangles'); print(' '*52+''.join(k.ljust(34) for k in PAGES))
    for k in all[0]: print(f'{k[0]:7}{k[1]:45}'+''.join(f"{r[k]['atoms']:5.1f} + {r[k]['rest']:4.1f} = {r[k]['atoms']+r[k]['rest']:5.1f}  {r[k]['triangles']/1000:4.0f}k {r[k]['calls']:3d}".ljust(34) for r in all))
    print('most'.ljust(52)+''.join(f"{max(v['atoms'] for v in r.values()):5.1f} + ...  {max(v['atoms']+v['rest'] for v in r.values()):6.1f}  {max(v['triangles'] for v in r.values())/1000:4.0f}k".ljust(34) for r in all))
