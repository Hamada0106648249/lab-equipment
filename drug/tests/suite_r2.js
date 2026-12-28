// Checks for the page where carazolol goes into the pocket by hand. They move the emulated controllers and headset and
// press buttons. They judge with their own arithmetic, from the coordinates in the files, and never call the page's methods.
(() => {
  const T = window.TR = window.TR || {}, both = ['left', 'right'], R = () => window.R2;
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
  async function carry(side, shift, turn, frames = 45) {
    const M = R().THREE, c = D.slot(side).controller, g = R().mol; c.updateWorldMatrix(true, false); g.updateWorldMatrix(true, false);
    const local = new M.Matrix4().copy(c.matrixWorld).invert().multiply(g.matrixWorld);
    const q = new M.Quaternion().setFromAxisAngle(D.V(0.36, 0.48, 0.8), turn * Math.PI / 180), p = D.V(...mid).add(D.V(...shift));
    const goal = new M.Matrix4().copy(R().receptor.model.matrixWorld).multiply(new M.Matrix4().compose(p, q, D.V(1, 1, 1))).multiply(local.clone().invert());
    const p0 = D.world(c), q0 = c.getWorldQuaternion(new M.Quaternion()), p1 = D.V(), q1 = new M.Quaternion(), s1 = D.V(); goal.decompose(p1, q1, s1);
    for (let i = 1; i <= frames; i++) { const k = i / frames, e = k * k * (3 - 2 * k); pose(side, p0.clone().lerp(p1, e), q0.clone().slerp(q1, e)); await D.step(); }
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
    return [ok && d > LIMIT && d < 4 && !green && Math.abs(after - d) < 0.02 && !box('place'), `let go at ${d.toFixed(2)} Å: white model stays white, carazolol stays at ${after.toFixed(2)} Å, box 6 ${box('place') ? 'TICKED' : 'open'}`];
  };
  T.dock = async () => {
    D.noise = 1; const ok = await take('right', true); await carry('right', [0.7, -0.5, 0.6], 14); const d = T.rmsd(), green = R().state().matched, open = !box('place'); D.noise = 0;
    await D.grip('right', false); await D.step(60); const after = T.rmsd(), q = R().mol.quaternion;
    return [ok && d < LIMIT && d > 0.8 && green && open && after < 0.001 && box('place') && !R().lig.ghost.visible && R().mol.parent === R().receptor.model && Math.abs(q.w) > 0.999999,
      `with a trembling hand, let go at ${d.toFixed(2)} Å: white model was green, it settled to ${after.toFixed(4)} Å from the file, box 6 ticked`];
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
})();
