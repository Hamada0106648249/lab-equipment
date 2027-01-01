// Checks for the wall of the gut. They move the emulated controllers and headset and press buttons, and they never call the page's methods.
// They judge with their own arithmetic, from data/bisoprolol.pdb, data/lipid.json and data/pocket.json, read again here.
//
// The 48 checks of R8.0 are here under the names they had, turned from the tablet and its surface to the wall. The helpers and the checks
// that did not have to change are those of suite_r8.js, word for word. What is new comes from the brief of this page: the bilayer against
// the measured numbers, every molecule in every state against its file, one crossing as one path, pushed through by hand and let go on
// either side, left part way, no way round the cut, the count in flight, the wrist bar during the move, and the cost with the most in the wall.
//
// From the page comes only what cannot be known otherwise: which lipid stands where and which way it is turned, how far it stands aside
// now, how finely a piece of the wall is drawn, and where the page says each molecule is. Where every atom has to be from that is worked out here.
(() => {
  const T = window.TR = {}, both = ['left', 'right'], R = () => window.R10;
  const S = 0.030, MAG = 3e8, MOST = 12, TRUE_SIZE = 1e-10, RADIUS = { C: 1.70, N: 1.55, O: 1.52, P: 1.80 };      // written here a second time on purpose
  // the wall: angstrom from its middle to a face, and from the point he goes down to up to the middle of its height; radians that it is turned; metres: how thick it is at full
  // size, how near the stick brings him, how far he stands from its corner at least, how high and how deep the sheet is at human size
  const HALF = 26.6, RISE = 30, PHI = 0.498, WIDE = 2 * HALF * S, CLOSEST = 0.45, ROOM = 1.4, SHEET = { high: 2.05, deep: 1.5 };
  const WORDS = { wall: 'Gut wall', head: 'Headgroup', tails: 'Tails', molecule: 'Bisoprolol', gut: 'Gut side', blood: 'Blood side' }, OF_WALL = ['wall', 'head', 'tails'];
  const box = key => !!R().check.done.get(key), boxes = () => R().check.boxes.filter(b => b.done).map(b => b.key), plus = (had, key) => R().check.boxes.map(b => b.key).filter(k => k === key || had.split(',').includes(k)).join();      // plus: the same boxes, and one more
  const press = async side => { await D.trigger(side, true); await D.trigger(side, false); };
  const down = () => D.V(0, -1, 0.2), rest = async () => { for (const s of both) D.place(s, D.rest(s), D.rest(s).add(down())); await D.step(3); };
  const other = side => (side === 'left' ? 'right' : 'left'), deg = a => a * 180 / Math.PI;
  const UPRIGHT = () => D.V(0, 1, 0);

  // ---- the files, read again by the test
  let mol = null, lipid = null, measured = null;                   // the atoms of one molecule about their own middle; the shapes of a lipid; the membrane as it was measured
  T.load = async (pdb, shapes, pocket) => {
    const A = pdb.split('\n').filter(l => l.startsWith('HETATM')).map(l => ({ x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), e: l.slice(76, 78).trim()[0], name: l.slice(12, 16).trim() }));
    const m = ['x', 'y', 'z'].map(k => A.reduce((s, a) => s + a[k], 0) / A.length);
    mol = A.map(a => ({ ...a, x: a.x - m[0], y: a.y - m[1], z: a.z - m[2], r: RADIUS[a.e] })); lipid = JSON.parse(shapes); measured = JSON.parse(pocket).membrane;
    return `${mol.length} atoms in the file of the molecule, ${lipid.shapes.length} shapes of a lipid with ${lipid.atoms.length} atoms, and a membrane measured to be ${measured.headToHead} Å from phosphate to phosphate with a belt of ${measured.belt} Å`;
  };

  // ---- where things are, by the test's own account. AT is the point that he goes down to, on the corner of the wall. The frame of the wall, in metres: x across it,
  // 0 on the gut side and WIDE on the blood side; y up; z out of the cut, towards him
  const AT = () => R().AT.clone(), turnNow = () => { const v = D.V(0, 0, 1).transformDirection(R().molecules.matrixWorld); return Math.atan2(v.x, v.z); };
  const turnedBy = (v, t) => v.applyAxisAngle(UPRIGHT(), t);
  const toRoom = (x, y, z, t = turnNow()) => turnedBy(D.V(x, y, z), t + PHI).add(AT()), toWall = (at, t = turnNow()) => turnedBy(at.clone().sub(AT()), -t - PHI);
  // metres from a place in the room to the wall, which goes on upwards, downwards and into the depth: less than 0 inside it
  const outside = at => { const w = toWall(at), dx = Math.max(-w.x, w.x - WIDE); return dx > 0 && w.z > 0 ? Math.hypot(dx, w.z) : Math.max(dx, w.z); };

  // ---- every lipid of the wall, worked out again: its shape from the file, its place and its turn from the page. In angstrom, in the frame of the wall. Far off several atoms
  // are drawn as one ball: which ones, and how large it is, is written here a second time
  const GROUPS = [['CN1', 'CN2', 'CN3', 'N'], ['CA', 'CB'], ['P', 'OG', 'OC', 'O1P', 'O2P'], ['G3', 'G2', 'G1'], ['O2', 'B1', 'OB'], ['O1', 'A1', 'OA'], ...['A', 'B'].flatMap(t => [2, 5, 8, 11, 14].map(i => [t + i, t + (i + 1), t + (i + 2)])), ['B17', 'B18']], BALL = { choline: 2.45, phosphate: 2.6, link: 2.15, tail: 2.2 };
  let sheet = null;
  const lipids = () => (sheet ||= R().wall.sheet.lipids.map(l => {
    const q = lipid.shapes[l.shape], c = Math.cos(l.turn), n = Math.sin(l.turn), own = lipid.atoms.map(([name, e, part], i) => { const x = q[3 * i], y = l.leaf * q[3 * i + 1]; return { name, e, part, r: RADIUS[e], x: HALF - l.leaf * q[3 * i + 2], y: RISE + l.x + c * x - n * y, z: -(l.y + n * x + c * y) }; });
    const by = new Map(own.map(a => [a.name, a])), beads = GROUPS.map(g => { const k = g.map(w => by.get(w)), mean = w => k.reduce((t, a) => t + a[w], 0) / k.length; return { name: g[0], part: k[0].part, r: BALL[k[0].part], x: mean('x'), y: mean('y'), z: mean('z') }; });
    const mid = k => (Math.max(...own.map(a => a[k])) + Math.min(...own.map(a => a[k]))) / 2, o = { x: mid('x'), y: mid('y'), z: mid('z') };
    return { id: l.id, row: l.row, col: l.col, leaf: l.leaf, own, beads, heads: own.filter(a => a.part === 'choline' || a.part === 'phosphate' || a.name === 'G3'), two: [beads[0], beads[2]], ...o, reach: Math.max(...own.map(a => Math.hypot(a.x - o.x, a.y - o.y, a.z - o.z))) + 2.7 };
  }));
  const WHOLE = 3, aside = L => { const A = R().wall.aside; return [A[L.id * 4], A[L.id * 4 + 1]]; };      // the first three rows behind the cut are whole lipids. How far this one stands aside now, in angstrom: upwards, and into the depth
  const levelOf = L => R().wall.sheet.pieces[Math.floor(L.col / 4)].level, eyesX = () => HALF - toWall(R().head.position).x / S;      // how finely its piece is drawn: 0, 1 or 2; his eyes, in angstrom from the middle of the wall towards the gut
  const facing = leaf => (leaf > 0 ? eyesX() > measured.headToHead / 2 - 3 : eyesX() < 3 - measured.headToHead / 2);      // is this face of the wall towards him?
  // the balls that are drawn for this lipid now, or none
  const drawnOf = L => { if (L.row < WHOLE) { const k = levelOf(L); return k === 0 || (k === 1 && L.row < WHOLE - 1) ? L.own : L.beads; } return facing(L.leaf) ? (R().wall.aside[L.id * 4 + 3] > 0.5 ? L.heads : L.two) : null; };
  const partOf = a => (a.part === 'tail' ? 'tails' : a.part === 'link' ? 'wall' : 'head'), ballRoom = (L, a) => { const [u, v] = aside(L); return toRoom(a.x * S, (a.y + u) * S, (a.z - v) * S); };
  // where the lipids themselves end: further up and further back the wall goes on as a picture of them. In metres, in the frame of the wall
  const REAL = () => { const w = R().wall.sheet; return { low: (RISE - w.half + 5) * S, high: (RISE + w.half - 5) * S, deep: (w.deep - 7) * S }; }, TOPMOST = 5.7, DEEPEST = 9;
  // the free molecules: each atom of the file, carried by the matrix that the page has for it
  const LISTED = ['gut', 'cross', 'blood'], alive = () => R().loose.all.filter(m => LISTED.includes(m.state)), atomsOf = m => { m.group.updateWorldMatrix(true, false); return mol.map(a => D.V(a.x, a.y, a.z).applyMatrix4(m.group.matrixWorld)); };
  const midOf = m => toWall(D.world(m.group));                     // its middle, in metres in the frame of the wall
  // the first thing that a line meets: an atom of the wall or of a free molecule, the dark board under the heads, the wall further off, the floor, or the fluid far off on one of
  // the two sides. vague: so near to where one thing ends and another one begins that a hair decides
  function first(from, at, skip = null, only = null) {
    const d = at.clone().sub(from).normalize(), o = toWall(from).divideScalar(S), g = turnedBy(d.clone(), -turnNow() - PHI); let near = Infinity, best = null, vague = false;
    const ball = (px, py, pz, r, what) => { const t = px * g.x + py * g.y + pz * g.z; if (t < 0) return; const off2 = px * px + py * py + pz * pz - t * t; if (off2 > r * r) return; const hit = t - Math.sqrt(r * r - off2); if (hit > 0 && hit < near) { near = hit; best = what; } };
    for (const L of lipids()) { const [u, v] = aside(L), x = L.x - o.x, y = L.y + u - o.y, z = L.z - v - o.z, t = x * g.x + y * g.y + z * g.z; if (t < -L.reach || x * x + y * y + z * z - t * t > L.reach * L.reach) continue; const list = drawnOf(L); if (list) for (const a of list) ball(a.x - o.x, a.y + u - o.y, a.z - v - o.z, a.r, { kind: partOf(a), L, a }); }
    for (const m of alive()) { if (m === skip) continue; const c = midOf(m).divideScalar(S).sub(o), t = c.dot(g); if (c.lengthSq() - t * t > 130) continue; atomsOf(m).forEach((p, k) => { const w = toWall(p).divideScalar(S); ball(w.x - o.x, w.y - o.y, w.z - o.z, mol[k].r, { kind: 'molecule', m, t: k }); }); }
    if (only) return best && { ...best, distance: near * S, point: from.clone().addScaledVector(d, near * S) };
    const w = R().wall.sheet, plane = (t, good, what) => { if (t > 0 && t < near && good(o.x + g.x * t, o.y + g.y * t, o.z + g.z * t)) { near = t; best = what; } }, board = { kind: 'wall', board: true }, far = { kind: 'wall', far: true };
    const top = measured.headToHead / 2 - 1.5, begins = w.slab.geometry.boundingBox.min.y, high = y => Math.abs(y - RISE) < w.half, deep = z => z < -begins && z > -w.deep;
    if (g.x > 0 && facing(1)) plane((HALF - top - 0.06 - o.x) / g.x, (x, y, z) => high(y) && deep(z), board); if (g.x < 0 && facing(-1)) plane((HALF + top + 0.06 - o.x) / g.x, (x, y, z) => high(y) && deep(z), board); if (g.z < 0 && w.slab.visible) plane((-begins - o.z) / g.z, (x, y) => high(y) && Math.abs(x - HALF) < top, board);
    const E = REAL(), real = (y, z) => y * S > E.low && y * S < E.high && -z * S < E.deep, on = (y, z) => y * S < TOPMOST && z <= 0 && -z * S < DEEPEST && !real(y, z);
    if (g.x > 0 && o.x < 0) plane(-o.x / g.x, (x, y, z) => on(y, z), far); if (g.x < 0 && o.x > 2 * HALF) plane((2 * HALF - o.x) / g.x, (x, y, z) => on(y, z), far); if (g.z < 0 && o.z > 0) plane(-o.z / g.z, (x, y) => on(y, 0) && x > 0 && x < 2 * HALF, far);
    near *= S; const fl = -from.y / d.y; if (fl > 0 && fl < near) { near = fl; best = { kind: 'floor' }; }
    const b = from.dot(d), h = Math.sqrt(b * b - from.lengthSq() + 5.2 * 5.2) - b; if (h < near) { near = h; const x = toWall(from.clone().addScaledVector(d, h)).x - WIDE / 2; best = { kind: x < 0 ? 'gut' : 'blood' }; vague ||= Math.abs(x) < 0.02; }
    return best && { ...best, vague, distance: near, point: from.clone().addScaledVector(d, near) };
  }
  const handOf = side => { const c = D.slot(side).controller; c.updateWorldMatrix(true, false); return D.V().setFromMatrixPosition(c.matrixWorld); }, aimOf = side => D.V(0, 0, -1).transformDirection(D.slot(side).controller.matrixWorld);
  const expected = side => first(handOf(side), handOf(side).add(aimOf(side)), R().loose.all.find(m => both.some(s => D.slot(s).holding === m.group)) || null);

  // ---- what is measured from the picture of the lipids themselves: how many metres one angstrom is now. The two atoms of one lipid that are furthest apart, as far apart as
  // they are drawn, against their distance in the file
  const pairs = new WeakMap();
  const pairOf = g => { let p = pairs.get(g); if (p) return p; const W5 = g.getAttribute('iWhole'), P = g.getAttribute('iPos'), id = W5.getX(0), all = []; for (let i = 0; i < W5.count; i++) if (W5.getX(i) === id) all.push(i); const own = lipids().find(l => l.id === id).own; let most = 0, want = 0; p = {}; for (const i of all) for (const j of all) { const d = Math.hypot(P.getX(i) - P.getX(j), P.getY(i) - P.getY(j), P.getZ(i) - P.getZ(j)); if (d > most) { most = d; p.a = i; p.b = j; } } for (const a of own) for (const b of own) want = Math.max(want, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); p.want = want; pairs.set(g, p); return p; };
  const drawnAt = (mesh, i) => { const P = mesh.geometry.getAttribute('iPos'); return D.V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(mesh.matrixWorld); };
  const perAngstrom = () => { const mesh = R().wall.sheet.pieces[2].atoms, p = pairOf(mesh.geometry); mesh.updateWorldMatrix(true, false); return drawnAt(mesh, p.a).distanceTo(drawnAt(mesh, p.b)) / p.want; };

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
  // what he came to look at: the sheet near its edge, or the middle of the cut. At human size the sheet has a turn of its own
  const onSheet = (y, z, x = 0) => R().wallAt.localToWorld(D.V(x, y, z)), target = () => (R().travel.stop.key === 'human' ? onSheet(0.1, -0.4) : toRoom(WIDE / 2, 0.08, 0.1));

  // ================ watched on every frame of the whole run, whatever the test is doing at that moment ================
  const W = T.watched = { frames: 0, texts: 0, rides: 0, askew: 0, told: 0, numbers: 0, lineOn: 0, lineWay: 0, lineRay: 0, most: 0, off: 0, list: 0, early: 0, still: 0, leapt: 0, step: 0, close: 99, low: 99, near: 99, fast: 0, held: 0, resized: 0, flying: 0, round: 0, born: 0, tugged: 0, longest: 0, many: 0, through: 0, least: 99, slowest: 0, where: [] };
  const tape = { on: false, frames: [] }; let rigWas = null, movingWas = false; const was = new Map();
  const remark = (...a) => { if (W.where.length < 6) W.where.push([T.now, ...a]); };
  function watchScale() {
    const r = R(), on = r.travel.moving, now = performance.now(), g = r.rig, before = rigWas, b = bar(), per = b || tape.on ? perAngstrom() : 0, nm = per ? inNm(eyesUp(), per) : 0;
    rigWas = { y: g.position.y, q: g.quaternion.clone() }; if (on && !movingWas) W.rides++;
    if ((on || movingWas) && before && (Math.abs(before.y - g.position.y) > 1e-9 || Math.abs(before.q.dot(g.quaternion)) < 1 - 1e-12)) W.askew++;
    if (b) { W.told++; const shown = +b.number.replace(/[, nm]/g, ''); if (on ? b.number !== written(nm) + ' nm' : Math.abs(shown - nm) > 1.2 * digit(nm)) { W.numbers++; remark('wrist', b.number, nm); } }
    if (tape.on) tape.frames.push({ now, per, on, nm, bar: b?.number ?? null, x: g.position.x, y: g.position.y, z: g.position.z, q: g.quaternion.clone(), line: seenNow(r.line.object), text: r.line.text, aside: lineAside(), open: seenNow(r.tunnel.rim) ? r.tunnel.rim.material.uniforms.uFrom.value : null, texts: texts().length, mark: r.renderer.info.programs.length, face: [r.far.mesh, r.bath].map(k => { k.updateWorldMatrix(true, false); return k.localToWorld(D.V(0, 0, 0)); }) });
    if (!on && seenNow(r.line.object)) {                            // after the move the line must not stand in a way
      const L = r.line, c = cornersOf(L.object, L.width, L.height), P = target(), e = r.head.position; W.lineOn++;
      if (meets(e, P, c) !== null) W.lineWay++;
      for (const s of r.input.slots) if (s.source && s.controller.visible) { const a = D.world(s.controller), t = meets(a, P, c); if (t !== null && t < 1) W.lineRay++; }
    }
    movingWas = on;
  }
  // The free molecules. Each of them is in the list of what a ray can meet exactly once, or not at all when it is not there; it can be taken as long as it is in the list, in the
  // wall too; it is never still; it never leaps, not even in a hand that the wall holds back. And it never passes before the cut: there its middle may not be between the two
  // faces, and from one side to the other it goes only through the sheet, behind the cut
  let calm = 0, headWas = null;                                    // seconds since he last walked, or was put somewhere by the test
  function watchLoose(dt) {
    const r = R(), A = r.INTERACTIVE, here = r.travel.here('wall'); let n = 0, in5 = 0; calm = headWas && headWas.distanceTo(r.head.position) < 0.006 ? calm + dt : 0; headWas = r.head.position.clone();
    for (const m of r.loose.all) {
      const times = A.filter(o => o === m.group).length, want = LISTED.includes(m.state) ? 1 : 0, can = m.group.userData.interaction?.grabbable; if (m.state !== 'none') n++;
      if (times !== want) { W.list++; remark('list', m.w, m.state, times); }
      if (want && (!can || m.group.userData.interaction.kind !== 'molecule')) { W.early++; remark('cannot be taken', m.state, can); }
      const held = both.some(s => D.slot(s)?.holding === m.group), p = D.world(m.group), b = was.get(m.w), s = m.group.getWorldScale(D.V()).x; if (held && here) { W.held++; if (Math.abs(s - S) > 1e-6) W.resized++; }
      const q = toWall(p), across = q.x > 0.005 && q.x < WIDE - 0.005;
      if (here && !r.travel.moving && m.state !== 'none') {
        if (across) { in5++; if (q.z > -0.02) { W.round++; remark('before the cut', m.w, m.state, held, q.toArray().map(v => +v.toFixed(3))); } }
        if (b && b.here && b.state !== 'none' && (b.q.x < 0) !== (q.x < 0) && (b.q.x > WIDE) !== (q.x > WIDE)) { W.round++; remark('from one side to the other at once', m.w, held, b.q.x, q.x); }
        if (!b || b.state === 'none') if (q.x > -0.5) { W.born++; remark('it begins at', q.x); }
        if (q.x < -0.05) m.cameFrom = 'gut'; else if (q.x > WIDE + 0.05) { if (m.cameFrom === 'gut') W.through++; m.cameFrom = 'blood'; }
        m.goFor = m.lane && m.state === 'gut' && !held && q.x < 0 ? (m.goFor || 0) + dt : 0; if (m.goFor > 30 && m.goFor - dt <= 30) remark('on its way for 30 s', m.w, q.toArray().map(v => +v.toFixed(2)), m.v.toArray().map(v => +v.toFixed(3)), m.lane.y, toWall(r.head.position).toArray().map(v => +v.toFixed(2)), r.loose.keep.map(k => k.to.toArray().map(v => +v.toFixed(2)))); W.slowest = Math.max(W.slowest, m.goFor);
        m.inFor = across && !held ? (m.inFor || 0) + dt : 0; if (m.inFor > W.longest) W.longest = m.inFor;
      }
      if (here && !r.travel.moving && b && b.here && m.state !== 'none' && b.state !== 'none' && held && b.held && m.lags && D.hold[D.slot('left').holding === m.group ? 'left' : 'right']) { const d = p.distanceTo(b.p); W.tugged = Math.max(W.tugged, d); }
      if (here && !r.travel.moving && b && b.here && m.state !== 'none' && b.state !== 'none' && !held && !b.held) {
        const d = p.distanceTo(b.p), v = d / dt; W.step = Math.max(W.step, d); if (v > 0.9) { W.leapt++; remark('leapt', m.w, m.state, d); } W.fast = Math.max(W.fast, v); W.flying++;
        if (LISTED.includes(m.state)) { m.slowFor = v < 0.012 ? (m.slowFor || 0) + dt : 0; if (m.slowFor > 0.6) { W.still++; remark('hangs still', m.w, v, m.state); } }
        if (!m.let || m.since > 5) { W.low = Math.min(W.low, p.y); if (!m.lane && m.state !== 'cross' && q.z < 0.3) W.near = Math.min(W.near, q.x < WIDE / 2 ? -q.x : q.x - WIDE); }
        if (calm > 4 && !m.lane && (!m.let || m.since > 8)) W.close = Math.min(W.close, p.distanceTo(r.head.position));
      }
      was.set(m.w, { p, q, state: m.state, held, here });
    }
    for (const o of A) if (o.userData.interaction?.loose && !r.loose.all.some(m => m.group === o)) W.list++;
    W.most = Math.max(W.most, n); W.many = Math.max(W.many, in5); if (n > MOST) W.off++; if (here && !r.travel.moving) W.least = Math.min(W.least, r.loose.all.filter(m => m.state === 'gut' && !both.some(k => D.slot(k)?.holding === m.group)).length);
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
  const SCENERY = () => { const r = R(); return { 'the lipids': r.wall.object, 'the free molecules': r.loose.mesh, 'the fluid far off': r.fluid.dome, 'the specks': r.fluid.specks }; };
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

  // the sheet, measured from what goes to the graphics chip: how thick, from where to where it goes up, how deep it is
  const shapeOf = () => { const [thick, low, high, deep] = R().far.mesh.material.uniforms.uSize.value.toArray(); return { thick, low, high, deep }; }, atSheet = at => R().wallAt.worldToLocal(at.clone());
  T.human = async () => {
    const r = R(), out = [], say = says(out), p0 = [xr.position.x, xr.position.y, xr.position.z], q0 = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w];
    say(right6(perAngstrom(), TRUE_SIZE), `one angstrom is ${perAngstrom().toExponential(4)} m in the room, true size`); const on = Object.entries(SCENERY()).filter(([, o]) => seenNow(o)).map(([k]) => k); say(!on.length, `nothing of the molecular world is drawn ${on.join(', ')}`);
    const q = shapeOf(), e = atSheet(r.head.position), edge = onSheet(0, 0), aside5 = Math.abs(wrap(Math.atan2(-(edge.x - r.head.position.x), -(edge.z - r.head.position.z)) - r.head.yaw)); say(seenNow(r.far.mesh) && Math.abs(q.thick / (2 * HALF * TRUE_SIZE) - 1) < 1e-6 && Math.abs(q.low + AT().y) < 1e-6 && Math.abs(q.high - q.low - SHEET.high) < 1e-6 && Math.abs(q.deep - SHEET.deep) < 1e-6 && e.x < -0.3 && e.z > 0 && Math.hypot(e.x, e.z) < 1.6 && aside5 < 0.35, `a sheet ${SHEET.high} m high and ${SHEET.deep} m long stands on the floor, ${(q.thick * 1e9).toFixed(1)} nm thick, as thin as the lipids are at this size; he stands on its gut side, ${Math.hypot(e.x, e.z).toFixed(2)} m from its edge, which is ${deg(aside5).toFixed(0)}° from where he looks`);
    // a name needs a laser on it, and box 2 needs the name to have been there for half a second
    const had = box('wall'); let named = 0; await aim('right', onSheet(0.1, -0.5)); await D.step(12); const quick = box('wall'); await rest(); await D.step(6);
    for (const side of both) for (const [y, z] of [[0, -0.3], [0.5, -0.8], [-0.4, -0.5], [0.2, -1.2], [-0.1, -0.1]]) { const at = onSheet(y, z); await aim(side, at); await D.step(1); const h = D.slot(side).hit; if (h?.spec.name === 'wall' && h.point.distanceTo(at) < 0.001 && r.name.visible && r.name.key === 'Gut wall|') named++; } await D.step(44); say(named === 10 && !had && !quick && box('wall'), `it is named in ${named} of 10 tries with both hands; its box stays open at a glance and ticks after half a second`);
    // its note. A second pull closes it, and so does a pull anywhere else
    const open = []; for (const side of both) { await aim(side, onSheet(0.15, -0.4)); await D.step(1); await press(side); const one = r.note.visible && r.note.key === r.NOTES.wall.join('|') && !r.name.visible, d = D.world(r.note.mesh).distanceTo(r.head.position), early = side === 'left' && box('note'); if (side === 'right') await D.step(50); const kept = r.note.visible; await press(side); const shut = !r.note.visible; await press(side); const again = r.note.visible; await aim(side, D.rest(side).add(D.V(0, 0.8, 0.3))); await D.step(2); await press(side); open.push(one && !early && kept && shut && again && !r.note.visible && d < 1.2); await rest(); }
    say(open.every(Boolean) && box('note'), 'the trigger opens its note before him with both hands, a second pull on it closes it, and so does a pull anywhere else');
    const P = r.check, b = P.all.map(k => k.label).join(', '); say(P.buttons.length === 2 && b === 'Go down to the wall, What is real here', `the panel has two buttons: ${b}`);
    let i = 0; while (r.head.position.z > -2 && i++ < 200) await D.stick('left', 0, -1, 2); await D.stick('left', 0, 0, 2); say(r.head.position.z <= -2, 'the stick carries him past it'); while (r.head.position.z < 0 && i++ < 500) await D.stick('left', 0, 1, 1); await D.stick('left', 0, 0, 2);
    say(boxes().join() === 'controllers,wall,note,move', `ticked at human size: ${boxes().join(', ')}, nothing that belongs to a molecule`); xr.position.set(...p0); xr.quaternion.set(...q0); await rest(); return [say.ok, out.join('; ')];
  };
  const relative = side => { const c = D.slot(side).controller; c.updateWorldMatrix(true, false); return c.matrixWorld.clone().invert(); };
  const apart = (a, b) => Math.max(...a.elements.map((v, i) => Math.abs(v - b.elements[i])));
  // On the page of the tablet this check takes the tablet into the hand. Here nothing at human size can be taken: not the sheet, and not anything beside it
  T.takeTablet = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); const can = r.INTERACTIVE.filter(o => o.userData.interaction.grabbable && seenNow(o)).map(o => o.userData.interaction.name); let took = 0, tries = 0, marked = 0;
    for (const side of both) for (const [y, z, near] of [[0.1, -0.1, true], [0.3, -0.6, true], [-0.3, -1.1, true], [0.1, -0.2, false], [0.4, -0.9, false], [-0.6, -0.4, false]]) { const at = onSheet(y, z), from = near ? onSheet(y, z, -0.03) : D.rest(side); D.place(side, from, at); await D.step(2); const before = D.world(r.far.mesh); await D.grip(side, true); tries++; if (D.slot(side).holding) took++; if (D.world(r.far.mesh).distanceTo(before) > 1e-9) marked++; await D.grip(side, false); await rest(); }
    for (const at of [D.V(0, 1.1, -0.8), D.V(0, 0.6, -0.7), D.V(1.2, 0.8, -0.4)]) for (const side of both) { D.place(side, at, at.clone().add(D.V(0.3, 0.1, -1))); await D.step(2); await D.grip(side, true); tries++; if (D.slot(side).holding) took++; await D.grip(side, false); await rest(); }
    say(!can.length && took === 0 && marked === 0 && !box('grab'), `there is no tablet on this page, and nothing else at human size that a hand could take: ${tries} grips with both hands, on the sheet, from afar and beside it, and none held anything ${can.join()}`); return [say.ok, out.join('; ')];
  });
  // for the picture of it: 0 as it is, 1 without the sheet, 2 again as it is. Where its outline has to be in each eye
  const eyesNow = () => R().renderer.xr.getCamera().cameras.map((eye, e) => { const M = R().THREE, view = new M.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert(); return { e, at: D.V().setFromMatrixPosition(new M.Matrix4().copy(view).invert()), to: v => { const p = v.clone().applyMatrix4(view), c = new M.Vector4(p.x, p.y, p.z, 1).applyMatrix4(eye.projectionMatrix); return p.z < 0 ? [(e + 0.5 + 0.5 * c.x / c.w) * innerWidth / 2, (0.5 - 0.5 * c.y / c.w) * innerHeight] : null; }, size: (v, r) => r * eye.projectionMatrix.elements[5] * innerHeight / 2 / -v.clone().applyMatrix4(view).z }; });
  // the outline of a ball in the picture of one eye, as a row of points. At the side of the view it is not round
  const outline = (e, p, r) => { const c = p.clone().sub(e.at), d2 = c.lengthSq(), k = 1 - r * r / d2, n = c.clone().normalize(), u = D.V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u), R5 = r * Math.sqrt(k), m = e.at.clone().addScaledVector(c, k), out = []; for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = e.to(m.clone().addScaledVector(u, R5 * Math.cos(a)).addScaledVector(v, R5 * Math.sin(a))); if (!q) return null; out.push(q); } return out; };
  const hide = (o, on) => { if (on) Object.defineProperty(o, 'visible', { configurable: true, get: () => false, set() {} }); else { delete o.visible; o.visible = true; } };
  // one frame in which as good as no time goes by, so that what moves stands still between two pictures
  const still = async () => { const hz = CLOCK.hz; CLOCK.hz = 1e6; await D.step(1); CLOCK.hz = hz; };
  T.shotHuman = async k => {
    const r = R(); if (k === 0) { T.blind(true); await noPanels(); look(D.V(0.12, 1.65, 0.05), 0.35, -0.1); await rest(); for (const s of both) D.place(s, D.rest(s).add(D.V(s === 'left' ? -0.3 : 0.3, 0, 0.5)), D.rest(s).add(D.V(0, -1, 0.7))); await D.step(3); }
    if (k === 1) hide(r.far.mesh, true); if (k === 2) hide(r.far.mesh, false); T.blind(false); await still();
    const edge = m => { const y0 = -AT().y - m, y1 = SHEET.high - AT().y + m, z0 = m, z1 = -SHEET.deep - m, at = []; for (let i = 0; i < 10; i++) at.push([y0 + (y1 - y0) * i / 10, z0]); for (let i = 0; i < 10; i++) at.push([y1, z0 + (z1 - z0) * i / 10]); for (let i = 0; i < 10; i++) at.push([y1 + (y0 - y1) * i / 10, z1]); for (let i = 0; i < 10; i++) at.push([y0, z1 + (z0 - z1) * i / 10]); return at.map(([y, z]) => onSheet(Math.max(y, -AT().y), z)); };
    return { eyes: eyesNow().map(e => ({ inner: edge(-0.02).map(v => e.to(v)), outer: edge(0.02).map(v => e.to(v)) })) };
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
  const MID = () => { const at = AT(); return turnedBy(D.V(-at.x, 0, -at.z), R().travel.stop.key === 'human' ? 0 : turnNow()).add(at.setY(1.65)); };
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
    return [ok && none && on && away && off2 && letters === 10 && many <= 3 && (boxes().join() === had || boxes().join() === plus(had, 'down')), `${out.join('; ')}; no words when it is turned away or he looks elsewhere; ${letters} of 10 digits are drawn as they should be`];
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
    const read = f.F.filter(k => k.bar), wrong = read.filter(k => k.bar !== written(k.nm) + ' nm').length, kinds = new Set(read.map(k => k.bar)).size, num = read.map(k => +k.bar.replace(/[, nm]/g, '')), falls = num.every((v, i) => !i || v <= num[i - 1]), off = Math.max(...f.F.flatMap(k => k.face.map(v => v.distanceTo(AT())))), now = Math.hypot(r.head.position.x - AT().x, r.head.position.z - AT().z), moved = Math.hypot(f.x, f.z);
    xr.quaternion.set(...q0); await rest(); const good = Math.abs(now - Math.max(ROOM, far0)) < 1e-3 && Math.abs(moved - Math.max(0, ROOM - far0)) < 2e-3;
    return [fine(f) && right6(f.per, S) && off < 1e-6 && good && !ticked && then === plus(had, 'down') && read.length > 170 && wrong === 0 && kinds > 60 && falls && num[0] === +written(inNm(before, TRUE_SIZE)).replace(/,/g, '') && num.at(-1) === +written(before / S / 10) && f.said === 'The gut wall, magnified 300 million times.',
      `${f.seconds.toFixed(2)} s, ${f.F.length - 1} frames, never more than ${(10 ** f.jump).toFixed(2)} times in one frame; at its end one angstrom is ${f.per.toFixed(6)} m, which is ${(f.per / TRUE_SIZE).toExponential(3)} times; the place on the corner of the wall that he goes down to never moves, ${mm(off, 4)} at most; he ${moved > 0.001 ? `is moved back ${moved.toFixed(2)} m, straight,` : 'stays where he is,'} ${now.toFixed(2)} m from it, not turned and not lifted; one line, on every frame, at most ${deg(f.aside).toFixed(0)}° from where he looks: "${f.said}"; the view narrows to ${deg(f.narrow).toFixed(0)}° to each side; ${f.built} shaders had to be built on the way; the wrist bar was read on ${read.length} frames, ${kinds} different numbers from ${read[0]?.bar} to ${read.at(-1)?.bar}, ${wrong} of them wrong; ticked afterwards: ${then}${fine(f) ? '' : ' WRONG ' + why(f)}`];
  };

  // ================ the wall: what is drawn there, against the three files ================
  // where he stands at the wall: metres in the frame of the wall, x across it and z out of the cut, and how he is turned: 0 is straight into the cut, more is to his left
  const HOME = [-0.717, 1.215], before5 = async (x = HOME[0], z = HOME[1], yaw = -PHI, pitch = -0.1, y = 1.65) => { look(toRoom(x, 0, z).setY(y), turnNow() + PHI + yaw, pitch); await rest(); };
  let seed5 = 77; const dice = () => (seed5 = (seed5 * 16807) % 2147483647) / 2147483647;
  const held5 = side => D.slot(side).holding, inHand = m => both.some(s => held5(s) === m.group), waitFor = async (f, frames = 72 * 60) => { for (let i = 0; i < frames; i++) { const g = f(); if (g) return g; await D.step(); } return null; };
  // one molecule as the graphics chip gets it: the corners of each atom are sent as 32 bit numbers, and so are the place and the turn of a molecule
  const sent = m => { const r = R(), P = r.loose.mesh.geometry.getAttribute('iPos'), K = new r.THREE.Matrix4(), from = r.loose.material.uniforms.uPlace.value[m.w].elements; K.elements.forEach((v, i) => { K.elements[i] = Math.fround(from[i]); }); return mol.map((a, t) => D.V(P.getX(m.w * mol.length + t), P.getY(m.w * mol.length + t), P.getZ(m.w * mol.length + t)).applyMatrix4(K)); };
  const volume = (p, i, j, k, l) => p[j].clone().sub(p[i]).dot(p[k].clone().sub(p[i]).cross(p[l].clone().sub(p[i])));
  const COLOUR = { C: 0xd23c9c, N: 0x3f74d6, O: 0xd8483a };      // carbon as at the other stops, nitrogen and oxygen as in every model of this station
  // one molecule as it is drawn now, against the file: how far any distance between two of its atoms is off; whether it is its own mirror image; how far an atom is from where
  // the laser and the hand find it; and atoms with a wrong element, colour or radius
  let shape5 = null;
  function against(m) {
    const r = R(), nF = mol.length; if (!shape5) { const at = mol.map(a => D.V(a.x, a.y, a.z)); let quad = [0, 7, 14, 22]; for (let i = 0; i < 500 && Math.abs(volume(at, ...quad)) < 20; i++) quad = [0, 1, 2, 3].map(() => Math.floor(dice() * nF)); shape5 = { at, quad, V: volume(at, ...quad) }; }
    const p = sent(m), own = atomsOf(m), g = r.loose.mesh.geometry, C = g.getAttribute('iCol'), N = g.getAttribute('iWhole'), I = g.getAttribute('iAtom'), c = new r.THREE.Color(), o = { far: 0, hand: Math.abs(volume(p, ...shape5.quad) / (shape5.V * S ** 3) - 1), place: 0, wrong: 0, atoms: p.length };
    for (let i = 0; i < nF; i++) { for (let j = 0; j < i; j++) o.far = Math.max(o.far, Math.abs(p[i].distanceTo(p[j]) - S * shape5.at[i].distanceTo(shape5.at[j]))); o.place = Math.max(o.place, p[i].distanceTo(own[i])); const at = m.w * nF + i; c.set(COLOUR[mol[i].e]); if (N.getX(at) !== m.w || Math.abs(C.getX(at) - c.r) > 1e-4 || Math.abs(C.getY(at) - c.g) > 1e-4 || Math.abs(C.getZ(at) - c.b) > 1e-4 || Math.abs(I.getX(at) - mol[i].r) > 1e-6) o.wrong++; }
    return o;
  }
  const tallyOf = () => ({ n: 0, far: 0, hand: 0, place: 0, wrong: 0, atoms: 0 }), add5 = (t, o) => { t.n++; t.atoms += o.atoms; t.wrong += o.wrong; for (const k of ['far', 'hand', 'place']) t[k] = Math.max(t[k], o[k]); return t; }, right5 = t => t.far < 1e-6 && t.hand < 1e-4 && t.place < 1e-6 && !t.wrong, um = m => (m * 1e6).toFixed(3);
  T.atoms = async () => {
    const r = R(), out = [], say = says(out), nF = mol.length, n = Object.fromEntries(['C', 'N', 'O'].map(e => [e, mol.filter(a => a.e === e).length])); say(nF === 23 && n.C === 18 && n.N === 1 && n.O === 4, `the file has ${nF} heavy atoms: ${n.C} C, ${n.N} N, ${n.O} O`);
    const t = tallyOf(); await D.step(200); for (let k = 0; k < 15; k++) { await D.step(144); for (const m of r.loose.live) if (!inHand(m) && m.state !== 'cross') add5(t, against(m)); }
    say(right5(t) && t.n > 60, `in the fluid ${t.n} molecules were looked at over half a minute, ${t.atoms} atoms: every distance between two atoms of one molecule is that of the file to ${um(t.far)} micrometres, none is a mirror image, each atom has its own element, colour and radius, and each is drawn where the hand and the laser find it, to ${um(t.place)} micrometres`);
    return [say.ok, out.join('; ')];
  };
  // The same for every molecule in every state that it can be in: coming, drifting on either side, part way through the wall by itself, in a hand in the fluid and in a hand in the wall, fading
  T.molecules = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), by = {}; const look5 = () => { for (const m of r.loose.live) { const k = inHand(m) ? (m.side === 0 ? 'in a hand, in the wall' : 'in a hand, in the fluid') : ({ coming: 'coming', gut: 'on the gut side', cross: 'part way through by themselves', blood: 'on the blood side', fading: 'fading' })[m.state]; add5(by[k] ||= tallyOf(), against(m)); } }; await noPanels();
    for (const side of both) { const m = await bring(side, [-0.45, 0.05, -0.12]); if (!m) { say(false, 'none was taken'); continue; } const off = offOf(side, m); await carry(side, off, [WIDE / 2, 0.05, -0.12], 0.5, i => { if (i % 6 === 0) look5(); }); for (let i = 0; i < 20; i++) { await D.step(18); look5(); } await letGo(); for (let i = 0; i < 90; i++) { await D.step(18); look5(); } }
    for (let i = 0; i < 400 && (by.fading?.n || 0) < 5; i++) { await D.step(36); look5(); }
    const all = Object.entries(by); say(all.length === 7 && all.every(([, t]) => right5(t) && t.n >= 5), `every molecule that is drawn is the one of the file, atom for atom, in every state: ${all.map(([k, t]) => `${k}, ${t.n} looks, ${um(t.far)} micrometres`).join('; ')}. ${all.reduce((s, [, t]) => s + t.atoms, 0)} atoms in all, the worst ${um(Math.max(...all.map(([, t]) => Math.max(t.far, t.place))))} micrometres, no mirror image, no wrong element`);
    return [say.ok, out.join('; ')];
  });

  // ---- The bilayer, measured on the numbers that go to the graphics chip, against the two files and against what was measured around the receptor
  const inSheet = a => [a.y - RISE, -a.z, HALF - a.x];             // from the frame of the wall to the frame of the sheet, in which it is sent: up, into the depth, towards the gut
  T.bilayer = async () => {
    const r = R(), out = [], say = says(out), all = lipids(), w = r.wall.sheet, near = (P, i, a) => { const [x, y, z] = inSheet(a); return Math.hypot(P.getX(i) - x, P.getY(i) - y, P.getZ(i) - z); };
    // every mesh in every order in which it may be drawn: which balls are in it, and is each of them where the files put it?
    const need = new Map(), orders = m => (r.wall.meshes.find(k => k.mesh === m)?.ways || [m.geometry]); let drawn = 0, wrong = 0, worst = 0, made = 0; const phos = [], tail5 = [], rest5 = [];
    const compare = (mesh, list, what) => { for (const g of orders(mesh)) { made++; const P = g.getAttribute('iPos'), N = g.getAttribute('iWhole'), I = g.getAttribute('iAtom'), left = new Map(list.map(L => [L.id, what(L).slice()])); let n = 0; for (let i = 0; i < P.count; i++) { const mine = left.get(N.getX(i)); let k = -1, d = 0.01; (mine || []).forEach((a, j) => { const f = near(P, i, a); if (f < d && Math.abs(a.r - I.getX(i)) < 1e-4) { d = f; k = j; } }); if (k < 0) { wrong++; continue; } worst = Math.max(worst, d); mine.splice(k, 1); n++; } wrong += [...left.values()].reduce((t, l) => t + l.length, 0); drawn = Math.max(drawn, n); need.set(mesh, n); } };
    const front = all.filter(L => L.row < WHOLE - 1), back = all.filter(L => L.row === WHOLE - 1), rest = all.filter(L => L.row >= WHOLE), of = (l, p) => l.filter(L => Math.floor(L.col / 4) === p);
    w.pieces.forEach((p, k) => { compare(p.atoms, of(front, k), L => L.own); compare(p.beads, of(front, k), L => L.beads); compare(p.backAtoms, of(back, k), L => L.own); compare(p.backBeads, of(back, k), L => L.beads); });
    const ids = m => new Set(m.geometry.getAttribute('iWhole').array); for (const f of w.fields) { const I = ids(f); compare(f, rest.filter(L => I.has(L.id)), L => L.two); } for (const p of r.wall.patches) { const I = ids(p.mesh); compare(p.mesh, rest.filter(L => I.has(L.id)), L => L.heads); }
    const sum = [...need].reduce((t, [, n]) => t + n, 0), fields5 = w.fields.reduce((t, f) => t + ids(f).size, 0); say(!wrong && worst < 0.001 && front.length === 96 && back.length === 48 && fields5 === rest.length && all.length === 1152, `${sum} balls in ${need.size} meshes, in ${made} orders, for ${all.length} lipids: each of them is where lipid.json and the net put it, to ${worst.toFixed(5)} Å, none is missing and none is too many${wrong ? ` BUT ${wrong} ARE WRONG` : ''}`);
    for (const p of w.pieces) for (const mesh of [p.atoms, p.backAtoms]) { const P = mesh.geometry.getAttribute('iPos'), N = mesh.geometry.getAttribute('iWhole'); const by = new Map(); for (let i = 0; i < P.count; i++) { const l = by.get(N.getX(i)) || by.set(N.getX(i), []).get(N.getX(i)); l.push(i); } for (const [id, l] of by) { const own = all[id].own, used = new Set(); for (const i of l) { let k = -1, d = 9; own.forEach((a, j) => { if (used.has(j)) return; const f = near(P, i, a); if (f < d) { d = f; k = j; } }); used.add(k); const a = own[k], z = P.getZ(i); if (a.name === 'P') phos.push(z); (a.part === 'tail' ? tail5 : rest5).push(Math.abs(z)); } } }
    const mean = l => l.reduce((t, x) => t + x, 0) / l.length, top = mean(phos.filter(h => h > 0)), low = mean(phos.filter(h => h < 0)); say(Math.abs(top - low - measured.headToHead) < 0.05 && phos.length === 144, `phosphate to phosphate ${(top - low).toFixed(2)} Å, measured ${measured.headToHead}`);
    const wide = 2 * Math.max(...tail5), outer = 2 * Math.min(...rest5); say(wide <= measured.belt && wide > measured.belt - 1 && outer >= measured.belt, `the greasy belt measured ${measured.belt} Å: every tail atom lies inside it, within ${wide.toFixed(2)}, and every other atom outside it, from ${outer.toFixed(2)}`);
    for (const leaf of [1, -1]) { let n = 0; const L = w.lipids.filter(l => l.leaf === leaf), a = 90, d = 80, K = 4000; for (let k = 0; k < K; k++) { const x = -95 + dice() * 100, y = 12 + dice() * 75; for (const l of L) if (l.x > x && l.x < x + a && l.y > y && l.y < y + d) n++; } const area = K * a * d / n; say(Math.abs(area - 65) < 0.65, `${area.toFixed(1)} Å² for each lipid of the ${leaf > 0 ? 'gut' : 'blood'} side, asked for 65`); }
    return [say.ok, out.join('; ')];
  };
  // Where the wall stands in the room, and that each lipid is drawn once, as finely as it has to be, from wherever he looks
  T.geometry = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), all = lipids(), w = r.wall.sheet; await noPanels(); await goTo('human'); await goTo('wall'); await before5(); say(!r.loose.live.some(m => midOf(m).x > -0.45), 'nothing is in the wall or about to go in');
    let worst = 0, count = 0; const min = D.V(99, 99, 99), max = D.V(-99, -99, -99); for (const p of w.pieces) for (const mesh of [p.atoms, p.backAtoms]) { mesh.updateWorldMatrix(true, false); const P = mesh.geometry.getAttribute('iPos'), N = mesh.geometry.getAttribute('iWhole'); for (let i = 0; i < P.count; i += 3) { const at = drawnAt(mesh, i); let d = 9; const L = all[N.getX(i)]; for (const a of L.own) d = Math.min(d, at.distanceTo(ballRoom(L, a))); worst = Math.max(worst, d); count++; } }
    for (const L of all) if (L.row < WHOLE) for (const a of L.own) { const r5 = a.r * S; min.min(D.V(a.x * S - r5, 0, a.z * S - r5)); max.max(D.V(a.x * S + r5, 0, a.z * S + r5)); }
    say(worst < 2e-5 && count > 2400, `${count} atoms of the whole lipids stand in the room where the three files and the frame of the wall put them, to ${(worst * 1e6).toFixed(1)} micrometres`);
    const up = D.V(0, 0, 1).transformDirection(w.object.matrixWorld), side = toRoom(-1, 0, 0).sub(AT()); say(Math.abs(up.y) < 1e-6 && up.angleTo(side) < 1e-4, `it stands upright, and its first face looks to the gut side`); say(min.x > -0.03 && min.x < 0.03 && max.x < WIDE + 0.03 && max.x > WIDE - 0.03 && max.z < 0.08 && max.z > -0.08, `from the outermost ball of one face to that of the other it goes from ${min.x.toFixed(3)} to ${max.x.toFixed(3)} m, where the page has its faces at 0 and ${WIDE.toFixed(3)} m, and the cut ends at ${(max.z * 100).toFixed(1)} cm`);
    // each lipid once: which balls of it are in a mesh that is drawn now, without those that the picture of the lipids puts out of sight
    const levels = new Set(), bad = []; let looks = 0, faces = 0; for (const [x, z, yaw] of [[...HOME, -PHI], [0.8, 0.5, 0], [-0.5, -0.5, -1.4], [-0.6, -1.6, -1.2], [2.1, -0.5, 1.4], [2.3, -1.5, 1.2], [-1.6, 1.8, -0.8], [0.8, 2.6, 0], [1.9, 0.4, 0.9]]) {
      await before5(x, z, yaw); await D.step(2); looks++; const got = new Map(); w.object.traverse(mesh => { if (!mesh.userData.atoms || !seenNow(mesh)) return; const N = mesh.geometry.getAttribute('iWhole'), I = mesh.geometry.getAttribute('iAtom'); for (let i = 0; i < N.count; i++) { const id = N.getX(i); if (r.wall.aside[id * 4 + 3] > 0.5 && I.getX(i) > 2) continue; got.set(id, (got.get(id) || 0) + 1); } });
      for (const L of all) { const want = drawnOf(L)?.length || 0, n = got.get(L.id) || 0; if (want !== n) { if (bad.length < 3) bad.push(`lipid ${L.id} of row ${L.row}: ${n} balls, not ${want}, from ${x}, ${z}`); else bad.push(''); } if (L.row < WHOLE) levels.add(levelOf(L)); else if (want === 12) faces++; }
    }
    say(!bad.length && levels.size === 3 && faces > 300, `from ${looks} places every lipid is drawn once: its atoms, or a few balls further off, and near a face the heads atom by atom; all three kinds of detail were seen ${bad.slice(0, 3).join('; ')}`);
    return [say.ok, out.join('; ')];
  });

  // ================ what a ray meets, its name and its note ================
  const freeNow = () => R().loose.all.filter(m => ['gut', 'blood'].includes(m.state) && !m.lane && !m.fade && !inHand(m));
  const inSight = at => { const h = R().head; return at.clone().sub(h.position).normalize().dot(D.V(0, 0, -1).applyQuaternion(h.quaternion)) > Math.cos(0.7); };
  T.names = async () => quietly(async () => {
    const r = R(), tally = {}, other = []; let off = 0; await noPanels(); const all = lipids();
    for (const [x, z, yaw, pitch] of [[...HOME, -PHI, -0.1], [0.8, 0.7, 0, -0.1], [0.3, 1.1, -0.1, 0.1], [-0.8, -0.3, -1.1, -0.1], [-1.2, 0.6, -0.5, -0.1], [2.4, -0.2, 1.1, -0.1], [2.2, 0.8, 0.6, -0.2], [-1.0, 1.0, 0.7, 0.1], [2.0, 1.0, -0.6, 0.1]]) {
      await before5(x, z, yaw, pitch);
      for (let i = 0; i < 90; i++) {
        const side = both[i % 2], from = D.rest(side); let at = null;
        if (i % 4 === 0) { const f = alive(); if (f.length) { const a = atomsOf(f[Math.floor(dice() * f.length)]); at = a[Math.floor(dice() * a.length)]; } }
        else if (i % 4 === 1) { const h = r.head, a = h.yaw + (dice() - 0.5) * 1.1, p = (dice() - 0.3) * 0.7; at = from.clone().add(D.V(-Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p))); }
        else { const L = all[Math.floor(dice() * (i % 4 === 2 ? 144 : all.length))], list = drawnOf(L); if (list) at = ballRoom(L, list[Math.floor(dice() * list.length)]); }
        if (!at || !inSight(at)) continue; await aim(side, at, from); const e = expected(side), h = D.slot(side).hit; if (!e || e.vague || !(e.kind in WORDS) || !inSight(e.point)) continue;
        const k = e.board ? 'board' : e.far ? 'picture' : e.kind, t = tally[k] ||= [0, 0]; t[0]++; const d = h ? h.point.distanceTo(e.point) : 9, good = r.name.visible && r.name.key === WORDS[e.kind] + '|' && d < 5e-4; if (good) { t[1]++; off = Math.max(off, d); } else if (other.length < 4) other.push(`${k} gave ${r.name.key}, ${mm(d)} off, ${side} hand from ${[x, z, yaw]}, at ${toWall(e.point).toArray().map(v => v.toFixed(3))} and ${h && toWall(h.point).toArray().map(v => v.toFixed(3))} ${h?.mesh.name} ${h?.spec.loose?.state}`);
      }
    }
    const got = Object.values(tally), n = k => tally[k]?.[0] || 0, ok = got.every(([a, b]) => a === b) && n('head') >= 60 && n('tails') >= 40 && n('wall') >= 12 && n('molecule') >= 25 && n('gut') >= 12 && n('blood') >= 12;
    return [ok, `${Object.entries(tally).map(([k, [a, b]]) => `${b} of ${a} ${({ wall: 'atoms of the link between head and tails', head: 'headgroups', tails: 'atoms of the tails', molecule: 'atoms of free molecules', gut: 'rays into the fluid of the gut side', blood: 'rays into the fluid of the blood side', board: 'places under the heads', picture: 'places further off' })[k]}`).join(', ')} are named rightly, with both hands from nine places on both sides of the wall; the laser ends at most ${mm(off, 3)} from the surface of the ball it meets ${other.join('; ')}`];
  });
  // where the two cursors should appear in the picture
  T.cursors = async () => {
    T.blind(true); await noPanels(); await before5(0.1, 1.2, -0.2, -0.1); const M = R().THREE, W5 = innerWidth / 2, H = innerHeight, out = [], eyes = eyesNow(), all = lipids().filter(L => L.row < WHOLE);
    const pick = side => { for (let i = 0; i < 900; i++) { const L = all[Math.floor(dice() * all.length)], list = drawnOf(L), a = list[Math.floor(dice() * list.length)], c = ballRoom(L, a), f = first(D.rest(side), c); if (!f || f.L !== L || f.a !== a || Math.abs(f.point.y - 1.35) > 0.4 || (side === 'left') !== (toWall(f.point).x < WIDE / 2)) continue; const n = f.point.clone().sub(c).normalize(); if (eyes.every(e => { const v = first(e.at, f.point); return v && v.point.distanceTo(f.point) < 0.003 && n.dot(e.at.clone().sub(f.point).normalize()) > 0.6; })) return c; } return null; };
    const aims = { left: pick('left'), right: pick('right') }; for (const s of both) D.place(s, D.rest(s), aims[s]); await D.step(1); T.blind(false); await still(); await still();
    for (const eye of eyesNow()) for (const s of R().input.slots) { const p = eye.to(s.cursor.position); out.push({ eye: eye.e ? 'right' : 'left', hand: s.side, on: s.hit?.object.name, x: p[0], y: p[1] }); } void M; void W5; void H;
    return out;
  };

  // Everything that is drawn, in both eyes, against where it is. For the free molecules, which are drawn in one call, every atom of each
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
    return [n >= 8 && worst[1] < 0.001, `${n} drawings in two eyes, ${off.size} things${k5 ? `, and ${k5} drawings of a molecule in the fluid or the wall, each with its 23 atoms` : ''}; the worst is ${worst[0]}, ${(worst[1] * 1000).toFixed(3)} mm from its true place`];
  };

  // ---- the notes. Two or three sentences, one at a time
  const sentences = t => (t.match(/[.!?](\s|$)/g) || []).length;
  const findAim = (side, kind) => { const from = D.rest(side), all = lipids(); for (let i = 0; i < 500; i++) { let at; if (kind === 'molecule') { const f = freeNow(); if (!f.length) return null; const m = f[i % f.length], a = atomsOf(m); at = a[i % a.length]; } else if (OF_WALL.includes(kind)) { const L = all[Math.floor(dice() * (i % 3 ? 144 : all.length))], list = drawnOf(L)?.filter(a => partOf(a) === kind); if (!list?.length) continue; at = ballRoom(L, list[Math.floor(dice() * list.length)]); } else { const a = R().head.yaw + (dice() - 0.5) * 0.9, p = dice() * 0.5 - 0.05; at = from.clone().add(D.V(-Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p))); } if (!inSight(at)) continue; const e = first(from, at); if (e && !e.vague && e.kind === kind) return { at: e.point, e }; } return null; };
  const kindOfHit = side => { const h = D.slot(side).hit; return h ? R().kindOf(h) : null; };
  // point at something of this kind, past any panel: the page itself has to have met it
  const aimKind = async (side, kind) => { for (let i = 0; i < 40; i++) { const a = findAim(side, kind); if (a) { D.place(side, D.rest(side), a.at); await D.step(1); if (kindOfHit(side) === kind) return true; } else await D.step(8); } return false; };
  // how much of the open note does a free molecule hide from his eyes, 0 to 1?
  const hiddenNote = () => { const n = R().note.mesh, e = R().head.position, list = R().loose.live.map(atomsOf); let hid = 0, all = 0; n.updateWorldMatrix(true, false); for (let u = -2; u <= 2; u++) for (let v = -1; v <= 1; v++) { const p = D.V(u * 0.135, v * 0.095, 0).applyMatrix4(n.matrixWorld), d = p.clone().sub(e), far = d.length(); d.divideScalar(far); all++; if (list.some(A => A.some((q, t) => { const w = q.clone().sub(e), s = w.dot(d); return s > 0 && s < far && w.lengthSq() - s * s < (mol[t].r * S) ** 2; }))) hid++; } return hid / all; };
  T.note = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); let hid = 0, later = 0, times = 0, near = 9; let dips = 9; const look5 = async () => { hid = Math.max(hid, hiddenNote()); dips = Math.min(dips, ...cornersOf(r.note.mesh, 0.56, 0.2045).map(outside)); near = Math.min(near, D.world(r.note.mesh).distanceTo(r.head.position)); times++; for (let i = 0; i < 8; i++) { await D.step(27); later += hiddenNote() / 8; } }; await noPanels(); await shutNote();
    for (const kind of Object.keys(WORDS)) for (const side of both) {
      if (kind === 'gut') await before5(-1.0, 1.0, 0.7, 0.1); else if (kind === 'blood') await before5(2.0, 1.0, -0.6, 0.1); else if (kind === 'molecule') await before5(-1.0, 1.3, 0.05, -0.1); else await before5();
      let on = false; for (let k = 0; k < 8 && !on; k++) { const a = await waitFor(() => findAim(side, kind)); if (!a) break; let met = null; const h = await aim(side, a.at); if (!h || kindOfHit(side) !== kind) continue; await D.trigger(side, true); met = kindOfHit(side); await D.trigger(side, false); if (met === kind && kindOfHit(side) === kind) on = true; else await shutNote(); }      // a molecule can drift into the line while the finger closes
      const words = r.NOTES[kind], d = D.world(r.note.mesh).distanceTo(r.head.position), open = r.note.visible && r.note.key === words.join('|') && !r.name.visible && texts().filter(t => t === 'note').length === 1, n = sentences(words[1]), angle = deg(D.world(r.note.mesh).sub(r.head.position).angleTo(D.V(0, 0, -1).applyQuaternion(r.head.quaternion)));
      say(on && open && n >= 2 && n <= 3 && d < 1.2 && d > 0.35 && angle < 50 && words[0] === WORDS[kind], `${kind}, ${side}: its note opens ${d.toFixed(2)} m from his eyes, ${n} sentences`); if (on && open) await look5(); await aim(side, D.rest(side).add(down())); await shutNote();
    }
    // and the notes of things that are near his eyes, or that others stand before: forty more, wherever they are
    for (let i = 0; i < 40; i++) { const side = both[i % 2]; const at5 = [[-1.0, 1.2, 0], [-0.9, 0.4, -0.6], [0.7, 0.9, 0], [2.4, 0.5, 0.7], [-0.7, -0.6, -1.0]][i % 5]; await before5(at5[0] + (dice() - 0.5) * 0.5, at5[1] + (dice() - 0.5) * 0.4, at5[2] + (dice() - 0.5) * 0.6, -0.25 + 0.3 * dice()); if (await aimKind(side, i % 3 ? 'molecule' : ['head', 'tails', 'wall'][Math.floor(dice() * 3)])) { await press(side); if (r.note.visible) await look5(); await aim(side, D.rest(side).add(down())); await shutNote(); } }
    say(times >= 40 && hid === 0 && near > 0.36 && dips > 0 && later / times < 0.05, `of ${times} notes ${hid ? `one had ${(100 * hid).toFixed(0)}% of its places hidden when it opened` : 'none opened behind a molecule'}, and none nearer to his eyes than ${near.toFixed(2)} m, and none with a corner nearer to the wall than ${dips.toFixed(2)} m; in the three seconds after that ${(100 * later / times).toFixed(1)}% of their places were hidden by one that drifted by`);
    // from one thing to another: the first note gives way to the second. The same thing twice: it closes
    await before5(-0.95, 1.25, -0.25, -0.1); const m = await waitFor(() => findAim('right', 'molecule')); await aim('right', m.at); await press('right'); const one = r.note.key.split('|')[0]; const s = findAim('left', 'head'); await aim('left', s.at); await press('left'); const two = r.note.key.split('|')[0], stays = r.note.visible; await press('left'); const shut = !r.note.visible; say(one === 'Bisoprolol' && two === 'Headgroup' && stays && shut, `the note of ${one} gives way to that of ${two}, and a second pull on the same thing closes it`);
    // the button that says what is real
    await before5(); await panel(); const pressed = await push('real'); const t = r.note.key || '', ok5 = pressed && r.note.visible && t.startsWith('What is real here|') && /The molecules are real\./.test(t) && /generated to measured geometry: 41\.7 angstrom between phosphates, a 31\.5 angstrom greasy belt, 65 square angstrom for each lipid/.test(t) && /The crossing is shown, not simulated\./.test(t); await D.step(30); const here = r.note.visible && texts().includes('note') && texts().includes('check'); const e = r.head.position, c = cornersOf(r.note.mesh, 0.56, 0.2), P = target(); say(ok5 && here && meets(e, P, c) === null, `the button What is real here opens its note beside the panel, and not before the cut`); const again = await push('real'); say(again && !r.note.visible, 'and closes it');
    return [say.ok, out.join('; ')];
  });

  // Every word that has been written on any screen of the page so far, and every word of the page itself. What may not be there, and what has to be
  T.wording = async () => {
    const r = R(), out = [], say = says(out), all = [...window.EVER], of = p => new Set(all.filter(([c]) => c === p.canvas).flatMap(([, w]) => [...w])), own = new Set([...all.filter(([c]) => c !== r.diagnostics.canvas).flatMap(([, w]) => [...w]), ...Object.values(r.NOTES).flat(), ...Object.values(r.NAMES), ...Object.values(r.LINES)]), html = document.body.innerText + ' ' + document.title + ' ' + document.querySelector('meta[name=description]').content + ' ' + [...document.querySelectorAll('main p')].map(p => p.textContent).join(' ');
    const PACE = [/^72 fps held for ten seconds at the wall,$/, /^now \d+ fps$/, /^\d+ s$/];      // box 8, which is about the headset
    const words = [...own].filter(w => !PACE.some(p => p.test(w))), whole = [...document.querySelectorAll('main p')].filter(p => p.id !== 'short').map(p => p.textContent).join(' '), card = whole.replace('The eight boxes', '').replace('measured around the receptor', ''); void html;      // his own words for where the geometry comes from
    const NOT = { 'a rate, a time or a number for how well it crosses': /\b(rates?|speed|per (second|minute|hour)|seconds?|minutes?|hours?|days?|half[- ]life|fast(er)?|slow(er|ly)?|ms|min|permeab\w*|log ?[PD]|logP|pKa|bioavailab\w*|partition\w*|flux|lipophilic\w*|kcal|energy)\b/i, 'a concentration': /\b(mg|µg|mcg|g\/l|g\/L|[Mm]olar|mol|mM|µM|nM|[Pp]ercent|[Cc]oncentrations?|[Ss]aturat\w*|[Ss]olubilit\w*)\b|%/, 'an excipient or a salt': /fumarate|excipient|filler|binder|coating|lactose|starch|cellulose|stearate|silica|\bsalts?\b|chloride|magnesium|calcium/i, 'a wrong word for docking': /affinity|free energy|binding|inhibit/i, 'what this piece leaves out': /\b(albumin|liver|hepat\w*|receptors?|transporters?|efflux|P-?gp|glycoprotein|pumps?|capillar\w*|enterocytes?|villi|villus|red cells?|blood cells?|adrenaline)\b/i, 'an em dash': /[\u2014\u2013]/ };
    for (const [what, p] of Object.entries(NOT)) { const bad = words.filter(w => p.test(w)), in5 = card.match(p); say(!bad.length && !in5, `no word for ${what} ${bad.slice(0, 2).map(w => `"${w}"`).join(', ')}${in5 ? ` the card says "${in5[0]}"` : ''}`); }
    const numbers = new Set([...Object.values(r.NOTES).flat(), ...Object.values(r.NAMES), ...Object.values(r.LINES)].flatMap(t => t.match(/\d[\d.,]*\d|\d/g) || [])), may = ['41.7', '31.5', '65', '23', '300', '1']; say([...numbers].every(n => may.includes(n)) && ['41.7', '31.5', '65'].every(n => numbers.has(n)), `the only numbers in the names, the notes and the narration are ${[...numbers].join(', ')}`);
    const panel5 = [...of(r.check)].join(' '); say(/The molecules are real\. The wall is generated to measured geometry\./.test(panel5) && /The crossing is shown, not simulated\./.test(panel5), 'the check panel says at its foot, at both sizes: the molecules are real, the wall is generated to measured geometry, the crossing is shown, not simulated');
    say(/The molecules are real, read from the bisoprolol file/.test(whole) && /generated to the geometry measured around the receptor: 41\.7 angstrom from phosphate to phosphate, a greasy belt of 31\.5 angstrom, and 65 square angstrom for each lipid/.test(whole) && /A real gut wall membrane has a different mix of lipids\./.test(whole) && /crossing is shown, not simulated/.test(whole) && /Press the Menu button, then Resume/.test(whole), 'the page says the same before he enters, that a real gut wall membrane has a different mix of lipids, and what to do when no controllers come'); say(/A real gut wall membrane has a different mix of lipids\./.test(r.NOTES.wall[1]) && Object.values(r.NOTES).every(([, t]) => sentences(t) >= 2 && sentences(t) <= 3), 'so does the note of the wall, and every note has two or three sentences');
    return [say.ok, `${words.length} different texts were written on the screens so far: ${out.join('; ')}`];
  };

  // ================ the free molecules, and the hands ================
  // the gap between the balls of this molecule and the nearest atom of the wall, in angstrom; less than 0 is that they run into each other. whole: as if no lipid had stood aside
  const clearOf5 = (m, whole = false) => { const A = atomsOf(m).map(p => toWall(p).divideScalar(S)), c = midOf(m).divideScalar(S); let gap = 99; for (const L of lipids()) { const [u, v] = whole ? [0, 0] : aside(L); if (Math.hypot(L.x - c.x, L.y + u - c.y, L.z - v - c.z) > L.reach + 14) continue; for (const a of L.row < WHOLE ? L.own : L.heads) for (let i = 0; i < A.length; i++) gap = Math.min(gap, Math.hypot(a.x - A[i].x, a.y + u - A[i].y, a.z - v - A[i].z) - a.r - mol[i].r); } return gap; };
  // A hand that holds one goes to a new place in a straight line, as fast as it is told, and keeps its turn. off: where the molecule hangs, in the hand's own frame
  const offOf = (side, m) => D.world(m.group).applyMatrix4(relative(side)), turnOf5 = side => D.slot(side).controller.getWorldQuaternion(new (R().THREE).Quaternion());
  const moveHand = async (side, to, speed = 0.6, each = null) => { const p0 = handOf(side), n = Math.max(1, Math.ceil(p0.distanceTo(to) / speed * 72)); for (let i = 1; i <= n; i++) { D.hold[side] = { p: D.toDevice(p0.clone().lerp(to, i / n)), q: D.hold[side].q }; D.pose(side); await D.step(); if (each) each(i, n); } };
  const carry = (side, off, [x, y, z], speed, each) => moveHand(side, toRoom(x, y, z).sub(off.clone().applyQuaternion(turnOf5(side))), speed, each);
  // takes one on the gut side and brings it to a place in the frame of the wall: first beside the wall, then behind the cut, then there. He himself stands before the cut
  const bring = async (side, [x, y, z], near = false) => {
    let one = null; for (let k = 0; k < 3 && !one; k++) { await before5([-1.0, -1.15, -0.85][k], 1.25, [0.05, -0.1, 0.25][k], -0.1); one = await takeOne(side, near && !k); } if (!one) return null; const m = one.m, off = offOf(side, m), idle = other(side); look(toRoom(0.5, 0, 1.05).setY(1.65), turnNow() + PHI + 0.1, -0.15); await D.step(1); if (!held5(idle)) { D.place(idle, D.rest(idle), D.rest(idle).add(down())); await D.step(1); }
    await carry(side, off, [-0.5, y, Math.max(z, 0.35)], 1.2); await carry(side, off, [Math.min(x, -0.45), y, z], 0.8); if (x > -0.45) await carry(side, off, [x, y, z], 0.5); return held5(side) === m.group ? m : null;
  };
  const release = async side => { xr.controllers[side].updateButtonValue('squeeze', 0); let n = 0; while (held5(side) && n++ < 12) await D.step(); };

  // The frames in which the page begins to call a molecule something else: it comes out of the haze, goes into the wall, is out of it, and has drifted away. In none of them may
  // it do anything but go on as it went in the frame before
  T.handover = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), M = r.THREE, seen = { 'coming>gut': 0, 'gut>cross': 0, 'cross>blood': 0, 'blood>fading': 0 }, last = new Map(); let jolt = 0, twist = 0, pale = 0, listed = 0; await noPanels(); await before5();
    for (let t = 0; t < 72 * 60 * 6 && Object.values(seen).some(n => n < 4); t++) {
      await D.step(); for (const m of r.loose.all) {
        const p = D.world(m.group), q = m.group.getWorldQuaternion(new M.Quaternion()), fade = r.loose.material.uniforms.uOwn.value[m.w].x, b = last.get(m.w), go = b ? p.clone().sub(b.p) : null, turn = b ? 2 * Math.acos(Math.min(1, Math.abs(q.dot(b.q)))) : 0, k = b && `${b.state}>${m.state}`;
        if (k in seen && b.go) { seen[k]++; jolt = Math.max(jolt, go.distanceTo(b.go)); twist = Math.max(twist, Math.abs(turn - b.turn)); pale = Math.max(pale, Math.abs(fade - b.fade)); if (r.INTERACTIVE.filter(o => o === m.group).length !== (LISTED.includes(m.state) ? 1 : 0)) listed++; } last.set(m.w, { state: m.state, p, q, go, turn, fade });
      }
    }
    say(Object.values(seen).every(n => n >= 4), `it was looked at in the frame in which ${seen['coming>gut']} molecules came within reach, ${seen['gut>cross']} went into the wall, ${seen['cross>blood']} were clear of it again and ${seen['blood>fading']} had drifted away`); say(jolt < 5e-4 && twist < 0.01 && pale < 0.02, `each goes on as it went in the frame before, to ${mm(jolt)} and ${deg(twist).toFixed(2)}°, and grows no paler at once`); say(!listed, 'in the same frame it is in the list of what can be taken, or it is not any more');
    return [say.ok, out.join('; ')];
  });
  // for the picture of it: two frames before one is in the wall, or clear of it, the last frame before that, and the first one after it
  let handed = null;
  T.shotHandover = async k => {
    const r = R(), spots = m => eyesNow().flatMap(e => atomsOf(m).map((p, t) => outline(e, p, mol[t].r * S * 1.1))).filter(q => q && q.every(([x, y]) => x > 0 && y > 0 && x < innerWidth && y < innerHeight));
    if (k === 0) { T.blind(true); await noPanels(); await before5(0.1, 1.3, -0.1, -0.1); const handed5 = new Map(), soon = () => { for (const x of r.loose.live) { const q = midOf(x), v = handed5.get(x.w); handed5.set(x.w, q.x); if (v === undefined || x.fade || inHand(x)) continue; const next = q.x + (q.x - v) * 2.5; if (x.state === 'gut' && x.lane && x.in && q.x < -0.2 && next > -0.2 || x.state === 'cross' && x.dir > 0 && q.x < WIDE + 0.36 && next > WIDE + 0.36) return x; } return null; }; const m = await waitFor(soon, 72 * 120); if (!m) return false; handed = { m, state: m.state }; T.blind(false); await still(); return true; }
    if (k === 1) { T.blind(true); let n = 0; const q = () => midOf(handed.m).x, x0 = q(); await D.step(1); const v = q() - x0, edge = handed.state === 'gut' ? -0.2 : WIDE + 0.36; while (q() + v * 1.05 < edge && n < 4) { await D.step(1); n++; } T.blind(false); await still(); return handed.m.state === handed.state ? n + 1 : 0; }
    T.blind(true); let n = 0; while (handed.m.state === handed.state && n < 3) { await D.step(1); n++; } T.blind(false); await still(); return { came: handed.m.state !== handed.state && n <= 3, frames: n, spots: spots(handed.m) };
  };

  // One that is moving: taken from afar or near by, held, turned, let go. What he sees may not jump, and afterwards it drifts on
  const gripIt = async (side, m, near, each = null) => {            // the hand follows it, as a person's does, and the grip closes over four frames
    let last = D.world(m.group), jump = 0, at = 0, early5 = false; const sizes = [];
    for (let i = 0; i < 44; i++) {
      if (D.slot(side).holding !== m.group) { const A = atomsOf(m); if (near) { const p = D.world(m.group), e = R().head.position, from = p.clone().addScaledVector(e.clone().sub(p).normalize(), 0.03).add(D.V(0, -0.02, 0)); D.place(side, from, p); } else { const from = D.rest(side), a = A.find(q => { const f = first(from, q); return f && f.m === m; }) || D.world(m.group); D.place(side, from, a); } }
      if (i > 3) xr.controllers[side].updateButtonValue('squeeze', Math.min(1, (i - 3) / 4)); const was5 = D.slot(side).holding === m.group; await D.step(); const p = D.world(m.group), d = p.distanceTo(last); if (D.slot(side).holding === m.group && !was5) { at = d; early5 = box('grab'); } jump = Math.max(jump, d); last = p; sizes.push(m.group.getWorldScale(D.V()).x); if (each) each(i);
    }
    if (window.SWALLOWED) await D.step(6); return { took: D.slot(side).holding === m.group, at, jump, early: early5, resized: Math.max(...sizes.map(s => Math.abs(s / S - 1))) };
  };
  const canTake = async (side, near, where = 'gut') => waitFor(() => { const e = R().head.position, from = D.rest(side); return freeNow().filter(m => m.state === where && m.since > 0.3 && (!m.let || m.since > 3)).map(m => ({ m, p: D.world(m.group) })).filter(({ m, p }) => inSight(p) && p.distanceTo(e) < (near ? 1.15 : 1.9) && p.distanceTo(e) > 0.5 && p.y > 0.5 && (near ? freeNow().every(o => o === m || D.world(o.group).distanceTo(p) > 0.42) : atomsOf(m).some(q => first(from, q)?.m === m))).sort((a, b) => a.p.distanceTo(e) - b.p.distanceTo(e))[0]?.m; }, 72 * 90);
  // near by: he walks up to one that drifts by itself, until it is 0.8 m before his eyes, and looks at it
  const walkTo = async where => { const m = await waitFor(() => freeNow().filter(m => m.state === where && !m.lane && m.since > 0.3 && (!m.let || m.since > 3) && freeNow().every(o => o === m || D.world(o.group).distanceTo(D.world(m.group)) > 0.45)).sort((a, b) => D.world(a.group).distanceTo(R().head.position) - D.world(b.group).distanceTo(R().head.position))[0], 72 * 60); if (!m) return; const p = D.world(m.group), w = midOf(m), to = toRoom(w.x + (where === 'gut' ? -0.25 : 0.25), 0, w.z + 0.8).setY(1.6).sub(p), at = p.clone().addScaledVector(to.setY(0).normalize(), 0.8).setY(1.6), d = p.clone().sub(at); look(at, Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))); await rest(); };
  // One in the hand. While his finger closes another one can drift before it, and then that one is taken: he lets go of it, and tries again
  T.instead = 0;
  const takeOne = async (side, near = false, where = 'gut') => {
    for (let i = 0; i < 6; i++) {
      if (near) await walkTo(where); const m = await canTake(side, near, where); if (!m) return null; const far = D.world(m.group).distanceTo(D.rest(side)), gap = clearOf5(m), grabbable = m.group.userData.interaction.grabbable, g = await gripIt(side, m, near); if (g.took) return { m, g, far, gap, grabbable };
      T.instead++; await letGo(); await rest(); await D.step(40);
    }
    return null;
  };
  // afterwards: it goes on by itself, and is never still
  const drifts = async (m, frames = 72 * 4) => { const p0 = D.world(m.group); let last = p0, way = 0, slow = 0, slowest = 0, most = 0, far = 0, n = 0; for (; n < frames && m.state !== 'none'; n++) { await D.step(); const p = D.world(m.group), v = p.distanceTo(last) * CLOCK.hz; way += p.distanceTo(last); slow = v < 0.012 ? slow + 1 : 0; slowest = Math.max(slowest, slow); most = Math.max(most, v); last = p; far = Math.max(far, p.distanceTo(p0)); } return { way, far, still: slowest / 72, most, n }; };
  T.take = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), M = r.THREE; await noPanels(); const had = box('grab'); let firstBox = null;
    for (const near of [false, true]) for (const side of both) {
      await before5(side === 'left' ? -0.95 : -1.1, 1.3, 0.05); const one = await takeOne(side, near); if (!one) { say(false, `${side} hand ${near ? 'near by' : 'from afar'}: none was taken, he holds ${held5(side)?.name}`); await letGo(); continue; } const { m, g, far, gap, grabbable } = one;
      // in the hand it follows every turn of it, and its atoms are still those of the file
      const rel = relative(side).multiply(m.group.matrixWorld.clone()); let slip = 0, off = 0; const h = D.hold[side], p1 = h.p.clone(), q1 = h.q.clone(), before = D.V().setFromMatrixPosition(rel), place = near || before.length() > 0.25; for (let i = 1; i <= 60; i++) { D.hold[side] = { p: p1.clone().add(D.V(side === 'left' ? 0.004 * i : -0.004 * i, 0.002 * i, 0.001 * i)), q: new M.Quaternion().setFromEuler(new M.Euler(0.02 * i, 0.03 * i, -0.014 * i)).multiply(q1) }; D.pose(side); await D.step(); m.group.updateWorldMatrix(true, false); slip = Math.max(slip, apart(relative(side).multiply(m.group.matrixWorld.clone()), rel)); } const A = atomsOf(m), B = sent(m); off = Math.max(...A.map((a, i) => a.distanceTo(B[i]))); const turn = deg(2 * Math.acos(Math.min(1, Math.abs(q1.dot(D.hold[side].q))))), ticked = box('grab');
      // let go with the hand at rest: not one jump, and on it goes
      await D.step(12); const p0 = D.world(m.group); xr.controllers[side].updateButtonValue('squeeze', 0); let n = 0; while (D.slot(side).holding && n++ < 12) await D.step(); const d0 = D.world(m.group).distanceTo(p0); const d = await drifts(m); if (!firstBox) firstBox = [g.early, ticked];
      say(grabbable && gap > 1 && g.at < (near ? 0.002 : 0.02 * far + 0.003) && g.jump < (near ? 0.003 : 0.11 * far) && g.resized < 1e-6 && place && slip < 1e-5 && off < 1e-6 && turn > 90 && d0 < 0.004 && d.far > 0.08 && d.still < 0.25 && d.most < 0.3 && d.n > 72 * 2, `${side} hand, ${near ? 'near by' : `from ${far.toFixed(2)} m`}: it was ${gap > 20 ? 'far from' : `${gap.toFixed(1)} Å clear of`} the wall, moved ${mm(g.at, 1)} in the frame in which it was taken and never more than ${mm(g.jump, 1)}, ${near ? 'stays as it was gripped' : 'comes to a place before the hand'}, turned with the hand by ${turn.toFixed(0)}° and slipped ${slip.toExponential(0)}; let go it moved ${mm(d0, 1)} in that frame, and was ${(d.far * 100).toFixed(0)} cm further on after ${(d.n / 72).toFixed(0)} s, never still`); await rest();
    }
    if (!had) say(!firstBox?.[0] && firstBox?.[1], 'box 5 was open when the grip closed and ticked when the molecule had come along with the hand');
    // thrown at the wall it keeps the swing for a moment, turns away, and goes on as the others do: nothing crosses by being thrown
    await before5(-1.35, 0.5, -0.9); const { m, g: g5 } = await takeOne('right') || {}; if (!m) { say(false, 'none was taken to be thrown'); return [say.ok, out.join('; ')]; } const off5 = offOf('right', m); await carry('right', off5, [-1.25, 0.05, -0.3], 0.8); await carry('right', off5, [-0.75, 0.05, -0.3], 1.4); xr.controllers.right.updateButtonValue('squeeze', 0); await D.step(4); let deep = 9, top = 0, last = D.world(m.group); for (let i = 0; i < 72 * 6 && m.state === 'gut'; i++) { await D.step(); const p = D.world(m.group); top = Math.max(top, p.distanceTo(last) * 72); last = p; deep = Math.min(deep, -midOf(m).x); } say(g5.took && top > 0.12 && top < 0.7 && deep > 0.1 && !inHand(m) && m.side < 0, `thrown at the wall it flies at ${top.toFixed(2)} m/s at first, turns away, and its middle stays ${deep.toFixed(2)} m before the face`);
    if (T.instead) out.push(`${T.instead} times another one drifted before it while the grip closed, and was taken instead`);
    return [say.ok, out.join('; ')];
  });

  // Nothing of the wall can be taken: not with the hand on a lipid, and not with the laser on it. And a molecule that has drifted away cannot be taken any more
  T.stuck = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); let tries = 0, took = 0, other5 = 0, afar = 0; const wrong = [], all = lipids();
    const can = () => r.INTERACTIVE.filter(o => o.userData.interaction.grabbable && seenNow(o)), bad = () => can().filter(o => { const m = o.userData.interaction.loose; return !m || !LISTED.includes(m.state); }).map(o => o.name);
    for (let i = 0; i < 36; i++) {
      const side = both[i % 2], touch = i % 3 !== 2, [x, z, yaw] = [[-0.6, 0.5, -0.4], [0.5, 0.6, 0], [1.2, 0.6, 0.1], [-0.55, -0.3, -1.3], [2.15, -0.1, 1.2], [...HOME, -PHI]][i % 6]; await before5(x + (dice() - 0.5) * 0.2, z, yaw, -0.15); let e = null; for (let k = 0; k < 400 && !e; k++) { const L = all[Math.floor(dice() * 300)], list = drawnOf(L); if (!list) continue; const c = ballRoom(L, list[Math.floor(dice() * list.length)]); if (!inSight(c) || c.distanceTo(D.rest(side)) > (touch ? 1.1 : 2.2)) continue; const f = first(D.rest(side), c); if (f?.L) e = f; } if (!e) continue;
      const from = touch ? e.point.clone().addScaledVector(D.rest(side).sub(e.point).normalize(), 0.01) : D.rest(side); D.place(side, from, e.point); await D.step(2); wrong.push(...bad()); await D.grip(side, true); tries++; if (!touch) afar++; const h = held5(side); if (h) { const m = h.userData.interaction.loose; if (!m || !LISTED.includes(m.state)) took++; else other5++; } await letGo();
    }
    say(tries >= 30 && took === 0 && !wrong.length, `${tries} grips on lipids, ${tries - afar} with the hand on them and ${afar} with the laser: none came out of the wall${other5 ? `, and ${other5} times a molecule was near enough and was taken instead` : ''}`);
    let way = 0, caught = 0; await before5(2.1, 1.2, 0.1, -0.1); for (let k = 0; k < 3; k++) { const m = await waitFor(() => r.loose.live.find(x => x.state === 'fading' && x.fade < 0.3), 72 * 120); if (!m) continue; for (let i = 0; i < 3 && m.state === 'fading'; i++) { const p = D.world(m.group); D.place('right', p.clone().add(D.V(0, 0.02, 0.05)), p); await D.step(1); xr.controllers.right.updateButtonValue('squeeze', 1); await D.step(3); way++; if (held5('right') === m.group) caught++; xr.controllers.right.updateButtonValue('squeeze', 0); await D.step(6); } } await letGo(); say(way >= 5 && caught === 0, `${way} grips on molecules that had drifted away and were fading: none was taken`);
    return [say.ok, out.join('; ')];
  });

  // The same one in both hands: turned and never resized. Then a different one in each hand, let go one after the other
  T.twoHands = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); await before5(-1.0, 1.3, 0.05); const { m, g } = await takeOne('right'), at = D.world(m.group), side = D.V(-0.12, 0.02, 0.05); D.place('left', at.clone().add(side), at); await D.step(3); await D.grip('left', true); const two = held5('left') === m.group && held5('right') === m.group; const L = D.hold.left.p.clone(), K = D.hold.right.p.clone(); let size = 0; const q0 = m.group.getWorldQuaternion(new r.THREE.Quaternion()), between = () => handOf('left').sub(handOf('right')).normalize(), line0 = between();
    for (let i = 1; i <= 40; i++) { D.hold.left.p = L.clone().add(D.V(-0.006 * i, 0.004 * i, 0)); D.hold.right.p = K.clone().add(D.V(0.005 * i, -0.003 * i, 0)); D.pose('left'); D.pose('right'); await D.step(); size = Math.max(size, Math.abs(m.group.getWorldScale(D.V()).x / S - 1)); } const turn = deg(2 * Math.acos(Math.min(1, Math.abs(q0.dot(m.group.getWorldQuaternion(new r.THREE.Quaternion())))))), A = atomsOf(m), B = sent(m), off = Math.max(...A.map((a, i) => a.distanceTo(B[i]))), line = deg(line0.angleTo(between()));
    say(g.took && two && size < 1e-6 && off < 1e-6 && turn > 2 && Math.abs(turn - line) < 1, `one molecule in both hands, pulled apart by 44 cm: turned by ${turn.toFixed(1)}°, as the line between the hands was, ${line.toFixed(1)}°, resized by ${(size * 1e6).toFixed(2)} millionths`); await D.grip('right', false); const stays = held5('left') === m.group && !held5('right'); const p = D.world(m.group); await D.grip('left', false); const d = await drifts(m, 72 * 3); say(stays && d.far > 0.06 && d.still < 0.25 && Math.abs(m.group.getWorldScale(D.V()).x / S - 1) < 1e-6, `one hand lets go and the other one keeps it; then it drifts on, ${(d.far * 100).toFixed(0)} cm in ${(d.n / 72).toFixed(0)} s`); void p;
    return [say.ok, out.join('; ')];
  });
  T.oneEach = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await noPanels(); await before5(-1.0, 1.3, 0.05); const { m: a, g } = await takeOne('right'); D.place('right', D.rest('right').add(D.V(0.12, 0.05, 0)), D.rest('right').add(D.V(0.3, 0.1, -1).applyAxisAngle(UPRIGHT(), r.head.yaw))); await D.step(4); const { m: b, g: h } = await takeOne('left'); const both5 = held5('right') === a.group && held5('left') === b?.group && a !== b; await D.step(60); const mix = held5('right') === a.group && held5('left') === b.group, n = r.loose.live.length;
    say(g.took && h?.took && both5 && mix && n <= MOST, `a different one in each hand, and ${n} in flight with them`); const pb = D.world(b.group); await D.grip('right', false); const moved5 = D.world(b.group).distanceTo(pb), other = held5('left') === b.group && moved5 < 1e-6; const d = await drifts(a, 72 * 3); say(other && d.far > 0.04 && d.still < 0.25, `the right one is let go and drifts on, ${(d.far * 100).toFixed(0)} cm in ${(d.n / 72).toFixed(0)} s, and the left one stays in its hand${other ? '' : `, BUT MOVED ${mm(moved5)}, he holds ${held5('left')?.name}`}`); await D.grip('left', false); const e = await drifts(b, 72 * 3); say(e.far > 0.04 && e.still < 0.25 && !held5('left') && !held5('right'), `then the left one does, ${(e.far * 100).toFixed(0)} cm`);
    return [say.ok, out.join('; ')];
  });

  // ================ the wall is crossed ================
  const countNow = () => { const o = { gut: 0, wall: 0, blood: 0 }; for (const m of R().loose.live) { const x = midOf(m).x; o[x < 0 ? 'gut' : x > WIDE ? 'blood' : 'wall']++; } return o; };
  // When he comes down the blood side is empty, and nothing is in the wall. Whatever is there later has crossed the wall before his eyes
  T.empty = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), rows = []; let early = 0; await noPanels();
    for (let k = 0; k < 3; k++) { await goTo('human'); await goTo('wall', true); const c = countNow(), n0 = W.through; let t = 0; while (W.through === n0 && t++ < 72 * 60) { await D.step(); if (W.through === n0 && r.loose.live.some(m => midOf(m).x > WIDE + 0.06)) early++; } rows.push({ c, t: t / 72 }); }
    say(rows.every(k => k.c.blood === 0 && k.c.wall === 0 && k.c.gut >= 5), `three times he comes down: ${rows.map(k => `${k.c.gut} molecules on the gut side, ${k.c.wall} in the wall, ${k.c.blood} on the blood side`).join('; ')}`); say(!early && rows.every(k => k.t > 5 && k.t < 60), `the blood side stays empty until the first one has come through the wall, after ${rows.map(k => k.t.toFixed(0)).join(', ')} s`);
    return [say.ok, out.join('; ')];
  });

  // One molecule that crosses by itself, followed on every frame: one path, with no jump, through the headgroups, the tails and the headgroups again, slow enough to follow, in the sheet and
  // not beside it. It lies along the tails, the lipids make way, he can see it all the way, and on the other side it drifts away
  let axis5 = null;
  const axisOf = () => { if (axis5) return axis5; let most = 0; for (const a of mol) for (const b of mol) { const v = D.V(a.x - b.x, a.y - b.y, a.z - b.z); if (v.length() > most) { most = v.length(); axis5 = v; } } return axis5.normalize(); };
  const layerOf = x => { const d = Math.abs(x / S - HALF); return d > HALF ? (x < 0 ? 'gut' : 'blood') : d > measured.belt / 2 ? 'head' : 'tails'; };
  T.path = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), M = r.THREE, had = box('cross'), did = new Set(); await noPanels(); await goTo('human'); await goTo('wall'); await before5(0.15, 1.3, -0.15, -0.12);
    for (let k = 0; k < 3; k++) {
      const m = await waitFor(() => r.loose.live.find(x => x.lane && x.state === 'gut' && midOf(x).x < -0.3 && !inHand(x) && !did.has(x)), 72 * 60); if (!m) { say(false, 'none set out'); break; } did.add(m);
      const o = { step: 0, turn: 0, back: 9, high: -9, low: 9, tilt: 0, layers: [], n: 0, gap: 99, gap0: 99, touch: 0, touch0: 0, looks: 0, seen: 0, y: [] }; let last = D.world(m.group), q0 = m.group.getWorldQuaternion(new M.Quaternion()), x0 = midOf(m).x;
      for (let t = 0; t < 72 * 60 && !(m.state === 'blood' && m.since > 3) && m.state !== 'none'; t++) {
        await D.step(); const p = D.world(m.group), q = m.group.getWorldQuaternion(new M.Quaternion()), w = midOf(m), layer = layerOf(w.x); o.step = Math.max(o.step, p.distanceTo(last)); o.turn = Math.max(o.turn, 2 * Math.acos(Math.min(1, Math.abs(q.dot(q0))))); last = p; q0 = q; if (o.layers.at(-1) !== layer) o.layers.push(layer);
        if (layer === 'head' || layer === 'tails') { o.n++; o.back = Math.min(o.back, w.x - x0); o.high = Math.max(o.high, w.z); o.low = Math.min(o.low, w.z); o.y.push(w.y); if (layer === 'tails') { const a = axisOf().clone().applyQuaternion(q), t5 = toRoom(1, 0, 0).sub(AT()); o.tilt = Math.max(o.tilt, Math.acos(Math.min(1, Math.abs(a.dot(t5))))); } if (o.n % 60 === 30) { const g = clearOf5(m), g0 = clearOf5(m, true); o.gap = Math.min(o.gap, g); o.gap0 = Math.min(o.gap0, g0); o.touch += Math.min(0, g); o.touch0 += Math.min(0, g0); const e = r.head.position, A = atomsOf(m); o.seen += A.filter(a => first(e, a)?.m === m).length / A.length; o.looks++; } } x0 = w.x;
      }
      const end = midOf(m).x - WIDE, secs = o.n / 72, order = o.layers.join(); say(order === 'gut,head,tails,head,blood' && o.step < 0.003 && o.back > 0.0005 && o.turn < 0.022 && o.high < -0.029 && o.low > -0.25 && secs > 6 && secs < 20 && end > 0.3, `number ${k + 1} goes ${o.layers.map(l => ({ gut: 'from the gut side', head: 'through the headgroups', tails: 'through the tails', blood: 'out on the blood side' })[l]).join(', ')}; ${o.n} frames in the wall, never more than ${mm(o.step)} and ${deg(o.turn).toFixed(2)}° in one of them, always onwards, between ${(-o.high * 100).toFixed(0)} and ${(-o.low * 100).toFixed(0)} cm behind the cut, and ${(end * 100).toFixed(0)} cm beyond it three seconds later${order === 'gut,head,tails,head,blood' ? '' : ` BUT ${order}`}`);
      say(o.tilt < 0.5 && o.gap > -2.4 && o.touch > 0.7 * o.touch0 && o.gap0 < -2.5, `it lies along the tails to ${deg(o.tilt).toFixed(0)}°; the lipids stand aside: a ball of it runs into one of theirs by ${(-o.touch / o.looks).toFixed(1)} Å on average and ${(-o.gap).toFixed(1)} Å at most, it would be ${(-o.touch0 / o.looks).toFixed(1)} and ${(-o.gap0).toFixed(1)} Å`); say(o.seen / o.looks > 0.35, `from before the cut he sees ${(100 * o.seen / o.looks).toFixed(0)}% of its atoms while it is in there`);
    }
    say(box('cross') === had, 'box 6 does not tick for one that crosses by itself'); return [say.ok, out.join('; ')];
  });

  // By hand: let go on the gut side; pushed in and drawn back out; pushed through and let go on the blood side; and faster than the wall lets anything go. Never a jump, and always with either hand
  T.push = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), had = box('cross'); await noPanels(); let ticked = null;
    const track = (m, off, side) => { const o = { step: 0, lag: 0, inWall: 0, thread: 0, bare: 0, last: D.world(m.group) }; o.see = () => { const p = D.world(m.group), w = midOf(m), want = off.clone().applyMatrix4(D.slot(side).controller.matrixWorld), lag = want.distanceTo(p); o.step = Math.max(o.step, p.distanceTo(o.last)); if (w.x > 0.02 && w.x < WIDE - 0.02) o.inWall = Math.max(o.inWall, p.distanceTo(o.last)); o.last = p; o.lag = Math.max(o.lag, lag); o.now = lag; if (lag > 0.12 && inHand(m)) { if (seenNow(r.threads.all[0])) o.thread++; else o.bare++; } if (!had && box('cross') && ticked === null) ticked = w.x; }; return o; };
    for (const side of both) {
      const y = side === 'left' ? 0.22 : 0.02; let m = await bring(side, [-0.42, y, -0.12]); if (!m) { say(false, `${side} hand: none was taken`); continue; } await D.step(20);
      let p0 = D.world(m.group); await release(side); let d0 = D.world(m.group).distanceTo(p0), d = await drifts(m, 72 * 5); say(d0 < 0.004 && d.far > 0.06 && d.still < 0.25 && m.state === 'gut' && midOf(m).x < -0.05, `${side} hand, let go on the gut side 42 cm before the face: it moves ${mm(d0, 1)} in that frame and drifts on there, ${(d.far * 100).toFixed(0)} cm in ${(d.n / 72).toFixed(0)} s`);
      m = await bring(side, [-0.45, y, -0.12]); if (!m) { say(false, 'none was taken to be drawn back'); continue; } let off = offOf(side, m), o = track(m, off, side); const was5 = box('cross'); await carry(side, off, [0.55, y, -0.12], 0.4, o.see); const deep = midOf(m).x; await carry(side, off, [-0.45, y, -0.12], 0.4, o.see); await D.step(20); p0 = D.world(m.group); await release(side); d0 = D.world(m.group).distanceTo(p0); d = await drifts(m, 72 * 3); say(deep > 0.5 && o.step < 0.4 / 72 * 1.1 + 2e-4 && o.lag < 0.01 && d0 < 0.004 && m.state === 'gut' && midOf(m).x < 0 && box('cross') === was5, `pushed ${(deep * 100).toFixed(0)} cm into the wall and drawn back out, it is on the gut side as before, and box 6 stays as it was`);
      m = await bring(side, [-0.45, y, -0.12]); if (!m) { say(false, 'none'); continue; } off = offOf(side, m); o = track(m, off, side); await carry(side, off, [WIDE + 0.5, y, -0.12], 0.4, o.see); const over = midOf(m).x, still5 = inHand(m); await D.step(12); p0 = D.world(m.group); await release(side); d0 = D.world(m.group).distanceTo(p0); d = await drifts(m, 72 * 4); say(still5 && over > WIDE + 0.45 && o.step < 0.4 / 72 * 1.1 + 2e-4 && o.lag < 0.01 && d0 < 0.004 && d.far > 0.06 && d.still < 0.25 && ['blood', 'fading'].includes(m.state) && midOf(m).x > WIDE, `pushed through at 0.4 m/s it stays in the hand all the way, never more than ${mm(o.step, 1)} in one frame and ${mm(o.lag, 1)} from where the hand has it; let go on the blood side it moves ${mm(d0, 1)} in that frame and drifts on, ${(d.far * 100).toFixed(0)} cm in ${(d.n / 72).toFixed(0)} s`);
      m = await bring(side, [-0.45, y, -0.12]); if (!m) { say(false, 'none'); continue; } off = offOf(side, m); o = track(m, off, side); await carry(side, off, [WIDE + 0.5, y, -0.12], 3, o.see); const behind = o.lag, before = o.step; o.step = 0; let n = 0; while (o.now > 0.005 && n++ < 72 * 8) { await D.step(); o.see(); } o.after = o.step; o.step = Math.max(before, o.step); const there = inHand(m) && midOf(m).x; await release(side); say(behind > 0.8 && there > WIDE + 0.45 && n > 72 && n < 72 * 6 && o.inWall < 0.56 / 72 * 1.05 && o.step < 3 / 72 * 1.05 && o.after < 0.03 && o.thread > 60 && o.bare === 0, `when the hand goes through at 3 m/s the molecule is ${(behind * 100).toFixed(0)} cm behind it, never goes faster than ${(o.inWall * 72).toFixed(2)} m/s in the wall, is still in the hand, and is with it again after ${(n / 72).toFixed(1)} s; it is never further on in one frame than the hand itself, ${mm(o.step, 1)}, and ${mm(o.after, 1)} once the hand is at rest; a thread shows all the while that the hand has it`); await rest();
    }
    if (!had) say(ticked !== null && ticked > WIDE + 0.3 && ticked < WIDE + 0.45, `box 6 ticked when the first one that was pushed through was ${ticked === null ? 'NEVER' : ((ticked - WIDE) * 100).toFixed(0)} cm clear of the wall on the blood side`);
    // pushed in far behind the cut, where nobody could see it: it slides along the face to where one can see into the wall, and goes in there
    { const m = await bring('right', [-0.45, 0.05, -1.0]); if (!m) say(false, 'none'); else { const off = offOf('right', m); let deep = 9, most = 0, last = D.world(m.group); const see = () => { const w = midOf(m), p = D.world(m.group); most = Math.max(most, p.distanceTo(last)); last = p; if (w.x > 0.02) deep = Math.min(deep, w.z); }; await carry('right', off, [0.8, 0.05, -1.0], 0.5, see); for (let i = 0; i < 72 * 3; i++) { await D.step(); see(); } const w = midOf(m); await release('right'); say(w.x > 0.7 && w.z > -0.25 && deep > -0.36 && most < 0.012, `pushed at the face 1 m behind the cut it slides along the face, goes in ${(-deep * 100).toFixed(0)} cm behind the cut and is ${(-w.z * 100).toFixed(0)} cm behind it in the middle of the wall, where one can see it`); } }
    return [say.ok, out.join('; ')];
  });

  // Left part way through: wherever the hand lets go of it, it goes on and comes out. And while it is in there it can be taken, by the laser and by the hand
  T.inside = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), rows = []; await noPanels(); let jump = 0;
    const on = async (m, to) => { let n = 0, slow = 0, worst = 0, last = D.world(m.group), step5 = 0; while (n < 72 * 40 && !(to === 'gut' ? midOf(m).x < -0.34 : midOf(m).x > WIDE + 0.34)) { await D.step(); n++; const p = D.world(m.group), d = p.distanceTo(last); step5 = Math.max(step5, d); slow = d * 72 < 0.02 ? slow + 1 : 0; worst = Math.max(worst, slow); last = p; if (m.state === 'none') break; } return { t: n / 72, still: worst / 72, step: step5, ok: n < 72 * 40 && m.state !== 'none' }; };
    for (const [side, x, back] of [['right', 0.03], ['left', 0.25], ['right', 0.6], ['left', 0.85], ['right', 1.2], ['left', 1.5], ['right', 0.5, true], ['left', 1.1, true]]) {
      const y = side === 'left' ? 0.2 : 0.05, m = await bring(side, [x, y, -0.12]); if (!m) { rows.push({ x, ok: false }); continue; } if (!back) await D.step(40); const x0 = midOf(m).x, p0 = D.world(m.group);
      if (back) { const u = toRoom(-1, 0, 0).sub(AT()); let n = 0; while (n++ < 40 && held5(side)) { if (n === 20) xr.controllers[side].updateButtonValue('squeeze', 0); const h = handOf(side).addScaledVector(u, 0.4 / 72); D.hold[side] = { p: D.toDevice(h), q: D.hold[side].q }; D.pose(side); await D.step(); } } else { await release(side); jump = Math.max(jump, D.world(m.group).distanceTo(p0)); }
      const state = m.state, o = await on(m, back ? 'gut' : 'blood'); rows.push({ x: x0, back, state, ...o });
    }
    say(rows.every(k => k.ok && k.state === 'cross' && k.still < 0.3 && k.step < 0.006 && k.t < 26) && jump < 0.004, `let go part way through, ${rows.map(k => `${(k.x * 100).toFixed(0)} cm in ${k.back ? 'and being drawn back: out on the gut side' : 'with the hand still: out on the blood side'} after ${k.ok ? k.t.toFixed(0) : 'NEVER, '} s`).join('; ')}. None stood still, and none moved by more than ${mm(jump, 1)} in the frame in which it was let go`);
    // taken while it crosses by itself
    for (const near of [false, true]) for (const side of both) {
      await before5(near ? 0.7 : 0.3, near ? 0.75 : 1.3, 0, -0.15); const m = await waitFor(() => { const e = r.head.position; return r.loose.live.find(x => { const w = midOf(x); return x.state === 'cross' && !inHand(x) && w.x > 0.3 && w.x < 1.0 && inSight(D.world(x.group)) && D.world(x.group).distanceTo(e) > 0.5 && (near || atomsOf(x).some(a => first(D.rest(side), a)?.m === x)); }); }, 72 * 90); if (!m) { say(false, 'none was in the wall'); continue; }
      const g = await gripIt(side, m, near), w = midOf(m), side5 = m.side; await D.step(30); const stays = midOf(m).distanceTo(w); await release(side); const o = await on(m, 'blood'); say(g.took && g.jump < 0.004 && side5 === 0 && w.x > 0.25 && w.x < 1.4 && stays < 0.003 && o.ok && o.still < 0.3, `one that crosses by itself is taken ${near ? 'with the hand on it' : 'from afar'} by the ${side} hand ${(w.x * 100).toFixed(0)} cm into the wall: never more than ${mm(g.jump, 1)} in one frame, it stays there as long as he holds it, and let go it comes out after ${o.t.toFixed(0)} s`); await rest();
    }
    say(W.longest < 30, `over the whole run none that nobody held was in the wall for longer than ${W.longest.toFixed(0)} s`); return [say.ok, out.join('; ')];
  });

  // No way round. The wall is cut open towards him and goes on in front of the cut, where it is not drawn. A hand that goes from one side to the other there takes nothing along: the molecule
  // stays at the face until the hand is beyond the other one or close to the cut, and then it goes through the sheet. Watched on every frame: see watchLoose
  T.gaps = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), M = r.THREE, t0 = W.round, c0 = W.through; await noPanels(); const rows = []; let tried = 0;
    const settle5 = async (m, side, off, frames = 72 * 9) => { let n = 0; while (n++ < frames && off.clone().applyMatrix4(D.slot(side).controller.matrixWorld).distanceTo(D.world(m.group)) > 0.01) await D.step(); return n / 72; };
    for (const [side, y, z, speed] of [['right', 0.0, 0.7, 0.8], ['left', 0.35, 0.5, 1.5], ['right', -0.25, 0.42, 0.5], ['left', 0.1, 0.25, 0.6], ['right', 0.75, 0.6, 1.0]]) {
      const m = await bring(side, [-0.45, y, z]); if (!m) { rows.push('none'); continue; } tried++; const off = offOf(side, m); await carry(side, off, [0.9, y, z], speed); await D.step(30); const w = midOf(m), net = seenNow(r.limit.mesh), at = z > 0.35 ? w.x < 0 && w.x > -0.1 && net : w.x > 0 || w.z < z - 0.1; await carry(side, off, [WIDE + 0.6, y, z], speed); const t = await settle5(m, side, off), q = midOf(m); await release(side); rows.push(at && q.x > WIDE + 0.4 && !inHand(m) ? null : `${side} ${y} ${z}: ${w.toArray().map(v => v.toFixed(2))}, ${net}, ${q.toArray().map(v => v.toFixed(2))}, ${t}`); await rest();
    }
    say(rows.every(k => k === null) && tried === 5, `a hand carries one from the gut side to the blood side before the cut, 25 to 70 cm from it, at five heights: as long as the hand is before the cut the molecule is held back at the face, and a net shows that the wall goes on there; when the hand is beyond it, the molecule goes through the sheet and comes to the hand ${rows.filter(Boolean).join('; ')}`);
    { const m = await bring('right', [-0.5, 0.1, 0.6]), off = offOf('right', m), q = turnOf5('right'), to = toRoom(WIDE + 0.6, 0.1, 0.6).sub(off.clone().applyQuaternion(q)); D.hold.right = { p: D.toDevice(to), q: D.hold.right.q }; D.pose('right'); let last = D.world(m.group), n = 0; await D.step(); let most = D.world(m.group).distanceTo(last); last = D.world(m.group); while (n++ < 72 * 9 && off.clone().applyMatrix4(D.slot('right').controller.matrixWorld).distanceTo(D.world(m.group)) > 0.01) { await D.step(); const p = D.world(m.group); most = Math.max(most, p.distanceTo(last)); last = p; } say(midOf(m).x > WIDE + 0.4 && inHand(m) && most < 0.045, `the hand is on the other side from one frame to the next: the molecule does not jump along, ${mm(most, 0)} at most in one frame, and comes after it through the sheet`); await release('right'); await rest(); }
    { const m = await bring('left', [-0.5, 0.1, 0.6]), off = offOf('left', m), q = turnOf5('left'), to = toRoom(WIDE + 0.6, 0.1, 0.6).sub(off.clone().applyQuaternion(q)), p0 = D.world(m.group); xr.controllers.left.updateButtonValue('squeeze', 0); D.hold.left = { p: D.toDevice(to), q: D.hold.left.q }; D.pose('left'); await D.step(); const far = D.world(m.group).distanceTo(p0); await D.step(72 * 3); say(!inHand(m) && far < 0.02 && midOf(m).x < 0 && m.state === 'gut', `and when it lets go in that same frame, the molecule stays on the gut side, ${mm(far, 0)} from where it was`); await rest(); }
    { await before5(-1.0, 1.3, 0.05); const one = await takeOne('right'), m = one.m, off = offOf('right', m), x0 = toWall(r.head.position).x; let n = 0, least = 9; while (toWall(r.head.position).x < WIDE + 1.0 && n++ < 400) { await D.stick('left', 1, 0, 1); least = Math.min(least, outside(r.head.position)); } await D.stick('left', 0, 0, 2); await settle5(m, 'right', off); const q = midOf(m); await release('right'); say(x0 < -0.9 && q.x > WIDE && least > CLOSEST - 1e-3, `he walks round before the cut with one in his hand, ${(toWall(r.head.position).x - x0).toFixed(1)} m: it goes through the sheet, and is at his hand on the other side`); await rest(); }
    { await before5(0.15, 0.95, 1.5, -0.1); const one = await takeOne('right'); if (!one) say(false, 'none to turn with'); else { const m = one.m, x0 = midOf(m).x; for (let i = 0; i < 6; i++) { await D.stick('right', 1, 0, 4); await D.stick('right', 0, 0, 8); } await D.step(72 * 3); const x1 = midOf(m).x; await release('right'); say(x0 < 0 && !inHand(m), `he turns round before the cut with one in his hand, six times by 30°: it was at ${x0.toFixed(2)} m and is at ${x1.toFixed(2)} m`); } await rest(); }
    { await before5(-1.0, 1.3, 0.05); const one = await takeOne('left'), m = one.m, off = offOf('left', m), from = D.rest('right'), met = []; let land = null;
      // the arc ends at the first thing that it meets, and a molecule may be in its way: then he aims at another place, as anybody would
      for (const [x, z, up] of [[0.8, 1.3, 0], [0.8, 1.3, 0.1], [0.8, 1.3, -0.1], [0.8, 1.3, 0.2], [0.5, 1.6, 0], [0.5, 1.0, 0.05], [0.4, 1.9, 0], [1.1, 1.0, 0.1], [0.5, 1.3, 0.3], [0.45, 0.8, 0.1]]) {
        D.place('right', from, toRoom(WIDE + x, 0, z).setY(from.y - 0.02 + up)); await D.step(2); await D.stick('right', 0.1, -1, 6); land = r.walker.landing?.clone(); if (land && toWall(land).x > WIDE + 0.3) break;
        const end = new M.Matrix4(); r.walker.arc.getMatrixAt(r.walker.arc.count - 1, end); met.push(toWall(D.V().setFromMatrixPosition(end)).toArray().map(v => +v.toFixed(2)).join(' ')); land = null; await D.stick('right', 1, 0, 1); await D.stick('right', 0, 0, 3); await D.step(36);
      }
      await D.stick('right', 0, 0, 3); const h = toWall(r.head.position).x; await settle5(m, 'left', off); const q = midOf(m); await release('left'); say(h > WIDE && q.x > WIDE, `he jumps to the other side with one in his hand, to ${h.toFixed(1)} m: it comes after him through the sheet ${h > WIDE ? '' : `no place to land: the arcs ended at ${met.join(', ')}, the wall is turned by ${deg(turnNow()).toFixed(0)}°, he stands at ${r.head.position.toArray().map(v => v.toFixed(2))}`}`); await rest(); }
    { await before5(-1.0, 1.25, 0.05); const one = await takeOne('right'), m = one.m, at = D.world(m.group); D.place('left', at.clone().add(D.V(-0.12, 0.02, 0.05)), at); await D.step(3); await D.grip('left', true); const two = held5('left') === m.group && held5('right') === m.group, L = handOf('left'), K = handOf('right'), go = toRoom(WIDE + 0.7, 0, 0.5).sub(toRoom(midOf(m).x, 0, midOf(m).z)); for (let i = 1; i <= 150; i++) { for (const [s, p] of [['left', L], ['right', K]]) { D.hold[s] = { p: D.toDevice(p.clone().addScaledVector(go, i / 150)), q: D.hold[s].q }; D.pose(s); } await D.step(); } await D.step(72 * 6); const q = midOf(m), size = Math.abs(m.group.getWorldScale(D.V()).x / S - 1); await letGo(); say(two && q.x > WIDE && size < 1e-6, `with both hands on it as well, and its size stays as it is`); await rest(); }
    { const m = await bring('right', [-0.45, 0.1, 0.6]), off = offOf('right', m); await carry('right', off, [0.7, 0.1, 0.6], 1.0); await D.step(20); const x0 = midOf(m).x; await release('right'); const d = await drifts(m, 72 * 5); say(x0 < 0 && midOf(m).x < 0 && m.state === 'gut' && d.far > 0.05, `let go while the hand is before the cut, it is still on the gut side and drifts on there`); await rest(); }
    { const m = await bring('right', [-1.0, 0.1, 0.6]), off = offOf('right', m); await carry('right', off, [-0.15, 0.1, 0.6], 2.5); await release('right'); const d = await drifts(m, 72 * 6); say(midOf(m).x < 0 && m.state === 'gut' && d.most < 0.8, `thrown across before the cut at 2.5 m/s, it turns round at the face`); await rest(); }
    say(W.round === t0 && W.through > c0 + 4, `in all of this no molecule was ever before the cut between the two faces, and the ${W.through - c0} that reached the blood side went through the sheet ${W.round === t0 ? '' : JSON.stringify(W.where)}`); void M;
    return [say.ok, out.join('; ')];
  });

  // Boxes 5 and 6 tick when the thing has happened, and not for something that only looks like it
  T.boxes = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), had = [box('grab'), box('cross')]; if (had.some(Boolean)) return [false, `ticked before the test began: ${boxes().join(', ')}`]; await noPanels(); await goTo('human'); await goTo('wall'); await before5(0.3, 1.3, 0, -0.15);
    const c0 = W.through; await waitFor(() => W.through > c0, 72 * 60); await D.step(72 * 2); say(W.through > c0 && !box('cross') && !box('grab'), 'one crosses by itself: both stay open');
    { const m = await waitFor(() => r.loose.live.find(x => { const w = midOf(x); return x.state === 'cross' && w.x > 0.2 && w.x < 0.9 && atomsOf(x).some(a => first(D.rest('right'), a)?.m === x); }), 72 * 90), g = await gripIt('right', m, false), off = offOf('right', m), w = midOf(m); await carry('right', off, [w.x + 0.3, w.y, -0.12], 0.4); await D.step(20); say(g.took && midOf(m).x > w.x + 0.25 && !box('grab'), 'one that is taken in the wall and comes with the hand was not in the fluid: box 5 stays open'); await release('right'); await rest(); }
    { await before5(-1.0, 1.25, 0.05); const one = await takeOne('right', true); await D.step(40); const a = box('grab'); await moveHand('right', handOf('right').add(D.V(0, 0.1, 0)), 0.5); const b = box('grab'); await moveHand('right', handOf('right').add(D.V(-0.1, 0.12, 0)), 0.5); await D.step(3); say(one && !a && !b && box('grab'), 'one is taken in the fluid: box 5 is open while it only hangs in the hand, and ticks when it has come along'); await release('right'); await rest(); }
    { const m = await bring('left', [0.4, 0.1, -0.12]), off = offOf('left', m); await carry('left', off, [-0.45, 0.1, -0.12], 0.5); await release('left'); await D.step(72 * 2); say(m.state === 'gut' && !box('cross'), 'pushed in and drawn back out: box 6 stays open'); await rest(); }
    { await before5(WIDE + 1.0, 1.3, 0.05); const one = await takeOne('right', false, 'blood'); if (!one) say(false, 'none was on the blood side'); else { const m = one.m, off = offOf('right', m); await carry('right', off, [WIDE + 0.5, 0.05, 0.3], 1.0); await carry('right', off, [WIDE + 0.45, 0.05, -0.12], 0.8); await carry('right', off, [-0.5, 0.05, -0.12], 0.5); await D.step(30); say(midOf(m).x < -0.4 && !box('cross'), 'pushed through from the blood side to the gut side: box 6 stays open'); await release('right'); } await rest(); }
    { const m = await bring('right', [0.35, 0.05, -0.12]); await D.step(10); await release('right'); let n = 0, at = null, early = null; while (n++ < 72 * 30 && at === null) { await D.step(); if (box('cross')) at = midOf(m).x; else early = midOf(m).x; } say(at !== null && at > WIDE + 0.3 && early > WIDE, `pushed into the wall from the gut side and let go there: box 6 ticks when it comes out, ${at === null ? 'NEVER' : ((at - WIDE) * 100).toFixed(0)} cm clear of the wall on the blood side`); await rest(); }
    return [say.ok, out.join('; ')];
  });

  // Both hands push one after another through, as fast as they can, while others cross by themselves. The number in flight stays within its limit, and the gut side never runs out
  T.flight = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), a = { ...W }, N = 16; await noPanels(); await goTo('human'); await goTo('wall'); let done = 0; const c0 = W.through; W.least = 99; const t0 = performance.now();
    for (let k = 0; k < N; k++) { const side = both[k % 2], y = [0.05, 0.3, -0.2][k % 3], m = await bring(side, [-0.45, y, -0.12], k % 4 === 3); if (!m) continue; const off = offOf(side, m); await carry(side, off, [WIDE + 0.5, y, -0.12], 0.9); await D.step(50); if (midOf(m).x > WIDE) done++; await release(side); }
    const t = (performance.now() - t0) / 1000, c = k => W[k] - a[k]; say(done >= N - 2, `${done} of ${N} were pushed through one after another in ${(t / 60).toFixed(1)} minutes, and ${W.through - c0 - done} more crossed by themselves`); say(W.most <= MOST && c('off') === 0 && W.least >= 2, `never more than ${W.most} in flight, the limit is ${MOST}, and never fewer than ${W.least} on the gut side`); say(c('list') === 0 && c('early') === 0 && c('round') === 0 && c('leapt') === 0 && c('still') === 0, 'the list of what can be taken was right in every frame, and none leapt, hung still or went round the sheet');
    return [say.ok, out.join('; ')];
  });

  // The number on the wrist during the move, on every frame, down and up, standing and sitting
  T.wristMove = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await goTo('wall'); let frames = 0, kinds = 0;
    for (const y of [1.65, 1.2]) for (const dir of ['up', 'down']) {
      const at = R().travel.stop.key === 'human' ? D.V(0, 0, 0) : MID(), t = R().travel.stop.key === 'human' ? 0 : turnNow(); await noPanels(); look(at.setY(y), t, -0.45); await rest(); await panel(); wristUp(1, [-1, -0.35, 0.15], [-0.12, -0.12, -0.36]); await D.step(14); const first5 = bar()?.number, f = await ride(['right']); if (!f.F) { say(false, f.why); continue; }
      const read = f.F.filter(k => k.bar), wrong = read.filter(k => k.bar !== written(k.nm) + ' nm').length, num = read.map(k => +k.bar.replace(/[, nm]/g, '')), way = dir === 'down' ? 1 : -1, even = num.every((v, i) => !i || (v - num[i - 1]) * way <= 0), want = [written(inNm(y, dir === 'down' ? TRUE_SIZE : S)), written(inNm(y, dir === 'down' ? S : TRUE_SIZE))].map(v => v + ' nm'); frames += read.length; kinds += new Set(read.map(k => k.bar)).size;
      say(fine(f) && read.length > 170 && !wrong && even && first5 === want[0] && read.at(-1).bar === want[1], `on the way ${dir}, his eyes at ${y} m: read on ${read.length} of ${f.F.length} frames, from ${read[0].bar} to ${read.at(-1).bar}, ${wrong} wrong${first5 === want[0] && read.at(-1).bar === want[1] ? '' : ` BUT ${want.join(' to ')} was worked out here`}`);
    }
    void r; await goTo('wall'); return [say.ok, `${out.join('; ')}; ${frames} frames and ${kinds} different numbers, each one his height in the molecular world as it is in that frame`];
  });

  // for the picture of them: where every atom that nothing hides has to be in each eye. 0 as it is, 1 without the free molecules, 2 again as it is
  T.shotLoose = async k => {
    const r = R(); if (k === 1) { hide(r.loose.mesh, true); await still(); return null; } if (k === 2) { hide(r.loose.mesh, false); return null; }
    T.blind(true); await noPanels(); await before5(-1.05, 1.5, -0.05, -0.1); for (const s of both) D.place(s, D.rest(s).add(D.V(s === 'left' ? -0.4 : 0.4, -0.2, 0.5)), D.rest(s).add(D.V(0, -1, 0.6))); await D.step(1); let out = null;
    for (let i = 0; i < 14; i++) {                                 // until enough of them stand before him, with their nitrogen towards him
      T.blind(true); await D.step(90); await waitFor(() => freeNow().filter(m => inSight(D.world(m.group)) && plain5(m)).length >= 3 && !seenNow(r.line.object), 72 * 300);
      T.blind(false); await still(); out = lookLoose(); const n = e => out.eyes.reduce((s, k5) => s + k5.atoms.filter(a => a[2] === e).length, 0); if (n('C') >= 30 && n('N') >= 2 && n('O') >= 4) break;
    }
    return out;
  };
  const plain5 = m => m.state === 'gut' && !m.fade && !m.lane && midOf(m).x < -0.45 && m.since > 2 && D.world(m.group).distanceTo(R().head.position) < 1.9;      // on the gut side the wall never stands before one, and so near the fluid does not pale it
  const lookLoose = () => {
    const r = R();
    const list = r.loose.live.map(m => ({ m, at: atomsOf(m), mid: D.world(m.group) })), plates = r.input.slots.map(s => D.world(s.controller));
    return { eyes: eyesNow().map(e => {
      const inside = q => q && q[0] > e.e * innerWidth / 2 + 6 && q[0] < (e.e + 1) * innerWidth / 2 - 6 && q[1] > 6 && q[1] < innerHeight - 6, out = { clear: [], all: [], atoms: [], molecules: 0 };
      const hidden = (p, m) => list.some(o => o.m !== m && o.at.some((q, t) => { const d = p.clone().sub(e.at), far = d.length(); d.divideScalar(far); const v = q.clone().sub(e.at), s = v.dot(d); return s > 0 && s < far && Math.sqrt(Math.max(0, v.lengthSq() - s * s)) < mol[t].r * S * 1.9; }));
      const freeOf = (o, t, q) => { const d = q.clone().sub(e.at), far = d.length(); d.divideScalar(far); return !o.at.some((w, j) => { if (j === t) return false; const v = w.clone().sub(e.at), s = v.dot(d), c2 = v.lengthSq() - s * s, r2 = (mol[j].r * S * 1.02) ** 2; return c2 < r2 && s - Math.sqrt(r2 - c2) < far; }); };      // does no other atom of the same molecule stand before this spot?
      for (const o of list) {
        let any = false; const clear = plain5(o.m) && !plates.some(c => c.distanceTo(o.mid) < 0.2);
        o.at.forEach((p, t) => {
          const r5 = mol[t].r * S, all = outline(e, p, r5 * 1.06), q = e.to(p); if (!q || !all) return; out.all.push(all); if (!inside(q) || !clear || hidden(p, o.m)) return; any = true; out.clear.push(outline(e, p, r5 * 0.93));
          // a spot on it that can be seen, and that looks towards the eye
          const n = e.at.clone().sub(p).normalize(), u = D.V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u); for (const [a, b] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) { const spot = p.clone().addScaledVector(n, r5 * Math.sqrt(1 - a * a - b * b)).addScaledVector(u, r5 * a).addScaledVector(v, r5 * b); if (freeOf(o, t, spot)) { const w = e.to(spot); if (inside(w)) { out.atoms.push([...w, mol[t].e]); break; } } }
        });
        if (any) out.molecules++;
      }
      return out; }) };
  };

  // for the picture: where the lipids end and the wall goes on as a picture of them. 0 as it is, 1 without the picture, 2 again as it is. Places on the face of the gut side, each with
  // what has to be there: part of the picture or not
  T.shotJoin = async k => {
    const r = R(); if (k === 1) { hide(r.far.mesh, true); await still(); return null; } if (k === 2) { hide(r.far.mesh, false); return null; }
    T.blind(true); await noPanels(); await before5(-0.95, -2.1, -0.3, 0.1); for (const s of both) D.place(s, D.rest(s).add(D.V(s === 'left' ? -0.3 : 0.3, -0.4, 0.5)), D.rest(s).add(D.V(0, -1, 0.6))); await D.until(() => !seenNow(r.line.object), 400); T.blind(false); await still(); const out = [], E = REAL(), list = alive().map(atomsOf);
    for (const e of eyesNow()) for (let i = 0, n = 0; i < 6000 && n < 400; i++) {
      const y = -0.7 + 2.6 * dice(), z = -4.5 - 1.5 * dice(), there = -z > E.deep; if (Math.abs(-z - E.deep) < 0.05) continue; const at = toRoom(-0.001, y, z), px = e.to(at); if (!px || px[0] < e.e * innerWidth / 2 + 5 || px[0] > (e.e + 1) * innerWidth / 2 - 5 || px[1] < 5 || px[1] > innerHeight - 5) continue;
      const far = at.distanceTo(e.at), d = at.clone().sub(e.at).normalize(), f = first(e.at, at, null, true); if (f && f.distance < far + 0.02 && there) continue; if (list.some(A => A.some((p, t) => { const v = p.clone().sub(e.at), q = v.dot(d); return q > 0 && Math.sqrt(Math.max(0, v.lengthSq() - q * q)) < mol[t].r * S + 0.01; }))) continue; n++; out.push([px[0], px[1], there]);
    }
    return out;
  };
  // for the picture: places on the lipids, seen from before the cut, each with the part that it belongs to. Only places that nothing hides and that look towards the eye and the light
  T.shotWall = async () => {
    T.blind(true); await noPanels(); await before5(0.25, 1.2, -0.1, -0.1); for (const s of both) D.place(s, D.rest(s).add(D.V(s === 'left' ? -0.4 : 0.4, -0.3, 0.5)), D.rest(s).add(D.V(0, -1, 0.6))); await D.step(3); T.blind(false); await still(); const all = lipids(), list = alive().map(atomsOf);
    return eyesNow().map(e => { const out = [], n5 = {}; for (let i = 0; i < 9000 && out.length < 120; i++) { const L = all[Math.floor(dice() * 144)], a = drawnOf(L)[Math.floor(dice() * drawnOf(L).length)], c = ballRoom(L, a); if ((n5[a.part] || 0) >= 30) continue; const f = first(e.at, c); if (f?.L !== L || f.a !== a || f.distance > 2.2) continue; const q = e.to(f.point), n = f.point.clone().sub(c).normalize(); if (!q || q[0] < e.e * innerWidth / 2 + 6 || q[0] > (e.e + 1) * innerWidth / 2 - 6 || q[1] < 6 || q[1] > innerHeight - 6 || n.dot(e.at.clone().sub(f.point).normalize()) < 0.9 || n.y < 0) continue; n5[a.part] = (n5[a.part] || 0) + 1; out.push([...q, a.part]); } void list; return out; });
  };

  // ================ a long visit ================
  // Twenty minutes at the wall, with everything watched on every frame. He looks about, walks a little, takes one now and then, pushes one through now and then, and the panel is open for a while
  T.longrun = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), MIN = 20, hist = Array(MOST + 2).fill(0), a = { ...W }, waits = []; let since = 0, frames = 0, seen = 0, taken = 0, pushed = 0, crossing = 0, met5 = 0, clear5 = 99; await noPanels(); await goTo('human'); await goTo('wall'); await before5(); const c0 = W.through; let c1 = c0; W.least = 99; W.longest = W.slowest = 0;
    for (let t = 0; t < MIN * 60 * 72; t++) {
      { const u = t / 72, turn = turnNow(); if (t % 4320 === 0) { if (Math.floor(u / 60) % 4 === 1) await panel(); else await noPanels(); } look(toRoom(HOME[0] + 0.35 * Math.sin(u / 37), 0, HOME[1] + 0.25 * Math.sin(u / 23)).setY(1.62 + 0.06 * Math.sin(u / 11)), turn + 0.5 * Math.sin(u / 17), -0.1 + 0.15 * Math.sin(u / 9)); if (t % 12 === 0) for (const s of both) if (!held5(s)) D.place(s, D.rest(s), D.rest(s).add(down())); }
      if (t % (72 * 75) === 72 * 40) { const side = both[taken % 2]; await before5(-1.0, 1.25, 0.05); const one = await takeOne(side); if (one) { taken++; await D.step(72 * 2); await letGo(); await rest(); } }
      if (t % (72 * 200) === 72 * 100) { const side = both[pushed % 2], m = await bring(side, [-0.45, 0.1, -0.12]); if (m) { const off = offOf(side, m); await carry(side, off, [0.7, 0.1, -0.12], 0.5); await release(side); pushed++; await rest(); } }
      await D.step(); frames++; const live = r.loose.live; hist[live.length]++; since += 1 / 72; if (W.through !== c1) { waits.push(since); since = 0; c1 = W.through; } if (live.some(m => { const q = midOf(m); return q.x > 0 && q.x < WIDE; })) crossing++; seen += live.some(m => inSight(D.world(m.group)) && D.world(m.group).distanceTo(r.head.position) < 2.4) ? 1 : 0;
      if (t % 24 === 0) for (const m of live) if (!inHand(m) && ['gut', 'blood'].includes(m.state) && !m.lane && (!m.let || m.since > 3) && midOf(m).z < 0.4) { const g = clearOf5(m); met5++; clear5 = Math.min(clear5, g); }
    }
    waits.sort((p, q) => p - q); const n = W.through - c0, mid = waits[Math.floor(waits.length / 2)], most = waits.at(-1), c = k => W[k] - a[k], mean = hist.reduce((s, x, i) => s + x * i, 0) / hist.reduce((s, x) => s + x); T.long = { n, most, mean };
    say(n > MIN * 5 && most < 30, `in ${MIN} minutes ${n} molecules crossed the wall, and it was never empty for long: there was one in it for ${(100 * crossing / frames).toFixed(0)}% of the time`); say(hist.slice(MOST + 1).every(x => !x) && W.most <= MOST && hist.findLastIndex(x => x > 0) >= 10, `never more than ${hist.findLastIndex(x => x > 0)} in flight at one time, ${mean.toFixed(1)} on average, the limit is ${MOST}, and never fewer than ${W.least} on the gut side`); say(W.least >= 3, 'the gut side does not run out'); say(seen > 0.97 * frames, `at least one of them is in his view for ${(100 * seen / frames).toFixed(0)}% of the time`);
    say(W.longest < 30 && W.slowest < 40, `none that nobody held was in the wall for longer than ${W.longest.toFixed(0)} s, or on its way there for longer than ${W.slowest.toFixed(0)} s`); say(clear5 > -0.3 && met5 > 1000, `those that drift keep clear of the wall: in ${met5} looks none came nearer to an atom of it than ${clear5.toFixed(1)} Å`); say(taken >= 12 && pushed >= 4, `${taken} were taken and let go meanwhile, and ${pushed} were pushed in and left there`); say(c('list') === 0 && c('early') === 0 && c('round') === 0 && c('born') === 0 && c('leapt') === 0 && c('still') === 0 && c('resized') === 0, `the list of what can be pointed at and taken was right in every frame, none went round the sheet, none began anywhere but on the gut side, none leapt, none hung still, none changed its size ${W.where.length ? JSON.stringify(W.where.slice(-3)) : ''}`);
    return [say.ok, out.join('; ')];
  });
  // up and down again: everything is as it was when he came the first time
  T.wholeAgain = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), key = () => r.loose.live.map(m => `${m.w}:${m.state}:${D.world(m.group).sub(AT()).toArray().map(v => v.toFixed(4))}`).join(); const state = async () => { await goTo('human'); await D.step(40); const ready = r.loose.ahead <= 0, still5 = r.wall.whole.every(l => Math.abs(r.wall.aside[l.id * 4]) + Math.abs(r.wall.aside[l.id * 4 + 1]) < 1e-6); await middle(); await push('travel'); await D.until(() => !r.travel.moving, 400); return { ready, still5, key: key(), c: countNow() }; };
    const a = await state(); await D.step(72 * 40); const later = key(), moved = countNow(); const b = await state(); say(a.key === b.key && a.key !== later && a.c.gut >= 5 && !a.c.wall && !a.c.blood && moved.wall + moved.blood > 0 && a.ready && b.ready && a.still5 && b.still5, `each time he comes down it is the same: ${a.c.gut} molecules on the gut side, in the same places, none in the wall, the blood side empty, and every lipid in its place. It had changed in between, and it was ready 40 frames after he had gone up`);
    // and it goes on as it did the first time, whatever he had left behind when he went up
    const ways = []; let idle = 0; for (const more of [25, 41, 58]) { await state(); idle += r.loose.all.filter(m => m.state === 'none' && m.lane).length; const n5 = W.through; await D.step(72 * 70); ways.push(W.through - n5 + countNow().wall); await D.step(72 * more); } say(Math.min(...ways) >= 5 && Math.max(...ways) - Math.min(...ways) <= 1 && !idle, `70 s after he had come down ${ways.join(', ')} molecules had crossed or were in the wall, in three visits, however long he had stayed before, and ${idle ? idle : 'none'} of those that had gone still had its turn`); await goTo('wall'); return [say.ok, out.join('; ')];
  });

  // Box 8: real frames, and only at the wall while a molecule is crossing
  T.frames = async () => quietly(async () => {
    const r = R(), w = r.witness, hz = CLOCK.hz, log = []; let ok = true; const open = () => !box('frames'), told = t => log.push(`${t}: ${open() ? 'open' : 'TICKED'}, ${w.held.toFixed(1)} s`), busy = () => r.loose.live.some(m => { const x = midOf(m).x; return x > -0.2 && x < WIDE + 0.36 && m.state === 'cross'; });
    if (!open()) return [false, 'ticked before the test began'];
    CLOCK.hz = 72; await goTo('human'); await D.step(72 * 14); ok &&= open() && w.held === 0; told('72 fps for 14 s at human size'); await goTo('wall'); let n = 0, wrong = 0; while (!busy() && n++ < 72 * 30) { await D.step(); if (w.held > 0) wrong++; } ok &&= n > 72 * 4 && !wrong && open(); told(`${(n / 72).toFixed(0)} s at the wall while none crosses`);
    CLOCK.hz = 60; await D.step(60 * 12); ok &&= open() && w.held === 0 && busy() === w.crossing; told('60 fps for 12 s with molecules crossing'); CLOCK.hz = 72; await waitFor(() => w.held > 0.5, 72 * 60); await D.step(72 * 5); ok &&= open() && w.held > 4 && w.crossing; told('72 fps for 5 s there'); CLOCK.hz = 36; await D.step(40); CLOCK.hz = 72; await D.step(36); ok &&= open() && w.held < 1.5; told('one second at 36');
    n = 0; let row = 0, longest = 0; while (open() && n < 72 * 60) { await D.step(1); n++; row = busy() ? row + 1 : 0; longest = Math.max(longest, row); } ok &&= n > 72 * 9 && !open() && longest > 72 * 9.5 && w.crossing; log.push(`ticked after ${(n / 72).toFixed(1)} s more at 72, with a molecule in the wall all the last ten seconds`); CLOCK.hz = hz; return [ok, log.join('; ')];
  });

  // ================ texts, panels, walking ================
  // Three texts at most. The first ones in the order of the desk stay, the others wait and come back
  T.texts = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await shutNote(); await noPanels(); await before5(); await D.until(() => !seenNow(r.line.object), 400); await panel(); await D.tap('left', 'y-button'); await D.step(3); await rest(); await aimKind('right', 'head'); await D.step(1); const one = texts(); say(one.length === 3 && ['check', 'diagnostics', 'name'].every(k => one.includes(k)), `both panels open and something pointed at: ${one.join(', ')}`);
    wristUp(1, [-1, -0.35, 0.15], [-0.08, -0.14, -0.36]); await D.step(16); const two = texts(); say(two.length === 3 && two.includes('wrist') && !two.includes('name'), `he turns his wrist up: ${two.join(', ')}`);
    await aimKind('right', 'tails'); await press('right'); const three = texts(); say(three.length === 3 && three.includes('wrist') && three.includes('note') && three.includes('check') && !three.includes('diagnostics'), `he opens a note as well: ${three.join(', ')}`);
    wristDown(); await D.step(16); const four = texts(); say(four.length === 3 && four.includes('diagnostics'), `he turns the wrist down: ${four.join(', ')}`); await shutNote(); await D.tap('left', 'y-button'); await rest(); say(texts().length <= 3 && !r.diagnostics.visible, 'and closes them again'); return [say.ok, out.join('; ')];
  });

  // The panel, called wherever he stands at the wall: both buttons in reach of both hands, and it stands neither in the wall nor in a line that has to stay free
  const SPOTS5 = [[...HOME, -PHI], [0.8, 0.9, 0], [0.2, 0.55, 0.3], [-0.6, -0.4, -1.2], [-0.5, 0.3, -2.6], [2.2, 0.1, 1.1], [1.9, 1.3, 0.6], [0.6, 2.6, 2.6]];
  // is a panel free: every point of it outside the wall, and not in the way from his eyes or a hand to what he came to look at?
  const freePanel = p => { const P = target(), e = R().head.position, c = cornersOf(p.object, p.width, p.height), eye = meets(e, P, c), hands = both.map(s => meets(handOf(s), P, c)); let deep = 9; if (R().travel.stop.key !== 'human') for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) deep = Math.min(deep, outside(D.V(u * p.width / 2, v * p.height / 2, 0).applyMatrix4(p.object.matrixWorld))); return { ok: !(eye !== null && eye < 1) && hands.every(t => t === null || t > 1) && deep > 0.02, deep, eye, hands }; };
  T.callPanel = async () => quietly(async () => {
    const r = R(), P = r.check, out = []; let ok = true, waited = 0;
    for (const [x, far, yaw] of SPOTS5) {
      await noPanels(); await before5(x, far, yaw); const gap5 = outside(R().head.position); await panel(); const hits = []; for (const side of both) for (const b of P.buttons) { D.place(side, D.rest(side), D.centre(P, b)); await D.step(2); const s = D.slot(side); let n5 = 0; while (!(s.hit?.spec.name === 'device check' && P.hovered(b)) && n5 < 72 * 3 && s.hit?.spec.loose) { n5++; await D.step(); } waited = Math.max(waited, n5); hits.push(s.hit?.spec.name === 'device check' && P.hovered(b)); D.place(side, D.rest(side), D.rest(side).add(down())); } await D.step(2);
      const n = hits.filter(Boolean).length, f = freePanel(P), good = n === 4 && f.ok && P.buttons.length === 2; ok &&= good; out.push(`${gap5.toFixed(1)} m from the wall, ${x < 0 ? 'on the gut side' : x > WIDE ? 'on the blood side' : 'before the cut'}, turned ${deg(yaw).toFixed(0)}°: ${n} of 4, the panel ${f.deep.toFixed(2)} m from the wall${good ? '' : ' WRONG ' + JSON.stringify(f)}`);
    }
    return [ok, `buttons in reach of both hands, and the panel in no line that has to stay free: ${out.join('; ')}. A molecule between the hand and a button gave way after ${(waited / 72).toFixed(1)} s at most`];
  });
  T.zones = async () => quietly(async () => { const z = R().witness.zone; await goTo('human'); await D.step(72 * 5); await goTo('wall'); await before5(); await waitFor(() => R().loose.crossing.length > 0); await D.step(72 * 5); await before5(-1.0, 1.3, 0.05); await takeOne('right'); await D.step(90); await letGo(); return [z.small.n > 300 && z.moving.n > 150 && z.wall.n > 300 && z.holding.n > 60 && z.crossing.n > 300, `frames counted: at human size ${z.small.n}, during the moves ${z.moving.n}, at the wall ${z.wall.n}, there with something in the hand ${z.holding.n}, and there with molecules crossing ${z.crossing.n}`]; });
  T.panels = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; for (const stop of ['wall', 'human']) { await goTo(stop); await noPanels(); await D.tap('right', 'b-button'); const a = r.diagnostics.visible; await D.tap('right', 'b-button'); const b = r.diagnostics.visible; await D.tap('right', 'a-button'); await D.step(4); if (!r.check.visible) await D.tap('right', 'a-button'); const d = r.check.object.position.distanceTo(r.head.position), up = r.check.visible; await D.tap('right', 'a-button'); const gone = !r.check.visible; await D.tap('left', 'x-button'); await D.step(2); const g = a !== b && up && gone && r.check.visible && d < 1.3; ok &&= g; out.push(`${stop === 'human' ? 'at human size' : 'at the wall'}: B shows and hides the diagnostics, A and X bring the check panel to ${d.toFixed(2)} m and take it away${g ? '' : ' WRONG'}`); } await goTo('wall'); return [ok, out.join('; ')];
  });

  // A jump: never into the wall, and onto free floor exactly where the ring is
  T.teleport = async () => quietly(async () => {
    const r = R(), h = r.head.position, w = r.walker, out = [], say = says(out); await noPanels(); const jump = async at => { D.place('right', D.rest('right'), at); await D.step(2); await D.stick('right', 0.1, -1, 6); const land = w.landing?.clone() || null, p = h.clone(); await D.stick('right', 0, 0, 3); return { land, moved: h.distanceTo(p), miss: land ? Math.hypot(h.x - land.x, h.z - land.z) : null }; };
    let landed = 0; const into = [[...HOME, -PHI, 0.5, 0, -0.5], [...HOME, -PHI, 0.6, -0.7, -0.4], [0.8, 1.3, 0, 0.8, 0, -0.5], [0.8, 1.3, 0, 1.2, 0.5, -0.5], [-1.2, -0.6, -1.5, 0.5, -0.2, -0.7], [2.9, -0.5, 1.5, 1.1, 0, -0.8]]; for (const [x, z, yaw, tx, ty, tz] of into) { await before5(x, z, yaw); const j = await jump(toRoom(tx, ty, tz)); if (j.land || j.moved > 1e-6) landed++; } say(!landed, `aimed at the wall in ${into.length} places, from the gut side, from before the cut and from the blood side, the arc is refused, and he stays where he is`);
    // onto the floor at the very foot of the wall: he comes no nearer than with the stick
    let close = 9, tries = 0; for (const [x, z, yaw, tx, tz] of [[0.8, 1.6, 0, 0.8, 0.1], [0.3, 1.6, 0, 0.3, 0.25], [-1.6, -0.4, -1.5, -0.12, -0.5], [-1.6, 0.9, -0.9, -0.1, 0.1], [3.0, 0.2, 1.3, WIDE + 0.15, -0.3]]) { await before5(x, z, yaw); const j = await jump(toRoom(tx, -AT().y, tz).add(D.V(0, 0.22, 0))); if (j.land) { tries++; close = Math.min(close, outside(h)); } } say(tries >= 2 && close > CLOSEST - 1e-6 && close < 1, `${tries} jumps to the foot of it end ${close.toFixed(2)} m from the wall at the nearest`);
    await before5(HOME[0], HOME[1], Math.PI - PHI); await D.step(3); const y = r.head.yaw, free = await jump(D.rest('right').add(D.V(-Math.sin(y), -0.45, -Math.cos(y)))); say(free.land && free.miss < 0.001 && free.moved > 1, `onto free floor it takes him ${free.moved.toFixed(2)} m, ${mm(free.miss || 0)} from the ring`); return [say.ok, out.join('; ')];
  });
  // The stick stops before the wall, on all three of its sides, and takes him round its corners. His own steps still go where they go, and then the stick does not throw him out
  T.wall = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), gap = () => outside(r.head.position); await noPanels(); let least = 9; const ends = []; for (const [x, z, yaw] of [[0.2, 1.4, 0], [0.8, 1.4, 0], [1.4, 1.4, 0], [-1.5, -0.5, -Math.PI / 2], [-1.5, -1.5, -1.2], [WIDE + 1.3, -0.5, Math.PI / 2]]) { await before5(x, z, yaw); let n = 0; while (n++ < 90) { await D.stick('left', 0, -1, 2); least = Math.min(least, gap()); } await D.stick('left', 0, 0, 2); ends.push(gap()); } say(least > CLOSEST - 1e-6 && ends.every(e => e < CLOSEST + 0.02), `against the cut, the gut side and the blood side the stick stops him at ${ends.map(e => e.toFixed(2)).join(', ')} m`);
    // along the face and round the corner to the cut, and on to the other side
    { await before5(-0.5, -1.6, -Math.PI - 0.15); let n = 0, near = 9, side = []; while (n++ < 600) { const w = toWall(r.head.position); near = Math.min(near, gap()); const k = w.x < 0 ? 'gut' : w.x > WIDE ? 'blood' : 'cut'; if (side.at(-1) !== k) side.push(k); if (w.x > WIDE + 0.3) break; const yaw = r.head.yaw - turnNow() - PHI, want = w.z < 0.3 && w.x < 0 ? D.V(0.25, 0, 1) : D.V(1, 0, -0.25), f = want.clone().applyAxisAngle(UPRIGHT(), -yaw); await D.stick('left', f.x, f.z, 1); } await D.stick('left', 0, 0, 2); say(side.join() === 'gut,cut,blood' && near > CLOSEST - 1e-3, `pressed against it all the way the stick takes him along the gut side, round the corner, along the cut and to the blood side, never nearer than ${near.toFixed(2)} m`); }
    await before5(0.8, 0.27); const g0 = gap(); await D.stick('left', 0.6, -1, 10); const g1 = gap(); await D.stick('left', 0, 0, 2); say(g0 < 0.3 && g1 > g0 - 0.01 && g1 < 0.4, `with a step of his own he comes to ${g0.toFixed(2)} m, and the stick neither carries him in nor throws him out`); await D.stick('left', 0, 1, 20); await D.stick('left', 0, 0, 2); say(gap() > g1 + 0.3, 'and it carries him back'); return [say.ok, out.join('; ')];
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
      if (most < 8) { ok = false; out.push(`only ${most} drawings of a free molecule`); } out.push(`from ${px}, ${pz} m, turned ${deg(turn).toFixed(0)}°: ${n} looks on the way down and up, the worst ${worst.toFixed(3)} mm`);
    }
    await goTo('wall'); xr.position.set(...p0); await rest(); return [ok, out.join('; ')];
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
    await goTo('wall'); const big = await measure(); await goTo('human'); const little = await measure(); await goTo('wall');
    for (const [k, [m, err]] of Object.entries(want)) { const a = big.m[k], b = little.m[k], x = b / little.per / (a / big.per), good = Math.abs(a - m) <= err && Math.abs(b - m) <= err && Math.abs(x / MAG - 1) < 0.03; ok &&= good; out.push(`${k}: ${a.toFixed(2)} m at the wall, ${inWords(a / big.per / 10)} nm, and ${b.toFixed(2)} m at human size, ${inWords(b / little.per / 10)} nm${good ? '' : ' WRONG'}`); }
    return [ok, `${out.join('; ')}. In the molecular world every one of them is 300 million times apart`];
  });

  // Down from six places in the room, looking somewhere else each time
  T.places = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const a0 = Math.atan2(-AT().x, -AT().z), good5 = k => k > -0.6 && k < 0.3;      // which way he stands from the corner when he begins; so far to either side of that he still stands on the gut side before it
    for (const [name, x, z, yaw, pitch] of [['beside the middle, looking at the ceiling', 1.2, 0.5, 0.6, 0.6], ['with the edge of the sheet before his nose', 0.05, -0.75, 0, -0.5], ['behind the sheet, looking away from it', -0.5, -2.9, 0.4, 0], ['at the far right', 2.7, -0.9, 1.2, -0.3], ['a little to the left of it, close', -0.9, -0.8, -0.7, -0.4], ['at the far end of the room', 0.4, 3.2, 0, -0.1]]) {
      const bad = [], must = (good, text) => { if (!good) bad.push(text); }, before = r.cell.turn; await goTo('human'); await noPanels(); look(D.V(x, 1.65, z), yaw, pitch); await rest(); const h0 = r.head.position.clone(), dx = h0.x - AT().x, dz = h0.z - AT().z, d = Math.hypot(dx, dz), from = wrap(Math.atan2(dx, dz) - a0), want = good5(wrap(from - before)) ? before : good5(from) ? 0 : from, f = await ride(), h1 = r.head.position.clone(), turn = turnNow();
      must(fine(f), `the move: ${why(f)}`); must(right6(f.per, S), 'the size'); if (seenNow(r.line.object)) { const c5 = cornersOf(r.line.object, r.line.width, r.line.height); must(c5.every(v => outside(v) > 0), `the narration is ${Math.min(...c5.map(outside)).toFixed(2)} m from the wall`); } let off = 0; for (const p of r.wall.sheet.pieces) { const mesh = p.atoms, P = mesh.geometry.getAttribute('iPos'), N = mesh.geometry.getAttribute('iWhole'); mesh.updateWorldMatrix(true, false); for (let i = 0; i < P.count; i += 41) { const L = lipids()[N.getX(i)], at = drawnAt(mesh, i); let q = 9; for (const a of L.own) q = Math.min(q, at.distanceTo(toRoom(a.x * S, a.y * S, a.z * S))); off = Math.max(off, q); } } must(off < 2e-5, `atoms ${mm(off, 4)} off`); must(Math.max(...f.F.flatMap(k => k.face.map(v => v.distanceTo(AT())))) < 1e-5, 'the corner of the wall moved');
      // he is moved only if he would stand in the wall or too close to its corner, straight away from it, and never lifted. The wall comes up turned to him if he is not on its gut side before the corner
      const slid = Math.hypot(h1.x - h0.x, h1.z - h0.z), d1 = Math.hypot(h1.x - AT().x, h1.z - AT().z), side = wrap(Math.atan2(h1.x - AT().x, h1.z - AT().z) - a0 - turn), w = toWall(h1); must(Math.abs(d1 - Math.max(d, ROOM)) < 0.002 && Math.abs(slid - Math.max(0, ROOM - d)) < 0.002 && Math.abs(h1.y - h0.y) < 1e-6, `moved ${slid.toFixed(3)} m, to ${d1.toFixed(3)} m`); must(good5(side) && w.x < 0 && outside(h1) > 0.4, `he stands at ${w.toArray().map(v => v.toFixed(2))}, ${deg(side).toFixed(0)}° from where he begins`); must(Math.abs(wrap(turn - want)) < 1e-6, `turned by ${deg(turn).toFixed(0)}°, not ${deg(want).toFixed(0)}°`); must(Math.abs(wrap(r.wallAt.rotation.y - PHI - turn)) < 1e-9, 'the sheet and the lipids stand in different ways');
      let near = 99; for (const L of lipids()) { const list = L.row < WHOLE ? L.own : L.two; for (const a of list) near = Math.min(near, toRoom(a.x * S, a.y * S, a.z * S).distanceTo(h1) - a.r * S); } for (const m of r.loose.live) near = Math.min(near, D.world(m.group).distanceTo(h1) - 0.25); must(near > 0.2, `an atom ${near.toFixed(2)} m before his eyes`); const c = countNow(); must(c.blood === 0 && c.gut >= 5, `${c.blood} on the blood side`);
      // names, at the wall as it is turned now
      look(h1, turn + Math.atan2(h1.x - AT().x, h1.z - AT().z) - turn, -0.1); await rest(); await noPanels(); let right = 0, tried = 0; const other5 = []; for (let i = 0; i < 48 && tried < 20; i++) { const hand = both[i % 2], a = findAim(hand, ['molecule', 'head', 'tails', 'head'][i % 4]); if (!a) continue; await aim(hand, a.at); const e = expected(hand), h = D.slot(hand).hit; if (e.vague || !inSight(e.point) || !(e.kind in WORDS)) continue; tried++; if (h && r.name.visible && r.name.key === WORDS[e.kind] + '|' && h.point.distanceTo(e.point) < 5e-4) right++; else other5.push(`${e.kind} gave ${r.name.key}`); } must(tried >= 15 && right === tried, `${right} of ${tried} names ${other5.slice(0, 2).join(', ')}`);
      // one of them goes through by hand, whichever way the wall is turned, and the stick stops before it
      const m = await bring('right', [-0.45, 0.05, -0.12]); if (m) { const o = offOf('right', m); await carry('right', o, [WIDE + 0.5, 0.05, -0.12], 0.8); await D.step(72 * 2); const x5 = midOf(m).x; await release('right'); must(x5 > WIDE, 'a molecule could not be pushed through'); } else must(false, 'none was taken'); await before5(0.8, 1.2, 0, 0); let k = 0; while (k++ < 120) await D.stick('left', 0, -1, 1); await D.stick('left', 0, 0, 2); const stop = outside(r.head.position); must(Math.abs(stop - CLOSEST) < 0.03, `the stick stops ${stop.toFixed(2)} m from the wall`);
      T.blind(false); const place = await T.place(); T.blind(true); must(place[0], place[1]); await rest(); ok &&= !bad.length; out.push(`${name}: ${f.seconds.toFixed(2)} s, ${slid > 0.001 ? `moved back ${slid.toFixed(2)} m` : 'he stays where he is'}, the wall ${Math.abs(turn) < 1e-9 ? 'comes up as it was built' : `comes up turned by ${deg(turn).toFixed(0)}° towards him`}, nearest atom ${near.toFixed(2)} m, ${right} of ${tried} names right${bad.length ? ' WRONG: ' + bad.join(', ') : ''}`);
    }
    await goTo('human'); await goTo('wall'); const plain = Math.abs(turnNow()) < 1e-9; if (!plain) out.push('WRONG: from the middle it does not come up as it was built again'); return [ok && plain, out.join('; ')];
  });

  // What happens to what he holds, to an open note and to the ticks
  T.holding = async () => quietly(async () => {
    const r = R(), out = [], say = says(out), t0 = boxes(); await goTo('wall');
    for (const [what, side, x, y, z] of [['in the fluid', 'left', -0.5, 0.1, 0.5], ['part way through the wall', 'right', 0.7, 0.1, -0.12], ['held back at the face before the cut', 'left', -0.45, -0.45, 0.6]]) {
      const m = await bring(side, [x, y, z]); if (!m) { say(false, 'none was taken'); continue; } if (x < 0 && z === 0.6) { const off = offOf(side, m); await carry(side, off, [0.7, y, 0.6], 1); } const had = inHand(m), f = await ride([other(side)]), free = !held5(side), p = m.group.parent === r.bath; await D.grip(side, false); const hidden = !seenNow(m.group), thread = r.threads.all.some(seenNow) || seenNow(r.limit.mesh); const g = await ride(); say(had && free && p && fine(f) && fine(g) && hidden && !thread && !r.loose.held(m) && countNow().blood === 0, `a molecule ${what} in his hand when he goes up: it leaves the hand, stays in its own world, and is not seen or held at human size; nothing of it is left when he comes down again${fine(f) && fine(g) ? '' : why(f) + why(g)}`); await middle();
    }
    // he presses while the trigger of the other hand has a note open, and at human size with nothing in his hands
    await before5(); await aimKind('right', 'tails'); await press('right'); const note = r.note.visible, f = await ride(['left']); say(note && !r.note.visible && fine(f), 'an open note is closed by the move'); await goTo('wall');
    say(t0.every(k => boxes().includes(k)), `every tick of the device check is still there, ${boxes().length} of 8`); return [say.ok, out.join('; ')];
  });

  // While a move is on, the hands do nothing: no second move, no grip, no panel, no walking, no name
  T.hands = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; await goTo('wall');
    for (const dir of ['up', 'down']) {
      await noPanels(); await panel(); let took = 0, named = 0, moved = 0, lasers = 0, hits = 0, lastH = null; const from = r.travel.stop.key, count = () => (r.check.all.find(b => b.id === 'travel').count || 0), seen = r.check.visible; await push('travel'); const n = count(); let i = 0;
      while (r.travel.moving && i++ < 400) {
        if (i % 40 === 5) { D.place('right', D.rest('right'), D.centre(r.check, r.check.all[0])); await D.step(); xr.controllers.right.updateButtonValue('trigger', 1); } if (i % 40 === 15) xr.controllers.right.updateButtonValue('trigger', 0);
        if (i % 40 === 20) { const at = dir === 'up' && r.loose.live[0] ? D.world(r.loose.live[0].group) : onSheet(0.1, -0.2); D.place('left', at.clone().add(D.V(0, 0.03, 0.05)), at); await D.step(); xr.controllers.left.updateButtonValue('squeeze', 1); } if (i % 40 === 32) xr.controllers.left.updateButtonValue('squeeze', 0);
        if (i === 60) xr.controllers.left.updateButtonValue('x-button', 1); if (i === 64) xr.controllers.left.updateButtonValue('x-button', 0); if (i > 30 && i < 120) xr.controllers.left.updateAxes('thumbstick', 0, -1); else xr.controllers.left.updateAxes('thumbstick', 0, 0); const h0 = r.head.position.clone(), t0 = r.travel.t;
        await D.step(); if (!r.travel.moving) break; if (both.some(s => held5(s))) took++; if (seenNow(r.name.mesh)) named++; if (t0 > 0.45) moved = Math.max(moved, r.head.position.distanceTo(h0)); if (r.input.slots.some(s => s.laser.visible)) lasers++; if (r.input.slots.some(s => s.hit)) hits++; void lastH;
      }
      for (const s of both) { xr.controllers[s].updateButtonValue('trigger', 0); xr.controllers[s].updateButtonValue('squeeze', 0); xr.controllers[s].updateAxes('thumbstick', 0, 0); } await D.step(3); const good = i > 100 && took === 0 && named === 0 && moved < 1e-6 && lasers === 0 && hits === 0 && count() === n && r.check.visible === seen && r.travel.stop.key !== from; ok &&= good; await letGo(); await rest(); const ray = r.input.slots.every(s => s.laser.visible); ok &&= ray;
      out.push(`on the way ${dir}: triggers, grips, X and the stick were used for ${i} frames: taken ${took}, named ${named}, walked ${moved.toFixed(3)} m, a laser in ${lasers}, the move ${count() === n ? 'went on to its end' : 'WAS STARTED AGAIN'}, afterwards the lasers are ${ray ? 'back' : 'STILL GONE'}${good ? '' : ' WRONG'}`);
    }
    await goTo('wall'); return [ok, out.join('; ')];
  });

  // The panels after a move: called to bad places at human size, where the wall will be, or before the cut
  T.aside = async () => quietly(async () => {
    const r = R(), out = []; let ok = true, moved = 0;
    const from5 = (x, z, a) => [x + Math.sin(a) * 1.15, z + Math.cos(a) * 1.15, a + 1.02];      // where he has to stand, and how turned, so that the panel that he calls comes to x, z
    const wallIn = (x, z) => { const v = turnedBy(D.V(x, 0, z), PHI).add(AT()); return [v.x, v.z]; };
    for (const [name, [x, z, yaw], then, both5] of [['called where the wall will be', from5(...wallIn(0.6, -0.5), -0.6), [0, 0.1, 0]], ['called into the line to the cut', from5(...wallIn(WIDE / 2, 0.1).map(v => v * 0.6), -0.9), [0, 0, 0]], ['called to the far side of the wall', from5(...wallIn(1.2, -0.3), 0.4), [0, 0.2, 0]], ['both panels called there', from5(...wallIn(0.9, -0.3), -0.2), [-0.1, 0.2, 0.1], true]]) {
      await goTo('human'); await noPanels(); look(D.V(x, 1.65, z), yaw, -0.1); await rest(); await panel(); if (both5) { await D.tap('left', 'y-button'); await D.step(3); } look(D.V(then[0], 1.65, then[1]), then[2], -0.1); await rest(); const was5 = r.check.object.position.clone();
      const b = r.check.all.find(k => k.id === 'travel'); let hit = false; for (const side of both) for (const up of [0, 0.3, 0.5]) { if (hit) break; D.place(side, D.rest(side).add(D.V(0, up, 0)), D.centre(r.check, b)); await D.step(2); hit = D.slot(side).hit?.object === r.check.object; if (hit) await press(side); D.place(side, D.rest(side), D.rest(side).add(down())); }      // pressed from where the panel is, without calling it again
      if (!hit) await push('travel'); await D.until(() => !r.travel.moving, 400); await rest(); if (r.check.object.position.distanceTo(was5) > 0.05) moved++; for (const p of [r.check, r.diagnostics]) if (seenNow(p.object)) { const f = freePanel(p); ok &&= f.ok; out.push(`${name}: the ${p.name} is ${f.ok ? `free, ${f.deep.toFixed(2)} m from the wall` : `IN THE WAY ${JSON.stringify(f)}`}`); }
      const q = await push('real'); ok &&= q && r.note.visible; await push('real'); await shutNote(); await noPanels();
    }
    // and when he walks: the panel stands where it was when he came down. He goes before the cut, and there it is before his face, or between him and the cut. It goes aside by itself, but not while he points at it
    await goTo('human'); await noPanels(); look(D.V(0, 1.65, 0), 0, -0.1); await rest(); await panel(); await ride(); let went = 0, kept = 0; for (const [x, z, yaw] of [[0.45, 1.2, 0], [1.6, 1.6, 0.9]]) {
      if (x > 1) { await noPanels(); await before5(0.9, 1.3, 0.3); await panel(); } const P = r.check, at0 = P.object.position.clone(); look(toRoom(x, 0, z).setY(1.65), turnNow() + PHI + yaw, -0.1); D.place('right', D.rest('right'), P.object.position.clone()); D.place('left', D.rest('left'), D.rest('left').add(down())); await D.step(1); const bad0 = P.object.position.distanceTo(r.head.position) < 0.6 || !freePanel(P).ok; if (!bad0) continue;
      let t = 0; while (D.slot('right').hit?.object === P.object && t++ < 72 * 2) { D.place('right', D.rest('right'), P.object.position.clone()); await D.step(1); } if (t > 72 && P.object.position.distanceTo(at0) < 0.01) kept++; await rest(); await D.step(72 * 3); const f = freePanel(P); if (f.ok && P.object.position.distanceTo(at0) > 0.3 && P.object.position.distanceTo(r.head.position) > 0.6) went++; const q = await push('real'); ok &&= q && r.note.visible; await push('real'); await shutNote();
    }
    ok &&= went >= 1 && went === kept; out.push(`he walks to where the panel stands in his way, ${went} times: it goes to his side by itself, is free there, and its buttons work; while he points at it it stays ${went === kept ? '' : `BUT ONLY ${kept} TIMES`}`); await noPanels();
    await panel(); return [ok && moved >= 2, `${out.join('; ')}; the check panel was put aside ${moved} times after a move, and its buttons work afterwards`];
  });

  // Three texts at most, with the wrist bar and the narration among them, on the way too
  T.three = async () => quietly(async () => {
    const r = R(), out = [], say = says(out); await goTo('wall'); await noPanels(); await panel(); await D.tap('left', 'y-button'); await middle(-0.35); let most = 0, both2 = 0; wristUp(1, [-1, -0.35, 0.15], [-0.08, -0.14, -0.36]); await D.step(14);
    const f = await ride(['right'], () => { const t = texts(); most = Math.max(most, t.length); if (t.includes('wrist') && t.includes('narration')) both2++; }); most = Math.max(most, ...f.all.map(k => k.texts)); say(fine(f) && most <= 3 && both2 > 100, `with everything open that can be open, on the way the wrist bar and the narration are both there in ${both2} frames, never more than ${most} texts`);
    let n = 0; while (seenNow(r.line.object) && n < 400) { await D.step(); n++; } const stays = n / 72; say(stays > 1.5 && stays < 4 && r.line.text === 'Human size. The molecular world is at its true size, magnification 1.', `the line of the way back is "${r.line.text}" and stays ${stays.toFixed(1)} s after the move`); await noPanels(); await panel(); await middle();
    await ride(); await before5(); const there = seenNow(r.line.object); await aimKind('left', 'head'); await press('left'); say(there && r.note.visible && !r.line.visible, 'a note opened after a move takes the place of the narration'); await shutNote();
    await goTo('human'); await middle(); await ride(); const on = seenNow(r.line.object); await D.step(30); say(on && W.lineWay === 0 && W.lineRay === 0, `after a move the line has never stood between his eyes or a hand and what he came to look at, in ${W.lineOn} frames`); await goTo('wall'); await noPanels(); await panel(); return [say.ok, out.join('; ')];
  });

  // ================ what the drawing costs ================
  // Counted as in cost.js, with one thing more: the first pass of the molecules that have come off writes no colour and only says how far off they are, so it is counted
  // with the tunnel, among the runs that cost next to nothing
  const counted = () => { const r = R(), put = []; r.scene.traverse(o => { const m = o.material; if (o.isMesh && m?.isShaderMaterial && m.colorWrite === false && !/vDark/.test(m.fragmentShader)) { put.push([m, m.fragmentShader]); m.fragmentShader += '\n// counted like the tunnel: vDark'; } }); try { return COST(r); } finally { for (const [m, s] of put) m.fragmentShader = s; } };
  const LIMIT = { runs: 11.5, tris: 710000, calls: 94 };            // million shader runs in one frame, both eyes; triangles; draw calls: the highest of the pages before, which ran at 70 to 72 fps on his headset
  // from where he may stand at the wall and look, each of them as near as the stick takes him or nearer: metres in the frame of the wall, and how he is turned
  const VIEWS = [['as he arrives', ...HOME, -PHI, -0.1], ['before the cut, as near as the stick goes', 0.8, CLOSEST, 0, -0.1], ['there, looking to the gut side', 0.4, CLOSEST, 0.5, -0.1], ['at the corner', -0.4, 0.3, -0.7, -0.1], ['close to the gut side', -CLOSEST, -0.5, -1.4, -0.1], ['close to it, looking along it', -CLOSEST, -1.2, -2.2, -0.1], ['further off on the gut side', -1.1, -1.0, -1.1, -0.1], ['close to the blood side', WIDE + CLOSEST, -0.5, 1.4, -0.1], ['close to it, looking along it', WIDE + CLOSEST, -1.2, 2.2, -0.1], ['further off on the blood side', WIDE + 1.1, -1.0, 1.1, -0.1]];
  const costHere = async () => { const r = R(), hz = CLOCK.hz; CLOCK.hz = 1e6; T.blind(false); await D.step(2); const c = counted(); T.blind(true); CLOCK.hz = hz; return { all: c.atoms + c.rest, atoms: c.atoms, rest: c.rest, dull: c.plain, tris: c.triangles, calls: c.calls, flight: r.loose.live.length, inside: r.loose.live.filter(m => { const q = midOf(m); return q.x > -0.2 && q.x < WIDE + 0.2 && q.z < 0; }).length }; };
  const worstOf = list => { const top = list.reduce((a, b) => (b.all > a.all ? b : a)); return { top, most: top.all, tris: Math.max(...list.map(k => k.tris)), calls: Math.max(...list.map(k => k.calls)), flight: Math.max(...list.map(k => k.flight)), inside: Math.max(...list.map(k => k.inside)) }; }, tell5 = k => `${k.name}: ${k.atoms.toFixed(1)} + ${k.rest.toFixed(1)}`;
  T.cost = async () => quietly(async () => {
    const r = R(), was5 = T.now, list = []; await goTo('wall'); await panel(); await waitFor(() => r.loose.live.length >= 11, 72 * 60 * 5); for (const [name, x, z, yaw, pitch] of VIEWS) { await before5(x, z, yaw, pitch); await D.step(3); list.push({ name, ...await costHere() }); }
    await before5(-1.0, 1.3, 0.05); await takeOne('right'); for (let i = 0; i < 20; i++) { const e = r.head.position, t = r.head.yaw, f = D.V(-Math.sin(t), 0, -Math.cos(t)), p = e.clone().addScaledVector(f, 0.08).add(D.V(0, -0.02, 0)); D.place('right', p, p.clone().add(f)); await D.step(); } const near = { name: 'with one of them 0.3 m before the eyes', ...await costHere() }; await letGo(); T.now = was5; const w = worstOf(list); T.total = w;
    return [w.most <= LIMIT.runs && w.tris <= LIMIT.tris && w.calls <= LIMIT.calls && near.all < 16, `million shader runs in one frame, both eyes, atoms and the rest, from ${list.length} places. ${list.map(tell5).join('; ')}. The most is ${w.most.toFixed(1)}, ${w.top.name}; at most ${Math.round(w.tris / 1000)} thousand triangles and ${w.calls} draw calls. ${near.name}: ${near.all.toFixed(1)}. The limits of this test are ${LIMIT.runs}, ${LIMIT.tris / 1000} thousand and ${LIMIT.calls}, the highest of the pages before, and 16 with a molecule before the eyes`];
  });
  // The new cost of this page: as many in the wall as there can be. As many as ever cross by themselves, and one more in each hand, held part way through, where every lipid stands aside
  T.costCrossing = async () => quietly(async () => {
    const r = R(), was5 = T.now, list = []; await goTo('wall'); await noPanels(); await before5(-1.0, 1.3, 0.05); const { m: a } = await takeOne('right'), offA = offOf('right', a); D.place('right', D.rest('right').add(D.V(0.12, 0.05, 0)), D.rest('right').add(D.V(0.3, 0.1, -1).applyAxisAngle(UPRIGHT(), r.head.yaw))); await D.step(4); const { m: b } = await takeOne('left'), offB = offOf('left', b); look(toRoom(0.6, 0, 1.0).setY(1.65), turnNow() + PHI, -0.15); await D.step(1);
    for (const [side, off, y] of [['right', offA, 0.62], ['left', offB, -0.45]]) { await carry(side, off, [-0.5, y, 0.35], 1.2); await carry(side, off, [-0.45, y, -0.12], 0.8); await carry(side, off, [side === 'right' ? 0.5 : 1.0, y, -0.12], 0.5); }
    const inside = () => r.loose.live.filter(m => { const q = midOf(m); return q.x > 0 && q.x < WIDE && q.z < 0; }).length; let most = 0; await waitFor(() => { most = Math.max(most, inside()); return inside() >= 4; }, 72 * 60 * 6); for (const [name, x, z, yaw, pitch] of VIEWS) { look(toRoom(x, 0, z).setY(1.65), turnNow() + PHI + yaw, pitch); await D.step(3); list.push({ name, ...await costHere() }); }
    const held = inHand(a) && inHand(b) && a.side === 0 && b.side === 0; await letGo(); T.now = was5; const w = worstOf(list); T.total5 = { ...w, inside: Math.max(w.inside, most) };
    return [held && most >= 4 && w.inside >= 4 && w.most <= LIMIT.runs && w.tris <= LIMIT.tris && w.calls <= LIMIT.calls, `${most} molecules in the wall at one time, 2 of them in his hands, and ${w.flight} in flight. Million shader runs in one frame, both eyes: ${list.map(tell5).join('; ')}. The most is ${w.most.toFixed(1)}, ${w.top.name}; at most ${Math.round(w.tris / 1000)} thousand triangles and ${w.calls} draw calls`];
  });
  T.costMove = async () => quietly(async () => {
    const r = R(), out = []; let most = 0, tris = 0, dull = 0; const was5 = T.now; await goTo('human'); await rest(); T.blind(false); await D.step(2); const h = counted(); T.blind(true); out.push(`human size ${(h.atoms + h.rest).toFixed(1)}`);
    for (const dir of ['down', 'up']) { await middle(-0.2); await push('travel'); const at = []; for (const t of [0.1, 0.25, 0.35, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97]) { await D.until(() => r.travel.t >= t || !r.travel.moving, 300); T.blind(false); await D.step(1); const c = counted(); T.blind(true); const all = c.atoms + c.rest; most = Math.max(most, all); dull = Math.max(dull, c.plain); tris = Math.max(tris, c.triangles); at.push(all.toFixed(1)); } await D.until(() => !r.travel.moving, 300); out.push(`${dir} ${at.join(' ')}`); }
    await goTo('wall'); T.now = was5; T.ride5 = { small: h.atoms + h.rest, most, dull, tris }; return [most <= LIMIT.runs && dull < 7 && tris <= LIMIT.tris, `million shader runs in one frame: ${out.join('; ')}; the most on the way is ${most.toFixed(1)}, the limit of this test is ${LIMIT.runs}, and up to ${dull.toFixed(1)} more that only fill in one colour or measure; at most ${Math.round(tris / 1000)} thousand triangles`];
  });

  // ================ what was watched on every frame, and coming and going ================
  T.always = async () => [W.texts <= 3 && W.askew === 0 && W.numbers === 0 && W.told > 60 && W.lineWay === 0 && W.lineRay === 0 && W.list === 0 && W.early === 0 && W.leapt === 0 && W.still === 0 && W.resized === 0 && W.off === 0 && W.round === 0 && W.born === 0 && W.longest < 30 && W.close > 0.3 && W.low > 0.1 && W.near > 0.15,
    `over all ${W.frames} frames of this run: at most ${W.texts} texts; ${W.rides} moves, his height or his turn changed by one of them in ${W.askew} frames; the wrist bar was read in ${W.told} frames and was wrong in ${W.numbers}; the narration stood in a way in ${W.lineWay + W.lineRay} of ${W.lineOn} frames after a move; never more than ${W.most} molecules in flight and ${W.many} in the wall at one time; ${W.through} went from the gut side to the blood side; before the cut between the two faces in ${W.round} frames, one that began elsewhere than on the gut side in ${W.born}; in the wall without a hand for ${W.longest.toFixed(0)} s at most; wrong in the list in ${W.list}, one that could not be taken in ${W.early}, larger or smaller in a hand in ${W.resized} of ${W.held}, a leap in ${W.leapt} and standing still in ${W.still} of ${W.flying}; the fastest went ${W.fast.toFixed(2)} m/s, their middles never nearer to his eyes than ${W.close.toFixed(2)} m, to the floor than ${W.low.toFixed(2)} m, and, when they drift, to a face of the wall than ${W.near.toFixed(2)} m ${W.where.length ? JSON.stringify(W.where.slice(0, 3)) : ''}`];

  // in again after he has left: everything is where it belongs, and the two scales work as before
  T.returned = async () => { const r = R(), out = [], say = says(out); await rest(); say(r.travel.here('human') && right6(perAngstrom(), TRUE_SIZE) && seenNow(r.far.mesh) && !Object.values(SCENERY()).some(seenNow) && both.every(s => !held5(s)), 'he left VR and came back: he starts at human size before the sheet'); let named = 0; for (const side of both) { await aim(side, onSheet(0.1, -0.4)); await D.step(1); if (r.name.visible && r.name.key === 'Gut wall|') named++; } say(named === 2, 'it is named with both hands'); const f = await ride(); say(fine(f) && right6(f.per, S) && countNow().blood === 0, `the move takes ${f.seconds.toFixed(2)} s, and the blood side is empty${fine(f) ? '' : why(f)}`); const m = await bring('right', [-0.45, 0.1, -0.12]); if (m) { const off = offOf('right', m); await carry('right', off, [WIDE + 0.5, 0.1, -0.12], 0.5); const x = midOf(m).x; await release('right'); const d = await drifts(m, 72 * 2); say(x > WIDE && d.far > 0.03, 'a molecule can be pushed through and drifts on'); } else say(false, 'none was taken'); return [say.ok, out.join('; ')]; };
  T.halfway = async () => { await goTo('wall'); await goTo('human'); await push('travel'); await D.until(() => R().travel.t > 0.55, 300); return R().travel.moving; };
  T.afterHalf = async () => { const r = R(), ok = r.travel.here('human') && !r.travel.moving && right6(perAngstrom(), TRUE_SIZE) && !Object.values(SCENERY()).some(seenNow) && seenNow(r.far.mesh) && !seenNow(r.tunnel.object) && !seenNow(r.line.object); await rest(); const f = await ride(); return [ok && fine(f) && right6(f.per, S), `he left VR in the middle of a move and came back: ${ok ? 'he starts at human size, nothing of the move is left over' : 'SOMETHING IS LEFT OVER'}, and the next move takes ${f.seconds.toFixed(2)} s`]; };
  T.leavingWith = async what => { await goTo('wall'); if (what === 'wall') return !!await bring('left', [0.6, 0.1, -0.12]); await before5(-1.0, 1.3, 0.05); return !!await takeOne('right'); };
  T.afterHeld = async () => { const r = R(), free = both.every(s => !held5(s)), list = r.loose.all.every(m => r.INTERACTIVE.filter(o => o === m.group).length === (LISTED.includes(m.state) ? 1 : 0) && m.group.parent === r.bath), thread = r.threads.all.some(seenNow) || seenNow(r.limit.mesh); await rest(); const f = await ride(); await middle(); const c = countNow(), n = r.loose.live.length; let shape = 0; for (const m of r.loose.live) { const p = sent(m); for (let i = 1; i < mol.length; i++) shape = Math.max(shape, Math.abs(p[i].distanceTo(p[0]) - S * Math.hypot(mol[i].x - mol[0].x, mol[i].y - mol[0].y, mol[i].z - mol[0].z))); } await goTo('human'); return [free && !thread && list && fine(f) && n >= 5 && n <= MOST && !c.blood && !c.wall && shape < 1e-6, `nothing is in his hands, ${n} molecules are on the gut side and none in the wall, and each of them is whole`]; };
})();
