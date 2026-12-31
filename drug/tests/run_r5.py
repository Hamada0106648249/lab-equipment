"""The change of scale, in an emulated Quest 3. Human size first, then the move, then every check of the membrane at protein size, then the move from many places and with full hands, the wrist bar, and what belongs to the body in metres."""
import sys, io, time, argparse, os, math, base64
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageDraw, ImageFilter
IWER=os.environ.get('IWER','node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/arrive/'); a.add_argument('--only',default='')
a.add_argument('--start',default='0,1.65,0,0',help='where the person really stands: x,y,z,turn'); a.add_argument('--fault',default=''); a.add_argument('--mutate',default='')
a.add_argument('--layers',action='store_true',help='draw through a projection layer, as the headset does')
a.add_argument('--size',default='1200x600'); a.add_argument('--shots',default=''); o=a.parse_args()
W,H=map(int,o.size.split('x')); x,y,z,yaw=map(float,o.start.split(','))
ORDER=['start','human','seenHuman','wristSmall','seenWristSmall','down','wristBig','seenWristBig','frames','place','pixels','point','note','geometry','sheetNames','sheetNote','lipid','one','picture','height','reuse','cost','open','pointOpen','placeOpen','takeFar','takeNear','twoHands','home','move','six','home','miss','dock','placeDocked','again',
       'numbers','change','settle','redraw','texts','seen','placeRead','visit','free','ways','after','callPanel','shut','zones','panels','teleport','wall','costOpen','seenMove','metres','places','holding','hands','aside','three','placeMove','costMove','journey','always','leave','return']
QUIET=('home','after')                                      # steps between checks
SEEN=('start','down','seenHuman','seenWristSmall','seenWristBig','seenMove','place','pixels','picture','placeOpen','placeDocked','seen','placeRead','leave')      # these need the picture
MUT={'deep-laser':('r2/mol.js','if (t < 0 || t - r >= bestT) continue;','if (t < 0 || t >= bestT) continue;'),'resize':('r5/main.js','minScale: SCALE, maxScale: SCALE','minScale: 1, maxScale: 1'),
     'old-eye':('r4/domes.js','m.uniforms.uToWorld.value.setFromMatrix4(cam.matrixWorld);','cam.getWorldPosition(new THREE.Vector3()); m.uniforms.uToWorld.value.setFromMatrix4(cam.matrixWorld);'),   # the fault of build M2.4, put back on purpose. Give it a --start away from the middle
     'every-frame':('r3/readout.js','if (!this.visible || now - this.last < 1000 / RATE) return;\n    const v = this.values, d = this.drawn;\n    if (v[0] === d[0] && v[1] === d[1] && v[2] === d[2]) return;','if (!this.visible) return;\n    const v = this.values, d = this.drawn;'),   # the fault of the old station
     'in-the-way':('r5/main.js','also: () => waysFree(W, H, strict) && ','also: () => '),'wrong-oxygen':('r3/score.js',"a.name === 'OD2'","a.name === 'OD1'"),
     'thin':('r4/bilayer.js','y: l.y + s * a.x + c * y, z: l.leaf * a.z,','y: l.y + s * a.x + c * y, z: l.leaf * (a.z - 1),'),                       # a sheet 2 angstrom too thin
     'off-place':('r4/lipid.js','home.p.set(lipid.x, lipid.y,','home.p.set(lipid.x + 0.1, lipid.y,'),                                              # home, but 3 mm beside its place
     'no-gap':('r4/bilayer.js','this.out = id; this.material.uniforms.uGone.value = id;','this.out = id;'),                                        # the lipid is in the hand and still in the sheet
     'back-first':('r4/bilayer.js','.sort((i, j) => A[i].y - A[j].y)','.sort((i, j) => A[j].y - A[i].y)'),                                        # the hidden atoms are drawn first, so nothing can be skipped
     'into-sheet':('r5/main.js','if (wish.z >= Math.min(receptor.cut + NEXT, me.z)) return step(x, z);','return step(x, z);'),                                               # the stick carries him into the lipids
     'far-counts':('r5/witness.js','const good = this.near && ','const good = '),
     'jump-cut':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 0.02;'),                                                    # a silent rescale
     'too-slow':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 4;'),
     'not-quite':('r5/travel.js','this.stop = w.to; this.show(w.to.magnification);','this.stop = w.to; this.show(w.to.magnification * 0.999);'),       # it ends a thousandth too small
     'turns-him':('r5/travel.js','w.slid = s;','w.slid = s; this.rig.rotation.y += 0.001;'),                                                        # he is turned while the scale changes, by a tenth of a degree in all
     'no-tunnel':('r5/tunnel.js','object.visible = k > 0;','object.visible = false;'),
     'fixed-number':('r5/main.js','wrist.tell(travel.nanometres(head.position.y),','wrist.tell(travel.nanometres(1.65),'),                            # the number on the wrist does not come from his height
     'keeps-hold':('r5/main.js','for (const s of input.slots) if (s.holding) grabber.end(s);\n  if (drug','if (drug'),                             # the hand takes what it holds along to the other size
     'panel-stays':('r5/main.js','function inTheWay(p) {','function inTheWay(p) { return false;'),                                                   # no panel is placed again after a move
     'four-texts':('r5/desk.js','export const MOST = 3;','export const MOST = 4;'),
     'old-eye-move':('r5/tunnel.js','m.name = name; m.renderOrder = order;','m.onBeforeRender = (r, s, eye) => { eye.getWorldPosition(new THREE.Vector3()); }; m.name = name; m.renderOrder = order;'),    # the fault of build M2.4 in the new part: only while the scale changes, and only away from the middle
     'no-warmth':('r5/main.js','if (warming && xrFrame)','if (false)')}                                                                # box 8 ticks in the middle of the room
