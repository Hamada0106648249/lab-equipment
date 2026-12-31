// Checks for the second molecule: every check of the change of scale and of the membrane, and then the two molecules side by side and
// one in each hand. They move the emulated controllers and headset and press buttons. They judge with their own arithmetic, from
// the coordinates in the files, and never call the page's methods.
//
// What differs from the suite of R5.0: the boxes of the device check now belong to the two molecules, so the old checks no longer look
// for a box of the wrist, of the move or of the sheet. Where they did, they look that no box ticks for the wrong thing. Each molecule
// has a button of its own to bring it back, and a stand of its own. Where the old checks speak of carazolol they still test carazolol;
// what they look for besides that is the same.
(() => {
  const T = window.TR = window.TR || {}, both = ['left', 'right'], R = () => window.R6;
  const box = key => !!R().check.done.get(key), boxes = () => R().check.boxes.filter(b => b.done).map(b => b.key);
  const press = async side => { await D.trigger(side, true); await D.trigger(side, false); };
  const down = () => D.V(0, -1, 0.2), rest = async () => { for (const s of both) D.place(s, D.rest(s), D.rest(s).add(down())); await D.step(3); };
  const S = 0.030, SIDE = 160 * Math.PI / 180, PLANE = 1.5, LIMIT = 2.0;       // written here a second time on purpose

  // ---- the files, read again by the test
  let atoms = null, lig = null, mid = null, kit = null, pocketFile = null, bis = null;
  T.load = async (pdb, cau, lipid, json, second) => {
    kit = JSON.parse(lipid); pocketFile = JSON.parse(json);
    const RAD = { C: 1.70, N: 1.55, O: 1.52, S: 1.80 }, read = l => ({ x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), r: RAD[l.slice(76, 78).trim()] });
    lig = cau.split('\n').filter(l => l.startsWith('HETATM')).map(read);
    mid = ['x', 'y', 'z'].map(k => lig.reduce((s, a) => s + a[k], 0) / lig.length);
    // both molecules, each with its atoms, its middle, its bonds and its colours, from its own file. bisoprolol.pdb writes its bonds down
    const whole = (text, name) => { const A = text.split('\n').filter(l => l.startsWith('HETATM')).map(l => ({ ...read(l), e: l.slice(76, 78).trim(), name: l.slice(12, 16).trim() })), m = ['x', 'y', 'z'].map(k => A.reduce((s, a) => s + a[k], 0) / A.length); return { name, key: name.toLowerCase(), atoms: A, mid: m, get mol() { return R().drugs.find(d => d.key === name.toLowerCase()).group; }, get stand() { return R().stands.find(s => s.whose === name.toLowerCase()).object; } }; };
    CAR = whole(cau, 'Carazolol'); BIS = whole(second, 'Bisoprolol'); bis = BIS.atoms;
    BIS.bonds = new Set(second.split('\n').filter(l => l.startsWith('CONECT')).flatMap(l => { const [a, ...b] = l.trim().split(/\s+/).slice(1).map(Number); return b.map(c => [Math.min(a, c), Math.max(a, c)].join()); }));
    // the names that the checks of the pages before use for carazolol
    const r = R(), old = r.state; Object.defineProperties(r, { mol: { get: () => r.carazolol.group }, lig: { get: () => ({ ghost: r.carazolol.white }) }, stand: { get: () => r.stands[0].object } }); r.state = () => ({ ...old(), matched: r.carazolol.matched, settled: r.carazolol.settled });
    Object.defineProperty(r.log, 'changed', { configurable: true, get: () => r.carazolol.changed });      // R5.0 kept it on the one log; R6.0 keeps one for each molecule
    const fx = Math.cos(SIDE), fy = Math.sin(SIDE);
    atoms = pdb.split('\n').filter(l => l.startsWith('ATOM  ') && ' A'.includes(l[16])).map(l => ({ ...read(l), n: l[17] + l.slice(18, 20).toLowerCase() + (+l.slice(22, 26) - 1000) }));
    for (const a of atoms) a.leaves = (a.x - 3.08) * fx + (a.y - 3.61) * fy > PLANE;                          // the pocket centre in pocket.json
    return `${atoms.length} atoms, ${atoms.filter(a => a.leaves).length} of them leave, ligand ${lig.length} atoms, second molecule ${bis.length} atoms and ${BIS.bonds.size} bonds`;
  };
  let CAR = null, BIS = null;
  const toRoom = a => R().receptor.model.localToWorld(D.V(a.x, a.y, a.z));
  // ---- the whole lipids, worked out again by the test. Shapes from data/lipid.json, the plane of the cut and the midplane
  // from data/pocket.json and the receptor file. From the page comes only its list: which shape stands where, and how it is turned
  const RADII = { C: 1.70, N: 1.55, O: 1.52, P: 1.80 }, ROWS = 3, NAMES = { tail: 'Acyl tails', link: 'Lipid bilayer', phosphate: 'Phosphate head', choline: 'Phosphate head' };
  let sheet = null;
  const cutZ = () => -1.9 + (3.08 * Math.cos(SIDE) + 3.61 * Math.sin(SIDE) + PLANE) * S, midY = () => placeOf({ x: 0, y: 0, z: 0 }).y;
  function lipids() {
    if (sheet) return sheet;
    const y0 = midY(), z0 = cutZ(), out = [];
    for (const l of R().sheet.lipids) if (l.row < ROWS) kit.atoms.forEach(([name, e, part], i) => {
      const [x, y, z] = kit.shapes[l.shape].slice(i * 3, i * 3 + 3), c = Math.cos(l.turn), n = Math.sin(l.turn), up = l.leaf;      // turned over for the lower leaflet, then turned about its axis
      out.push({ lipid: l.id, row: l.row, col: l.col, i, name, part, r: RADII[e], h: up * z, at: D.V((l.x + c * x - n * up * y) * S, y0 + up * z * S, z0 - (l.y + n * x + c * up * y) * S) });
    });
    return sheet = out;
  }
  let gone = -1, fixed = null;                                     // the lipid that is out now, as the test knows it
  // the first thing that a line from here to there meets: an atom of the receptor or of a lipid. first.clear: how near, in
  // metres, the line passes an atom of a lipid before that
  function first(from, at, open) {
    fixed ||= atoms.map(a => ({ a, p: placeOf(a) }));
    const d = at.clone().sub(from).normalize(); let best = null, near = Infinity;
    const meet = (p, r, what) => {
      const x = p.x - from.x, y = p.y - from.y, z = p.z - from.z, t = x * d.x + y * d.y + z * d.z; if (t < 0) return Infinity;
      const off2 = x * x + y * y + z * z - t * t; if (off2 <= r * r) { const hit = t - Math.sqrt(r * r - off2); if (hit < near) { near = hit; best = what; } } return Math.sqrt(Math.max(0, off2)) - r;
    };
    for (const { a, p } of fixed) if (!(open && a.leaves)) meet(p, a.r * S, a);
    const own = near; let clear = Infinity;
    for (const a of lipids()) if (a.lipid !== gone) { const g = meet(a.at, a.r * S, a); if (g < clear && a.at.distanceTo(from) < own) clear = g; }
    first.point = best && from.clone().addScaledVector(d, near); first.clear = clear;
    return best;
  }
  // how far carazolol is from the crystal pose, measured by the test: every atom of the file, carried to where the page has it
  T.rmsd = () => {
    const M = R().THREE, g = R().mol; g.updateWorldMatrix(true, false); R().receptor.model.updateWorldMatrix(true, false);
    const m = new M.Matrix4().copy(R().receptor.model.matrixWorld).invert().multiply(g.matrixWorld); let s = 0;
    for (const a of lig) { const v = D.V(a.x - mid[0], a.y - mid[1], a.z - mid[2]).applyMatrix4(m); s += (v.x - a.x) ** 2 + (v.y - a.y) ** 2 + (v.z - a.z) ** 2; }
    return Math.sqrt(s / lig.length);
  };
  const size = () => { const s = D.V(); R().mol.getWorldScale(s); return s.x; };

  // ---- hands with a full pose, moved as a hand moves
  const pose = (side, p, q) => { D.hold[side] = { p: D.toDevice(p), q: D.turnDevice(q) }; D.pose(side); };
  // carry what the hand holds until the ligand stands off the crystal pose by `shift` angstrom and `turn` degrees. For bisoprolol, which has
  // no such pose: until its middle is `shift` from the middle of the pocket, turned by `turn` from the way it stands in its file
  async function carry(side, shift, turn, frames = 45, each = null) {
    const M = R().THREE, c = D.slot(side).controller, g = D.slot(side).holding || R().mol; c.updateWorldMatrix(true, false); g.updateWorldMatrix(true, false);
    const local = new M.Matrix4().copy(c.matrixWorld).invert().multiply(g.matrixWorld);
    const q = new M.Quaternion().setFromAxisAngle(D.V(0.36, 0.48, 0.8), turn * Math.PI / 180), p = D.V(...mid).add(D.V(...shift));
    const goal = new M.Matrix4().copy(R().receptor.model.matrixWorld).multiply(new M.Matrix4().compose(p, q, D.V(1, 1, 1))).multiply(local.clone().invert());
    const p0 = D.world(c), q0 = c.getWorldQuaternion(new M.Quaternion()), p1 = D.V(), q1 = new M.Quaternion(), s1 = D.V(); goal.decompose(p1, q1, s1);
    for (let i = 1; i <= frames; i++) { const k = i / frames, e = k * k * (3 - 2 * k); pose(side, p0.clone().lerp(p1, e), q0.clone().slerp(q1, e)); each?.(k); await D.step(); }
    await D.step(4);
  }
  // take carazolol: from afar with the ray, or with the hand at it
  async function take(side, near) {
    const at = D.world(R().mol), from = near ? at.clone().add(D.V(0, 0.05, 0.12)) : D.rest(side);
    D.place(side, from, at); await D.step(3); await D.grip(side, true); await D.step(24);
    return D.slot(side).holding === R().mol;
  }
  // ---- either of the two. Where each of its atoms is now, by the page's own matrix, and where it has to be when it waits over its
  // stand: turned as in its file, 10 cm over the wood
  const other = w => (w === CAR ? BIS : CAR);
  const atomsNow = w => { w.mol.updateWorldMatrix(true, false); return w.atoms.map(a => D.V(a.x - w.mid[0], a.y - w.mid[1], a.z - w.mid[2]).applyMatrix4(w.mol.matrixWorld)); };
  const waiting = (w, turn = 0) => { const at = D.world(w.stand).setY(R().STAND.top + 0.1), o = placeOf({ x: 0, y: 0, z: 0 }, turn); return w.atoms.map(a => placeOf({ x: a.x - w.mid[0], y: a.y - w.mid[1], z: a.z - w.mid[2] }, turn).sub(o).add(at)); };
  const most = (A, B) => A.reduce((t, p, i) => Math.max(t, p.distanceTo(B[i])), 0), atHome = (w, turn = 0) => most(atomsNow(w), waiting(w, turn));
  // the first atom of either molecule that a line meets, as large as it is to a ray: 0.8 of its radius
  const firstOn = (from, at) => { const d = at.clone().sub(from).normalize(); let best = null, near = Infinity; for (const w of [CAR, BIS]) atomsNow(w).forEach((p, i) => { const v = p.clone().sub(from), t = v.dot(d), r = w.atoms[i].r * 0.8 * S, off2 = v.lengthSq() - t * t; if (t < 0 || off2 > r * r) return; const hit = t - Math.sqrt(r * r - off2); if (hit < near) { near = hit; best = { w, i }; } }); return best && { ...best, point: from.clone().addScaledVector(d, near) }; };
  // take one of them: with the hand at it, or from afar, by an atom that the ray can reach
  async function takeOne(side, near, w) {
    const at = D.world(w.mol); if (near) { D.place(side, at.clone().add(D.V(0, 0.05, 0.12)), at); await D.step(3); }
    else for (const p of [at, ...atomsNow(w)]) { D.place(side, D.rest(side), p); await D.step(2); if (D.slot(side).hit?.object === w.mol) break; }
    await D.grip(side, true); await D.step(24); return D.slot(side).holding === w.mol;
  }
  // home with its own button, pressed by a hand that is free, or by this one
  const sendHome = async (w, hands) => { const pressed = await push(`back ${w.key}`, hands); await D.step(70); return pressed && atHome(w, turnNow()) < 0.001; };
  // how a molecule lies in the hand that has it: its matrix in the frame of the controller
  const inHandOf = side => { const c = D.slot(side).controller, g = D.slot(side).holding; if (!g) return null; c.updateWorldMatrix(true, false); g.updateWorldMatrix(true, false); return new (R().THREE).Matrix4().copy(c.matrixWorld).invert().multiply(g.matrixWorld).elements.slice(); };
  // millimetres that the furthest corner of a cube of 40 cm around the hand has moved between two such matrices
  const slipOf = (a, b) => { let t = 0; for (const x of [-0.2, 0.2]) for (const y of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) t = Math.max(t, Math.hypot(...[0, 1, 2].map(k => (a[k] - b[k]) * x / S + (a[4 + k] - b[4 + k]) * y / S + (a[8 + k] - b[8 + k]) * z / S + a[12 + k] - b[12 + k]))); return t * 1000; };

  const walkTo = async gap => { let i = 0; while (R().head.position.z > gap && i++ < 400) await D.stick('left', 0, -1, 2); await D.stick('left', 0, 0, 2); };

  T.start = async () => {
    const x = R().renderer.xr, eyes = x.getCamera().cameras.length, s = both.map(D.slot).filter(Boolean), hz = x.getSession().frameRate, l = x.getBaseLayer();
    return [eyes === 2 && s.length === 2 && s.every(k => k.model.children.length && k.laser.visible) && box('controllers') && boxes().every(k => k === 'controllers') && hz === 72 && !ERRORS.total && !R().lig.ghost.visible && !R().diagnostics.visible,
      `${eyes} eyes, ${s.length} controllers, display ${hz} Hz, drawing through ${'textureWidth' in l ? 'a projection layer, as on the headset' : 'a plain layer'}, ${R().INTERACTIVE.length} things to point at; ticked: ${boxes().join(', ')}`];
  };

  // names are right and nothing stands in the way, closed and open
  T.point = async (open = false) => {
    const pool = atoms.filter((a, i) => i % 3 === 0 && !(open && a.leaves)); let tried = 0, right = 0, off = 0; const other = [], keys = new Set();
    for (const side of both) for (const a of pool) {
      if (tried >= 60 * (both.indexOf(side) + 1)) break;
      const from = D.rest(side), at = toRoom(a); if (first(from, at, open) !== a || first.clear < 0.03) continue;
      const spot = first.point, idle = side === 'left' ? 'right' : 'left'; D.place(side, from, at); D.place(idle, D.rest(idle), D.rest(idle).add(down()));
      await D.step(1); tried++;
      const h = D.slot(side).hit; if (h) off = Math.max(off, h.point.distanceTo(spot)); if (h?.spec.name === 'receptor' && R().name.visible && R().name.key === a.n + '|') { right++; keys.add(a.n); } else other.push(`${a.n} gave ${h?.spec.name}, ${R().name.key}`);
    }
    await D.step(45); await rest();
    return [tried > 60 && right === tried && off < 0.0005, `${right} of ${tried} atoms named rightly, ${keys.size} different residues; the laser ends at most ${(off * 1000).toFixed(2)} mm from the true spot ${other.slice(0, 3).join('; ')}`];
  };
  T.pointOpen = () => T.point(true);

  T.note = async () => {
    let ok = true; const said = [];
    for (const side of both) {
      const a = atoms.find((a, i) => i > 700 && first(D.rest(side), toRoom(a), false) === a);
      D.place(side, D.rest(side), toRoom(a)); await D.step(2); await press(side);
      const open = R().note.visible, one = !R().name.visible, d = R().note.mesh.position.distanceTo(R().head.position), title = R().note.key?.split('|')[0];
      D.place(side, D.rest(side), D.rest(side).add(D.V(0, 0.8, 0.3))); await D.step(2); await press(side);
      ok &&= open && one && !R().note.visible && d < 1.3; said.push(`${side}: "${title}" opened ${d.toFixed(2)} m from the eyes, closed by a pull elsewhere`);
    }
    D.place('right', D.rest('right'), D.world(R().mol)); await D.step(3); const name = R().name.key; await press('right'); const lig = R().note.key?.split('|')[0];
    D.place('right', D.rest('right'), D.rest('right').add(D.V(0, 0.8, 0.3))); await D.step(2); await press('right'); await rest();
    return [ok && name === 'Carazolol|' && lig === 'Carazolol', said.join('; ') + `; carazolol is named and has its note`];
  };

  T.open = async () => {
    const P = R().check, b = P.buttons.find(k => k.id === 'open'), said = b.label;
    D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await rest();
    const half = R().receptor.opened; await D.step(130);
    // the pocket's own residues can be reached by the ray, and the note tells the measured distance
    const want = ['Asp138', 'Ser228', 'Asn363', 'Trp134'], got = [];
    for (const n of want) {
      const a = atoms.find(a => a.n === n && !a.leaves && first(D.rest('right'), toRoom(a), true) === a) || null;
      if (!a) { got.push(n + ' hidden from here'); continue; }
      D.place('right', D.rest('right'), toRoom(a)); await D.step(2); await press('right');
      got.push(R().note.key?.split('|')[0] === n && R().note.visible ? n : `${n} gave ${R().note.key?.slice(0, 20)}`);
      D.place('right', D.rest('right'), D.rest('right').add(D.V(0, 0.8, 0.3))); await D.step(2); await press('right');
    }
    await rest();
    return [half > 0 && half < 1 && R().receptor.opened === 1 && R().lig.ghost.visible && b.label !== said && got.filter(g => want.includes(g)).length >= 2 && !got.some(g => g.includes('gave')),
      `"${said}" became "${b.label}", crystal pose shown; notes opened: ${got.join(', ')}`];
  };

  T.takeFar = async () => {
    const had = boxes().join(), ok = await take('right', false), d = D.world(R().mol).distanceTo(D.world(D.slot('right').controller));
    for (let i = 1; i <= 15; i++) { D.place('right', D.rest('right').add(D.V(-0.02 * i, 0.01 * i, 0)), D.rest('right').add(D.V(-0.02 * i, 0.01 * i, -1))); await D.step(); }
    const carried = D.world(R().mol).distanceTo(D.V(R().STAND.x, R().STAND.top + 0.1, R().STAND.z)); await D.grip('right', false); await D.step(30); const a = D.world(R().mol); await D.step(60);
    return [ok && boxes().join() === had && carried > 0.25 && Math.abs(d - 0.26) < 0.01 && D.world(R().mol).distanceTo(a) < 1e-6 && Math.abs(size() - S) < 1e-6, `came to ${d.toFixed(2)} m in front of the hand, carried ${carried.toFixed(2)} m from its stand, and no box ticks for that; let go, it stays where it is and does not fall`];
  };
  T.takeNear = async () => {
    const out = [];
    for (const side of both) {
      const g = R().mol, at = D.world(g), from = at.clone().add(D.V(0, 0.05, 0.12)); D.place(side, from, from.clone().add(D.V(0, 1, 0.1))); await D.step(3); await D.grip(side, true);
      const ok = D.slot(side).holding === g, jump = D.world(g).distanceTo(at); await D.grip(side, false); await D.step(2); out.push([ok, jump, side]); await rest();
    }
    return [out.every(o => o[0] && o[1] < 0.002), out.map(o => `${o[2]} hand ${o[0] ? 'took it' : 'MISSED'}, jump ${(o[1] * 1000).toFixed(2)} mm`).join('; ')];
  };
  // both grips turn it and must never resize it: in M2.4 this made the molecule 33 times larger
  T.twoHands = async () => {
    const M = R().THREE, g = R().mol, at = D.world(g), q0 = new M.Quaternion(), q1 = new M.Quaternion();
    const hands = (k, w) => { for (const [s, n] of [['left', -1], ['right', 1]]) { const d = D.V(Math.cos(k) * n * w, 0, -Math.sin(k) * n * w); pose(s, at.clone().add(d), new M.Quaternion().setFromAxisAngle(D.V(0, 1, 0), k)); } };
    hands(0, 0.12); await D.step(3); await D.grip('right', true); await D.grip('left', true); const two = both.every(s => D.slot(s).holding === g);
    g.getWorldQuaternion(q0); for (let i = 1; i <= 30; i++) { hands(i / 30 * 0.6, 0.12 + 0.1 * i / 30); await D.step(); }
    g.getWorldQuaternion(q1); const turned = q0.angleTo(q1) * 180 / Math.PI, s2 = size();
    await D.grip('left', false); const s1 = size(); await D.grip('right', false); await D.step(3); await rest();
    return [two && Math.abs(turned - 0.6 * 180 / Math.PI) < 0.5 && [s2, s1, size()].every(s => Math.abs(s - S) < 1e-6), `hands turned 34.4°, carazolol ${turned.toFixed(1)}°; hands moved apart, its size stayed ${(size() * 100).toFixed(2)} cm to the angstrom`];
  };

  // a pose outside the limit must stay where it is; one inside must settle exactly on the crystal pose
  T.miss = async () => {
    await walkTo(-0.95); const ok = await take('right', false); await carry('right', [1.6, -1.2, 1.4], 25);
    const d = T.rmsd(), green = R().state().matched; await D.grip('right', false); await D.step(60); const after = T.rmsd();
    return [ok && d > LIMIT && d < 4 && !green && Math.abs(after - d) < 0.02 && !R().state().settled && !R().readout.visible, `let go at ${d.toFixed(2)} Å: white model stays white, carazolol stays at ${after.toFixed(2)} Å, the readout is gone`];
  };
  T.dock = async () => {
    D.noise = 1; const ok = await take('right', true); await carry('right', [0.7, -0.5, 0.6], 14); const d = T.rmsd(), green = R().state().matched, open = !R().state().settled; D.noise = 0;
    await D.grip('right', false); await D.step(60); const after = T.rmsd(), q = R().mol.quaternion;
    return [ok && d < LIMIT && d > 0.8 && green && open && after < 0.001 && R().state().settled && !R().lig.ghost.visible && R().mol.parent === R().receptor.model && Math.abs(q.w) > 0.999999,
      `with a trembling hand, let go at ${d.toFixed(2)} Å: white model was green, it settled to ${after.toFixed(4)} Å from the file`];
  };
  T.again = async () => {                                           // it can be taken out again, and the button brings it home from anywhere, even from a hand
    const ok = await take('right', true); await carry('right', [-9, 3, 2], 40); const out = T.rmsd(), ghost = R().lig.ghost.visible;
    const P = R().check, b = P.buttons.find(k => k.id === 'back carazolol'); await D.tap('left', 'x-button'); await D.step(3);
    D.place('left', D.rest('left'), D.centre(P, b)); await D.step(3); const hit = D.slot('left').hit?.spec.name; await press('left'); await D.step(80);
    const home = D.world(R().mol), want = D.V(R().STAND.x, R().STAND.top + 0.1, R().STAND.z), free = both.every(s => !D.slot(s).holding);
    await D.grip('right', false); await rest();
    return [ok && out > 5 && ghost && hit === 'device check' && home.distanceTo(want) < 0.001 && free && Math.abs(size() - S) < 1e-6, `taken out to ${out.toFixed(1)} Å, white model back; the button took it from the other hand and put it ${(home.distanceTo(want) * 1000).toFixed(2)} mm from its place`];
  };
  T.callPanel = async () => {
    const P = R().check, out = []; let ok = true;
    for (const [z, turn] of [[-1.25, 0], [-1.5, 0.6], [-1.5, -0.6], [-0.6, 0]]) {
      const p = D.toDevice(D.V(-0.13, 1.65, z)), q = D.turnDevice(new (R().THREE).Quaternion().setFromAxisAngle(D.V(0, 1, 0), turn)); xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w); await D.step(3);
      if (P.visible) { await D.tap('left', 'x-button'); if (P.visible) await D.tap('left', 'x-button'); } if (!P.visible) await D.tap('left', 'x-button'); await D.step(3);
      const hits = []; for (const side of both) for (const b of P.buttons) { D.place(side, D.rest(side), D.centre(P, b)); await D.step(2); const s = D.slot(side); hits.push(s.hit?.spec.name === 'device check' && P.hovered(b)); D.place(side, D.rest(side), D.rest(side).add(down())); }
      const n = hits.filter(Boolean).length; ok &&= n === 10 && P.buttons.length === 5; out.push(`at ${z} m, turned ${turn}: ${n} of 10 buttons in reach`);
    }
    const p = D.toDevice(D.V(0, 1.65, -1.25)), q = D.turnDevice(new (R().THREE).Quaternion()); xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w); await rest();
    return [ok, out.join('; ')];
  };
  T.shut = async () => {
    const P = R().check, b = P.buttons.find(k => k.id === 'open'); let i = 0; while (R().head.position.z < -0.3 && i++ < 300) await D.stick('left', 0, 1, 2); await D.stick('left', 0, 0, 2);      // he steps back first
    await D.tap('left', 'x-button'); if (!P.visible) await D.tap('left', 'x-button');
    D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await rest(); await D.step(130); const t = R().receptor.opened, ghost = R().lig.ghost.visible;
    await D.tap('left', 'x-button'); const away = !P.visible, n = await T.point(false); await D.tap('left', 'x-button'); D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await rest(); await D.step(130);
    return [t === 0 && !ghost && away && n[0] && R().receptor.opened === 1, `closed again: ${n[1]}; and open again`];
  };
  T.home = async () => { const P = R().check, b = P.buttons.find(k => k.id === 'back carazolol'); D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await D.step(80); await rest(); };

  T.zones = async () => {
    await walkTo(-1.15); const M = R().THREE, z = R().witness.zone, p = z.pocket.n; await D.step(90);
    return [z.far.n > 100 && z.pocket.n > p + 60 && z.holding.n > 60, `frames counted: from a distance ${z.far.n}, next to the membrane ${z.close.n}, with the pocket open ${z.pocket.n}, with something in the hand ${z.holding.n}`];
  };
  // where the two cursors should appear in the picture, on atoms that both the hand and both eyes can see
  T.cursors = async () => {
    const M = R().THREE, x = R().renderer.xr, W = innerWidth / 2, H = innerHeight, out = [], eyes = x.getCamera().cameras.map(e => D.V().setFromMatrixPosition(e.matrixWorld));
    const pick = side => atoms.find((a, i) => {                    // both eyes must see the very spot where the ray lands, and not edge on
      if (i % 5 !== (side === 'left' ? 0 : 2) || Math.abs(toRoom(a).y - 1.3) > 0.35 || first(D.rest(side), toRoom(a), false) !== a) return false;
      const spot = first.point, out = spot.clone().sub(toRoom(a)).normalize(); return eyes.every(e => out.dot(e.clone().sub(spot).normalize()) > 0.6 && first(e, spot, false) === a && first.point.distanceTo(spot) < 0.003);
    });
    const aim = { left: pick('left'), right: pick('right') };
    for (const s of both) D.place(s, D.rest(s), toRoom(aim[s])); await D.step(4); D.place('left', D.rest('left'), toRoom(aim.left)); await D.step(2);
    x.getCamera().cameras.forEach((eye, e) => {
      const view = new M.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert();
      for (const s of R().input.slots) {
        const v = s.cursor.position.clone().applyMatrix4(view), c = new M.Vector4(v.x, v.y, v.z, 1).applyMatrix4(eye.projectionMatrix);
        out.push({ eye: e ? 'right' : 'left', hand: s.side, on: s.hit?.object.name, x: (e + 0.5 + 0.5 * c.x / c.w) * W, y: (0.5 - 0.5 * c.y / c.w) * H });
      }
    });
    return out;
  };

  // ================ the live readout ================
  // What the panel really shows: the words last written on its canvas and their colour. The runner catches them there.
  const GREEN = '#58d39b', NONE = 'No crystal pose here, so no RMSD', shows = () => {
    const p = R().readout, w = p.canvas.said || []; if (!p.visible) return null;
    const n = w.filter(k => /^\d+\.\d\d$/.test(k.s)), [contacts, of] = w.find(k => /^\d+ of \d+$/.test(k.s)).s.split(' of ').map(Number), who = w.find(k => ['Carazolol', 'Bisoprolol'].includes(k.s))?.s, last = n.at(-1), one = n.length === 1;
    return { who, contacts, of, count: n.length, rmsd: one ? null : +n[0].s, anchor: +last.s, green: !one && n[0].c === GREEN, marked: last.c !== '#ffffff', none: w.some(k => k.s === NONE), amine: w.find(k => / to Asp138 OD2$/.test(k.s))?.s.split(' ')[0], label: w.some(k => /RMSD to/.test(k.s)), text: `${contacts} of ${of}, ${one ? 'no RMSD' : n[0].s}, ${last.s}` };
  };
  T.shows = shows;
  const pocket = () => toRoom({ x: mid[0], y: mid[1], z: mid[2] }), held = () => both.some(s => D.slot(s)?.holding === R().mol), anyHeld = () => [CAR, BIS].some(w => both.some(s => D.slot(s)?.holding === w.mol));
  const look = (at, yaw, pitch) => {                                // put the head somewhere in the room, looking somewhere
    const M = R().THREE, p = D.toDevice(at), q = D.turnDevice(new M.Quaternion().setFromEuler(new M.Euler(pitch, yaw, 0, 'YXZ'))); xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w);
  };
  const letGo = async () => { for (const s of both) if (D.slot(s).holding) await D.grip(s, false); };

  // ---- watched on every frame of the whole run, whatever the test is doing at that moment
  const W = T.watched = { frames: 0, held: 0, on: 0, dark: 0, gone: 0, stray: 0, eaten: 0, turn: 0, both: 0, ray: 0, way: 0, wide: 0, high: 0, texts: 0, draws: 0, rides: 0, askew: 0, told: 0, numbers: 0, lineOn: 0, lineWay: 0, lineRay: 0, second: 0, pair: 0, fake: 0, mixed: 0, events: 0, swapped: 0, times: [], fastest: 0, same: 0, last: '', aside: 0, marks: 0, twice: 0, where: [] };
  const corners = () => { const p = R().readout; p.face.updateWorldMatrix(true, false); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => D.V(x * p.width / 2, y * p.height / 2, 0).applyMatrix4(p.face.matrixWorld)); };
  // does the line from a towards b meet the four-cornered panel? Returns how far along, 1 being b, or null
  function meets(a, b, c) {
    const u = c[1].clone().sub(c[0]), v = c[3].clone().sub(c[0]), n = u.clone().cross(v), d = b.clone().sub(a), k = d.dot(n); if (Math.abs(k) < 1e-12) return null;
    const t = c[0].clone().sub(a).dot(n) / k; if (t <= 0) return null;
    const p = a.clone().addScaledVector(d, t).sub(c[0]), x = p.dot(u) / u.lengthSq(), y = p.dot(v) / v.lengthSq(); return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? t : null;
  }
  function watch() {
    const r = R(), p = r?.readout; if (!p || !lig || !r.renderer.xr.isPresenting) return;
    W.frames++; const now = performance.now(), h = anyHeld(), draws = p.canvas.draws || 0; watchPair(now);
    W.texts = Math.max(W.texts, texts().length); watchScale();
    if (r.height.visible && !r.note.visible) W.marks++;
    if (r.lipid.group.visible !== (r.sheet.material.uniforms.uGone.value >= 0) || r.lipid.group.visible !== !!r.lipid.from) W.twice++;
    if (h) W.held++; if (h && !p.visible) { W.dark++; if (T.now !== 'ways') W.gone++; if (W.where.length < 5) W.where.push(['dark', T.now, D.world(r.input.slots[0].controller).toArray(), D.world(r.input.slots[1].controller).toArray(), r.head.position.toArray(), r.head.yaw, r.head.pitch]); }
    if (!h && p.visible && !r.carazolol.settled) W.stray++;
    if (r.input.slots.some(s => s.hit?.object === p.object)) W.eaten++;                            // a laser that ends on the readout
    if (draws !== W.draws) {
      const text = (p.canvas.said || []).map(k => k.s + k.c).join('|'); if (draws !== W.draws + 1) W.fastest = 99; W.draws = draws; if (text === W.last) W.same++; W.last = text;
      W.times.push(now); while (now - W.times[0] >= 1000) W.times.shift(); W.fastest = Math.max(W.fastest, W.times.length);
      // RATE is 6 a second. R6.0 draws the panel at once when the other molecule comes to it, so that it never stands there with the
      // name or the numbers of the one before, and that drawing can fall inside the second of a drawing before it: 7, never more.
      // T.redraw, where no other molecule comes, still holds it to 6.
    }
    if (!p.visible) return; W.on++;
    const c = corners(), e = r.head.position, q = r.head.quaternion.clone().invert(), P = pocket();
    for (const k of c) { const v = k.clone().sub(e).applyQuaternion(q); W.wide = Math.max(W.wide, Math.abs(Math.atan2(v.x, -v.z))); W.high = Math.max(W.high, Math.abs(Math.atan2(v.y, Math.hypot(v.x, v.z)))); }
    const mid4 = c[0].clone().add(c[2]).multiplyScalar(0.5).sub(e).applyQuaternion(q); W.turn += Math.atan2(Math.hypot(mid4.x, mid4.y), -mid4.z);      // how far he has to move his eyes
    if (r.renderer.xr.getCamera().cameras.every(eye => { const m = new r.THREE.Matrix4().multiplyMatrices(r.rig.matrixWorld, eye.matrix).invert(); return c.every(k => { const v = k.clone().applyMatrix4(m), x = eye.projectionMatrix.elements; return v.z < 0 && Math.abs((x[0] * v.x + x[8] * v.z) / -v.z) < 1 && Math.abs((x[5] * v.y + x[9] * v.z) / -v.z) < 1; }); })) W.both++;
    const right = D.V(0.032, 0, 0).applyQuaternion(r.head.quaternion), from = [e, e.clone().add(right), e.clone().sub(right)];
    for (const s of r.input.slots) if (s.source && s.controller.visible) {
      const a = D.world(s.controller), t = meets(a, P, c); if (t !== null && t < 1) W.ray++;      // the ray itself
      if (from.some(eye => { for (let i = 0; i <= 40; i++) if (meets(eye, a.clone().lerp(P, i / 40), c) !== null) return true; return false; })) { W.way++; if (W.where.length < 5) W.where.push(['way', T.now, s.side]); }    // as each eye sees it
    }
  }
  // Whose numbers have to stand on the panel, by the test's own account: of the molecules in the hands, and of carazolol for four seconds after it
  // has settled, the one to which something happened last. And of bisoprolol there is never an RMSD
  function watchPair(now) {
    const r = R(), hands = both.map(s => D.slot(s)?.holding); for (const w of [CAR, BIS]) {
      const h = hands.includes(w.mol); if (h && !w.held) { w.event = ++W.events; w.stays = -1; } if (!h && w.held && w === CAR && r.carazolol.settled) { w.event = ++W.events; w.stays = now + 4000; } w.held = h;
    }
    if (CAR.held && BIS.held) W.pair++; if (hands[0] && hands[0] === hands[1] && CAR.held && BIS.held) W.swapped++;
    const s = r.readout.visible ? shows() : null; if (!s) return; if (s.who === 'Bisoprolol') { W.second++; if (s.count !== 1 || s.rmsd !== null || !s.none || s.label || s.amine !== 'N1') W.fake++; } else if (s.count !== 2 || s.none || !s.label || s.amine !== 'N19') W.fake++;
    const back = r.carazolol.settled && !CAR.held && !(CAR.stays > 0), long = CAR.stays > 0 && r.carazolol.settled, may = [CAR, BIS].filter(w => w.held || w === CAR && (long && now < w.stays + 500 || back)).sort((a, b) => b.event - a.event);      // back: docked, and shown once more after a move
    const good = !may.length || s.who === may[0].name || may[0] === CAR && !CAR.held && (back || now > CAR.stays - 100) && s.who === may[1]?.name; if (!good) { W.mixed++; if (W.where.length < 5) W.where.push(['whose', T.now, s.who, may.map(w => w.name).join(), now - (CAR.stays || 0)]); }
  }
  const step = D.step.bind(D); D.step = async (n = 1) => { for (let i = 0; i < n; i++) { await step(1); watch(); } };
  // With mute controllers the page gives the browser 60 ms to announce a grip itself, the first two times, before it goes by the
  // gamepad. A person holds the grip longer than that, so this hand does too. Without it two checks of R2.0 look too early.
  const grip = D.grip; D.grip = async (...a) => { await grip(...a); if (window.SWALLOWED) await D.step(6); };
  const since = async f => { const a = { ...W }; await f(); return k => W[k] - a[k]; };

  // The page notes for the report whether all three numbers changed. Beside the stand only two of them can. At the pocket all three do
  // Box 7 of R6.0 reads "Walk with the left stick, or turn with the right", so it ticks at any size and a turn ticks it too. The
  // walk over the marker in T.human ticks it already, and T.human looks that it does, so in a whole run the box is ticked before this
  // check begins. Both legs are still judged here: the box may never be ticked while he has neither walked half a metre nor turned,
  // walking must carry him and leave it ticked, and one snap of the right stick must turn him. Run this check on its own and the box
  // is open, so the step from open to ticked is judged there, as it was in R1.0.
  T.move = async () => {
    const r = R(), w = () => r.walker, had = box('move');
    if (had && !(w().walked > 0.5 || w().turns > 0)) return [false, `box 7 is ticked after ${w().walked.toFixed(2)} m walked and ${w().turns} turns: nothing he did ticked it`];
    const z = r.head.position.z;
    await D.stick('left', 0, -1, 30); await D.stick('left', 0, 0, 2); const near5 = Math.abs(r.head.position.z - z), early = box('move');
    await D.stick('left', 0, -1, 30); await D.stick('left', 0, 0, 2); const far = Math.abs(r.head.position.z - z), walked = box('move');
    const turns = w().turns, yaw = r.head.yaw;
    await D.stick('right', 1, 0, 3); await D.stick('right', 0, 0, 3); const by = r.head.yaw - yaw, one = Math.abs(by) > 1e-6 && w().turns === turns + 1 && box('move');
    await D.stick('right', -1, 0, 3); await D.stick('right', 0, 0, 3); const back = Math.abs(r.head.yaw - yaw) < 1e-9;      // and back, so the checks after this one find him as they expect
    const step = had || near5 > 0.5 || !early;
    return [far > 0.5 && walked && step && one && back,
      `${had ? `box 7 was ticked before this check, after ${w().walked.toFixed(2)} m walked and ${w().turns} turns` : 'box 7 was open when this check began'}; walked ${near5.toFixed(2)} m: ${early ? 'ticked' : 'open'}; ${far.toFixed(2)} m: ${walked ? 'ticked' : 'OPEN'}; one snap of the right stick turned him by ${(by * 57.3).toFixed(0)}°${one ? '' : ' WRONG'} and the snap back left him as he was${back ? '' : ' WRONG'}`];
  };

  T.six = async () => {
    look(D.V(0, 1.65, -0.3), 0, 0); await rest(); const none = !R().log.changed, ok = await take('right', false); await D.step(20); const a = shows(); let two = false;
    for (let i = 1; i <= 30; i++) { D.place('right', D.rest('right').add(D.V(0.004 * i, 0.003 * i, 0)), D.rest('right').add(D.V(0.02 * i, 0.003 * i, -1))); await D.step(); }
    await D.step(13); const b = shows(); two = a.contacts === 0 && b.contacts === 0 && a.rmsd !== b.rmsd && a.anchor !== b.anchor; const early = R().log.changed;
    await carry('right', [1.6, -1.2, 1.4], 25); await D.step(13); const c = shows(), late = R().log.changed; await letGo(); await D.step(3);
    return [ok && none && two && !early && c.contacts > 0 && late && !R().readout.visible, `beside the stand ${a.text} became ${b.text}: ${early ? 'ALL THREE NOTED' : 'not all three'}; at the pocket ${c.text}: ${late ? 'all three' : 'NOT ALL'}`];
  };

  // Hold it in a known pose and read the panel. The runner works out what it has to say, from the two data files alone
  T.pose = async (side, shift, turn) => {
    if (!D.slot(side).holding) { await walkTo(-0.95); await take(side, true); }
    await carry(side, shift, turn); await D.step(15); return { ...shows(), measured: T.rmsd(), match: R().state().matched };
  };

  // They change while it moves, stand still while it is held still, and are gone when it is let go
  T.change = async () => {
    const seen = new Set(), P = R().readout; if (!held()) await take('right', true); await carry('right', [0, 0, 0], 0, 30);
    const a = await since(async () => { for (let i = 1; i <= 8; i++) { await carry('right', [0.9 * i, -0.4 * i, 0.3 * i], 9 * i, 13); seen.add(shows().text); } }), moving = a('draws');
    await D.step(13); const text = shows().text, b = await since(() => D.step(144)), still = b('draws'), same = shows().text === text;
    const before = P.canvas.draws; await D.grip('right', false); const gone = !P.visible, at = D.world(R().mol), v = [...P.values];
    const c = await since(async () => { for (let i = 0; i < 40; i++) { D.place('right', D.rest('right').add(D.V(0.005 * i, 0, 0)), D.rest('right').add(D.V(0.01 * i, 0.02 * i, -1))); await D.step(); } });
    const kept = D.world(R().mol).distanceTo(at) < 1e-9 && v.every((x, i) => x === P.values[i]); await rest();
    return [seen.size === 8 && moving >= 8 && still === 0 && same && gone && kept && c('draws') === 0 && P.canvas.draws - before <= 1 && c('on') === 0,
      `moved to 8 places: ${seen.size} different readings; held still for 2 s: ${still} redraws, reading ${same ? 'unchanged' : 'CHANGED'}; let go: ${gone ? 'gone at once' : 'STILL THERE'}, nothing computed or drawn afterwards`];
  };

  // The numbers of a molecule that has settled stay for four seconds, and no longer. Taken away in that time, they go
  T.settle = async () => {
    const P = R().readout; await take('right', true); await carry('right', [-0.6, 0.5, 0.4], 12); await D.step(13); const a = shows();
    await D.grip('right', false); const on = P.visible; await D.step(34); const b = shows(); await rest(); await D.step(180); const later = shows()?.text;
    let n = 0; while (P.visible && n < 400) { await D.step(); n++; } const s = (34 + 3 + 180 + n + 6) / 72;
    // once more, and this time the button takes it home while its numbers are still there
    await take('right', true); await carry('right', [0.5, 0.3, -0.4], 8); await D.grip('right', false); await D.step(40); const again = P.visible;
    if (!R().check.visible) await D.tap('left', 'x-button'); D.place('left', D.rest('left'), D.centre(R().check, R().check.buttons.find(k => k.id === 'back carazolol'))); await D.step(3); if (D.slot('left').hit?.spec.name !== 'device check') { await D.tap('left', 'x-button'); if (!R().check.visible) await D.tap('left', 'x-button'); D.place('left', D.rest('left'), D.centre(R().check, R().check.buttons.find(k => k.id === 'back carazolol'))); await D.step(3); }
    await press('left'); const off = !P.visible; await D.step(80); await rest();
    return [on && a.green && b?.text === '19 of 19, 0.00, 2.47' && b.green && b.marked && later === b.text && s > 3.9 && s < 4.8 && again && off, `let go at ${a.text}, settled to ${b?.text}, stayed for ${s.toFixed(1)} s with the flight; sent home by the button: gone at once`];
  };

  // Ten seconds of a hand that never stops, then ten seconds of a hand that is quite still
  T.redraw = async () => {
    const P = R().readout; await take('right', true); await carry('right', [2, 1, 0], 20);
    const wave = async (n, k) => { const M = R().THREE, h = D.hold.right, p = h.p.clone(), q = h.q.clone(); for (let i = 0; i < n; i++) { const t = i / 72; D.hold.right = { p: p.clone().add(D.V(0.05 * Math.sin(2.1 * t) * k, 0.04 * Math.sin(3.3 * t) * k, 0.05 * Math.sin(1.7 * t) * k)), q: q.clone().premultiply(new M.Quaternion().setFromAxisAngle(D.V(0, 1, 0), 0.4 * Math.sin(1.3 * t) * k)) }; D.pose('right'); await D.step(); } };
    D.noise = 1; const a = await since(() => wave(720, 1)); D.noise = 0; const moving = a('draws'); D.pose('right'); await D.step(13);
    const b = await since(() => wave(720, 0)), still = b('draws');
    T.blind(false); await D.step(13); const sent = P.canvas.sent || 0, c = await since(() => wave(36, 1)), up = P.canvas.sent - sent, drawn = c('draws'); T.blind(true); await letGo(); await rest();
    return [moving > 40 && moving <= 60 && still === 0 && W.fastest <= 6 && up === drawn && drawn > 0, `ten seconds of moving, 720 frames: ${moving} redraws, the limit is 60; ten seconds held still: ${still}; ${drawn} redraws in half a second sent ${up} pictures to the graphics chip`];
  };

  // Three texts at most, with everything open that can be open
  T.texts = async () => {
    const r = R(), out = []; if (!r.check.visible) await D.tap('left', 'x-button'); await rest(); await take('right', true); await carry('right', [-5, 2, 4], 30);
    const aim = async () => { const a = atoms.find((a, i) => i % 7 === 0 && !a.leaves && first(D.rest('left'), toRoom(a), true) === a && (D.place('left', D.rest('left'), toRoom(a)), true)); await D.step(3); return a; };
    const count = () => texts().length;
    let a = await aim(); const name = r.name.visible && r.name.key === a.n + '|', n1 = count();
    await D.tap('left', 'y-button'); await aim(); const up = r.diagnostics.visible && r.readout.visible, noName = !r.name.visible, n2 = count();
    a = await aim(); const onIt = D.slot('left').hit?.spec.name; await press('left'); const n3 = count(), note = r.note.visible && !r.diagnostics.visible;
    await D.tap('left', 'y-button'); const n4 = count(), back = r.diagnostics.visible && !r.note.visible; await D.tap('left', 'y-button'); if (r.diagnostics.visible) await D.tap('left', 'y-button');
    await letGo(); await rest();
    return [name && up && noName && note && back && onIt === 'receptor' && [n1, n2, n3, n4].every(n => n <= 3), `the other hand points: name shown, ${n1} texts; diagnostics opened as well: no name, ${n2}; trigger: note opens and diagnostics close, ${n3}; diagnostics again: the note closes, ${n4}`];
  };

  // With carazolol in one hand, the other hand still points at what it likes: the readout gives way to its ray
  T.free = async () => {
    const out = []; let ok = true; look(D.V(0, 1.65, -0.6), 0, -0.1); await rest();
    for (const side of both) {
      const free = side === 'left' ? 'right' : 'left', was = R().log.aside; await take(side, true); await carry(side, [side === 'left' ? 6 : -6, 4, -14], 30, 40); let tried = 0, right = 0; const other = [];
      const m = D.world(R().mol), clear = (a, b) => { const d = b.clone().sub(a), t = Math.max(0, Math.min(1, m.clone().sub(a).dot(d) / d.lengthSq())); return a.clone().addScaledVector(d, t).distanceTo(m) > 0.22; };
      const c = await since(async () => { for (const a of atoms.filter((a, i) => i % 3 === 1 && !a.leaves)) {
        if (tried >= 60) break; const from = D.rest(free), at = toRoom(a); if (first(from, at, true) !== a || !clear(from, at)) continue;
        D.place(free, from, at); await D.step(); tried++; const h = D.slot(free).hit; if (h?.spec.name === 'receptor' && R().name.visible && R().name.key === a.n + '|') right++; else other.push(`${a.n} gave ${h?.spec.name}`);
      } });
      ok &&= tried === 60 && right === tried && c('dark') === 0; out.push(`${side} hand full: the other names ${right} of ${tried} atoms rightly, the readout hidden in ${c('dark')} frames, moved aside ${R().log.aside - was} times ${other.slice(0, 2).join('; ')}`);
      await letGo(); await rest();
    }
    return [ok, out.join('; ')];
  };

  // One minute of a restless visitor: head and both hands go wherever arms can reach, with carazolol in one hand, the other, or both, and
  // then with carazolol in one and bisoprolol in the other
  T.ways = async () => {
    const M = R().THREE, out = []; let ok = true, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [hands, two] of [[['right']], [['left']], [['right', 'left']], [['right', 'left'], true]]) {
      await letGo(); await rest(); await take(hands[0], true); if (two) await takeOne(hands[1], false, BIS); else if (hands[1]) { const at = D.world(R().mol); D.place(hands[1], at.clone().add(D.V(0.1, 0.05, 0.1)), at); await D.step(2); await D.grip(hands[1], true); }
      const w = Array.from({ length: 14 }, () => [0.7 + 2.2 * rnd(), 6.28 * rnd()]), k = (i, t) => 0.5 + 0.5 * Math.sin(w[i][0] * t + w[i][1]), mix = (i, t, a, b) => a + (b - a) * k(i, t), aside = R().log.aside;
      const c = await since(async () => {
        for (let i = 0; i < 1440; i++) {
          const t = i / 72, soft = Math.min(1, t), e = D.V(mix(0, t, -0.4, 0.4), mix(1, t, 1.45, 1.75), mix(2, t * 0.4, -1.4, -0.2)), P = pocket(), yaw = Math.atan2(e.x - P.x, e.z - P.z) + mix(3, t, -0.8, 0.8), pitch = mix(4, t, -0.9, 0.25);
          look(e, yaw, pitch); const f = D.V(-Math.sin(yaw), 0, -Math.cos(yaw)), r = D.V(Math.cos(yaw), 0, -Math.sin(yaw));
          for (const [side, j, n] of [['right', 5, 1], ['left', 9, -1]]) { const p = e.clone().addScaledVector(r, n * mix(j, t, -0.1, 0.55)).addScaledVector(f, mix(j + 1, t, 0.2, 0.62)).add(D.V(0, mix(j + 2, t, -0.65, 0.12), 0)); D.place(side, p, k(j + 3, t) > 0.3 ? P : p.clone().add(f)); }
          await D.step();
        }
      });
      ok &&= c('ray') === 0 && c('way') === 0 && c('eaten') === 0 && c('dark') < 0.03 * c('held'); if (two && !both.every(s => D.slot(s).holding === (s === 'right' ? CAR : BIS).mol)) ok = false; out.push(`${two ? 'one in each hand' : hands.join(' and ')}: on for ${c('on')} of ${c('held')} frames, in the way in ${c('way')}, a ray stopped in ${c('ray') + c('eaten')}, moved aside ${R().log.aside - aside} times`);
    }
    await letGo(); look(D.V(0, 1.65, -0.95), 0, 0); await rest(); ok &&= await sendHome(BIS); await rest();
    return [ok, out.join('; ')];
  };

  // An ordinary docking, from the first grip to the last look: he looks at the stand, takes it, turns, walks up, and brings it
  // in with a trembling hand while his eyes go to and fro between the molecule and the pocket. How restless is the readout?
  T.visit = async () => {
    const M = R().THREE, out = []; let ok = true;
    for (const side of ['right', 'left']) {
      await letGo(); await rest(); await T.home(); if (R().diagnostics.visible) await D.tap('left', 'y-button');
      let eye = D.V(0, 1.65, 0), yaw = 0, pitch = -0.1; const aside = R().log.aside, other = side === 'left' ? 'right' : 'left';
      const gaze = (at, k) => { const h = R().head.position, y = Math.atan2(h.x - at.x, h.z - at.z), p = Math.atan2(at.y - h.y, Math.hypot(h.x - at.x, h.z - at.z)); yaw += Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)) * k; pitch += (p - pitch) * k; look(h.clone(), yaw, pitch); };
      look(eye, 0, -0.1); await rest(); const c = await since(async () => {
        for (let i = 0; i < 50; i++) { gaze(D.world(R().mol), 0.1); D.place(side, D.rest(side), D.world(R().mol)); await D.step(); }
        await D.grip(side, true); D.noise = 1;
        for (let i = 0; i < 60; i++) { gaze(pocket(), 0.1); D.place(side, D.rest(side), D.world(D.slot(side).controller).lerp(pocket(), Math.min(1, i / 40))); await D.step(); }
        let n = 0; while (R().head.position.z > -0.95 && n++ < 200) await D.stick('left', 0, -1, 2); await D.stick('left', 0, 0, 2); yaw = R().head.yaw;
        await carry(side, [0.6, -0.5, 0.5], 12, 290, k => gaze(D.world(R().mol).lerp(pocket(), 0.5 + 0.5 * Math.sin(k * 14)), 0.12));
        for (let i = 0; i < 40; i++) { gaze(pocket(), 0.1); await D.step(); } D.noise = 0; await D.grip(side, false); for (let i = 0; i < 100; i++) { gaze(pocket(), 0.1); await D.step(); }
      });
      const n = R().log.aside - aside; ok &&= c('dark') === 0 && c('way') === 0 && R().state().settled && n <= 6; out.push(`${side} hand: readout on for ${(c('on') / 72).toFixed(1)} s, hidden in ${c('dark')} frames, on average ${(c('turn') / c('on') * 180 / Math.PI).toFixed(0)}° from where he looks, whole in both eyes in ${(100 * c('both') / c('on')).toFixed(0)}% of the frames, moved aside ${n} times`);
      D.place(other, D.rest(other), D.rest(other).add(down()));
    }
    await D.step(300); await rest(); return [ok, out.join('; ')];
  };

  // For the picture: carazolol in the hand on its way in, and where every spot of the panel has to appear in each eye
  T.scene = async (shift, turn) => {
    T.blind(true); await letGo(); look(D.V(0, 1.65, -0.95), 0, -0.2); await rest(); await take('right', true); await carry('right', shift, turn); await D.step(15); T.blind(false); await D.step(2);
    const x = R().renderer.xr, M = R().THREE, W2 = innerWidth / 2, H = innerHeight, p = R().readout, spots = [];
    x.getCamera().cameras.forEach((eye, e) => {
      const m = new M.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert();
      for (let i = 1; i < 60; i++) for (let j = 1; j < 38; j++) {
        const v = D.V((i / 60 - 0.5) * p.width, (0.5 - j / 38) * p.height, 0).applyMatrix4(p.face.matrixWorld).applyMatrix4(m), c = new M.Vector4(v.x, v.y, v.z, 1).applyMatrix4(eye.projectionMatrix), X = c.x / c.w, Y = c.y / c.w;
        spots.push([e, i / 60, j / 38, Math.abs(X) < 0.995 && Math.abs(Y) < 0.995 ? (e + 0.5 + 0.5 * X) * W2 : -1, (0.5 - 0.5 * Y) * H]);
      }
    });
    return { spots, canvas: p.canvas.toDataURL(), shows: shows() };
  };
  T.after = async () => { await letGo(); await rest(); await T.home(); };

  // ================ the membrane ================
  const quietly = async f => {                                     // the head goes elsewhere for a check, and back afterwards
    const p = [xr.position.x, xr.position.y, xr.position.z], q = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w];
    try { return await f(); } finally { await letGo(); xr.position.set(...p); xr.quaternion.set(...q); await rest(); }
  };
  const stand = async (x, y, z, yaw = 0, pitch = -0.1) => { look(D.V(x, y, z), yaw, pitch); await rest(); };
  const noPanels = async () => { const r = R(); for (let i = 0; i < 3 && r.check.visible; i++) await D.tap('left', 'x-button'); for (let i = 0; i < 3 && r.diagnostics.visible; i++) await D.tap('left', 'y-button'); };
  const panel = async () => { for (let i = 0; i < 3 && !R().check.visible; i++) await D.tap('left', 'x-button'); await D.step(2); };
  // carazolol back to its stand, with the button of a panel called just now, and with the hand that has a free way to it
  const drugHome = async () => {
    await noPanels(); await panel(); const P = R().check, b = P.buttons.find(k => k.id === 'back carazolol');
    let free = false; for (const [side, up] of [['left', 0], ['right', 0], ['left', 0.35], ['right', 0.35], ['left', -0.25], ['right', -0.25]]) { if (free) break; const from = D.rest(side).add(D.V(0, up, 0)); D.place(side, from, D.centre(P, b)); await D.step(2); free = D.slot(side).hit?.spec.name === 'device check'; if (free) await press(side); D.place(side, D.rest(side), D.rest(side).add(down())); }
    await D.step(80); await rest(); return D.world(R().mol).distanceTo(D.V(R().STAND.x, R().STAND.top + 0.1, R().STAND.z)) < 0.001;
  };
  let seed4 = 11; const dice = () => (seed4 = (seed4 * 16807) % 2147483647) / 2147483647;
  const aim = async (side, at, from = D.rest(side)) => { const idle = side === 'left' ? 'right' : 'left'; D.place(side, from, at); if (!D.slot(idle).holding) D.place(idle, D.rest(idle), D.rest(idle).add(down())); await D.step(1); return D.slot(side).hit; };
  // an atom of the first rows that a hand can see from here, near this place on the cut face. part: any, or this one
  const seenAtom = (from, x, wide, part = null, row = 1) => {
    const pool = lipids().filter(a => a.row <= row && (!part || a.part === part) && Math.abs(a.at.x - x) < wide);
    for (let i = 0; i < 400; i++) { const a = pool[Math.floor(dice() * pool.length)]; if (first(from, a.at, R().receptor.isOpen) === a) return a; }
    return null;
  };

  // The sheet that is drawn, against the numbers in data/pocket.json
  T.geometry = async () => {
    const r = R(), m = pocketFile.membrane, all = lipids(), M = r.THREE, out = []; let ok = true;
    const say = (good, text) => { ok &&= good; out.push(good ? text : `WRONG: ${text}`); };
    // what goes to the graphics chip is this list, atom for atom
    const key = (id, x, y, z) => `${id} ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`, known = new Map(), sheetAt = r.sheet.object;
    for (const a of all) { const v = sheetAt.worldToLocal(a.at.clone()); a.own = v; for (const e of [[0, 0, 0], [0.03, 0, 0], [-0.03, 0, 0], [0, 0.03, 0], [0, -0.03, 0], [0, 0, 0.03], [0, 0, -0.03]]) known.set(key(a.lipid, v.x + e[0], v.y + e[1], v.z + e[2]), a); }
    let drawn = 0, lost = 0, worst = 0; const phos = [], tail5 = [], rest5 = [];
    for (const p of r.sheet.pieces) for (const mesh of [p.atoms, p.backAtoms]) {
      const P = mesh.geometry.getAttribute('iPos'), A = mesh.geometry.getAttribute('iAtom'), N = mesh.geometry.getAttribute('iWhole');
      for (let i = 0; i < P.count; i++) { const what = mesh.userData.atoms[i], up = P.getZ(i); if (what.name === 'P') phos.push(up); (what.part === 'tail' ? tail5 : rest5).push(Math.abs(up)); const a = known.get(key(N.getX(i), P.getX(i), P.getY(i), P.getZ(i))); if (!a) { lost++; continue; } drawn++; worst = Math.max(worst, a.own.distanceTo(D.V(P.getX(i), P.getY(i), P.getZ(i))), Math.abs(a.r - A.getX(i))); }
    }
    say(lost === 0 && drawn === all.length && worst < 0.001, `${drawn} drawn atoms of ${new Set(all.map(a => a.lipid)).size} whole lipids, each where the files put it, to ${worst.toFixed(5)} Å`);
    const mean = l => l.reduce((t, x) => t + x, 0) / l.length, top = mean(phos.filter(h => h > 0)), low = mean(phos.filter(h => h < 0));
    say(Math.abs(top - low - m.headToHead) < 0.05, `phosphate to phosphate ${(top - low).toFixed(2)} Å, the file says ${m.headToHead}`);
    const wide = 2 * tail5.reduce((t, x) => Math.max(t, x), 0), outer = 2 * rest5.reduce((t, x) => Math.min(t, x), 99);
    say(wide <= m.belt && wide > m.belt - 1 && outer >= m.belt, `the belt of the file is ${m.belt} Å thick: every tail atom lies inside it, within ${wide.toFixed(2)}, and every other atom outside it, from ${outer.toFixed(2)}`);
    // how much sheet for one lipid: counted in many windows laid at random over the sheet, away from the receptor
    for (const leaf of [1, -1]) { let n = 0; const L = r.sheet.lipids.filter(l => l.leaf === leaf), w = 90, d = 55, K = 4000; for (let k = 0; k < K; k++) { const x = (k & 1 ? 1 : -1) * (75 + dice() * 25) - w / 2, y = 12 + dice() * 50; for (const l of L) if (l.x > x && l.x < x + w && l.y > y && l.y < y + d) n++; } const area = K * w * d / n; say(Math.abs(area - 65) < 0.65, `${area.toFixed(1)} Å² for each lipid of the ${leaf > 0 ? 'outer' : 'inner'} leaflet, asked for 65`); }
    // the receptor stands in it as its own file says
    const up = D.V(0, 0, 1).transformDirection(sheetAt.matrixWorld), axis = D.V(0, 0, 1).transformDirection(r.receptor.model.matrixWorld), mid4 = Math.abs(sheetAt.getWorldPosition(D.V()).y - midY());
    say(up.angleTo(axis) < 1e-4 && mid4 < 1e-6, `the membrane normal of the receptor file and of the sheet agree to ${(up.angleTo(axis) * 57.3).toFixed(4)}°, the midplanes to ${(mid4 * 1000).toFixed(3)} mm`);
    let close = 99; const fix = atoms.map(a => toRoom(a)); for (const a of all) { let n = 99; for (const p of fix) { const d2 = (p.x - a.at.x) ** 2 + (p.y - a.at.y) ** 2 + (p.z - a.at.z) ** 2; if (d2 < n) n = d2; } n = Math.sqrt(n) / S; close = Math.min(close, n); }
    say(close > 2.6, `the nearest atoms of lipid and receptor are ${close.toFixed(2)} Å apart`);
    const out3 = Math.max(...all.filter((a, i) => i % 1 === 0).map(a => a.at.z).slice(0, 1e5).reduce((t, x) => (x > t[0] ? [x] : t), [-99])); say(out3 < cutZ() + 0.03, `no lipid stands out of the cut by more than ${((out3 - cutZ()) * 1000).toFixed(0)} mm`);
    const box4 = new M.Box3(); for (const l of r.sheet.lipids) box4.expandByPoint(D.V(l.x * S, l.y * S, 0)); const size4 = box4.getSize(D.V()); say(size4.x > 8 && size4.y > 2.5, `the sheet is ${size4.x.toFixed(1)} m wide and ${size4.y.toFixed(1)} m deep, ${r.sheet.lipids.length} lipids`);
    return [ok, out.join('; ')];
  };

  // Names all over the sheet, from six places in the room, with both hands
  T.sheetNames = async () => quietly(async () => {
    const out = [], parts = new Set(), other = []; let tried = 0, right = 0, off = 0, far = 0, farRight = 0, left = 99, most = -99; await noPanels(); const had = boxes().join();
    const high = R().rig.position.y > 0 ? 1.7 : 1.9;                // somebody who sits is lifted by the page, and set down again when he stands up. Not in the middle of this
    for (const [x, y, z] of [[0, 1.65, 0], [-1.7, 1.65, -0.9], [1.9, 1.45, -0.8], [3.3, 1.65, -1.2], [-3.4, 1.2, -1.1], [-0.9, high, -0.6]]) {
      await stand(x, y, z);
      for (const side of both) for (let i = 0; i < 26; i++) {
        const from = D.rest(side), a = seenAtom(from, x, 1.7, i % 3 ? null : i % 2 ? 'phosphate' : 'link'); if (!a || a.at.distanceTo(D.V(x, y, z)) > 2.9) continue;
        const spot = first.point, h = await aim(side, a.at, from); tried++; parts.add(a.part); left = Math.min(left, a.at.x); most = Math.max(most, a.at.x);
        const good = h?.spec.name === 'membrane' && R().name.visible && R().name.key === NAMES[a.part] + '|'; if (good) { right++; off = Math.max(off, h.point.distanceTo(spot)); } else other.push(`${a.part} gave ${h?.spec.name}, ${R().name.key}`);
      }
      // and far away, where it is drawn with plainer atoms: by the height of the spot alone
      for (let i = 0; i < 20; i++) {
        const X = x + (i % 2 ? 1 : -1) * (3.4 + dice() * 1.2); if (Math.abs(X) > 5.8) continue; const H = i % 5 < 2 ? 12.5 : 22, h = await aim('right', D.V(X, midY() + (dice() * 2 - 1 > 0 ? 1 : -1) * (H === 22 ? 22 : dice() * H) * S, cutZ() - 0.15));
        if (h?.spec.name !== 'membrane') continue; const up = Math.abs(h.point.y - midY()) / S, want = up < 13.8 ? 'Acyl tails|' : up > 21.5 ? 'Phosphate head|' : null; if (!want) continue; far++; if (R().name.key === want && R().name.visible) farRight++; else other.push(`far, at ${up.toFixed(1)} Å: ${R().name.key}`);
      }
    }
    const a = seenAtom(D.rest('left'), -0.9, 1.5); await aim('left', a.at); await D.step(50); const same = boxes().join() === had; await panel();
    return [tried > 220 && right === tried && off < 0.0005 && far > 15 && farRight === far && parts.size === 4 && same, `${right} of ${tried} points named rightly between ${left.toFixed(1)} and ${most.toFixed(1)} m along the sheet, from 6 places; the laser ends at most ${(off * 1000).toFixed(2)} mm from the true spot; ${farRight} of ${far} points further than 3.4 m off, by their height; ${same ? 'no box ticks for the sheet' : 'A BOX HAS TICKED FOR THE SHEET'} ${other.slice(0, 3).join('; ')}`];
  });

  // The trigger opens one note, two or three sentences, with the numbers of the file, and it fits on its card
  T.sheetNote = async () => quietly(async () => {
    const out = [], r = R(), m = pocketFile.membrane, need = { tail: m.belt.toFixed(1), phosphate: m.headToHead.toFixed(1), choline: m.headToHead.toFixed(1), link: m.headToHead.toFixed(1) }; let ok = true; await noPanels(); await stand(-1.0, 1.65, -0.5);
    for (const [i, part] of ['tail', 'phosphate', 'link', 'choline'].entries()) {
      const side = both[i % 2], a = seenAtom(D.rest(side), -1.0, 1.2, part); await aim(side, a.at); await D.step(1); await press(side);
      const [title, body] = r.note.key.split('|'), said = r.note.canvas.said.map(k => k.s), lines = said.slice(said.lastIndexOf(title) + 1), n = body.match(/[.!?](\s|$)/g).length, d = r.note.mesh.position.distanceTo(r.head.position);
      const good = r.note.visible && !r.name.visible && title === NAMES[part] && n >= 2 && n <= 3 && body.includes(need[part]) && lines.join(' ') === body && lines.length <= 3 && d < 1.3; ok &&= good; out.push(`${title}: ${n} sentences on ${lines.length} lines${good ? '' : ' WRONG ' + body}`);
    }
    const plain = /not a simulated membrane/i.test(r.WORDS.bilayer[1]) && /measured geometry/i.test(r.WORDS.bilayer[1]); await aim('right', D.rest('right').add(D.V(0, 0.8, 0.3))); await D.step(2); await press('right'); const shut = !r.note.visible; await panel();
    return [ok && shut && plain, `${out.join('; ')}; one at a time, closed by a pull elsewhere; the note says that the sheet is built to measured geometry and is not a simulated membrane`];
  });

  // One lipid out and home again, from afar, from near by, from very far and with the hand at it
  const inHand = () => { const g = R().lipid.group; g.updateWorldMatrix(true, true); const body = g.children.find(c => c.visible), P = body.geometry.getAttribute('iPos'); return Array.from({ length: P.count }, (_, i) => D.V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(body.matrixWorld)); };
  T.lipid = async () => quietly(async () => {
    const out = [], r = R(); let ok = true; const stands = await drugHome(), had = boxes().join(); await noPanels();
    for (const [name, at, x, side, touch] of [['from the middle of the room', [0, 1.65, 0], -1.0, 'left'], ['from near by', [1.6, 1.6, -1.0], 1.5, 'right'], ['from 4 m off', [-2.4, 1.65, -0.4], 1.3, 'right'], ['with the hand at it', [-1.5, 1.6, -1.35], -1.5, 'left', true]]) {
      await stand(...at, name === 'from 4 m off' ? -0.9 : 0); let a = null, from = null;
      if (touch) { a = lipids().filter(k => k.row === 0 && k.part === 'tail' && Math.abs(k.at.x - x) < 0.3 && Math.abs(k.h) < 9).sort((p, q) => q.at.z - p.at.z)[0]; from = a.at.clone().add(D.V(0, 0, 0.075)); }
      else { from = D.rest(side); a = seenAtom(from, x, 0.6, null, 0); }
      const id = a.lipid, mine = lipids().filter(k => k.lipid === id), hit = await aim(side, a.at, from), far = from.distanceTo(a.at); await D.step(2);
      await D.grip(side, true); const took = D.slot(side).holding === r.lipid.group, was = inHand(); await D.step(24); gone = id;
      const same = r.lipid.from?.id === id, dist = D.world(r.lipid.group).distanceTo(D.world(D.slot(side).controller)), now = inHand();
      // it is this very lipid: the same distances inside it, and it is no longer in the sheet
      let bent = 0; for (let i = 0; i < 52; i += 3) for (let j = i + 1; j < 52; j += 5) bent = Math.max(bent, Math.abs(now[i].distanceTo(now[j]) - mine[i].at.distanceTo(mine[j].at)));
      D.place(side === 'left' ? 'right' : 'left', D.rest(side === 'left' ? 'right' : 'left'), a.at); await D.step(2); const through = D.slot(side === 'left' ? 'right' : 'left').hit, gap = !through || !(through.spec.name === 'membrane' && r.sheet.what(through)?.lipid?.id === id);
      const M = r.THREE, h0 = D.world(D.slot(side).controller), q0 = D.slot(side).controller.getWorldQuaternion(new M.Quaternion());      // he looks at it from all sides
      for (let i = 1; i <= 40; i++) { const k = i / 40; pose(side, h0.clone().add(D.V(0.1 * Math.sin(k * 3), 0.12 * k, 0.12 * k)), q0.clone().premultiply(new M.Quaternion().setFromAxisAngle(D.V(0.4, 0.8, 0.45).normalize(), 2.4 * k))); await D.step(); }
      await D.grip(side, false, 2); let n = 0; while (r.lipid.from && n < 200) { await D.step(); n++; } gone = -1;
      const back = inHand0(r, mine), hidden = !r.lipid.group.visible && r.sheet.material.uniforms.uGone.value === -1; const again = await aim(side, a.at, from), there = r.sheet.what(again)?.lipid?.id === id;
      const good = took && same && hit?.spec.name === 'membrane' && gap && bent < 1e-5 && back < 0.001 && hidden && there && n > 40 && n < 90 && Math.abs(size4(r)) < 1e-6 && (touch ? dist < 0.45 : Math.abs(dist - 0.4) < 0.01);
      ok &&= good; out.push(`${name}, ${far.toFixed(2)} m from the ${side} hand: ${took ? 'taken' : 'NOT TAKEN'}, ${dist.toFixed(2)} m before the hand, its place in the sheet ${gap ? 'empty' : 'STILL FULL'}; let go, home in ${((n + 4) / 72).toFixed(1)} s, every atom within ${(back * 1000).toFixed(4)} mm of its place${good ? '' : ' WRONG'}`);
    }
    await panel(); return [ok && stands && boxes().join() === had, out.join('; ') + `; ${boxes().join() === had ? 'no box ticks for a lipid' : 'A LIPID HAS TICKED A BOX'}`];
  });
  const inHand0 = (r, mine) => inHand().reduce((t, p, i) => Math.max(t, p.distanceTo(mine[i].at)), 0), size4 = r => r.lipid.group.scale.x - 1;

  // One at a time, both hands on it, and carazolol in the other hand
  T.one = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; await noPanels(); await stand(-1.0, 1.65, -0.4);
    const a = seenAtom(D.rest('left'), -1.2, 0.5, null, 0); await aim('left', a.at); await D.step(1); await D.grip('left', true); await D.step(20); gone = a.lipid;
    // the other hand points at another one and squeezes: nothing comes
    const b = seenAtom(D.rest('right'), -0.9, 0.9, null, 0), h = await aim('right', b.at); await D.step(2); const dark = r.sheet.material.uniforms.uHot.value.x < 0 && r.sheet.material.uniforms.uHot.value.y < 0; await D.grip('right', true); await D.step(5);
    const none = !D.slot('right').holding && r.lipid.from?.id === a.lipid; await D.grip('right', false); ok &&= none && dark; out.push(`a second one stays in the sheet${none && dark ? '' : ' WRONG'}`);
    // the other hand names the part of the one in the hand, and takes hold of it too
    const parts = ['choline', 'phosphate', 'tail'].map(p => { const i = kit.atoms.findIndex(k => k[2] === p && ['CN2', 'P', 'A8'].includes(k[0])); return [p, inHand()[i]]; }); let named = 0;
    for (const [p, at] of parts) { await aim('right', at); await D.step(1); const s = D.slot('right').hit; if (s?.spec.name === 'lipid' && R().name.visible && Object.values(NAMES).includes(r.name.key.slice(0, -1))) named++; }
    const near5 = inHand().map((p, i) => [p, i]).filter(([, i]) => kit.atoms[i][2] === 'tail').map(([p]) => [p, p.distanceTo(D.rest('right'))]).sort((p, q) => p[1] - q[1])[0][0];      // the tail atom nearest to the other hand: nothing is before it
    await aim('right', near5); await D.step(2); await D.grip('right', true); const two = both.every(s => D.slot(s).holding === r.lipid.group); await D.grip('left', false); await D.step(3); const kept = D.slot('right').holding === r.lipid.group && r.lipid.from?.id === a.lipid;
    await D.grip('right', false); await D.step(80); gone = -1; const home = !r.lipid.from, d = inHand0(r, lipids().filter(k => k.lipid === a.lipid)); ok &&= named === 3 && two && kept && home && d < 0.001; out.push(`the other hand names ${named} of 3 parts of it, ${two ? 'takes hold as well' : 'DOES NOT TAKE HOLD'}, ${kept ? 'keeps it when the first lets go' : 'DOES NOT KEEP IT'}, and it goes home to ${(d * 1000).toFixed(4)} mm`);
    // carazolol in one hand, a lipid in the other
    await stand(0, 1.65, 0); await take('right', false); const c = seenAtom(D.rest('left'), -1.0, 0.7, null, 0); D.place('left', D.rest('left'), c.at); await D.step(2); await D.grip('left', true); await D.step(20); gone = c.lipid;
    const pair = D.slot('left').holding === r.lipid.group && D.slot('right').holding === r.mol, numbers = r.readout.visible; await D.grip('left', false); await D.step(80); gone = -1; const stays = D.slot('right').holding === r.mol && !r.lipid.from; await D.grip('right', false); await D.step(5);
    ok &&= pair && numbers && stays; out.push(`carazolol in one hand and a lipid in the other: ${pair && stays && numbers ? 'both come, the numbers are shown, the lipid goes home, carazolol stays' : 'WRONG'}`);
    const stands = await drugHome(); ok &&= stands; if (!stands) out.push('WRONG: the button did not bring carazolol home'); return [ok, out.join('; ')];
  });

  // The picture, for the runner: before, while one lipid is held out of sight, and after
  T.picture = async step => {
    const r = R(); T.blind(true);                                   // only the last frame of each step has to be drawn
    if (step === 0) { T.saved = [[xr.position.x, xr.position.y, xr.position.z], [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w]]; await noPanels(); await stand(-1.2, 1.5, -0.6); T.target = seenAtom(D.rest('right'), -1.2, 0.35, 'tail', 0); }
    if (step === 1) { await aim('right', T.target.at); await D.step(2); await D.grip('right', true); await D.step(20); gone = T.target.lipid; const behind = r.head.position.clone().add(D.V(0.3, -0.4, 0.5)); D.place('right', behind, behind.clone().add(D.V(0, 0, 1))); await D.step(4); }
    if (step === 2) { await D.grip('right', false); await D.step(100); gone = -1; await rest(); }
    if (step === 3) { await panel(); xr.position.set(...T.saved[0]); xr.quaternion.set(...T.saved[1]); await rest(); return null; }
    for (const s of both) if (step !== 1 || s === 'left') D.place(s, r.head.position.clone().add(D.V(0, -0.3, 0.6)), r.head.position.clone().add(D.V(0, -0.3, 2))); await D.step(3); T.blind(false); await D.step(2);
    // where the lipid is in the picture of the left eye: one spot for each of its atoms
    const M = r.THREE, eye = r.renderer.xr.getCamera().cameras[0], view = new M.Matrix4().multiplyMatrices(r.rig.matrixWorld, eye.matrix).invert();
    return { out: r.lipid.from?.id ?? null, spots: lipids().filter(k => k.lipid === T.target.lipid).map(k => { const v = k.at.clone().applyMatrix4(view), c = new M.Vector4(v.x, v.y, v.z, 1).applyMatrix4(eye.projectionMatrix), e = eye.projectionMatrix.elements[0]; return [(0.5 + 0.5 * c.x / c.w) * innerWidth / 2, (0.5 - 0.5 * c.y / c.w) * innerHeight, k.r * S / -v.z * e * innerWidth / 4]; }) };
  };

  // How high the pocket lies: only when he asks, and the lines at the heights of the files
  T.height = async () => quietly(async () => {
    const r = R(), h = r.height, out = []; await stand(0, 1.65, 0); await panel(); const b = r.check.buttons.find(k => k.id === 'height'), push = async () => { await aim('right', D.centre(r.check, b)); await D.step(2); await press('right'); };
    const before = h.visible; await push(); const up = h.visible && r.note.visible && r.note.key.startsWith('Pocket height|'), z = pocketFile.pocket.centre[2] - pocketFile.membrane.midplane, says = r.note.key.includes(`${z.toFixed(1)} angstrom above the midplane`) && r.note.key.includes('extracellular');
    const bars = h.object.children.filter(o => o.geometry.type === 'BoxGeometry' && o.geometry.parameters.width > 0.5).map(o => D.world(o).y).sort((p, q) => p - q), want = [midY(), toRoom({ x: 0, y: 0, z: pocketFile.pocket.centre[2] }).y], off = Math.max(...bars.map((y, i) => Math.abs(y - want[i])));
    const many = texts().length; await push(); const shut = !h.visible && !r.note.visible;
    // it gives way to another note, to a pull elsewhere and to a grip
    await push(); const a = seenAtom(D.rest('left'), -1.6, 0.4); await aim('left', a.at); await D.step(1); await press('left'); await D.step(1); const note = !h.visible && r.note.visible; await push(); await aim('left', D.rest('left').add(D.V(0, 0.8, 0.3))); await D.step(2); await press('left'); await D.step(1); const pull = !h.visible && !r.note.visible;
    return [!before && up && says && bars.length === 2 && off < 0.0005 && many <= 3 && shut && note && pull, `not there until the button is pressed; then "${r.WORDS.height[1]}", two lines ${((bars[1] - bars[0]) / S).toFixed(2)} Å apart, ${(off * 1000).toFixed(2)} mm from the heights in the files; gone with the next press, with another note and with a pull elsewhere`];
  });

  // The stick stops before the sheet, everywhere along it, and the arc does not land in it
  T.wall = async () => {
    const r = R(), limit = cutZ() + 0.3, out = []; let nearest = 99, ok = true; await letGo(); const x0 = r.head.position.x;
    for (const x of [-1, 1]) { for (let i = 0; i < 60; i++) await D.stick('left', x, 0, 2); let n = 0; while (n++ < 160) { await D.stick('left', 0, -1, 2); nearest = Math.min(nearest, r.head.position.z); } await D.stick('left', 0, 0, 2); out.push(`at x ${r.head.position.x.toFixed(1)} m it stops ${(r.head.position.z - cutZ()).toFixed(2)} m from the cut`); }
    ok &&= nearest > limit - 1e-6 && nearest < limit + 0.02; D.place('right', D.rest('right'), D.V(r.head.position.x, 0, cutZ() - 0.5)); await D.step(2); await D.stick('right', 0, -1, 6); await D.stick('right', 0, 0, 3); ok &&= r.head.position.z > limit - 1e-6;
    let k = 0; while (r.head.position.z < -0.95 && k++ < 100) await D.stick('left', 0, 1, 2); while (Math.abs(r.head.position.x - x0) > 0.05 && k++ < 300) await D.stick('left', Math.sign(x0 - r.head.position.x), 0, 1); await D.stick('left', 0, 0, 2); await rest();
    return [ok, out.join('; ') + '; an arc aimed under the sheet does not put him into it'];
  };

  // Box 8: real frames, and only while both molecules are out of their stands
  T.frames = async () => quietly(async () => {
    const w = R().witness, hz = CLOCK.hz, log = []; let ok = true; const open = () => !box('frames'), told = t => log.push(`${t}: ${open() ? 'open' : 'TICKED'}, ${w.held.toFixed(1)} s`);
    if (!open()) return [false, 'ticked before the test began'];
    CLOCK.hz = 72; await stand(0.9, 1.65, -1.2); await D.step(72 * 13); ok &&= open() && w.held === 0; told('72 fps for 13 s next to the membrane, both on their stands');
    for (const [who, other] of [[CAR, BIS], [BIS, CAR]]) { await stand(0, 1.65, 0); await takeOne('right', false, who); await letGo(); await D.step(72 * 13); ok &&= open() && w.held === 0 && atHome(other) < 0.001; told(`${who.key} alone out of its stand for 13 s`); if (who === CAR) await sendHome(who); }
    CLOCK.hz = 36; await takeOne('left', false, CAR); await letGo(); await D.step(36 * 14); ok &&= open(); told('both out at 36 fps for 14 s');
    CLOCK.hz = 72; await D.step(72 * 8); ok &&= open() && w.held > 6; told('72 fps for 8 s'); CLOCK.hz = 60; await D.step(60); CLOCK.hz = 72; await D.step(36); ok &&= open() && w.held < 1.5; told('one second at 60');
    let n = 0; while (open() && n < 72 * 14) { await D.step(1); n++; } ok &&= n > 72 * 9 && n < 72 * 12; log.push(`ticked after ${(n / 72).toFixed(1)} s more at 72`); CLOCK.hz = hz; ok &&= await sendHome(CAR) && await sendHome(BIS); await panel(); return [ok, log.join('; ')];
  });

  // The engine builds another sheet as well, for another stop of the journey: another size, another area, nothing standing in it
  T.reuse = async () => {
    const { Bilayer } = await import(new URL('../r4/bilayer.js', location.href).href), b = new Bilayer({ columns: 24, rows: 8, area: 60, data: kit, measured: { belt: 31.5, headToHead: 41.7 }, scale: 0.01, seed: 9 }), n = b.lipids.length, a = b.step * b.depth;
    b.see(D.V(0, 0, 0.5)); const on = b.pieces.every(p => p.level === 0) && b.object.children.filter(o => o.visible && o.geometry.getAttribute('iPos')).length === 2 * b.pieces.length + b.fields.filter(f => f.visible).length;
    b.object.traverse(o => o.geometry?.dispose()); return [n === 24 * 8 * 2 && Math.abs(a - 60) < 1e-9 && on, `a second sheet, with no receptor in it: ${n} lipids, ${a.toFixed(1)} Å² for each, ${(2 * b.half * 0.01).toFixed(1)} m wide at a third of the scale`];
  };

  // He leaves VR with a lipid in his hand, comes back, and everything is in its place. The runner leaves and enters
  T.leaving = async () => { await stand(-1.0, 1.65, -0.5); const a = seenAtom(D.rest('right'), -1.0, 0.5, null, 0); await aim('right', a.at); await D.step(2); await D.grip('right', true); await D.step(20); return R().lipid.from?.id === a.lipid; };
  T.returned = async () => {
    const r = R(), other = []; await stand(0, 1.65, 0); await drugHome(); await noPanels(); const whole = !r.lipid.from && !r.lipid.group.visible && r.sheet.material.uniforms.uGone.value === -1 && r.lipid.group.parent === r.sheet.object; let right = 0;
    for (let i = 0; i < 20; i++) { const side = both[i % 2], from = D.rest(side), a = seenAtom(from, 0, 1.7); await aim(side, a.at, from); if (r.name.visible && r.name.key === NAMES[a.part] + '|') right++; else other.push(`${a.part} gave ${D.slot(side).hit?.spec.name}, ${r.name.key}`); }
    const a = seenAtom(D.rest('left'), -1.0, 0.7, null, 0); await aim('left', a.at); await D.step(2); await D.grip('left', true); await D.step(20); const took = r.lipid.from?.id === a.lipid; await D.grip('left', false); await D.step(80); const home = !r.lipid.from;
    return [whole && right === 20 && took && home, `he left VR with a lipid in his hand and came back: the sheet is ${whole ? 'whole' : 'NOT WHOLE'}, ${right} of 20 names are right, a lipid ${took ? 'comes out' : 'DOES NOT COME OUT'} and ${home ? 'goes home' : 'DOES NOT GO HOME'} ${other.join('; ')}`];
  };

  // The drawing work at the places where it is highest. Counted, not timed: see cost.js
  T.cost = async () => quietly(async () => {
    const out = []; let most = 0, tris = 0, name = '', held = 0; const was = T.now;
    for (const [n, x, y, z, yaw, pitch] of [['0.40 m from the receptor', 0, 1.65, -0.718, 0, -0.28], ['0.5 m from the cut', 1.8, 1.65, -1.4, 0.5, -0.5], ['0.3 m from the cut, along the sheet', 3.0, 1.3, -1.6, 1.4, -0.05], ['0.5 m from the pocket', -0.1, 1.6, -1.45, 0, -0.3], ['a lipid 0.3 m before the eyes', -1.4, 1.6, -1.2, 0, -0.1]]) {
      if (n.includes('pocket') && !R().receptor.isOpen) continue;       // he would stand inside the receptor
      await stand(x, y, z, yaw, pitch); if (n.startsWith('a lipid')) { const a = seenAtom(D.rest('right'), x, 0.5, null, 0); await aim('right', a.at); await D.step(2); await D.grip('right', true); await D.step(20); const e = R().head.position, f = e.clone().add(D.V(0.02, -0.02, 0.1)); D.place('right', f, f.clone().add(D.V(0, 0, -1))); await D.step(2); }
      T.blind(false); await D.step(2); const c = COST(R()); T.blind(true); const all = c.atoms + c.rest; if (n.startsWith('a lipid')) held = all; else if (all > most) { most = all; name = n; } tris = Math.max(tris, c.triangles); out.push(`${n}: ${c.atoms.toFixed(1)} + ${c.rest.toFixed(1)}`);
      if (n.startsWith('a lipid')) { await D.grip('right', false); await D.step(80); }
    }
    T.now = was; return [most < 12 && held < 16 && tris < 950000, `the most is ${most.toFixed(1)} million shader runs in one frame, ${name}, the limit of this test is 12; ${held.toFixed(1)} with a lipid before the eyes, limit 16; R3.0 has 47 at 0.40 m. ${Math.round(tris / 1000)} thousand triangles at most, limit 950. In millions, atoms and the rest: ${out.join('; ')}`];
  });

  T.always = async () => {
    const deg = a => (a * 180 / Math.PI).toFixed(0);
    return [W.marks === 0 && W.twice === 0 && W.ray === 0 && W.way === 0 && W.eaten === 0 && W.gone === 0 && W.stray === 0 && W.numbers === 0 && W.fake === 0 && W.mixed === 0 && W.swapped === 0 && W.second > 1000 && W.pair > 1000 && W.askew === 0 && W.told > 60 && W.lineWay === 0 && W.lineRay === 0 && W.texts <= 3 && W.fastest <= 7 && W.same === 0 && W.wide < 55 * Math.PI / 180 && W.high < 48 * Math.PI / 180 && W.on > 3000,
      `over all ${W.frames} frames of this run: the panel was about bisoprolol in ${W.second} and showed an RMSD for it, or the wrong words, in ${W.fake}; it was about the wrong molecule in ${W.mixed}; one in each hand in ${W.pair} frames, swapped in ${W.swapped}; a molecule in a hand in ${W.held}, the readout hidden in ${W.dark} of them, all with the restless visitor; between a hand and the pocket in ${W.way}, in the path of a ray in ${W.ray + W.eaten}; its corners never beyond ${deg(W.wide)}° to the side and ${deg(W.high)}° up or down, the headset shows 55 and 48; at most ${W.fastest} redraws in one second, where RATE is 6 and the frame in which the other hand's molecule takes the panel adds one, so that it never stands there with the name before; ${W.same} of ${W.draws} without a change; at most ${W.texts} texts; the height lines without their note in ${W.marks}; a lipid drawn twice or not at all in ${W.twice}; ${W.rides} moves, his height or his turn changed by one of them in ${W.askew} frames; the wrist bar was read in ${W.told} frames and was wrong in ${W.numbers}; the narration on the way from his eyes or a hand to the pocket in ${W.lineWay + W.lineRay} of ${W.lineOn} frames after a move ${W.where.length ? JSON.stringify(W.where.slice(0, 3)) : ''}`];
  };

  // ================ the change of scale ================
  // What is said here about the page is measured from what is drawn: from two atoms of the file, as far apart as they stand in the
  // room now, comes how many metres one angstrom is. Nothing is taken from the page's own numbers.
  const seenNow = o => { for (let k = o; k; k = k.parent) if (!k.visible) return false; return true; };       // drawn, with everything that it hangs on
  const texts = () => { const r = R(); return [['check', r.check.object], ['diagnostics', r.diagnostics.object], ['readout', r.readout.object], ['name', r.name.mesh], ['note', r.note.mesh], ['narration', r.line.object], ['wrist', r.wrist.words]].filter(([, o]) => seenNow(o)).map(([k]) => k); };
  let ends = null;
  const perAngstrom = () => { ends ||= [atoms.reduce((a, b) => (b.z < a.z ? b : a)), atoms.reduce((a, b) => (b.z > a.z ? b : a))]; const [a, b] = ends; return toRoom(a).distanceTo(toRoom(b)) / Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); };
  // where an atom of the file stood in R4.0, worked out here again: upright, its open side towards the middle of the room, 5 cm over the floor
  const FOOT = () => D.V(0, 0, -1.9), Y = () => D.V(0, 1, 0);
  let stood = null;
  const placeOf = (a, turn = 0) => {
    const M = R().THREE; stood ||= new M.Matrix4().compose(D.V(0, 0.05 - (Math.min(...atoms.map(k => k.z)) - 1.2 * 1.8) * S, -1.9), new M.Quaternion().setFromEuler(new M.Euler(-Math.PI / 2, 0, -Math.PI / 2 - SIDE)), D.V(S, S, S));
    return D.V(a.x, a.y, a.z).applyMatrix4(stood).sub(FOOT()).applyAxisAngle(Y(), turn).add(FOOT());
  };
  // which way the world is turned, seen from above, from the atoms themselves: 0 as in R4.0
  const turnNow = () => { const a = atoms.reduce((p, q) => (Math.hypot(q.x, q.y) > Math.hypot(p.x, p.y) ? q : p)), v = toRoom(a).sub(FOOT()), w = placeOf(a).sub(FOOT()), t = Math.atan2(v.x, v.z) - Math.atan2(w.x, w.z); return Math.atan2(Math.sin(t), Math.cos(t)); };
  const unturned = (v, turn) => v.clone().sub(FOOT()).applyAxisAngle(Y(), -turn).add(FOOT());

  // ---- his height, as it has to be written: the height of his eyes over the floor, in the angstrom that is drawn now
  const eyesUp = () => xr.position.y + R().rig.position.y, digit = nm => (nm < 99.95 ? 0.1 : 10 ** (Math.floor(Math.log10(nm)) - 2));
  const written = nm => (nm < 99.95 ? nm.toFixed(1) : (+nm.toPrecision(3)).toLocaleString('en-US')), inNm = (m, per = perAngstrom()) => m / per / 10;
  // The letters on the wrist, read from what goes to the graphics chip: which part of the picture of all letters each small square shows
  const bar = () => {
    const w = R().wrist; if (!seenNow(w.words)) return null;
    const g = w.geometry, U = g.attributes.uv, P = g.attributes.position, n = g.drawRange.count / 6, C = w.letters.canvas, got = [];
    for (let i = 0; i < n; i++) { const x = U.getX(4 * i) * C.width, y = (1 - U.getY(4 * i + 2)) * C.height; let is = '?'; for (const [c, l] of w.letters.at) if (Math.abs(l.x - x) < 0.5 && Math.abs(l.y - y) < 0.5) is = c; got.push([P.getX(4 * i), is]); }
    return { number: got.filter(k => k[1].length <= 2).sort((a, b) => a[0] - b[0]).map(k => k[1]).join('').replace('nm', ' nm'), caption: got.find(k => k[1].length > 2)?.[1] };
  };
  // The left hand before his eyes, one side of the wrist towards them: 1 the inside, -1 the back. arm: which way the arm runs to the elbow, at: where the wrist is, both as he sees it
  const wristUp = (n = 1, arm = [-1, -0.35, 0.15], at = [-0.05, -0.18, -0.34]) => {
    const M = R().THREE, h = R().head, s = D.slot('left'); s.controller.updateWorldMatrix(true, false); s.grip.updateWorldMatrix(true, false);
    const off = new M.Matrix4().copy(s.controller.matrixWorld).invert().multiply(s.grip.matrixWorld), c = D.V(...at).applyQuaternion(h.quaternion).add(h.position), x = h.position.clone().sub(c).normalize().multiplyScalar(n);
    const a = D.V(...arm).applyQuaternion(h.quaternion); a.addScaledVector(x, -a.dot(x)).normalize();
    const k = Math.atan2(0.34, 0.94), y = a.clone().multiplyScalar(Math.cos(k)).addScaledVector(x.clone().cross(a), -Math.sin(k)), g = new M.Matrix4().makeBasis(x, y, x.clone().cross(y)), p = D.V(), q = new M.Quaternion();
    g.setPosition(c.clone().sub(D.V(0, 0.1, 0.036).applyMatrix4(g))); g.multiply(off.invert()).decompose(p, q, D.V()); pose('left', p, q);
  };
  const wristDown = () => D.place('left', D.rest('left'), D.rest('left').add(down()));

  // ---- watched on every frame of the whole run
  const tape = { on: false, frames: [] }; let rigWas = null, movingWas = false;
  function watchScale() {
    const r = R(), on = r.travel.moving, now = performance.now(), g = r.rig, was = rigWas, b = bar(), per = b || tape.on ? perAngstrom() : 0, nm = per ? inNm(eyesUp(), per) : 0;
    rigWas = { y: g.position.y, q: g.quaternion.clone() }; if (on && !movingWas) W.rides++;
    if ((on || movingWas) && was && (Math.abs(was.y - g.position.y) > 1e-9 || Math.abs(was.q.dot(g.quaternion)) < 1 - 1e-12)) W.askew++;
    if (b) { W.told++; const shown = +b.number.replace(/[, nm]/g, ''); if (on ? b.number !== written(nm) + ' nm' : Math.abs(shown - nm) > 1.2 * digit(nm)) { W.numbers++; if (W.where.length < 5) W.where.push(['wrist', T.now, b.number, nm]); } }
    if (tape.on) tape.frames.push({ now, per, on, nm, bar: b?.number ?? null, x: g.position.x, y: g.position.y, z: g.position.z, q: g.quaternion.clone(), line: seenNow(r.line.object), text: r.line.text, aside: lineAside(), open: seenNow(r.tunnel.rim) ? r.tunnel.rim.material.uniforms.uFrom.value : null, texts: texts().length, mark: r.renderer.info.programs.length });
    if (!on && seenNow(r.line.object)) {                            // after the move the line must not stand in a way
      const L = r.line, c = cornersOf(L.object, L.width, L.height), P = r.travel.stop.key === 'human' ? FOOT() : toRoom({ x: mid[0], y: mid[1], z: mid[2] }), e = r.head.position; W.lineOn++;
      if (meets(e, P, c) !== null) W.lineWay++;
      for (const s of r.input.slots) if (s.source && s.controller.visible) { const a = D.world(s.controller), t = meets(a, P, c); if (t !== null && t < 1) W.lineRay++; for (let i = 0; i <= 40; i++) if (meets(e, a.clone().lerp(P, i / 40), c) !== null) { W.lineWay++; break; } }
    }
    movingWas = on;
  }
  const cornersOf = (o, w, h) => { o.updateWorldMatrix(true, false); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => D.V(x * w / 2, y * h / 2, 0).applyMatrix4(o.matrixWorld)); };
  const lineAside = () => { const r = R(); if (!r.line.object.visible) return 0; const v = D.world(r.line.object).sub(r.head.position).normalize(); return D.V(0, 0, -1).applyQuaternion(r.head.quaternion).angleTo(v); };

  // ---- to press a button of the check panel, whatever stands where. The panel is called first if it is not there, and the hand with a free way presses
  const push = async (id, hands = ['right', 'left']) => {
    const r = R(), P = r.check, met = push.met = []; for (let round = 0; round < 3; round++) {
      if (!seenNow(P.object)) await panel();
      const b = P.all.find(k => k.id === id);
      for (const side of hands) for (const up of [0, 0.3, -0.2]) {
        if (D.slot(side).holding && hands.length > 1) continue; const from = D.rest(side).add(D.V(0, up, 0)); D.place(side, from, D.centre(P, b)); await D.step(2);
        if (D.slot(side).hit?.object !== P.object) { met.push(`${side} ${up}: ${D.slot(side).hit?.spec.name}`); continue; } const n = b.count || 0; await press(side); D.place(side, D.rest(side), D.rest(side).add(down())); return (b.count || 0) === n + 1;
      }
      await D.tap(hands[0], hands[0] === 'left' ? 'x-button' : 'a-button'); await D.step(2); if (!seenNow(P.object)) await D.tap(hands[0], hands[0] === 'left' ? 'x-button' : 'a-button');      // called to where he looks now
    }
    return false;
  };
  // One move, from the press to its end, with every frame on the tape. What it took is measured from the tape
  async function ride(hands, during = null) {
    const r = R(); tape.frames = []; tape.on = true; const pressed = await push('travel', hands); let n = 0;
    while (r.travel.moving && n++ < 500) { if (during) await during(r.travel.t); await D.step(); }
    await D.step(2); tape.on = false; if (!pressed || tape.frames.at(-1).per === tape.frames[0].per) return { pressed: false, seconds: 0, why: `the button was not pressed: ${pressed} ${push.met.join('; ')}, he stands at ${r.head.position.toArray().map(x => x.toFixed(2))}, the panel at ${r.check.object.position.toArray().map(x => x.toFixed(2))}` }; const F = tape.frames, last = F.at(-1), a = F.findLastIndex(f => f.per === F[0].per && !f.on), b = F.findIndex((f, i) => i > a && f.per === last.per);
    const m = F.slice(a, b + 1), steps = m.slice(1).map((f, i) => Math.log10(f.per / m[i].per)), way = Math.sign(Math.log10(last.per / F[0].per));
    return { pressed, F: m, all: F, seconds: (F[b].now - F[a].now) / 1000, even: steps.every(k => k * way >= -1e-12), jump: Math.max(...steps.map(Math.abs)), per: last.per, x: last.x - F[0].x, z: last.z - F[0].z, y: last.y - F[0].y,
      turned: Math.max(...F.map(f => 2 * Math.acos(Math.min(1, Math.abs(f.q.dot(F[0].q)))))), lines: new Set(m.filter(f => f.on && f.line).map(f => f.text)).size, lineOn: m.filter(f => f.on).every(f => f.line), aside: Math.max(...m.filter(f => f.on).map(f => f.aside)), narrow: Math.min(...m.map(f => f.open ?? 9)), said: last.text, built: last.mark - F[0].mark };
  }
  const fine = f => f.pressed && f.seconds >= 2 && f.seconds <= 3 && f.even && f.jump < 0.12 && f.lineOn && f.lines === 1 && f.turned < 1e-6 && Math.abs(f.y) < 1e-9 && f.narrow < 0.61 && f.aside < 0.62 && f.built === 0;
  const TRUE_SIZE = 1e-10, right6 = (a, b) => Math.abs(a / b - 1) < 1e-6;
  // to the stop with this name, from the middle of the room or from where he is
  const goTo = async (key, still = false) => { await D.until(() => !R().travel.moving, 300); if (!still) { const t = R().travel.stop.key === 'protein' ? turnNow() : 0; look(D.V(0, 1.65, 0).sub(FOOT()).applyAxisAngle(Y(), t).add(FOOT()), t, -0.1); await rest(); } if (R().travel.stop.key !== key) await ride(); if (!still) await rest(); return R().travel.stop.key === key; };

  // Human size: the receptor is a speck under its marker, and nothing molecular can be seen, named or taken
  T.human = async () => {
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }, p0 = [xr.position.x, xr.position.y, xr.position.z], q0 = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w];
    say(right6(perAngstrom(), TRUE_SIZE), `one angstrom is ${perAngstrom().toExponential(4)} m in the room, true size`);
    let drawn = 0; r.molecules.traverse(o => { if (o.isMesh && seenNow(o)) drawn++; }); say(drawn === 0, 'nothing molecular is drawn');
    const m = r.marker.object.getWorldPosition(D.V()), c = atoms.reduce((v, a) => v.add(toRoom(a)), D.V()).divideScalar(atoms.length); say(Math.hypot(m.x - c.x, m.z - c.z) < 0.001 && seenNow(r.marker.ring) && Math.abs(m.y) < 0.01, `the marker stands on the floor ${(Math.hypot(m.x - c.x, m.z - c.z) * 1000).toFixed(2)} mm from the receptor`);
    let named = 0; const at = [D.V(0, 0.25, -1.9), D.V(0, 0.6, -1.9), D.V(0, 0.95, -1.9), D.V(0.114, 0.004, -1.9)]; for (const side of both) for (const a of at) { await aim(side, a); await D.step(1); if (D.slot(side).hit?.spec.name === 'marker' && r.name.visible && r.name.key === 'Receptor|') named++; }
    say(named === 8, `the marker is named in ${named} of 8 tries`);
    const high = (Math.max(...atoms.map(a => a.z + a.r)) - Math.min(...atoms.map(a => a.z - a.r))) / 10; await aim('right', at[1]); await D.step(1); await press('right'); const words = r.note.visible ? r.note.key : ''; say(words.startsWith('Receptor|') && words.includes(` ${high.toFixed(0)} nanometres tall`), `its note says ${high.toFixed(0)} nanometres tall, the file says ${high.toFixed(2)}`);
    await aim('right', D.rest('right').add(D.V(0, 0.8, 0.3))); await D.step(2); await press('right'); say(!r.note.visible, 'closed by a pull elsewhere');
    const open = r.receptor.isOpen, was = D.world(r.mol), was2 = D.world(BIS.mol); for (const id of ['open', 'height', 'back carazolol', 'back bisoprolol']) { const b = r.check.all.find(k => k.id === id); await aim('right', D.centre(r.check, b)); await D.step(2); await press('right'); } say(r.receptor.isOpen === open && !r.height.visible && D.world(r.mol).distanceTo(was) < 1e-9 && D.world(BIS.mol).distanceTo(was2) < 1e-9, 'the buttons for the molecules do nothing here');
    let empty = true; for (const { object } of r.stands) for (const side of both) { const from = D.world(object).setY(r.STAND.top + 0.1); D.place(side, from, from.clone().add(D.V(0, 1, 0.1))); await D.step(2); await D.grip(side, true); if (D.slot(side).holding) empty = false; await D.grip(side, false); await rest(); } say(empty, 'the grip finds nothing over the two empty stands');
    let i = 0; while (r.head.position.z > -3 && i++ < 200) await D.stick('left', 0, -1, 2); await D.stick('left', 0, 0, 2); say(r.head.position.z <= -3, 'the stick carries him over the marker and past it'); while (r.head.position.z < 0 && i++ < 500) await D.stick('left', 0, 1, 1); await D.stick('left', 0, 0, 2);
    say(boxes().join() === 'controllers,move', `ticked at human size: ${boxes().join(' and ')}, nothing that belongs to a molecule`); xr.position.set(...p0); xr.quaternion.set(...q0); await rest();
    return [ok, out.join('; ')];
  };

  // The number on the wrist, at the size he is at now, for three heights of his eyes, both sides of the wrist and three ways of holding the arm
  T.wrist = async () => quietly(async () => {
    const r = R(), out = [], had = boxes().join(); let ok = true, letters = 0; const M = r.THREE, per = perAngstrom(), high = r.rig.position.y > 0 ? 1.7 : 1.83;
    // are the letters in the picture of all letters the right ones? Each is drawn here again
    const C = r.wrist.letters.canvas, g = C.getContext('2d'), t = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); t.canvas.width = 200; t.canvas.height = 130;
    const ink = (d, k) => { let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * k[i]; return s; }, look2 = (c, w, h) => { t.fillStyle = '#101b23'; t.fillRect(0, 0, 200, 130); t.fillStyle = '#ffffff'; t.font = '700 104px "Roboto", system-ui, "Segoe UI", sans-serif'; t.fillText(c, 3, 90); return t.getImageData(0, 0, w, h).data; };
    for (const c of '0123456789') { const l = r.wrist.letters.at.get(c), w = Math.floor(l.w), h = Math.floor(l.h), is = g.getImageData(l.x, l.y, w, h).data, score = [...'0123456789'].map(k => { const d = look2(k, w, h); return ink(d, is) / Math.sqrt(ink(d, d) * ink(is, is)); }); if (score.indexOf(Math.max(...score)) === +c && score[+c] > 0.97) letters++; }
    look(D.V(0, 1.65, 0), 0, -0.2); await rest(); await D.step(12); const none = !bar();
    for (const [y, side, arm, at] of [[1.65, 1, [-1, -0.35, 0.15], [-0.05, -0.18, -0.34]], [1.2, -1, [-0.8, -0.7, 0.2], [-0.12, -0.22, -0.36]], [high, 1, [-0.45, -0.6, 0.75], [-0.1, -0.2, -0.38]], [1.45, -1, [-1, 0.05, 0.1], [0.02, -0.15, -0.3]]]) {
      look(D.V(0.1, y, 0.2), 0.3, -0.3); await D.step(2); wristUp(side, arm, at); await D.step(14); const b = bar(), want = written(inNm(eyesUp(), per)) + ' nm';
      // it lies on the wrist, and stays on it when the hand moves: 10.6 cm up the arm from the middle of the closed hand
      const grip = D.slot('left').grip, wrist = () => { grip.updateWorldMatrix(true, false); return D.V(0, 0.1, 0.036).applyMatrix4(grip.matrixWorld); }, far = () => { r.wrist.words.updateWorldMatrix(true, false); return D.V(0, 0, 0).applyMatrix4(r.wrist.words.matrixWorld).distanceTo(wrist()); };
      const d0 = far(); let slip = 0; const h = { p: D.hold.left.p.clone(), q: D.hold.left.q.clone() }; for (let i = 1; i <= 20; i++) { D.hold.left = { p: h.p.clone().add(D.V(0.04 * Math.sin(i), 0.03 * Math.sin(i * 1.7), 0.02 * Math.cos(i))), q: h.q }; D.pose('left'); await D.step(); slip = Math.max(slip, Math.abs(far() - d0)); } await D.step(12);
      // seen by him: level, turned to his eyes, and how large the letters are
      const c = cornersOf(r.wrist.words, 0.1, 0.04).map(k => k.sub(r.head.position).applyQuaternion(r.head.quaternion.clone().invert())), u = c.map(k => [k.x / -k.z, k.y / -k.z]), tilt = Math.abs(Math.atan2(u[1][1] - u[0][1], u[1][0] - u[0][0]) * 57.3), nor = D.V(0, 0, 1).transformDirection(r.wrist.words.matrixWorld), eye = r.head.position.clone().sub(D.world(r.wrist.words)), off = nor.angleTo(eye) * 57.3;
      const P = r.wrist.geometry.attributes.position, tall = (P.getY(2) - P.getY(0)) * 104 / 118 * 0.71 / eye.length() * 57.3;
      const good = b?.number === want && b.caption === 'Your height in the molecular world' && d0 < 0.04 && slip < 0.0005 && tilt < 15 && off < 40 && tall > 0.9 && u[1][0] > u[0][0]; ok &&= good; out.push(`eyes at ${eyesUp().toFixed(2)} m, ${side > 0 ? 'inside' : 'back'} of the wrist: "${b?.number}", worked out here ${want}; ${(d0 * 1000).toFixed(0)} mm from the middle of the wrist and never more than ${(slip * 1000).toFixed(2)} mm off that, tilted ${tilt.toFixed(0)}°, letters ${tall.toFixed(1)}° high${good ? '' : ' WRONG'}`);
    }
    look(D.V(0, 1.65, 0), 0, -0.2); await D.step(2); wristUp(1); await D.step(14); const on = !!bar(); look(D.V(0, 1.65, 0), 1.2, 0.1); await D.step(4); const away = !bar(); await rest(); await D.step(4); const off2 = !bar(), many = texts().length;
    return [ok && none && on && away && off2 && letters === 10 && many <= 3 && boxes().join() === had, `${out.join('; ')}; no words when it is turned away or he looks elsewhere; ${letters} of 10 digits are drawn as they should be`];
  });
  T.wristSmall = T.wrist; T.wristBig = T.wrist;

  // The first move down, frame by frame, with his wrist before his eyes
  T.down = async () => {
    const r = R(), out = [], q0 = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w]; const e = r.head.position.clone(); look(e, 0, -0.45); await D.step(2); wristUp(1, [-1, -0.35, 0.15], [-0.12, -0.12, -0.36]); await D.step(14); const had = boxes().join(), before = eyesUp();
    const f = await ride(['right']); if (!f.F) return [false, f.why]; let off = 0; for (const a of atoms) off = Math.max(off, toRoom(a).distanceTo(placeOf(a))); for (const a of lig) off = Math.max(off, toRoom(a).distanceTo(placeOf(a)));
    const read = f.F.filter(k => k.bar), wrong = read.filter(k => k.bar !== written(k.nm) + ' nm').length, kinds = new Set(read.map(k => k.bar)).size, num = read.map(k => +k.bar.replace(/[, nm]/g, '')), falls = num.every((v, i) => !i || v <= num[i - 1]);
    const grown = f.F.findIndex(k => k.per > 3e-4 * S), seen = (f.F.at(-1).now - f.F[grown].now) / 1000; xr.quaternion.set(...q0); await rest();
    return [fine(f) && f.per === f.F.at(-1).per && right6(f.per, S) && off < 0.001 && boxes().join() === had && read.length > 170 && wrong === 0 && kinds > 60 && falls && num[0] === +written(inNm(before, TRUE_SIZE)).replace(/,/g, '') && num.at(-1) === +written(before / S / 10) && f.said === 'The molecular world is magnified 300 million times.' && !/shrink|smaller/i.test(f.said) && Math.hypot(f.x, f.z) < 1e-9,
      `${f.seconds.toFixed(2)} s, ${f.F.length - 1} frames, never more than ${(10 ** f.jump).toFixed(2)} times in one frame; at its end one angstrom is ${f.per.toFixed(6)} m, which is ${(f.per / TRUE_SIZE).toExponential(3)} times, and every atom of the receptor and of carazolol stands within ${(off * 1000).toFixed(4)} mm of its place in R4.0; the molecules can be seen for the last ${seen.toFixed(1)} s; one line, on every frame, at most ${(f.aside * 57.3).toFixed(0)}° from where he looks: "${f.said}"; the view narrows to ${(f.narrow * 57.3).toFixed(0)}° to each side; not turned, not lifted, not moved; every frame was drawn, and ${f.built} shaders had to be built on the way; the wrist bar was read on ${read.length} frames, ${kinds} different numbers from ${read[0]?.bar} to ${read.at(-1)?.bar}, ${wrong} of them wrong`];
  };

  // Everything in its true place in both eyes, on the way too
  T.placeMove = async () => {
    const out = []; let ok = true; const x = xr.position, p0 = [x.x, x.y, x.z];
    for (const [px, pz, turn] of [[0, 0, 0], [1.7, 0.5, 0.9]]) {
      T.blind(true); await goTo('human'); look(D.V(px, 1.65, pz), turn, -0.35); await rest(); let worst = 0, n = 0;
      for (const dir of ['down', 'up']) {
        const look5 = async () => { T.blind(false); const [good, text] = await T.place(); T.blind(true); ok &&= good; n++; worst = Math.max(worst, +text.match(/([\d.]+) mm from/)[1]); };
        await look5(); await push('travel'); for (const t of [0.12, 0.3, 0.42, 0.5, 0.6, 0.7, 0.82, 0.94]) { await D.until(() => R().travel.t >= t || !R().travel.moving, 300); await look5(); } await D.until(() => !R().travel.moving, 300); await look5();
      }
      out.push(`from ${px}, ${pz} m, turned ${(turn * 57.3).toFixed(0)}°: ${n} looks on the way down and up, the worst ${worst.toFixed(3)} mm`);
    }
    await goTo('protein'); xr.position.set(...p0); await rest(); return [ok, out.join('; ')];
  };

  // What belongs to his body: the same in metres at both sizes, so 300 million times apart in the molecular world
  const measure = async () => {
    const r = R(), M = r.THREE, m = {}, per = perAngstrom(); await noPanels(); look(D.V(-0.8, 1.65, 0.6), 0, 0); await rest();
    await D.stick('left', 1, 0, 8); const a = r.head.position.clone(), t = performance.now(); await D.stick('left', 1, 0, 60); m['walking, for each second'] = r.head.position.distanceTo(a) / ((performance.now() - t) / 1000); await D.stick('left', 0, 0, 3);
    m['the laser'] = r.input.slots[0].laser.scale.z; { D.place('left', D.rest('left'), D.rest('left').add(D.V(0, 1, -0.4))); await D.step(2); m['the laser'] = D.slot('left').laser.scale.z; await rest(); }
    // a small cube of the test's own, shown to the page like any other thing. How near does the hand have to be? The laser points elsewhere
    const cube = new M.Mesh(new M.BoxGeometry(0.04, 0.04, 0.04), new M.MeshBasicMaterial()), home = r.head.position.clone().add(D.V(-0.1, -0.45, -0.35)); cube.userData.interaction = { kind: 'thing', name: 'cube of the test', grabbable: true }; r.scene.add(cube); r.INTERACTIVE.push(cube); let takes = 0, leaves = 9;
    for (const d of [0.05, 0.1, 0.13, 0.14, 0.145, 0.148, 0.152, 0.155, 0.16, 0.2]) {
      cube.position.copy(home); cube.quaternion.identity(); const from = home.clone().add(D.V(0.02 + d, 0, 0)); D.place('right', from, from.clone().add(D.V(0, 1, 0.05))); await D.step(2);
      const s = D.slot('right'), gap = Math.min(...[s.controller, s.grip].map(o => { const v = D.world(o).sub(home); return Math.hypot(Math.max(0, Math.abs(v.x) - 0.02), Math.max(0, Math.abs(v.y) - 0.02), Math.max(0, Math.abs(v.z) - 0.02)); })); await D.grip('right', true); if (s.holding === cube) takes = Math.max(takes, gap); else leaves = Math.min(leaves, gap); await D.grip('right', false);
    }
    r.INTERACTIVE.splice(r.INTERACTIVE.indexOf(cube), 1); cube.removeFromParent(); m['the reach of the grip'] = (takes + leaves) / 2; if (leaves - takes > 0.012) m['the reach of the grip'] = NaN; await rest();
    // a jump: the farthest place from the middle of the room where the arc may land
    look(D.V(0.3, 1.65, 2.4), Math.PI, 0); await rest(); let most = 0, none = 9; D.place('right', D.rest('right'), D.rest('right').add(D.V(0, 0.2, 1))); await D.step(2); await D.stick('right', 0, -1, 4);
    for (let k = 0; k <= 80; k++) { const f = D.rest('right'); D.place('right', f, f.clone().add(D.V(0, -0.9 + k * 0.02, 1))); await D.step(); const l = r.walker.landing, n = r.walker.arc.count, e = new M.Matrix4(); r.walker.arc.getMatrixAt(n - 1, e); const end = D.V(0, 0, 1).applyMatrix4(e), R2 = Math.hypot(end.x, end.z); if (l) most = Math.max(most, Math.hypot(l.x, l.z)); else if (end.y < 0.05) none = Math.min(none, R2); }
    await D.stick('right', 0, 0, 3); m['the ring where a jump may land'] = none - most < 0.2 ? (most + none) / 2 : NaN; await rest();
    look(D.V(0, 1.65, 0.6), 0, 0); await rest(); await panel(); m['the panel when he calls it'] = r.check.object.position.distanceTo(r.head.position);
    const e = r.renderer.xr.getCamera().cameras[0].projectionMatrix.elements; m['the near plane'] = e[14] / (e[10] - 1); m['the far plane'] = e[14] / (e[10] + 1); await rest(); return { per, m };
  };
  const inWords = nm => (nm >= 1e4 ? nm.toExponential(2) : nm < 1 ? nm.toFixed(3) : nm.toFixed(1));
  T.metres = async () => quietly(async () => {
    const want = { 'walking, for each second': [1.5, 0.01], 'the laser': [4, 1e-6], 'the reach of the grip': [0.15, 0.006], 'the ring where a jump may land': [4, 0.05], 'the panel when he calls it': [0.873, 0.01], 'the near plane': [0.05, 1e-6], 'the far plane': [60, 0.01] }, out = []; let ok = true;
    await goTo('protein'); const big = await measure(); await goTo('human'); const little = await measure(); await goTo('protein'); T.found = { big, little };
    for (const [k, [m, err]] of Object.entries(want)) { const a = big.m[k], b = little.m[k], x = b / little.per / (a / big.per), good = Math.abs(a - m) <= err && Math.abs(b - m) <= err && Math.abs(x / 3e8 - 1) < 0.03; ok &&= good; out.push(`${k}: ${a.toFixed(2)} m at protein size, ${inWords(a / big.per / 10)} nm, and ${b.toFixed(2)} m at human size, ${inWords(b / little.per / 10)} nm${good ? '' : ' WRONG'}`); }
    return [ok, `${out.join('; ')}. In the molecular world every one of them is 300 million times apart`];
  });

  // carazolol from afar, by one of its atoms: a line to its middle can pass between them
  const takeAtom = async side => {
    const M = R().THREE, g = R().mol; g.updateWorldMatrix(true, false);
    for (const a of lig) { const at = D.V(a.x - mid[0], a.y - mid[1], a.z - mid[2]).applyMatrix4(g.matrixWorld); D.place(side, D.rest(side), at); await D.step(2); if (D.slot(side).hit?.object === g) break; } void M;
    await D.grip(side, true); await D.step(24); return D.slot(side).holding === g;
  };
  // Down from four places in the room, looking somewhere else each time
  T.places = async () => quietly(async () => {
    const r = R(), out = []; let ok = true;
    await goTo('protein'); for (const w of [CAR, BIS]) if (!(atHome(w) < 0.001 || await sendHome(w))) { ok = false; out.push(`WRONG: ${w.key} was not on its own stand when this check began and could not be sent there`); }
    for (const [name, x, z, yaw, pitch] of [['beside the middle, looking at the ceiling', 1.7, 0.5, 0.6, 0.6], ['with his toes at the marker', 0.12, -1.55, 0.2, -0.9], ['behind the marker, looking away from it', -0.5, -3.4, 0.4, 0], ['at the far right, level with the marker', 2.7, -2.2, 1.2, -0.3], ['on the marker itself', 0.02, -1.9, 2.2, -0.2]]) {
      const bad = [], must = (good, text) => { if (!good) bad.push(text); }; await goTo('human'); await noPanels(); look(D.V(x, 1.65, z), yaw, pitch); await rest(); const h0 = r.head.position.clone(), d = Math.hypot(h0.x, h0.z + 1.9), f = await ride(), h1 = r.head.position.clone(), turn = turnNow();
      must(fine(f), `the move: ${f.why || ''} ${JSON.stringify({ s: f.seconds, even: f.even, jump: f.jump, line: f.lineOn, turned: f.turned, narrow: f.narrow, aside: f.aside, built: f.built })}`); must(right6(f.per, S), 'the size');
      let off = 0; for (const a of atoms) off = Math.max(off, toRoom(a).distanceTo(placeOf(a, turn))); must(off < 0.001, `atoms ${(off * 1000).toFixed(2)} mm off`);
      // he is moved only if he would stand in the receptor, straight away from the marker, and never lifted
      const slid = Math.hypot(h1.x - h0.x, h1.z - h0.z), d1 = Math.hypot(h1.x, h1.z + 1.9); must(Math.abs(d1 - Math.max(d, 1.35)) < 0.002 && slid < Math.max(0, 1.35 - d) + 0.002 + (d < 0.25 ? 2 * d : 0) && Math.abs(h1.y - h0.y) < 1e-6, `moved ${slid.toFixed(3)} m, to ${d1.toFixed(3)} m from the marker`);
      const side = Math.atan2(h1.x, h1.z + 1.9) - turn, facing = Math.abs(Math.atan2(Math.sin(side), Math.cos(side))); must(facing < 1.21, `he stands ${(facing * 57.3).toFixed(0)}° from its open side`); if (d > 0.25 && Math.abs(Math.atan2(h0.x, h0.z + 1.9)) < 1.15) must(Math.abs(turn) < 1e-9, 'the world was turned without need');
      const me = unturned(h1, turn); let near = 99; const open5 = r.receptor.isOpen; for (const a of atoms) if (!(open5 && a.leaves)) near = Math.min(near, placeOf(a).distanceTo(me) - a.r * S); for (const a of lipids()) near = Math.min(near, a.at.distanceTo(me) - a.r * S); must(near > 0.3, `an atom ${near.toFixed(2)} m before his eyes`);
      // names, with the ray test of this suite in the frame of the world
      look(h1, Math.atan2(h1.x, h1.z + 1.9), -0.1); await rest(); await noPanels(); let right = 0, tried = 0; const other = [];
      for (let i = 0; i < 24; i++) { const hand = both[i % 2], from = D.rest(hand), f0 = unturned(from, turn); let a = null; if (i % 3) { for (let k = 0; k < 200 && !a; k++) { const c = atoms[Math.floor(dice() * atoms.length)]; if (first(f0, placeOf(c), open5) === c && first.clear > 0.03) a = c; } } else for (let k = 0; k < 30 && !a; k++) { const c = seenAtom(f0, f0.x, 1.5); if (c && c.at.distanceTo(me) < 2.8) a = c; } if (!a) continue;
        const spot = first.point.clone().sub(FOOT()).applyAxisAngle(Y(), turn).add(FOOT()), way = spot.clone().sub(from), passes = [CAR, BIS].some(w => { const mol5 = D.world(w.mol), past = from.clone().addScaledVector(way, Math.max(0, Math.min(1, mol5.clone().sub(from).dot(way) / way.lengthSq()))); return past.distanceTo(mol5) < 0.3; }); if (passes) continue; const h = await aim(hand, spot, from), want = a.n ? a.n + '|' : NAMES[a.part] + '|'; await D.step(1); tried++; if (r.name.visible && r.name.key === want && h.point.distanceTo(spot) < 0.001) right++; else other.push(`${want} gave ${h?.spec.name} ${r.name.key}`); }
      must(tried >= 12 && right === tried, `${right} of ${tried} names ${other.slice(0, 2).join(', ')}`);
      // carazolol waits over the stand, comes, and goes home with the button
      const m = D.world(r.mol); for (const w of [CAR, BIS]) must(atHome(w, turn) < 0.001 && Math.abs(D.world(w.stand).y) < 1e-6, `the stand is not under ${w.key}`); look(h1, Math.atan2(h1.x - m.x, h1.z - m.z), -0.4); await rest(); const took = await takeAtom('right'); await letGo(); const pushed = await push('back carazolol'); await D.step(80); must(took && pushed && D.world(r.mol).distanceTo(m) < 0.001, `carazolol ${took ? 'came' : 'DID NOT COME'} and ${pushed ? 'did not go home' : 'the button was not found'}`);
      // the stick stops before the sheet here as well, and walks as fast
      look(h1, turn, 0); await rest(); const w0 = r.head.position.clone(); await D.stick('left', 0, 1, 20); const back = r.head.position.distanceTo(w0); let k = 0; while (k++ < 260) await D.stick('left', 0, -1, 1); await D.stick('left', 0, 0, 2); const wall = unturned(r.head.position, turn).z - cutZ(); must(r.witness.near, 'the report does not know that he stands next to the membrane'); must(Math.abs(wall - 0.3) < 0.02 && back > 0.38 && back < 0.44, `the stick stops ${wall.toFixed(2)} m from the cut, 20 frames back were ${back.toFixed(2)} m`);
      T.blind(false); const place = await T.place(); T.blind(true); must(place[0], place[1]); await rest();
      ok &&= !bad.length; out.push(`${name}: ${f.seconds.toFixed(2)} s, ${slid > 0.001 ? `moved back ${slid.toFixed(2)} m` : 'he stays where he is'}, the world ${Math.abs(turn) < 1e-9 ? 'stands as in R4.0' : `comes up turned by ${(turn * 57.3).toFixed(0)}° towards him`}, nearest atom ${near.toFixed(2)} m, ${right} of ${tried} names right${bad.length ? ' WRONG: ' + bad.join(', ') : ''}`);
    }
    await goTo('human'); await goTo('protein'); const plain = Math.abs(turnNow()) < 1e-9 && r.stand.position.distanceTo(D.V(r.STAND.x, 0, r.STAND.z)) < 1e-9 && [CAR, BIS].every(w => atHome(w) < 0.001 && Math.abs(D.world(w.stand).y) < 1e-9); if (!plain) out.push('WRONG: from the middle it does not stand as in R4.0 again');
    return [ok && plain, out.join('; ')];
  });

  // What happens to what he holds, to an open note, to the ticks and to the numbers
  T.holding = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }, over = D.V(r.STAND.x, r.STAND.top + 0.1, r.STAND.z), ticks = () => boxes().join();
    await goTo('protein'); await letGo(); await push('back carazolol'); await D.step(80); const t0 = ticks();
    // carazolol in the right hand, the left hand presses
    look(D.V(0, 1.65, 0), 0, -0.1); await rest(); await take('right', false); const had = held(); let f = await ride(['left']); let free = both.every(s => !D.slot(s).holding); await D.grip('right', false); let g = await ride(); say(had && free && fine(f) && fine(g) && !r.readout.visible && D.world(r.mol).distanceTo(over) < 0.001 && Math.abs(size() - S) < 1e-6, `carazolol in the hand: it leaves the hand and is over its stand again, ${(D.world(r.mol).distanceTo(over) * 1000).toFixed(3)} mm off, true to size`);
    // a lipid in the left hand, the right hand presses
    await noPanels(); await panel(); look(D.V(-0.6, 1.65, -0.3), 0, -0.1); await rest(); let a = seenAtom(D.rest('left'), -1.0, 0.6, null, 0); await aim('left', a.at); await D.step(2); await D.grip('left', true); await D.step(20); const out4 = r.lipid.from?.id === a.lipid; f = await ride(['right']); free = !D.slot('left').holding && !r.lipid.from; await D.grip('left', false); g = await ride(); const mine = lipids().filter(k => k.lipid === a.lipid); say(out4 && free && fine(f) && fine(g) && !r.lipid.group.visible && r.sheet.material.uniforms.uGone.value === -1 && inHand0(r, mine) < 0.001, `a lipid in the hand: it is back in the sheet, every atom within ${(inHand0(r, mine) * 1000).toFixed(4)} mm`);
    // both hands full, and he presses with neither: a third way is the laser of a full hand, which there is not. So he lets go of one
    // docked in the pocket, it stays docked, and its numbers are shown once more when he is back
    if (!r.receptor.isOpen) { await push('open'); await D.step(130); } await walkTo(-0.95); await take('right', true); await carry('right', [0.6, -0.4, 0.5], 12); const d = T.rmsd(); f = await ride(['left']); const gone = !r.readout.visible; await D.grip('right', false); g = await ride(); const on = r.readout.visible, s = shows(); say(d < LIMIT && d > 0.5 && gone && fine(f) && fine(g) && T.rmsd() < 0.001 && r.state().settled && on && s?.text === '19 of 19, 0.00, 2.47', `let go by the move ${d.toFixed(2)} Å from the crystal pose: it settles, is docked after both moves to ${T.rmsd().toFixed(4)} Å, and its numbers are there again: ${s?.text}`);
    await D.step(330); const quiet = !r.readout.visible; await take('right', true); await carry('right', [1.2, -1.0, 1.1], 18); await D.step(13); const n = shows() || { text: `none, held ${held()}, ${T.rmsd().toFixed(2)}` }; say(quiet && r.readout.visible && n.contacts > 0 && Math.abs(n.rmsd - T.rmsd()) < 0.006, `then it can be taken again, and the numbers are live: ${n.text}`); await carry('right', [-9, 3, 2], 40); await letGo();
    // left somewhere in the room, it is still there. A note is closed by the move
    const left = D.world(r.mol); look(D.V(0, 1.65, 0), 0, -0.1); await rest(); await noPanels(); await panel(); a = seenAtom(D.rest('left'), -0.9, 1.0); await aim('left', a.at); await D.step(1); await press('left'); const note = r.note.visible; f = await ride(['right']); const shut = !r.note.visible && !seenNow(r.note.mesh); g = await ride(); say(note && shut && D.world(r.mol).distanceTo(left) < 1e-6, `an open note is closed; carazolol, left in the room, is where it was, ${(D.world(r.mol).distanceTo(left) * 1000).toFixed(4)} mm off`);
    await push('back carazolol'); await D.step(80); const isOpen = r.receptor.isOpen; say(isOpen && r.receptor.opened === 1, 'the pocket is as open as it was'); say(t0.split(',').every(k => boxes().includes(k)), `every tick of the device check is still there, ${boxes().length} of 8`);
    return [ok, out.join('; ')];
  });

  // While a move is on, the hands do nothing: no second move, no grip, no panel, no walking, no name
  T.hands = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; await goTo('protein'); await push('back carazolol'); await D.step(80); look(D.V(0.35, 1.65, -0.2), -0.4, -0.3); await rest();
    for (const dir of ['up', 'down']) {
      let took = 0, named = 0, moved = 0, lasers = 0, hits = 0; const from = r.travel.stop.key, count = () => (r.check.all.find(b => b.id === 'travel').count || 0), seen = r.check.visible; await push('travel'); const n = count(), h0 = r.head.position.clone();
      let i = 0; while (r.travel.moving && i++ < 400) {
        const t = r.travel.t; if (i % 40 === 5) { D.place('right', D.rest('right'), D.centre(r.check, r.check.all[0])); await D.step(); xr.controllers.right.updateButtonValue('trigger', 1); } if (i % 40 === 15) xr.controllers.right.updateButtonValue('trigger', 0);
        if (i % 40 === 20) { D.place('left', D.world(r.mol).add(D.V(0, 0.03, 0.05)), D.world(r.mol)); await D.step(); xr.controllers.left.updateButtonValue('squeeze', 1); } if (i % 40 === 32) xr.controllers.left.updateButtonValue('squeeze', 0);
        if (i === 60) xr.controllers.left.updateButtonValue('x-button', 1); if (i === 64) xr.controllers.left.updateButtonValue('x-button', 0); if (i > 30 && i < 120) xr.controllers.left.updateAxes('thumbstick', 0, -1); else xr.controllers.left.updateAxes('thumbstick', 0, 0);
        await D.step(); if (!r.travel.moving) break; if (both.some(s => D.slot(s).holding)) took++; if (seenNow(r.name.mesh)) named++; moved = Math.max(moved, r.head.position.distanceTo(h0)); if (r.input.slots.some(s => s.laser.visible)) lasers++; if (r.input.slots.some(s => s.hit)) hits++;
      }
      for (const s of both) { xr.controllers[s].updateButtonValue('trigger', 0); xr.controllers[s].updateButtonValue('squeeze', 0); xr.controllers[s].updateAxes('thumbstick', 0, 0); } await D.step(3); const good = i > 100 && took === 0 && named === 0 && moved < 1e-6 && lasers === 0 && hits === 0 && count() === n && r.check.visible === seen && r.travel.stop.key !== from; ok &&= good; await letGo(); await rest(); const ray = r.input.slots.every(s => s.laser.visible); ok &&= ray;
      out.push(`on the way ${dir}: triggers, grips, X and the stick were used for ${i} frames: taken ${took}, named ${named}, walked ${moved.toFixed(3)} m, a laser in ${lasers}, the move ${count() === n ? 'went on to its end' : 'WAS STARTED AGAIN'}, afterwards the lasers are ${ray ? 'back' : 'STILL GONE'}${good ? '' : ' WRONG'}`);
    }
    await goTo('protein'); return [ok, out.join('; ')];
  });

  // The panels after a move: called to bad places at human size, where the receptor or the sheet will stand or before the pocket
  T.aside = async () => quietly(async () => {
    const r = R(), out = []; let ok = true, moved = 0;
    for (const [name, x, z, yaw, then, both5] of [['called at the marker', 0.9, -1.4, 1.1, [0.3, 0.4, 0]], ['called behind the marker', -0.6, -2.4, -0.3, [0, 0.2, 0]], ['called between him and the marker', 0, 0.3, 0.8, [0, 0.3, 0]], ['both panels called there', 0.2, -1.9, 0.5, [-0.2, 0.5, 0.1], true]]) {
      await goTo('human'); await noPanels(); look(D.V(x, 1.65, z), yaw, -0.1); await rest(); await panel(); if (both5) { await D.tap('left', 'y-button'); await D.step(3); } look(D.V(then[0], 1.65, then[1]), then[2], -0.1); await rest(); const was = r.check.object.position.clone();
      // the button is pressed from where the panel is, without calling it again
      const b = r.check.all.find(k => k.id === 'travel'); let hit = false; for (const side of both) for (const up of [0, 0.3, 0.5]) { if (hit) break; D.place(side, D.rest(side).add(D.V(0, up, 0)), D.centre(r.check, b)); await D.step(2); hit = D.slot(side).hit?.object === r.check.object; if (hit) await press(side); D.place(side, D.rest(side), D.rest(side).add(down())); }
      if (!hit) await push('travel'); await D.until(() => !r.travel.moving, 400); await D.step(3); const P = toRoom({ x: mid[0], y: mid[1], z: mid[2] }), e = r.head.position; if (r.check.object.position.distanceTo(was) > 0.05) moved++;
      for (const p of [r.check, r.diagnostics]) if (seenNow(p.object)) {
        const c = cornersOf(p.object, p.width, p.height), eye = meets(e, P, c), hands = both.map(s => meets(D.world(D.slot(s).controller), P, c)); let inside = 99; for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) { const q = D.V(u * p.width / 2, v * p.height / 2, 0).applyMatrix4(p.object.matrixWorld); for (const { p: a, a: at5 } of fixed || []) if (!(r.receptor.isOpen && at5.leaves)) inside = Math.min(inside, a.distanceTo(q) - at5.r * S); for (const a of lipids()) if (a.row === 0) inside = Math.min(inside, a.at.distanceTo(q) - a.r * S); if (q.z < cutZ() - 0.1 && Math.abs(q.y - midY()) < 0.75) inside = -1; }
        const good = eye === null && hands.every(t => t === null || t > 1) && inside > 0; ok &&= good; out.push(`${name}: the ${p.name} is ${good ? `free, ${inside.toFixed(2)} m from the nearest atom` : `IN THE WAY (${eye}, ${hands}, ${inside.toFixed(2)})`}`);
      }
      ok &&= await push('height') && r.height.visible; await push('height'); await noPanels();
    }
    await panel(); return [ok && moved >= 2, `${out.join('; ')}; the check panel was put aside ${moved} times, and its buttons work afterwards`];
  });

  // Three texts at most, with the wrist bar and the narration among them
  T.three = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }; await goTo('protein'); await push('back carazolol'); await D.step(80); await noPanels(); await panel(); await D.tap('left', 'y-button'); look(D.V(0, 1.65, 0), 0, -0.35); await rest(); await take('right', false); await D.step(5); const a = texts();
    wristUp(1, [-1, -0.35, 0.15], [-0.08, -0.14, -0.36]); await D.step(16); const b = texts(); say(a.length === 3 && a.includes('diagnostics') && b.length === 3 && b.includes('wrist') && b.includes('readout') && !b.includes('diagnostics'), `with ${a.join(', ')} open he turns his wrist up: ${b.join(', ')}`);
    const eaten = () => { const c = D.world(r.diagnostics.object); return c; }; wristDown(); await D.step(16); const c = texts(); say(c.join() === a.join() || c.length === 3 && c.includes('diagnostics'), `he turns it down: ${c.join(', ')}`); void eaten; await letGo();
    // on the way, with everything open that can be open
    let most = 0, both2 = 0; wristUp(1, [-1, -0.35, 0.15], [-0.08, -0.14, -0.36]); await D.step(14); const f = await ride(['right'], () => { const t = texts(); most = Math.max(most, t.length); if (t.includes('wrist') && t.includes('narration')) both2++; }); most = Math.max(most, ...f.all.map(k => k.texts)); say(most <= 3 && both2 > 100, `on the way the wrist bar and the narration are both there in ${both2} frames, never more than ${most} texts`);
    let n = 0; while (seenNow(r.line.object) && n < 400) { await D.step(); n++; } const stays = n / 72; say(stays > 1.5 && stays < 4 && r.line.text.includes('magnification 1'), `the line of the way back is "${r.line.text}" and stays ${stays.toFixed(1)} s after the move`); await rest();
    // a note sends the narration away
    look(D.V(0, 1.65, 0), 0, -0.1); await rest(); await ride(); look(D.V(0, 1.65, 0), 0, -0.1); await ride(); const there = seenNow(r.line.object); await aim('left', D.V(0, 0.6, -1.9)); await D.step(1); await press('left'); say(there && r.note.visible && !r.line.visible, 'a note opened after a move takes the place of the narration'); await aim('left', D.rest('left').add(D.V(0, 0.8, 0.3))); await D.step(2); await press('left'); await goTo('protein'); await noPanels(); await panel();
    return [ok, out.join('; ')];
  });

  // The mechanism for a later stop: a pill, a blood cell and a protein, with worlds of their own
  T.journey = async () => {
    const { Travel } = await import(new URL('../r5/travel.js', location.href).href), M = R().THREE, g = () => new M.Group(), rig = g(), head = { position: D.V(0.5, 1.6, 0.4) }, blood = { group: g(), magnification: 2e4, at: D.V(0, 0, -2) }, protein = { group: g(), magnification: 3e8, at: D.V(0.3, 0, -1.5) }, ended = []; let ok = true; const out = [];
    const t = new Travel({ rig, head, start: 'pill', stops: [{ key: 'pill', magnification: 1, world: null }, { key: 'blood', magnification: 2e4, world: blood }, { key: 'protein', magnification: 3e8, world: protein }], on: { end: s => ended.push(s.key) } });
    for (const [key, sees] of [['blood', [true, false]], ['protein', [false, true]], ['pill', [false, false]], ['protein', [false, true]], ['blood', [true, false]]]) {
      const from = t.magnification, go = t.go(key), twice = t.go('pill') || t.go(key); let n = 0, jump = 0, last = from, now = 1000; while (t.moving && n++ < 400) { now += 1000 / 72; t.update(1 / 72, now); jump = Math.max(jump, Math.abs(Math.log10(t.magnification / last))); last = t.magnification; }
      const w = key === 'blood' ? blood : protein, m = t.find(key).magnification, exact = key === 'pill' || (w.group.scale.x === 1 && w.group.position.length() === 0), good = go && !twice && t.here(key) && t.magnification === m && exact && blood.group.visible === sees[0] && protein.group.visible === sees[1] && n / 72 > 2 && n / 72 < 3 && jump < 0.12 && Math.abs(t.nanometres(1.65) - 1.65e9 / m) < 1e-6 * 1.65e9 / m; ok &&= good; out.push(`to the ${key} in ${(n / 72).toFixed(2)} s, he is ${written(t.nanometres(1.65))} nm tall there${good ? '' : ' WRONG'}`);
    }
    return [ok && ended.length === 5 && rig.position.length() === 0, `three stops with two worlds of their own: ${out.join('; ')}`];
  };

  // What the move costs, counted as in cost.js, and nothing is built or sent on the way that was not there before
  T.costMove = async () => quietly(async () => {
    const r = R(), out = []; let most = 0, tris = 0; const was = T.now; await goTo('human'); await rest(); T.blind(false); await D.step(2); const h = COST(r); T.blind(true); out.push(`human size ${(h.atoms + h.rest).toFixed(1)}`); let dull = 0;
    for (const dir of ['down', 'up']) { look(D.V(0, 1.65, 0), 0, -0.35); await rest(); await push('travel'); const at = []; for (const t of [0.1, 0.35, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97]) { await D.until(() => r.travel.t >= t || !r.travel.moving, 300); T.blind(false); await D.step(1); const c = COST(r); T.blind(true); const all = c.atoms + c.rest; most = Math.max(most, all); dull = Math.max(dull, c.plain); tris = Math.max(tris, c.triangles); at.push(`${all.toFixed(1)}`); } await D.until(() => !r.travel.moving, 300); out.push(`${dir} ${at.join(' ')}`); }
    await goTo('protein'); T.now = was; T.ride5 = { small: h.atoms + h.rest, most, dull, tris };
    return [most < 12 && dull < 6 && tris < 700000, `million shader runs in one frame: ${out.join('; ')}; the most on the way is ${most.toFixed(1)}, the limit of this test is 12, and the tunnel adds up to ${dull.toFixed(1)} that only fill in one colour; at most ${Math.round(tris / 1000)} thousand triangles`];
  });

  // ================ the second molecule ================
  // both hands open, also the one from which a button has taken what it held: its grip is still closed then
  const openHands = async () => { for (const s of both) if (D.slot(s)?.holding || xr.controllers[s].getButtonValue('squeeze') > 0) await D.grip(s, false); };
  const DOTS = w => { const m = {}; w.mol.traverse(o => { if (o.geometry?.getAttribute('iPos')) m.balls = o; if (o.geometry?.getAttribute('aCol')) m.sticks = o; }); return m; };
  const three = c => [c >> 16 & 255, c >> 8 & 255, c & 255], drugOf = w => R().drugs.find(d => d.key === w.key);

  // Both on their stands: drawn from their files, atom for atom and bond for bond, in two colours, both within reach, and with no word on them
  T.pair = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }; await stand(0, 1.65, 0); await D.step(3);
    for (const w of [CAR, BIS]) {
      const { balls, sticks } = DOTS(w), P = balls.geometry.getAttribute('iPos'), C = balls.geometry.getAttribute('iCol'), B = sticks.geometry.getAttribute('position'), found = new Set(), col = new r.THREE.Color(), key = ([i, j]) => [i + 1, j + 1].join();
      let off = 0, lone = 0; for (let i = 0; i < P.count; i++) off = Math.max(off, Math.hypot(P.getX(i) - w.atoms[i].x + w.mid[0], P.getY(i) - w.atoms[i].y + w.mid[1], P.getZ(i) - w.atoms[i].z + w.mid[2]));
      // a bond is two half tubes, each from an atom to the middle between the two: which two atoms does each belong to?
      const half = 26, at = k => { const v = D.V(); for (let i = 0; i < half; i++) if (i % 13 < 12) v.add(D.V(B.getX(k * half + i), B.getY(k * half + i), B.getZ(k * half + i))); return v.divideScalar(24); };      // the last corner of each ring is the first one again
      for (let k = 0; k < B.count / half; k += 2) { const mid4 = at(k).add(at(k + 1)).multiplyScalar(0.5); let best = null, least = 9; w.atoms.forEach((a, i) => w.atoms.forEach((b, j) => { if (j <= i) return; const d = Math.hypot((a.x + b.x) / 2 - w.mid[0] - mid4.x, (a.y + b.y) / 2 - w.mid[1] - mid4.y, (a.z + b.z) / 2 - w.mid[2] - mid4.z), long = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); if (long < 1.7 && d < least) { least = d; best = [i, j]; } })); if (least < 0.01) found.add(key(best)); else lone++; }
      const same = !w.bonds || w.bonds.size === found.size && [...w.bonds].every(b => found.has(b)), N = w === CAR ? 24 : 23; w.colour = three(drugOf(w).carbon);
      const carbons = w.atoms.every((a, i) => { col.fromBufferAttribute(C, i); return a.e !== 'C' || [col.r, col.g, col.b].every((v, k) => Math.abs(v - new r.THREE.Color(drugOf(w).carbon).toArray()[k]) < 1e-3); });
      say(P.count === w.atoms.length && off < 1e-4 && found.size === N && !lone && same && carbons && seenNow(balls), `${w.key}: ${P.count} atoms and ${found.size} bonds are drawn, as in its file, to ${off.toFixed(5)} Å`);
      const d = atHome(w), n = r.INTERACTIVE.filter(o => o === w.mol).length; say(d < 0.001 && n === 1 && w.mol.userData.interaction.grabbable, `it waits over its own stand, every atom within ${(d * 1000).toFixed(4)} mm, and it is once in the list of what can be taken`);
      const s = D.world(w.stand), hand = Math.min(...both.map(k => D.rest(k).distanceTo(D.world(w.mol)))); say(Math.hypot(s.x, s.z) < 0.9 && hand < 0.8 && Math.min(...atomsNow(w).map(p => p.y)) > r.STAND.top - (w === CAR ? 0.02 : -0.03), `its stand is ${Math.hypot(s.x, s.z).toFixed(2)} m from the middle of the room, and it is ${hand.toFixed(2)} m from the nearer hand`);
    }
    const A = atomsNow(CAR), B2 = atomsNow(BIS), gap = Math.min(...A.map(p => Math.min(...B2.map(q => p.distanceTo(q))))), apart = D.world(CAR.stand).distanceTo(D.world(BIS.stand)), far = Math.hypot(...CAR.colour.map((v, k) => v - BIS.colour[k]));
    say(gap > 0.1 && apart > 0.42 && apart < 0.6, `the stands are ${apart.toFixed(2)} m apart, the nearest atoms of the two ${gap.toFixed(2)} m`); say(far > 120, `the colours of their carbon atoms are ${far.toFixed(0)} apart, of 441 at most`);
    say(!texts().some(t => ['name', 'note', 'readout'].includes(t)), 'no word on either of them'); return [ok, out.join('; ')];
  });

  // Every atom that a hand can see gives the right name, and the trigger opens the note of that molecule and no other
  T.names = async () => quietly(async () => {
    const r = R(), out = []; let tried = 0, right = 0, off = 0, ok = true; const other5 = [], seen5 = { Carazolol: new Set(), Bisoprolol: new Set() }; await noPanels();
    for (const [x, z, yaw] of [[0, 0, -1.1], [0.2, 0.6, -0.8], [1.5, -0.9, 0.9]]) { await stand(x, 1.65, z, yaw, -0.4); for (const side of both) for (const w of [CAR, BIS]) for (const p of atomsNow(w)) {
      const from = D.rest(side), f = firstOn(from, p); if (!f || f.w !== w) continue; await aim(side, p, from); tried++;
      const h = D.slot(side).hit; if (h?.object === w.mol && r.name.visible && r.name.key === w.name + '|') { right++; off = Math.max(off, h.point.distanceTo(f.point)); seen5[w.name].add(f.i); } else other5.push(`${w.key} gave ${h?.spec.name}, ${r.name.key}`);
    } }
    const had3 = box('note');                                     // open in any ordinary run: this is the check that opens the note of bisoprolol
    for (const w of [BIS, CAR]) for (const side of both) {
      await stand(0, 1.65, 0, -1.1, -0.4); for (const p of atomsNow(w)) { await aim(side, p); if (D.slot(side).hit?.object === w.mol) break; } await D.step(1); await press(side);
      const [title, body] = r.note.key.split('|'), said = r.note.canvas.said.map(k => k.s), lines = said.slice(said.lastIndexOf(title) + 1), n = body.match(/[.!?](\s|$)/g).length;
      const good = r.note.visible && !r.name.visible && title === w.name && n >= 2 && n <= 3 && lines.join(' ') === body && lines.length <= 3 && !/better|worse|stronger|weaker|affinity|binding free energy|\u2014/i.test(body) && (w === CAR || body.includes('no crystal pose in this structure') && body.includes('A crystal pose is a measurement and a placed pose is not.')); ok &&= good;
      if (side === 'left') out.push(`the note of ${w.key} says "${body}"${good ? '' : ' WRONG'}`);
      // Box 3 is "Pull the trigger on it: a note opens". The page asks for the note of bisoprolol to stand there, settled, for more
      // than half a second, as it does while he reads it. A note that only flashes may not tick it
      if (w === BIS && side === 'left' && !had3) { const quick = box('note'); await D.step(60); const kept = box('note'); ok &&= !quick && kept; out.push(`box 3 ${quick ? 'TICKED on the frame the note opened' : 'stayed open on the frame the note opened'} and ${kept ? 'ticked once the note had stood there for more than half a second' : 'IS STILL OPEN after it stood there for a second'}`); }
      await aim(side, D.rest(side).add(D.V(0, 0.8, 0.3))); await D.step(2); await press(side); ok &&= !r.note.visible;
    }
    await panel(); return [ok && tried > 100 && right === tried && off < 0.0005, `${right} of ${tried} points named rightly, ${seen5.Bisoprolol.size} of 23 atoms of bisoprolol and ${seen5.Carazolol.size} of 22 of carazolol; the laser ends at most ${(off * 1000).toFixed(2)} mm from the true spot ${other5.slice(0, 3).join('; ')}; ${out.join('; ')}`];
  });

  // Either of them, with either hand, from afar and with the hand at it: it comes, it is carried, it stays where it is let go, and its own
  // button brings it back to its own stand. The other one does not move at all
  T.takeEach = async () => quietly(async () => {
    const out = []; let ok = true; const had6 = box('both');      // an earlier check holds one in each hand and sends both back, which ticks box 6 rightly
    for (const w of [CAR, BIS]) { let jump = 0, slip = 0, left5 = 0, moved = 0, home5 = 0, n = 0; const before = []; for (const side of both) for (const near of [false, true]) {
      await stand(0, 1.65, near ? -0.1 : 0, -1.1, -0.35); const still = atomsNow(other(w)), was = atomsNow(w); let took;
      if (near) { const at = D.world(w.mol); D.place(side, at.clone().add(D.V(0, 0.05, 0.12)), at); await D.step(3); await D.grip(side, true); took = D.slot(side).holding === w.mol; jump = Math.max(jump, most(atomsNow(w), was)); } else { took = await takeOne(side, false, w); before.push(D.world(w.mol).distanceTo(D.world(D.slot(side).controller))); }
      if (took) n++; else { ok = false; continue; } const lies = inHandOf(side), h = { p: D.hold[side].p.clone(), q: D.hold[side].q.clone() }, M = R().THREE;
      for (let i = 1; i <= 60; i++) { const k = i / 60; D.hold[side] = { p: h.p.clone().add(D.V(-0.3 * k, 0.25 * Math.sin(k * 3), 0.2 * k)), q: h.q.clone().premultiply(new M.Quaternion().setFromAxisAngle(D.V(0.3, 0.9, 0.3).normalize(), 1.4 * k)) }; D.pose(side); await D.step(); slip = Math.max(slip, slipOf(inHandOf(side), lies)); }
      const far = most(atomsNow(w), was); await D.grip(side, false); const there = atomsNow(w); await rest(); await D.step(60); left5 = Math.max(left5, most(atomsNow(w), there)); moved = Math.max(moved, most(atomsNow(other(w)), still)); ok &&= far > 0.25 && (had6 || !box('both'));      // taken one at a time, it may never tick box 6
      const went = await sendHome(w); ok &&= went; home5 = Math.max(home5, atHome(w)); }
      const hold = w === CAR ? 0.26 : 0.31; ok &&= n === 4 && jump < 0.0005 && slip < 0.01 && left5 < 1e-6 && moved < 1e-9 && home5 < 0.001 && before.every(d => Math.abs(d - hold) < 0.012);
      out.push(`box 6 ${had6 ? 'was ticked before this check and nothing here had to prove it' : 'stayed open while they were taken one at a time'}. ${w.key}: taken ${n} of 4 times, from afar it comes to ${before.map(d => d.toFixed(2)).join(' and ')} m before the hand, gripped near by it jumps ${(jump * 1000).toFixed(2)} mm; carried, it slips ${slip.toFixed(4)} mm in the hand; let go, it moves ${(left5 * 1000).toFixed(4)} mm; its button brings it home to ${(home5 * 1000).toFixed(4)} mm; the other one moved ${(moved * 1000).toFixed(4)} mm`);
    }
    return [ok, out.join('. ')];
  });

  // Both hands on one of them turn it and never resize it, and when one hand lets go the other keeps it. The other molecule stays on its stand
  T.turnEach = async () => quietly(async () => {
    const M = R().THREE, out = []; let ok = true;
    for (const w of [CAR, BIS]) { await stand(0.1, 1.65, 0, -1.1, -0.35); const g = w.mol, at = D.world(g), q0 = new M.Quaternion(), q1 = new M.Quaternion(), still = atomsNow(other(w)), big = () => { const s = D.V(); g.getWorldScale(s); return s.x; };
      const hands = (k, d) => { for (const [s, n] of [['left', -1], ['right', 1]]) pose(s, at.clone().add(D.V(Math.cos(k) * n * d, 0, -Math.sin(k) * n * d)), new M.Quaternion().setFromAxisAngle(D.V(0, 1, 0), k)); };
      hands(0, 0.1); await D.step(3); await D.grip('right', true); await D.grip('left', true); const two = both.every(s => D.slot(s).holding === g); g.getWorldQuaternion(q0); const sizes = [];
      for (let i = 1; i <= 40; i++) { hands(i / 40 * 0.9, 0.1 + 0.15 * i / 40); await D.step(); sizes.push(big()); } g.getWorldQuaternion(q1); const turned = q0.angleTo(q1) * 180 / Math.PI;
      await D.grip('right', false); await D.step(3); const kept = D.slot('left').holding === g && !D.slot('right').holding; const lies = inHandOf('left'); const h = D.hold.left.p.clone(); for (let i = 1; i <= 20; i++) { D.hold.left.p.copy(h).add(D.V(-0.01 * i, 0.005 * i, 0)); D.pose('left'); await D.step(); } const slip = slipOf(inHandOf('left'), lies);
      await D.grip('left', false); await D.step(3); sizes.push(big()); const worst = Math.max(...sizes.map(s => Math.abs(s - S))), moved = most(atomsNow(other(w)), still), good = two && Math.abs(turned - 0.9 * 180 / Math.PI) < 0.5 && worst < 1e-6 && kept && slip < 0.01 && moved < 1e-9 && await sendHome(w); ok &&= good;
      out.push(`${w.key}: the hands turned ${(0.9 * 180 / Math.PI).toFixed(1)}°, it turned ${turned.toFixed(1)}°; the hands moved apart, its size stayed ${(S * 100 + worst * 100).toFixed(4)} cm to the angstrom; one hand let go, the other ${kept ? 'kept it' : 'LOST IT'}, slip ${slip.toFixed(4)} mm; the other one moved ${(moved * 1000).toFixed(4)} mm${good ? '' : ' WRONG'}`);
    }
    return [ok, out.join('. ')];
  });

  // One in each hand for ten seconds, with trembling hands that cross each other, both ways round. No swap, no drift, and letting go of one
  // does not move the other. Then each goes back to its own stand with its own button
  T.oneEach = async () => quietly(async () => {
    const out = []; let ok = true; const ticks = [], had6 = box('both');      // open only in a run of this check on its own, where the step from open to ticked is proved
    for (const [round, right, left] of [[0, CAR, BIS], [1, BIS, CAR]]) {
      const mine = { right, left }, bad = []; await stand(0, 1.65, 0, -1.1, -0.35); const a = await takeOne('right', false, right), b = await takeOne('left', false, left); if (!a || !b) { ok = false; out.push(`${right.key} right, ${left.key} left: NOT TAKEN ${a} ${b}`); await openHands(); continue; }
      const lies = Object.fromEntries(both.map(s => [s, inHandOf(s)])), h = Object.fromEntries(both.map(s => [s, { p: D.hold[s].p.clone(), q: D.hold[s].q.clone() }])), M = R().THREE; let swaps = 0, slip = 0, cross = 0, near5 = 9, sides = 1;
      // D.hold is in the frame of the headset, and whether the hands cross is read in the frame he faces. The swing is turned into
      // that frame, so that the hands cross his body wherever he stands and however the page has turned him towards the receptor
      const facing = () => R().head.yaw - R().rig.rotation.y, UP = D.V(0, 1, 0);
      const drive = (s, t, k = 1) => { const n = s === 'left' ? -1 : 1, w = 2 * Math.PI * t / 10; D.hold[s] = { p: h[s].p.clone().add(D.V(-0.45 * n * (1 - Math.cos(w)) * 0.5 * k, (0.12 * Math.sin(2 * w) * n + 0.08) * k, -0.1 * Math.sin(w * 1.5) * k).applyAxisAngle(UP, facing())), q: h[s].q.clone().premultiply(new M.Quaternion().setFromAxisAngle(D.V(0.2 * n, 1, 0.3).normalize(), 0.7 * Math.sin(w * 1.3) * n * k)) }; D.pose(s); };
      D.noise = 1; for (let i = 1; i <= 720; i++) {
        for (const s of both) drive(s, i / 72); await D.step(); for (const s of both) { if (D.slot(s).holding !== mine[s].mol) swaps++; else slip = Math.max(slip, slipOf(inHandOf(s), lies[s])); }
        const e = R().head, x = s => D.world(D.slot(s).controller).sub(e.position).applyQuaternion(e.quaternion.clone().invert()).x, now = x('right') > x('left') ? 1 : -1; if (now !== sides) { cross++; sides = now; } near5 = Math.min(near5, D.world(D.slot('left').controller).distanceTo(D.world(D.slot('right').controller)));
      } D.noise = 0;
      // the first one is let go, the other goes on moving; then the first is taken up again, by the same hand
      const go = round ? 'left' : 'right', keep = round ? 'right' : 'left', before = inHandOf(keep), at0 = D.world(mine[keep].mol); await D.grip(go, false); const there = atomsNow(mine[go]), step5 = slipOf(inHandOf(keep), before); let loose = 0; h[keep] = { p: D.hold[keep].p.clone(), q: D.hold[keep].q.clone() };
      for (let i = 1; i <= 144; i++) { drive(keep, i / 72); await D.step(); loose = Math.max(loose, most(atomsNow(mine[go]), there)); if (D.slot(keep).holding !== mine[keep].mol || D.slot(go).holding) swaps++; else slip = Math.max(slip, slipOf(inHandOf(keep), lies[keep])); }
      if (swaps) bad.push(`${swaps} swaps`); if (slip > 0.01 || step5 > 0.01) bad.push('drift'); if (loose > 1e-9) bad.push('the one that was let go moved'); if (cross < 2) bad.push('the hands did not cross'); void at0;
      // home, one after the other: the free hand presses for the one that hangs in the room, and then for the one in the other hand
      const t0 = box('both'), first5 = await sendHome(mine[go], [go]), t1 = box('both'), still5 = D.slot(keep).holding === mine[keep].mol && slipOf(inHandOf(keep), lies[keep]) < 0.01, second5 = await sendHome(mine[keep], [go]), t2 = box('both'); await openHands(); await rest(); ticks.push([t0, t1, t2]);
      if (!first5 || !second5 || !still5) bad.push(`home: ${first5}, ${still5}, ${second5}`); if (D.world(right.mol).distanceTo(D.world(left.stand).setY(1)) < 0.4) bad.push('on the wrong stand'); ok &&= !bad.length;
      out.push(`${right.key} in the right hand and ${left.key} in the left for ${(720 / 72).toFixed(0)} s, the hands crossed ${cross} times and came to ${near5.toFixed(2)} m from each other: ${swaps} swaps, the most either slipped in its hand is ${slip.toFixed(4)} mm; ${mine[go].key} let go, it moved ${(loose * 1000).toFixed(4)} mm in 2 s while the other hand went on; sent back, ${right.key} is ${(atHome(right) * 1000).toFixed(4)} mm and ${left.key} ${(atHome(left) * 1000).toFixed(4)} mm from the place over its own stand${bad.length ? ' WRONG: ' + bad.join(', ') : ''}`);
    }
    const good = ticks.length === 2 && (had6 ? ticks[0][2] : !ticks[0][0] && !ticks[0][1] && ticks[0][2]);
    return [ok && good, `${out.join('. ')}. Box 6 ${good ? (had6 ? 'was ticked before this check, and is ticked with both back on their own stands' : 'ticked when the second one was back, not before') : `WRONG ${JSON.stringify(ticks)}`}`];
  });

  // Bisoprolol in a known pose, and what the panel says about it. The runner works out what it has to say, from the two files alone
  T.poseSecond = async (side, shift, turn) => { if (D.slot(side).holding !== BIS.mol) { await openHands(); await stand(0, 1.65, -0.95, 0, 0); await takeOne(side, true, BIS); } await carry(side, shift, turn); await D.step(15); return { ...shows(), white: seenNow(R().lig.ghost), settled: R().bisoprolol.settled }; };

  // With one in each hand: the panel is about the last one taken, says so at once, and goes over to the other one when that one is let go
  T.whose = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }, who = () => shows()?.who; if (!r.receptor.isOpen) { await push('open'); await D.step(130); }
    await stand(0, 1.65, 0, -1.1, -0.35); await takeOne('right', false, CAR); const a = who(); D.place('left', D.rest('left'), D.world(BIS.mol)); await D.step(2); for (const p of atomsNow(BIS)) { D.place('left', D.rest('left'), p); await D.step(1); if (D.slot('left').hit?.object === BIS.mol) break; }
    // in the very frame in which the grip closes
    let n = 0, b = null; for (let i = 1; i <= 4; i++) { xr.controllers.left.updateButtonValue('squeeze', i / 4); await D.step(); if (!b && D.slot('left').holding === BIS.mol) { b = who(); n = i; } } if (!b) { await D.until(() => D.slot('left').holding === BIS.mol, 30); b = who(); } await D.step(24);
    say(a === 'Carazolol' && b === 'Bisoprolol', `carazolol is taken: the panel says ${a}. Then bisoprolol, with the other hand: it says ${b} in the same frame`); void n;
    await D.grip('left', false); const c = who(); await D.step(2); say(c === 'Carazolol' && who() === 'Carazolol', `bisoprolol is let go: ${c}, which is still in the other hand`);
    // both at the pocket: carazolol is let go there while bisoprolol stays in the other hand
    await sendHome(BIS, ['left']); await openHands(); await sendHome(CAR); await stand(0, 1.65, -0.95, 0, 0); await takeOne('left', true, BIS); await carry('left', [9, 6, 7], 40); await D.step(5); const d0 = who(); await takeOne('right', true, CAR); const d1 = who(); await carry('right', [0.7, -0.5, 0.6], 14); await D.step(13); const green = r.carazolol.matched, near5 = T.rmsd();
    await D.grip('right', false); const e1 = who(); await D.step(40); const s = shows(); let t = 0; while (who() === 'Carazolol' && t < 500) { await D.step(); t++; } const f = shows(), secs = (t + 46) / 72; say(d0 === 'Bisoprolol' && d1 === 'Carazolol' && green && near5 < LIMIT && e1 === 'Carazolol' && s.text === '19 of 19, 0.00, 2.47' && T.rmsd() < 0.001 && f?.who === 'Bisoprolol' && f.count === 1 && secs > 3.9 && secs < 4.8, `with bisoprolol in the other hand, carazolol let go at ${near5.toFixed(2)} Å settles: ${s.who} ${s.text} for ${secs.toFixed(1)} s, and then ${f?.who} ${f?.text}`);
    say(box('dock'), 'box 4 is ticked'); await openHands(); await D.step(2); say(!r.readout.visible, 'both hands empty: no panel'); await sendHome(CAR); await sendHome(BIS); return [ok, out.join('; ')];
  });

  // Bisoprolol has nothing to settle onto: wherever it is let go in the pocket, it stays. Carazolol still settles from inside 2 angstrom, and only from there
  T.stays = async () => quietly(async () => {
    const r = R(), out = []; let ok = true, moved = 0, white = 0; if (!r.receptor.isOpen) { await push('open'); await D.step(130); } const shown5 = seenNow(r.lig.ghost), had = box('second'), said = [];
    for (const [shift, turn] of [[[0, 0, 0], 0], [[1, -0.6, 0.5], 70], [[-1.5, 1.2, 2], 200], [[0.2, 0.1, -0.1], 3]]) {
      await stand(0, 1.65, -0.95, 0, 0); await takeOne('right', true, BIS); if (seenNow(r.lig.ghost)) white++; await carry('right', shift, turn); await D.step(13); said.push(shows().contacts); await D.grip('right', false); const there = atomsNow(BIS), q = BIS.mol.quaternion.clone(); await rest(); await D.step(200); moved = Math.max(moved, most(atomsNow(BIS), there)); if (seenNow(r.lig.ghost)) white++; if (r.bisoprolol.settled || r.bisoprolol.flying || Math.abs(q.dot(BIS.mol.quaternion)) < 1 - 1e-12 || r.readout.visible) ok = false;
    }
    ok &&= moved < 1e-9 && white === 0 && shown5; out.push(`bisoprolol let go four times in the pocket, touching ${said.join(', ')} of the 19 residues: it moved ${(moved * 1000).toFixed(6)} mm in 2.8 s; the white model of carazolol is not there while bisoprolol is in the hand or in the pocket`);
    // carazolol, with bisoprolol lying there: from inside and from outside the limit
    for (const [shift, turn, want] of [[[0.7, -0.5, 0.6], 14, true], [[1.6, -1.2, 1.4], 25, false]]) { await sendHome(CAR); await stand(0, 1.65, -0.95, 0, 0); await takeOne('left', true, CAR); const there = atomsNow(BIS), back5 = seenNow(r.lig.ghost); await carry('left', shift, turn); const d = T.rmsd(); await D.grip('left', false); await D.step(60); const after = T.rmsd(), good = back5 && (want ? d < LIMIT && after < 0.001 && r.carazolol.settled : d > LIMIT && Math.abs(after - d) < 0.02 && !r.carazolol.settled) && most(atomsNow(BIS), there) < 1e-9; ok &&= good; out.push(`carazolol let go at ${d.toFixed(2)} Å ${want ? `settles to ${after.toFixed(4)}` : `stays at ${after.toFixed(2)}`} Å, and bisoprolol does not move${good ? '' : ' WRONG'}`); }
    await sendHome(CAR); await sendHome(BIS); await D.step(3); ok &&= seenNow(r.lig.ghost) && box('second'); return [ok, `${out.join('; ')}; with both on their stands the white model is back; box 5 ${had ? 'was ticked before' : box('second') ? 'is ticked now' : 'IS OPEN'}`];
  });

  // The change of scale with one in each hand, and with bisoprolol left in the pocket
  T.ridePair = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }; await goTo('protein'); if (!r.receptor.isOpen) { await push('open'); await D.step(130); }
    const told = f => (fine(f) ? '' : ` the move: ${JSON.stringify({ why: f.why, s: f.seconds, even: f.even, jump: f.jump, line: f.lineOn, lines: f.lines, turned: f.turned, y: f.y, narrow: f.narrow, aside: f.aside, built: f.built })}`);
    // a hand that holds something has no laser, so one of the two is let go, and that hand presses. The other one is still full
    for (const [right, left] of [[CAR, BIS], [BIS, CAR]]) {
      await stand(0, 1.65, 0, -0.5, -0.2); const a = await takeOne('right', false, right), b = await takeOne('left', false, left); await D.grip('left', false); const lies = atomsNow(left), f = await ride(['left']), empty = both.every(s => !D.slot(s).holding); await openHands(); const g = await ride();
      say(a && b && empty && fine(f) && fine(g) && atHome(right) < 0.001 && !drugOf(right).out && most(atomsNow(left), lies) < 1e-6, `${right.key} in the right hand when the move starts: it leaves the hand and is over its own stand again, ${(atHome(right) * 1000).toFixed(4)} mm off; ${left.key}, let go before, is where it was left, ${(most(atomsNow(left), lies) * 1000).toFixed(4)} mm off${told(f)}${told(g)}`); say(await sendHome(left), 'its own button brings that one back');
    }
    await stand(0, 1.65, -0.95, 0, 0); await takeOne('right', true, BIS); await carry('right', [0.4, 0.3, 0.8], 30); await D.grip('right', false); const there = atomsNow(BIS); await stand(0, 1.65, 0, 0, -0.1); const f = await ride(), hidden = !seenNow(BIS.mol), g = await ride();
    say(fine(f) && fine(g) && hidden && most(atomsNow(BIS), there) < 1e-6 && !seenNow(r.lig.ghost), `bisoprolol left in the pocket is in the same place after both moves, ${(most(atomsNow(BIS), there) * 1000).toFixed(5)} mm off, and at human size it is not drawn${told(f)}${told(g)}`);
    await sendHome(BIS); return [ok, out.join('; ')];
  });

  // ---- the true place in both eyes. What was sent to the graphics chip for this eye, times the atom as it was sent, against the place in the
  // room that the files give, seen from this eye. In millimetres; null for an eye in which it was not drawn
  async function eyeError(want) {
    const r = R(), M = r.THREE, eyes = r.renderer.xr.getCamera().cameras, undo = [], err = new Map();
    for (const w of [CAR, BIS]) for (const [kind, o] of Object.entries(DOTS(w))) { const old = o.onAfterRender; o.onAfterRender = function (...a) { old.apply(this, a); const e = eyes.indexOf(a[2]); if (e < 0) return; const view = new M.Matrix4().multiplyMatrices(r.rig.matrixWorld, a[2].matrix).invert(), P = DOTS(w).balls.geometry.getAttribute('iPos'); let t = 0; want[w.key].forEach((p, i) => { t = Math.max(t, D.V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(o.modelViewMatrix).distanceTo(p.clone().applyMatrix4(view))); }); err.set(`${w.key} ${kind} ${e}`, t * 1000); }; undo.push(() => { o.onAfterRender = old; }); }
    await D.step(1); undo.forEach(f => f()); return err;
  }
  // where every atom of both has to be over its stand while one angstrom is per / S of its full size: grown from the foot of the receptor
  const scaled = (w, at) => { const k = perAngstrom() / S; return at.map(p => p.clone().sub(FOOT()).multiplyScalar(k).add(FOOT())); };
  const gaze5 = at => { const h = R().head.position; look(h.clone(), Math.atan2(h.x - at.x, h.z - at.z), Math.atan2(at.y - h.y, Math.hypot(h.x - at.x, h.z - at.z))); };
  T.placePair = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const say = (name, err, n = 8, lim = 0.05) => { const v = [...err.values()], worst = Math.max(0, ...v), good = v.length === n && worst < lim; ok &&= good; out.push(`${name}: ${v.length} drawings in two eyes, at most ${worst.toFixed(4)} mm off${good ? '' : ' WRONG'}`); }, look5 = async want => { T.blind(false); try { return await eyeError(want); } finally { T.blind(true); } };
    await goTo('protein'); await sendHome(CAR); await sendHome(BIS); const stood5 = () => ({ carazolol: scaled(CAR, waiting(CAR)), bisoprolol: scaled(BIS, waiting(BIS)) });
    for (const [x, z, yaw] of [[0, 0, -1.1], [1.6, 0.9, 0.5]]) { await stand(x, 1.65, z, yaw, -0.35); say(`on their stands, seen from ${x}, ${z}`, await look5(stood5())); }
    // on the way, both ways, while he looks at the stands. Before they are large enough to be seen they are not drawn
    await goTo('human'); look(D.V(0, 1.65, 0), -1.1, -0.35); await rest(); const none = await look5(stood5()), tiny = Math.max(...[CAR, BIS].map(w => most(atomsNow(w), scaled(w, waiting(w))))); ok &&= none.size === 0 && tiny < 1e-6; out.push(`at human size: not drawn, and each atom is within ${(tiny * 1e6).toFixed(3)} thousandths of a millimetre of its true place`);
    for (const dir of ['down', 'up']) { let worst = 0, n = 0; await push('travel'); for (const t of dir === 'down' ? [0.5, 0.6, 0.7, 0.8, 0.9, 0.97] : [0.03, 0.1, 0.2, 0.3, 0.4, 0.48]) { await D.until(() => r.travel.t >= t || !r.travel.moving, 300); const mid5 = D.V(); for (const w of [CAR, BIS]) for (const p of scaled(w, waiting(w))) mid5.addScaledVector(p, 1 / 45); gaze5(mid5); await D.step(1); T.blind(false); const err = await eyeErrorNow(); T.blind(true); n += err.size; worst = Math.max(worst, ...err.values()); } const good = n === 48 && worst < 0.05; ok &&= good; out.push(`on the way ${dir}: ${n} drawings at 6 moments, at most ${worst.toFixed(4)} mm off${good ? '' : ' WRONG'}`); await D.until(() => !r.travel.moving, 300); }
    // one docked, one placed by hand: the crystal pose of the file, and the pose that the hand was asked for
    await goTo('protein'); if (!r.receptor.isOpen) { await push('open'); await D.step(130); } await stand(0, 1.65, -0.95, 0, 0); await takeOne('right', true, BIS); await carry('right', [-6, 2.2, 6], 115); await D.grip('right', false); await takeOne('left', true, CAR); await carry('left', [0.5, 0.4, -0.3], 9); await D.grip('left', false); await D.step(40); await rest();
    const M = r.THREE, q = new M.Quaternion().setFromAxisAngle(D.V(0.36, 0.48, 0.8), 115 * Math.PI / 180), posed = BIS.atoms.map(a => { const v = D.V(a.x - BIS.mid[0], a.y - BIS.mid[1], a.z - BIS.mid[2]).applyQuaternion(q); return placeOf({ x: v.x + mid[0] - 6, y: v.y + mid[1] + 2.2, z: v.z + mid[2] + 6 }); });
    look(r.head.position.clone(), 0.05, -0.1); await rest(); say('carazolol docked and bisoprolol placed before it', await look5({ carazolol: lig.map(a => placeOf(a)), bisoprolol: posed }), 8, 0.6); await sendHome(CAR); await sendHome(BIS); return [ok, out.join('; ')];
  });
  // the same while the scale changes: the place is worked out in the same frame, after the page has set the scale
  async function eyeErrorNow() {
    const r = R(), M = r.THREE, eyes = r.renderer.xr.getCamera().cameras, undo = [], err = new Map(); let want = null;
    for (const w of [CAR, BIS]) for (const [kind, o] of Object.entries(DOTS(w))) { const old = o.onAfterRender; o.onAfterRender = function (...a) { old.apply(this, a); const e = eyes.indexOf(a[2]); if (e < 0) return; want ||= { carazolol: scaled(CAR, waiting(CAR)), bisoprolol: scaled(BIS, waiting(BIS)) }; const view = new M.Matrix4().multiplyMatrices(r.rig.matrixWorld, a[2].matrix).invert(), P = DOTS(w).balls.geometry.getAttribute('iPos'); let t = 0; want[w.key].forEach((p, i) => { t = Math.max(t, D.V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(o.modelViewMatrix).distanceTo(p.clone().applyMatrix4(view))); }); err.set(`${w.key} ${kind} ${e}`, t * 1000); }; undo.push(() => { o.onAfterRender = old; }); }
    await D.step(1); undo.forEach(f => f()); return err;
  }

  // The drawing work of the second molecule: the same picture with it and without it, on the stands, one in each hand before the eyes, and in the pocket
  T.costPair = async () => quietly(async () => {
    const r = R(), out = []; let most5 = 0, share = 0, tris = 0; const was = T.now, count = async name => {
      T.blind(false); await D.step(2); const all = COST(r), kept = []; for (const o of [BIS.mol, BIS.stand]) { kept.push([o, o.visible]); o.visible = false; } const less = COST(r); for (const [o, v] of kept) o.visible = v; T.blind(true);
      const a = all.atoms + all.rest, b = less.atoms + less.rest; most5 = Math.max(most5, a); share = Math.max(share, a - b); tris = Math.max(tris, all.triangles); out.push(`${name}: ${a.toFixed(2)}, of it ${(a - b).toFixed(2)} for bisoprolol and its stand, ${((all.triangles - less.triangles) / 1000).toFixed(1)} thousand of ${(all.triangles / 1000).toFixed(0)} thousand triangles`);
    };
    await goTo('protein'); if (!r.receptor.isOpen) { await push('open'); await D.step(130); } await stand(0, 1.65, 0, -1.1, -0.35); await count('looking at the two stands');
    await takeOne('right', false, CAR); await takeOne('left', false, BIS); await stand(-0.1, 1.6, -1.2, 0, -0.3); const e = r.head.position, M = r.THREE; for (const [s, n] of [['right', 1], ['left', -1]]) { const p = e.clone().add(D.V(0.14 * n, -0.1, -0.02)); D.place(s, p, p.clone().add(D.V(0, -0.05, -1))); } void M; await D.step(3); await count('one in each hand, 0.3 m before the eyes');
    await openHands(); await sendHome(CAR); await stand(0, 1.65, -0.95, 0, 0); await sendHome(BIS); await takeOne('right', true, BIS); await carry('right', [0, 0, 0], 0); await D.grip('right', false); await rest(); look(D.V(-0.1, 1.6, -1.45), 0, -0.3); await rest(); await count('bisoprolol in the pocket, 0.5 m from the eyes');
    await stand(0, 1.65, 0, -1.1, -0.35); const tidy = [CAR, BIS].map(w => atHome(w) < 0.001 || null); for (const [i, w] of [CAR, BIS].entries()) if (!tidy[i]) tidy[i] = await sendHome(w);
    T.now = was; T.pairCost = { most: most5, share, tris };
    return [most5 < 12 && share < 1.5 && tris < 700000 && tidy.every(Boolean), `million shader runs in one frame, both eyes. ${out.join('; ')}. The most is ${most5.toFixed(1)}, limit 12; the second molecule costs at most ${share.toFixed(2)}, limit 1.5${tidy.every(Boolean) ? '; both back on their own stands at the end' : '; WRONG: ' + [CAR, BIS].filter((w, i) => !tidy[i]).map(w => w.key).join(' and ') + ' could not be sent back'}`];
  });

  // The module makes a molecule for another stop as well: another world, another scale, no receptor and no measured pose
  T.reuseSecond = async () => {
    const { Molecule } = await import(new URL('../r6/molecule.js', location.href).href), M = R().THREE, n = R().INTERACTIVE.length, stop = new M.Group(); stop.scale.setScalar(0.1); stop.position.set(0, 1, 0); const slots = [{ holding: null }];
    const me = new Molecule({ name: 'Test', atoms: BIS.atoms.map(a => ({ ...a })), carbon: 0x3388aa, world: stop, scale: 0.1, home: { p: D.V(1, 2, 3), q: new M.Quaternion(0, 1, 0, 0) }, hands: () => slots }), I = R().INTERACTIVE, spec = me.group.userData.interaction; stop.updateMatrixWorld(true);
    const long = Math.max(...BIS.atoms.map(a => Math.hypot(a.x - BIS.mid[0], a.y - BIS.mid[1], a.z - BIS.mid[2]))) * 0.1, now = me.locate(), first5 = Math.hypot(now[0] - (1 - (BIS.atoms[0].x - BIS.mid[0])), now[1] - (2 + BIS.atoms[0].y - BIS.mid[1]), now[2] - (3 - (BIS.atoms[0].z - BIS.mid[2])));
    const ok = I.length === n + 1 && I.at(-1) === me.group && spec.minScale === 0.1 && spec.maxScale === 0.1 && me.rmsd() === null && me.white === null && Math.abs(me.reach - long) < 1e-9 && -me.trip.hold.z >= long && first5 < 1e-9; me.goHome(); me.move(1); const home5 = !me.flying && !me.out && me.group.position.distanceTo(D.V(1, 2, 3)) < 1e-12; I.splice(I.indexOf(me.group), 1); me.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    return [ok && home5 && I.length === n, `a molecule for another stop, 10 cm to the angstrom: ${(2 * me.reach).toFixed(1)} m long, it comes to ${(-me.trip.hold.z).toFixed(2)} m before the hand, has no RMSD and nothing to settle onto, and goes to a place of its own`];
  };

  // He leaves VR with one in each hand and comes back
  T.leavingPair = async () => { await goTo('protein'); await sendHome(CAR); await sendHome(BIS); await stand(0, 1.65, 0, -1.1, -0.35); const a = await takeOne('right', false, CAR), b = await takeOne('left', false, BIS); await D.step(5); T.leftAt = { carazolol: atomsNow(CAR), bisoprolol: atomsNow(BIS) }; return a && b; };
  T.returnedPair = async () => { const r = R(), free = both.every(s => !D.slot(s).holding), quiet = !r.readout.visible; const off = Math.max(...[CAR, BIS].map(w => most(atomsNow(w), T.leftAt[w.key]))); await stand(0, 1.65, 0, -1.1, -0.35); const a = await sendHome(CAR), b = await sendHome(BIS), t = await takeOne('left', false, CAR), u = await takeOne('right', false, BIS); await openHands(); const c = await sendHome(CAR), d = await sendHome(BIS); return [free && quiet && off < 0.001 && a && b && t && u && c && d, `he left VR with one in each hand and came back: both hang where he let them go, ${(off * 1000).toFixed(4)} mm off, each goes back to its own stand, and both can be taken again`]; };

  T.look = async (at, yaw, pitch) => { look(D.V(...at), yaw, pitch); await rest(); }; T.press = push; T.homeOf = key => sendHome(key === 'carazolol' ? CAR : BIS);

  // ---- for the pictures. The runner looks at them
  const eyesNow = () => R().renderer.xr.getCamera().cameras.map((eye, e) => { const M = R().THREE, view = new M.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert(); return { e, at: D.V().setFromMatrixPosition(new M.Matrix4().copy(view).invert()), to: v => { const p = v.clone().applyMatrix4(view), c = new M.Vector4(p.x, p.y, p.z, 1).applyMatrix4(eye.projectionMatrix); return p.z < 0 ? [(e + 0.5 + 0.5 * c.x / c.w) * innerWidth / 2, (0.5 - 0.5 * c.y / c.w) * innerHeight] : null; } }; });
  const canvasSpots = (o, w, h, canvas, box = [0, 0, 1, 1]) => { o.updateWorldMatrix(true, false); const spots = []; for (const eye of eyesNow()) for (let i = 1; i < 80; i++) for (let j = 1; j < 12; j++) { const u = i / 80, v = j / 12, p = eye.to(D.V((u - 0.5) * w, (0.5 - v) * h, 0).applyMatrix4(o.matrixWorld)); spots.push([eye.e, box[0] + u * (box[2] - box[0]), box[1] + v * (box[3] - box[1]), ...(p || [-1, -1])]); } return { spots, canvas: canvas.toDataURL() }; };
  // the marker at human size: where its ball, its ring and its point have to be in each eye
  T.shotHuman = async () => { T.blind(true); look(D.V(0.6, 1.65, 0.2), 0.25, -0.5); await rest(); T.blind(false); await D.step(2); return eyesNow().map(k => ({ ball: k.to(D.V(0, 1.1, -1.9)), ring: [0, 1, 2, 3].map(i => k.to(D.V(0.114 * Math.cos(i * 1.5708), 0.004, -1.9 + 0.114 * Math.sin(i * 1.5708)))), floor: k.to(D.V(0.05, 0.003, -1.9)) })); };
  // the wrist bar: every letter of the number, in each eye, against the picture of all letters
  T.shotWrist = async () => {
    T.blind(true); look(D.V(0, 1.65, 0), 0, -0.3); await rest(); wristUp(1, [-1, -0.2, 0.1], [0, -0.05, -0.3]); await D.step(14); T.blind(false); await D.step(2);
    const w = R().wrist, g = w.geometry, P = g.attributes.position, U = g.attributes.uv, n = g.drawRange.count / 6, spots = []; w.words.updateWorldMatrix(true, false);
    for (const eye of eyesNow()) for (let i = 0; i < n; i++) for (let a = 1; a < 10; a++) for (let b = 1; b < 10; b++) { const s = a / 10, t = b / 10, x = P.getX(4 * i) + s * (P.getX(4 * i + 1) - P.getX(4 * i)), y = P.getY(4 * i) + t * (P.getY(4 * i + 2) - P.getY(4 * i)), p = eye.to(D.V(x, y, 0).applyMatrix4(w.words.matrixWorld)); spots.push([eye.e, U.getX(4 * i) + s * (U.getX(4 * i + 1) - U.getX(4 * i)), 1 - (U.getY(4 * i) + t * (U.getY(4 * i + 2) - U.getY(4 * i))), ...(p || [-1, -1])]); }
    return { spots, canvas: w.letters.canvas.toDataURL(), shows: bar()?.number, want: written(inNm(eyesUp())) + ' nm' };
  };
  // Partway down, at this part of its time: the edges, the line, and atoms of the receptor where they have to be at this size. A world k times
  // as large around the foot, seen from here, looks like the whole one seen from a place 1/k as far from the foot
  T.shotMove = async t => {
    T.blind(true); const r = R(); if (t === 'end') { await D.until(() => !r.travel.moving, 300); await D.step(3); T.blind(false); await D.step(1); }
    else { await goTo('human'); look(D.V(0.3, 1.65, 0.1), 0.15, -0.42); await rest(); if (t !== 'before') { await push('travel'); await D.until(() => r.travel.t >= t, 300); } T.blind(false); await D.step(1); }
    const k = perAngstrom() / S, out = { k, moving: r.travel.moving, eyes: [] }; fixed ||= atoms.map(a => ({ a, p: placeOf(a) }));
    // a spot does not count where the white model of the crystal pose, or a plate with words, stands before the receptor
    const plates = [[r.line.object, r.line.width, r.line.height], [r.check.object, r.check.width, r.check.height], [r.diagnostics.object, r.diagnostics.width, r.diagnostics.height]].filter(([o]) => seenNow(o)).map(([o, w, h]) => cornersOf(o, w + 0.03, h + 0.03)), white = seenNow(r.lig.ghost) ? lig.map(a => toRoom(a)) : [];
    const covered = (eye, at) => plates.some(c => meets(eye, at, c) !== null) || white.some(g => { const d = at.clone().sub(eye), t = Math.max(0, Math.min(1, g.clone().sub(eye).dot(d) / d.lengthSq())); return eye.clone().addScaledVector(d, t).distanceTo(g) < 0.045 * k; });
    for (const eye of eyesNow()) { const from = eye.at.clone().sub(FOOT()).divideScalar(k).add(FOOT()), dark = []; for (let i = 0; i < 4000 && dark.length < 40; i++) { const a = atoms[Math.floor(dice() * atoms.length)]; if (first(from, placeOf(a), r.receptor.isOpen) !== a) continue; const spot = first.point.clone().sub(FOOT()).multiplyScalar(k).add(FOOT()), p = eye.to(spot); if (p && !covered(eye.at, spot)) dark.push(p); } out.eyes.push({ e: eye.e, dark, floor: [-0.7, 0, 0.7].map(x => eye.to(D.V(x * k, 0, -1.9 + 1.25 * k))) }); }
    if (seenNow(r.line.object)) out.line = { ...canvasSpots(r.line.object, r.line.width, r.line.height, r.line.pages.get(r.line.key).canvas), text: r.line.text };
    return out;
  };
  // both molecules in the picture: where the middle of every ball has to be in each eye, for those that nothing hides
  T.shotPair = async scene => {
    const r = R(); T.blind(true); await openHands(); await goTo('protein'); await noPanels(); let want = null;
    if (scene === 'stands') { await stand(0.05, 1.65, 0.05, -1.12, -0.45); want = { carazolol: waiting(CAR), bisoprolol: waiting(BIS) }; }
    if (scene === 'way') { await sendHome(CAR); await sendHome(BIS); await goTo('human'); await push('travel'); await noPanels(); look(D.V(0.05, 1.65, 0.05), -1.12, -0.45); for (const s of both) D.place(s, D.rest(s), D.rest(s).add(down())); await D.until(() => r.travel.t >= 0.86, 300); }
    if (scene === 'hands') { await stand(0, 1.65, 0, -1.1, -0.35); await takeOne('right', false, CAR); await takeOne('left', false, BIS); await stand(0, 1.65, 0.2, 0, -0.35); for (const [s, n] of [['right', 1], ['left', -1]]) { const p = r.head.position.clone().add(D.V(0.22 * n, -0.32, -0.32)); D.place(s, p, p.clone().add(D.V(0, 0.1, -1))); } await D.step(20); }
    if (scene === 'pocket') { if (!r.receptor.isOpen) { await push('open'); await D.step(130); await noPanels(); } await sendHome(CAR); await sendHome(BIS); await stand(0, 1.65, -0.95, 0, 0); await takeOne('right', true, BIS); await carry('right', [-6, 2.2, 6], 115); await openHands(); await takeOne('left', true, CAR); await carry('left', [0.5, 0.4, -0.3], 9); await openHands(); await D.step(400); await noPanels(); look(D.V(0.05, 1.7, -0.75), 0.05, -0.12); await rest(); want = { carazolol: lig.map(a => placeOf(a)), bisoprolol: atomsNow(BIS) }; }
    T.blind(false); await D.step(1); if (scene === 'way') want = { carazolol: scaled(CAR, waiting(CAR)), bisoprolol: scaled(BIS, waiting(BIS)) }; want ||= { carazolol: atomsNow(CAR), bisoprolol: atomsNow(BIS) };
    const k = perAngstrom() / S, balls = [CAR, BIS].flatMap(w => w.atoms.map((a, i) => ({ w, i, e: a.e, p: want[w.key][i], r: 0.3 * a.r * S * k }))), rods = [CAR, BIS].flatMap(w => w.atoms.flatMap((a, i) => w.atoms.slice(i + 1).flatMap((b, j) => (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1.7 ? Array.from({ length: 11 }, (_, n) => ({ w, ends: [i, i + 1 + j], p: want[w.key][i].clone().lerp(want[w.key][i + 1 + j], n / 10), r: 0.19 * S * k })) : []))));
    const plates = [r.readout, r.check].filter(p => seenNow(p.object)).map(p => cornersOf(p.object, p.width + 0.03, p.height + 0.03)), spots = [];
    for (const eye of eyesNow()) for (const b of balls) {
      const d = b.p.clone().sub(eye.at), far = d.length(); d.divideScalar(far); const before5 = q => { const v = q.p.clone().sub(eye.at), t = v.dot(d); return t > 0.02 && t < far - b.r && Math.sqrt(Math.max(0, v.lengthSq() - t * t)) < q.r + 0.0035; };
      if (balls.some(q => q !== b && before5(q)) || rods.some(q => !(q.w === b.w && q.ends.includes(b.i)) && before5(q)) || plates.some(c => { const t = meets(eye.at, b.p, c); return t !== null && t < 1; })) continue;
      if (scene === 'pocket') { const f = first(eye.at, b.p, true); if (f && first.point.distanceTo(eye.at) < far) continue; }
      const p = eye.to(b.p); if (p && p[0] > eye.e * innerWidth / 2 + 4 && p[0] < (eye.e + 1) * innerWidth / 2 - 4 && p[1] > 4 && p[1] < innerHeight - 4) spots.push([eye.e, b.w.key, b.e, p[0], p[1]]);
    }
    return { spots, k };
  };
  T.afterPair = async () => { T.blind(true); await openHands(); await goTo('protein'); await sendHome(CAR); await sendHome(BIS); await panel(); await stand(0, 1.65, 0, 0, -0.1); };
  // He leaves VR on the way, and comes back
  T.halfway = async () => { await goTo('protein'); await push('travel'); await D.until(() => R().travel.t > 0.5, 300); return R().travel.moving; };
  T.afterHalf = async () => { const r = R(); const ok = r.travel.here('human') && !r.travel.moving && right6(perAngstrom(), TRUE_SIZE) && !seenNow(r.molecules) && seenNow(r.marker.ring) && !seenNow(r.tunnel.object) && !seenNow(r.line.object); await rest(); const f = await ride(); return [ok && fine(f) && right6(f.per, S), `he left VR in the middle of a move and came back: ${ok ? 'he starts at human size, nothing of the move is left over' : 'SOMETHING IS LEFT OVER'}, and the next move takes ${f.seconds.toFixed(2)} s`]; };
  T.descend = async () => { await rest(); const f = await ride(); await rest(); return f.pressed && right6(f.per, S); };
})();
