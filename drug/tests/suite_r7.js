// Checks for the results board. Loaded after the suite of R6.0, which it leaves alone: every check of that suite still runs.
// These add the board. They move the emulated controllers and headset, they judge with their own arithmetic read from
// data/docking.json and data/bisoprolol_docked.pdb, and they never call a method of the page.
(() => {
  const T = window.TR = window.TR || {}, both = ['left', 'right'], R = () => window.R7;
  const V = (...a) => new (R().THREE.Vector3)(...a);
  // written here a second time on purpose: the test must not take the plot's frame from the page
  const PLOT = { x: 1260, y: 150, w: 1080, h: 850 }, AXIS = { d: [2, 14.5], s: [-7.2, -9.9] }, LIMIT = 5, WINDOW = 10000;
  const cx = asp => PLOT.x + (asp - AXIS.d[0]) / (AXIS.d[1] - AXIS.d[0]) * PLOT.w;
  const cy = score => PLOT.y + (score - AXIS.s[0]) / (AXIS.s[1] - AXIS.s[0]) * PLOT.h;

  let RUN = null, DOCKED = null;                                  // data/docking.json and the coordinates, read by the test
  const files = async () => {
    if (RUN) return;
    RUN = await (await fetch('../data/docking.json')).json();
    const text = await (await fetch('../data/bisoprolol_docked.pdb')).text();
    const models = /^MODEL\s/m.test(text) ? text.split(/^MODEL.*$/m).slice(1).map(s => s.split(/^ENDMDL/m)[0]) : [text];
    DOCKED = models.map(m => m.split('\n').filter(l => l.startsWith('ATOM') || l.startsWith('HETATM'))
      .map(l => ({ x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), e: l.slice(76, 78).trim() })));
  };
  // every pose of the run, as the test works it out from the file alone
  const wanted = () => ['carazolol', 'bisoprolol'].flatMap(who => RUN[who].map((p, i) => ({
    key: `${who} ${i + 1}`, who, rank: i + 1, score: p.score, asp: p.asp, cx: cx(p.asp), cy: cy(p.score),
    pose: who === 'bisoprolol' ? DOCKED[i] || null : null })));

  const stand = async (x, z, yaw, pitch = 0) => {
    const M = R().THREE, p = D.toDevice(V(x, 1.65, z)), q = D.turnDevice(new M.Quaternion().setFromEuler(new M.Euler(pitch, yaw, 0, 'YXZ')));
    xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w); await D.step(4);
  };
  // where a place on the board's face is in the room, from the page's own board but the test's own canvas coordinates
  const onFace = (u, v) => { const b = R().board; return b.object.localToWorld(V((u / b.W - 0.5) * b.width, (0.5 - v / b.H) * b.height, 0.014)); };
  const front = (away = 1.2) => {                                 // a place on the floor in front of the board, and the way to look
    const b = R().board, n = V(0, 0, 1).applyQuaternion(b.object.quaternion); n.y = 0; n.normalize();
    const at = b.object.position.clone().addScaledVector(n, away);
    return { x: at.x, z: at.z, yaw: Math.atan2(-(b.object.position.x - at.x), -(b.object.position.z - at.z)) };
  };
  const atBoard = async (away = 1.2) => {
    for (let i = 0; i < 3; i++) {                                 // the board may step aside as he walks to it: then go to where it is now
      const was = R().board.spot, f = front(away);
      await stand(f.x, f.z, f.yaw, -0.12); await D.step(6);
      if (R().board.spot === was || (R().board.spot.x === was.x && R().board.spot.z === was.z)) return;
    }
  };
  const aim = async (side, at) => { const from = D.rest(side); D.place(side, from, at); await D.step(4); };
  const press = async side => { await D.trigger(side, true); await D.trigger(side, false); await D.step(4); };
  const eyesNow = () => {
    const r = R(), cam = r.renderer.xr.getCamera(), half = innerWidth / 2;
    return cam.cameras.map((c, e) => ({ e, at: c.getWorldPosition(V()),
      to: p => { const v = p.clone().project(c); return [(v.x * 0.5 + 0.5) * half + e * half, (-v.y * 0.5 + 0.5) * innerHeight]; } }));
  };
  // a grid over the whole face, in the shape the runner's picture test wants: which eye, where on the canvas, where on the screen
  // The places on the screen come from the camera that the page draws with, and three.js only brings that camera up to date
  // inside a real render. A check before this one may have switched drawing off to run faster, which would leave the camera
  // where the visitor stood then. So these checks switch it back on and let one frame be drawn before they look.
  const seeing = async () => { T.blind(false); await D.step(2); };
  let why = null;                                                 // why a grid came back empty, for a failure that has to explain itself
  // The emulator draws each eye into 600 pixels, so the 2400 pixel face of the board arrives at about a fifth of its size and
  // its letters are washed out. A pixel test of its letters would measure the emulator and not the board. Two things answer
  // instead, and both are stronger. Everything the board draws is checked on its own canvas at full size, against the file.
  // And whether the board is drawn where it really stands, in both eyes, is what witness.watch() measures every frame for
  // every mesh of it: that is the check that caught build M2.4 drawing the world 1.1 m from its place.
  const drawnAt = () => { const d = R().witness.off.get('board'); return d === undefined ? null : d * 1000; };
  const grid = (n = 24, m = 16) => {
    const b = R().board, out = [];
    const eyes = eyesNow(), c = b.object.getWorldPosition(V());
    why = { drawing: String(R().renderer.render).length > 40, cameras: eyes.length,
      cam: eyes.map(e => { const f = V(0, 0, -1).applyQuaternion(R().renderer.xr.getCamera().cameras[e.e].getWorldQuaternion(new (R().THREE.Quaternion)()));
        return { at: e.at.toArray().map(v => +v.toFixed(2)), fwd: [+f.x.toFixed(2), +f.z.toFixed(2)] }; }),
      rig: [+R().rig.position.x.toFixed(2), +R().rig.position.z.toFixed(2), +R().rig.rotation.y.toFixed(2)], head: R().head.position.toArray().map(v => +v.toFixed(2)), yaw: +R().head.yaw.toFixed(2),
      board: c.toArray().map(v => +v.toFixed(2)), visible: b.object.visible, window: [innerWidth, innerHeight],
      middle: eyes.map(e => e.to(c).map(v => Math.round(v))) };
    for (const e of eyesNow()) for (let i = 0; i < n * m; i++) {
      const u = 0.06 + (i % n + 0.5) / n * 0.88, v = 0.06 + (Math.floor(i / n) + 0.5) / m * 0.88, p = e.to(onFace(u * b.W, v * b.H));
      if (p[0] > e.e * innerWidth / 2 + 2 && p[0] < (e.e + 1) * innerWidth / 2 - 2 && p[1] > 2 && p[1] < innerHeight - 2) out.push([e.e, u, v, p[0], p[1]]);
    }
    return out;
  };
  // the room just above the top edge of the face, across its width
  const sky = (n = 24, above = 0.12) => {
    const b = R().board, out = [];
    for (const e of eyesNow()) for (let i = 0; i < n; i++) {
      const x = (-0.44 + 0.88 * (i + 0.5) / n) * b.width, p = e.to(b.object.localToWorld(V(x, b.height / 2 + above, 0.014)));
      if (p[0] > e.e * innerWidth / 2 + 2 && p[0] < (e.e + 1) * innerWidth / 2 - 2 && p[1] > 2 && p[1] < innerHeight - 2) out.push([e.e, p[0], p[1]]);
    }
    return out;
  };
  // the place on the plot furthest from every dot, where a trigger means "take the pose out of the pocket"
  const empty = () => {
    const dots = R().board.plot.dots; let best = null, far = -1;
    for (let i = 1; i < 20; i++) for (let j = 1; j < 16; j++) {
      const x = PLOT.x + PLOT.w * i / 20, y = PLOT.y + PLOT.h * j / 16;
      const d = Math.min(...dots.map(k => Math.hypot(k.cx - x, k.cy - y)));
      if (d > far) { far = d; best = [x, y]; }
    }
    return best;
  };
  const pocketNow = () => { const r = R(); return r.receptor.model.localToWorld(r.carazolol.pose.p.clone()); };
  const openPocket = async () => { const r = R(); if (!r.receptor.isOpen) { const b = r.check.all.find(k => k.id === 'open'); await aim('right', r.check.object.localToWorld(r.check.centre(b))); await press('right'); await D.step(130); } };

  // ================ the hit-test API, on the instance as well as the prototype ================
  // checkPanel() sees a subclass that defines at, press or touchedBy on its prototype. It cannot see one written onto the
  // instance, and a property of that name there shadows the method just as surely and kills every button on the face.
  T.boardGuard = () => {
    const r = R(), out = []; let ok = true;
    for (const [name, p] of [['device check', r.check], ['board', r.board], ['readout', r.readout]]) {
      const faults = r.checkPanel(p);
      for (const k of ['at', 'press', 'touchedBy']) if (typeof p[k] !== 'function') { faults.push(`${name}.${k} is ${typeof p[k]}, not the method of Panel`); }
      if (faults.length) { ok = false; out.push(faults.join('; ')); } else out.push(`${name}: at, press and touchedBy are Panel's own, ${p.buttons.length} buttons each found at its own centre`);
    }
    // no two dots may answer with one pose, and each must answer with itself at its own centre
    const dots = r.board.plot.dots, seen = new Map(); let worst = 0;
    for (const d of dots) {
      const got = r.board.dotAt({ mesh: r.board.sheet, uv: { x: (d.cx - PLOT.x) / PLOT.w, y: 1 - (d.cy - PLOT.y) / PLOT.h } });
      if (got !== d) { ok = false; out.push(`the centre of ${d.key} gives ${got ? got.key : 'nothing'}`); }
      if (seen.has(got)) { ok = false; out.push(`${d.key} and ${seen.get(got)} give one pose`); }
      seen.set(got, d.key);
      for (const e of dots) if (e !== d) worst = Math.max(worst, 1 / Math.hypot(e.cx - d.cx, e.cy - d.cy));
    }
    return [ok, `${out.join('. ')}. ${dots.length} dots, each answering with itself and with no other; the two nearest are ${(1 / worst).toFixed(1)} px apart`];
  };

  // ================ every number on the board comes from the file ================
  T.boardNumbers = async () => {
    await files(); await atBoard(); R().board.dirty = true; R().board.refresh(performance.now()); await D.step(2);
    const said = (R().board.canvas.said || []).map(k => k.s).join(' ');
    const allowed = new Set();
    for (const who of ['carazolol', 'bisoprolol']) for (const p of RUN[who]) for (const v of [p.score, p.asp, p.rmsd]) if (v !== null && v !== undefined) allowed.add(v.toFixed(2));
    allowed.add(RUN.crystal.asp.toFixed(2));
    const drawn = [...said.matchAll(/-?\d+\.\d\d\b/g)].map(m => m[0]);
    const wrong = drawn.filter(n => !allowed.has(n) && !allowed.has(n.replace('-', '\u2212')));
    const counts = [...said.matchAll(/\b\d+\b/g)].map(m => +m[0]);
    const poses = RUN.bisoprolol.length, saysCount = counts.includes(poses);
    const ok = drawn.length > 0 && !wrong.length && saysCount;
    return [ok, `${drawn.length} numbers written on the board, every one of them in docking.json${wrong.length ? `; NOT IN THE FILE: ${wrong.join(', ')}` : ''}; it says there are ${poses} poses${saysCount ? '' : ' WRONG'}; the file holds ${allowed.size} distinct values`];
  };

  // ================ the line of the crystal value ================
  T.boardLine = async () => {
    await files(); await atBoard(1.1); await seeing(); await D.step(30);   // frames enough for the witness to look at least once
    const want = cx(RUN.crystal.asp), got = R().board.plot.line;
    const b = R().board; b.dirty = true; b.refresh(performance.now()); await D.step(2);
    return { want, got, drawn: drawnAt(), canvas: b.canvas.toDataURL('image/png'), right: Math.abs(want - got) < 0.51, asp: RUN.crystal.asp,
      plot: PLOT, rightOfIt: RUN.bisoprolol.every(p => p.asp > RUN.crystal.asp) };
  };

  // ================ every dot at its own score and its own distance ================
  T.boardDots = async () => {
    await files(); await atBoard(1.0); await seeing(); await D.step(30);
    const mine = wanted(), theirs = R().board.plot.dots, off = [];
    for (const w of mine) {
      const d = theirs.find(k => k.key === w.key);
      if (!d) { off.push(`${w.key} is not on the plot`); continue; }
      const e = Math.hypot(d.cx - w.cx, d.cy - w.cy);
      if (e > 0.51) off.push(`${w.key} is ${e.toFixed(1)} px from its own score and distance`);
      if (!!d.pose !== !!w.pose) off.push(`${w.key} is drawn as ${d.pose ? 'stored' : 'not stored'} and the file says ${w.pose ? 'stored' : 'not stored'}`);
    }
    const b = R().board; b.dirty = true; b.refresh(performance.now()); await D.step(2);
    return { off, drawn: drawnAt(), canvas: b.canvas.toDataURL('image/png'), n: mine.length, stored: mine.filter(w => w.pose).length,
      dots: mine.map(w => ({ key: w.key, who: w.who, cx: w.cx, cy: w.cy, stored: !!w.pose })) };
  };

  // ================ read from where a person actually stands ================
  T.boardRead = async () => {
    await atBoard(1.2); await seeing(); await D.step(30);
    const b = R().board, r = R();
    b.dirty = true; b.refresh(performance.now()); await D.step(50);       // long enough for the box to see that it is being read
    const away = b.object.position.distanceTo(r.head.position);
    return { canvas: b.canvas.toDataURL('image/png'), drawn: drawnAt(), away, letters: b.letters(r.head), reads: b.reads(r.head),
      smallest: b.smallest, ticked: !!r.check.done.get('read') };
  };

  // ================ it never stands in a line that has to stay free ================
  // The test makes its own pyramid: the eyes, the four corners of the board, and the pocket. If the pocket falls inside that
  // pyramid and beyond the board, the board hides it. Every place a visitor can stand is tried, and both hands from each.
  T.boardFree = async () => {
    const r = R(), b = r.board, bad = []; let tried = 0;
    const corners = () => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => b.object.localToWorld(V(i * b.width / 2, j * b.height / 2, 0)));
    const blocks = (from, to) => {                                // does the quad of the board lie across the way from `from` to `to`?
      const c = corners(), n = V().subVectors(c[1], c[0]).cross(V().subVectors(c[3], c[0])).normalize();
      const d = V().subVectors(to, from), den = n.dot(d);
      if (Math.abs(den) < 1e-9) return false;
      const t = n.dot(V().subVectors(c[0], from)) / den;
      if (t <= 0.02 || t >= 0.98) return false;
      const hit = from.clone().addScaledVector(d, t), inside = b.object.worldToLocal(hit.clone());
      return Math.abs(inside.x) <= b.width / 2 && Math.abs(inside.y) <= b.height / 2;
    };
    const pocket = pocketNow();
    for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) for (const z of [-1.2, -0.4, 0.4, 1.2, 2.0, 2.6]) {
      await stand(x, z, Math.atan2(-(pocket.x - x), -(pocket.z - z)), -0.1);
      for (const side of both) D.place(side, D.rest(side), pocket);   // the page sees where the hands are, so put them there
      await D.step(8);                                                // and give it the frames in which to step the board aside
      const eyes = r.head.position.clone(); tried++;
      if (blocks(eyes, pocket)) bad.push(`eyes at ${x},${z}`);
      for (const side of both) { const h = D.world(D.slot(side).controller); if (blocks(h, pocket)) bad.push(`${side} hand at ${x},${z}`); }
      if (bad.length > 6) break;
    }
    await atBoard();
    return [!bad.length, `${tried} places in the room, the eyes and both hands from each: the board stands in ${bad.length ? bad.length + ' of those lines to the pocket: ' + bad.slice(0, 6).join(', ') : 'none of the lines to the pocket'}`];
  };

  // ================ a dot puts its own pose in the pocket, and only that one ================
  T.boardPose = async () => {
    await files(); await openPocket(); await atBoard(1.0);
    const r = R(), b = r.board, out = []; let ok = true, worst = 0;
    const mine = wanted().filter(w => w.pose);
    if (!mine.length) return [false, 'no pose has coordinates, so nothing can be shown'];
    const standing = r.drugs.map(m => m.group.position.clone());  // wherever they are now: showing a pose may not move them
    for (const w of mine) {
      const d = b.plot.dots.find(k => k.key === w.key);
      await aim('right', onFace(d.cx, d.cy));
      const named = r.name.visible && r.name.key === `${b.nameOf(d)}|`;
      await press('right'); await D.step(45);                       // long enough for the box to see the pose standing in the pocket
      const shown = b.plot.dots.filter(k => r.shownPose.shown === k.key);
      const group = r.shownPose.object.children.filter(c => c.visible);
      // where every atom of that pose really is, against the file, in millimetres. The places are read from what is sent to
      // the graphics chip, iPos of the instanced atoms, and carried through the matrices the page will draw them with.
      let off = Infinity;
      r.shownPose.object.updateWorldMatrix(true, true);
      const k = r.receptor.model;
      for (const cage of group) {
        const mesh = cage.children.find(c => c.geometry && c.geometry.getAttribute('iPos'));
        if (!mesh) continue;
        const iPos = mesh.geometry.getAttribute('iPos');
        if (iPos.count !== w.pose.length) { off = Infinity; break; }
        off = 0;
        for (let i = 0; i < iPos.count; i++) {
          const drawn = V(iPos.getX(i), iPos.getY(i), iPos.getZ(i)).applyMatrix4(mesh.matrixWorld);
          const want = k.localToWorld(V(w.pose[i].x, w.pose[i].y, w.pose[i].z));
          off = Math.max(off, drawn.distanceTo(want) * 1000);
        }
      }
      worst = Math.max(worst, off);
      const one = shown.length === 1 && group.length === 1 && r.shownPose.visible;
      const still = r.drugs.every((m, i) => m.group.position.distanceTo(standing[i]) < 1e-9 && !m.holder);
      ok &&= named && one && off < 1 && still && b.drawnMessage?.stored;
      out.push(`${w.key}: ${named ? 'named' : 'NOT NAMED'}, ${one ? 'one pose drawn' : `${group.length} poses drawn`}, ${off.toFixed(3)} mm from the file, the molecules ${still ? 'not moved by it' : 'MOVED BY IT'}`);
    }
    return [ok, `${out.join('; ')}. The furthest any atom of a shown pose stands from its place in the file is ${worst.toFixed(3)} mm; box 4 ${r.check.done.get('pose') ? 'ticked' : 'OPEN'}`];
  };

  // ================ a dot whose coordinates are not stored ================
  T.boardGone = async () => {
    await files(); await atBoard(1.0);
    const r = R(), b = r.board;
    const none = b.plot.dots.find(d => !d.pose), had = b.plot.dots.find(d => d.pose);
    if (!none) return [true, 'every dot has coordinates, so there is nothing to say'];
    if (had) { await aim('right', onFace(had.cx, had.cy)); await press('right'); await D.step(6); }
    const before = r.shownPose.visible;
    await aim('right', onFace(none.cx, none.cy));
    const named = r.name.visible && r.name.key === `${b.nameOf(none)}|`;
    await press('right'); await D.step(90);                        // a person looks at the message; the board may also have held a drawing back to stay inside its budget
    const said = (b.canvas.said || []).map(k => k.s).join(' ');
    const says = /not stored/.test(said) && new RegExp(`pose ${none.rank}`).test(said);
    const gone = !r.shownPose.visible && r.shownPose.shown === null;
    const ticked = !!r.check.done.get('nopose');
    // and a pose can be taken out of the pocket again: the trigger on the plot, away from every dot, clears it
    let cleared = true, away = null;
    if (had) {
      await aim('right', onFace(had.cx, had.cy)); await press('right'); await D.step(8);
      const there = r.shownPose.visible;
      away = empty(); await aim('right', onFace(away[0], away[1])); await press('right'); await D.step(8);
      cleared = there && !r.shownPose.visible && r.shownPose.shown === null && !b.chosen && !b.message;
    }
    return [named && says && gone && ticked && cleared && (!had || before),
      `${none.key} has no coordinates: it is ${named ? 'named' : 'NOT NAMED'}, the board ${says ? 'says the pose is not stored' : 'DOES NOT SAY SO'}, ${gone ? 'nothing is drawn in the pocket' : 'SOMETHING IS STILL DRAWN'}${had ? `, and a pose was in the pocket before it (${before})` : ''}; box 5 ${ticked ? 'ticked' : 'OPEN'}${had ? `; a pose in the pocket ${cleared ? 'is cleared by the trigger on the plot away from every dot' : 'IS NOT CLEARED by the trigger away from the dots'}` : ''}`];
  };

  // ================ how often the board is drawn again ================
  T.boardRedraw = async () => {
    const r = R(), b = r.board;
    await atBoard(1.1);
    const from = b.redraws, began = performance.now();
    // ten seconds of ordinary use: the ray wanders over the plot, a pose is chosen, the head moves
    const dots = b.plot.dots;
    for (let i = 0; i < 72 * 10; i++) {
      if (i % 90 === 0) { const d = dots[(i / 90) % dots.length]; D.place('right', D.rest('right'), onFace(d.cx, d.cy)); }
      if (i === 300) await press('right');
      await D.step(1);
    }
    const over = performance.now() - began, n = b.redraws - from;
    return [n <= LIMIT && b.busiest <= LIMIT && over >= WINDOW * 0.9,
      `in ${(over / 1000).toFixed(1)} s of pointing at ${dots.length} dots and choosing one, the board was drawn again ${n} times, and at most ${b.busiest} in any ten seconds of this whole visit; its own limit is ${LIMIT}, and the readout of the station before is allowed 7`];
  };
})();
