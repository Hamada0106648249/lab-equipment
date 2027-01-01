// Checks for the tablet. They move the emulated controllers and headset and press buttons, and they never call the page's methods.
// They judge with their own arithmetic, from data/bisoprolol.pdb and data/packing.json, read again here.
//
// The helpers and the checks that carry the name of a check of R7.0 (start, human, down, wrist, place, metres, places, hands, aside,
// three and so on) are those of suite_r6.js, turned to what stands on this page: the tablet, its surface, the molecules that have
// come off, and the fluid. The 87 checks of R7.0 itself go on running on the page they were written for: run_r8.py --board.
//
// From the page comes only what cannot be known otherwise: which places of the packing are still filled, which molecules have come
// off, and where the page says each of them is. Where every atom has to be from that is worked out here.
(() => {
  const T = window.TR = {}, both = ['left', 'right'], R = () => window.R8;
  const S = 0.030, MAG = 3e8, MOST = 12, TRUE_SIZE = 1e-10, RADIUS = { C: 1.70, N: 1.55, O: 1.52 };      // written here a second time on purpose
  const WORDS = { tablet: 'Tablet', surface: 'Surface', molecule: 'Bisoprolol', fluid: 'Fluid' };
  const box = key => !!R().check.done.get(key), boxes = () => R().check.boxes.filter(b => b.done).map(b => b.key);
  const press = async side => { await D.trigger(side, true); await D.trigger(side, false); };
  const down = () => D.V(0, -1, 0.2), rest = async () => { for (const s of both) D.place(s, D.rest(s), D.rest(s).add(down())); await D.step(3); };
  const other = side => (side === 'left' ? 'right' : 'left'), deg = a => a * 180 / Math.PI;
  const UPRIGHT = () => D.V(0, 1, 0);

  // ---- the files, read again by the test
  let mol = null, pack = null;                                     // the atoms of one molecule about their own middle; the pattern
  T.load = async (pdb, json) => {
    const A = pdb.split('\n').filter(l => l.startsWith('HETATM')).map(l => ({ x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), e: l.slice(76, 78).trim()[0], name: l.slice(12, 16).trim() }));
    const m = ['x', 'y', 'z'].map(k => A.reduce((s, a) => s + a[k], 0) / A.length);
    mol = A.map(a => ({ ...a, x: a.x - m[0], y: a.y - m[1], z: a.z - m[2], r: RADIUS[a.e] })); pack = JSON.parse(json);
    return `${mol.length} atoms in the file, ${pack.molecules.length} molecules in one cell of the packing, layers ${pack.cell.d.toFixed(2)} Å apart`;
  };

  // ---- where things are, by the test's own account. AT is the point that he goes down to; the surface is turned about it
  const AT = () => R().AT.clone(), turnNow = () => { const v = D.V(0, 0, 1).transformDirection(R().molecules.matrixWorld); return Math.atan2(v.x, v.z); };
  const turnedBy = (v, t) => v.applyAxisAngle(UPRIGHT(), t);
  const toRoom = (v, k = 1, t = turnNow()) => turnedBy(v.multiplyScalar(S * k), t).add(AT());      // angstrom in the frame of the surface, to the room
  const toSurface = (at, t = turnNow()) => turnedBy(at.clone().sub(AT()), -t);                     // the room, to metres in the frame of the surface
  const depthOf = k => (0.5 - k) * pack.cell.d;
  // every molecule of the solid that is there now, with the place that the pattern gives for it
  function packed() {
    const M = R().THREE, out = [], { a, b } = pack.cell;
    for (const L of R().solid.layers) L.there.forEach((on, w) => {
      if (!on) return; const { i, j, m } = R().solid.places[w], k = pack.molecules[m], q = new M.Quaternion(...k.q), p = D.V(i * a[0] + j * b[0] + k.at[0], i * a[1] + j * b[1] + k.at[1], depthOf(L.k) + k.at[2]);
      out.push({ L, k: L.k, w, m, p, q, at: mol.map(c => D.V(c.x, c.y, c.z).applyQuaternion(q).add(p)) });
    });
    return out;
  }
  let kept = { key: '', list: null };
  const solidNow = () => { const r = R(), key = `${turnNow().toFixed(6)}|${r.solid.layers.map(l => `${l.k}:${l.left}:${l.there.join('')}`).join('|')}`; if (kept.key !== key) kept = { key, list: packed().map(c => ({ ...c, mid: toRoom(c.p.clone()), room: c.at.map(v => toRoom(v.clone())) })) }; return kept.list; };
  // every molecule that has come off: each atom of the file, carried by the matrix that the page has for it
  const alive = () => R().loose.all.filter(m => !['none', 'fading'].includes(m.state)), atomsOf = m => { m.group.updateWorldMatrix(true, false); return mol.map(a => D.V(a.x, a.y, a.z).applyMatrix4(m.group.matrixWorld)); };
  const kindOf = m => (m.state === 'leaving' ? 'surface' : 'molecule');
  const faceZ = () => R().solid.face * S;                           // how far the surface stands from AT now, in metres. The page says it, and T.geometry measures it
  // The picture around the oval shows the molecules that are not drawn themselves. Which molecule does a point of it belong to? The one whose atom is foremost
  // there, seen from straight before the surface. In metres from AT. Returns true or false, or null so near an edge that a single point of the picture decides
  const OVAL = { x: 0, y: 0.13, wide: 1.82, high: 1.36, low: -1.02 }, rhoOf = (x, y) => Math.hypot((x - OVAL.x) / OVAL.wide, (y - OVAL.y) / OVAL.high), inOval = (x, y) => rhoOf(x, y) <= 1 && y >= OVAL.low;
  let pattern = null;
  function foremost(x, y) {                                        // angstrom: the middle of the molecule that is foremost at this point, or null between molecules
    const { a, b } = pack.cell, D0 = a[0] * b[1] - a[1] * b[0], i0 = Math.floor((x * b[1] - y * b[0]) / D0), j0 = Math.floor((y * a[0] - x * a[1]) / D0);
    pattern ||= [0, 1].flatMap(k => pack.molecules.flatMap(m => { const q = new (R().THREE).Quaternion(...m.q); return mol.map(c => { const v = D.V(c.x, c.y, c.z).applyQuaternion(q); return { x: v.x + m.at[0], y: v.y + m.at[1], z: v.z + m.at[2] - k * pack.cell.d, r: c.r, mx: m.at[0], my: m.at[1] }; }); }));
    let top = -Infinity, best = null;
    for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) { const sx = i * a[0] + j * b[0], sy = i * a[1] + j * b[1]; for (const p of pattern) { const dx = x - sx - p.x, dy = y - sy - p.y, h = p.r * p.r - dx * dx - dy * dy; if (h > 0) { const z = p.z + Math.sqrt(h); if (z > top) { top = z; best = [sx + p.mx, sy + p.my]; } } } }
    return best;
  }
  const inPicture = (x, y) => {
    if (rhoOf(x, y) > 1.3) return true; let said = null;
    for (const [dx, dy] of [[0, 0], [0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]]) { const m = foremost(x / S + dx, y / S + dy), is = m ? !inOval(m[0] * S, m[1] * S) : !inOval(x, y); if (said === null) said = is; else if (said !== is) return null; }
    return said;
  };
  // the first thing that a line meets: an atom of the solid or of a loose molecule, the picture around the oval, the floor, or the fluid far off. vague: it goes in between
  // the molecules of the solid without meeting one, or through an edge of the picture, and ends somewhere in the dark behind them
  function first(from, at, skip = null) {
    const d = at.clone().sub(from).normalize(); let near = Infinity, best = null, vague = false;
    const ball = (p, r, what) => { const x = p.x - from.x, y = p.y - from.y, z = p.z - from.z, t = x * d.x + y * d.y + z * d.z; if (t < 0) return; const off2 = x * x + y * y + z * z - t * t; if (off2 > r * r) return; const hit = t - Math.sqrt(r * r - off2); if (hit > 0 && hit < near) { near = hit; best = what; } };
    const reach = (p) => { const x = p.x - from.x, y = p.y - from.y, z = p.z - from.z, t = x * d.x + y * d.y + z * d.z; return x * x + y * y + z * z - t * t < 0.09; };
    for (const c of solidNow()) if (reach(c.mid)) c.room.forEach((p, t) => ball(p, mol[t].r * S, { kind: 'surface', c, t }));
    for (const m of alive()) if (m !== skip) atomsOf(m).forEach((p, t) => ball(p, mol[t].r * S, { kind: kindOf(m), m, t }));
    const f = toSurface(from), g = turnedBy(d.clone(), -turnNow()), to = (faceZ() + 0.0006 - f.z) / g.z; if (to > 0 && f.z > 0) { const x = f.x + g.x * to, y = f.y + g.y * to; if (to < near && Math.hypot(x, y) < 9) { const there = inPicture(x, y); if (!there) vague = true; else { near = to; best = { kind: 'surface', far: true }; } } }
    const fl = -from.y / d.y; if (fl > 0 && fl < near) { near = fl; best = { kind: 'floor' }; }
    const b = from.dot(d), h = Math.sqrt(b * b - from.lengthSq() + 5.2 * 5.2) - b; if (h < near) { near = h; best = { kind: 'fluid' }; }
    return best && { ...best, vague, distance: near, point: from.clone().addScaledVector(d, near) };
  }
  const handOf = side => { const c = D.slot(side).controller; c.updateWorldMatrix(true, false); return D.V().setFromMatrixPosition(c.matrixWorld); }, aimOf = side => D.V(0, 0, -1).transformDirection(D.slot(side).controller.matrixWorld);
  const expected = side => first(handOf(side), handOf(side).add(aimOf(side)), R().loose.all.find(m => both.some(s => D.slot(s).holding === m.group)) || null);

  // ---- what is measured from the picture of the molecules themselves: how many metres one angstrom is now. Two atoms of the solid, as far apart
  // as they are drawn, against their distance in the file
  const drawnAtom = (L, w, t) => { const P = L.mesh.geometry.getAttribute('iPos'), at = L.where[w * mol.length + t]; L.mesh.updateWorldMatrix(true, false); return D.V(P.getX(at), P.getY(at), P.getZ(at)).applyMatrix4(L.mesh.matrixWorld); };
  const perAngstrom = () => { const L = R().solid.layers[1], a = mol[0], b = mol[19]; return drawnAtom(L, 0, 0).distanceTo(drawnAtom(L, 0, 19)) / Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); };

  // ---- hands and head
  const pose = (side, p, q) => { D.hold[side] = { p: D.toDevice(p), q: D.turnDevice(q) }; D.pose(side); };
  const look = (at, yaw, pitch) => { const M = R().THREE, p = D.toDevice(at), q = D.turnDevice(new M.Quaternion().setFromEuler(new M.Euler(pitch, yaw, 0, 'YXZ'))); xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w); };
  const stand = async (x, y, z, yaw = 0, pitch = -0.1) => { look(D.V(x, y, z), yaw, pitch); await rest(); };
  const letGo = async () => { for (const s of both) if (D.slot(s)?.holding || xr.controllers[s].getButtonValue('squeeze') > 0) await D.grip(s, false); };
  const quietly = async f => { const p = [xr.position.x, xr.position.y, xr.position.z], q = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w]; try { return await f(); } finally { await letGo(); xr.position.set(...p); xr.quaternion.set(...q); await rest(); } };
  const seenNow = o => { for (let k = o; k; k = k.parent) if (!k.visible) return false; return true; };
  const noPanels = async () => { const r = R(); for (let i = 0; i < 3 && r.check.visible; i++) await D.tap('left', 'x-button'); for (let i = 0; i < 3 && r.diagnostics.visible; i++) await D.tap('left', 'y-button'); };
  const panel = async () => { for (let i = 0; i < 3 && !R().check.visible; i++) await D.tap('left', 'x-button'); await D.step(2); };
  const aim = async (side, at, from = D.rest(side)) => { const idle = other(side); D.place(side, from, at); if (!D.slot(idle).holding) D.place(idle, D.rest(idle), D.rest(idle).add(down())); await D.step(1); return D.slot(side).hit; };
  const shutNote = async () => { const r = R(); if (!r.note.visible) return true; await aim('right', D.V(D.rest('right').x, 0, D.rest('right').z + 0.4 * Math.cos(r.head.yaw))); await D.step(1); await press('right'); return !r.note.visible; };
  const grip = D.grip; D.grip = async (...a) => { await grip(...a); if (window.SWALLOWED) await D.step(6); };      // with mute controllers the page waits 60 ms for the browser the first two times. A person holds the grip longer than that
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---- to press a button of the check panel, whatever stands where
  const push = async (id, hands = ['right', 'left']) => {
    const r = R(), P = r.check, met = push.met = []; for (let round = 0; round < 3; round++) {
      if (!seenNow(P.object)) await panel();
      const b = P.all.find(k => k.id === id);
      for (const side of hands) for (const up of [0, 0.3, -0.2]) {
        if (D.slot(side).holding && hands.length > 1) continue; const from = D.rest(side).add(D.V(0, up, 0)); D.place(side, from, D.centre(P, b)); await D.step(2);
        if (D.slot(side).hit?.object !== P.object) { met.push(`${side} ${up}: ${D.slot(side).hit?.spec.name}`); continue; } if (!P.hovered(b)) { met.push(`${side} ${up}: the panel beside its button`); continue; } const n = b.count || 0; await press(side); D.place(side, D.rest(side), D.rest(side).add(down())); return (b.count || 0) === n + 1;
      }
      await D.tap(hands[0], hands[0] === 'left' ? 'x-button' : 'a-button'); await D.step(2); if (!seenNow(P.object)) await D.tap(hands[0], hands[0] === 'left' ? 'x-button' : 'a-button');      // called to where he looks now
    }
    return false;
  };

  // ---- his height, as it has to be written, and what stands on the wrist, read letter by letter from what goes to the graphics chip
  const eyesUp = () => xr.position.y + R().rig.position.y, digit = nm => (nm < 99.95 ? 0.1 : 10 ** (Math.floor(Math.log10(nm)) - 2));
  const written = nm => (nm < 99.95 ? nm.toFixed(1) : (+nm.toPrecision(3)).toLocaleString('en-US')), inNm = (m, per = perAngstrom()) => m / per / 10;
  const bar = () => {
    const w = R().wrist; if (!seenNow(w.words)) return null;
    const g = w.geometry, U = g.attributes.uv, P = g.attributes.position, n = g.drawRange.count / 6, C = w.letters.canvas, got = [];
    for (let i = 0; i < n; i++) { const x = U.getX(4 * i) * C.width, y = (1 - U.getY(4 * i + 2)) * C.height; let is = '?'; for (const [c, l] of w.letters.at) if (Math.abs(l.x - x) < 0.5 && Math.abs(l.y - y) < 0.5) is = c; got.push([P.getX(4 * i), is]); }
    return { number: got.filter(k => k[1].length <= 2).sort((a, b) => a[0] - b[0]).map(k => k[1]).join('').replace('nm', ' nm'), caption: got.find(k => k[1].length > 2)?.[1] };
  };
  const wristUp = (n = 1, arm = [-1, -0.35, 0.15], at = [-0.05, -0.18, -0.34]) => {
    const M = R().THREE, h = R().head, s = D.slot('left'); s.controller.updateWorldMatrix(true, false); s.grip.updateWorldMatrix(true, false);
    const off = new M.Matrix4().copy(s.controller.matrixWorld).invert().multiply(s.grip.matrixWorld), c = D.V(...at).applyQuaternion(h.quaternion).add(h.position), x = h.position.clone().sub(c).normalize().multiplyScalar(n);
    const a = D.V(...arm).applyQuaternion(h.quaternion); a.addScaledVector(x, -a.dot(x)).normalize();
    const k = Math.atan2(0.34, 0.94), y = a.clone().multiplyScalar(Math.cos(k)).addScaledVector(x.clone().cross(a), -Math.sin(k)), g = new M.Matrix4().makeBasis(x, y, x.clone().cross(y)), p = D.V(), q = new M.Quaternion();
    g.setPosition(c.clone().sub(D.V(0, 0.1, 0.036).applyMatrix4(g))); g.multiply(off.invert()).decompose(p, q, D.V()); pose('left', p, q);
  };
  const wristDown = () => D.place('left', D.rest('left'), D.rest('left').add(down()));
  const texts = () => { const r = R(); return [['check', r.check.object], ['diagnostics', r.diagnostics.object], ['name', r.name.mesh], ['note', r.note.mesh], ['narration', r.line.object], ['wrist', r.wrist.words]].filter(([, o]) => seenNow(o)).map(([k]) => k); };
  const cornersOf = (o, w, h) => { o.updateWorldMatrix(true, false); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => D.V(x * w / 2, y * h / 2, 0).applyMatrix4(o.matrixWorld)); };
  const lineAside = () => { const r = R(); if (!r.line.object.visible) return 0; const v = D.world(r.line.object).sub(r.head.position).normalize(); return D.V(0, 0, -1).applyQuaternion(r.head.quaternion).angleTo(v); };
  // does the line from a towards b meet the four-cornered panel? Returns how far along, 1 being b, or null
  function meets(a, b, c) {
    const u = c[1].clone().sub(c[0]), v = c[3].clone().sub(c[0]), n = u.clone().cross(v), d = b.clone().sub(a), k = d.dot(n); if (Math.abs(k) < 1e-12) return null;
    const t = c[0].clone().sub(a).dot(n) / k; if (t <= 0) return null;
    const p = a.clone().addScaledVector(d, t).sub(c[0]), x = p.dot(u) / u.lengthSq(), y = p.dot(v) / v.lengthSq(); return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? t : null;
  }
  const target = () => { const r = R(); return r.travel.stop.key === 'human' ? D.V(0, 0, 0).applyMatrix4(r.whole.group.matrixWorld).add(r.pill.home.p.clone().sub(r.whole.group.position)) : toRoom(D.V(0, 0.12 / S, (0.1 + faceZ()) / S)); };      // what he came to look at

  // ================ watched on every frame of the whole run, whatever the test is doing at that moment ================
  const W = T.watched = { frames: 0, texts: 0, rides: 0, askew: 0, told: 0, numbers: 0, lineOn: 0, lineWay: 0, lineRay: 0, most: 0, off: 0, list: 0, early: 0, twice: 0, still: 0, leapt: 0, step: 0, close: 99, low: 99, inside: 99, fast: 0, held: 0, resized: 0, flying: 0, blocked: 0, where: [] };
  const tape = { on: false, frames: [] }; let rigWas = null, movingWas = false; const was = new Map();
  const remark = (...a) => { if (W.where.length < 6) W.where.push([T.now, ...a]); };
  function watchScale() {
    const r = R(), on = r.travel.moving, now = performance.now(), g = r.rig, before = rigWas, b = bar(), per = b || tape.on ? perAngstrom() : 0, nm = per ? inNm(eyesUp(), per) : 0;
    rigWas = { y: g.position.y, q: g.quaternion.clone() }; if (on && !movingWas) W.rides++;
    if ((on || movingWas) && before && (Math.abs(before.y - g.position.y) > 1e-9 || Math.abs(before.q.dot(g.quaternion)) < 1 - 1e-12)) W.askew++;
    if (b) { W.told++; const shown = +b.number.replace(/[, nm]/g, ''); if (on ? b.number !== written(nm) + ' nm' : Math.abs(shown - nm) > 1.2 * digit(nm)) { W.numbers++; remark('wrist', b.number, nm); } }
    if (tape.on) tape.frames.push({ now, per, on, nm, bar: b?.number ?? null, x: g.position.x, y: g.position.y, z: g.position.z, q: g.quaternion.clone(), line: seenNow(r.line.object), text: r.line.text, aside: lineAside(), open: seenNow(r.tunnel.rim) ? r.tunnel.rim.material.uniforms.uFrom.value : null, texts: texts().length, mark: r.renderer.info.programs.length, face: r.tablet.localToWorld(r.AT.clone().sub(r.pill.home.p)), tablet: seenNow(r.tablet) });
    if (!on && seenNow(r.line.object)) {                            // after the move the line must not stand in a way
      const L = r.line, c = cornersOf(L.object, L.width, L.height), P = target(), e = r.head.position; W.lineOn++;
      if (meets(e, P, c) !== null) W.lineWay++;
      for (const s of r.input.slots) if (s.source && s.controller.visible) { const a = D.world(s.controller), t = meets(a, P, c); if (t !== null && t < 1) W.lineRay++; }
    }
    movingWas = on;
  }
  // The molecules that have come off. Each of them is in the list of what a ray can meet exactly once, or not at all when it is not there; it can be
  // taken only when it has come off; it is never in the solid and among the loose ones at the same time; it is never still; and it never leaps
  let calm = 0, headWas = null;                                    // seconds since he last walked, or was put somewhere by the test
  function watchLoose(dt) {
    const r = R(), A = r.INTERACTIVE, here = r.travel.here('surface'); let n = 0; calm = headWas && headWas.distanceTo(r.head.position) < 0.006 ? calm + dt : 0; headWas = r.head.position.clone();
    for (const m of r.loose.all) {
      const times = A.filter(o => o === m.group).length, want = ['leaving', 'free'].includes(m.state) ? 1 : 0, can = m.group.userData.interaction?.grabbable; if (m.state !== 'none') n++;
      if (times !== want) { W.list++; remark('list', m.w, m.state, times); }
      if (m.state === 'leaving' && (can || m.group.userData.interaction.kind !== 'surface') || m.state === 'free' && !can) { W.early++; remark('can be taken', m.state, can); }
      const held = both.some(s => D.slot(s)?.holding === m.group), p = D.world(m.group), b = was.get(m.w), s = m.group.getWorldScale(D.V()).x; if (held && here) { W.held++; if (Math.abs(s - S) > 1e-6) W.resized++; }
      if (here && !r.travel.moving && b && b.here && m.state !== 'none' && b.state !== 'none' && !held && !b.held) {
        const d = p.distanceTo(b.p), v = d / dt; W.step = Math.max(W.step, d); if (v > 0.9) { W.leapt++; remark('leapt', m.w, m.state, d); } W.fast = Math.max(W.fast, v); W.flying++;
        if (m.state === 'free') { m.slowFor = v < 0.012 ? (m.slowFor || 0) + dt : 0; if (m.slowFor > 0.6) { W.still++; remark('hangs still', m.w, v); } }
        if (m.state !== 'leaving' && (!m.let || m.since > 5)) { const q = toSurface(p); W.low = Math.min(W.low, p.y); W.inside = Math.min(W.inside, q.z - faceZ()); }      // one that he lets go may be anywhere, also in the solid: T.take asks whether it comes out of it
        if (m.state !== 'leaving') { if (calm > 4 && (!m.let || m.since > 8)) W.close = Math.min(W.close, p.distanceTo(r.head.position)); }
      }
      was.set(m.w, { p, state: m.state, held, here });
    }
    for (const o of A) if (o.userData.interaction?.loose && !r.loose.all.some(m => m.group === o)) W.list++;
    W.most = Math.max(W.most, n); if (n > MOST) W.off++;
    // drawn once: what the page counts as gone from the solid is gone from what the graphics chip draws, and the other way round
    for (const L of r.solid.layers) { const I = L.mesh.geometry.getAttribute('iAtom'); for (let w = 0; w < L.there.length; w += 7) if ((I.getW(L.where[w * mol.length]) < 0) !== !!L.there[w]) { W.twice++; remark('drawn and not there', L.k, w); } }
  }
  let watchedAt = 0;
  function watch() {
    const r = R(); if (!r || !mol || !r.renderer.xr.isPresenting) return; const now = performance.now(), dt = Math.max(1e-3, (now - watchedAt) / 1000); watchedAt = now;
    W.frames++; const many = texts().length; if (many > W.texts) { W.texts = many; if (many > 3) remark('texts', texts().join()); } watchScale(); if (!T.light) watchLoose(dt);
  }
  const step = D.step.bind(D); D.step = async (n = 1) => { for (let i = 0; i < n; i++) { await step(1); watch(); } };
  // Long waits do not need pictures. This stops the drawing, not the page
  let draw = null;
  T.blind = on => { const r = R().renderer; window.DARK = !!on; if (on && !draw) { draw = r.render; r.render = () => {}; } if (!on && draw) { r.render = draw; draw = null; } };

  // ================ at the start, and at human size ================
  const says = (out, ok = true) => { const f = (good, text) => { f.ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }; f.ok = ok; return f; };
  const right6 = (a, b) => Math.abs(a / b - 1) < 1e-6, mm = (m, n = 2) => `${(m * 1000).toFixed(n)} mm`;
  const SCENERY = () => { const r = R(); return { 'the solid': r.solid.object, 'its picture further off': r.solid.wall, 'the molecules that have come off': r.loose.mesh, 'the fluid far off': r.fluid.dome, 'the specks': r.fluid.specks }; };
  T.start = async () => {
    const r = R(), x = r.renderer.xr, eyes = x.getCamera().cameras.length, s = both.map(D.slot).filter(Boolean), hz = x.getSession().frameRate, l = x.getBaseLayer(), lights = []; r.scene.traverse(o => { if (o.isLight) lights.push(`${o.type} ${o.intensity}`); });
    return [eyes === 2 && s.length === 2 && s.every(k => k.model.children.length && k.laser.visible) && boxes().join() === 'controllers' && hz === 72 && !ERRORS.total && !r.diagnostics.visible && lights.join() === 'HemisphereLight 2.1,DirectionalLight 2.3' && texts().join() === 'check',
      `${eyes} eyes, ${s.length} controllers, display ${hz} Hz, drawing through ${'textureWidth' in l ? 'a projection layer, as on the headset' : 'a plain layer'}; the two lights of the shell are there: ${lights.join(', ')}; one text on the screen, the check panel; ticked: ${boxes().join(', ')}`];
  };

  // checkPanel() sees a class that hides at, press or touchedBy. It cannot see a property of that name on the panel itself, which hides the method just as well, as in
  // R7.0. So both are asked, and every button is found at its own centre
  T.guard = () => {
    const r = R(), out = []; let ok = true;
    for (const [name, p, n] of [['device check', r.check, 2], ['diagnostics', r.diagnostics, 0]]) {
      const faults = r.checkPanel(p), top = (() => { let c = p; while (Object.getPrototypeOf(Object.getPrototypeOf(c)) !== Object.prototype) c = Object.getPrototypeOf(c); return Object.getPrototypeOf(c); })();
      for (const k of ['at', 'press', 'touchedBy']) if (p[k] !== top[k] || typeof p[k] !== 'function' || Object.hasOwn(p, k)) faults.push(`${name}.${k} is not the method of Panel any more`);
      if (p.buttons.length !== n) faults.push(`${name} has ${p.buttons.length} buttons`); ok &&= !faults.length; out.push(faults.length ? faults.join('; ') : `${name}: at, press and touchedBy are those of Panel, for the class and for the panel itself${n ? `, and its ${n} buttons are found at their own centres` : ''}`);
    }
    return [ok, out.join('; ')];
  };

  // the tablet, measured from the corners that are drawn: its middle, its size, which way it faces
  const shapeOf = () => { const r = R(), P = []; r.tablet.updateWorldMatrix(true, true); for (const n of r.tablet.children) { const a = n.geometry.getAttribute('position'); for (let i = 0; i < a.count; i++) P.push(D.V(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(n.matrixWorld)); } const min = D.V(9, 9, 9), max = D.V(-9, -9, -9); for (const p of P) { min.min(p); max.max(p); } return { min, max, mid: min.clone().add(max).multiplyScalar(0.5), size: max.clone().sub(min) }; };
  const faceAt = (x, y) => R().tablet.localToWorld(D.V(x, y, 0.02)), HOMEP = () => R().pill.home.p.clone(), atHome = () => Math.max(D.world(R().tablet).distanceTo(HOMEP()), 2 * Math.acos(Math.min(1, Math.abs(R().tablet.getWorldQuaternion(new (R().THREE).Quaternion()).dot(R().whole.group.quaternion)))));
  T.human = async () => {
    const r = R(), out = [], say = says(out), p0 = [xr.position.x, xr.position.y, xr.position.z], q0 = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w];
    say(right6(perAngstrom(), TRUE_SIZE), `one angstrom is ${perAngstrom().toExponential(4)} m in the room, true size`); const on = Object.entries(SCENERY()).filter(([, o]) => seenNow(o)).map(([k]) => k); say(!on.length, `nothing of the surface is drawn ${on.join(', ')}`);
    const s = shapeOf(), e = r.head.position, far = s.mid.distanceTo(e), low = Math.atan2(e.y - s.mid.y, Math.hypot(e.x - s.mid.x, e.z - s.mid.z)); say(Math.abs(s.size.x - 0.132) < 5e-4 && Math.abs(s.size.y - 0.132) < 5e-4 && Math.abs(s.size.z - 0.04) < 5e-4 && Math.abs(s.mid.x) < 1e-3 && far < 1 && far > 0.6 && low < 0.62 && seenNow(r.tablet), `the tablet stands straight before him, ${far.toFixed(2)} m from his eyes and ${deg(low).toFixed(0)}° under them, ${(s.size.x * 100).toFixed(1)} cm wide and ${(s.size.z * 100).toFixed(1)} cm thick`);
    const under = new r.THREE.Raycaster(D.V(0, s.min.y + 0.03, s.mid.z), D.V(0, -1, 0)), wood = under.intersectObject(r.stand, true)[0]; say(seenNow(r.stand) && wood && wood.distance < 0.06, `its stand is under it, ${((wood?.distance ?? 9) - 0.03).toFixed(3)} m below its edge`);
    // a name needs a laser on it, and box 2 needs the name to have been there for half a second
    const had = box('tablet'); let named = 0; await aim('right', faceAt(0.02, 0.02)); await D.step(12); const quick = box('tablet'); await rest(); await D.step(6);
    for (const side of both) for (const [x, y] of [[0, 0.03], [0.04, 0.01], [-0.04, -0.02], [0, -0.045], [0.055, 0]]) { const at = faceAt(x, y); await aim(side, at); await D.step(1); const h = D.slot(side).hit; if (h?.spec.name === 'tablet' && h.point.distanceTo(at) < 0.004 && r.name.visible && r.name.key === 'Tablet|') named++; } await D.step(44); say(named === 10 && !had && !quick && box('tablet'), `it is named in ${named} of 10 tries with both hands; its box stays open at a glance and ticks after half a second`);
    // its note. A second pull closes it, and so does a pull anywhere else
    const open = []; for (const side of both) { await aim(side, faceAt(0.02, 0.03)); await D.step(1); await press(side); const one = r.note.visible && r.note.key === r.NOTES.tablet.join('|') && !r.name.visible, d = D.world(r.note.mesh).distanceTo(r.head.position), early = side === 'left' && box('note'); if (side === 'right') await D.step(50); const kept = r.note.visible; await press(side); const shut = !r.note.visible; await press(side); const again = r.note.visible; await aim(side, D.rest(side).add(D.V(0, 0.8, 0.3))); await D.step(2); await press(side); open.push(one && !early && kept && shut && again && !r.note.visible && d < 1.2); await rest(); }
    say(open.every(Boolean) && box('note'), 'the trigger opens its note before him with both hands, a second pull on it closes it, and so does a pull anywhere else');
    // the grip finds the tablet and nothing else
    const can = r.INTERACTIVE.filter(o => o.userData.interaction.grabbable && seenNow(o)).map(o => o.userData.interaction.name); let taken = 0; for (const at of [D.V(0, 1.1, TABLET_Z()), D.V(0, 0.6, TABLET_Z()), D.V(1.2, 0.8, -0.4), AT().add(D.V(0, 0, -0.4))]) for (const side of both) { const from = at.clone().add(D.V(0.16, 0.02, 0.2)); D.place(side, from, from.clone().add(D.V(1, 0.1, 0.1))); await D.step(2); await D.grip(side, true); if (D.slot(side).holding) taken++; await D.grip(side, false); await rest(); } say(can.join() === 'tablet' && taken === 0, `the grip can take ${can.join(', ')} and nothing else`);
    const P = r.check, b = P.all.map(k => k.label).join(', '); say(P.buttons.length === 2 && b === 'Go down to the surface, What is real here', `the panel has two buttons: ${b}`);
    let i = 0; while (r.head.position.z > -2 && i++ < 200) await D.stick('left', 0, -1, 2); await D.stick('left', 0, 0, 2); say(r.head.position.z <= -2, 'the stick carries him past it'); while (r.head.position.z < 0 && i++ < 500) await D.stick('left', 0, 1, 1); await D.stick('left', 0, 0, 2);
    say(boxes().join() === 'controllers,tablet,note,move', `ticked at human size: ${boxes().join(', ')}, nothing that belongs to a molecule`); xr.position.set(...p0); xr.quaternion.set(...q0); await rest(); return [say.ok, out.join('; ')];
  };
  const TABLET_Z = () => R().pill.home.p.z;

  // The tablet in the hand: from afar it comes to a place before the hand, near by it stays as it was gripped. It follows every turn, it is never resized, and it goes home
  const relative = side => { const c = D.slot(side).controller; c.updateWorldMatrix(true, false); return c.matrixWorld.clone().invert(); };
  const apart = (a, b) => Math.max(...a.elements.map((v, i) => Math.abs(v - b.elements[i])));
  T.takeTablet = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), M = r.THREE, t = r.tablet;
    for (const side of both) for (const near of [false, true]) {
      await stand(side === 'left' ? 0.1 : -0.1, 1.65, near ? -0.3 : 0.1, 0, -0.3); const at = faceAt(0.01, 0.02), from = near ? at.clone().add(D.V(0.02, -0.01, 0.07)) : D.rest(side); D.place(side, from, at); await D.step(2); const p0 = D.world(t), glows = t.children[0].material.emissive.r > 0.01; let last = p0.clone(), most = 0, took = false; xr.controllers[side].updateButtonValue('squeeze', 1);
      for (let i = 0; i < 30; i++) { await D.step(); const p = D.world(t); most = Math.max(most, p.distanceTo(last)); last = p; took ||= D.slot(side).holding === t; } const wide = p0.distanceTo(from), before = D.V(0, 0, 0).applyMatrix4(relative(side).multiply(t.matrixWorld)), place = near ? last.distanceTo(p0) < 0.002 : before.distanceTo(D.V(0, -0.015, -0.16)) < 0.002, smooth = most < (near ? 0.002 : 0.11 * wide);
      // it follows the hand exactly
      const rel = relative(side).multiply(t.matrixWorld); let slip = 0; const h = D.hold[side], p1 = h.p.clone(), q1 = h.q.clone(); for (let i = 1; i <= 40; i++) { D.hold[side] = { p: p1.clone().add(D.V(0.002 * i, 0.003 * i, 0.001 * i)), q: new M.Quaternion().setFromEuler(new M.Euler(0.02 * i, 0.035 * i, -0.01 * i)).multiply(q1) }; D.pose(side); await D.step(); t.updateWorldMatrix(true, false); slip = Math.max(slip, apart(relative(side).multiply(t.matrixWorld), rel)); } const size = t.getWorldScale(D.V()).x;
      await D.grip(side, false); let fly = 0, jump = 0; last = D.world(t); while (atHome() > 1e-6 && fly++ < 120) { await D.step(); const p = D.world(t); jump = Math.max(jump, p.distanceTo(last)); last = p; }
      say(took && (near || glows) && place && smooth && slip < 1e-6 && Math.abs(size - 1) < 1e-6 && atHome() < 1e-6 && fly < 80 && jump < 0.05, `${side} hand, ${near ? 'near by' : `from ${wide.toFixed(2)} m`}: ${near ? 'it stays as it was gripped' : 'it comes to a place 16 cm before the hand'}, never more than ${mm(most, 1)} in one frame, turns with the hand to ${slip.toExponential(0)}, and let go it is home after ${(fly / 72).toFixed(1)} s`); await rest();
    }
    return [say.ok, out.join('; ')];
  });
  // for the picture of it: 0 as it is, 1 without the tablet, 2 again as it is. Where its outline has to be in each eye
  const eyesNow = () => R().renderer.xr.getCamera().cameras.map((eye, e) => { const M = R().THREE, view = new M.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert(); return { e, at: D.V().setFromMatrixPosition(new M.Matrix4().copy(view).invert()), to: v => { const p = v.clone().applyMatrix4(view), c = new M.Vector4(p.x, p.y, p.z, 1).applyMatrix4(eye.projectionMatrix); return p.z < 0 ? [(e + 0.5 + 0.5 * c.x / c.w) * innerWidth / 2, (0.5 - 0.5 * c.y / c.w) * innerHeight] : null; }, size: (v, r) => r * eye.projectionMatrix.elements[5] * innerHeight / 2 / -v.clone().applyMatrix4(view).z }; });
  // the outline of a ball in the picture of one eye, as a row of points. At the side of the view it is not round
  const outline = (e, p, r) => { const c = p.clone().sub(e.at), d2 = c.lengthSq(), k = 1 - r * r / d2, n = c.clone().normalize(), u = D.V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u), R5 = r * Math.sqrt(k), m = e.at.clone().addScaledVector(c, k), out = []; for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = e.to(m.clone().addScaledVector(u, R5 * Math.cos(a)).addScaledVector(v, R5 * Math.sin(a))); if (!q) return null; out.push(q); } return out; };
  const hide = (o, on) => { if (on) Object.defineProperty(o, 'visible', { configurable: true, get: () => false, set() {} }); else { delete o.visible; o.visible = true; } };
  // one frame in which as good as no time goes by, so that what moves stands still between two pictures
  const still = async () => { const hz = CLOCK.hz; CLOCK.hz = 1e6; await D.step(1); CLOCK.hz = hz; };
  T.shotHuman = async k => {
    const r = R(); if (k === 0) { T.blind(true); await noPanels(); look(D.V(0.12, 1.65, 0.05), 0.1, -0.35); await rest(); for (const s of both) D.place(s, D.rest(s).add(D.V(s === 'left' ? -0.3 : 0.3, 0, 0.3)), D.rest(s).add(D.V(0, -1, 0.5))); await D.step(3); }
    if (k === 1) hide(r.tablet, true); if (k === 2) hide(r.tablet, false); T.blind(false); await still(); if (k === 2) setTimeout(() => {}, 0);
    return { eyes: eyesNow().map(e => ({ inner: Array.from({ length: 40 }, (_, i) => e.to(faceAt(0.061 * Math.cos(i * 0.157), 0.061 * Math.sin(i * 0.157)))), outer: Array.from({ length: 40 }, (_, i) => e.to(D.V(0.078 * Math.cos(i * 0.157), 0.078 * Math.sin(i * 0.157), 0).applyMatrix4(r.tablet.matrixWorld))) })) };
  };

  // ================ the change of scale ================
  async function ride(hands, during = null) {
    const r = R(); tape.frames = []; tape.on = true; const pressed = await push('travel', hands); let n = 0;
    while (r.travel.moving && n++ < 500) { if (during) await during(r.travel.t); await D.step(); }
    await D.step(2); tape.on = false; if (!pressed || tape.frames.at(-1).per === tape.frames[0].per) return { pressed: false, seconds: 0, why: `the button was not pressed: ${pressed} ${push.met.join('; ')}, he stands at ${r.head.position.toArray().map(x => x.toFixed(2))}, the panel at ${r.check.object.position.toArray().map(x => x.toFixed(2))}` };
    const F = tape.frames, last = F.at(-1), a = F.findLastIndex(f => f.per === F[0].per && !f.on), b = F.findIndex((f, i) => i > a && f.per === last.per), m = F.slice(a, b + 1), steps = m.slice(1).map((f, i) => Math.log10(f.per / m[i].per)), way = Math.sign(Math.log10(last.per / F[0].per));
    return { pressed, F: m, all: F, seconds: (F[b].now - F[a].now) / 1000, even: steps.every(k => k * way >= -1e-12), jump: Math.max(...steps.map(Math.abs)), per: last.per, x: last.x - F[0].x, z: last.z - F[0].z, y: last.y - F[0].y,
      turned: Math.max(...F.map(f => 2 * Math.acos(Math.min(1, Math.abs(f.q.dot(F[0].q)))))), lines: new Set(m.filter(f => f.on && f.line).map(f => f.text)).size, lineOn: m.filter(f => f.on).every(f => f.line), aside: Math.max(...m.filter(f => f.on).map(f => f.aside)), narrow: Math.min(...m.map(f => f.open ?? 9)), said: last.text, built: last.mark - F[0].mark };
  }
  // the way is seen from its beginning to its end here, so the powers of ten in the middle go by a little faster than on the way to the receptor: 0.14 of one in a frame
  const fine = f => f.pressed && f.seconds >= 2 && f.seconds <= 3 && f.even && f.jump < 0.15 && f.lineOn && f.lines === 1 && f.turned < 1e-6 && Math.abs(f.y) < 1e-9 && f.narrow < 0.61 && f.aside < 0.62 && f.built === 0;
  const why = f => `${f.why || ''} ${JSON.stringify({ s: f.seconds, even: f.even, jump: f.jump, line: f.lineOn, lines: f.lines, turned: f.turned, y: f.y, narrow: f.narrow, aside: f.aside, built: f.built })}`;
  // to the stop with this name, from the middle of the room, or from where he is
  const MID = (z = 0.72) => turnedBy(D.V(0, 0, z - AT().z), R().travel.stop.key === 'human' ? 0 : turnNow()).add(AT().setY(1.65));
  const middle = async (pitch = -0.1) => { const t = R().travel.stop.key === 'human' ? 0 : turnNow(); look(R().travel.stop.key === 'human' ? D.V(0, 1.65, 0) : MID(), t, pitch); await rest(); };
  const goTo = async (key, still5 = false) => { await D.until(() => !R().travel.moving, 300); await letGo(); if (!still5) await middle(); if (R().travel.stop.key !== key) await ride(); if (!still5) await middle(); return R().travel.stop.key === key; };
  T.descend = async () => { await rest(); const f = await ride(); await rest(); return f.pressed && right6(f.per, S); };

  // The number on the wrist, at the size he is at now, for several heights of his eyes, both sides of the wrist and several ways of holding the arm
  T.wrist = async () => quietly(async () => {
    const r = R(), out = [], had = boxes().join(); let ok = true, letters = 0; const per = perAngstrom(), high = r.rig.position.y > 0 ? 1.7 : 1.83, here = R().travel.stop.key === 'human' ? D.V(0.1, 0, 0.2) : MID().setY(0).add(D.V(0.1, 0, 0.3));
    const C = r.wrist.letters.canvas, g = C.getContext('2d'), t = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); t.canvas.width = 200; t.canvas.height = 130;      // are the letters in the picture of all letters the right ones? Each is drawn here again
    const ink = (d, k) => { let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * k[i]; return s; }, look2 = (c, w, h) => { t.fillStyle = '#101b23'; t.fillRect(0, 0, 200, 130); t.fillStyle = '#ffffff'; t.font = '700 104px "Roboto", system-ui, "Segoe UI", sans-serif'; t.fillText(c, 3, 90); return t.getImageData(0, 0, w, h).data; };
    for (const c of '0123456789') { const l = r.wrist.letters.at.get(c), w = Math.floor(l.w), h = Math.floor(l.h), is = g.getImageData(l.x, l.y, w, h).data, score = [...'0123456789'].map(k => { const d = look2(k, w, h); return ink(d, is) / Math.sqrt(ink(d, d) * ink(is, is)); }); if (score.indexOf(Math.max(...score)) === +c && score[+c] > 0.97) letters++; }
    look(here.clone().setY(1.65), 0, -0.2); await rest(); await D.step(12); const none = !bar();
    for (const [y, side, arm, at] of [[1.65, 1, [-1, -0.35, 0.15], [-0.05, -0.18, -0.34]], [1.2, -1, [-0.8, -0.7, 0.2], [-0.12, -0.22, -0.36]], [high, 1, [-0.45, -0.6, 0.75], [-0.1, -0.2, -0.38]], [1.45, -1, [-1, 0.05, 0.1], [0.02, -0.15, -0.3]]]) {
      look(here.clone().setY(y), 0.3, -0.3); await D.step(2); wristUp(side, arm, at); await D.step(14); const b = bar(), want = written(inNm(eyesUp(), per)) + ' nm';
      const grip5 = D.slot('left').grip, wrist = () => { grip5.updateWorldMatrix(true, false); return D.V(0, 0.1, 0.036).applyMatrix4(grip5.matrixWorld); }, far = () => { r.wrist.words.updateWorldMatrix(true, false); return D.V(0, 0, 0).applyMatrix4(r.wrist.words.matrixWorld).distanceTo(wrist()); };      // it lies on the wrist, and stays on it when the hand moves
      const d0 = far(); let slip = 0; const h = { p: D.hold.left.p.clone(), q: D.hold.left.q.clone() }; for (let i = 1; i <= 20; i++) { D.hold.left = { p: h.p.clone().add(D.V(0.04 * Math.sin(i), 0.03 * Math.sin(i * 1.7), 0.02 * Math.cos(i))), q: h.q }; D.pose('left'); await D.step(); slip = Math.max(slip, Math.abs(far() - d0)); } await D.step(12);
      const c = cornersOf(r.wrist.words, 0.1, 0.04).map(k => k.sub(r.head.position).applyQuaternion(r.head.quaternion.clone().invert())), u = c.map(k => [k.x / -k.z, k.y / -k.z]), tilt = Math.abs(deg(Math.atan2(u[1][1] - u[0][1], u[1][0] - u[0][0]))), nor = D.V(0, 0, 1).transformDirection(r.wrist.words.matrixWorld), eye = r.head.position.clone().sub(D.world(r.wrist.words)), off = deg(nor.angleTo(eye));      // as he sees it
      const P = r.wrist.geometry.attributes.position, tall = deg((P.getY(2) - P.getY(0)) * 104 / 118 * 0.71 / eye.length()), good = b?.number === want && b.caption === 'Your height in the molecular world' && d0 < 0.04 && slip < 0.0005 && tilt < 15 && off < 40 && tall > 0.9 && u[1][0] > u[0][0]; ok &&= good; out.push(`eyes at ${eyesUp().toFixed(2)} m, ${side > 0 ? 'inside' : 'back'} of the wrist: "${b?.number}", worked out here ${want}; ${mm(d0, 0)} from the middle of the wrist and never more than ${mm(slip)} off that, tilted ${tilt.toFixed(0)}°, letters ${tall.toFixed(1)}° high${good ? '' : ' WRONG'}`);
    }
    look(here.clone().setY(1.65), 0, -0.2); await D.step(2); wristUp(1); await D.step(14); const on = !!bar(); look(here.clone().setY(1.65), 1.2, 0.1); await D.step(4); const away = !bar(); await rest(); await D.step(4); const off2 = !bar(), many = texts().length;
    return [ok && none && on && away && off2 && letters === 10 && many <= 3 && (boxes().join() === had || boxes().join() === had.replace('note', 'note,down')), `${out.join('; ')}; no words when it is turned away or he looks elsewhere; ${letters} of 10 digits are drawn as they should be`];
  });
  T.wristSmall = T.wrist; T.wristBig = T.wrist;
  T.shotWrist = async () => {
    T.blind(true); await middle(-0.3); wristUp(1, [-1, -0.2, 0.1], [0, -0.05, -0.3]); await D.step(14); T.blind(false); await D.step(2);
    const w = R().wrist, g = w.geometry, P = g.attributes.position, U = g.attributes.uv, n = g.drawRange.count / 6, spots = []; w.words.updateWorldMatrix(true, false);
    for (const eye of eyesNow()) for (let i = 0; i < n; i++) for (let a = 1; a < 10; a++) for (let b = 1; b < 10; b++) { const s = a / 10, t = b / 10, x = P.getX(4 * i) + s * (P.getX(4 * i + 1) - P.getX(4 * i)), y = P.getY(4 * i) + t * (P.getY(4 * i + 2) - P.getY(4 * i)), p = eye.to(D.V(x, y, 0).applyMatrix4(w.words.matrixWorld)); spots.push([eye.e, U.getX(4 * i) + s * (U.getX(4 * i + 1) - U.getX(4 * i)), 1 - (U.getY(4 * i) + t * (U.getY(4 * i + 2) - U.getY(4 * i))), ...(p || [-1, -1])]); }
    return { spots, canvas: w.letters.canvas.toDataURL(), shows: bar()?.number, want: written(inNm(eyesUp())) + ' nm' };
  };

  // The first move down, frame by frame, with his wrist before his eyes. Box 4 needs the whole move, its line, and his look at the new number
  T.down = async () => {
    const r = R(), q0 = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w]; const e = r.head.position.clone(); look(e, 0, -0.45); await D.step(2); wristUp(1, [-1, -0.35, 0.15], [-0.12, -0.12, -0.36]); await D.step(14); const had = boxes().join(), before = eyesUp(), far0 = Math.hypot(e.x - AT().x, e.z - AT().z);
    const f = await ride(['right']); if (!f.F) return [false, f.why]; const ticked = box('down'); await D.step(40); const then = boxes().join();
    const read = f.F.filter(k => k.bar), wrong = read.filter(k => k.bar !== written(k.nm) + ' nm').length, kinds = new Set(read.map(k => k.bar)).size, num = read.map(k => +k.bar.replace(/[, nm]/g, '')), falls = num.every((v, i) => !i || v <= num[i - 1]), off = Math.max(...f.F.map(k => k.face.distanceTo(AT()))), now = Math.hypot(r.head.position.x - AT().x, r.head.position.z - AT().z), moved = Math.hypot(f.x, f.z);
    xr.quaternion.set(...q0); await rest(); const good = Math.abs(now - Math.max(1.5, far0)) < 1e-3 && Math.abs(moved - Math.max(0, 1.5 - far0)) < 2e-3;
    return [fine(f) && right6(f.per, S) && off < 1e-6 && good && !ticked && then === had.replace('note', 'note,down') && read.length > 170 && wrong === 0 && kinds > 60 && falls && num[0] === +written(inNm(before, TRUE_SIZE)).replace(/,/g, '') && num.at(-1) === +written(before / S / 10) && f.said === 'The surface of the tablet, magnified 300 million times.',
      `${f.seconds.toFixed(2)} s, ${f.F.length - 1} frames, never more than ${(10 ** f.jump).toFixed(2)} times in one frame; at its end one angstrom is ${f.per.toFixed(6)} m, which is ${(f.per / TRUE_SIZE).toExponential(3)} times; the point on the face of the tablet that he goes down to never moves, ${mm(off, 4)} at most; he is moved back ${moved.toFixed(2)} m, straight, to ${now.toFixed(2)} m from it, not turned and not lifted; one line, on every frame, at most ${deg(f.aside).toFixed(0)}° from where he looks: "${f.said}"; the view narrows to ${deg(f.narrow).toFixed(0)}° to each side; ${f.built} shaders had to be built on the way; the wrist bar was read on ${read.length} frames, ${kinds} different numbers from ${read[0]?.bar} to ${read.at(-1)?.bar}, ${wrong} of them wrong; ticked afterwards: ${then}${fine(f) ? '' : ' WRONG ' + why(f)}`];
  };

  // ================ the surface: what is drawn there, against the two files ================
  // one molecule as the graphics chip gets it: the corners of each atom are sent as 32 bit numbers, and so are the place and the turn of a molecule that has come off
  const sent = m => { const r = R(), P = r.loose.mesh.geometry.getAttribute('iPos'), K = new r.THREE.Matrix4(), from = r.loose.material.uniforms.uPlace.value[m.w].elements; K.elements.forEach((v, i) => { K.elements[i] = Math.fround(from[i]); }); return mol.map((a, t) => D.V(P.getX(m.w * mol.length + t), P.getY(m.w * mol.length + t), P.getZ(m.w * mol.length + t)).applyMatrix4(K)); };
  const volume = (p, i, j, k, l) => p[j].clone().sub(p[i]).dot(p[k].clone().sub(p[i]).cross(p[l].clone().sub(p[i])));
  const COLOUR = { C: 0xd23c9c, N: 0x3050f8, O: 0xff0d0d };
  T.atoms = async () => {
    const r = R(), out = [], say = says(out), nF = mol.length, n = Object.fromEntries(['C', 'N', 'O'].map(e => [e, mol.filter(a => a.e === e).length])); say(nF === 23 && n.C === 18 && n.N === 1 && n.O === 4, `the file has ${nF} heavy atoms: ${n.C} C, ${n.N} N, ${n.O} O`);
    let worst = 0, count = 0, wrong = 0, mixed = 0, size = 0; const c3 = new r.THREE.Color(), same = (C, i, e) => { c3.set(r.solid.colour({ e })); return Math.abs(C.getX(i) - c3.r) < 1e-4 && Math.abs(C.getY(i) - c3.g) < 1e-4 && Math.abs(C.getZ(i) - c3.b) < 1e-4; };
    const kinds = new Set(['C', 'N', 'O'].map(e => r.solid.colour({ e }))); say(kinds.size === 3 && r.solid.colour({ e: 'C' }) === COLOUR.C, 'carbon, nitrogen and oxygen have a colour each, and carbon has the one of bisoprolol at the other stops');
    for (const L of r.solid.layers) {
      const I = L.mesh.geometry.getAttribute('iAtom'), C = L.mesh.geometry.getAttribute('iCol'), on = new Map(solidNow().filter(c => c.L === L).map(c => [c.w, c])); if (I.count !== L.there.length * nF) wrong++;
      for (let w = 0; w < L.there.length; w++) for (let t = 0; t < nF; t++) { const at = L.where[w * nF + t], c = on.get(w); if ((I.getW(at) < 0) !== !!c) wrong++; if (!c) continue; count++; worst = Math.max(worst, drawnAtom(L, w, t).distanceTo(c.room[t])); if (!same(C, at, mol[t].e)) mixed++; size = Math.max(size, Math.abs(I.getX(at) - mol[t].r)); }
    }
    say(worst < 1e-6 && !wrong && !mixed && size < 1e-6 && count > 4000, `in the solid ${count} atoms of ${count / nF} molecules are drawn, each within ${(worst * 1e6).toFixed(3)} micrometres of where the file and the packing put it, with the right element and radius ${wrong || ''}${mixed || ''}`);
    // the ones that have come off, over half a minute: each by itself against the file, by all distances between its atoms and by its handedness
    await D.step(200); let far = 0, hand = 0, seen = 0, atoms5 = 0, place = 0, ways = new Set(); const shape = mol.map(a => D.V(a.x, a.y, a.z)), vol = volume(shape, 0, 7, 14, 22); let quad = [0, 7, 14, 22]; if (Math.abs(vol) < 5) for (let i = 0; i < 500; i++) { const q = [0, 1, 2, 3].map(() => Math.floor(Math.random() * nF)); if (Math.abs(volume(shape, ...q)) > 20) { quad = q; break; } } const V = volume(shape, ...quad);
    const C = r.loose.mesh.geometry.getAttribute('iCol'), W5 = r.loose.mesh.geometry.getAttribute('iWhole'), I = r.loose.mesh.geometry.getAttribute('iAtom');
    for (let k = 0; k < 15; k++) { await D.step(144); for (const m of r.loose.live) { const p = sent(m); seen++; atoms5 += p.length; ways.add(m.state); for (let i = 0; i < nF; i++) for (let j = 0; j < i; j++) far = Math.max(far, Math.abs(p[i].distanceTo(p[j]) - S * shape[i].distanceTo(shape[j]))); hand = Math.max(hand, Math.abs(volume(p, ...quad) / (V * S ** 3) - 1)); const own = atomsOf(m); p.forEach((q, i) => { place = Math.max(place, q.distanceTo(own[i])); }); for (let t = 0; t < nF; t++) { const at = m.w * nF + t; if (W5.getX(at) !== m.w || !same(C, at, mol[t].e) || Math.abs(I.getX(at) - mol[t].r) > 1e-6) wrong++; } } }
    say(far < 1e-6 && hand < 1e-4 && place < 1e-6 && !wrong && seen > 60, `of those that have come off ${seen} were looked at over half a minute, ${atoms5} atoms: every distance between two atoms of one molecule is that of the file to ${(far * 1e6).toFixed(3)} micrometres, none is a mirror image, and each is drawn where the hand and the laser find it, to ${(place * 1e6).toFixed(3)} micrometres`);
    return [say.ok, out.join('; ')];
  };

  // The packing, measured on what is drawn: no molecule runs into another, the layers, and the picture further off, which shows exactly the molecules that are not drawn themselves
  T.geometry = async () => {
    const r = R(), out = [], say = says(out), A = solidNow().flatMap(c => c.at.map((p, t) => ({ p, c, r: mol[t].r }))), grid5 = new Map(), key = p => `${Math.floor(p.x / 4)},${Math.floor(p.y / 4)},${Math.floor(p.z / 4)}`; for (const a of A) { const k = key(a.p); (grid5.get(k) || grid5.set(k, []).get(k)).push(a); }
    let near = 99, gap = 99, pairs = 0; for (const a of A) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const b of grid5.get(`${Math.floor(a.p.x / 4) + i},${Math.floor(a.p.y / 4) + j},${Math.floor(a.p.z / 4) + k}`) || []) if (b.c !== a.c) { const d = a.p.distanceTo(b.p); if (d < 4) pairs++; near = Math.min(near, d); gap = Math.min(gap, d - a.r - b.r); }
    say(near > 3.4 && gap > 0.2 && pairs > 500, `no molecule of the solid runs into another: the two nearest atoms of different molecules are ${near.toFixed(2)} Å apart, and the balls keep ${gap.toFixed(2)} Å between them; ${pairs / 2} pairs are nearer than 4 Å, so they lie close`);
    const Z = r.solid.layers.map(L => [L.k, solidNow().filter(c => c.L === L)]).filter(([, l]) => l.length).map(([k, l]) => [k, l.reduce((s, c) => s + c.p.z, 0) / l.length]).sort((a, b) => a[0] - b[0]), steps = Z.slice(1).map((z, i) => (Z[i][1] - z[1]) / (z[0] - Z[i][0])); say(Z.length === 3 && steps.every(d => Math.abs(d - pack.cell.d) < 0.35), `three layers, ${steps.map(d => d.toFixed(2)).join(' and ')} Å apart`);
    // The picture has to lie no further out than the foremost layer that is still mostly there, or he looks from the side past its edge into the solid, and no deeper than the
    // foremost layer that is whole. Asked now, and at the surface as it is after some minutes
    const levels = () => { const L = r.solid.layers.slice().sort((a, b) => a.k - b.k), part = l => l.there.reduce((s, x) => s + x, 0) / l.there.length, z = faceZ() / S - 0.9, most = depthOf(L.find(l => part(l) > 0.72).k), whole = depthOf(L.find(l => part(l) > 0.965).k); return { ok: z < most + 0.4 && z > whole - 0.1, text: `${(z + 0.9).toFixed(1)} Å (layers ${L.map(l => `${Math.round(100 * part(l))}%`).join(', ')})` }; };
    const lie = []; for (let k = 0; k < 4; k++) { lie.push(levels()); if (k < 3) await D.step(72 * 120); } say(lie.every(l => l.ok), `the picture further off goes back with the layers as they are used up: every two minutes it lies at ${lie.map(l => l.text).join(', ')}`);
    let asked = 0, good = 0, edge = 0; for (let i = 0; i < 6000; i++) { const t = Math.random() * 6.2832, q = Math.sqrt(Math.random() * (1.28 ** 2 - 0.7 ** 2) + 0.7 ** 2), x = OVAL.x + OVAL.wide * q * Math.cos(t), y = OVAL.y + OVAL.high * q * Math.sin(t), mine = inPicture(x, y); if (mine === null) { edge++; continue; } asked++; if (r.solid.drawn(x, y) === !mine) good++; }
    say(good === asked && asked > 4000, `round the rim of the oval the page and this test agree for ${good} of ${asked} places on whether the picture or a drawn molecule is there, so there is no gap and nothing twice; ${edge} more lie on an edge`);
    say(r.solid.places.every(p => inOval((p.i * pack.cell.a[0] + p.j * pack.cell.b[0] + pack.molecules[p.m].at[0]) * S, (p.i * pack.cell.a[1] + p.j * pack.cell.b[1] + pack.molecules[p.m].at[1]) * S)) && r.solid.places.length > 60, `${r.solid.places.length} places in a layer`);
    return [say.ok, out.join('; ')];
  };

  // ================ what a ray meets, its name and its note ================
  // where he stands at the surface: metres from AT, x to the right, out from it, and how he is turned, in the frame of the surface
  const before5 = async (x = 0, far = 1.5, yaw = 0, pitch = -0.1, y = 1.65) => { const t = turnNow(); look(turnedBy(D.V(x, 0, far), t).add(AT()).setY(y), t + yaw, pitch); await rest(); };
  let seed5 = 77; const dice = () => (seed5 = (seed5 * 16807) % 2147483647) / 2147483647;
  const freeNow = () => R().loose.all.filter(m => m.state === 'free' && !both.some(s => D.slot(s).holding === m.group));
  const inSight = at => { const h = R().head; return at.clone().sub(h.position).normalize().dot(D.V(0, 0, -1).applyQuaternion(h.quaternion)) > Math.cos(0.7); };
  T.names = async () => quietly(async () => {
    const r = R(), tally = {}, other = []; let off = 0, free = 0; await noPanels();
    for (const [x, far, yaw, pitch] of [[0, 1.5, 0, -0.1], [-0.9, 1.1, -0.45, -0.1], [1.2, 1.3, 0.6, -0.2], [0.2, 0.7, 0.1, 0], [0, 2.6, 0, -0.05], [0.3, 1.6, 1.35, 0.1], [-0.3, 1.6, -1.35, 0.1]]) {
      await before5(x, far, yaw, pitch); const list = solidNow();
      for (let i = 0; i < 80; i++) {
        const side = both[i % 2], from = D.rest(side); let at = null;
        if (i % 4 === 0) { const f = freeNow(); if (f.length) { const a = atomsOf(f[Math.floor(dice() * f.length)]); at = a[Math.floor(dice() * a.length)]; } }
        else if (i % 4 === 1) at = toRoom(D.V((dice() * 5 - 2.5) / S, (dice() * 2.6 - 1) / S, faceZ() / S));      // anywhere on the surface, also further off than the oval
        else if (i % 4 === 2 && Math.abs(yaw) > 1) { const h = r.head, a = h.yaw + (dice() - 0.5) * 0.6, p = (dice() - 0.1) * 0.5; at = from.clone().add(D.V(-Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p))); }
        else { const c = list[Math.floor(dice() * list.length)]; at = c.room[Math.floor(dice() * c.room.length)]; }
        if (!at || !inSight(at)) continue; await aim(side, at, from); const e = expected(side), h = D.slot(side).hit; if (!e || e.vague || !['surface', 'molecule', 'fluid'].includes(e.kind) || !inSight(e.point)) continue;
        const k = e.far ? 'picture' : e.m && e.kind === 'surface' ? 'leaving' : e.kind, t = tally[k] ||= [0, 0]; t[0]++; const d = h ? h.point.distanceTo(e.point) : 9, good = h?.spec.kind === e.kind && r.name.visible && r.name.key === WORDS[e.kind] + '|' && d < 5e-4; if (good) { t[1]++; off = Math.max(off, d); } else if (other.length < 4) other.push(`${k} gave ${h?.spec.kind}, ${r.name.key}, ${mm(d)} off, ${side} hand from ${[x, far, yaw]}, at ${toSurface(e.point).toArray().map(v => v.toFixed(3))} and ${h && toSurface(h.point).toArray().map(v => v.toFixed(3))} ${h?.mesh.name} ${h?.spec.loose?.state}`);
      }
    }
    free = tally.molecule?.[0] || 0; const all = Object.values(tally), ok = all.every(([a, b]) => a === b) && free >= 25 && (tally.surface?.[0] || 0) >= 60 && (tally.picture?.[0] || 0) >= 12 && (tally.fluid?.[0] || 0) >= 10;
    return [ok, `${Object.entries(tally).map(([k, [a, b]]) => `${b} of ${a} ${({ surface: 'places on a molecule of the solid', picture: 'places further off', molecule: 'atoms of molecules that have come off', leaving: 'atoms of molecules on their way out', fluid: 'rays into the fluid' })[k]}`).join(', ')} are named rightly, with both hands from seven places; the laser ends at most ${mm(off, 3)} from the surface of the ball it meets ${other.join('; ')}`];
  });
  // where the two cursors should appear in the picture
  T.cursors = async () => {
    T.blind(true); await noPanels(); await before5(0, 1.3, 0, -0.1); const M = R().THREE, W5 = innerWidth / 2, H = innerHeight, out = [], eyes = eyesNow();
    const pick = side => { for (let i = 0; i < 400; i++) { const c = solidNow()[Math.floor(dice() * solidNow().length)], t = Math.floor(dice() * mol.length), f = first(D.rest(side), c.room[t]); if (!f || f.c !== c || f.t !== t || Math.abs(f.point.y - 1.35) > 0.4 || Math.abs(toSurface(f.point).x) > 0.7) continue; const n = f.point.clone().sub(c.room[t]).normalize(); if (eyes.every(e => { const v = first(e.at, f.point); return v && v.point.distanceTo(f.point) < 0.003 && n.dot(e.at.clone().sub(f.point).normalize()) > 0.6; })) return c.room[t]; } return null; };
    const aims = { left: pick('left'), right: pick('right') }; for (const s of both) D.place(s, D.rest(s), aims[s]); await D.step(1); T.blind(false); await still(); await still();
    for (const eye of eyesNow()) for (const s of R().input.slots) { const p = eye.to(s.cursor.position); out.push({ eye: eye.e ? 'right' : 'left', hand: s.side, on: s.hit?.object.name, x: p[0], y: p[1] }); } void M; void W5; void H;
    return out;
  };

  // Everything that is drawn, in both eyes, against where it is. For the molecules that have come off, which are drawn in one call, every atom of each
  T.place = async () => {
    const r = R(), M = r.THREE, eyes = r.renderer.xr.getCamera().cameras, off = new Map(), undo = []; let n = 0, k5 = 0;
    r.scene.traverse(o => {
      if (!o.isMesh) return; const old = o.onAfterRender;
      o.onAfterRender = function (...a) {
        old.apply(this, a); const eye = a[2]; if (!eyes.includes(eye)) return; n++;
        const view = new M.Matrix4().multiplyMatrices(r.rig.matrixWorld, eye.matrix).invert(), want = view.clone().multiply(o.matrixWorld).elements, got = o.modelViewMatrix.elements; let d = Math.max(Math.hypot(want[12] - got[12], want[13] - got[13], want[14] - got[14]), ...want.map((v, i) => (i < 12 ? Math.abs(v - got[i]) : 0)));
        if (o === r.loose.mesh || o === r.loose.first) for (const m of r.loose.live) { k5++; sent(m).forEach((p, i) => { const a5 = mol[i]; d = Math.max(d, p.applyMatrix4(o.modelViewMatrix).distanceTo(D.V(a5.x, a5.y, a5.z).applyMatrix4(m.group.matrixWorld).applyMatrix4(view))); }); }
        let k = o; while (k && !k.name) k = k.parent; off.set(k ? k.name : o.type, Math.max(off.get(k ? k.name : o.type) || 0, d));
      }; undo.push(() => { o.onAfterRender = old; });
    });
    await D.step(1); undo.forEach(f => f()); const worst = [...off].sort((a, b) => b[1] - a[1])[0];
    return [n >= 8 && worst[1] < 0.001, `${n} drawings in two eyes, ${off.size} things${k5 ? `, and ${k5} drawings of a molecule that has come off, each with its 23 atoms` : ''}; the worst is ${worst[0]}, ${(worst[1] * 1000).toFixed(3)} mm from its true place`];
  };

  // ---- the notes. Two or three sentences, one at a time
  const sentences = t => (t.match(/[.!?](\s|$)/g) || []).length;
  const findAim = (side, kind) => { const from = D.rest(side); for (let i = 0; i < 500; i++) { let at; if (kind === 'molecule') { const f = freeNow(); if (!f.length) return null; const m = f[i % f.length], a = atomsOf(m); at = a[i % a.length]; } else if (kind === 'surface') { const l = solidNow(); at = l[Math.floor(dice() * l.length)].room[Math.floor(dice() * mol.length)]; } else { const a = R().head.yaw + (dice() - 0.5) * 0.9, p = dice() * 0.5 - 0.05; at = from.clone().add(D.V(-Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p))); } if (!inSight(at)) continue; const e = first(from, at); if (e && !e.vague && e.kind === kind) return { at: e.point, e }; } return null; };
  // point at something of this kind, past any panel: the page itself has to have met it
  const aimKind = async (side, kind) => { for (let i = 0; i < 40; i++) { const a = findAim(side, kind); if (a) { D.place(side, D.rest(side), a.at); await D.step(1); if (D.slot(side).hit?.spec.kind === kind) return true; } else await D.step(8); } return false; };
  const waitFor = async (f, frames = 72 * 60) => { for (let i = 0; i < frames; i++) { const g = f(); if (g) return g; await D.step(); } return null; };
  // how much of the open note does a molecule that has come off hide from his eyes, 0 to 1?
  const hiddenNote = () => { const n = R().note.mesh, e = R().head.position, list = R().loose.live.map(atomsOf); let hid = 0, all = 0; n.updateWorldMatrix(true, false); for (let u = -2; u <= 2; u++) for (let v = -1; v <= 1; v++) { const p = D.V(u * 0.135, v * 0.095, 0).applyMatrix4(n.matrixWorld), d = p.clone().sub(e), far = d.length(); d.divideScalar(far); all++; if (list.some(A => A.some((q, t) => { const w = q.clone().sub(e), s = w.dot(d); return s > 0 && s < far && w.lengthSq() - s * s < (mol[t].r * S) ** 2; }))) hid++; } return hid / all; };
  T.note = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); let hid = 0, later = 0, times = 0, near = 9; const look5 = async () => { hid = Math.max(hid, hiddenNote()); near = Math.min(near, D.world(r.note.mesh).distanceTo(r.head.position)); times++; for (let i = 0; i < 8; i++) { await D.step(27); later += hiddenNote() / 8; } }; await noPanels(); await shutNote();
    for (const kind of ['surface', 'molecule', 'fluid']) for (const side of both) {
      if (kind === 'fluid') await before5(0, 1.6, side === 'left' ? 1.5 : -1.5, 0.1); else await before5(0.1, 1.45, 0, -0.1);
      let on = false; for (let k = 0; k < 8 && !on; k++) { const a = await waitFor(() => findAim(side, kind)); if (!a) break; let met = null; const h = await aim(side, a.at); if (h?.spec.kind !== kind) continue; await D.trigger(side, true); met = D.slot(side).hit?.spec.kind; await D.trigger(side, false); if (met === kind && D.slot(side).hit?.spec.kind === kind) on = true; else await shutNote(); }      // one that has come off can drift into the line while the finger closes
      const words = r.NOTES[kind], d = D.world(r.note.mesh).distanceTo(r.head.position), open = r.note.visible && r.note.key === words.join('|') && !r.name.visible && texts().filter(t => t === 'note').length === 1, n = sentences(words[1]), angle = deg(D.world(r.note.mesh).sub(r.head.position).angleTo(D.V(0, 0, -1).applyQuaternion(r.head.quaternion)));
      say(on && open && n >= 2 && n <= 3 && d < 1.2 && d > 0.35 && angle < 50 && words[0] === WORDS[kind], `${kind}, ${side}: its note opens ${d.toFixed(2)} m from his eyes, ${n} sentences`); if (on && open) await look5(); await aim(side, D.rest(side).add(down())); await shutNote();
    }
    // and the notes of things that are near his eyes, or that others stand before: forty more, wherever they are
    for (let i = 0; i < 40; i++) { const side = both[i % 2]; await before5((dice() - 0.5) * 1.6, 0.8 + 0.9 * dice(), (dice() - 0.5) * 0.8, -0.25 + 0.3 * dice()); if (await aimKind(side, i % 3 ? 'molecule' : 'surface')) { await press(side); if (r.note.visible) await look5(); await aim(side, D.rest(side).add(down())); await shutNote(); } }
    say(times >= 40 && hid === 0 && near > 0.55 && later / times < 0.05, `of ${times} notes ${hid ? `one had ${(100 * hid).toFixed(0)}% of its places hidden when it opened` : 'none opened behind a molecule'}, and none nearer to his eyes than ${near.toFixed(2)} m; in the three seconds after that ${(100 * later / times).toFixed(1)}% of their places were hidden by one that drifted by`);
    // from one thing to another: the first note gives way to the second. The same thing twice: it closes
    await before5(0.1, 1.45, 0, -0.1); const m = await waitFor(() => findAim('right', 'molecule')); await aim('right', m.at); await press('right'); const one = r.note.key.split('|')[0]; const s = findAim('left', 'surface'); await aim('left', s.at); await press('left'); const two = r.note.key.split('|')[0], stays = r.note.visible; await press('left'); const shut = !r.note.visible; say(one === 'Bisoprolol' && two === 'Surface' && stays && shut, `the note of ${one} gives way to that of ${two}, and a second pull on the same thing closes it`);
    // the button that says what is real
    await before5(0, 1.5, 0, -0.1); await panel(); const pressed = await push('real'); const t = r.note.key || '', ok5 = pressed && r.note.visible && t.startsWith('What is real here|') && /The molecules are real/.test(t) && /packing is drawn, not a crystal structure/.test(t) && /shown, not simulated/.test(t); await D.step(30); const here = r.note.visible && texts().includes('note') && texts().includes('check'); const e = r.head.position, c = cornersOf(r.note.mesh, 0.56, 0.2), P = target(); say(ok5 && here && meets(e, P, c) === null, `the button What is real here opens its note beside the panel, and not before the surface`); const again = await push('real'); say(again && !r.note.visible, 'and closes it');
    return [say.ok, out.join('; ')];
  });

  // Every word that has been written on any screen of the page so far, and every word of the page itself. What may not be there, and what has to be
  T.wording = async () => {
    const r = R(), out = [], say = says(out), all = [...window.EVER], of = p => new Set(all.filter(([c]) => c === p.canvas).flatMap(([, w]) => [...w])), own = new Set([...all.filter(([c]) => c !== r.diagnostics.canvas).flatMap(([, w]) => [...w]), ...Object.values(r.NOTES).flat(), ...Object.values(r.NAMES), ...Object.values(r.LINES)]), html = document.body.innerText + ' ' + document.title + ' ' + document.querySelector('meta[name=description]').content + ' ' + [...document.querySelectorAll('main p')].map(p => p.textContent).join(' ');
    const SAID_ONCE = 'so this page gives no rate, no time and no concentration', PACE = [/^72 fps held for ten seconds at the surface,$/, /^now \d+ fps$/, /^\d+ s$/];      // the sentence that says there are none, and box 8, which is about the headset
    const words = [...own].filter(w => !PACE.some(p => p.test(w))), card = [...document.querySelectorAll('main p')].filter(p => p.id !== 'short').map(p => p.textContent).join(' ').replace(SAID_ONCE, '').replace('The eight boxes', ''); void html;
    const NOT = { 'a rate or a time': /\b(rates?|speed|per (second|minute|hour)|seconds?|minutes?|hours?|days?|half[- ]life|fast(er)?|slow(er|ly)?|ms|min)\b/i, 'a concentration': /\b(mg|µg|mcg|g\/l|g\/L|[Mm]olar|mol|mM|µM|nM|[Pp]ercent|[Cc]oncentrations?|[Ss]aturat\w*|[Ss]olubilit\w*)\b|%/, 'an excipient or a salt': /fumarate|excipient|filler|binder|coating|lactose|starch|cellulose|stearate|silica|\bsalts?\b|chloride|magnesium|calcium/i, 'a wrong word for docking': /affinity|free energy|binding|inhibit/i, 'a later stop': /\bpH\b|stomach|gastric|acid|intestin|duoden|absor|receptor|pocket/i, 'an em dash': /[\u2014\u2013]/ };
    for (const [what, p] of Object.entries(NOT)) { const bad = words.filter(w => p.test(w)), in5 = card.match(p); say(!bad.length && !in5, `no word for ${what} ${bad.slice(0, 2).map(w => `"${w}"`).join(', ')}${in5 ? ` the card says "${in5[0]}"` : ''}`); }
    const panel5 = [...of(r.check)].join(' '); say(/The molecules are real\. Their packing is drawn, not a crystal structure\./.test(panel5) && /The dissolution is shown, not simulated\./.test(panel5), 'the check panel says at its foot, at both sizes: the molecules are real, their packing is drawn, not a crystal structure, the dissolution is shown, not simulated');
    say(/The molecules are real, read from the bisoprolol file/.test(card) && /packing of the solid is drawn, not a crystal structure/.test(card) && /dissolution is shown, not simulated/.test(card) && /Press the Menu button, then Resume/.test(card), 'the page says the same before he enters, and what to do when no controllers come'); say(/Their packing is drawn, not a crystal structure/.test(r.NOTES.surface[1]) && Object.values(r.NOTES).every(([, t]) => sentences(t) >= 2 && sentences(t) <= 3), 'so does the note of the surface, and every note has two or three sentences');
    return [say.ok, `${words.length} different texts were written on the screens so far: ${out.join('; ')}`];
  };

  // ================ the molecules that come off ================
  const offNow = () => R().loose.log.off, held5 = side => D.slot(side).holding;
  // the gap between the ball of every atom of this molecule and the nearest one of the solid, in angstrom
  const clearOf5 = m => { const A = atomsOf(m), mid = D.world(m.group); let gap = 99; for (const c of solidNow()) if (c.mid.distanceTo(mid) < 0.75) for (let t = 0; t < mol.length; t++) for (let i = 0; i < A.length; i++) gap = Math.min(gap, c.room[t].distanceTo(A[i]) / S - mol[t].r - mol[i].r); return gap; };

  // The frame in which one leaves the solid. It has to start exactly where the other one stood, atom for atom, in the same light, and the place has to be empty in the same frame
  T.handover = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); await before5(0, 1.5); let n = 0, worst = 0, light = 0, one = 0, colour = 0, first5 = 0, listed = 0;
    for (let k = 0; k < 8; k++) {
      let was5 = null, lights = null; const before = offNow(), L0 = r.solid.layers.map(L => L.mesh.geometry.getAttribute('iAtom')); let guard = 0;
      while (offNow() === before && guard++ < 72 * 20) { was5 = solidNow(); lights = new Map(was5.map(c => [`${c.k}:${c.w}`, null])); const near5 = r.loose.wait < 0.05; if (near5) for (const c of was5) { const A = c.L.mesh.geometry.getAttribute('iAtom'); lights.set(`${c.k}:${c.w}`, mol.map((_, t) => A.getZ(c.L.where[c.w * mol.length + t]))); } await D.step(); } void L0;
      if (offNow() !== before + 1) break; const now = new Set(solidNow().map(c => `${c.k}:${c.w}`)), gone = was5.filter(c => !now.has(`${c.k}:${c.w}`)), m = r.loose.live.find(x => x.age < 0.03); if (gone.length !== 1 || !m) { one++; continue; } n++;
      const p = sent(m); worst = Math.max(worst, ...p.map((v, t) => v.distanceTo(gone[0].room[t]))); const A = r.loose.mesh.geometry.getAttribute('iAtom'), l = lights.get(`${gone[0].k}:${gone[0].w}`); if (l) light = Math.max(light, ...l.map((v, t) => Math.abs(v - A.getY(m.w * mol.length + t)))); else light = 9; colour = Math.max(colour, Math.abs(r.loose.material.uniforms.uOwn.value[m.w].w)); first5 = Math.max(first5, r.loose.material.uniforms.uOwn.value[m.w].x);
      if (r.INTERACTIVE.filter(o => o === m.group).length !== 1 || m.group.userData.interaction.grabbable) listed++;
    }
    say(n === 8 && !one, `${n} times one molecule left the solid, each time its place is empty in the same frame`); say(worst < 5e-5, `it starts where it stood, every atom within ${mm(worst, 4)}`); say(light < 1e-6 && colour < 1e-3 && first5 === 0, `in the light and the colour that it had there`); say(!listed, 'it is in the list once, as a part of the surface, and no grip can take it yet');
    return [say.ok, out.join('; ')];
  });
  let handed = null;
  T.shotHandover = async k => {
    const r = R(); if (k === 0) { T.blind(true); await noPanels(); await before5(0, 1.35); if (!await waitFor(() => r.loose.wait < 0.95 / 72 && r.loose.live.length < MOST)) return false; handed = { off: offNow(), gone: solidNow() }; T.blind(false); await still(); return offNow() === handed.off; }
    await D.step(1); const now = new Set(solidNow().map(c => `${c.k}:${c.w}`)), was5 = handed.gone.find(c => !now.has(`${c.k}:${c.w}`)), came = offNow() === handed.off + 1; if (!was5) return { came: false, spots: [] };
    return { came, spots: eyesNow().flatMap(e => was5.room.map((p, t) => outline(e, p, mol[t].r * S * 1.1))).filter(q => q && q.every(([x, y]) => x > 0 && y > 0 && x < innerWidth && y < innerHeight)) };
  };

  // One that has come off, and is moving: taken from afar or near by, held, turned, let go. What he sees may not jump, and afterwards it drifts on
  const gripIt = async (side, m, near, each = null) => {            // the hand follows it, as a person's does, and the grip closes over four frames
    let last = D.world(m.group), jump = 0, at = 0, early5 = false; const sizes = [];
    for (let i = 0; i < 44; i++) {
      if (D.slot(side).holding !== m.group) { const A = atomsOf(m); if (near) { const p = D.world(m.group), e = R().head.position, from = p.clone().addScaledVector(e.clone().sub(p).normalize(), 0.03).add(D.V(0, -0.02, 0)); D.place(side, from, p); } else { const from = D.rest(side), a = A.find(q => { const f = first(from, q); return f && f.m === m; }) || D.world(m.group); D.place(side, from, a); } }
      if (i > 3) xr.controllers[side].updateButtonValue('squeeze', Math.min(1, (i - 3) / 4)); const was5 = D.slot(side).holding === m.group; await D.step(); const p = D.world(m.group), d = p.distanceTo(last); if (D.slot(side).holding === m.group && !was5) { at = d; early5 = box('grab'); } jump = Math.max(jump, d); last = p; sizes.push(m.group.getWorldScale(D.V()).x); if (each) each(i);
    }
    if (window.SWALLOWED) await D.step(6); return { took: D.slot(side).holding === m.group, at, jump, early: early5, resized: Math.max(...sizes.map(s => Math.abs(s / S - 1))) };
  };
  const canTake = async (side, near) => waitFor(() => { const e = R().head.position, from = D.rest(side); return freeNow().filter(m => m.since > 0.3 && (!m.let || m.since > 3)).map(m => ({ m, p: D.world(m.group) })).filter(({ m, p }) => inSight(p) && p.distanceTo(e) < (near ? 1.15 : 1.9) && p.distanceTo(e) > 0.5 && p.y > 0.5 && rhoOf(toSurface(p).x, toSurface(p).y) < 0.9 && (near ? freeNow().every(o => o === m || D.world(o.group).distanceTo(p) > 0.42) : atomsOf(m).some(q => first(from, q)?.m === m))).sort((a, b) => a.p.distanceTo(e) - b.p.distanceTo(e))[0]?.m; }, 72 * 90);
  // One in the hand. While his finger closes another one can drift before it, and then that one is taken: it has to be one that has come off, he lets go of it, and tries again
  T.instead = 0;
  const takeOne = async (side, near = false) => {
    for (let i = 0; i < 6; i++) {
      const m = await canTake(side, near); if (!m) return null; const far = D.world(m.group).distanceTo(D.rest(side)), gap = clearOf5(m), grabbable = m.group.userData.interaction.grabbable, g = await gripIt(side, m, near); if (g.took) return { m, g, far, gap, grabbable };
      const h = held5(side); if (h && h.userData.interaction.loose?.state !== 'free') return null; T.instead++; await letGo(); await rest(); await D.step(40);
    }
    return null;
  };
  // afterwards: it goes on by itself, and is never still
  const drifts = async (m, frames = 72 * 4) => { const p0 = D.world(m.group); let last = p0, way = 0, slow = 0, slowest = 0, most = 0, far = 0, n = 0; for (; n < frames && ['free', 'fading'].includes(m.state); n++) { await D.step(); const p = D.world(m.group), v = p.distanceTo(last) * CLOCK.hz; way += p.distanceTo(last); slow = v < 0.012 ? slow + 1 : 0; slowest = Math.max(slowest, slow); most = Math.max(most, v); last = p; far = Math.max(far, p.distanceTo(p0)); } return { way, far, still: slowest / 72, most, n }; };
  T.take = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), M = r.THREE; await noPanels(); const had = [box('grab'), box('drift')]; let firstBox = null;
    for (const near of [false, true]) for (const side of both) {
      await before5(side === 'left' ? 0.15 : -0.15, 1.45); const one = await takeOne(side, near); if (!one) { say(false, `${side} hand ${near ? 'near by' : 'from afar'}: none was taken, he holds ${held5(side)?.name}`); await letGo(); continue; } const { m, g, far, gap, grabbable } = one;
      // in the hand it follows every turn of it, and its atoms are still those of the file
      const rel = relative(side).multiply(m.group.matrixWorld.clone()); let slip = 0, off = 0; const h = D.hold[side], p1 = h.p.clone(), q1 = h.q.clone(), before = D.V().setFromMatrixPosition(rel), place = near || before.length() > 0.25; for (let i = 1; i <= 60; i++) { D.hold[side] = { p: p1.clone().add(D.V(side === 'left' ? 0.004 * i : -0.004 * i, 0.002 * i, 0.001 * i)), q: new M.Quaternion().setFromEuler(new M.Euler(0.02 * i, 0.03 * i, -0.014 * i)).multiply(q1) }; D.pose(side); await D.step(); m.group.updateWorldMatrix(true, false); slip = Math.max(slip, apart(relative(side).multiply(m.group.matrixWorld.clone()), rel)); } const A = atomsOf(m), B = sent(m); off = Math.max(...A.map((a, i) => a.distanceTo(B[i]))); const turn = deg(2 * Math.acos(Math.min(1, Math.abs(q1.dot(D.hold[side].q))))), ticked = box('grab');
      // let go with the hand at rest: not one jump, and on it goes. Box 6 waits for that
      await D.step(12); const p0 = D.world(m.group); xr.controllers[side].updateButtonValue('squeeze', 0); let n = 0; while (D.slot(side).holding && n++ < 12) await D.step(); const d0 = D.world(m.group).distanceTo(p0), early6 = box('drift') && !had[1] && !firstBox; const d = await drifts(m); if (!firstBox) firstBox = [g.early, ticked, early6, box('drift')];
      say(grabbable && gap > 1 && g.at < (near ? 0.002 : 0.02 * far + 0.003) && g.jump < (near ? 0.003 : 0.11 * far) && g.resized < 1e-6 && place && slip < 1e-5 && off < 1e-6 && turn > 90 && d0 < 0.004 && d.far > 0.08 && d.still < 0.25 && d.most < 0.3 && d.n > 72 * 2, `${side} hand, ${near ? 'near by' : `from ${far.toFixed(2)} m`}: it was ${gap > 20 ? 'far from' : `${gap.toFixed(1)} Å clear of`} the solid, moved ${mm(g.at, 1)} in the frame in which it was taken and never more than ${mm(g.jump, 1)}, ${near ? 'stays as it was gripped' : 'comes to a place before the hand'}, turned with the hand by ${turn.toFixed(0)}° and slipped ${slip.toExponential(0)}; let go it moved ${mm(d0, 1)} in that frame, and was ${(d.far * 100).toFixed(0)} cm further on after ${(d.n / 72).toFixed(0)} s, never still`); await rest();
    }
    if (!had[0]) say(!firstBox?.[0] && firstBox?.[1], 'box 5 was open when the grip closed and ticked when the molecule had come along with the hand'); if (!had[1]) say(!firstBox?.[2] && firstBox?.[3], 'box 6 ticked when it had drifted on, and not when it was let go');
    // thrown, it keeps the swing for a moment and then goes on as the others do; it cannot be thrown into the solid
    await before5(0, 1.4); const { m, g: g5 } = await takeOne('right'), p1 = D.hold.right.p.clone(); for (let i = 0; i < 10; i++) { D.hold.right.p = p1.clone().add(D.V(0, 0.01 * i, -0.02 * i)); D.pose('right'); await D.step(); } xr.controllers.right.updateButtonValue('squeeze', 0); await D.step(4); let deep = 9, top = 0, last = D.world(m.group); for (let i = 0; i < 72 * 5 && m.state === 'free'; i++) { await D.step(); const p = D.world(m.group); top = Math.max(top, p.distanceTo(last) * 72); last = p; deep = Math.min(deep, toSurface(p).z - faceZ()); } say(g5.took && top > 0.12 && top < 0.7 && deep > 0.06, `${g5.took ? '' : 'NOT TAKEN '}thrown at the solid it flies at ${top.toFixed(2)} m/s at first, turns away, and its middle stays ${deep.toFixed(2)} m before the surface`);
    // he pushes one into the solid and lets go of it there: it comes out again by itself
    await before5(0.1, 1.3); { const { m: m2 } = await takeOne('right'); await before5(0.1, 0.75 + faceZ()); const way = D.V(0, -0.05, -1).applyAxisAngle(UPRIGHT(), turnNow()), e = r.head.position.clone(), at5 = e.clone().add(D.V(0.05, -0.3, -0.62).applyAxisAngle(UPRIGHT(), turnNow())); D.place('right', at5, at5.clone().add(way)); await D.step(20); const deep5 = toSurface(D.world(m2.group)).z - faceZ(); await D.grip('right', false); let n = 0, clear = 0; while (n++ < 72 * 8 && clear < 20) { await D.step(); clear = toSurface(D.world(m2.group)).z - faceZ() > 0.1 && clearOf5(m2) > -0.05 ? clear + 1 : 0; } say(deep5 < -0.02 && clear >= 20, `let go in the solid, ${(-deep5 * 100).toFixed(0)} cm behind the surface, it is clear of it again after ${((n - 20) / 72).toFixed(1)} s`); }
    if (T.instead) out.push(`${T.instead} times another one drifted before it while the grip closed, and was taken instead`);
    return [say.ok, out.join('; ')];
  });

  // Nothing that is still in the solid can be taken: not with the hand in it, not with the laser on it, and not one that is on its way out
  T.stuck = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); let tries = 0, took = 0, other = 0, afar = 0; const wrong = [], count = () => r.solid.taken;
    const can = () => r.INTERACTIVE.filter(o => o.userData.interaction.grabbable && seenNow(o)), bad = () => can().filter(o => { const m = o.userData.interaction.loose; return !m || m.state !== 'free'; }).map(o => o.name);
    for (let i = 0; i < 36; i++) {
      const side = both[i % 2], touch = i % 3 !== 2; await before5((dice() - 0.5) * 1.2, touch ? 0.75 : 1.4, 0, -0.15); const list = solidNow().filter(c => inSight(c.mid) && c.mid.distanceTo(D.rest(side)) < (touch ? 1.1 : 2.2)); let c = null, e = null; for (let k = 0; k < 200 && !e; k++) { c = list[Math.floor(dice() * list.length)]; const f = first(D.rest(side), c.room[Math.floor(dice() * mol.length)]); if (f?.c) e = f; } if (!e) continue;
      // with the hand on the molecule, or from afar with the laser on it. A molecule that has come off may be near by: then that one is taken, and only that one
      const from = touch ? e.point.clone().addScaledVector(D.V(0, 0, 1).applyAxisAngle(UPRIGHT(), turnNow()), 0.01) : D.rest(side); D.place(side, from, e.point); await D.step(2); wrong.push(...bad()); const off = offNow(), n = count(); await D.grip(side, true); tries++; if (!touch) afar++; const h = held5(side); if (h) { const m = h.userData.interaction.loose; if (!m || m.state !== 'free') took++; else other++; } if (count() - n !== offNow() - off) took++; await letGo();
    }
    say(tries >= 30 && took === 0 && !wrong.length, `${tries} grips on molecules of the solid, ${tries - afar} with the hand on them and ${afar} with the laser: none came out${other ? `, and ${other} times one that had come off was near enough and was taken instead` : ''}`);
    // one that has let go and is on its way out: the grip finds nothing. In the frame in which it can be taken, it is clear of the solid
    let way = 0, caught = 0, early = 99, trav = 99; for (let k = 0; k < 4; k++) { await before5(0, 1.3, 0, -0.1); const m = await waitFor(() => r.loose.live.find(x => x.state === 'leaving' && x.age < 0.4 && inSight(D.world(x.group)))); if (!m) continue; const side = both[k % 2], p0 = D.world(m.group); await D.step(20); for (let i = 0; i < 3 && m.state === 'leaving'; i++) { const a = atomsOf(m).find(q => first(D.rest(side), q)?.m === m); if (a) { D.place(side, D.rest(side), a); await D.step(1); } await D.grip(side, true); way++; if (held5(side) === m.group) caught++; await letGo(); await D.step(8); } await waitFor(() => m.state !== 'leaving', 72 * 20); early = Math.min(early, clearOf5(m)); trav = Math.min(trav, D.world(m.group).distanceTo(p0) / S); }
    say(way >= 8 && caught === 0, `${way} grips on molecules on their way out: none was taken`); say(early > 0.05 && trav > 7, `in the frame in which one can be taken it is ${trav.toFixed(1)} Å from its place and ${early.toFixed(1)} Å clear of every atom of the solid`);
    return [say.ok, out.join('; ')];
  });

  // The same one in both hands: turned and never resized. Then a different one in each hand, let go one after the other
  T.twoHands = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); await before5(0, 1.45); const { m, g } = await takeOne('right'), at = D.world(m.group), side = D.V(-0.12, 0.02, 0.05); D.place('left', at.clone().add(side), at); await D.step(3); await D.grip('left', true); const two = held5('left') === m.group && held5('right') === m.group; const L = D.hold.left.p.clone(), K = D.hold.right.p.clone(); let size = 0; const q0 = m.group.getWorldQuaternion(new r.THREE.Quaternion()), between = () => handOf('left').sub(handOf('right')).normalize(), line0 = between();
    for (let i = 1; i <= 40; i++) { D.hold.left.p = L.clone().add(D.V(-0.006 * i, 0.004 * i, 0)); D.hold.right.p = K.clone().add(D.V(0.005 * i, -0.003 * i, 0)); D.pose('left'); D.pose('right'); await D.step(); size = Math.max(size, Math.abs(m.group.getWorldScale(D.V()).x / S - 1)); } const turn = deg(2 * Math.acos(Math.min(1, Math.abs(q0.dot(m.group.getWorldQuaternion(new r.THREE.Quaternion())))))), A = atomsOf(m), B = sent(m), off = Math.max(...A.map((a, i) => a.distanceTo(B[i]))), line = deg(line0.angleTo(between()));
    say(g.took && two && size < 1e-6 && off < 1e-6 && turn > 2 && Math.abs(turn - line) < 1, `one molecule in both hands, pulled apart by 44 cm: turned by ${turn.toFixed(1)}°, as the line between the hands was, ${line.toFixed(1)}°, resized by ${(size * 1e6).toFixed(2)} millionths`); await D.grip('right', false); const stays = held5('left') === m.group && !held5('right'); const p = D.world(m.group); await D.grip('left', false); const d = await drifts(m, 72 * 3); say(stays && d.far > 0.06 && d.still < 0.25 && Math.abs(m.group.getWorldScale(D.V()).x / S - 1) < 1e-6, `one hand lets go and the other one keeps it; then it drifts on, ${(d.far * 100).toFixed(0)} cm in ${(d.n / 72).toFixed(0)} s`); void p;
    return [say.ok, out.join('; ')];
  });
  T.oneEach = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); await before5(0, 1.45); const { m: a, g } = await takeOne('right'); D.place('right', D.rest('right').add(D.V(0.12, 0.05, 0)), D.rest('right').add(D.V(0.3, 0.1, -1).applyAxisAngle(UPRIGHT(), r.head.yaw))); await D.step(4); const { m: b, g: h } = await takeOne('left'); const both5 = held5('right') === a.group && held5('left') === b?.group && a !== b; await D.step(60); const mix = held5('right') === a.group && held5('left') === b.group, n = r.loose.live.length;
    say(g.took && h?.took && both5 && mix && n <= MOST, `a different one in each hand, and ${n} in flight with them`); const pb = D.world(b.group); await D.grip('right', false); const moved5 = D.world(b.group).distanceTo(pb), other = held5('left') === b.group && moved5 < 1e-6; const d = await drifts(a, 72 * 3); say(other && d.far > 0.04 && d.still < 0.25, `the right one is let go and drifts on, ${(d.far * 100).toFixed(0)} cm in ${(d.n / 72).toFixed(0)} s, and the left one stays in its hand${other ? '' : `, BUT MOVED ${mm(moved5)}, he holds ${held5('left')?.name}`}`); await D.grip('left', false); const e = await drifts(b, 72 * 3); say(e.far > 0.04 && e.still < 0.25 && !held5('left') && !held5('right'), `then the left one does, ${(e.far * 100).toFixed(0)} cm`);
    return [say.ok, out.join('; ')];
  });

  // for the picture of them: where every atom that nothing hides has to be in each eye. 0 as it is, 1 without the molecules that have come off, 2 again as it is
  T.shotLoose = async k => {
    const r = R(); if (k === 1) { hide(r.loose.mesh, true); await still(); return null; } if (k === 2) { hide(r.loose.mesh, false); return null; }
    T.blind(true); await noPanels(); await before5(0, 1.5, 0, -0.1); for (const s of both) D.place(s, D.rest(s).add(D.V(s === 'left' ? -0.4 : 0.4, -0.2, 0.5)), D.rest(s).add(D.V(0, -1, 0.6))); await D.step(1); let out = null;
    for (let i = 0; i < 14; i++) {                                 // until enough of them stand before him, with their nitrogen towards him
      T.blind(true); await D.step(90); await waitFor(() => freeNow().filter(m => inSight(D.world(m.group)) && rhoOf(toSurface(D.world(m.group)).x, toSurface(D.world(m.group)).y) < 0.65 && m.since > 2).length >= 4 && !seenNow(r.line.object), 72 * 300);
      T.blind(false); await still(); out = lookLoose(); const n = e => out.eyes.reduce((s, k5) => s + k5.atoms.filter(a => a[2] === e).length, 0); if (n('C') >= 30 && n('N') >= 2 && n('O') >= 4) break;
    }
    return out;
  };
  const lookLoose = () => {
    const r = R();
    const list = r.loose.live.map(m => ({ m, at: atomsOf(m), mid: D.world(m.group) })), solid = solidNow(), plates = r.input.slots.map(s => D.world(s.controller));
    return { eyes: eyesNow().map(e => {
      const inside = q => q && q[0] > e.e * innerWidth / 2 + 6 && q[0] < (e.e + 1) * innerWidth / 2 - 6 && q[1] > 6 && q[1] < innerHeight - 6, out = { clear: [], all: [], atoms: [], solid: [], molecules: 0 };
      const hidden = (p, m) => list.some(o => o.m !== m && o.at.some((q, t) => { const d = p.clone().sub(e.at), far = d.length(); d.divideScalar(far); const v = q.clone().sub(e.at), s = v.dot(d); return s > 0 && s < far && Math.sqrt(Math.max(0, v.lengthSq() - s * s)) < mol[t].r * S * 1.9; }));
      const freeOf = (o, t, q) => { const d = q.clone().sub(e.at), far = d.length(); d.divideScalar(far); return !o.at.some((w, j) => { if (j === t) return false; const v = w.clone().sub(e.at), s = v.dot(d), c2 = v.lengthSq() - s * s, r2 = (mol[j].r * S * 1.02) ** 2; return c2 < r2 && s - Math.sqrt(r2 - c2) < far; }); };      // does no other atom of the same molecule stand before this spot?
      for (const o of list) {
        let any = false; const rho = rhoOf(toSurface(o.mid).x, toSurface(o.mid).y), clear = rho < 0.72 && o.m.state === 'free' && o.m.since > 2 && !plates.some(c => c.distanceTo(o.mid) < 0.2);
        o.at.forEach((p, t) => {
          const r5 = mol[t].r * S, all = outline(e, p, r5 * 1.06), q = e.to(p); if (!q || !all) return; out.all.push(all); if (!inside(q) || !clear || hidden(p, o.m)) return; any = true; out.clear.push(outline(e, p, r5 * 0.93));
          // a spot on it that can be seen, and that looks towards the eye
          const n = e.at.clone().sub(p).normalize(), u = D.V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u); for (const [a, b] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) { const spot = p.clone().addScaledVector(n, r5 * Math.sqrt(1 - a * a - b * b)).addScaledVector(u, r5 * a).addScaledVector(v, r5 * b); if (freeOf(o, t, spot)) { const w = e.to(spot); if (inside(w)) { out.atoms.push([...w, mol[t].e]); break; } } }
        });
        if (any) out.molecules++;
      }
      for (let i = 0; i < 1500 && out.solid.length < 40; i++) { const c = solid[Math.floor(dice() * solid.length)], t = Math.floor(dice() * mol.length), f = first(e.at, c.room[t]); if (mol[t].e !== 'C' || f?.c !== c || f.t !== t || rhoOf(toSurface(c.mid).x, toSurface(c.mid).y) > 0.45) continue; const q = e.to(f.point), n = f.point.clone().sub(c.room[t]).normalize(); if (inside(q) && n.dot(e.at.clone().sub(f.point).normalize()) > 0.9 && !hidden(f.point, null)) out.solid.push(q); }
      return out; }) };
  };

  // for the picture: where the drawn molecules end and the picture of the others begins. 0 as it is, 1 without the picture, 2 again as it is. Places round the rim, each with
  // what has to be there: part of the picture or not. Only places that nothing stands before
  T.shotJoin = async k => {
    const r = R(); if (k === 1) { hide(r.solid.wall, true); await still(); return null; } if (k === 2) { hide(r.solid.wall, false); return null; }
    T.blind(true); await noPanels(); await before5(0, 1.9, 0, 0); for (const s of both) D.place(s, D.rest(s).add(D.V(s === 'left' ? -0.3 : 0.3, -0.4, 0.5)), D.rest(s).add(D.V(0, -1, 0.6))); await D.until(() => !seenNow(r.line.object), 400); T.blind(false); await still(); const out = [];
    for (const e of eyesNow()) for (let i = 0, n = 0; i < 6000 && n < 400; i++) {
      const t = dice() * 6.2832, q = 0.72 + 0.55 * dice(), x = OVAL.x + OVAL.wide * q * Math.cos(t), y = OVAL.y + OVAL.high * q * Math.sin(t), there = inPicture(x, y); if (there === null || y < -1.1) continue; const at = toRoom(D.V(x / S, y / S, faceZ() / S + 0.02)), px = e.to(at); if (!px || px[0] < e.e * innerWidth / 2 + 5 || px[0] > (e.e + 1) * innerWidth / 2 - 5 || px[1] < 5 || px[1] > innerHeight - 5) continue;
      const far = at.distanceTo(e.at), d = at.clone().sub(e.at).normalize(), block = (p, r5) => { const v = p.clone().sub(e.at), s = v.dot(d); return s > 0 && Math.sqrt(Math.max(0, v.lengthSq() - s * s)) < r5 + 0.008 && s - r5 < far; }; if (solidNow().some(c => c.mid.distanceTo(at) < 0.4 && c.room.some((p, t5) => block(p, mol[t5].r * S))) || alive().some(m => atomsOf(m).some((p, t5) => block(p, mol[t5].r * S)))) continue; n++; out.push([px[0], px[1], there]);
    }
    return out;
  };

  // ================ a long visit ================
  // Twenty minutes at the surface, with everything watched on every frame. He looks about, walks a little, takes one now and then, and the panel is open for a while
  T.longrun = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), MIN = 20, hist = Array(MOST + 2).fill(0), a = { ...W }, waits = []; let off = offNow(), since = 0, frames = 0, seen = 0, clear5 = 99, met5 = 0, layers = r.solid.front, taken = 0; const start5 = off; await noPanels(); await before5(0, 1.5);
    for (let t = 0; t < MIN * 60 * 72; t++) {
      { const u = t / 72, turn = turnNow(); if (t % 4320 === 0) { if (Math.floor(u / 60) % 4 === 1) await panel(); else await noPanels(); } look(turnedBy(D.V(0.5 * Math.sin(u / 37), 0, 1.5 + 0.3 * Math.sin(u / 23)), turn).add(AT()).setY(1.62 + 0.06 * Math.sin(u / 11)), turn + 0.5 * Math.sin(u / 17), -0.1 + 0.15 * Math.sin(u / 9)); if (t % 12 === 0) for (const s of both) if (!held5(s)) D.place(s, D.rest(s), D.rest(s).add(down())); }
      if (t % (72 * 75) === 72 * 40) { const side = both[taken % 2], one = await takeOne(side); if (one) { taken++; await D.step(72 * 2); await letGo(); await rest(); } }
      await D.step(); frames++; const live = r.loose.live.length; hist[live]++; since += 1 / 72; if (offNow() !== off) { waits.push(since); since = 0; off = offNow(); } seen += r.loose.live.filter(m => inSight(D.world(m.group)) && D.world(m.group).distanceTo(r.head.position) < 2.4).length > 0 ? 1 : 0; if (t % 24 === 0) for (const m of r.loose.live) if (!both.some(s => D.slot(s).holding === m.group) && (!m.let || m.since > 2) && toSurface(D.world(m.group)).z - faceZ() < 0.5) { const g = clearOf5(m); met5++; clear5 = Math.min(clear5, g); }
    }
    waits.sort((p, q) => p - q); const n = offNow() - start5, mid = waits[Math.floor(waits.length / 2)], most = waits.at(-1), c = k => W[k] - a[k], mean = hist.reduce((s, x, i) => s + x * i, 0) / hist.reduce((s, x) => s + x); T.long = { n, most, mean };
    say(n > MIN * 10 && most < 12, `in ${MIN} minutes ${n} molecules came off, one about every ${mid.toFixed(1)} s, and never more than ${most.toFixed(1)} s from one to the next`); say(hist.slice(MOST + 1).every(x => !x) && W.most <= MOST && hist[MOST] > 0, `never more than ${hist.findLastIndex(x => x > 0)} in flight at one time, ${mean.toFixed(1)} on average, the limit is ${MOST}`); say(seen > 0.97 * frames, `at least one of them is in his view for ${(100 * seen / frames).toFixed(0)}% of the time`);
    say(clear5 > -0.3 && met5 > 1000, `on their way out they slide past their neighbours: in ${met5} looks none of them ran into the solid by more than ${Math.max(0, -clear5).toFixed(2)} Å`); say(taken >= 12, `${taken} were taken and let go meanwhile`); say(r.solid.front > layers, `the foremost layer was used up and the one behind it came to light, now it is layer ${r.solid.front + 1}`); say(c('list') === 0 && c('early') === 0 && c('twice') === 0 && c('leapt') === 0 && c('still') === 0 && c('resized') === 0, `the list of what can be pointed at and taken was right in every frame, none was drawn twice, none leapt, none hung still, none changed its size ${W.where.length ? JSON.stringify(W.where.slice(-3)) : ''}`);
    return [say.ok, out.join('; ')];
  });
  // up and down again: the surface is whole, as it was when he came the first time
  T.wholeAgain = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), key = () => r.solid.layers.slice().sort((a, b) => a.k - b.k).map(l => `${l.k}:${l.there.join('')}`).join('|') + '#' + r.loose.live.map(m => `${m.w}:${m.state}:${D.world(m.group).sub(AT()).toArray().map(v => v.toFixed(4))}`).join(); const state = async () => { await goTo('human'); await D.step(40); const ready = r.loose.ahead <= 0; await middle(); await push('travel'); await D.until(() => !r.travel.moving, 400); return { ready, key: key(), front: r.solid.front, off: r.loose.live.length }; };
    const a = await state(); await D.step(72 * 30); const later = key(); const b = await state(); say(a.key === b.key && a.key !== later && a.front === 0 && a.off >= 3 && a.off <= MOST && a.ready && b.ready, `each time he comes down the surface is the same: the same molecules are there, ${a.off} have come off before, in the same places. It had changed in between, and it was ready 40 frames after he had gone up`); await goTo('surface'); return [say.ok, out.join('; ')];
  });

  // Box 8: real frames, and only at the surface while molecules come off
  T.frames = async () => quietly(async () => {
    const r = R(), w = r.witness, hz = CLOCK.hz, log = []; let ok = true; const open = () => !box('frames'), told = t => log.push(`${t}: ${open() ? 'open' : 'TICKED'}, ${w.held.toFixed(1)} s`);
    if (!open()) return [false, 'ticked before the test began'];
    CLOCK.hz = 72; await goTo('human'); await D.step(72 * 14); ok &&= open() && w.held === 0; told('72 fps for 14 s at human size'); await goTo('surface');
    CLOCK.hz = 60; await D.step(60 * 14); ok &&= open() && w.held === 0 && w.coming; told('60 fps for 14 s at the surface'); CLOCK.hz = 72; await D.step(72 * 8); ok &&= open() && w.held > 6; told('72 fps for 8 s there'); CLOCK.hz = 36; await D.step(40); CLOCK.hz = 72; await D.step(36); ok &&= open() && w.held < 1.5; told('one second at 36');
    let n = 0; while (open() && n < 72 * 14) { await D.step(1); n++; } ok &&= n > 72 * 9 && n < 72 * 12 && w.coming; log.push(`ticked after ${(n / 72).toFixed(1)} s more at 72`); CLOCK.hz = hz; return [ok, log.join('; ')];
  });

  // ================ texts, panels, walking ================
  // Three texts at most. The first ones in the order of the desk stay, the others wait and come back
  T.texts = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await shutNote(); await noPanels(); await before5(0, 1.5, 0, -0.1); await D.until(() => !seenNow(r.line.object), 400); await panel(); await D.tap('left', 'y-button'); await D.step(3); await rest(); await aimKind('right', 'surface'); await D.step(1); const one = texts(); say(one.length === 3 && ['check', 'diagnostics', 'name'].every(k => one.includes(k)), `both panels open and something pointed at: ${one.join(', ')}`);
    wristUp(1, [-1, -0.35, 0.15], [-0.08, -0.14, -0.36]); await D.step(16); const two = texts(); say(two.length === 3 && two.includes('wrist') && !two.includes('name'), `he turns his wrist up: ${two.join(', ')}`);
    await aimKind('right', 'surface'); await press('right'); const three = texts(); say(three.length === 3 && three.includes('wrist') && three.includes('note') && three.includes('check') && !three.includes('diagnostics'), `he opens a note as well: ${three.join(', ')}`);
    wristDown(); await D.step(16); const four = texts(); say(four.length === 3 && four.includes('diagnostics'), `he turns the wrist down: ${four.join(', ')}`); await shutNote(); await D.tap('left', 'y-button'); await rest(); say(texts().length <= 3 && !r.diagnostics.visible, 'and closes them again'); return [say.ok, out.join('; ')];
  });

  // The panel, called wherever he stands at the surface: both buttons in reach of both hands, and it stands neither in the solid nor in a line that has to stay free
  const SPOTS5 = [[0, 1.5, 0], [-0.8, 1.2, -0.5], [1.0, 1.0, 0.7], [0.2, 0.6, 0], [0, 2.4, 0.3], [0.4, 1.6, 2.6]];
  // is a panel free: every point of it before the surface and clear of the molecules of the solid, and not in the way from his eyes or a hand to what he came to look at?
  const freePanel = p => { const P = target(), e = R().head.position, c = cornersOf(p.object, p.width, p.height), eye = meets(e, P, c), hands = both.map(s => meets(handOf(s), P, c)); let deep = 9; if (R().travel.stop.key !== 'human') for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) deep = Math.min(deep, toSurface(D.V(u * p.width / 2, v * p.height / 2, 0).applyMatrix4(p.object.matrixWorld)).z - faceZ()); return { ok: !(eye !== null && eye < 1) && hands.every(t => t === null || t > 1) && deep > 0.02, deep, eye, hands }; };
  T.callPanel = async () => quietly(async () => {
    const r = R(), P = r.check, out = []; let ok = true, waited = 0;
    for (const [x, far, yaw] of SPOTS5) {
      await noPanels(); await before5(x, far, yaw); await panel(); const hits = []; for (const side of both) for (const b of P.buttons) { D.place(side, D.rest(side), D.centre(P, b)); await D.step(2); const s = D.slot(side); let n5 = 0; while (!(s.hit?.spec.name === 'device check' && P.hovered(b)) && n5 < 72 * 3 && s.hit?.spec.loose) { n5++; await D.step(); } waited = Math.max(waited, n5); hits.push(s.hit?.spec.name === 'device check' && P.hovered(b)); D.place(side, D.rest(side), D.rest(side).add(down())); } await D.step(2);
      const n = hits.filter(Boolean).length, f = freePanel(P), good = n === 4 && f.ok && P.buttons.length === 2; ok &&= good; out.push(`${far.toFixed(1)} m from the surface, turned ${deg(yaw).toFixed(0)}°: ${n} of 4, ${f.deep > 5 ? '' : `${f.deep.toFixed(2)} m before the surface`}${good ? '' : ' WRONG ' + JSON.stringify(f)}`);
    }
    return [ok, `buttons in reach of both hands, and the panel in no line that has to stay free: ${out.join('; ')}. A molecule between the hand and a button gave way after ${(waited / 72).toFixed(1)} s at most`];
  });
  T.zones = async () => quietly(async () => { const z = R().witness.zone; await goTo('human'); await D.step(72 * 5); await goTo('surface'); await before5(0, 1.5); await D.step(72 * 5); await takeOne('right'); await D.step(90); await letGo(); return [z.small.n > 300 && z.moving.n > 150 && z.surface.n > 300 && z.holding.n > 60 && z.coming.n > 300, `frames counted: at human size ${z.small.n}, during the moves ${z.moving.n}, at the surface ${z.surface.n}, there with something in the hand ${z.holding.n}, and there with molecules coming off ${z.coming.n}`]; });
  T.panels = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; for (const stop of ['surface', 'human']) { await goTo(stop); await noPanels(); await D.tap('right', 'b-button'); const a = r.diagnostics.visible; await D.tap('right', 'b-button'); const b = r.diagnostics.visible; await D.tap('right', 'a-button'); await D.step(4); if (!r.check.visible) await D.tap('right', 'a-button'); const d = r.check.object.position.distanceTo(r.head.position), up = r.check.visible; await D.tap('right', 'a-button'); const gone = !r.check.visible; await D.tap('left', 'x-button'); await D.step(2); const g = a !== b && up && gone && r.check.visible && d < 1.3; ok &&= g; out.push(`${stop === 'human' ? 'at human size' : 'at the surface'}: B shows and hides the diagnostics, A and X bring the check panel to ${d.toFixed(2)} m and take it away${g ? '' : ' WRONG'}`); } await goTo('surface'); return [ok, out.join('; ')];
  });

  // A jump: never into the solid, and onto free floor exactly where the ring is
  T.teleport = async () => quietly(async () => {
    const r = R(), h = r.head.position, w = r.walker, out = [], say = says(out); await noPanels(); const jump = async at => { D.place('right', D.rest('right'), at); await D.step(2); await D.stick('right', 0.1, -1, 6); const land = w.landing?.clone() || null, p = h.clone(); await D.stick('right', 0, 0, 3); return { land, moved: h.distanceTo(p), miss: land ? Math.hypot(h.x - land.x, h.z - land.z) : null }; };
    let landed = 0; for (const [x, y] of [[0, 0], [-0.6, -0.5], [1.5, 0.3], [-1.3, 0.6], [0.3, -0.9]]) { await before5(0, 1.5); const j = await jump(toRoom(D.V(x / S, y / S, -0.3 / S))); if (j.land || j.moved > 1e-6) landed++; } say(!landed, 'aimed at the surface in five places the arc is refused, and he stays where he is');
    // onto the floor at the very foot of the surface: he comes no nearer than with the stick
    let close = 9; for (const z of [0.06, 0.15, 0.3]) { await before5(0.2, 1.5); const j = await jump(toRoom(D.V(0.2 / S, -AT().y / S, z / S)).add(D.V(0, 0.22, 0))); if (j.land) close = Math.min(close, toSurface(h).z - faceZ()); } say(close > 0.5 - 1e-6 && close < 1, `a jump to the foot of it ends ${close.toFixed(2)} m before the surface`);
    await before5(0, 1.5, Math.PI); await D.step(3); const y = r.head.yaw, free = await jump(D.rest('right').add(D.V(-Math.sin(y), -0.45, -Math.cos(y)))); say(free.land && free.miss < 0.001 && free.moved > 1, `onto free floor it takes him ${free.moved.toFixed(2)} m, ${mm(free.miss || 0)} from the ring`); return [say.ok, out.join('; ')];
  });
  // The stick stops before the solid. His own steps still go where they go, and then the stick does not throw him out
  T.wall = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), gap = () => toSurface(r.head.position).z - faceZ(); await noPanels(); let least = 9; for (const x of [0, -1.2, 1.4]) { await before5(x, 1.5); let n = 0; while (n++ < 90) { await D.stick('left', 0, -1, 2); least = Math.min(least, gap()); } await D.stick('left', 0, 0, 2); out.push(`${gap().toFixed(2)} m from the surface at ${x} m to the side`); } say(least > 0.5 - 1e-6 && least < 0.52, `the stick stops him there`);
    await before5(0, 0.27 + faceZ()); const g0 = gap(); await D.stick('left', 0.6, -1, 10); const g1 = gap(); await D.stick('left', 0, 0, 2); say(g0 < 0.3 && g1 > g0 - 0.01 && g1 < 0.4, `with a step of his own he comes to ${g0.toFixed(2)} m, and the stick neither carries him in nor throws him out`); await D.stick('left', 0, 1, 20); await D.stick('left', 0, 0, 2); say(gap() > g1 + 0.3, 'and it carries him back'); return [say.ok, out.join('; ')];
  });

  // ================ the change of scale, from everywhere and with everything ================
  // for the picture on the way: the line, and every spot of it
  const canvasSpots = (o, w, h, canvas) => { o.updateWorldMatrix(true, false); const spots = []; for (const eye of eyesNow()) for (let i = 1; i < 80; i++) for (let j = 1; j < 12; j++) { const u = i / 80, v = j / 12, p = eye.to(D.V((u - 0.5) * w, (0.5 - v) * h, 0).applyMatrix4(o.matrixWorld)); spots.push([eye.e, u, v, ...(p || [-1, -1])]); } return { spots, canvas: canvas.toDataURL() }; };
  T.shotMove = async t => {
    const r = R(); T.blind(true); if (t === 'end') { await D.until(() => !r.travel.moving, 300); await D.step(3); } else { await goTo('human'); await noPanels(); look(D.V(0.15, 1.65, 0.1), 0.15, -0.3); await rest(); if (t !== 'before') { await push('travel'); await D.until(() => r.travel.t >= t, 300); } } T.blind(false); await D.step(1); if (t === 'before' || t === 'end') await noPanels(); await still();
    return seenNow(r.line.object) ? { line: canvasSpots(r.line.object, r.line.width, r.line.height, r.line.pages.get(r.line.key).canvas) } : {};
  };
  // Everything in its true place in both eyes: before the move, on the way, and after it, down and up
  T.placeMove = async () => {
    const out = []; let ok = true; const x = xr.position, p0 = [x.x, x.y, x.z];
    for (const [px, pz, turn] of [[0, 0, 0], [1.3, 0.4, 0.9], [-0.9, -2.2, 3.5]]) {
      T.blind(true); await goTo('human'); look(D.V(px, 1.65, pz), turn, -0.3); await rest(); let worst = 0, n = 0, most = 0;
      for (const dir of ['down', 'up']) {
        const look5 = async () => { T.blind(false); const [good, text] = await T.place(); T.blind(true); ok &&= good; n++; worst = Math.max(worst, +text.match(/([\d.]+) mm from/)[1]); most = Math.max(most, +(text.match(/and (\d+) drawings of a molecule/)?.[1] || 0)); };
        await look5(); await push('travel'); for (const t of [0.05, 0.15, 0.3, 0.42, 0.5, 0.6, 0.7, 0.8, 0.88, 0.95]) { await D.until(() => R().travel.t >= t || !R().travel.moving, 300); await look5(); } await D.until(() => !R().travel.moving, 300); await look5();
      }
      if (most < 8) { ok = false; out.push(`only ${most} drawings of a molecule that has come off`); } out.push(`from ${px}, ${pz} m, turned ${deg(turn).toFixed(0)}°: ${n} looks on the way down and up, the worst ${worst.toFixed(3)} mm`);
    }
    await goTo('surface'); xr.position.set(...p0); await rest(); return [ok, out.join('; ')];
  };
  // What belongs to his body: the same in metres at both sizes, so 300 million times apart in the molecular world
  const measure = async () => {
    const r = R(), M = r.THREE, m = {}, per = perAngstrom(), t0 = r.travel.stop.key === 'human' ? 0 : turnNow(); await noPanels(); look(D.V(-0.8, 1.65, 1.4), 0, 0); await rest(); void t0;
    await D.stick('left', 1, 0, 8); const a = r.head.position.clone(), t = performance.now(); await D.stick('left', 1, 0, 60); m['walking, for each second'] = r.head.position.distanceTo(a) / ((performance.now() - t) / 1000); await D.stick('left', 0, 0, 3);
    // a small cube of the test's own, shown to the page like any other thing. How near does the hand have to be? The laser points elsewhere, and no molecule is near
    const cube = new M.Mesh(new M.BoxGeometry(0.04, 0.04, 0.04), new M.MeshBasicMaterial()), home = r.head.position.clone().add(D.V(-0.1, -0.45, -0.35)); cube.userData.interaction = { kind: 'thing', name: 'cube of the test', grabbable: true }; r.scene.add(cube); r.INTERACTIVE.push(cube); let takes = 0, leaves = 9;
    for (const d of [0.05, 0.1, 0.13, 0.14, 0.145, 0.148, 0.152, 0.155, 0.16, 0.2]) {
      await waitFor(() => !r.loose.live.some(k => seenNow(k.group) && D.world(k.group).distanceTo(home) < 0.75)); cube.position.copy(home); cube.quaternion.identity(); const from = home.clone().add(D.V(0.02 + d, 0, 0)); D.place('right', from, from.clone().add(D.V(0, 1, 0.05))); await D.step(2);
      const s = D.slot('right'), gap = Math.min(...[s.controller, s.grip].map(o => { const v = D.world(o).sub(home); return Math.hypot(Math.max(0, Math.abs(v.x) - 0.02), Math.max(0, Math.abs(v.y) - 0.02), Math.max(0, Math.abs(v.z) - 0.02)); })); await D.grip('right', true); if (s.holding === cube) takes = Math.max(takes, gap); else leaves = Math.min(leaves, gap); await D.grip('right', false);
    }
    r.INTERACTIVE.splice(r.INTERACTIVE.indexOf(cube), 1); cube.removeFromParent(); m['the reach of the grip'] = (takes + leaves) / 2; if (leaves - takes > 0.012) m['the reach of the grip'] = NaN; await rest();
    // a jump: the farthest place from the middle of the room where the arc may land
    look(D.V(0.3, 1.65, 2.4), Math.PI, 0); await rest(); let most = 0, none = 9; D.place('right', D.rest('right'), D.rest('right').add(D.V(0, 0.2, 1))); await D.step(2); await D.stick('right', 0, -1, 4);
    for (let k = 0; k <= 80; k++) { const f = D.rest('right'); D.place('right', f, f.clone().add(D.V(0, -0.9 + k * 0.02, 1))); await D.step(); const l = r.walker.landing, n = r.walker.arc.count, e = new M.Matrix4(); r.walker.arc.getMatrixAt(n - 1, e); const end = D.V(0, 0, 1).applyMatrix4(e), R2 = Math.hypot(end.x, end.z); if (l) most = Math.max(most, Math.hypot(l.x, l.z)); else if (end.y < 0.05) none = Math.min(none, R2); }
    await D.stick('right', 0, 0, 3); m['the ring where a jump may land'] = none - most < 0.2 ? (most + none) / 2 : NaN; await rest();
    look(D.V(0, 1.65, 1.4), 0, 0); await rest(); await panel(); m['the panel when he calls it'] = r.check.object.position.distanceTo(r.head.position);
    const e = r.renderer.xr.getCamera().cameras[0].projectionMatrix.elements; m['the near plane'] = e[14] / (e[10] - 1); m['the far plane'] = e[14] / (e[10] + 1); await rest(); return { per, m };
  };
  const inWords = nm => (nm >= 1e4 ? nm.toExponential(2) : nm < 1 ? nm.toFixed(3) : nm.toFixed(1));
  T.metres = async () => quietly(async () => {
    const want = { 'walking, for each second': [1.5, 0.01], 'the reach of the grip': [0.15, 0.006], 'the ring where a jump may land': [4, 0.05], 'the panel when he calls it': [0.873, 0.01], 'the near plane': [0.05, 1e-6], 'the far plane': [60, 0.01] }, out = []; let ok = true;
    await goTo('surface'); const big = await measure(); await goTo('human'); const little = await measure(); await goTo('surface');
    for (const [k, [m, err]] of Object.entries(want)) { const a = big.m[k], b = little.m[k], x = b / little.per / (a / big.per), good = Math.abs(a - m) <= err && Math.abs(b - m) <= err && Math.abs(x / MAG - 1) < 0.03; ok &&= good; out.push(`${k}: ${a.toFixed(2)} m at the surface, ${inWords(a / big.per / 10)} nm, and ${b.toFixed(2)} m at human size, ${inWords(b / little.per / 10)} nm${good ? '' : ' WRONG'}`); }
    return [ok, `${out.join('; ')}. In the molecular world every one of them is 300 million times apart`];
  });

  // Down from six places in the room, looking somewhere else each time
  T.places = async () => quietly(async () => {
    const r = R(), out = []; let ok = true;
    for (const [name, x, z, yaw, pitch] of [['beside the middle, looking at the ceiling', 1.2, 0.5, 0.6, 0.6], ['with the tablet before his nose', 0.05, -0.45, 0, -0.9], ['behind the tablet, looking away from it', -0.5, -2.6, 0.4, 0], ['at the far right, level with the tablet', 2.7, -0.9, 1.2, -0.3], ['a little to the left of it, close', -0.5, -0.5, -0.7, -0.4], ['at the far end of the room', 0.4, 3.2, 0, -0.1]]) {
      const bad = [], must = (good, text) => { if (!good) bad.push(text); }; await goTo('human'); await noPanels(); look(D.V(x, 1.65, z), yaw, pitch); await rest(); const h0 = r.head.position.clone(), dx = h0.x - AT().x, dz = h0.z - AT().z, d = Math.hypot(dx, dz), from = Math.atan2(dx, dz), f = await ride(), h1 = r.head.position.clone(), turn = turnNow();
      must(fine(f), `the move: ${why(f)}`); must(right6(f.per, S), 'the size'); let off = 0; for (const c of solidNow()) for (let t = 0; t < mol.length; t += 5) off = Math.max(off, drawnAtom(c.L, c.w, t).distanceTo(c.room[t])); must(off < 1e-6, `atoms ${mm(off, 4)} off`); must(Math.max(...f.F.map(k => k.face.distanceTo(AT()))) < 1e-5, 'the point on the tablet moved');
      // he is moved only if he would stand in the solid or too close to it, straight away from it, and never lifted. The surface comes up turned to him if he is not before it
      const slid = Math.hypot(h1.x - h0.x, h1.z - h0.z), d1 = Math.hypot(h1.x - AT().x, h1.z - AT().z), side = Math.atan2(h1.x - AT().x, h1.z - AT().z) - turn, facing = Math.abs(wrap(side)); must(Math.abs(d1 - Math.max(d, 1.5)) < 0.002 && Math.abs(slid - Math.max(0, 1.5 - d)) < 0.002 && Math.abs(h1.y - h0.y) < 1e-6, `moved ${slid.toFixed(3)} m, to ${d1.toFixed(3)} m`); must(facing < 0.61, `he stands ${deg(facing).toFixed(0)}° from straight before it`); must(Math.abs(wrap(turn - (Math.abs(from) > 0.6 ? from : 0))) < 1e-6, `turned by ${deg(turn).toFixed(0)}°`);
      let near = 99; for (const c of solidNow()) c.room.forEach((p, t) => { near = Math.min(near, p.distanceTo(h1) - mol[t].r * S); }); for (const m of r.loose.live) near = Math.min(near, D.world(m.group).distanceTo(h1) - 0.24); must(near > 0.2, `an atom ${near.toFixed(2)} m before his eyes`);
      // names, in the surface as it is turned now
      look(h1, Math.atan2(h1.x - AT().x, h1.z - AT().z), -0.1); await rest(); await noPanels(); let right = 0, tried = 0; const other = []; for (let i = 0; i < 40 && tried < 20; i++) { const hand = both[i % 2], kind = i % 4 === 0 ? 'molecule' : 'surface', a = findAim(hand, kind); if (!a) continue; await aim(hand, a.at); const e = expected(hand), h = D.slot(hand).hit; if (e.vague || !inSight(e.point)) continue; tried++; if (h?.spec.kind === e.kind && r.name.visible && r.name.key === WORDS[e.kind] + '|' && h.point.distanceTo(e.point) < 5e-4) right++; else other.push(`${e.kind} gave ${h?.spec.kind} ${r.name.key}`); } must(tried >= 15 && right === tried, `${right} of ${tried} names ${other.slice(0, 2).join(', ')}`);
      // one of them in the hand, and it drifts on. The stick stops before the surface here as well
      const one = await takeOne('right'); await letGo(); const on = one && await drifts(one.m, 72 * 2); must(on && on.far > 0.03 && on.still < 0.25, 'a molecule could not be taken and let go'); look(h1, turn, 0); await rest(); let k = 0; while (k++ < 220) await D.stick('left', 0, -1, 1); await D.stick('left', 0, 0, 2); const wall = toSurface(r.head.position).z - faceZ(); must(Math.abs(wall - 0.5) < 0.03, `the stick stops ${wall.toFixed(2)} m from the surface`);
      T.blind(false); const place = await T.place(); T.blind(true); must(place[0], place[1]); await rest(); ok &&= !bad.length; out.push(`${name}: ${f.seconds.toFixed(2)} s, ${slid > 0.001 ? `moved back ${slid.toFixed(2)} m` : 'he stays where he is'}, the surface ${Math.abs(turn) < 1e-9 ? 'comes up as it was built' : `comes up turned by ${deg(turn).toFixed(0)}° towards him`}, nearest atom ${near.toFixed(2)} m, ${right} of ${tried} names right${bad.length ? ' WRONG: ' + bad.join(', ') : ''}`);
    }
    await goTo('human'); await goTo('surface'); const plain = Math.abs(turnNow()) < 1e-9; if (!plain) out.push('WRONG: from the middle it does not come up as it was built again'); return [ok && plain, out.join('; ')];
  });

  // What happens to what he holds, to an open note and to the ticks
  T.holding = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), t0 = boxes();
    // the tablet in the right hand, the left hand presses. It is back on its stand when he comes up again, also if he pressed while it was still on its way home
    await goTo('human'); await noPanels(); await panel(); await aim('right', faceAt(0.01, 0.02)); await D.step(1); await D.grip('right', true); await D.step(20); const had = held5('right') === r.tablet; let f = await ride(['left']); let free = both.every(s => !held5(s)); await D.grip('right', false); await middle(); let g = await ride(); await D.step(3); say(had && free && fine(f) && fine(g) && atHome() < 1e-6, `the tablet in his hand when the move starts: it leaves the hand, and stands on its stand when he comes up again, ${mm(atHome(), 4)} off`);
    await middle(-0.3); await aim('right', faceAt(0.01, 0.02)); await D.step(1); await D.grip('right', true); await D.step(20); await D.grip('right', false); await D.step(4); const flying = atHome() > 0.05; f = await ride(['left']); say(flying && fine(f) && Math.max(...f.F.map(k => k.per)) > 0.029, 'let go just before the move, it flies home and the move goes on');
    // a molecule in the left hand, the right hand presses
    await before5(0, 1.5); const { m, g: q } = await takeOne('left'); f = await ride(['right']); free = !held5('left'); const size = m.group.getWorldScale(D.V()).x; await D.grip('left', false); const hidden = !seenNow(m.group); g = await ride(); say(q.took && free && fine(f) && fine(g) && hidden && r.solid.front === 0 && !r.loose.held(m), `a molecule in his hand when he goes up: it leaves the hand and stays in its own world, and is not seen or held at human size`); void size;
    // an open note is closed by the move
    await before5(0.1, 1.45); await aimKind('right', 'surface'); await press('right'); const note = r.note.visible; f = await ride(['left']); say(note && !r.note.visible && fine(f), 'an open note is closed by the move'); await goTo('surface');
    say(t0.every(k => boxes().includes(k)), `every tick of the device check is still there, ${boxes().length} of 8`); return [say.ok, out.join('; ')];
  });

  // While a move is on, the hands do nothing: no second move, no grip, no panel, no walking, no name
  T.hands = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; await goTo('surface');
    for (const dir of ['up', 'down']) {
      await noPanels(); await panel(); let took = 0, named = 0, moved = 0, lasers = 0, hits = 0, lastH = null; const from = r.travel.stop.key, count = () => (r.check.all.find(b => b.id === 'travel').count || 0), seen = r.check.visible; await push('travel'); const n = count(); let i = 0;
      while (r.travel.moving && i++ < 400) {
        if (i % 40 === 5) { D.place('right', D.rest('right'), D.centre(r.check, r.check.all[0])); await D.step(); xr.controllers.right.updateButtonValue('trigger', 1); } if (i % 40 === 15) xr.controllers.right.updateButtonValue('trigger', 0);
        if (i % 40 === 20) { const at = dir === 'up' && r.loose.live[0] ? D.world(r.loose.live[0].group) : D.world(r.tablet); D.place('left', at.clone().add(D.V(0, 0.03, 0.05)), at); await D.step(); xr.controllers.left.updateButtonValue('squeeze', 1); } if (i % 40 === 32) xr.controllers.left.updateButtonValue('squeeze', 0);
        if (i === 60) xr.controllers.left.updateButtonValue('x-button', 1); if (i === 64) xr.controllers.left.updateButtonValue('x-button', 0); if (i > 30 && i < 120) xr.controllers.left.updateAxes('thumbstick', 0, -1); else xr.controllers.left.updateAxes('thumbstick', 0, 0); const h0 = r.head.position.clone(), t0 = r.travel.t;
        await D.step(); if (!r.travel.moving) break; if (both.some(s => held5(s))) took++; if (seenNow(r.name.mesh)) named++; if (t0 > 0.45) moved = Math.max(moved, r.head.position.distanceTo(h0)); if (r.input.slots.some(s => s.laser.visible)) lasers++; if (r.input.slots.some(s => s.hit)) hits++; void lastH;
      }
      for (const s of both) { xr.controllers[s].updateButtonValue('trigger', 0); xr.controllers[s].updateButtonValue('squeeze', 0); xr.controllers[s].updateAxes('thumbstick', 0, 0); } await D.step(3); const good = i > 100 && took === 0 && named === 0 && moved < 1e-6 && lasers === 0 && hits === 0 && count() === n && r.check.visible === seen && r.travel.stop.key !== from; ok &&= good; await letGo(); await rest(); const ray = r.input.slots.every(s => s.laser.visible); ok &&= ray;
      out.push(`on the way ${dir}: triggers, grips, X and the stick were used for ${i} frames: taken ${took}, named ${named}, walked ${moved.toFixed(3)} m, a laser in ${lasers}, the move ${count() === n ? 'went on to its end' : 'WAS STARTED AGAIN'}, afterwards the lasers are ${ray ? 'back' : 'STILL GONE'}${good ? '' : ' WRONG'}`);
    }
    await goTo('surface'); return [ok, out.join('; ')];
  });

  // The panels after a move: called to bad places at human size, where the solid will be, or before the surface
  T.aside = async () => quietly(async () => {
    const r = R(), out = []; let ok = true, moved = 0;
    for (const [name, x, z, yaw, then, both5] of [['called behind the tablet', 0.9, -0.9, 0.5, [0.2, 0.4, 0]], ['called where the solid will be', -0.3, -0.6, 0.3, [0, 0.2, 0]], ['called between him and the tablet', 0, 1.0, 0.8, [0, 0.9, 0]], ['both panels called there', 0.2, -0.7, 0.4, [-0.2, 0.5, 0.1], true]]) {
      await goTo('human'); await noPanels(); look(D.V(x, 1.65, z), yaw, -0.1); await rest(); await panel(); if (both5) { await D.tap('left', 'y-button'); await D.step(3); } look(D.V(then[0], 1.65, then[1]), then[2], -0.1); await rest(); const was5 = r.check.object.position.clone();
      const b = r.check.all.find(k => k.id === 'travel'); let hit = false; for (const side of both) for (const up of [0, 0.3, 0.5]) { if (hit) break; D.place(side, D.rest(side).add(D.V(0, up, 0)), D.centre(r.check, b)); await D.step(2); hit = D.slot(side).hit?.object === r.check.object; if (hit) await press(side); D.place(side, D.rest(side), D.rest(side).add(down())); }      // pressed from where the panel is, without calling it again
      if (!hit) await push('travel'); await D.until(() => !r.travel.moving, 400); await rest(); if (r.check.object.position.distanceTo(was5) > 0.05) moved++; for (const p of [r.check, r.diagnostics]) if (seenNow(p.object)) { const f = freePanel(p); ok &&= f.ok; out.push(`${name}: the ${p.name} is ${f.ok ? `free, ${f.deep.toFixed(2)} m before the surface` : `IN THE WAY ${JSON.stringify(f)}`}`); }
      const q = await push('real'); ok &&= q && r.note.visible; await push('real'); await shutNote(); await noPanels();
    }
    await panel(); return [ok && moved >= 2, `${out.join('; ')}; the check panel was put aside ${moved} times, and its buttons work afterwards`];
  });

  // Three texts at most, with the wrist bar and the narration among them, on the way too
  T.three = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await goTo('surface'); await noPanels(); await panel(); await D.tap('left', 'y-button'); await middle(-0.35); let most = 0, both2 = 0; wristUp(1, [-1, -0.35, 0.15], [-0.08, -0.14, -0.36]); await D.step(14);
    const f = await ride(['right'], () => { const t = texts(); most = Math.max(most, t.length); if (t.includes('wrist') && t.includes('narration')) both2++; }); most = Math.max(most, ...f.all.map(k => k.texts)); say(fine(f) && most <= 3 && both2 > 100, `with everything open that can be open, on the way the wrist bar and the narration are both there in ${both2} frames, never more than ${most} texts`);
    let n = 0; while (seenNow(r.line.object) && n < 400) { await D.step(); n++; } const stays = n / 72; say(stays > 1.5 && stays < 4 && r.line.text === 'Human size. The molecular world is at its true size, magnification 1.', `the line of the way back is "${r.line.text}" and stays ${stays.toFixed(1)} s after the move`); await noPanels(); await panel(); await middle();
    await ride(); await before5(0, 1.5); const there = seenNow(r.line.object); await aimKind('left', 'surface'); await press('left'); say(there && r.note.visible && !r.line.visible, 'a note opened after a move takes the place of the narration'); await shutNote();
    await goTo('human'); await middle(); await ride(); const on = seenNow(r.line.object); await D.step(30); say(on && W.lineWay === 0 && W.lineRay === 0, `after a move the line has never stood between his eyes or a hand and what he came to look at, in ${W.lineOn} frames`); await goTo('surface'); await noPanels(); await panel(); return [say.ok, out.join('; ')];
  });

  // ================ what the drawing costs ================
  // Counted as in cost.js, with one thing more: the first pass of the molecules that have come off writes no colour and only says how far off they are, so it is counted
  // with the tunnel, among the runs that cost next to nothing
  const counted = () => { const r = R(), put = []; r.scene.traverse(o => { const m = o.material; if (o.isMesh && m?.isShaderMaterial && m.colorWrite === false && !/vDark/.test(m.fragmentShader)) { put.push([m, m.fragmentShader]); m.fragmentShader += '\n// counted like the tunnel: vDark'; } }); try { return COST(r); } finally { for (const [m, s] of put) m.fragmentShader = s; } };
  const mostInFlight = async () => waitFor(() => R().loose.live.length === MOST && R().loose.live.every(m => m.state !== 'fading'), 72 * 60 * 20);
  T.cost = async () => quietly(async () => {
    const r = R(), out = [], was5 = T.now; let most = 0, tris = 0, calls = 0, dull = 0, name = '', flight = 0; await goTo('surface'); const take5 = async (n, limit = 12) => { T.blind(false); await D.step(2); const c = counted(); T.blind(true); const all = c.atoms + c.rest; if (all > most) { most = all; name = n; } tris = Math.max(tris, c.triangles); calls = Math.max(calls, c.calls); dull = Math.max(dull, c.plain); flight = Math.max(flight, r.loose.live.length); out.push(`${n}, ${r.loose.live.length} in flight: ${c.atoms.toFixed(1)} + ${c.rest.toFixed(1)}, and ${c.plain.toFixed(1)} that only measure`); return all < limit; };
    let ok = true; await panel(); await before5(0, 1.5, 0, -0.1); ok &&= await take5('as he arrives'); for (const [n, x, far, yaw, pitch] of [['straight before it', 0, 1.5, 0, -0.05], ['from the left', -1.3, 1.0, -0.75, -0.1], ['as near as the stick goes', 0.1, 0.5 + faceZ(), 0, -0.15], ['from the far right, along it', 1.6, 0.7, 1.0, -0.1]]) { await before5(x, far, yaw, pitch); if (!await mostInFlight()) { ok = false; out.push(`WRONG: never ${MOST} in flight ${n}`); continue; } ok &&= await take5(n); }
    await before5(0, 1.5); await takeOne('right'); for (let i = 0; i < 20; i++) { const e = r.head.position, t = turnNow() + r.head.yaw - turnNow(), f = D.V(-Math.sin(t), 0, -Math.cos(t)), p = e.clone().addScaledVector(f, 0.08).add(D.V(0, -0.02, 0)); D.place('right', p, p.clone().add(f)); await D.step(); } ok &&= await take5('with one of them 0.3 m before the eyes', 16); await letGo(); T.now = was5; T.total = { most, tris, calls, dull, flight };
    return [ok && flight === MOST && tris < 700000 && calls < 110, `million shader runs in one frame, both eyes, atoms and the rest. ${out.join('; ')}. The most is ${most.toFixed(1)}, ${name}; at most ${Math.round(tris / 1000)} thousand triangles and ${calls} draw calls. The limits of this test are 12, and 16 with a molecule before the eyes; R7.0 measured 10.7, 644 thousand and 94`];
  });
  T.costMove = async () => quietly(async () => {
    const r = R(), out = []; let most = 0, tris = 0, dull = 0; const was5 = T.now; await goTo('human'); await rest(); T.blind(false); await D.step(2); const h = counted(); T.blind(true); out.push(`human size ${(h.atoms + h.rest).toFixed(1)}`);
    for (const dir of ['down', 'up']) { await middle(-0.2); await push('travel'); const at = []; for (const t of [0.1, 0.25, 0.35, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97]) { await D.until(() => r.travel.t >= t || !r.travel.moving, 300); T.blind(false); await D.step(1); const c = counted(); T.blind(true); const all = c.atoms + c.rest; most = Math.max(most, all); dull = Math.max(dull, c.plain); tris = Math.max(tris, c.triangles); at.push(all.toFixed(1)); } await D.until(() => !r.travel.moving, 300); out.push(`${dir} ${at.join(' ')}`); }
    await goTo('surface'); T.now = was5; T.ride5 = { small: h.atoms + h.rest, most, dull, tris }; return [most < 12 && dull < 7 && tris < 700000, `million shader runs in one frame: ${out.join('; ')}; the most on the way is ${most.toFixed(1)}, the limit of this test is 12, and up to ${dull.toFixed(1)} more that only fill in one colour or measure; at most ${Math.round(tris / 1000)} thousand triangles`];
  });

  // ================ what was watched on every frame, and coming and going ================
  T.always = async () => [W.texts <= 3 && W.askew === 0 && W.numbers === 0 && W.told > 60 && W.lineWay === 0 && W.lineRay === 0 && W.list === 0 && W.early === 0 && W.twice === 0 && W.leapt === 0 && W.still === 0 && W.resized === 0 && W.off === 0 && W.close > 0.3 && W.low > 0.1 && W.inside > 0.03,
    `over all ${W.frames} frames of this run: at most ${W.texts} texts; ${W.rides} moves, his height or his turn changed by one of them in ${W.askew} frames; the wrist bar was read in ${W.told} frames and was wrong in ${W.numbers}; the narration stood in a way in ${W.lineWay + W.lineRay} of ${W.lineOn} frames after a move; of the molecules that have come off never more than ${W.most} at one time, one that could be taken too early in ${W.early} frames, wrong in the list in ${W.list}, drawn twice or not at all in ${W.twice}, larger or smaller in a hand in ${W.resized} of ${W.held}, a leap in ${W.leapt} and standing still in ${W.still} of ${W.flying}; the fastest went ${W.fast.toFixed(2)} m/s, their middles never nearer to his eyes than ${W.close.toFixed(2)} m, to the floor than ${W.low.toFixed(2)} m and to the surface than ${W.inside.toFixed(2)} m ${W.where.length ? JSON.stringify(W.where.slice(0, 3)) : ''}`];

  // in again after he has left: everything is where it belongs, and the two scales work as before
  T.returned = async () => { const r = R(), out = [], say = says(out); await rest(); say(r.travel.here('human') && right6(perAngstrom(), TRUE_SIZE) && atHome() < 1e-6 && seenNow(r.tablet) && !Object.values(SCENERY()).some(seenNow) && both.every(s => !held5(s)), 'he left VR and came back: he starts at human size with the tablet on its stand'); let named = 0; for (const side of both) { await aim(side, faceAt(0.02, 0.02)); await D.step(1); if (r.name.visible && r.name.key === 'Tablet|') named++; } say(named === 2, 'it is named with both hands'); const f = await ride(); say(fine(f) && right6(f.per, S), `the move takes ${f.seconds.toFixed(2)} s${fine(f) ? '' : why(f)}`); await middle(); const one = await takeOne('right'); await letGo(); const d = one && await drifts(one.m, 72 * 2); say(d && d.far > 0.03, 'a molecule can be taken and drifts on'); return [say.ok, out.join('; ')]; };
  T.halfway = async () => { await goTo('surface'); await goTo('human'); await push('travel'); await D.until(() => R().travel.t > 0.55, 300); return R().travel.moving; };
  T.afterHalf = async () => { const r = R(), ok = r.travel.here('human') && !r.travel.moving && right6(perAngstrom(), TRUE_SIZE) && !Object.values(SCENERY()).some(seenNow) && seenNow(r.tablet) && atHome() < 1e-6 && !seenNow(r.tunnel.object) && !seenNow(r.line.object); await rest(); const f = await ride(); return [ok && fine(f) && right6(f.per, S), `he left VR in the middle of a move and came back: ${ok ? 'he starts at human size, nothing of the move is left over' : 'SOMETHING IS LEFT OVER'}, and the next move takes ${f.seconds.toFixed(2)} s`]; };
  T.leavingWith = async what => { if (what === 'tablet') { await goTo('human'); await aim('right', faceAt(0.01, 0.02)); await D.step(1); await D.grip('right', true); await D.step(20); return held5('right') === R().tablet; } await goTo('surface'); await before5(0, 1.5); return !!await takeOne('right'); };
  T.afterHeld = async () => { const r = R(), free = both.every(s => !held5(s)), home = atHome() < 1e-6, list = r.loose.all.every(m => r.INTERACTIVE.filter(o => o === m.group).length === (['leaving', 'free'].includes(m.state) ? 1 : 0) && m.group.parent === r.bath); await rest(); const f = await ride(); await middle(); let n = r.loose.live.length, shape = 0; for (const m of r.loose.live) { const p = sent(m); for (let i = 1; i < mol.length; i++) shape = Math.max(shape, Math.abs(p[i].distanceTo(p[0]) - S * Math.hypot(mol[i].x - mol[0].x, mol[i].y - mol[0].y, mol[i].z - mol[0].z))); } await goTo('human'); return [free && home && list && fine(f) && n >= 3 && n <= MOST && shape < 1e-6, `nothing is in his hands, the tablet stands on its stand, ${n} molecules have come off at the surface and each of them is whole`]; };
})();
