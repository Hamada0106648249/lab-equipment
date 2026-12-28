// Checks for the receptor test page. They move the emulated controllers and headset, pull triggers, squeeze grips and
// push sticks. They read the page to judge the result and never call its methods.
(() => {
  const T = window.TR = {}, both = ['left', 'right'], R = () => window.R1;
  const box = key => !!R().check.done.get(key), boxes = () => R().check.boxes.filter(b => b.done).map(b => b.key);
  const press = async side => { await D.trigger(side, true); await D.trigger(side, false); };
  const rest = async () => { await D.home(); await D.step(3); };
  // Long waits do not need pictures. This stops the drawing, not the page.
  let draw = null;
  T.blind = on => { const r = R().renderer; if (on && !draw) { draw = r.render; r.render = () => {}; } if (!on && draw) { r.render = draw; draw = null; } };

  // our own ray test, straight from the coordinates in the file, so that the page is not judged by its own arithmetic
  let atoms = null;
  T.load = async text => {
    const RAD = { C: 1.70, N: 1.55, O: 1.52, S: 1.80 };
    atoms = text.split('\n').filter(l => l.startsWith('ATOM  ') && ' A'.includes(l[16])).map(l => ({ x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), r: RAD[l.slice(76, 78).trim()], n: l[17] + l.slice(18, 20).toLowerCase() + (+l.slice(22, 26) - 1000) }));
    return atoms.length;
  };
  const S = 0.030, toRoom = a => R().receptor.model.localToWorld(D.V(a.x, a.y, a.z));
  function firstAtom(from, at) {                                   // which atom does a line from here to there meet first?
    const d = at.clone().sub(from).normalize(); let best = null, near = Infinity;
    for (const a of atoms) {
      const c = toRoom(a).sub(from), t = c.dot(d); if (t < 0) continue;
      const off2 = c.lengthSq() - t * t, r = a.r * S; if (off2 > r * r) continue;
      const hit = t - Math.sqrt(r * r - off2); if (hit < near) { near = hit; best = a; }
    }
    return best && { atom: best, distance: near };
  }

  // the table top is a real thing: from a low hand it hides the foot of the receptor
  const behindTable = (from, at) => {
    const t = R().TABLE, d = at.clone().sub(from);
    for (let i = 1; i < 400; i++) { const p = from.clone().addScaledVector(d, i / 400); if (p.y < t.top + 0.002 && p.y > t.top - t.thick - 0.002 && Math.abs(p.x) < t.width / 2 + 0.002 && Math.abs(p.z - t.z) < t.depth / 2 + 0.002) return true; }
    return false;
  };

  T.start = async () => {
    const x = R().renderer.xr, eyes = x.getCamera().cameras.length, s = both.map(D.slot).filter(Boolean), hz = x.getSession().frameRate;
    const models = s.filter(k => k.model.children.length).length, l = x.getBaseLayer();
    return [eyes === 2 && s.length === 2 && models === 2 && s.every(k => k.laser.visible) && box('controllers') && boxes().every(k => ['controllers', 'point'].includes(k)) && hz === 72 && ERRORS.total === 0,
      `${eyes} eyes, ${s.length} controllers, ${models} models, both lasers on, display ${hz} Hz, drawing through ${'textureWidth' in l ? 'a projection layer, as on the headset' : 'a plain layer'}, ${R().INTERACTIVE.length} things to point at; ticked at the start: ${boxes().join(', ')}`];
  };

  // everything that is drawn, in both eyes, against where it is. This is the check that was missing
  T.place = async () => {
    const x = R().renderer.xr, T3 = R().THREE, eyes = x.getCamera().cameras, off = new Map(), undo = []; let n = 0;
    R().scene.traverse(o => {
      if (!o.isMesh) return; const old = o.onAfterRender;
      o.onAfterRender = function (...a) {
        old.apply(this, a); const eye = a[2]; if (!eyes.includes(eye)) return; n++;
        const want = new T3.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert().multiply(o.matrixWorld).elements, got = o.modelViewMatrix.elements;
        const d = Math.hypot(want[12] - got[12], want[13] - got[13], want[14] - got[14]);
        const turn = Math.max(...want.map((v, i) => (i < 12 ? Math.abs(v - got[i]) : 0)));
        let k = o; while (k && !k.name) k = k.parent; off.set(k ? k.name : o.type, Math.max(off.get(k ? k.name : o.type) || 0, d, turn));
      }; undo.push(() => { o.onAfterRender = old; });
    });
    await D.step(1); undo.forEach(f => f());
    const worst = [...off].sort((a, b) => b[1] - a[1])[0];
    return [n >= 16 && worst[1] < 0.001, `${n} drawings in two eyes, ${off.size} things; the worst is ${worst[0]}, ${(worst[1] * 1000).toFixed(2)} mm from its true place`];
  };

  // where the two cursors should appear in the picture, for the runner to look at the pixels
  T.cursors = async () => {
    for (const [side, k] of [['left', -1], ['right', 1]]) D.place(side, D.rest(side), R().receptor.model.localToWorld(D.V(6 * k, -20, 4 + 9 * k)));
    await D.step(4);
    const x = R().renderer.xr, T3 = R().THREE, W = innerWidth / 2, H = innerHeight, out = [];
    x.getCamera().cameras.forEach((eye, e) => {
      const view = new T3.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert();
      for (const s of R().input.slots) {
        const v = s.cursor.position.clone().applyMatrix4(view), c = new T3.Vector4(v.x, v.y, v.z, 1).applyMatrix4(eye.projectionMatrix);
        out.push({ eye: e ? 'right' : 'left', hand: s.side, on: s.hit?.object.name, x: (e + 0.5 + 0.5 * c.x / c.w) * W, y: (0.5 - 0.5 * c.y / c.w) * H });
      }
    });
    return out;
  };

  // a name appears, and it is the right one: 60 atoms on the visible side, each hand
  T.point = async () => {
    const pool = atoms.filter((a, i) => i % 3 === 0); let tried = 0, named = 0, right = 0, blocked = [];
    for (const side of both) for (const a of pool) {
      if (tried >= 60 * (both.indexOf(side) + 1)) break;
      const from = D.rest(side), at = toRoom(a), first = firstAtom(from, at); if (!first || first.atom !== a || behindTable(from, at)) continue;     // hidden
      D.place(side, from, at); D.place(side === 'left' ? 'right' : 'left', D.rest(side === 'left' ? 'right' : 'left'), D.rest(side).add(D.V(0, -2, 1)));
      await D.step(1); tried++;
      const hit = D.slot(side).hit, what = hit?.spec.name;
      if (what !== 'receptor') { blocked.push(`${a.n} gave ${what}`); continue; }
      if (R().name.visible) named++;
      if (R().name.key === a.n + '|') right++;
    }
    await D.step(45); await rest();                                 // the box wants half a second, not a ray passing by
    return [tried > 60 && named === tried && right === tried && box('point'), `${named} of ${tried} atoms gave a name with nothing in the way, ${right} of them the right residue ${blocked.slice(0, 3).join('; ')}`];
  };

  T.note = async () => {
    let ok = true; const said = [];
    for (const side of both) {
      D.place(side, D.rest(side), toRoom(atoms[900])); await D.step(2); await press(side);
      const open = R().note.visible, one = !R().name.visible, d = R().note.mesh.position.distanceTo(R().head.position);
      D.place(side, D.rest(side), D.rest(side).add(D.V(0, 0.6, -0.2))); await D.step(2); await press(side);
      ok &&= open && one && !R().note.visible && d < 1.3; said.push(`${side}: opened ${d.toFixed(2)} m from the eyes, closed by a pull elsewhere`);
    }
    await rest();
    return [ok && box('note'), said.join('; ')];
  };

  T.button = async () => {
    const P = R().check, b = P.buttons[0]; let ok = 0, all = 0; const had = box('button');
    for (const side of both) for (const [fx, fy] of [[.5, .5], [.05, .1], [.95, .1], [.05, .9], [.95, .9]]) {
      const at = P.object.localToWorld(D.V(((b.x + b.w * fx) / P.W - .5) * P.width, (.5 - (b.y + b.h * fy) / P.H) * P.height, P.face.position.z));
      D.place(side, D.rest(side), at); await D.step(2); const n = b.count || 0; await press(side); all++; if (b.count === n + 1) ok++;
    }
    await rest(); await D.step(60);
    return [ok === all && !had && box('button') && !R().checkPanel(P).length, `${ok} of ${all} presses counted once each: centre and four corners, both hands`];
  };

  // boxes 5 and 6: taking a cube without moving it must not tick; dropping it on the floor must not tick
  T.cube = async () => {
    const c = R().room.cubes[2], from = D.world(c), log = [];
    D.place('right', D.rest('right'), from); await D.step(2); await D.grip('right', true); await D.step(6);
    const early = box('grab'), held = D.slot('right').holding === c;
    for (let i = 1; i <= 20; i++) { D.place('right', D.rest('right').add(D.V(0.02 * i, 0.012 * i, 0)), from.clone().add(D.V(0.045 * i, 0.02 * i, 0))); await D.step(); }
    const moved = D.world(c).distanceTo(from), grabbed = box('grab');
    await D.grip('right', false); await D.settle(); await D.step(30);
    const floor = c.position.y < 0.2, wrong = box('place');
    log.push(`held ${held}, carried ${moved.toFixed(2)} m, dropped ${floor ? 'on the floor' : 'at ' + c.position.y.toFixed(2)}, box 6 ${wrong ? 'TICKED' : 'stayed open'}`);
    // now by hand back onto the table
    D.place('right', D.rest('right'), D.world(c)); await D.step(2); await D.grip('right', true);
    const T3 = R().THREE, hand = D.slot('right').controller, reach = D.world(c).distanceTo(D.world(hand)), goal = D.V(0.3, R().TABLE.top + 0.1, R().TABLE.z);
    for (let i = 1; i <= 30; i++) {                                  // the cube hangs at the end of the ray: put the ray's end over the table
      const dir = goal.clone().sub(D.rest('right')).normalize(), at = goal.clone().addScaledVector(dir, -reach);
      const now = D.world(hand).lerp(at, i / 30); D.place('right', now, now.clone().add(dir)); await D.step();
    }
    await D.step(10); await D.grip('right', false); await D.settle(); await D.step(30);
    log.push(`then put down at height ${c.position.y.toFixed(2)} m (the table is ${R().TABLE.top}), box 6 ${box('place') ? 'ticked' : 'open'}`);
    await rest();
    return [held && !early && grabbed && moved > 0.3 && floor && !wrong && box('place'), log.join('; ')];
  };

  T.move = async () => {
    const had = box('move'), z = R().head.position.z;
    await D.stick('left', 0, -1, 30); await D.stick('left', 0, 0, 2); const small = Math.abs(R().head.position.z - z), early = box('move');
    await D.stick('left', 0, -1, 30); await D.stick('left', 0, 0, 2); const far = Math.abs(R().head.position.z - z);
    return [!had && far > 0.5 && box('move') && (small > 0.5 || !early), `walked ${small.toFixed(2)} m: ${early ? 'ticked' : 'open'}; ${far.toFixed(2)} m: ticked`];
  };

  // box 8 with real numbers: not before ten seconds, not at 36, and one bad second starts the count again
  T.frames = async () => {
    T.blind(true);
    const w = R().witness, hz = CLOCK.hz, log = []; let ok = true;
    if (box('frames')) return [false, 'ticked before the test began'];
    CLOCK.hz = 36; await D.step(36 * 14); ok &&= !box('frames'); log.push(`36 fps for 14 s: ${box('frames') ? 'TICKED' : 'open'} (page says ${w.fps})`);
    CLOCK.hz = 72; await D.step(72 * 8); ok &&= !box('frames') && w.held > 6; log.push(`72 fps for 8 s: ${box('frames') ? 'TICKED' : 'open'}, held ${w.held.toFixed(1)} s`);
    CLOCK.hz = 60; await D.step(60); CLOCK.hz = 72; await D.step(36); ok &&= !box('frames') && w.held < 1.5; log.push(`one second at 60: held back to ${w.held.toFixed(1)} s`);
    let n = 0; while (!box('frames') && n < 72 * 14) { await D.step(1); n++; } ok &&= n > 72 * 9 && n < 72 * 11.2; log.push(`then ticked after ${(n / 72).toFixed(1)} s more`);
    CLOCK.hz = hz; T.blind(false);
    return [ok, log.join('; ')];
  };

  // walk right up to the receptor and into it: names still appear and the report tells near from far
  T.close = async () => {
    T.blind(true);
    const before = R().witness.zone.close.n; let i = 0;
    while (R().receptor.gap(R().head.position) > 0.15 && i++ < 300) await D.stick('left', 0, -1, 2);
    await D.stick('left', 0, 0, 2); T.blind(false);
    const gap = R().receptor.gap(R().head.position), from = D.rest('right'), a = atoms.map(a => [a, toRoom(a).distanceTo(from)]).sort((p, q) => p[1] - q[1])[40][0];
    D.place('right', from, toRoom(a)); await D.step(80); const named = R().name.visible, z = R().witness.zone;
    return [gap < 0.2 && named && z.close.n > before + 60 && z.far.n > 100, `${gap.toFixed(2)} m from its side, the ray names ${R().name.key?.split('|')[0]}; frames counted far ${z.far.n}, close ${z.close.n}`];
  };

  // teleport: never into the receptor; onto free floor exactly where the ring is
  T.teleport = async () => {
    const h = R().head.position, w = R().walker;
    const jump = async at => { D.place('right', D.rest('right'), at); await D.step(2); await D.stick('right', 0.1, -1, 6); const land = w.landing?.clone() || null, p = h.clone(); await D.stick('right', 0, 0, 3); return { land, moved: h.distanceTo(p), miss: land ? Math.hypot(h.x - land.x, h.z - land.z) : null }; };
    const into = await jump(R().receptor.model.localToWorld(D.V(0, 0, 0)));
    for (let i = 0; i < 6; i++) { await D.stick('right', 1, 0, 3); await D.stick('right', 0, 0, 2); }       // half a turn: the empty side of the room
    const y = R().head.yaw, free = await jump(D.rest('right').add(D.V(-Math.sin(y), 0.1, -Math.cos(y))));
    for (let i = 0; i < 6; i++) { await D.stick('right', 1, 0, 3); await D.stick('right', 0, 0, 2); }
    await rest();
    return [!into.land && into.moved < 1e-6 && free.land && free.miss < 0.001 && free.moved > 1, `into the receptor: refused; onto free floor: ${free.moved.toFixed(2)} m, ${((free.miss || 0) * 1000).toFixed(2)} mm from the ring`];
  };

  T.panels = async () => {
    await D.tap('right', 'b-button'); const a = R().diagnostics.visible; await D.tap('right', 'b-button'); const b = R().diagnostics.visible;
    await D.tap('right', 'a-button'); await D.step(4); const d = R().check.object.position.distanceTo(R().head.position), up = R().check.visible;
    if (!up) await D.tap('right', 'a-button'); const d2 = R().check.object.position.distanceTo(R().head.position);
    return [a !== b && R().check.visible && d2 < 1.3, `B hides and shows the diagnostics; A brings the check panel to ${d2.toFixed(2)} m`];
  };

  // the arc of 70 short rays, aimed straight at the molecule: what does the page's own work cost here?
  T.arc = async () => {
    T.blind(true); const t0 = performance.now, real = () => Date.now();
    D.place('right', D.rest('right'), R().receptor.model.localToWorld(D.V(0, 0, 10))); await D.stick('right', 0, -1, 4);
    const from = real(); await D.step(200); const ms = (real() - from) / 200, on = R().walker.arc.visible;
    await D.stick('right', 0, 0, 3); await rest(); const f2 = real(); await D.step(200); const idle = (real() - f2) / 200; T.blind(false);
    return [on, `${ms.toFixed(2)} ms of script a frame with the arc on the receptor, ${idle.toFixed(2)} ms without it (this computer, not the headset)`];
  };
})();