# IWER 2.11 installs its layers polyfill and then replaces it with a binding that has none. Keep the first one.
KEEP="(()=>{let k;Object.defineProperty(window,'XRWebGLBinding',{configurable:true,get(){return k},set(v){if(k&&'createProjectionLayer' in k.prototype&&!(v&&'createProjectionLayer' in v.prototype))return;k=v}});Object.defineProperty(window,'XRMediaBinding',{configurable:true,writable:true,value:undefined})})();"
# Every word written on a canvas, with its colour, and how often a canvas was cleared and sent to the graphics chip
SAID="(()=>{const P=CanvasRenderingContext2D.prototype,t=P.fillText,r=P.fillRect,G=WebGL2RenderingContext.prototype;P.fillText=function(s,...a){(this.canvas.said||=[]).push({s:String(s),c:this.fillStyle});return t.call(this,s,...a)};P.fillRect=function(x,y,w,h){const c=this.canvas;if(x<=0&&y<=0&&w>=c.width&&h>=c.height){c.said=[];c.draws=(c.draws||0)+1}return r.call(this,x,y,w,h)};for(const k of ['texImage2D','texSubImage2D']){const f=G[k];G[k]=function(...a){const s=a[a.length-1];if(s instanceof HTMLCanvasElement)s.sent=(s.sent||0)+1;return f.apply(this,a)}}})();"
def orange(c): return c[0]>200 and 70<c[1]<190 and c[2]<110

# ---- the three numbers, worked out here from the two files and nothing else. No line of this comes from the page
HERE=os.path.dirname(os.path.abspath(__file__)); DATA=os.path.join(HERE,'..','data')
def atoms(f,tag): return [(l[12:16].strip(),int(l[22:26]),tuple(float(l[a:a+8]) for a in (30,38,46))) for l in open(os.path.join(DATA,f)) if l.startswith(tag)]
PROT,LIG=atoms('b1ar.pdb','ATOM'),atoms('carazolol.pdb','HETATM'); MID=[sum(a[2][k] for a in LIG)/len(LIG) for k in range(3)]
touching=lambda pose:{r for _,r,p in PROT if any(math.dist(p,q)<4.5 for q in pose)}
TRUE=touching([a[2] for a in LIG]); OD2=next(p for n,r,p in PROT if r==1138 and n=='OD2')
def expect(shift,turn):                                    # turned about its own middle, then moved: degrees and angstrom
    x,y,z=0.36,0.48,0.8; t=math.radians(turn); c,s=math.cos(t),math.sin(t); k=1-c
    M=((c+x*x*k,x*y*k-z*s,x*z*k+y*s),(y*x*k+z*s,c+y*y*k,y*z*k-x*s),(z*x*k-y*s,z*y*k+x*s,c+z*z*k))
    pose=[tuple(sum(M[i][j]*(a[2][j]-MID[j]) for j in range(3))+MID[i]+shift[i] for i in range(3)) for a in LIG]
    return len(TRUE&touching(pose)), math.sqrt(sum(math.dist(p,a[2])**2 for p,a in zip(pose,LIG))/len(LIG)), math.dist(pose[[a[0] for a in LIG].index('N19')],OD2)
