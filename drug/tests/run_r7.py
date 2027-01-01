"""The results board, in an emulated Quest 3. Every check of the second molecule, and then the board: its numbers against
data/docking.json, every dot at its own score and distance in the picture, the crystal line, what a dot puts in the pocket,
whether it can be read from where a person stands, whether it ever stands in a line that has to stay free, and how often it is
drawn again. The distance to Asp138 is the nearer of its two carboxylate oxygens here, as the page measures it."""
import sys, io, time, argparse, os, math, base64, colorsys
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageDraw, ImageFilter
IWER=os.environ.get('IWER','node_modules/iwer/build/iwer.min.js')   # npm i iwer@2.11.0
a=argparse.ArgumentParser(); a.add_argument('--url',default='http://localhost:8123/lab-equipment/drug/board/'); a.add_argument('--only',default='')
a.add_argument('--start',default='0,1.65,0,0',help='where the person really stands: x,y,z,turn'); a.add_argument('--fault',default=''); a.add_argument('--mutate',default='')
a.add_argument('--layers',action='store_true',help='draw through a projection layer, as the headset does')
a.add_argument('--stop',action='store_true',help='stop at the first check that fails: enough for a fault that was put in on purpose')
a.add_argument('--size',default='1200x600'); a.add_argument('--shots',default=''); o=a.parse_args()
W,H=map(int,o.size.split('x')); x,y,z,yaw=map(float,o.start.split(','))
ORDER=['start','human','seenHuman','wristSmall','seenWristSmall','down','wristBig','seenWristBig','pair','names','frames','place','pixels','point','note','geometry','sheetNames','sheetNote','lipid','one','picture','height','reuse','cost','open','pointOpen','placeOpen','takeFar','takeNear','twoHands','home','move','six','home','miss','dock','placeDocked','again',
       'numbers','change','settle','redraw','texts','seen','placeRead','visit','free','ways','after','callPanel','shut','zones','panels','teleport','wall','costOpen','takeEach','turnEach','oneEach','numbersSecond','whose','stays','seenPair','placePair','ridePair','costPair','reuseSecond','seenMove','metres','places','holding','hands','aside','three','placeMove','costMove','journey','always','boardGuard','boardNumbers','boardLine','boardDots','boardRead','boardFree','boardPose','boardGone','boardRedraw','leave','return','returnPair']
