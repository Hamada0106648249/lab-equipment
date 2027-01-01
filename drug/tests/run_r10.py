"""The wall of the gut, in an emulated Quest 3. The molecules against data/bisoprolol.pdb, atom for atom, in every state; the bilayer
against data/lipid.json and the numbers measured in data/pocket.json; what a ray meets on both sides of the wall; one crossing as one
path; that a molecule can be taken, pushed through and let go on either side without a jump, that one left part way through goes on, and
that there is no way round the cut; twenty minutes of molecules that cross; the wrist bar and the change of scale; both eyes, before,
during and after it; and what the drawing costs with the most molecules in the wall.

All 48 checks of R10.0 are here under the names they had, turned to the wall, and 11 more. The 48 themselves go on running, unchanged, on
the page they were written for:  python3 run_r10.py --tablet  is  python3 run_r8.py  with the same choices."""
import sys, io, time, argparse, os, math, base64, colorsys, subprocess
IWER=os.environ.get('IWER','node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
if '--tablet' in sys.argv: sys.exit(subprocess.call([sys.executable,'run_r8.py',*[k for k in sys.argv[1:] if k!='--tablet']]))
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageDraw, ImageFilter
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/absorb/'); a.add_argument('--only',default='')
a.add_argument('--start',default='0,1.65,0,0',help='where the person really stands: x,y,z,turn'); a.add_argument('--fault',default='',help='silent or mute'); a.add_argument('--mutate',default='',help='a fault, put back on purpose. Only the checks that have to notice it are run, unless --only names others')
a.add_argument('--layers',action='store_true',help='draw through a projection layer, as the headset does')
a.add_argument('--stop',action='store_true',help='stop at the first check that fails: enough for a fault that was put in on purpose')
a.add_argument('--size',default='1200x600'); a.add_argument('--shots',default=''); a.add_argument('--list',action='store_true',help='the names of the checks and of the faults'); o=a.parse_args()
W,H=map(int,o.size.split('x')); x,y,z,yaw=map(float,o.start.split(','))
ORDER=['start','guard','human','seenHuman','takeTablet','wristSmall','seenWristSmall','down','frames','empty','boxes','wristBig','seenWristBig','wristMove','atoms','molecules','bilayer','geometry','names','pixels','place','note','wording','handover','seenHandover','take','push','stuck','inside','gaps','twoHands','oneEach','path','seenLoose','seenJoin','longrun','flight','wholeAgain','texts','callPanel','zones','panels','teleport','wall','seenMove','metres','places','holding','hands','aside','three','placeMove','costMove','cost','costCrossing','always','leave','return','returnHeld']
NEW=('empty','boxes','wristMove','molecules','bilayer','push','inside','gaps','path','flight','costCrossing')                          # not in run_r8.py
SEEN=('start','down','seenHuman','seenWristSmall','seenWristBig','seenMove','seenLoose','seenJoin','seenHandover','place','pixels','leave')      # these need the picture
SMALL=('start','guard','human','seenHuman','takeTablet','wristSmall','seenWristSmall','down')                                     # these begin at human size
# An old fault or a new one, put back on purpose: the file, what stands there, what takes its place, and the checks that have to notice. Each of these runs has to fail
MUT={'old-eye':('r10/main.js','=> { own(...a); material.uniforms','=> { a[2].getWorldPosition(new THREE.Vector3()); own(...a); material.uniforms','descend,place'),                     # the fault of build M2.4, in the material of this page
     'old-eye-move':('r5/tunnel.js','m.name = name; m.renderOrder = order;','m.onBeforeRender = (r, s, eye) => { eye.getWorldPosition(new THREE.Vector3()); }; m.name = name; m.renderOrder = order;','placeMove'),      # the same one, only while the scale changes
     'deep-laser':('r10/wall.js','const near = t - Math.sqrt(r * r - off); if','const near = t; if','names'),                                                                       # the laser ends inside an atom of the wall
     'deep-laser-2':('r2/mol.js','if (t < 0 || t - r >= bestT) continue;','if (t < 0 || t >= bestT) continue;','names'),                                                     # and inside an atom of a molecule
     'jump-cut':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 0.02;','down'),                                                                        # a silent rescale
     'too-slow':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 4;','down'),
     'not-quite':('r5/travel.js','this.stop = w.to; this.show(w.to.magnification);','this.stop = w.to; this.show(w.to.magnification * 0.999);','down'),                       # it ends a thousandth too small
     'turns-him':('r5/travel.js','w.slid = s;','w.slid = s; this.rig.rotation.y += 0.001;','down'),
     'no-tunnel':('r5/tunnel.js','object.visible = k > 0;','object.visible = false;','down'),
     'silent':('r10/main.js','line.say(to.key); line.show(true);','line.say(to.key);','down'),                                                                               # no line of narration
     'fixed-number':('r10/main.js','wrist.tell(travel.nanometres(head.position.y),','wrist.tell(travel.nanometres(1.65),','wristSmall,down,wristBig,wristMove'),             # the number on the wrist does not come from his height
     'late-number':('r5/travel.js','  nanometres(metres) { return metres / this.magnification * 1e9; }','  nanometres(metres) { const m = this.was ?? this.magnification; this.was = this.magnification; return metres / m * 1e9; }','down,wristMove'),      # it is right at both ends, and one frame late on the way
     'no-warmth':('r10/main.js','if (warming && xrFrame)','if (false)','down'),                                                                                              # shaders are built while he is on the way
     'keeps-hold':('r10/main.js','  for (const s of input.slots) if (s.holding) grabber.end(s);\n','','holding'),                                                            # the hand takes what it holds along to the other size
     'panel-stays':('r10/main.js','function inTheWay(p, lines = false) {','function inTheWay(p, lines = false) { return false;','aside'),
     'panel-behind':('r10/main.js','const covered = at => HANDS.some(','const covered = at => false && HANDS.some(','placeMove'),                                                # called beside the sheet, the panel stands behind it
     'stays-there':('r10/main.js','if (blocked > 0.6) yielding = true;','','aside'),                                                                                         # he walks to where the panel stands, and it stays before his face
     'note-inside':('r10/main.js','function beforeWall(far) {','function beforeWall(far) { return far;','note'),                                                                # a corner of a note is in the wall
     'four-texts':('r5/desk.js','export const MOST = 3;','export const MOST = 4;','texts'),
     'shadow':('r10/check.js','    super.draw(g, W, H, now);\n','    this.press = now; super.draw(g, W, H, now);\n','guard'),                                               # the fault of R7.0: a property of the panel hides its method
     'counts-anywhere':('r10/witness.js','const good = crossing && ','const good = ','frames'),                                                                               # box 8 ticks at human size
     'into-wall':('r10/main.js','if (gap(wish) >= least) return step(x, z);','return step(x, z);','wall'),                                                                   # the stick carries him into the lipids
     'says-a-rate':('r10/notes.js','Water hardly enters it.','Ten molecules cross it per second.','wording'),
     'says-permeable':('r10/notes.js','Headgroups face the fluid','The permeability of this wall is high. Headgroups face the fluid','wording'),
     'says-gut':('r10/notes.js',' A real gut wall membrane has a different mix of lipids.','','wording'),                                                                    # the page pretends that this is the membrane of the gut
     'says-simulated':('r10/notes.js',"'The crossing is shown, not simulated.'","'The crossing is simulated.'",'wording'),
     # the bilayer
     'thicker':('r4/bilayer.js','z: l.leaf * a.z, lipid: l.id','z: l.leaf * (a.z + 0.4), lipid: l.id','bilayer'),                                                            # 0.8 angstrom too thick
     'sparse':('r4/bilayer.js','export const AREA = 65;','export const AREA = 68;','bilayer'),                                                                               # 68 square angstrom for each lipid
     'other-order':('r10/wall.js','order.forEach((from, at) => { for (let c = 0; c < k; c++) to[at * k + c] = A.array[from * k + c]; });','order.forEach((from, at) => { for (let c = 0; c < k; c++) to[at * k + c] = A.array[(name === "iPos" && at === 5 ? order[6] : from) * k + c]; });','bilayer'),      # one atom is missing and another one is there twice, and only for eyes on one side
     'twice':('r10/wall.js','this.aside[l.id * 4 + 3] = on ? 1 : 0;','this.aside[l.id * 4 + 3] = 0;','geometry'),                                                           # near a face the heads are drawn twice, as balls and atom by atom
     'leans':('r10/wall.js','this.object.position.set(HALF, RISE, 0);','this.object.position.set(HALF, RISE, 0); this.object.rotateY(0.01);','geometry'),
     'no-way':('r10/wall.js','    this.moving = most > 0; this.picture.needsUpdate = true;','    aside.fill(0); this.moving = false; this.picture.needsUpdate = true;','path'),      # the lipids do not make way
'seam':('r10/main.js','deep: wall.deep - 7 }','deep: wall.deep - 30 }','seenJoin'),                                                                                     # the picture of the wall begins before the lipids end
     'gap-behind':('r10/main.js','deep: wall.deep - 7 }','deep: wall.deep + 20 }','seenJoin'),                                                                                # and here it begins too late: there is a hole between them
     # the molecules
     'one-atom':('data/bisoprolol.pdb','@ATOM','@MOVED','atoms,molecules'),                                                                                                  # one atom of the file is read 0.01 angstrom beside its place
     'mirror':('r10/main.js','z: a.z - middle.z }));','z: middle.z - a.z }));','atoms,molecules'),                                                                           # the mirror image of the molecule
     'not-empty':('r10/swarm.js','for (let i = 0; i < GUT; i++) this.come(true);','for (let i = 0; i < GUT; i++) this.come(true); { const me = this.all[0]; me.group.position.set(75, 0, 0); me.state = "blood"; me.side = 1; me.goal.set(2.4, 0.2, 0.2); this.real(me); }','empty,wholeAgain'),      # one is on the blood side before any has crossed
     'skips':('r10/swarm.js','const inside = at.x > -EDGE && at.x < t + EDGE;','if (at.x > 0.7 && !me.skipped) { me.skipped = true; g.position.x += 0.3 / s; } const inside = at.x > -EDGE && at.x < t + EDGE;','path'),      # in the middle of the wall it jumps 30 cm
     'beside':('r10/swarm.js','if (inside && g.position.z * s > -KEEP) g.position.z = Math.min(at.z, -KEEP) / s;','if (inside) g.position.z = 0.3 / s;','path'),           # by themselves they go past the sheet, before the cut
     'sticks':('r10/swarm.js','me.v.lerp(want, 1 - Math.exp(-dt / 0.55)); g.position.addScaledVector(me.v, dt / s);','me.v.lerp(want, 1 - Math.exp(-dt / 0.55)); if (!me.let) g.position.addScaledVector(me.v, dt / s);','inside'),      # left part way through by a hand it stays there
     'lets-go-there':('r10/swarm.js','if (me.lags || (me.side < 0 ? x > -EDGE','if (me.lags && (me.side < 0 ? x > -EDGE','gaps'),                                              # let go in the frame in which the hand went past, it is past the wall as well
     'gap':('r10/swarm.js','if (side < 0 ? goal.x <= face : goal.x >= face) at.copy(goal);','if (goal.z > 0 || (side < 0 ? goal.x <= face : goal.x >= face)) { at.copy(goal); if (goal.x > t + EDGE) me.side = 1; if (goal.x < -EDGE) me.side = -1; }','gaps'),      # a hand carries it round the cut
     'jumps-along':('r10/swarm.js','.sub(was).clampLength(0, 2.6 * dt); at.add(c);','.sub(was); at.add(c);','gaps'),
     'jumps':('r10/swarm.js','super.taken(slot);','super.taken(slot); this.object.position.y += 0.02;','take'),                                                             # 2 cm, in the frame in which it is taken
     'hangs':('r10/swarm.js','g.position.addScaledVector(me.v, dt / s); this.turn(g, me.turning, dt);\n    if (me.let)','if (!me.let) g.position.addScaledVector(me.v, dt / s); this.turn(g, me.turning, dt);\n    if (me.let)','take,push'),      # let go, it hangs in the air
     'too-fast':('r10/swarm.js','const PUSH = 0.55,','const PUSH = 5.5,','push'),                                                                                            # the wall does not hold it back
     'snaps-back':('r10/swarm.js','1 - CATCH * dt / far','0','push'),                                                                                                        # clear of the wall it leaps to the hand
     'deep-in':('r10/swarm.js','const ENTER = 0.35, SEEN = 0.2,','const ENTER = 2, SEEN = 2,','push'),                                                                       # it goes in where nobody can see it
     'no-thread':('r10/main.js','threads.lay(hand, at)','void 0','push'),
     'resize':('r10/swarm.js','minScale: this.scale, maxScale: this.scale','minScale: 0.001, maxScale: 1','twoHands'),
     'late':('r10/main.js','loose.send(small() ? cell.k : 1, wetNow); });','});','twoHands'),                                                                                # nothing is sent to the graphics chip after the hands have moved
     'box-6':('r10/swarm.js','else if (me.pushed) { this.log.pushed++; this.on.through?.(me); } else this.log.crossed++;','else { this.log.crossed++; this.on.through?.(me); }','boxes'),      # box 6 ticks for one that crosses by itself
     'box-5':('r10/main.js','m.fromFluid = m.side !== 0;','m.fromFluid = true;','boxes'),                                                                                    # box 5 ticks for one that was taken in the wall
     'too-many':('r10/swarm.js','export const MOST = 12,','export const MOST = 15,','longrun,flight'),
     'runs-out':('r10/swarm.js','if (gut < GUT && live < MOST) this.come();','if (gut < GUT && live < MOST && this.log.gone < 3) this.come();','longrun,flight'),              # after a while none comes any more
     'left-in-list':('r10/swarm.js',"me.state = 'fading'; unregister(g); }","me.state = 'fading'; }",'longrun'),
     'left-over':('r10/swarm.js','me.lane = null; me.in = false;      // one that is gone','      // one that is gone','wholeAgain'),                                                                    # a molecule that was on its way when he went up keeps its turn, although it is gone
     'stays-behind':('r10/main.js',"if (stop.key === 'human') loose.reset();","if (stop.key === 'human') void 0;",'wholeAgain')}                                            # the next time the blood side is not empty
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
ENTER="async()=>{ window.__driving=true; clearInterval(window.__kick); TR.blind(true); await D.step(60); await new Promise(r=>setTimeout(r,%d)); for(const s of ['left','right']) D.place(s,D.rest(s),D.rest(s).add(D.V(0,-1,-0.3))); await D.step(22); TR.blind(false); await D.step(2); }"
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
    if n=='seenHuman':                                     # the sheet is taken out of sight: does the picture change where the sheet has to be, in each eye, and nowhere else?
        s=g.evaluate('TR.shotHuman(0)'); a_=shot('human'); g.evaluate('TR.shotHuman(1)'); b_=shot(); g.evaluate('TR.shotHuman(2)'); c_=shot(); d=differs(a_,b_,6); back=number(differs(a_,c_,6)); res=[]
        for e in (0,1):
            half=Image.new('L',(W,H)); ImageDraw.Draw(half).rectangle((e*W//2,0,(e+1)*W//2-1,H),fill=255); face=Image.new('L',(W,H)); ImageDraw.Draw(face).polygon([tuple(q) for q in s['eyes'][e]['inner']],fill=255); round_=Image.new('L',(W,H)); ImageDraw.Draw(round_).polygon([tuple(q) for q in s['eyes'][e]['outer']],fill=255)
            inside=number(both(d,face)); all_=number(both(d,half)); far=all_-number(both(both(d,half),round_)); res.append((number(face),inside/max(1,number(face)),far))
        return [all(n_>400 and p>0.97 and f<25 for n_,p,f in res) and back<25, '; '.join(f"{'right' if i else 'left'} eye: the sheet covers {n_} points, {p:.1%} of them change when it is taken out of sight, and {f} elsewhere" for i,(n_,p,f) in enumerate(res))]
    if n=='seenLoose':                                     # the free molecules are taken out of sight: the picture changes where their atoms have to be, and nowhere else. And each atom has its own colour
        s=g.evaluate('TR.shotLoose(0)'); a_=shot('loose'); g.evaluate('TR.shotLoose(1)'); b_=shot(); g.evaluate('TR.shotLoose(2)'); d=differs(a_,b_,10); res=[]; out=[]; ok=True
        for e in (0,1):
            half=Image.new('L',(W,H)); ImageDraw.Draw(half).rectangle((e*W//2,0,(e+1)*W//2-1,H),fill=255); seen=both(discs(s['eyes'][e]['clear']),half); all_=both(discs(s['eyes'][e]['all']).filter(ImageFilter.MaxFilter(5)),half); inside=number(both(d,seen)); off=number(both(d,half))-number(both(d,all_)); good=number(seen)>600 and inside>0.97*number(seen) and off<12; ok&=good
            res.append(f"{'right' if e else 'left'} eye: {s['eyes'][e]['molecules']} molecules cover {number(seen)} points that nothing hides, {inside/max(1,number(seen)):.1%} of them change when they are taken out of sight, and {off} elsewhere{'' if good else ' WRONG'}")
        want={'C':lambda h,t,v:280<=h<=345 and t>0.3,'N':lambda h,t,v:200<=h<=262 and t>0.2,'O':lambda h,t,v:(h<=28 or h>=338) and t>0.35}
        for el in 'CNO':
            spots=[(q[0],q[1]) for e in (0,1) for q in s['eyes'][e]['atoms'] if q[2]==el]; right=0
            bad_=[]
            for px,py in spots:
                hue=(lambda c:(c[0]*360,c[1],c[2]))(colorsys.rgb_to_hsv(*[v/255 for v in a_.getpixel((int(px),int(py)))])); fine=want[el](*hue); right+=fine
                if not fine: bad_.append((int(px),int(py),*[round(v,2) for v in hue]))
            good=len(spots)>=(10 if el=='C' else 2) and right>=0.85*len(spots); ok&=good; out.append(f"{right} of {len(spots)} {dict(C='carbon',N='nitrogen',O='oxygen')[el]} atoms in their own colour{'' if good else ' WRONG '+str(bad_[:12])}")
        w=g.evaluate('TR.shotWall()'); e_=shot('wall'); hues=lambda part: [(lambda c:(c[0]*360,c[1],c[2]))(colorsys.rgb_to_hsv(*[v/255 for v in e_.getpixel((int(q[0]),int(q[1])))])) for e in (0,1) for q in w[e] if q[2]==part]
        for part,low,high,name in (('choline',195,235,'choline'),('phosphate',8,34,'phosphate'),('tail',36,75,'tail')):
            h=hues(part); right=sum(low<=k[0]<=high for k in h); good=len(h)>=8 and right>=0.85*len(h); ok&=good; out.append(f"{right} of {len(h)} places on the {name}s of the wall in their own colour{'' if good else ' WRONG '+str([tuple(round(v,2) for v in k) for k in h[:8]])}")
        g.evaluate('TR.blind(true)'); return [ok,f"{'; '.join(res)}; {', '.join(out)}"]
    if n=='seenJoin':                                      # the wall further off, a picture of the lipids, is taken away: does the view change where the picture has to be, and nowhere that the lipids themselves are drawn?
        s=g.evaluate('TR.shotJoin(0)'); a_=shot('join'); g.evaluate('TR.shotJoin(1)'); b_=shot(); g.evaluate('TR.shotJoin(2)'); d=differs(a_,b_,5); on=lambda q: d.getpixel((int(q[0]),int(q[1])))>0
        here=[on(q) for q in s if q[2]]; not_=[on(q) for q in s if not q[2]]; g.evaluate('TR.blind(true)')
        return [len(here)>120 and len(not_)>40 and sum(here)>0.97*len(here) and sum(not_)<0.03*len(not_),f"of {len(s)} places on both sides of the line where the lipids end, seen with both eyes, the picture of the wall is there in {sum(here)} of the {len(here)} where it has to be, and in {sum(not_)} of the {len(not_)} where the lipids themselves are drawn"]
    if n=='seenHandover':                                  # the frames in which a molecule goes into the wall, or is clear of it again: nothing may flash or jump in the picture. It goes on moving, so it may change as much as between the two frames before
        out=[]; ok=True; seen=0
        for i in range(4):
            if not g.evaluate('TR.shotHandover(0)'): return [False,'no molecule crossed']
            a_=shot(); w=g.evaluate('TR.shotHandover(1)'); b_=shot('before the handover' if not i else ''); s=g.evaluate('TR.shotHandover(2)'); c_=shot('after the handover' if not i else ''); m=discs(s['spots']); n_=number(m); c0=number(both(differs(a_,b_,20),m)); c=number(both(differs(b_,c_,20),m)); good=w>0 and s['came'] and (n_==0 or c<=max(0.03*n_,1.6*c0*s['frames']/max(1,w)+20)); ok&=good; seen+=n_>200; out.append(f"{c} of the {n_} points that it covers, in {s['frames']} frame{'s' if s['frames']>1 else ''}, and {c0} in the {w} before{'' if good else ' WRONG'}")
        g.evaluate('TR.blind(true)'); return [ok and seen>=3,f"from the last frame before it to the first one after it, four times: the picture changes in {'; '.join(out)}"]
    if n=='seenMove':                                      # on the way down: the edges are dark, and the line can be read
        out=[]; ok=True; corner=lambda im,e: max(max(im.getpixel((e*W//2+x,y))) for x in (3,W//2-4) for y in (3,H-4))
        for t in ('before',0.3,0.56,0.7,0.85,'end'):
            s=g.evaluate('t=>TR.shotMove(t)',t); im=shot(f'move{t}'); dark=[corner(im,e) for e in (0,1)]; r=match(s['line'],im) if 'line' in s else None; tight=t in(0.3,0.56,0.7,0.85)
            good=(max(dark)<40)==tight and (t in('before','end') or bool(r and all(a>0.99 and b>0.7 for a,b in r))); ok&=good
            out.append(f"{'at its end' if t=='end' else 'before it' if t=='before' else f'at {t:.0%} of the time'}: the corners {'dark' if max(dark)<40 else 'clear'}{f', the line matches what was written to {min(b for a,b in r):.2f} of 1' if r else ''}{'' if good else ' WRONG '+str((dark,r))}")
        g.evaluate('TR.blind(true)'); return [ok,'; '.join(out)]
    def out_(): g.evaluate('TR.blind(false)'); g.evaluate("R10.renderer.xr.getSession().end()"); g.wait_for_timeout(400); g.evaluate("()=>{ for(const s of ['left','right']) { xr.controllers[s].updateButtonValue('squeeze',0); xr.controllers[s].updateButtonValue('trigger',0) } }"); g.evaluate('D.step(3)')
    def in_(): g.evaluate(KICK); g.click('#enter',timeout=20000); g.wait_for_function('R10.renderer.xr.isPresenting',timeout=60000); g.evaluate(ENTER%800); g.evaluate('TR.blind(true)')
    if n=='leave':
        g.evaluate("async()=>{ await D.step(26) }"); g.evaluate("R10.renderer.xr.getSession().end()"); g.wait_for_timeout(400)      # the page checks its own drawing every 24th frame: let it see one, away from the start
        short=g.inner_text('#short'); g.click('#copy'); g.wait_for_timeout(200); clip=g.evaluate("navigator.clipboard.readText()"); full=g.evaluate("document.getElementById('full').textContent")
        if o.shots: g.screenshot(path=o.shots+'-left.png'); open(o.shots+'-report.txt','w').write(full)
        mine=full.split('---- tablet, kept')[0]; lacks=[k for k in ('to the wall in 2.5','At human size','During the moves','At the wall','with something in the hand','with molecules crossing','crossed by themselves','were pushed through by hand','taken','held back by the wall','drifted','1152 lipids','free molecules','wall further off','A REPORT FROM BEFORE') if k not in full]
        return [mine.count('[x]')==8 and not lacks and 'No errors' in short and 'true place' in short and clip.replace('\r','')==full, f"card says: {short} Copied {len(clip)} characters{'. MISSING: '+', '.join(lacks) if lacks else ''}{'' if mine.count('[x]')==8 else f'. ONLY {mine.count(chr(91)+chr(120)+chr(93))} BOXES'}."]
    if n=='return':                                        # in again, out in the middle of a move, and in once more
        in_(); r=g.evaluate('TR.returned()'); half=g.evaluate('TR.halfway()'); out_(); in_(); q=g.evaluate('TR.afterHalf()'); return [r[0] and half and q[0], r[1]+'; '+q[1]]
    if n=='returnHeld':                                    # out with a molecule in one hand, and in again; out with one that he holds part way through the wall, and in again
        held=g.evaluate("TR.leavingWith('molecule')"); out_(); in_(); r=g.evaluate('TR.afterHeld()'); held2=g.evaluate("TR.leavingWith('wall')"); out_(); in_(); q=g.evaluate('TR.afterHeld()')
        return [held and held2 and r[0] and q[0], f"out with a molecule in his hand{'' if held else ' WHICH WAS NOT THERE'}: {r[1]}; out with one in his hand part way through the wall{'' if held2 else ' WHICH WAS NOT THERE'}: {q[1]}"]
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
    g.add_init_script((KEEP if o.layers else '')+f"window.xr=new IWER.XRDevice(IWER.metaQuest3,{{stereoEnabled:true}}); xr.installRuntime({{forceInstall:true,polyfillLayers:{str(o.layers).lower()}}}); xr.position.set({x},{y},{z}); xr.quaternion.set(0,Math.sin({yaw}/2),0,Math.cos({yaw}/2)); for(const s of ['left','right']) xr.controllers[s].quaternion.set(-0.66,0,0,0.75);")
    g.add_init_script("Object.defineProperty(window,'M1',{configurable:true,get(){return window.R10}}); if(!localStorage.getItem('tablet test report')) localStorage.setItem('tablet test report',JSON.stringify({text:'A REPORT FROM BEFORE\\n\\n---- older',ended:true}));")
    if o.fault=='silent': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(e.type==='inputsourceschange' && e.constructor!==Event){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.fault=='mute': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    g.add_init_script(path='suite_r10.js'); g.add_init_script(path='cost.js')
    g.goto(o.url)
    try: g.wait_for_function('window.READY===true', timeout=60000)
    except Exception: print('FAIL start         the page did not come up:', g.evaluate('ERRORS.full.slice(0,3)'), errs[:3]); b.close(); sys.exit(1)
    HERE=os.path.dirname(os.path.abspath(__file__)); DATA=os.path.join(HERE,'..','data')      # the test reads the files from the disk, not through the page
    print(g.evaluate("([a,b,c])=>TR.load(a,b,c)",[open(os.path.join(DATA,k)).read() for k in('bisoprolol.pdb','lipid.json','pocket.json')]), flush=True)
    g.evaluate("()=>{CLOCK.hz=72; CLOCK.now=performance.now(); CLOCK.manual=true}"); g.evaluate(KICK)
    g.click('#enter'); g.wait_for_function('R10.renderer.xr.isPresenting', timeout=60000); g.evaluate(ENTER%1500)
    names=[n for n in ORDER if not o.only or n in o.only.split(',')]; ok=0; there='down' in names
    for n in names:
        t=time.time()
        try:
            if n not in SMALL and not there: g.evaluate("TR.blind(true)"); g.evaluate("TR.descend()"); there=True
            g.evaluate(f"TR.now='{n}'; TR.blind({str(n not in SEEN).lower()})")     # logic needs no pictures
            r=run(g,n)
        except Exception as e: r=[False,'threw '+str(e).split('\n')[0][:400]]
        ok+=bool(r[0]); print(('PASS ' if r[0] else 'FAIL ')+n.ljust(14), r[1], f'[{time.time()-t:.0f}s]', flush=True)
        if not r[0]: print('     state at the end of this check:', g.evaluate("()=>JSON.stringify({boxes:R10.check.boxes.filter(b=>b.done).map(b=>b.key),stop:R10.travel.stop.key,moving:R10.travel.moving,held:R10.input.slots.map(s=>s.holding?.name||null),free:R10.loose.live.length,errors:ERRORS.full.slice(0,2)})"), flush=True)
        if o.stop and not r[0]: names=names[:names.index(n)+1]; print('stopped here'); break
    print(f"{ok} of {len(names)} checks passed;", f' person starts at {o.start}; swallowed events', g.evaluate('window.SWALLOWED||0'), '; presses from', g.evaluate("R10.input.slots.map(s=>s.trigger.from+'/'+s.squeeze.from).join()"))
    print('boxes of the device check ticked in this run:', g.evaluate("()=>R10.check.boxes.map(b=>(b.done?'[x] ':'[ ] ')+b.text).join(' | ')"))
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:3], '| recorded by the page', g.evaluate('ERRORS.total'), g.evaluate('(ERRORS.full||[]).slice(0,3)'), '| failed requests', len(bad), bad[:3], '| outside requests', len(out), out[:2])
    b.close()
sys.exit(0 if ok==len(names) else 1)
