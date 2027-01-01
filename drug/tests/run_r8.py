"""The tablet and its surface, in an emulated Quest 3. The molecules against data/bisoprolol.pdb, atom for atom; where the packing
says each of them lies; what a ray meets; that a molecule which has come off can be taken, held, turned and let go without a jump,
and one that is still in the solid cannot; twenty minutes of molecules that come off; the wrist bar and the change of scale; both
eyes, before, during and after it; and what the drawing costs with the most molecules in flight.

The 87 checks of R7.0 need the receptor, and there is none on this page. They go on running, unchanged, on the page they were written
for:  python3 run_r8.py --board  is  python3 run_r7.py  with the same choices. Those of them that mean something here are in
suite_r8.js too, turned to what stands on this page, under the names they had."""
import sys, io, time, argparse, os, math, base64, colorsys, subprocess
IWER=os.environ.get('IWER','node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
if '--board' in sys.argv: sys.exit(subprocess.call([sys.executable,'run_r7.py',*[k for k in sys.argv[1:] if k!='--board']]))
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageDraw, ImageFilter
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/tablet/'); a.add_argument('--only',default='')
a.add_argument('--start',default='0,1.65,0,0',help='where the person really stands: x,y,z,turn'); a.add_argument('--fault',default='',help='silent or mute'); a.add_argument('--mutate',default='',help='a fault, put back on purpose. Only the checks that have to notice it are run, unless --only names others')
a.add_argument('--layers',action='store_true',help='draw through a projection layer, as the headset does')
a.add_argument('--stop',action='store_true',help='stop at the first check that fails: enough for a fault that was put in on purpose')
a.add_argument('--size',default='1200x600'); a.add_argument('--shots',default=''); a.add_argument('--list',action='store_true',help='the names of the checks and of the faults'); o=a.parse_args()
W,H=map(int,o.size.split('x')); x,y,z,yaw=map(float,o.start.split(','))
ORDER=['start','guard','human','seenHuman','takeTablet','wristSmall','seenWristSmall','down','frames','wristBig','seenWristBig','atoms','geometry','names','pixels','place','note','wording','handover','seenHandover','take','stuck','twoHands','oneEach','seenLoose','seenJoin','longrun','wholeAgain','texts','callPanel','zones','panels','teleport','wall','seenMove','metres','places','holding','hands','aside','three','placeMove','costMove','cost','always','leave','return','returnHeld']
SEEN=('start','down','seenHuman','seenWristSmall','seenWristBig','seenMove','seenLoose','seenJoin','seenHandover','place','pixels','leave')      # these need the picture
SMALL=('start','guard','human','seenHuman','takeTablet','wristSmall','seenWristSmall','down')                                     # these begin at human size
# An old fault or a new one, put back on purpose: the file, what stands there, what takes its place, and the checks that have to notice. Each of these runs has to fail
MUT={'old-eye':('r8/main.js','=> { own(...a); material.uniforms','=> { a[2].getWorldPosition(new THREE.Vector3()); own(...a); material.uniforms','descend,place'),                     # the fault of build M2.4, in the new material
     'old-eye-move':('r5/tunnel.js','m.name = name; m.renderOrder = order;','m.onBeforeRender = (r, s, eye) => { eye.getWorldPosition(new THREE.Vector3()); }; m.name = name; m.renderOrder = order;','placeMove'),      # the same one, only while the scale changes
     'deep-laser':('r2/mol.js','if (t < 0 || t - r >= bestT) continue;','if (t < 0 || t >= bestT) continue;','names'),                                                       # the laser ends inside the atom
     'jump-cut':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 0.02;','down'),                                                                        # a silent rescale
     'too-slow':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 4;','down'),
     'not-quite':('r5/travel.js','this.stop = w.to; this.show(w.to.magnification);','this.stop = w.to; this.show(w.to.magnification * 0.999);','down'),                       # it ends a thousandth too small
     'turns-him':('r5/travel.js','w.slid = s;','w.slid = s; this.rig.rotation.y += 0.001;','down'),
     'no-tunnel':('r5/tunnel.js','object.visible = k > 0;','object.visible = false;','down'),
     'silent':('r8/main.js','line.say(to.key); line.show(true);','line.say(to.key);','down'),                                                                                # no line of narration
     'fixed-number':('r8/main.js','wrist.tell(travel.nanometres(head.position.y),','wrist.tell(travel.nanometres(1.65),','wristSmall,down,wristBig'),                        # the number on the wrist does not come from his height
     'no-warmth':('r8/main.js','if (warming && xrFrame)','if (false)','down'),                                                                                               # shaders are built while he is on the way
     'keeps-hold':('r8/main.js','  for (const s of input.slots) if (s.holding) grabber.end(s);\n  if (tabletTrip.flight)','  if (tabletTrip.flight)','holding'),             # the hand takes what it holds along to the other size
     'panel-stays':('r8/main.js','function inTheWay(p) {','function inTheWay(p) { return false;','aside'),
     'four-texts':('r5/desk.js','export const MOST = 3;','export const MOST = 4;','texts'),
     'shadow':('r8/check.js','    super.draw(g, W, H, now);\n','    this.press = now; super.draw(g, W, H, now);\n','guard'),                                                                        # the fault of R7.0: a property of the panel hides its method
     'counts-anywhere':('r8/witness.js','const good = coming && ','const good = ','frames'),                                                                                   # box 8 ticks at human size
     'into-solid':('r8/main.js','if (short <= 0) return step(x, z);','return step(x, z);','wall'),                                                                           # the stick carries him into the molecules
     'not-home':('r8/main.js','tabletTrip.send(pill.home,','tabletTrip.send({ p: pill.home.p.clone().add(new THREE.Vector3(0.003, 0, 0)), q: pill.home.q },','takeTablet'),     # the tablet comes home 3 mm beside its place
     'says-a-rate':('r8/notes.js','The specks only show that it moves.','Ten molecules leave it per second.','wording'),
     'says-crystal':('r8/notes.js',"'The molecules are real. Their packing is drawn,', 'not a crystal structure.'","'The molecules are real. Their packing', 'is the crystal structure.'",'wording'),
     # the molecules
     'one-atom':('data/bisoprolol.pdb','@ATOM','@MOVED','atoms'),                                                                                                            # one atom of the file is read 0.01 angstrom beside its place
     'mirror':('r8/main.js','z: a.z - middle.z }));','z: middle.z - a.z }));','atoms'),                                                                                      # the mirror image of the molecule
     'still-drawn':('r8/solid.js','layer.fresh.delete(w); this.write(layer, w);\n    this.last','layer.fresh.delete(w);\n    this.last','handover,atoms'),                    # it has come off and is still in the solid
     'bright':('r8/loose.js','A.setY(me.w * this.count + t, light[t])','A.setY(me.w * this.count + t, 1)','handover'),                                                      # it flashes in the frame in which it lets go
     'takes-solid':('r8/loose.js','name: me.group.name, grabbable: false','name: me.group.name, grabbable: true','stuck'),                                                   # one that is still in the solid can be taken
     'jumps':('r8/loose.js','super.taken(slot);','super.taken(slot); this.object.position.y += 0.02;','take'),                                                               # 2 cm, in the frame in which it is taken
     'hangs':('r8/loose.js','g.position.addScaledVector(me.v, dt / s); this.turn(g, me.turning, dt);','if (!me.let) g.position.addScaledVector(me.v, dt / s); this.turn(g, me.turning, dt);','take'),      # let go, it hangs in the air
     'resize':('r8/loose.js','minScale: this.scale, maxScale: this.scale','minScale: 0.001, maxScale: 1','twoHands'),
     'late':('r8/main.js',"    guard('places', () => loose.send());","    if (false) loose.send();",'twoHands'),                                                              # in both hands it is drawn where they were one frame ago
     'too-many':('r8/loose.js','export const MOST = 12;','export const MOST = 15;','longrun'),
     'dries-up':('r8/loose.js','if (this.wait <= 0) {','if (this.wait <= 0 && this.log.off < 60) {','longrun'),                                                              # after a while none comes off any more
     'left-in-list':('r8/loose.js',"me.state = 'fading'; me.fade = 0; unregister(g); }","me.state = 'fading'; me.fade = 0; }",'longrun'),
     'through-others':('r8/loose.js','if (!this.solid.meets(spots, g.position, GAP, a, b)) return;','return;','longrun'),                                                    # it goes through its neighbours
     'not-whole':('r8/main.js',"if (stop.key === 'human') loose.reset();","if (stop.key === 'human') void 0;",'wholeAgain'),                                                # the next time the surface is not whole again
     'ring':('r8/solid.js','if (length((middle - OVAL) / HALF) <= 1.0 && middle.y >= LOWEST) discard;','if (length((middle - OVAL) / HALF) <= 1.08 && middle.y >= LOWEST) discard;','seenJoin')}      # a dark ring between the molecules and their picture
if o.mutate:
    f_,old_,new_,which_=MUT[o.mutate]
    if old_=='@ATOM': line=[l for l in open('../data/bisoprolol.pdb') if l.startswith('HETATM')][9]; old_,new_=line,line[:30]+f'{float(line[30:38])+0.01:8.3f}'+line[38:]
    MUT[o.mutate]=(f_,old_,new_); o.only=o.only or 'start,'+which_.replace('descend,','')                    # start is there so that a page that does not even come up is seen as that
if o.list: print('checks:',' '.join(ORDER)); print('faults:',' '.join(MUT)); sys.exit()
# IWER 2.11 installs its layers polyfill and then replaces it with a binding that has none. Keep the first one.
KEEP="(()=>{let k;Object.defineProperty(window,'XRWebGLBinding',{configurable:true,get(){return k},set(v){if(k&&'createProjectionLayer' in k.prototype&&!(v&&'createProjectionLayer' in v.prototype))return;k=v}});Object.defineProperty(window,'XRMediaBinding',{configurable:true,writable:true,value:undefined})})();"
# Every word written on a canvas: what stands on it now, and everything that was ever written on any of them
SAID="(()=>{const P=CanvasRenderingContext2D.prototype,t=P.fillText,r=P.fillRect,E=window.EVER=new Map();P.fillText=function(s,...a){(this.canvas.said||=[]).push({s:String(s),c:this.fillStyle});let m=E.get(this.canvas);if(!m)E.set(this.canvas,m=new Set());m.add(String(s));return t.call(this,s,...a)};P.fillRect=function(x,y,w,h){const c=this.canvas;if(x<=0&&y<=0&&w>=c.width&&h>=c.height){c.said=[];c.draws=(c.draws||0)+1}return r.call(this,x,y,w,h)};})();"
# While a check needs no picture, the emulator does not copy the empty ones to the screen either: that took ten times as long as the page itself
DARK="(()=>{const G=WebGL2RenderingContext.prototype;for(const k of ['drawArrays','blitFramebuffer','clear']){const f=G[k];G[k]=function(...a){if(window.DARK)return;return f.apply(this,a)}}})();"
ENTER="async()=>{ window.__driving=true; clearInterval(window.__kick); TR.blind(true); await D.step(60); await new Promise(r=>setTimeout(r,%d)); await D.home(); await D.step(20); TR.blind(false); await D.step(2); }"
KICK="()=>{ window.__driving=false; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }"
def orange(c): return c[0]>200 and 70<c[1]<190 and c[2]<110

def run(g,n):
    def shot(name=''):
        if o.shots and name: g.screenshot(path=f'{o.shots}-{name}.png')
        return Image.open(io.BytesIO(g.screenshot())).convert('RGB')
    def match(s,im):                                       # is a drawing of the page in the picture, at its place, in each eye? 1 is the same
        cv=Image.open(io.BytesIO(base64.b64decode(s['canvas'].split(',')[1]))).convert('L').filter(ImageFilter.BoxBlur(3)); im=im.convert('L'); res=[]
        for e in (0,1):
            all_=[k for k in s['spots'] if k[0]==e]; p=[(cv.getpixel((min(cv.width-1,int(u*cv.width)),min(cv.height-1,int(v*cv.height)))),im.getpixel((int(x),int(y)))) for k,u,v,x,y in all_ if e*W//2<=x<(e+1)*W//2 and 0<=y<H]
            if not p: res.append((0.0, 0.0)); continue
            ma=sum(a for a,_ in p)/len(p); mb=sum(b for _,b in p)/len(p); cov=sum((a-ma)*(b-mb) for a,b in p); res.append((len(p)/len(all_),cov/math.sqrt(sum((a-ma)**2 for a,_ in p)*sum((b-mb)**2 for _,b in p)+1e-9)))
        return res
    def differs(a,b,level=24):                             # a mask of the points that are not the same in two pictures
        r,g_,b_=ImageChops.difference(a,b).split(); return ImageChops.lighter(ImageChops.lighter(r,g_),b_).point(lambda v: 255 if v>level else 0)
    def discs(balls):                                      # a mask of the outlines of balls
        m=Image.new('L',(W,H)); pen=ImageDraw.Draw(m)
        for q in balls: pen.polygon([tuple(k) for k in q],fill=255)
        return m
    number=lambda m: sum(m.histogram()[1:]); both=ImageChops.darker
    if n=='pixels':                                        # is the cursor in the picture where the page says it is?
        want=g.evaluate('TR.cursors()'); im=shot('cursors'); ok=0; miss=[]
        for c in want:
            near=[im.getpixel((min(W-1,max(0,int(c['x'])+i)),min(H-1,max(0,int(c['y'])+j)))) for i in range(-2,3) for j in range(-2,3)]
            if any(orange(p) for p in near): ok+=1
            else: miss.append(f"{c['eye']} eye, {c['hand']} hand: no cursor at {c['x']:.0f},{c['y']:.0f}")
        return [ok==len(want)==4, f"{ok} of {len(want)} cursors found in the picture at their true place, two hands in two eyes {'; '.join(miss)}"]
    if n in('seenWristSmall','seenWristBig'):              # the number on the wrist, in the picture of both eyes
        s=g.evaluate('TR.shotWrist()'); im=shot(n); r=match(s,im); g.evaluate("async()=>{ TR.blind(true); D.place('left',D.rest('left'),D.rest('left').add(D.V(0,-1,0.2))); await D.step(20) }")
        return [s['shows']==s['want'] and all(a>0.99 and b>0.75 for a,b in r), f"\"{s['shows']}\" on his wrist; "+'; '.join(f"{'right' if i else 'left'} eye: {a*100:.0f}% of the letters inside the picture, and they match what was drawn to {b:.2f} of 1" for i,(a,b) in enumerate(r))]
    if n=='seenHuman':                                     # the tablet is taken out of sight: does the picture change where the tablet has to be, in each eye, and nowhere else?
        s=g.evaluate('TR.shotHuman(0)'); a_=shot('human'); g.evaluate('TR.shotHuman(1)'); b_=shot(); g.evaluate('TR.shotHuman(2)'); c_=shot(); d=differs(a_,b_,6); back=number(differs(a_,c_,6)); res=[]
        for e in (0,1):
            half=Image.new('L',(W,H)); ImageDraw.Draw(half).rectangle((e*W//2,0,(e+1)*W//2-1,H),fill=255); face=Image.new('L',(W,H)); ImageDraw.Draw(face).polygon([tuple(q) for q in s['eyes'][e]['inner']],fill=255); round_=Image.new('L',(W,H)); ImageDraw.Draw(round_).polygon([tuple(q) for q in s['eyes'][e]['outer']],fill=255)
            inside=number(both(d,face)); all_=number(both(d,half)); far=all_-number(both(both(d,half),round_)); res.append((number(face),inside/max(1,number(face)),far))
        return [all(n_>400 and p>0.97 and f<25 for n_,p,f in res) and back<25, '; '.join(f"{'right' if i else 'left'} eye: the tablet covers {n_} points, {p:.1%} of them change when it is taken out of sight, and {f} elsewhere" for i,(n_,p,f) in enumerate(res))]
    if n=='seenLoose':                                     # the molecules that have come off are taken out of sight: the picture changes where their atoms have to be, and nowhere else. And each atom has its own colour
        s=g.evaluate('TR.shotLoose(0)'); a_=shot('loose'); g.evaluate('TR.shotLoose(1)'); b_=shot(); g.evaluate('TR.shotLoose(2)'); d=differs(a_,b_,10); res=[]; out=[]; ok=True
        for e in (0,1):
            half=Image.new('L',(W,H)); ImageDraw.Draw(half).rectangle((e*W//2,0,(e+1)*W//2-1,H),fill=255); seen=both(discs(s['eyes'][e]['clear']),half); all_=both(discs(s['eyes'][e]['all']).filter(ImageFilter.MaxFilter(5)),half); inside=number(both(d,seen)); off=number(both(d,half))-number(both(d,all_)); good=number(seen)>600 and inside>0.97*number(seen) and off<12; ok&=good
            res.append(f"{'right' if e else 'left'} eye: {s['eyes'][e]['molecules']} molecules cover {number(seen)} points that nothing hides, {inside/max(1,number(seen)):.1%} of them change when they are taken out of sight, and {off} elsewhere{'' if good else ' WRONG'}")
        want={'C':lambda h,t,v:285<=h<=345 and t>0.3,'N':lambda h,t,v:200<=h<=262 and t>0.3,'O':lambda h,t,v:(h<=28 or h>=338) and t>0.35}
        for el in 'CNO':
            spots=[(q[0],q[1]) for e in (0,1) for q in s['eyes'][e]['atoms'] if q[2]==el]; right=0
            bad_=[]
            for px,py in spots:
                hue=(lambda c:(c[0]*360,c[1],c[2]))(colorsys.rgb_to_hsv(*[v/255 for v in a_.getpixel((int(px),int(py)))])); fine=want[el](*hue); right+=fine
                if not fine: bad_.append((int(px),int(py),*[round(v,2) for v in hue]))
            good=len(spots)>=(10 if el=='C' else 2) and right>=0.85*len(spots); ok&=good; out.append(f"{right} of {len(spots)} {dict(C='carbon',N='nitrogen',O='oxygen')[el]} atoms in their own colour{'' if good else ' WRONG '+str(bad_[:12])}")
        solid=[a_.getpixel((int(q[0]),int(q[1]))) for e in (0,1) for q in s['eyes'][e]['solid']]; pale=sum(285<=colorsys.rgb_to_hsv(*[v/255 for v in c])[0]*360<=350 and colorsys.rgb_to_hsv(*[v/255 for v in c])[1]<0.62 for c in solid); loose_=[colorsys.rgb_to_hsv(*[v/255 for v in a_.getpixel((int(q[0]),int(q[1])))])[1] for e in (0,1) for q in s['eyes'][e]['atoms'] if q[2]=='C']; packed_=[colorsys.rgb_to_hsv(*[v/255 for v in c])[1] for c in solid]; mean=lambda q: sum(q)/max(1,len(q))
        good=len(solid)>40 and pale>0.9*len(solid) and mean(loose_)>mean(packed_)+0.1; ok&=good; g.evaluate('TR.blind(true)')
        return [ok,f"{'; '.join(res)}; {', '.join(out)}; in the solid {pale} of {len(solid)} carbon atoms are of the paler pink, with a mean colour strength of {mean(packed_):.2f} against {mean(loose_):.2f} for those that have come off"]
    if n=='seenJoin':                                      # the picture of the surface is taken away: does the view change where the picture has to be, and nowhere that a drawn molecule has its place?
        s=g.evaluate('TR.shotJoin(0)'); a_=shot('join'); g.evaluate('TR.shotJoin(1)'); b_=shot(); g.evaluate('TR.shotJoin(2)'); d=differs(a_,b_,5); on=lambda q: d.getpixel((int(q[0]),int(q[1])))>0
        here=[on(q) for q in s if q[2]]; not_=[on(q) for q in s if not q[2]]; g.evaluate('TR.blind(true)')
        return [len(here)>120 and len(not_)>40 and sum(here)>0.97*len(here) and sum(not_)<0.03*len(not_),f"of {len(s)} places round the rim of the oval, seen with both eyes, the picture is there in {sum(here)} of the {len(here)} where it has to be, and in {sum(not_)} of the {len(not_)} that belong to a molecule that is drawn itself"]
    if n=='seenHandover':                                  # the frame in which a molecule leaves the solid: nothing may flash or jump in the picture
        out=[]; ok=True; seen=0
        for i in range(3):
            if not g.evaluate('TR.shotHandover(0)'): return [False,'no molecule came off']
            a_=shot('before the handover' if not i else ''); s=g.evaluate('TR.shotHandover(1)'); b_=shot('after the handover' if not i else ''); m=discs(s['spots']); d=differs(a_,b_,20); n_=number(m); c=number(both(d,m)); good=s['came'] and (n_==0 or c<0.03*n_); ok&=good; seen+=n_>200; out.append(f"{c} of the {n_} points that it covers")
        g.evaluate('TR.blind(true)'); return [ok and seen>=2,f"from the last frame in the solid to the first one on its own, three times: the picture changes in {'; '.join(out)}"]
    if n=='seenMove':                                      # on the way down: the edges are dark, and the line can be read
        out=[]; ok=True; corner=lambda im,e: max(max(im.getpixel((e*W//2+x,y))) for x in (3,W//2-4) for y in (3,H-4))
        for t in ('before',0.3,0.56,0.7,0.85,'end'):
            s=g.evaluate('t=>TR.shotMove(t)',t); im=shot(f'move{t}'); dark=[corner(im,e) for e in (0,1)]; r=match(s['line'],im) if 'line' in s else None; tight=t in(0.3,0.56,0.7,0.85)
            good=(max(dark)<40)==tight and (t in('before','end') or bool(r and all(a>0.99 and b>0.7 for a,b in r))); ok&=good
            out.append(f"{'at its end' if t=='end' else 'before it' if t=='before' else f'at {t:.0%} of the time'}: the corners {'dark' if max(dark)<40 else 'clear'}{f', the line matches what was written to {min(b for a,b in r):.2f} of 1' if r else ''}{'' if good else ' WRONG '+str((dark,r))}")
        g.evaluate('TR.blind(true)'); return [ok,'; '.join(out)]
    def out_(): g.evaluate('TR.blind(false)'); g.evaluate("R8.renderer.xr.getSession().end()"); g.wait_for_timeout(400); g.evaluate("()=>{ for(const s of ['left','right']) { xr.controllers[s].updateButtonValue('squeeze',0); xr.controllers[s].updateButtonValue('trigger',0) } }"); g.evaluate('D.step(3)')
    def in_(): g.evaluate(KICK); g.click('#enter',timeout=20000); g.wait_for_function('R8.renderer.xr.isPresenting',timeout=60000); g.evaluate(ENTER%800); g.evaluate('TR.blind(true)')
    if n=='leave':
        g.evaluate("async()=>{ await D.step(26) }"); g.evaluate("R8.renderer.xr.getSession().end()"); g.wait_for_timeout(400)      # the page checks its own drawing every 24th frame: let it see one, away from the start
        short=g.inner_text('#short'); g.click('#copy'); g.wait_for_timeout(200); clip=g.evaluate("navigator.clipboard.readText()"); full=g.evaluate("document.getElementById('full').textContent")
        if o.shots: g.screenshot(path=o.shots+'-left.png'); open(o.shots+'-report.txt','w').write(full)
        mine=full.split('---- results board')[0]; lacks=[k for k in ('to the surface in 2.5','At human size','During the moves','At the surface','with something in the hand','with molecules coming off','tablet: taken','have come off in this visit','drifted','the foremost layer is number','loose molecules','solid','tablet','A REPORT FROM BEFORE') if k not in full]
        return [mine.count('[x]')==8 and not lacks and 'No errors' in short and 'true place' in short and clip.replace('\r','')==full, f"card says: {short} Copied {len(clip)} characters{'. MISSING: '+', '.join(lacks) if lacks else ''}{'' if mine.count('[x]')==8 else f'. ONLY {mine.count(chr(91)+chr(120)+chr(93))} BOXES'}."]
    if n=='return':                                        # in again, out in the middle of a move, and in once more
        in_(); r=g.evaluate('TR.returned()'); half=g.evaluate('TR.halfway()'); out_(); in_(); q=g.evaluate('TR.afterHalf()'); return [r[0] and half and q[0], r[1]+'; '+q[1]]
    if n=='returnHeld':                                    # out with a molecule in one hand, and in again; out with the tablet in the hand, and in again
        held=g.evaluate("TR.leavingWith('molecule')"); out_(); in_(); r=g.evaluate('TR.afterHeld()'); held2=g.evaluate("TR.leavingWith('tablet')"); out_(); in_(); q=g.evaluate('TR.afterHeld()')
        return [held and held2 and r[0] and q[0], f"out with a molecule in his hand{'' if held else ' WHICH WAS NOT THERE'}: {r[1]}; out with the tablet in his hand{'' if held2 else ' WHICH WAS NOT THERE'}: {q[1]}"]
    return g.evaluate(f"TR.{n}()")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':W,'height':H},permissions=['clipboard-read','clipboard-write']); g=c.new_page(); g.set_default_timeout(1800000)
    reqs=[]; bad=[]; errs=[]
    g.on('request', lambda r: reqs.append(r.url)); g.on('requestfailed', lambda r: bad.append(r.url)); g.on('response', lambda r: r.status>=400 and bad.append(f'{r.status} {r.url}'))
    g.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None); g.on('pageerror', lambda e: errs.append('uncaught '+str(e)[:300]))
    if o.mutate:
        f,old,new=MUT[o.mutate]
        def swap(route):
            s=route.fetch().text(); assert old in s, 'mutation target not found'; route.fulfill(body=s.replace(old,new,1),content_type='text/javascript' if f.endswith('.js') else 'application/octet-stream')
        g.route('**/drug/'+f, swap)
    g.add_init_script(SAID); g.add_init_script(DARK); g.add_init_script(path='driver.js'); g.add_init_script(path=IWER)
    g.add_init_script((KEEP if o.layers else '')+f"window.xr=new IWER.XRDevice(IWER.metaQuest3,{{stereoEnabled:true}}); xr.installRuntime({{forceInstall:true,polyfillLayers:{str(o.layers).lower()}}}); xr.position.set({x},{y},{z}); xr.quaternion.set(0,Math.sin({yaw}/2),0,Math.cos({yaw}/2));")
    g.add_init_script("Object.defineProperty(window,'M1',{configurable:true,get(){return window.R8}}); if(!localStorage.getItem('board test report')) localStorage.setItem('board test report',JSON.stringify({text:'A REPORT FROM BEFORE\\n\\n---- older',ended:true}));")
    if o.fault=='silent': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(e.type==='inputsourceschange' && e.constructor!==Event){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.fault=='mute': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    g.add_init_script(path='suite_r8.js'); g.add_init_script(path='cost.js')
    g.goto(o.url)
    try: g.wait_for_function('window.READY===true', timeout=60000)
    except Exception: print('FAIL start         the page did not come up:', g.evaluate('ERRORS.full.slice(0,3)'), errs[:3]); b.close(); sys.exit(1)
    HERE=os.path.dirname(os.path.abspath(__file__)); DATA=os.path.join(HERE,'..','data')      # the test reads the files from the disk, not through the page
    print(g.evaluate("([a,b])=>TR.load(a,b)",[open(os.path.join(DATA,k)).read() for k in('bisoprolol.pdb','packing.json')]), flush=True)
    g.evaluate("()=>{CLOCK.hz=72; CLOCK.now=performance.now(); CLOCK.manual=true}"); g.evaluate(KICK)
    g.click('#enter'); g.wait_for_function('R8.renderer.xr.isPresenting', timeout=60000); g.evaluate(ENTER%1500)
    names=[n for n in ORDER if not o.only or n in o.only.split(',')]; ok=0; there='down' in names
    for n in names:
        t=time.time()
        try:
            if n not in SMALL and not there: g.evaluate("TR.blind(true)"); g.evaluate("TR.descend()"); there=True
            g.evaluate(f"TR.now='{n}'; TR.blind({str(n not in SEEN).lower()})")     # logic needs no pictures
            r=run(g,n)
        except Exception as e: r=[False,'threw '+str(e).split('\n')[0][:400]]
        ok+=bool(r[0]); print(('PASS ' if r[0] else 'FAIL ')+n.ljust(14), r[1], f'[{time.time()-t:.0f}s]', flush=True)
        if not r[0]: print('     state at the end of this check:', g.evaluate("()=>JSON.stringify({boxes:R8.check.boxes.filter(b=>b.done).map(b=>b.key),stop:R8.travel.stop.key,moving:R8.travel.moving,held:R8.input.slots.map(s=>s.holding?.name||null),free:R8.loose.live.length,errors:ERRORS.full.slice(0,2)})"), flush=True)
        if o.stop and not r[0]: names=names[:names.index(n)+1]; print('stopped here'); break
    print(f"{ok} of {len(names)} checks passed;", f' person starts at {o.start}; swallowed events', g.evaluate('window.SWALLOWED||0'), '; presses from', g.evaluate("R8.input.slots.map(s=>s.trigger.from+'/'+s.squeeze.from).join()"))
    print('boxes of the device check ticked in this run:', g.evaluate("()=>R8.check.boxes.map(b=>(b.done?'[x] ':'[ ] ')+b.text).join(' | ')"))
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:3], '| recorded by the page', g.evaluate('ERRORS.total'), g.evaluate('(ERRORS.full||[]).slice(0,3)'), '| failed requests', len(bad), bad[:3], '| outside requests', len(out), out[:2])
    b.close()
sys.exit(0 if ok==len(names) else 1)