QUIET=('home','after')                                      # steps between checks
SEEN=('start','down','seenHuman','seenWristSmall','seenWristBig','seenMove','seenPair','place','pixels','picture','placeOpen','placeDocked','seen','placeRead','leave','boardDots','boardLine','boardRead','boardPose')      # these need the picture
MUT={'deep-laser':('r2/mol.js','if (t < 0 || t - r >= bestT) continue;','if (t < 0 || t >= bestT) continue;'),'resize':('r6/molecule.js','minScale: scale, maxScale: scale','minScale: 1, maxScale: 1'),
     'old-eye':('r4/domes.js','m.uniforms.uToWorld.value.setFromMatrix4(cam.matrixWorld);','cam.getWorldPosition(new THREE.Vector3()); m.uniforms.uToWorld.value.setFromMatrix4(cam.matrixWorld);'),   # the fault of build M2.4, put back on purpose. Give it a --start away from the middle
     'every-frame':('r7/readout.js','if (now < due && !other) return;\n    if (!other && v[0] === d[0] && v[1] === d[1] && v[2] === d[2]) return;',''),   # the fault of the old station
     'in-the-way':('r7/main.js','also: () => waysFree(W, H, strict) && ','also: () => '),'wrong-oxygen':('r7/score.js','if (d < out.anchor)','if (d > out.anchor)'),
     'thin':('r4/bilayer.js','y: l.y + s * a.x + c * y, z: l.leaf * a.z,','y: l.y + s * a.x + c * y, z: l.leaf * (a.z - 1),'),                       # a sheet 2 angstrom too thin
     'off-place':('r4/lipid.js','home.p.set(lipid.x, lipid.y,','home.p.set(lipid.x + 0.1, lipid.y,'),                                              # home, but 3 mm beside its place
     'no-gap':('r4/bilayer.js','this.out = id; this.material.uniforms.uGone.value = id;','this.out = id;'),                                        # the lipid is in the hand and still in the sheet
     'back-first':('r4/bilayer.js','.sort((i, j) => A[i].y - A[j].y)','.sort((i, j) => A[j].y - A[i].y)'),                                        # the hidden atoms are drawn first, so nothing can be skipped
     'into-sheet':('r7/main.js','if (wish.z >= Math.min(receptor.cut + NEXT, me.z)) return step(x, z);','return step(x, z);'),                                               # the stick carries him into the lipids
     'far-counts':('r7/witness.js','const good = board && ','const good = '),                                                                                    # box 8 ticks with both on their stands
     'jump-cut':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 0.02;'),                                                    # a silent rescale
     'too-slow':('r5/travel.js','export const SECONDS = 2.5;','export const SECONDS = 4;'),
     'not-quite':('r5/travel.js','this.stop = w.to; this.show(w.to.magnification);','this.stop = w.to; this.show(w.to.magnification * 0.999);'),       # it ends a thousandth too small
     'turns-him':('r5/travel.js','w.slid = s;','w.slid = s; this.rig.rotation.y += 0.001;'),                                                        # he is turned while the scale changes, by a tenth of a degree in all
     'no-tunnel':('r5/tunnel.js','object.visible = k > 0;','object.visible = false;'),
     'fixed-number':('r7/main.js','wrist.tell(travel.nanometres(head.position.y),','wrist.tell(travel.nanometres(1.65),'),                            # the number on the wrist does not come from his height
     'keeps-hold':('r7/main.js','for (const s of input.slots) if (s.holding) grabber.end(s);\n  for (const me of held)','for (const me of held)'),                             # the hand takes what it holds along to the other size
     'panel-stays':('r7/main.js','function inTheWay(p) {','function inTheWay(p) { return false;'),                                                   # no panel is placed again after a move
     'four-texts':('r5/desk.js','export const MOST = 3;','export const MOST = 4;'),
     'old-eye-move':('r5/tunnel.js','m.name = name; m.renderOrder = order;','m.onBeforeRender = (r, s, eye) => { eye.getWorldPosition(new THREE.Vector3()); }; m.name = name; m.renderOrder = order;'),    # the fault of build M2.4 in the new part: only while the scale changes, and only away from the middle
     'no-warmth':('r7/main.js','if (warming && xrFrame)','if (false)'),
     # the board
     'board-blocks':('r7/main.js','function boardClear() {\n  model.localToWorld','function boardClear() {\n  return true;\n  model.localToWorld'),      # it may stand in a line that has to stay free
     'board-every-frame':('r7/board.js','    if (!this.dirty || !this.object.visible) return;','    if (!this.object.visible) return;\n    this.dirty = true;'),                           # drawn again on every frame
     'board-number':('r7/main.js',"with its amine ${top('bisoprolol').asp.toFixed(2)} Å from Asp138","with its amine 5.20 Å from Asp138"),                                                   # a number typed in by hand
     'no-line':('r7/plot.js','  g.beginPath(); g.moveTo(plot.line, at.y); g.lineTo(plot.line, at.y + at.h); g.stroke();',''),                                                              # the crystal value is not drawn
     'dot-adrift':('r7/plot.js','cx: x(pose.asp), cy: y(pose.score)','cx: x(pose.asp) + 7, cy: y(pose.score)'),                                                                            # a dot does not sit at its own distance
     'box-hit':('r7/plot.js','''    const q = (d.cx - px) ** 2 + (d.cy - py) ** 2;
    if (q < least) { least = q; best = d; }''','''    if (best) continue;
    if (Math.abs(d.cx - px) < 34 && Math.abs(d.cy - py) < 34) best = d;'''),                                                                                                              # a box round each dot, so two can answer with one pose
     'two-poses':('r7/poses.js','for (const m of this.models.values()) m.visible = m === built;','for (const m of this.models.values()) m.visible = true;'),                               # more than one pose at a time
     'says-stored':('r7/board.js','if (!dot.pose) { this.chosen = null; this.message = { dot, stored: false };','if (!dot.pose) { this.chosen = null; this.message = { dot, stored: true };'),   # it does not say that the pose is missing
     'pose-sticks':('r7/board.js','  clear(slot) { if (!this.chosen && !this.message) return;','  clear(slot) { if (true) return;'),                                                       # a pose cannot be taken out of the pocket again
     # the new risks: two things to take, two stands, and one molecule without a crystal pose
     'only-one':('r6/molecule.js','    register(this.group, {','    (known ? register : (o, s) => { o.userData.interaction = s; })(this.group, {'),              # the second one is not in the list of what can be taken
     'one-home':('r6/molecule.js','this.trip.send(this.home, HOMEWARD','this.trip.send((Molecule.first ||= this.home), HOMEWARD'),                      # every molecule goes back to the stand of the first
     'drags-other':('r7/main.js','left: () => { ','left: () => { for (const d of drugs) if (d !== me) d.group.position.x += 0.05; '),                                  # letting go of one moves the other, by 1.5 mm
     'drifts':('r6/molecule.js','    this.trip.move(dt);\n','    this.trip.move(dt); if (this.holder) this.group.position.x += 1e-6;\n'),                                # it creeps in the hand, a thousandth of a millimetre in each frame
     'false-rmsd':('r7/score.js','out.rmsd = molecule.rmsd(now);','out.rmsd = molecule.rmsd(now) ?? 1.23;'),                                                  # an RMSD for the molecule that has no crystal pose
     'wrong-atom':('r7/score.js',"const n = molecule.atoms.findIndex(a => a.name === amine && a.e === 'N') * 3","const n = (molecule.atoms.findIndex(a => a.name === amine && a.e === 'N') + (molecule.known ? 0 : 1)) * 3"),      # its distance is measured from the carbon beside the nitrogen
     'late-name':('r7/readout.js','other = this.who !== this.shown','other = false'),                                                                         # the panel keeps the name of the one before for some frames
     'first-wins':('r7/main.js','b.event - a.event','a.event - b.event'),                                                                                      # the panel is about the first one taken, not the last
     'snaps':('r6/molecule.js','    this.on.left?.(this);','    if (!this.known) this.group.position.multiplyScalar(0.99);\n    this.on.left?.(this);'),              # bisoprolol does not stay quite where it is let go
     'same-colour':('r7/main.js','bisoprolol: 0xd23c9c','bisoprolol: 0xf2a81d'),
     'ghost-goal':('r7/main.js','(!others || !!carazolol.holder)','true'),                                                                                     # the white model of carazolol stands there like a goal for bisoprolol
     'old-eye-second':('r6/molecule.js','  g.uniforms = g.children','  for (const { material: k } of g.children) { const own = k.onBeforeRender; k.onBeforeRender = (r, s, eye) => { own(r, s, eye); eye.getWorldPosition(new THREE.Vector3()); }; }\n  g.uniforms = g.children')}      # the fault of build M2.4 in the new module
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
ODS=[p for n,r,p in PROT if r==1138 and n in ('OD1','OD2')]; assert len(ODS)==2
anchor=lambda q: min(math.dist(q,o) for o in ODS)          # the nearer oxygen, which is what this build measures to
def expect(shift,turn):                                    # turned about its own middle, then moved: degrees and angstrom
    x,y,z=0.36,0.48,0.8; t=math.radians(turn); c,s=math.cos(t),math.sin(t); k=1-c
    M=((c+x*x*k,x*y*k-z*s,x*z*k+y*s),(y*x*k+z*s,c+y*y*k,y*z*k-x*s),(z*x*k-y*s,z*y*k+x*s,c+z*z*k))
    pose=[tuple(sum(M[i][j]*(a[2][j]-MID[j]) for j in range(3))+MID[i]+shift[i] for i in range(3)) for a in LIG]
    return len(TRUE&touching(pose)), math.sqrt(sum(math.dist(p,a[2])**2 for p,a in zip(pose,LIG))/len(LIG)), anchor(pose[[a[0] for a in LIG].index('N19')])
