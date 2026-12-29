// Checks for the live readout: every check of carazolol by hand, and then the three numbers. They move the emulated
// controllers and headset and press buttons. They judge with their own arithmetic, from the coordinates in the files, and
// never call the page's methods.
(() => {
  const T = window.TR = window.TR || {}, both = ['left', 'right'], R = () => window.R3;
  const box = key => !!R().check.done.get(key), boxes = () => R().check.boxes.filter(b => b.done).map(b => b.key);
  const press = async side => { await D.trigger(side, true); await D.trigger(side, false); };
  const down = () => D.V(0, -1, 0.2), rest = async () => { for (const s of both) D.place(s, D.rest(s), D.rest(s).add(down())); await D.step(3); };
  const S = 0.030, SIDE = 160 * Math.PI / 180, PLANE = 1.5, LIMIT = 2.0;       // written here a second time on purpose

  // ---- the files, read again by the test
  let atoms = null, lig = null, mid = null;
  T.load = async (pdb, cau) => {
    const RAD = { C: 1.70, N: 1.55, O: 1.52, S: 1.80 }, read = l => ({ x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), r: RAD[l.slice(76, 78).trim()] });
    lig = cau.split('\n').filter(l => l.startsWith('HETATM')).map(read);
    mid = ['x', 'y', 'z'].map(k => lig.reduce((s, a) => s + a[k], 0) / lig.length);
    const fx = Math.cos(SIDE), fy = Math.sin(SIDE);
    atoms = pdb.split('\n').filter(l => l.startsWith('ATOM  ') && ' A'.includes(l[16])).map(l => ({ ...read(l), n: l[17] + l.slice(18, 20).toLowerCase() + (+l.slice(22, 26) - 1000) }));
    for (const a of atoms) a.leaves = (a.x - 3.08) * fx + (a.y - 3.61) * fy > PLANE;                          // the pocket centre in pocket.json
    return `${atoms.length} atoms, ${atoms.filter(a => a.leaves).length} of them leave, ligand ${lig.length} atoms`;
  };
  const toRoom = a => R().receptor.model.localToWorld(D.V(a.x, a.y, a.z));
  function first(from, at, open) {
    const d = at.clone().sub(from).normalize(); let best = null, near = Infinity;
    for (const a of atoms) {
      if (open && a.leaves) continue;
      const c = toRoom(a).sub(from), t = c.dot(d); if (t < 0) continue;
      const off2 = c.lengthSq() - t * t, r = a.r * S; if (off2 > r * r) continue;
      const hit = t - Math.sqrt(r * r - off2); if (hit < near) { near = hit; best = a; }
    }
    first.point = best && from.clone().addScaledVector(d, near);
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
  // carry what the hand holds until the ligand stands off the crystal pose by `shift` angstrom and `turn` degrees
  async function carry(side, shift, turn, frames = 45, each = null) {
    const M = R().THREE, c = D.slot(side).controller, g = R().mol; c.updateWorldMatrix(true, false); g.updateWorldMatrix(true, false);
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
  const walkTo = async gap => { let i = 0; while (R().head.position.z > gap && i++ < 400) await D.stick('left', 0, -1, 2); await D.stick('left', 0, 0, 2); };

  T.start = async () => {
    const x = R().renderer.xr, eyes = x.getCamera().cameras.length, s = both.map(D.slot).filter(Boolean), hz = x.getSession().frameRate, l = x.getBaseLayer();
    return [eyes === 2 && s.length === 2 && s.every(k => k.model.children.length && k.laser.visible) && box('controllers') && boxes().every(k => ['controllers', 'point'].includes(k)) && hz === 72 && !ERRORS.total && !R().lig.ghost.visible && !R().diagnostics.visible,
      `${eyes} eyes, ${s.length} controllers, display ${hz} Hz, drawing through ${'textureWidth' in l ? 'a projection layer, as on the headset' : 'a plain layer'}, ${R().INTERACTIVE.length} things to point at; ticked: ${boxes().join(', ')}`];
  };

  // names are right and nothing stands in the way, closed and open
  T.point = async (open = false) => {
    const pool = atoms.filter((a, i) => i % 3 === 0 && !(open && a.leaves)); let tried = 0, right = 0, off = 0; const other = [], keys = new Set();
    for (const side of both) for (const a of pool) {
      if (tried >= 60 * (both.indexOf(side) + 1)) break;
      const from = D.rest(side), at = toRoom(a); if (first(from, at, open) !== a) continue;
      const spot = first.point, idle = side === 'left' ? 'right' : 'left'; D.place(side, from, at); D.place(idle, D.rest(idle), D.rest(idle).add(down()));
      await D.step(1); tried++;
      const h = D.slot(side).hit; if (h) off = Math.max(off, h.point.distanceTo(spot)); if (h?.spec.name === 'receptor' && R().name.visible && R().name.key === a.n + '|') { right++; keys.add(a.n); } else other.push(`${a.n} gave ${h?.spec.name}, ${R().name.key}`);
    }
    await D.step(45); await rest();
    return [tried > 60 && right === tried && off < 0.0005 && (open || box('point')), `${right} of ${tried} atoms named rightly, ${keys.size} different residues; the laser ends at most ${(off * 1000).toFixed(2)} mm from the true spot ${other.slice(0, 3).join('; ')}`];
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
    return [ok && box('note') && name === 'Carazolol|' && lig === 'Carazolol', said.join('; ') + `; carazolol is named and has its note`];
  };

  T.open = async () => {
    const P = R().check, b = P.buttons[0], had = box('button'), said = b.label;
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
    return [!had && box('button') && half > 0 && half < 1 && R().receptor.opened === 1 && R().lig.ghost.visible && b.label !== said && box('note') && got.filter(g => want.includes(g)).length >= 2 && !got.some(g => g.includes('gave')),
      `"${said}" became "${b.label}", crystal pose shown; notes opened: ${got.join(', ')}`];
  };

  T.takeFar = async () => {
    const had = box('grab'), ok = await take('right', false), d = D.world(R().mol).distanceTo(D.world(D.slot('right').controller)), early = box('grab');
    for (let i = 1; i <= 15; i++) { D.place('right', D.rest('right').add(D.V(-0.02 * i, 0.01 * i, 0)), D.rest('right').add(D.V(-0.02 * i, 0.01 * i, -1))); await D.step(); }
    const moved = box('grab'); await D.grip('right', false); await D.step(30); const a = D.world(R().mol); await D.step(60);
    return [ok && !had && !early && moved && Math.abs(d - 0.26) < 0.01 && D.world(R().mol).distanceTo(a) < 1e-6 && Math.abs(size() - S) < 1e-6, `came to ${d.toFixed(2)} m in front of the hand; let go, it stays where it is and does not fall`];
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
    const P = R().check, b = P.buttons[1]; await D.tap('left', 'x-button'); await D.step(3);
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
      const n = hits.filter(Boolean).length; ok &&= n === 4; out.push(`at ${z} m, turned ${turn}: ${n} of 4 buttons in reach`);
    }
    const p = D.toDevice(D.V(0, 1.65, -1.25)), q = D.turnDevice(new (R().THREE).Quaternion()); xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w); await rest();
    return [ok, out.join('; ')];
  };
  T.shut = async () => {
    const P = R().check, b = P.buttons[0]; let i = 0; while (R().head.position.z < -0.3 && i++ < 300) await D.stick('left', 0, 1, 2); await D.stick('left', 0, 0, 2);      // he steps back first
    await D.tap('left', 'x-button'); if (!P.visible) await D.tap('left', 'x-button');
    D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await rest(); await D.step(130); const t = R().receptor.opened, ghost = R().lig.ghost.visible;
    await D.tap('left', 'x-button'); const away = !P.visible, n = await T.point(false); await D.tap('left', 'x-button'); D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await rest(); await D.step(130);
    return [t === 0 && !ghost && away && n[0] && R().receptor.opened === 1, `closed again: ${n[1]}; and open again`];
  };
  T.home = async () => { const P = R().check, b = P.buttons[1]; D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await D.step(80); await rest(); };

  T.zones = async () => {
    await walkTo(-1.15); const M = R().THREE, z = R().witness.zone, p = z.pocket.n; await D.step(90);
    return [z.far.n > 100 && z.pocket.n > p + 60, `frames counted: far ${z.far.n}, close ${z.close.n}, close with the pocket open ${z.pocket.n}`];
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
  const GREEN = '#58d39b', shows = () => {
    const p = R().readout, w = p.canvas.said || []; if (!p.visible) return null;
    const n = w.filter(k => /^\d+\.\d\d$/.test(k.s)), [contacts, of] = w.find(k => / of /.test(k.s)).s.split(' of ').map(Number);
    return { contacts, of, rmsd: +n[0].s, anchor: +n[1].s, green: n[0].c === GREEN, marked: n[1].c !== '#ffffff', text: `${contacts} of ${of}, ${n[0].s}, ${n[1].s}` };
  };
  T.shows = shows;
  const pocket = () => toRoom({ x: mid[0], y: mid[1], z: mid[2] }), held = () => both.some(s => D.slot(s)?.holding === R().mol);
  const look = (at, yaw, pitch) => {                                // put the head somewhere in the room, looking somewhere
    const M = R().THREE, p = D.toDevice(at), q = D.turnDevice(new M.Quaternion().setFromEuler(new M.Euler(pitch, yaw, 0, 'YXZ'))); xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w);
  };
  const letGo = async () => { for (const s of both) if (D.slot(s).holding) await D.grip(s, false); };

  // ---- watched on every frame of the whole run, whatever the test is doing at that moment
  const W = T.watched = { frames: 0, held: 0, on: 0, dark: 0, gone: 0, stray: 0, eaten: 0, turn: 0, both: 0, ray: 0, way: 0, wide: 0, high: 0, texts: 0, draws: 0, times: [], fastest: 0, same: 0, last: '', aside: 0, where: [] };
  const corners = () => { const p = R().readout; p.face.updateWorldMatrix(true, false); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => D.V(x * p.width / 2, y * p.height / 2, 0).applyMatrix4(p.face.matrixWorld)); };
  // does the line from a towards b meet the four-cornered panel? Returns how far along, 1 being b, or null
  function meets(a, b, c) {
    const u = c[1].clone().sub(c[0]), v = c[3].clone().sub(c[0]), n = u.clone().cross(v), d = b.clone().sub(a), k = d.dot(n); if (Math.abs(k) < 1e-12) return null;
    const t = c[0].clone().sub(a).dot(n) / k; if (t <= 0) return null;
    const p = a.clone().addScaledVector(d, t).sub(c[0]), x = p.dot(u) / u.lengthSq(), y = p.dot(v) / v.lengthSq(); return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? t : null;
  }
  function watch() {
    const r = R(), p = r?.readout; if (!p || !lig || !r.renderer.xr.isPresenting) return;
    W.frames++; const now = performance.now(), h = held(), draws = p.canvas.draws || 0;
    W.texts = Math.max(W.texts, [r.check, r.diagnostics, p].filter(k => k.visible).length + r.name.visible + r.note.visible);
    if (h) W.held++; if (h && !p.visible) { W.dark++; if (T.now !== 'ways') W.gone++; if (W.where.length < 5) W.where.push(['dark', T.now, D.world(r.input.slots[0].controller).toArray(), D.world(r.input.slots[1].controller).toArray(), r.head.position.toArray(), r.head.yaw, r.head.pitch]); }
    if (!h && p.visible && !r.state().settled) W.stray++;
    if (r.input.slots.some(s => s.hit?.object === p.object)) W.eaten++;                            // a laser that ends on the readout
    if (draws !== W.draws) {
      const text = (p.canvas.said || []).map(k => k.s + k.c).join('|'); if (draws !== W.draws + 1) W.fastest = 99; W.draws = draws; if (text === W.last) W.same++; W.last = text;
      W.times.push(now); while (now - W.times[0] >= 1000) W.times.shift(); W.fastest = Math.max(W.fastest, W.times.length);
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
  const step = D.step.bind(D); D.step = async (n = 1) => { for (let i = 0; i < n; i++) { await step(1); watch(); } };
  // With mute controllers the page gives the browser 60 ms to announce a grip itself, the first two times, before it goes by the
  // gamepad. A person holds the grip longer than that, so this hand does too. Without it two checks of R2.0 look too early.
  const grip = D.grip; D.grip = async (...a) => { await grip(...a); if (window.SWALLOWED) await D.step(6); };
  const since = async f => { const a = { ...W }; await f(); return k => W[k] - a[k]; };

  // Box 6: beside the stand only two of the three numbers can change, so it must stay open. At the pocket all three do
  T.six = async () => {
    look(D.V(0, 1.65, -0.3), 0, 0); await rest(); const none = !box('numbers'), ok = await take('right', false); await D.step(20); const a = shows(); let two = false;
    for (let i = 1; i <= 30; i++) { D.place('right', D.rest('right').add(D.V(0.004 * i, 0.003 * i, 0)), D.rest('right').add(D.V(0.02 * i, 0.003 * i, -1))); await D.step(); }
    await D.step(13); const b = shows(); two = a.contacts === 0 && b.contacts === 0 && a.rmsd !== b.rmsd && a.anchor !== b.anchor; const early = box('numbers');
    await carry('right', [1.6, -1.2, 1.4], 25); await D.step(13); const c = shows(), late = box('numbers'); await letGo(); await D.step(3);
    return [ok && none && two && !early && c.contacts > 0 && late && !R().readout.visible, `beside the stand ${a.text} became ${b.text}: box 6 ${early ? 'TICKED' : 'open'}; at the pocket ${c.text}: ${late ? 'ticked' : 'OPEN'}`];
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
    if (!R().check.visible) await D.tap('left', 'x-button'); D.place('left', D.rest('left'), D.centre(R().check, R().check.buttons[1])); await D.step(3); if (D.slot('left').hit?.spec.name !== 'device check') { await D.tap('left', 'x-button'); if (!R().check.visible) await D.tap('left', 'x-button'); D.place('left', D.rest('left'), D.centre(R().check, R().check.buttons[1])); await D.step(3); }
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
    const count = () => [r.check, r.diagnostics, r.readout].filter(k => k.visible).length + r.name.visible + r.note.visible;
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

  // One minute of a restless visitor: head and both hands go wherever arms can reach, with carazolol in one hand, the other, or both
  T.ways = async () => {
    const M = R().THREE, out = []; let ok = true, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const hands of [['right'], ['left'], ['right', 'left']]) {
      await letGo(); await rest(); await take(hands[0], true); if (hands[1]) { const at = D.world(R().mol); D.place(hands[1], at.clone().add(D.V(0.1, 0.05, 0.1)), at); await D.step(2); await D.grip(hands[1], true); }
      const w = Array.from({ length: 14 }, () => [0.7 + 2.2 * rnd(), 6.28 * rnd()]), k = (i, t) => 0.5 + 0.5 * Math.sin(w[i][0] * t + w[i][1]), mix = (i, t, a, b) => a + (b - a) * k(i, t), aside = R().log.aside;
      const c = await since(async () => {
        for (let i = 0; i < 1440; i++) {
          const t = i / 72, soft = Math.min(1, t), e = D.V(mix(0, t, -0.4, 0.4), mix(1, t, 1.45, 1.75), mix(2, t * 0.4, -1.4, -0.2)), P = pocket(), yaw = Math.atan2(e.x - P.x, e.z - P.z) + mix(3, t, -0.8, 0.8), pitch = mix(4, t, -0.9, 0.25);
          look(e, yaw, pitch); const f = D.V(-Math.sin(yaw), 0, -Math.cos(yaw)), r = D.V(Math.cos(yaw), 0, -Math.sin(yaw));
          for (const [side, j, n] of [['right', 5, 1], ['left', 9, -1]]) { const p = e.clone().addScaledVector(r, n * mix(j, t, -0.1, 0.55)).addScaledVector(f, mix(j + 1, t, 0.2, 0.62)).add(D.V(0, mix(j + 2, t, -0.65, 0.12), 0)); D.place(side, p, k(j + 3, t) > 0.3 ? P : p.clone().add(f)); }
          await D.step();
        }
      });
      ok &&= c('ray') === 0 && c('way') === 0 && c('eaten') === 0 && c('dark') < 0.03 * c('held'); out.push(`${hands.join(' and ')}: on for ${c('on')} of ${c('held')} frames, in the way in ${c('way')}, a ray stopped in ${c('ray') + c('eaten')}, moved aside ${R().log.aside - aside} times`);
    }
    await letGo(); look(D.V(0, 1.65, -0.95), 0, 0); await rest();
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
    await letGo(); look(D.V(0, 1.65, -0.95), 0, -0.2); await rest(); await take('right', true); await carry('right', shift, turn); await D.step(15);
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

  T.always = async () => {
    const deg = a => (a * 180 / Math.PI).toFixed(0);
    return [W.ray === 0 && W.way === 0 && W.eaten === 0 && W.gone === 0 && W.stray === 0 && W.texts <= 3 && W.fastest <= 6 && W.same === 0 && W.wide < 55 * Math.PI / 180 && W.high < 48 * Math.PI / 180 && W.on > 3000,
      `over all ${W.frames} frames of this run: carazolol in a hand in ${W.held}, the readout hidden in ${W.dark} of them, all with the restless visitor; between a hand and the pocket in ${W.way}, in the path of a ray in ${W.ray + W.eaten}; its corners never beyond ${deg(W.wide)}° to the side and ${deg(W.high)}° up or down, the headset shows 55 and 48; at most ${W.fastest} redraws in one second, ${W.same} of ${W.draws} without a change; at most ${W.texts} texts ${W.where.length ? JSON.stringify(W.where.slice(0, 3)) : ''}`];
  };
})();