POSES=[([0,0,0],0),([0.4,-0.3,0.2],6),([0.7,-0.5,0.6],14),([1.15,0,0],0),([0,0,0],22),([1.6,-1.2,1.4],25),([0,0,0],180),([3,-2,1],70),([-9,3,2],40),([-0.9,-0.6,-0.4],-10)]

def run(g,n):
    if n=='pixels':                                        # is the cursor in the picture where the page says it is?
        want=g.evaluate('TR.cursors()'); im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); ok=0; miss=[]
        for c in want:
            near=[im.getpixel((min(W-1,max(0,int(c['x'])+i)),min(H-1,max(0,int(c['y'])+j)))) for i in range(-2,3) for j in range(-2,3)]
            if any(orange(p) for p in near): ok+=1
            else: miss.append(f"{c['eye']} eye, {c['hand']} hand: no cursor at {c['x']:.0f},{c['y']:.0f}")
        return [ok==len(want)==4, f"{ok} of {len(want)} cursors found in the picture at their true place, two hands in two eyes {'; '.join(miss)}"]
    if n in('placeOpen','placeDocked','placeRead'): return g.evaluate('TR.place()')
    def shot(name=''):
        if o.shots and name: g.screenshot(path=f'{o.shots}-{name}.png')
        return Image.open(io.BytesIO(g.screenshot())).convert('RGB')
    def match(s,im):                                       # is a drawing of the page in the picture, at its place, in each eye? 1 is the same
        cv=Image.open(io.BytesIO(base64.b64decode(s['canvas'].split(',')[1]))).convert('L').filter(ImageFilter.BoxBlur(3)); im=im.convert('L'); res=[]
        for e in (0,1):
            all_=[k for k in s['spots'] if k[0]==e]; p=[(cv.getpixel((min(cv.width-1,int(u*cv.width)),min(cv.height-1,int(v*cv.height)))),im.getpixel((int(x),int(y)))) for k,u,v,x,y in all_ if e*W//2<=x<(e+1)*W//2 and 0<=y<H]
            ma=sum(a for a,_ in p)/len(p); mb=sum(b for _,b in p)/len(p); cov=sum((a-ma)*(b-mb) for a,b in p); res.append((len(p)/len(all_),cov/math.sqrt(sum((a-ma)**2 for a,_ in p)*sum((b-mb)**2 for _,b in p)+1e-9)))
        return res
    if n=='seenHuman':                                     # the marker in the picture: its ball, its ring, and the clear floor inside the ring
        e=g.evaluate('TR.shotHuman()'); im=shot('human'); px=lambda q: im.getpixel((int(q[0]),int(q[1]))); near=lambda q: any(c[0]-c[2]>50 for c in [im.getpixel((int(q[0])+i,int(q[1])+j)) for i in range(-2,3) for j in range(-2,3)])
        r=[(near(k['ball']),sum(near(q) for q in k['ring']),min(px(k['floor']))>200) for k in e]; return [all(a and b==4 and c for a,b,c in r), '; '.join(f"{'right' if i else 'left'} eye: the ball {'at' if a else 'NOT AT'} its place, {b} of 4 spots of the ring, the floor {'clear' if c else 'NOT CLEAR'} inside it" for i,(a,b,c) in enumerate(r))]
    if n in('seenWristSmall','seenWristBig'):              # the number on the wrist, in the picture of both eyes
        s=g.evaluate('TR.shotWrist()'); im=shot(n); r=match(s,im); g.evaluate("async()=>{ TR.blind(true); D.place('left',D.rest('left'),D.rest('left').add(D.V(0,-1,0.2))); await D.step(20) }")
        return [s['shows']==s['want'] and all(a>0.99 and b>0.75 for a,b in r), f"\"{s['shows']}\" on his wrist; "+'; '.join(f"{'right' if i else 'left'} eye: {a*100:.0f}% of the letters inside the picture, and they match what was drawn to {b:.2f} of 1" for i,(a,b) in enumerate(r))]
    if n=='seenMove':                                      # on the way down: the edges are dark, the line can be read, and the receptor is where it has to be at that size
        out=[]; ok=True; corner=lambda im,e: max(max(im.getpixel((e*W//2+x,y))) for x in (3,W//2-4) for y in (3,H-4)); lum=lambda c: (c[0]*3+c[1]*6+c[2])/10
        for t in ('before',0.56,0.7,0.85,'end'):
            s=g.evaluate('t=>TR.shotMove(t)',t); im=shot(f'move{t}'); dark=[corner(im,e) for e in (0,1)]; on=[]; free=[]
            for k in s['eyes']:
                inside=[q for q in k['dark'] if k['e']*W//2+8<q[0]<(k['e']+1)*W//2-8 and 8<q[1]<H-8]; on.append(sum(lum(im.getpixel((int(q[0]),int(q[1]))))<190 for q in inside)/max(1,len(inside)))
                free.append(sum(q is not None and lum(im.getpixel((int(q[0]),int(q[1]))))>185 for q in k['floor'])>=2 if t in(0.56,0.7) else True)
            r=match(s['line'],im) if 'line' in s else None; tight=t in(0.56,0.7,0.85); mol=t in(0.7,0.85,'end')
            good=(max(dark)<40)==tight and (not mol or min(on)>0.97) and all(free) and (t in('before','end') or (r and all(a>0.99 and b>0.7 for a,b in r))); ok&=good
            out.append(f"{'at its end' if t=='end' else 'before it' if t=='before' else f'at {t:.0%} of the time'}, one angstrom {s['k']*0.03:.2g} m: the corners {'dark' if max(dark)<40 else 'clear'}{f', {min(on):.0%} of the spots on the receptor are where they have to be' if mol else ''}{', the floor before it free' if t in(0.56,0.7) and all(free) else ''}{f', the line matches what was written to {min(b for a,b in r):.2f} of 1' if r else ''}{'' if good else ' WRONG '+str((dark,on,free,r))}")
        g.evaluate('TR.blind(true)'); return [ok,'; '.join(out)]
    if n=='costOpen': return g.evaluate('TR.cost()')
    if n=='picture':                                       # one lipid is taken out of sight: is there a gap in the picture, exactly there, and is it gone afterwards?
        shots=[]
        for step in (0,1,2): info=g.evaluate('k=>TR.picture(k)',step); shots.append((info,Image.open(io.BytesIO(g.screenshot())).convert('RGB').crop((0,0,W//2,H)))); o.shots and shots[-1][1].save(f'{o.shots}-picture{step}.png')
        g.evaluate('TR.picture(3)'); spots=shots[0][0]['spots']; mask=Image.new('L',(W//2,H)); pen=ImageDraw.Draw(mask)
        for x,y,r in spots: pen.ellipse((x-r-3,y-r-3,x+r+3,y+r+3),fill=255)
        def d(a,b,where=None):                             # how many pixels differ, everywhere or under the mask
            r,g_,b_=ImageChops.difference(a,b).split(); m=ImageChops.lighter(ImageChops.lighter(r,g_),b_).point(lambda v: 255 if v>24 else 0); return sum((ImageChops.darker(m,where) if where else m).histogram()[1:])
        n_in=sum(mask.histogram()[1:]); a=d(shots[0][1],shots[1][1],mask); b=d(shots[0][1],shots[1][1])-a; c=d(shots[0][1],shots[2][1])
        return [shots[1][0]['out'] is not None and shots[2][0]['out'] is None and a>0.5*n_in and b<0.0005*W*H/2 and c<0.0001*W*H/2, f"a front lipid covers {n_in} pixels of the left eye. While it is out, {a} of them change and {b} elsewhere; when it is home again {c} pixels of {W*H//2} differ from the first picture"]
    if n=='numbers':                                       # what the panel says in known poses, against the two files
        ok=len(TRUE)==19; worst=[0,0]; out=[]
        for i,(shift,turn) in enumerate(POSES):
            c,r,d=expect(shift,turn); s=g.evaluate('([h,s,t])=>TR.pose(h,s,t)',['right' if i<6 else 'left',shift,turn]); worst=[max(worst[0],abs(s['rmsd']-r)),max(worst[1],abs(s['anchor']-d))]
            fine=s['contacts']==c and s['of']==19 and abs(s['rmsd']-r)<0.0051 and abs(s['anchor']-d)<0.0051 and s['green']==(r<=2)==s['match'] and s['marked']==(d<=3.5); ok&=fine; out.append(f"{s['text']}{'' if fine else f' WRONG, the files give {c}, {r:.3f}, {d:.3f}'}")
            if i==5: g.evaluate('D.grip("right",false)')
        g.evaluate('TR.after()'); return [ok, f"{len(POSES)} known poses, both hands. The panel says: {'; '.join(out)}. Largest difference from the files: {worst[0]:.4f} and {worst[1]:.4f} Å, less than one rounding"]
    if n=='seen':                                          # is the readout in the picture, at its place, and with these very numbers on it?
        s=g.evaluate('TR.scene([1.2,-1.0,1.1],18)'); im=Image.open(io.BytesIO(g.screenshot())).convert('L'); cv=Image.open(io.BytesIO(base64.b64decode(s['canvas'].split(',')[1]))).convert('L'); small=cv.resize((cv.width//4,cv.height//4),Image.BOX); res=[]
        for e in (0,1):
            p=[(small.getpixel((min(small.width-1,int(u*small.width)),min(small.height-1,int(v*small.height)))),im.getpixel((int(x),int(y)))) for k,u,v,x,y in s['spots'] if k==e and x>=0]
            ma=sum(a for a,_ in p)/len(p); mb=sum(b for _,b in p)/len(p); cov=sum((a-ma)*(b-mb) for a,b in p); res.append((len(p)/len(s['spots'])*2,cov/math.sqrt(sum((a-ma)**2 for a,_ in p)*sum((b-mb)**2 for _,b in p)+1e-9)))
        if o.shots: g.screenshot(path=o.shots+'-seen.png')
        return [max(r[0] for r in res)>0.99 and all(r[1]>0.8 for r in res), f"\"{s['shows']['text']}\" on the panel; "+'; '.join(f"{'right' if e else 'left'} eye: {res[e][0]*100:.0f}% of the panel inside the picture, and it matches what was drawn on it to {res[e][1]:.2f} of 1" for e in (0,1))]
    if n=='leave':
        g.evaluate("async()=>{ await D.step(26) }")                       # the page checks its own drawing every 24th frame: let it see one, away from the start
        g.evaluate("R4.renderer.xr.getSession().end()"); g.wait_for_timeout(400)
        short=g.inner_text('#short'); g.click('#copy'); g.wait_for_timeout(200); clip=g.evaluate("navigator.clipboard.readText()"); full=g.evaluate("document.getElementById('full').textContent")
        if o.shots: g.screenshot(path=o.shots+'-left.png'); open(o.shots+'-report.txt','w').write(full)
        done=full.split('---- membrane')[0].count('[x]'); return [done==8 and 'to protein size in 2.5' in full and 'At human size' in full and 'During the moves' in full and 'settled from' in full and 'readout: on for' in full and 'lipid: taken out' in full and 'changed in the hand: yes' in full and 'Next to the membrane' in full and 'A REPORT FROM BEFORE' in full and 'No errors' in short and 'true place' in short and clip.replace('\r','')==full, f"card says: {short} Copied {len(clip)} characters."]
    if n=='return':                                        # in again, out with a lipid in the hand, and in once more
        enter="async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(60); await new Promise(r=>setTimeout(r,800)); await D.home(); await D.step(10); }"
        kick="()=>{ window.__driving=false; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }"
        go=lambda down=True: (g.evaluate(kick), g.click('#enter',timeout=20000), g.wait_for_function('M1.renderer.xr.isPresenting',timeout=60000), g.evaluate(enter), g.evaluate('TR.blind(true)'), down and g.evaluate('TR.descend()'))
        go(); held=g.evaluate('TR.leaving()'); g.evaluate('TR.blind(false)'); g.evaluate("R4.renderer.xr.getSession().end()"); g.wait_for_timeout(400); g.evaluate("()=>{ xr.controllers.right.updateButtonValue('squeeze',0) }"); g.evaluate('D.step(3)')
        go(); r=g.evaluate('TR.returned()'); half=g.evaluate('TR.halfway()'); g.evaluate('TR.blind(false)'); g.evaluate("R4.renderer.xr.getSession().end()"); g.wait_for_timeout(400); g.evaluate('D.step(3)'); go(False); q=g.evaluate('TR.afterHalf()')
        return [held and r[0] and half and q[0], r[1]+('' if held else ' BUT NO LIPID WAS IN HIS HAND')+'; '+q[1]]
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
        g.route('**/drug/'+f, swap)
    g.add_init_script(SAID); g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script((KEEP if o.layers else '')+f"window.xr=new IWER.XRDevice(IWER.metaQuest3,{{stereoEnabled:true}}); xr.installRuntime({{forceInstall:true,polyfillLayers:{str(o.layers).lower()}}}); xr.position.set({x},{y},{z}); xr.quaternion.set(0,Math.sin({yaw}/2),0,Math.cos({yaw}/2));")
    g.add_init_script("for(const k of ['M1','R1','R2','R3','R4']) Object.defineProperty(window,k,{configurable:true,get(){return window.R5}}); if(!localStorage.getItem('membrane test report')) localStorage.setItem('membrane test report',JSON.stringify({text:'A REPORT FROM BEFORE\\n\\n---- older',ended:true}));")
    if o.fault=='silent': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(e.type==='inputsourceschange' && e.constructor!==Event){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.fault=='mute': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    g.add_init_script(path='suite_r1.js'); g.add_init_script(path='suite_r5.js'); g.add_init_script(path='cost.js')      # the second replaces what differs
    g.goto(o.url); g.wait_for_function('window.READY===true', timeout=120000)
    print(g.evaluate("async()=>TR.load(await (await fetch('../data/b1ar.pdb')).text(), await (await fetch('../data/carazolol.pdb')).text(), await (await fetch('../data/lipid.json')).text(), await (await fetch('../data/pocket.json')).text())"))
    g.evaluate("()=>{CLOCK.hz=72; CLOCK.now=performance.now(); CLOCK.manual=true; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }")
    g.click('#enter'); g.wait_for_function('M1.renderer.xr.isPresenting', timeout=60000)
    g.evaluate("async()=>{ window.__driving=true; clearInterval(window.__kick); TR.blind(true); await D.step(60); await new Promise(r=>setTimeout(r,1500)); await D.home(); await D.step(20); TR.blind(false); await D.step(2); }")
    names=[n for n in ORDER if not o.only or n in o.only.split(',')]; ok=0
    small=('start','human','seenHuman','wristSmall','seenWristSmall','down'); there='down' in names
    for n in names:
        t=time.time()
        try:
            if n not in small and not there: g.evaluate("TR.blind(true)"); g.evaluate("TR.descend()"); there=True
            g.evaluate(f"TR.now='{n}'; TR.blind({str(n not in SEEN).lower()})")     # logic needs no pictures
            r=run(g,n)
            if n in QUIET: continue
        except Exception as e: r=[False,'threw '+str(e).split('\n')[0][:300]]
        ok+=bool(r[0]); print(('PASS ' if r[0] else 'FAIL ')+n.ljust(11), r[1], f'[{time.time()-t:.0f}s]', flush=True)
        if o.shots and n not in('leave','return'): g.evaluate("async()=>{TR.blind(false); await D.step(1)}"); g.screenshot(path=f'{o.shots}-{n}.png')
    print(f"{ok} of {len([n for n in names if n not in QUIET])} checks passed;", f' person starts at {o.start}; swallowed events', g.evaluate('window.SWALLOWED||0'), '; presses from', g.evaluate("M1.input.slots.map(s=>s.trigger.from+'/'+s.squeeze.from).join()"))
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:3], '| recorded by the page', g.evaluate('ERRORS.total'), g.evaluate('(ERRORS.full||[]).slice(0,3)'), '| failed requests', len(bad), bad[:3], '| outside requests', len(out), out[:2])
    b.close()