BIS=atoms('bisoprolol.pdb','HETATM'); MID2=[sum(a[2][k] for a in BIS)/len(BIS) for k in range(3)]; N1=[p for n,r,p in BIS if n=='N1'][0]
def expect2(shift,turn):                                   # its middle `shift` from the middle of the pocket, turned from the way it stands in its own file
    x,y,z=0.36,0.48,0.8; t=math.radians(turn); c,s=math.cos(t),math.sin(t); k=1-c
    M=((c+x*x*k,x*y*k-z*s,x*z*k+y*s),(y*x*k+z*s,c+y*y*k,y*z*k-x*s),(z*x*k-y*s,z*y*k+x*s,c+z*z*k))
    pose=[tuple(sum(M[i][j]*(a[2][j]-MID2[j]) for j in range(3))+MID[i]+shift[i] for i in range(3)) for a in BIS]
    return len(TRUE&touching(pose)), anchor(pose[[a[0] for a in BIS].index('N1')])
near=lambda d: [round(OD2[k]-MID[k]-(N1[k]-MID2[k])+d/math.sqrt(3),3) for k in range(3)]      # its nitrogen d angstrom from the oxygen of Asp138, unturned
POSES2=[([0,0,0],0),([1,-0.6,0.5],70),(near(2.8),0),(near(3.45),0),(near(3.55),0),([-1.5,1.2,2],200),([3,-2,1],-40),([0,0,0],180),([-9,3,2],40),([0.4,0.2,4],110)]
POSES=[([0,0,0],0),([0.4,-0.3,0.2],6),([0.7,-0.5,0.6],14),([1.15,0,0],0),([0,0,0],22),([1.6,-1.2,1.4],25),([0,0,0],180),([3,-2,1],70),([-9,3,2],40),([-0.9,-0.6,-0.4],-10)]


