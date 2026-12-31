// Checks for the change of scale: every check of the membrane at protein size, and then the move itself, the wrist bar, and what
// belongs to his body in metres. They move the emulated controllers and headset and press buttons. They judge with their own
// arithmetic, from the coordinates in the files, and never call the page's methods.
//
// What differs from the suite of R4.0: the visit starts at human size, so the runner goes to protein size first, with the button.
// Boxes 2 to 7 now belong to the change of scale and to carazolol, so the old checks no longer look for a box of the lipid, of the
// note or of the pocket. What they look for besides that is the same. The button of the pocket is found by its name.
(() => {
  const T = window.TR = window.TR || {}, both = ['left', 'right'], R = () => window.R5;
  const box = key => !!R().check.done.get(key), boxes = () => R().check.boxes.filter(b => b.done).map(b => b.key);
  const press = async side => { await D.trigger(side, true); await D.trigger(side, false); };
  const down = () => D.V(0, -1, 0.2), rest = async () => { for (const s of both) D.place(s, D.rest(s), D.rest(s).add(down())); await D.step(3); };
  const S = 0.030, SIDE = 160 * Math.PI / 180, PLANE = 1.5, LIMIT = 2.0;       // written here a second time on purpose

  // ---- the files, read again by the test
  let atoms = null, lig = null, mid = null, kit = null, pocketFile = null;
  T.load = async (pdb, cau, lipid, json) => {
    kit = JSON.parse(lipid); pocketFile = JSON.parse(json);
    const RAD = { C: 1.70, N: 1.55, O: 1.52, S: 1.80 }, read = l => ({ x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), r: RAD[l.slice(76, 78).trim()] });
    lig = cau.split('\n').filter(l => l.startsWith('HETATM')).map(read);
    mid = ['x', 'y', 'z'].map(k => lig.reduce((s, a) => s + a[k], 0) / lig.length);
    const fx = Math.cos(SIDE), fy = Math.sin(SIDE);
    atoms = pdb.split('\n').filter(l => l.startsWith('ATOM  ') && ' A'.includes(l[16])).map(l => ({ ...read(l), n: l[17] + l.slice(18, 20).toLowerCase() + (+l.slice(22, 26) - 1000) }));
    for (const a of atoms) a.leaves = (a.x - 3.08) * fx + (a.y - 3.61) * fy > PLANE;                          // the pocket centre in pocket.json
    return `${atoms.length} atoms, ${atoms.filter(a => a.leaves).length} of them leave, ligand ${lig.length} atoms`;
  };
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
    const had = box('grab'), ok = await take('right', false), d = D.world(R().mol).distanceTo(D.world(D.slot('right').controller)), early = box('grab');
    for (let i = 1; i <= 15; i++) { D.place('right', D.rest('right').add(D.V(-0.02 * i, 0.01 * i, 0)), D.rest('right').add(D.V(-0.02 * i, 0.01 * i, -1))); await D.step(); }
    const moved = box('grab'), carried = D.world(R().mol).distanceTo(D.V(R().STAND.x, R().STAND.top + 0.1, R().STAND.z)); await D.grip('right', false); await D.step(30); const a = D.world(R().mol); await D.step(60);
    return [ok && early === had && moved && carried > 0.25 && Math.abs(d - 0.26) < 0.01 && D.world(R().mol).distanceTo(a) < 1e-6 && Math.abs(size() - S) < 1e-6, `came to ${d.toFixed(2)} m in front of the hand; box 6 ${early ? 'was ticked before' : 'was open until it was carried'}; let go, it stays where it is and does not fall`];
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
    const P = R().check, b = P.buttons.find(k => k.id === 'back'); await D.tap('left', 'x-button'); await D.step(3);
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
      const n = hits.filter(Boolean).length; ok &&= n === 8; out.push(`at ${z} m, turned ${turn}: ${n} of 8 buttons in reach`);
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
  T.home = async () => { const P = R().check, b = P.buttons.find(k => k.id === 'back'); D.place('right', D.rest('right'), D.centre(P, b)); await D.step(2); await press('right'); await D.step(80); await rest(); };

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
  const W = T.watched = { frames: 0, held: 0, on: 0, dark: 0, gone: 0, stray: 0, eaten: 0, turn: 0, both: 0, ray: 0, way: 0, wide: 0, high: 0, texts: 0, draws: 0, rides: 0, askew: 0, told: 0, numbers: 0, lineOn: 0, lineWay: 0, lineRay: 0, times: [], fastest: 0, same: 0, last: '', aside: 0, marks: 0, twice: 0, where: [] };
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
    W.texts = Math.max(W.texts, texts().length); watchScale();
    if (r.height.visible && !r.note.visible) W.marks++;
    if (r.lipid.group.visible !== (r.sheet.material.uniforms.uGone.value >= 0) || r.lipid.group.visible !== !!r.lipid.from) W.twice++;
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

  // The page notes for the report whether all three numbers changed. Beside the stand only two of them can. At the pocket all three do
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
    if (!R().check.visible) await D.tap('left', 'x-button'); D.place('left', D.rest('left'), D.centre(R().check, R().check.buttons.find(k => k.id === 'back'))); await D.step(3); if (D.slot('left').hit?.spec.name !== 'device check') { await D.tap('left', 'x-button'); if (!R().check.visible) await D.tap('left', 'x-button'); D.place('left', D.rest('left'), D.centre(R().check, R().check.buttons.find(k => k.id === 'back'))); await D.step(3); }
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
    await noPanels(); await panel(); const P = R().check, b = P.buttons.find(k => k.id === 'back');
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
    const out = [], parts = new Set(), other = []; let tried = 0, right = 0, off = 0, far = 0, farRight = 0, left = 99, most = -99; await noPanels(); const had = box('point');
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
    const a = seenAtom(D.rest('left'), -0.9, 1.5); await aim('left', a.at); await D.step(50); const ticked = box('point'); await panel();
    return [tried > 220 && right === tried && off < 0.0005 && far > 15 && farRight === far && parts.size === 4 && ticked, `${right} of ${tried} points named rightly between ${left.toFixed(1)} and ${most.toFixed(1)} m along the sheet, from 6 places; the laser ends at most ${(off * 1000).toFixed(2)} mm from the true spot; ${farRight} of ${far} points further than 3.4 m off, by their height; box 4 ${had ? 'was ticked before' : 'was open'}, now ${ticked ? 'ticked' : 'OPEN'} ${other.slice(0, 3).join('; ')}`];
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
    const out = [], r = R(); let ok = true; const had = box('grab'), stands = await drugHome(); await noPanels();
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
    await panel(); return [ok && stands && box('grab') === had, out.join('; ') + `; box 6 is for carazolol, and ${box('grab') === had ? 'no lipid has ticked it' : 'A LIPID HAS TICKED IT'}`];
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

  // Box 8: real frames, and only next to the membrane with the membrane in view
  T.frames = async () => quietly(async () => {
    const w = R().witness, hz = CLOCK.hz, log = []; let ok = true; const open = () => !box('frames'), told = t => log.push(`${t}: ${open() ? 'open' : 'TICKED'}, ${w.held.toFixed(1)} s`);
    if (!open()) return [false, 'ticked before the test began'];
    CLOCK.hz = 72; await stand(0, 1.65, 0); await D.step(72 * 13); ok &&= open() && w.held === 0; told('72 fps for 13 s in the middle of the room');
    await stand(0.9, 1.65, -1.2, Math.PI); await D.step(72 * 13); ok &&= open() && w.held === 0; told('next to it but looking away for 13 s');
    await stand(0.9, 1.65, -1.2); CLOCK.hz = 36; await D.step(36 * 14); ok &&= open(); told('next to it at 36 fps for 14 s');
    CLOCK.hz = 72; await D.step(72 * 8); ok &&= open() && w.held > 6; told('72 fps for 8 s'); CLOCK.hz = 60; await D.step(60); CLOCK.hz = 72; await D.step(36); ok &&= open() && w.held < 1.5; told('one second at 60');
    let n = 0; while (open() && n < 72 * 14) { await D.step(1); n++; } ok &&= n > 72 * 9 && n < 72 * 12; log.push(`ticked after ${(n / 72).toFixed(1)} s more at 72`); CLOCK.hz = hz; return [ok, log.join('; ')];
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
    return [W.marks === 0 && W.twice === 0 && W.ray === 0 && W.way === 0 && W.eaten === 0 && W.gone === 0 && W.stray === 0 && W.numbers === 0 && W.askew === 0 && W.told > 60 && W.lineWay === 0 && W.lineRay === 0 && W.texts <= 3 && W.fastest <= 6 && W.same === 0 && W.wide < 55 * Math.PI / 180 && W.high < 48 * Math.PI / 180 && W.on > 3000,
      `over all ${W.frames} frames of this run: carazolol in a hand in ${W.held}, the readout hidden in ${W.dark} of them, all with the restless visitor; between a hand and the pocket in ${W.way}, in the path of a ray in ${W.ray + W.eaten}; its corners never beyond ${deg(W.wide)}° to the side and ${deg(W.high)}° up or down, the headset shows 55 and 48; at most ${W.fastest} redraws in one second, ${W.same} of ${W.draws} without a change; at most ${W.texts} texts; the height lines without their note in ${W.marks}; a lipid drawn twice or not at all in ${W.twice}; ${W.rides} moves, his height or his turn changed by one of them in ${W.askew} frames; the wrist bar was read in ${W.told} frames and was wrong in ${W.numbers}; the narration on the way from his eyes or a hand to the pocket in ${W.lineWay + W.lineRay} of ${W.lineOn} frames after a move ${W.where.length ? JSON.stringify(W.where.slice(0, 3)) : ''}`];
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
    const open = r.receptor.isOpen, was = D.world(r.mol); for (const id of ['open', 'height', 'back']) { const b = r.check.all.find(k => k.id === id); await aim('right', D.centre(r.check, b)); await D.step(2); await press('right'); } say(r.receptor.isOpen === open && !r.height.visible && D.world(r.mol).distanceTo(was) < 1e-9, 'the buttons for the molecules do nothing here');
    for (const side of both) { const from = D.V(r.STAND.x, r.STAND.top + 0.1, r.STAND.z); D.place(side, from, from.clone().add(D.V(0, 1, 0.1))); await D.step(2); await D.grip(side, true); if (D.slot(side).holding) ok = false; await D.grip(side, false); await rest(); } say(true, 'the grip finds nothing over the empty stand');
    let i = 0; while (r.head.position.z > -3 && i++ < 200) await D.stick('left', 0, -1, 2); await D.stick('left', 0, 0, 2); say(r.head.position.z <= -3, 'the stick carries him over the marker and past it'); while (r.head.position.z < 0 && i++ < 500) await D.stick('left', 0, 1, 1); await D.stick('left', 0, 0, 2);
    say(!box('move') && !box('point') && !box('grab') && !box('travel'), 'and no box of protein size has ticked'); xr.position.set(...p0); xr.quaternion.set(...q0); await rest();
    return [ok, out.join('; ')];
  };

  // The number on the wrist, at the size he is at now, for three heights of his eyes, both sides of the wrist and three ways of holding the arm
  T.wrist = async () => quietly(async () => {
    const r = R(), out = [], had = box('wrist'); let ok = true, letters = 0; const M = r.THREE, per = perAngstrom(), high = r.rig.position.y > 0 ? 1.7 : 1.83;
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
    return [ok && none && on && away && off2 && letters === 10 && many <= 3 && box('wrist') && !had === (T.now === 'wristSmall'), `${out.join('; ')}; no words when it is turned away or he looks elsewhere; ${letters} of 10 digits are drawn as they should be; box 2 ${box('wrist') ? 'ticked' : 'OPEN'}`];
  });
  T.wristSmall = T.wrist; T.wristBig = T.wrist;

  // The first move down, frame by frame, with his wrist before his eyes
  T.down = async () => {
    const r = R(), out = [], q0 = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w]; const e = r.head.position.clone(); look(e, 0, -0.45); await D.step(2); wristUp(1, [-1, -0.35, 0.15], [-0.12, -0.12, -0.36]); await D.step(14); const had = box('travel'), before = eyesUp();
    const f = await ride(['right']); if (!f.F) return [false, f.why]; let off = 0; for (const a of atoms) off = Math.max(off, toRoom(a).distanceTo(placeOf(a))); for (const a of lig) off = Math.max(off, toRoom(a).distanceTo(placeOf(a)));
    const read = f.F.filter(k => k.bar), wrong = read.filter(k => k.bar !== written(k.nm) + ' nm').length, kinds = new Set(read.map(k => k.bar)).size, num = read.map(k => +k.bar.replace(/[, nm]/g, '')), falls = num.every((v, i) => !i || v <= num[i - 1]);
    const grown = f.F.findIndex(k => k.per > 3e-4 * S), seen = (f.F.at(-1).now - f.F[grown].now) / 1000; xr.quaternion.set(...q0); await rest();
    return [fine(f) && f.per === f.F.at(-1).per && right6(f.per, S) && off < 0.001 && !had && box('travel') && read.length > 170 && wrong === 0 && kinds > 60 && falls && num[0] === +written(inNm(before, TRUE_SIZE)).replace(/,/g, '') && num.at(-1) === +written(before / S / 10) && f.said === 'The molecular world is magnified 300 million times.' && !/shrink|smaller/i.test(f.said) && Math.hypot(f.x, f.z) < 1e-9,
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
    const r = R(), out = []; let ok = true; const had = box('again');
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
        const spot = first.point.clone().sub(FOOT()).applyAxisAngle(Y(), turn).add(FOOT()), way = spot.clone().sub(from), mol5 = D.world(r.mol), past = from.clone().addScaledVector(way, Math.max(0, Math.min(1, mol5.clone().sub(from).dot(way) / way.lengthSq()))); if (past.distanceTo(mol5) < 0.25) continue; const h = await aim(hand, spot, from), want = a.n ? a.n + '|' : NAMES[a.part] + '|'; await D.step(1); tried++; if (r.name.visible && r.name.key === want && h.point.distanceTo(spot) < 0.001) right++; else other.push(`${want} gave ${h?.spec.name} ${r.name.key}`); }
      must(tried >= 12 && right === tried, `${right} of ${tried} names ${other.slice(0, 2).join(', ')}`);
      // carazolol waits over the stand, comes, and goes home with the button
      const m = D.world(r.mol), st = r.stand.getWorldPosition(D.V()); must(Math.hypot(m.x - st.x, m.z - st.z) < 0.001 && Math.abs(m.y - 1) < 0.001 && Math.abs(st.y) < 1e-6, 'the stand is not under carazolol'); look(h1, Math.atan2(h1.x - m.x, h1.z - m.z), -0.4); await rest(); const took = await takeAtom('right'); await letGo(); const pushed = await push('back'); await D.step(80); must(took && pushed && D.world(r.mol).distanceTo(m) < 0.001, `carazolol ${took ? 'came' : 'DID NOT COME'} and ${pushed ? 'did not go home' : 'the button was not found'}`);
      // the stick stops before the sheet here as well, and walks as fast
      look(h1, turn, 0); await rest(); const w0 = r.head.position.clone(); await D.stick('left', 0, 1, 20); const back = r.head.position.distanceTo(w0); let k = 0; while (k++ < 260) await D.stick('left', 0, -1, 1); await D.stick('left', 0, 0, 2); const wall = unturned(r.head.position, turn).z - cutZ(); must(r.witness.near, 'box 8 does not know that he stands next to the membrane'); must(Math.abs(wall - 0.3) < 0.02 && back > 0.38 && back < 0.44, `the stick stops ${wall.toFixed(2)} m from the cut, 20 frames back were ${back.toFixed(2)} m`);
      T.blind(false); const place = await T.place(); T.blind(true); must(place[0], place[1]); await rest();
      ok &&= !bad.length; out.push(`${name}: ${f.seconds.toFixed(2)} s, ${slid > 0.001 ? `moved back ${slid.toFixed(2)} m` : 'he stays where he is'}, the world ${Math.abs(turn) < 1e-9 ? 'stands as in R4.0' : `comes up turned by ${(turn * 57.3).toFixed(0)}° towards him`}, nearest atom ${near.toFixed(2)} m, ${right} of ${tried} names right${bad.length ? ' WRONG: ' + bad.join(', ') : ''}`);
    }
    await goTo('human'); await goTo('protein'); const plain = Math.abs(turnNow()) < 1e-9 && r.stand.position.distanceTo(D.V(r.STAND.x, 0, r.STAND.z)) < 1e-9; if (!plain) out.push('WRONG: from the middle it does not stand as in R4.0 again');
    return [ok && plain && box('again'), out.join('; ') + `; box 7 ${had ? 'was ticked before' : 'is ticked now'}`];
  });

  // What happens to what he holds, to an open note, to the ticks and to the numbers
  T.holding = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }, over = D.V(r.STAND.x, r.STAND.top + 0.1, r.STAND.z), ticks = () => boxes().join();
    await goTo('protein'); await letGo(); await push('back'); await D.step(80); const t0 = ticks();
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
    await push('back'); await D.step(80); const isOpen = r.receptor.isOpen; say(isOpen && r.receptor.opened === 1, 'the pocket is as open as it was'); say(t0.split(',').every(k => boxes().includes(k)), `every tick of the device check is still there, ${boxes().length} of 8`);
    return [ok, out.join('; ')];
  });

  // While a move is on, the hands do nothing: no second move, no grip, no panel, no walking, no name
  T.hands = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; await goTo('protein'); await push('back'); await D.step(80); look(D.V(0.35, 1.65, -0.2), -0.4, -0.3); await rest();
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
    const r = R(), out = []; let ok = true; const say = (good, text) => { ok &&= !!good; out.push(good ? text : `WRONG: ${text}`); }; await goTo('protein'); await push('back'); await D.step(80); await noPanels(); await panel(); await D.tap('left', 'y-button'); look(D.V(0, 1.65, 0), 0, -0.35); await rest(); await take('right', false); await D.step(5); const a = texts();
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
  // He leaves VR on the way, and comes back
  T.halfway = async () => { await goTo('protein'); await push('travel'); await D.until(() => R().travel.t > 0.5, 300); return R().travel.moving; };
  T.afterHalf = async () => { const r = R(); const ok = r.travel.here('human') && !r.travel.moving && right6(perAngstrom(), TRUE_SIZE) && !seenNow(r.molecules) && seenNow(r.marker.ring) && !seenNow(r.tunnel.object) && !seenNow(r.line.object); await rest(); const f = await ride(); return [ok && fine(f) && right6(f.per, S), `he left VR in the middle of a move and came back: ${ok ? 'he starts at human size, nothing of the move is left over' : 'SOMETHING IS LEFT OVER'}, and the next move takes ${f.seconds.toFixed(2)} s`]; };
  T.descend = async () => { await rest(); const f = await ride(); await rest(); return f.pressed && right6(f.per, S); };
})();