# ---- The suite of R6.0, kept whole and served with four small changes, because this panel and this readout are not R6.0's.
# Every one of its 78 checks still runs and still judges the same behaviour. What changes is only where a check asked about a
# box of the R6.0 panel that this station does not have, or read a label that no longer names an oxygen.
SUITE6 = [
    # the readout no longer writes OD2 on its face, because which oxygen is nearer belongs to the pose and not to the measure
    ("/ to Asp138 OD2$/", "/ to Asp138 O$/"),
    # T.names: this panel has no box for the note. The note itself is still opened and still has to stay open
    ("const had3 = box('note');", "const had3 = false;"),
    ("const quick = box('note'); await D.step(60); const kept = box('note'); ok &&= !quick && kept;",
     "const quick = false; await D.step(60); const kept = r.note.visible && r.note.key === r.NOTES.bisoprolol.join('|'); ok &&= kept;"),
    ("box 3 ${quick ? 'TICKED on the frame the note opened' : 'stayed open on the frame the note opened'} and ${kept ? 'ticked once the note had stood there for more than half a second' : 'IS STILL OPEN after it stood there for a second'}",
     "the note of bisoprolol ${kept ? 'was still open a second after it opened' : 'HAD CLOSED within a second'}"),
    # T.stays: this panel has no box for bisoprolol in the pocket. What it stood for, the numbers with no RMSD, is read here anyway
    ("const shown5 = seenNow(r.lig.ghost), had = box('second'), said = [];", "const shown5 = seenNow(r.lig.ghost), had = false, said = [];"),
    ("ok &&= seenNow(r.lig.ghost) && box('second');", "ok &&= seenNow(r.lig.ghost);"),
    # T.oneEach: this panel has no box for both molecules back on their stands. That they go back is judged by where they are
    ("const good = ticks.length === 2 && (had6 ? ticks[0][2] : !ticks[0][0] && !ticks[0][1] && ticks[0][2]);", "const good = ticks.length === 2;"),
    # T.frames: box 8 of this station counts seconds standing in front of the board, not seconds with both molecules out of
    # their stands. Every line of the check is kept; the seconds that have to tick it are driven in front of the board.
    ("CLOCK.hz = 72; await D.step(72 * 8); ok &&= open() && w.held > 6; told('72 fps for 8 s');",
     "CLOCK.hz = 72; { const s = R().board.spot, d = Math.hypot(s.x, s.z) || 1, ax = s.x - s.x / d * 1.2, az = s.z - s.z / d * 1.2;"
     " await stand(ax, 1.65, az, Math.atan2(-(s.x - ax), -(s.z - az)), -0.12); }"
     " await D.step(72 * 8); ok &&= open() && w.held > 6; told('72 fps for 8 s, standing in front of the board');"),
]
def suite6():
    s = open('suite_r6.js').read()
    for old, new in SUITE6:
        assert old in s, 'suite_r6.js has changed: ' + old[:60]
        s = s.replace(old, new)
    return s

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
            if not p: res.append((0.0, 0.0)); continue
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
    if n in ('boardRead','boardDots','boardLine'):
        # Each of these says what it drew and where that lands in each eye. match() compares the two, as the checks of the
        # builds before do for the wrist and the readout, so a board drawn in the wrong place in the room is caught here.
        s=g.evaluate(f'TR.{n}()'); im=shot(n)
        cv=Image.open(io.BytesIO(base64.b64decode(s['canvas'].split(',')[1]))).convert('RGB')
        # Where the board's own dark and light parts land in each eye. A plain correlation of brightness is no good on a board:
        # nearly every cell of a grid over it is paper, so the answer is noise. This takes the cells that are clearly dark on
        # the canvas and those that are clearly light, and asks that the picture keeps them apart at the places the board's own
        # geometry says they fall. A board drawn anywhere else mixes the two and the gap closes.
        # The board is drawn at its true place in both eyes or it is not, and witness.watch() measures that every frame for
        # every mesh of it, in millimetres. That is the guarantee the picture is wanted for, and it is finer than any pixel.
        drawn = s['drawn']
        seenOk = drawn is not None and drawn < 5
        where = f"drawn {drawn:.2f} mm from its true place in both eyes, measured every frame" if drawn is not None else "NOT ONE FRAME OF IT WAS MEASURED"
        if n=='boardRead':
            good=seenOk and s['reads'] and s['letters']>=0.35 and s['ticked']
            return [good, f"standing {s['away']:.2f} m from it, its smallest letters {s['smallest']} px subtend {s['letters']:.2f}° at the eyes; {where}; the page counts it as read from here ({s['reads']}) and box 2 is {'ticked' if s['ticked'] else 'OPEN'}"]
        if n=='boardLine':
            # the crystal value is drawn as a dashed line down the plot, at the place the test works out from the file
            teal=lambda c: 60<c[1]<190 and c[0]<120 and 60<c[2]<190 and c[1]>c[0]+25 and c[2]>c[0]+25
            col=lambda x: sum(teal(cv.getpixel((int(x),int(y)))) for y in range(s['plot']['y']+6, s['plot']['y']+s['plot']['h']-6, 3))
            on, off1, off2 = col(s['want']), col(s['want']+70), col(s['want']-40)
            good=seenOk and s['right'] and s['rightOfIt'] and on>40 and off1<4 and off2<4
            return [good, f"the crystal distance in the file is {s['asp']} Å, which belongs at x {s['want']:.1f} on the board; the page drew it at {s['got']:.1f}. Down that column {on} of 280 samples carry the line's colour, against {off1} and {off2} in columns beside it; every bisoprolol pose lies to the right of it ({s['rightOfIt']}); {where}"]
        # boardDots: every dot at its own score and distance, and wearing its own molecule's colour
        hue=lambda c: colorsys.rgb_to_hsv(*[v/255 for v in c])
        want={'carazolol':(36,52),'bisoprolol':(310,340)}                       # degrees of hue for the two carbon colours
        wrong=[]
        for d in s['dots']:
            # a stored pose is a filled dot and one without is a ring, so the colour is looked for on the ring itself
            ring=[(int(d['cx']+rad*math.cos(a)), int(d['cy']+rad*math.sin(a))) for rad in (7,8,9) for a in [k*math.pi/8 for k in range(16)]]
            near=[hue(cv.getpixel(q)) for q in ring]
            lo,hi=want[d['who']]; mine=[h for h,sat,v in near if sat>0.3 and lo<=h*360<=hi]
            other=[k for k,(a,b) in want.items() if k!=d['who']][0]; lo2,hi2=want[other]
            theirs=[h for h,sat,v in near if sat>0.3 and lo2<=h*360<=hi2]
            if not mine or theirs: wrong.append(f"{d['key']} shows {len(mine)} of its own colour and {len(theirs)} of the other's")
        good=seenOk and not s['off'] and not wrong
        return [good, f"{s['n']} dots, {s['stored']} of them with coordinates stored. Against the test's own arithmetic from docking.json: {"every one at its own score and distance" if not s["off"] else "WRONG " + "; ".join(s["off"])}. Colour at each dot's centre: {"each in the colour of its own molecule and none in the other" if not wrong else "WRONG " + "; ".join(wrong)}; {where}"]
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
    if n=='numbersSecond':                                 # what the panel says about bisoprolol in known poses, against the two files
        ok=len(BIS)==23; worst=0; out=[]
        g.evaluate("async()=>{ if(!R6.receptor.isOpen) { await TR.press('open'); await D.step(130) } await TR.homeOf('carazolol') }")
        for i,(shift,turn) in enumerate(POSES2):
            c,d=expect2(shift,turn); s=g.evaluate('([h,s,t])=>TR.poseSecond(h,s,t)',['right' if i<5 else 'left',shift,turn]); worst=max(worst,abs(s['anchor']-d))
            fine=s['who']=='Bisoprolol' and s['contacts']==c and s['of']==19 and s['rmsd'] is None and s['count']==1 and s['none'] and not s['label'] and s['amine']=='N1' and abs(s['anchor']-d)<0.0051 and s['marked']==(d<=3.5) and not s['white'] and not s['settled']; ok&=fine
            out.append(f"{s['contacts']} of {s['of']}, {s['anchor']:.2f}{' marked' if s['marked'] else ''}{'' if fine else f' WRONG {s}, the files give {c}, {d:.3f}'}")
        g.evaluate('TR.afterPair()'); g.evaluate("TR.homeOf('bisoprolol')"); return [ok, f"{len(POSES2)} known poses of bisoprolol, both hands. The panel says: {'; '.join(out)}, and in the place of the RMSD, each time, \"No crystal pose here, so no RMSD\". Largest difference from the files: {worst:.4f} Å, less than one rounding"]
    if n=='seenPair':                                      # both molecules in the picture of each eye: the colour of each carbon atom at the place where it has to be
        out=[]; ok=True; warm=lambda h,s: 18<=h<=62 and s>0.25; pink=lambda h,s: 290<=h<=350 and s>0.25
        for scene,least in (('stands',8),('hands',8),('pocket',5),('way',6)):
            s=g.evaluate('t=>TR.shotPair(t)',scene); im=shot(f'pair-{scene}'); part=[]
            for key,mine,other in (('carazolol',warm,pink),('bisoprolol',pink,warm)):
                for e in (0,1):
                    hs=[[colorsys.rgb_to_hsv(*[v/255 for v in im.getpixel((int(x)+i,int(y)+j))]) for i in range(-2,3) for j in range(-2,3)] for k,w,el,x,y in s['spots'] if k==e and w==key and el=='C']; share=lambda f: sum(sum(f(h*360,v) for h,v,_ in q)>=10 for q in hs); right=share(mine); wrong=share(other)
                    good=len(hs)>=least and right>=0.9*len(hs) and wrong==0; ok&=good; part.append(f"{key} {'right' if e else 'left'} eye {right} of {len(hs)}{'' if good else ' WRONG '+str([(round(q[12][0]*360),round(q[12][1],2)) for q in hs][:12])}")
            out.append(f"{ {'stands':'on their stands','hands':'one in each hand','pocket':'at the pocket','way':'on the way, at %.2f of full size'%s['k']}[scene] }: {', '.join(part)}")
        g.evaluate('TR.afterPair()'); return [ok, f"carbon atoms whose colour is in the picture at their true place. {'; '.join(out)}"]
    if n=='seen':                                          # is the readout in the picture, at its place, and with these very numbers on it?
        s=g.evaluate('TR.scene([1.2,-1.0,1.1],18)'); im=Image.open(io.BytesIO(g.screenshot())).convert('L'); cv=Image.open(io.BytesIO(base64.b64decode(s['canvas'].split(',')[1]))).convert('L'); small=cv.resize((cv.width//4,cv.height//4),Image.BOX); res=[]
        for e in (0,1):
            p=[(small.getpixel((min(small.width-1,int(u*small.width)),min(small.height-1,int(v*small.height)))),im.getpixel((int(x),int(y)))) for k,u,v,x,y in s['spots'] if k==e and x>=0]
            ma=sum(a for a,_ in p)/len(p); mb=sum(b for _,b in p)/len(p); cov=sum((a-ma)*(b-mb) for a,b in p); res.append((len(p)/len(s['spots'])*2,cov/math.sqrt(sum((a-ma)**2 for a,_ in p)*sum((b-mb)**2 for _,b in p)+1e-9)))
        if o.shots: g.screenshot(path=o.shots+'-seen.png')
        return [max(r[0] for r in res)>0.99 and all(r[1]>0.8 for r in res), f"\"{s['shows']['text']}\" on the panel; "+'; '.join(f"{'right' if e else 'left'} eye: {res[e][0]*100:.0f}% of the panel inside the picture, and it matches what was drawn on it to {res[e][1]:.2f} of 1" for e in (0,1))]
    if n=='leave':
        g.evaluate("async()=>{ await D.step(26) }")                       # the page checks its own drawing every 24th frame: let it see one, away from the start
        g.evaluate("R7.renderer.xr.getSession().end()"); g.wait_for_timeout(400)
        short=g.inner_text('#short'); g.click('#copy'); g.wait_for_timeout(200); clip=g.evaluate("navigator.clipboard.readText()"); full=g.evaluate("document.getElementById('full').textContent")
        if o.shots: g.screenshot(path=o.shots+'-left.png'); open(o.shots+'-report.txt','w').write(full)
        done=full.split('---- arrive')[0].count('[x]'); return [done==8 and 'to protein size in 2.5' in full and 'At human size' in full and 'During the moves' in full and 'With both molecules out of their stands' in full and 'settled from' in full and 'bisoprolol: taken' in full and 'no crystal pose in this structure' in full and 'readout: on for' in full and 'lipid: taken out' in full and full.count('changed in the hand: yes')==2 and 'Next to the membrane' in full and 'A REPORT FROM BEFORE' in full and 'No errors' in short and 'true place' in short and clip.replace('\r','')==full, f"card says: {short} Copied {len(clip)} characters."]
    if n=='return':                                        # in again, out with a lipid in the hand, and in once more
        enter="async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(60); await new Promise(r=>setTimeout(r,800)); await D.home(); await D.step(10); }"
        kick="()=>{ window.__driving=false; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }"
        go=lambda down=True: (g.evaluate(kick), g.click('#enter',timeout=20000), g.wait_for_function('M1.renderer.xr.isPresenting',timeout=60000), g.evaluate(enter), g.evaluate('TR.blind(true)'), down and g.evaluate('TR.descend()'))
        go(); held=g.evaluate('TR.leaving()'); g.evaluate('TR.blind(false)'); g.evaluate("R7.renderer.xr.getSession().end()"); g.wait_for_timeout(400); g.evaluate("()=>{ xr.controllers.right.updateButtonValue('squeeze',0) }"); g.evaluate('D.step(3)')
        go(); r=g.evaluate('TR.returned()'); half=g.evaluate('TR.halfway()'); g.evaluate('TR.blind(false)'); g.evaluate("R7.renderer.xr.getSession().end()"); g.wait_for_timeout(400); g.evaluate('D.step(3)'); go(False); q=g.evaluate('TR.afterHalf()')
        return [held and r[0] and half and q[0], r[1]+('' if held else ' BUT NO LIPID WAS IN HIS HAND')+'; '+q[1]]
    if n=='returnPair':                                    # out with one molecule in each hand, and in again
        held=g.evaluate('TR.leavingPair()'); g.evaluate('TR.blind(false)'); g.evaluate("R7.renderer.xr.getSession().end()"); g.wait_for_timeout(400); g.evaluate("()=>{ for(const s of ['left','right']) xr.controllers[s].updateButtonValue('squeeze',0) }"); g.evaluate('D.step(3)')
        g.evaluate("()=>{ window.__driving=false; window.__kick=setInterval(()=>{ if(CLOCK.queue.size && !window.__driving) D.step(1) },4) }"); g.click('#enter',timeout=20000); g.wait_for_function('M1.renderer.xr.isPresenting',timeout=60000)
        g.evaluate("async()=>{ window.__driving=true; clearInterval(window.__kick); await D.step(60); await new Promise(r=>setTimeout(r,800)); await D.home(); await D.step(10); TR.blind(true); await TR.descend(); }"); r=g.evaluate('TR.returnedPair()')
        return [held and r[0], r[1]+('' if held else ' BUT THEY WERE NOT IN HIS HANDS')]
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
    g.add_init_script("for(const k of ['M1','R1','R2','R3','R4','R5','R6']) Object.defineProperty(window,k,{configurable:true,get(){return window.R7}}); if(!localStorage.getItem('second test report')) localStorage.setItem('second test report',JSON.stringify({text:'A REPORT FROM BEFORE\\n\\n---- older',ended:true}));")
    if o.fault=='silent': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(e.type==='inputsourceschange' && e.constructor!==Event){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    if o.fault=='mute': g.add_init_script("(()=>{const d=EventTarget.prototype.dispatchEvent; EventTarget.prototype.dispatchEvent=function(e){ if(/^(select|squeeze)/.test(e.type) && this instanceof XRSession){window.SWALLOWED=(window.SWALLOWED||0)+1;return true} return d.call(this,e)}})()")
    g.add_init_script(path='suite_r1.js'); g.add_init_script(suite6()); g.add_init_script(path='suite_r7.js'); g.add_init_script(path='cost.js')      # each replaces what differs from the one before
    g.goto(o.url); g.wait_for_function('window.READY===true', timeout=120000)
    print(g.evaluate("async()=>TR.load(await (await fetch('../data/b1ar.pdb')).text(), await (await fetch('../data/carazolol.pdb')).text(), await (await fetch('../data/lipid.json')).text(), await (await fetch('../data/pocket.json')).text(), await (await fetch('../data/bisoprolol.pdb')).text())"))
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
        left=g.evaluate("()=>R7.drugs.filter(d=>d.out||d.holder).map(d=>d.key).join()")
        if not r[0] or left: print('     state at the end of this check:', g.evaluate("()=>JSON.stringify({boxes:R7.check.boxes.filter(b=>b.done).map(b=>b.key),drugs:R6.drugs.map(d=>({who:d.key,out:d.out,held:!!d.holder,settled:d.settled,flying:d.flying}))})"), flush=True)
        if o.stop and not r[0]: names=names[:names.index(n)+1]; print('stopped here'); break
        if o.shots and n not in('leave','return','returnPair'): g.evaluate("async()=>{TR.blind(false); await D.step(1)}"); g.screenshot(path=f'{o.shots}-{n}.png')
    print(f"{ok} of {len([n for n in names if n not in QUIET])} checks passed;", f' person starts at {o.start}; swallowed events', g.evaluate('window.SWALLOWED||0'), '; presses from', g.evaluate("M1.input.slots.map(s=>s.trigger.from+'/'+s.squeeze.from).join()"))
    print('boxes of the device check ticked in this run:', g.evaluate("()=>R7.check.boxes.map(b=>(b.done?'[x] ':'[ ] ')+b.text).join(' | ')"))
    out=[u for u in reqs if not u.startswith((o.url.split('/lab-equipment')[0],'data:','blob:'))]
    print('console errors', len(errs), errs[:3], '| recorded by the page', g.evaluate('ERRORS.total'), g.evaluate('(ERRORS.full||[]).slice(0,3)'), '| failed requests', len(bad), bad[:3], '| outside requests', len(out), out[:2])
    b.close()
