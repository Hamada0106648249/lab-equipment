// Checks for the signal. Loaded after the suites of R6.0 and R7.0, whose 87 checks all go on running on this page.
// These add adrenaline, the change of shape, the cascade and the blocked run. They move the emulated controllers and headset and
// press buttons. What they look at is what the graphics chip is given: the places of the atoms in both shapes, the one number
// that says how far the drawing has gone between them, the matrix of every drawn body. They put these together by themselves,
// the way the shader does, and judge them against the files with their own arithmetic. They never call a method of the page.
(() => {
  const T = window.TR = window.TR || {}, both = ['left', 'right'], R = () => window.R9, S = 0.030;
  const V = (...a) => new (R().THREE.Vector3)(...a), mm = x => (x * 1000).toFixed(3);
  const box = key => !!R().check.done.get(key), press = async side => { await D.trigger(side, true); await D.trigger(side, false); };
  const down = () => V(0, -1, 0.2), rest = async () => { for (const s of both) D.place(s, D.rest(s), D.rest(s).add(down())); await D.step(3); };
  const look = (at, yaw, pitch) => { const M = R().THREE, p = D.toDevice(at), q = D.turnDevice(new M.Quaternion().setFromEuler(new M.Euler(pitch, yaw, 0, 'YXZ'))); xr.position.set(p.x, p.y, p.z); xr.quaternion.set(q.x, q.y, q.z, q.w); };
  const stand = async (x, y, z, yaw = 0, pitch = -0.1) => { look(V(x, y, z), yaw, pitch); await rest(); };
  // the head goes elsewhere for a check, and back afterwards; what the hands hold is let go
  const quietly = async f => { const p = [xr.position.x, xr.position.y, xr.position.z], q = [xr.quaternion.x, xr.quaternion.y, xr.quaternion.z, xr.quaternion.w]; try { return await f(); } finally { for (const s of both) if (D.slot(s)?.holding) await D.grip(s, false); xr.position.set(...p); xr.quaternion.set(...q); await rest(); } };
  { const was = T.blind; T.blind = on => { window.DARK = !!on; was(on); }; }      // and the empty pictures are not copied either

  // ================ the files, read by the test from the disk ================
  const F = {};
  T.load9 = ({ free, docked, pdb, active, pocket }) => {
    const read = l => ({ name: l.slice(12, 16).trim(), resn: l.slice(17, 20).trim(), resi: +l.slice(22, 26), x: +l.slice(30, 38), y: +l.slice(38, 46), z: +l.slice(46, 54), e: l.slice(76, 78).trim() });
    const lines = t => t.split('\n').filter(l => /^(ATOM|HETATM)/.test(l)).map(read);
    F.free = lines(free); F.docked = lines(docked); F.receptor = lines(pdb.split('\n').filter(l => l.startsWith('ATOM')).join('\n')); F.active = JSON.parse(active); F.pocket = JSON.parse(pocket);
    for (const a of F.receptor) a.resi -= F.pocket.offset; F.names = new Map(F.receptor.map(a => [a.resi, a.resn[0] + a.resn.slice(1).toLowerCase() + a.resi]));
    F.second = F.receptor.map(a => [a.x, a.y, a.z]); F.active.atoms.forEach((i, k) => { for (let j = 0; j < 3; j++) F.second[i][j] += F.active.shift[k * 3 + j] / 1000; });
    return `${F.docked.length} atoms of adrenaline, ${F.active.atoms.length} of ${F.receptor.length} atoms of the receptor have a second place`;
  };
  const inFile = (r, n) => F.receptor.findIndex(a => a.resi === r && a.name === n);

  // ================ what the graphics chip is given ================
  // where atom i is drawn, in angstrom in the frame of its own mesh, and in the room
  const local = (mesh, i) => { const g = mesh.geometry, a = g.getAttribute('iPos'), b = g.getAttribute('iTo'), t = b ? mesh.material.uniforms.uShape.value : 0, k = 1 - t; return V(a.getX(i) * k + (b ? b.getX(i) * t : 0), a.getY(i) * k + (b ? b.getY(i) * t : 0), a.getZ(i) * k + (b ? b.getZ(i) * t : 0)); };
  const room = (mesh, v) => { mesh.updateWorldMatrix(true, false); return v.applyMatrix4(mesh.matrixWorld); };
  // which place in the drawing belongs to which line of the file: by its place in the first shape
  let index = null; const where = () => { if (index) return index; const a = R().receptor.mesh.geometry.getAttribute('iPos'), key = (x, y, z) => [x, y, z].map(v => Math.fround(v)).join(), m = new Map(); for (let i = 0; i < a.count; i++) m.set(key(a.getX(i), a.getY(i), a.getZ(i)), i); return index = F.receptor.map(k => m.get(key(k.x, k.y, k.z))); };
  const receptorAtom = (r, n) => room(R().receptor.mesh, local(R().receptor.mesh, where()[inFile(r, n)]));
  const balls = () => R().adrenaline.body.children[0], sticks = () => R().adrenaline.body.children[1];
  const mine = () => F.docked.map((_, i) => room(balls(), local(balls(), i)));      // adrenaline, atom for atom, in the room
  const pose = () => F.docked.map(a => R().receptor.model.localToWorld(V(a.x, a.y, a.z)));
  const furthest = (A, B) => A.reduce((m, p, i) => Math.max(m, p.distanceTo(B[i])), 0);
  const offPose = () => furthest(mine(), pose());
  const U = () => R().receptor.mesh.material.uniforms, C = () => R().cascade.body.material.uniforms;
  const shape = () => U().uShape.value;
  // is this atom of the file drawn now? By the rule of R2.0 for the open pocket, and the part under the level that comes back for a run
  const FX = Math.cos(160 * Math.PI / 180), FY = Math.sin(160 * Math.PI / 180);
  const isFront = a => (a.x - F.pocket.pocket.centre[0]) * FX + (a.y - F.pocket.pocket.centre[1]) * FY > 1.5;
  const isDrawn = a => !isFront(a) || U().uOpen.value < 0.5 || (a.z < F.active.level && U().uLower.value > 0.5);
  const RAD = { C: 1.70, N: 1.55, O: 1.52, S: 1.80 };
  // the drawn bodies of the cascade: the corners of each, by its own matrix, in the room
  let skins = null; const bodies = () => { if (skins) return skins; const g = R().cascade.body.geometry, p = g.getAttribute('position'), b = g.getAttribute('aBody'), ix = g.index.array, n = C().uBody.value.length; skins = Array.from({ length: n }, () => ({ corners: [], faces: [] })); const at = new Map(); for (let i = 0; i < p.count; i++) { const k = b.getX(i); if (k < n) { at.set(i, skins[k].corners.length); skins[k].corners.push(V().fromBufferAttribute(p, i)); } } for (let i = 0; i < ix.length; i += 3) { const k = b.getX(ix[i]); if (k < n) skins[k].faces.push([at.get(ix[i]), at.get(ix[i + 1]), at.get(ix[i + 2])]); } for (const s of skins) s.reach = Math.max(...s.corners.map(c => c.length())); return skins; };
  const NAMES = ['alpha', 'beta', 'cyclase', 'holder', 'workerA', 'workerB', 'heart'], HEART = 6, TITLES = ['G protein', 'G protein', 'Adenylyl cyclase', 'Protein kinase A', 'Protein kinase A', 'Protein kinase A', 'Heart rate and force'];
  const bodyMatrix = n => { const o = R().cascade.object; o.updateWorldMatrix(true, false); return new (R().THREE.Matrix4)().multiplyMatrices(o.matrixWorld, C().uBody.value[n]); };
  const middleOf = n => V().applyMatrix4(bodyMatrix(n)), lit = n => C().uLook.value[n].x;
  const squeezed = p => { const t = Math.min(1, Math.max(0, (p.y + 0.01) / 0.11)), w = C().uBeat.value * (1 - t * t * (3 - 2 * t)); return V(p.x * (1 - 0.22 * w), p.y + (0.06 - p.y) * 0.13 * w, p.z * (1 - 0.22 * w)); };
  const dots = () => { const o = R().cascade.object; o.updateWorldMatrix(true, false); return C().uDot.value.filter(d => d.w > 0.004).map(d => ({ at: V(d.x, d.y, d.z).applyMatrix4(o.matrixWorld), r: d.w * o.matrixWorld.getMaxScaleOnAxis() })); };
  // how far along a line from `from` the skin of a body is first met, in metres
  function meetBody(n, from, dir) {
    const M = bodyMatrix(n), I = M.clone().invert(), s = bodies()[n], o = from.clone().applyMatrix4(I), far = from.clone().add(dir).applyMatrix4(I).sub(o), long = far.length(), d = far.divideScalar(long);
    if (V().crossVectors(o, d).length() > s.reach) return Infinity;
    const at = n === HEART ? s.corners.map(squeezed) : s.corners; let least = Infinity; const e1 = V(), e2 = V(), h = V(), q = V(), w = V();
    for (const [i, j, k] of s.faces) { e1.subVectors(at[j], at[i]); e2.subVectors(at[k], at[i]); h.crossVectors(d, e2); const a = e1.dot(h); if (Math.abs(a) < 1e-14) continue; w.subVectors(o, at[i]); const u = w.dot(h) / a; if (u < 0 || u > 1) continue; q.crossVectors(w, e1); const v = d.dot(q) / a; if (v < 0 || u + v > 1) continue; const t = e2.dot(q) / a; if (t > 1e-6 && t < least) least = t; }
    return least / long;
  }
  const meetAny = (from, dir) => { let best = Infinity, who = null; NAMES.forEach((_, n) => { const t = meetBody(n, from, dir); if (t < best) { best = t; who = n; } }); for (const { at, r } of dots()) { const o = V().subVectors(at, from), t = o.dot(dir), off = o.lengthSq() - t * t; if (t > 0 && off < r * r && t - Math.sqrt(r * r - off) < best) { best = t - Math.sqrt(r * r - off); who = 'camp'; } } const tr = R().cascade.trace; tr.updateWorldMatrix(true, false); const I = tr.matrixWorld.clone().invert(), o = from.clone().applyMatrix4(I), e = from.clone().add(dir).applyMatrix4(I).sub(o), t = -o.z / e.z; if (t > 0 && t < best && Math.abs(o.x + e.x * t) < tr.geometry.parameters.width / 2 && Math.abs(o.y + e.y * t) < tr.geometry.parameters.height / 2) { best = t; who = 'trace'; } return { t: best, who }; };
  const meetReceptor = (from, dir) => { const mesh = R().receptor.mesh, ix = where(); let near = Infinity; F.receptor.forEach((a, j) => { if (!isDrawn(a)) return; const o = room(mesh, local(mesh, ix[j])).sub(from), s = o.dot(dir), r = RAD[a.e] * S, q = o.lengthSq() - s * s; if (s > 0 && q < r * r) near = Math.min(near, s - Math.sqrt(r * r - q)); }); return near; };
  // for the checks of the pages before: does one of the new things stand between the hand and what they point at?
  T.inFront = (from, at) => { if (!R().molecules.visible) return false; const d = at.clone().sub(from), long = d.length(); d.divideScalar(long); if (meetAny(from, d).t < long - 1e-4) return true; for (const p of mine()) { const o = V().subVectors(p, from), t = o.dot(d); if (t > 0 && t < long && Math.sqrt(Math.max(0, o.lengthSq() - t * t)) < 1.7 * 0.8 * S) return true; } return false; };

  // ================ one frame on the tape ================
  const texts = () => { const r = R(), on = o => { for (let k = o; k; k = k.parent) if (!k.visible) return false; return true; }; return [r.wrist.words, r.line.object, r.readout.object, r.check.object, r.note.mesh, r.diagnostics.object, r.name.mesh].filter(o => o && on(o)).length; };
  // and is there any other writing in the room? Every thing that is drawn with a canvas on it, against the list of those that are known
  const strange = () => { const r = R(), known = new Set(), M = r.THREE; for (const o of [r.wrist.plate.parent, r.wrist.words, r.line.object, r.readout.object, r.check.object, r.note.mesh, r.diagnostics.object, r.name.mesh, r.board.object, r.room.floor]) o?.traverse(k => known.add(k)); let n = 0;
    const look = o => { if (!o.visible) return; for (const m of o.material ? [].concat(o.material) : []) { const t = m.map || Object.values(m.uniforms || {}).map(u => u.value).find(v => v?.isCanvasTexture); if (t?.isCanvasTexture && !known.has(o)) n++; } if (o.isSprite) n++; o.children.forEach(look); }; look(r.scene || r.world.parent); return n; };
  const frame = () => ({ now: CLOCK.now, boxes: ['binds', 'signal', 'blocked'].map(box), strange: strange(), shape: shape(), low: U().uLower.value, open: U().uOpen.value, mark: U().uMark.value, off: offPose(), at: NAMES.map((_, n) => middleOf(n)), lit: NAMES.map((_, n) => lit(n)), dots: dots().length, beat: C().uBeat.value, texts: texts(), said: R().line.visible ? R().line.text : '', version: R().receptor.mesh.geometry.getAttribute('iPos').version + R().receptor.mesh.geometry.getAttribute('iTo').version, state: R().course.state });
  // frame after frame until something is so, all on the tape
  async function tape(until, max = 4000, each = null) { const out = [frame()]; for (let i = 0; i < max && !until(out.at(-1), out); i++) { await D.step(); out.push(frame()); each?.(out.at(-1)); } return out; }
  const atRest = f => f.state === 'rest' && f.shape === 0 && !f.dots;
  const letIn = async () => (await T.press('run')) && R().course.state !== 'rest';
  const settle = async () => { await D.until(() => R().course.state === 'rest' && !R().course.again, 4000); };
  const clean = async () => { if (!R().travel.here('protein')) await T.descend(); if (R().course.state !== 'rest' || R().receptor.isOpen || R().drugs.some(d => d.out)) { await T.press('reset'); await settle(); await D.step(200); } };
  // the run at its end, now. And no note left open by the check before
  const atEnd = async () => { if (R().course.state !== 'done') { await clean(); await stand(0, 1.65, 0, 0, -0.15); await letIn(); await tape(f => f.state === 'done'); } };
  const shut = async () => { if (!R().note.visible) return; D.place('right', D.rest('right'), D.rest('right').add(V(0, 1, 0.4))); await D.step(3); await press('right'); await rest(); };
  const PLACES = {};                                              // where every body of the cascade stands at rest, the first time it was looked at
  const atHome = () => Math.max(...NAMES.map((_, n) => middleOf(n).distanceTo(PLACES[n])));

  // ================ adrenaline waits, is named and has a note ================
  T.adrenalineNamed = async () => quietly(async () => {
    await clean(); await stand(0, 1.65, 0); NAMES.forEach((_, n) => { PLACES[n] = middleOf(n); });
    const A = mine(), d = F.free.map((a, i) => F.free.map((b, j) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z))); let form = 0;
    // the free form: the same distances between its atoms as in adrenaline.pdb. Which atom is which, by the element and the bonds
    const SAME = { C1: 'C1', N1: 'N2', C2: 'C3', C3: 'C4', O1: 'O13', C4: 'C5', C9: 'C6', C8: 'C7', O3: 'O12', C7: 'C8', O2: 'O11', C6: 'C9', C5: 'C10' }, to = F.free.map(a => F.docked.findIndex(b => b.name === SAME[a.name]));
    F.free.forEach((a, i) => F.free.forEach((b, j) => { form = Math.max(form, Math.abs(A[to[i]].distanceTo(A[to[j]]) / S - d[i][j])); }));
    const clear = !box('named'); let right = 0, tried = 0, off = 0; const other = [];
    for (const side of both) for (const p of A) {
      const from = D.rest(side), dir = p.clone().sub(from).normalize(); let near = Infinity, who = -1;      // the atom that this line meets first, as large as it is to a ray
      A.forEach((c, i) => { const o = V().subVectors(c, from), t = o.dot(dir), r = RAD[F.docked[i].e] * 0.8 * 0.3 / 0.3 * S, q = o.lengthSq() - t * t; if (q < r * r && t - Math.sqrt(r * r - q) < near) { near = t - Math.sqrt(r * r - q); who = i; } });
      D.place(side, from, p); const idle = side === 'left' ? 'right' : 'left'; D.place(idle, D.rest(idle), D.rest(idle).add(down())); await D.step(1); tried++;
      const h = D.slot(side).hit; if (h?.object === R().adrenaline.group) off = Math.max(off, Math.abs(h.distance - near));
      if (h?.object === R().adrenaline.group && R().name.visible && R().name.key === 'Adrenaline|') right++; else other.push(`${F.docked[who]?.name}: ${h?.spec.name}, ${R().name.key}`);
    }
    await rest(); const quick = clear && box('named'); D.place('right', D.rest('right'), A[4]); await D.step(60); const ticked = box('named'); await rest(); await D.step(3); const gone = !R().name.visible;
    return [form < 1e-3 && right === tried && off < 5e-4 && !quick && ticked && gone, `it waits outside the cell ${(A[4].y - R().cascade.object.localToWorld(V(0, 0, 0)).y).toFixed(2)} m over the floor, in the form of adrenaline.pdb to ${form.toFixed(5)} Å; ${right} of ${tried} times named rightly from both hands, and the laser ends at most ${mm(off)} mm from its surface ${other.slice(0, 3).join('; ')}; box 2 ${quick ? 'TICKED TOO SOON' : 'open while the ray only passes'} and ${ticked ? 'ticked once it had stayed' : 'OPEN'}; the name ${gone ? 'goes with the ray' : 'STAYS'}`];
  });
  T.adrenalineNote = async () => quietly(async () => {
    await stand(0, 1.65, 0); const had = box('note'); D.place('right', D.rest('right'), mine()[4]); await D.step(4); await press('right'); const open = R().note.visible, words = R().note.key, quick = !had && box('note'); await D.step(60); const ticked = box('note'), still = R().note.visible, one = !R().name.visible;
    D.place('right', D.rest('right'), D.rest('right').add(V(0, 1, -0.2))); await D.step(3); await press('right'); const shut = !R().note.visible; await rest();
    return [open && still && /^Adrenaline\|The body.s own hormone/.test(words) && !quick && ticked && one && shut, `"${words}"; box 3 ${quick ? 'TICKED AT ONCE' : 'waits'} and ${ticked ? 'ticked while the note stood there' : 'OPEN'}; no name beside the note: ${one}; a pull elsewhere closes it: ${shut}`];
  });

  // ================ one whole run, every frame of it on the tape ================
  let RUN = null, WAY = null;
  async function whole() {
    if (RUN) return RUN;
    await clean(); await stand(0, 1.65, 0, 0, -0.15); const atoms = F.receptor.map((a, i) => ({ a, i })), had = [box('binds'), box('signal')], pressed = await letIn(); let near = Infinity, last = null;
    const visible = () => atoms.filter(({ a }) => !isFront(a) || a.z < F.active.level);      // what stays drawn while it comes, where the crystal has it
    const P = visible().map(({ a }) => R().receptor.model.localToWorld(V(a.x, a.y, a.z)));
    const film = await tape(f => f.state === 'done', 4000, f => { if (f.state === 'coming' && f.off > 1e-4) for (const p of mine()) for (const q of P) { const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; if (d < near) { near = d; last = f.off; } } });
    WAY = { near: Math.sqrt(near) / S, at: last / S }; await D.step(40); film.push(frame());
    return RUN = { pressed, film, had, boxes: [box('binds'), box('signal')] };
  }

  // adrenaline stands at the docked pose, every atom and every stick of it, and came there through no atom
  T.drawnPose = async () => {
    const { pressed, film } = await whole(); await atEnd(); const A = mine(), off = furthest(A, pose()), g = sticks().geometry.getAttribute('position'), n = g.count / 26, ends = []; let loose = 0;
    for (let h = 0; h < n; h++) { const c = V(); for (let i = 0; i < 12; i++) c.add(V().fromBufferAttribute(g, h * 26 + 13 + i)); room(sticks(), c.divideScalar(12)); const d = A.map(p => p.distanceTo(c)), k = d.indexOf(Math.min(...d)); loose = Math.max(loose, d[k]); ends.push(k); }
    const bonds = new Set(); for (let h = 0; h < n; h += 2) bonds.add([ends[h], ends[h + 1]].sort((a, b) => a - b).join()); let want = 0, right = 0;
    F.docked.forEach((a, i) => F.docked.forEach((b, j) => { if (j > i && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1.75) { want++; if (bonds.has(`${i},${j}`)) right++; } }));
    const f = film.find(k => k.state === 'bound');
    return [pressed && off < 1e-6 && loose < 1e-6 && want === 13 && right === 13 && bonds.size === 13 && f.off < 1e-6 && WAY.near > 2.6, `${F.docked.length} atoms drawn, the furthest ${(off * 1e6).toFixed(3)} micrometres from its place in adrenaline_docked.pdb; ${right} of ${want} bonds, their sticks end within ${(loose * 1e6).toFixed(3)} micrometres of the atoms. On its way in no atom came nearer than ${WAY.near.toFixed(2)} Å to an atom that is drawn, its docked pose itself has ${(Math.min(...F.docked.flatMap(a => F.receptor.map(b => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z))))).toFixed(2)}`];
  };

  // the nine distances of the brief, from what is drawn, now that the receptor has changed its shape as well as before
  const NINE = [['N2', 138, 'OD2', 3.13], ['N2', 138, 'OD1', 3.37], ['O13', 138, 'OD1', 2.95], ['O13', 138, 'O', 3.02], ['O11', 228, 'OG', 2.87], ['O11', 228, 'O', 3.03], ['O11', 229, 'N', 3.35], ['O13', 139, 'N', 3.40], ['O12', 344, 'ND2', 3.69]];
  const nine = () => { const A = mine(), at = n => A[F.docked.findIndex(a => a.name === n)]; return NINE.map(([a, r, n, want]) => ({ text: `${a} to ${r} ${n}`, want, got: at(a).distanceTo(receptorAtom(r, n)) / S })); };
  T.distances = async () => {
    await atEnd(); const after = nine(), t = shape(); await clean(); await letIn(); await tape(f => f.state === 'bound'); const before = nine(), t0 = shape();
    const ok = [before, after].every(k => k.every(d => Math.abs(d.got - d.want) < 0.0101)), A = mine(), serine = [[229, 5.43], [232, 3.92]].map(([r, want]) => { const d = Math.min(...['O11', 'O12'].map(n => A[F.docked.findIndex(a => a.name === n)].distanceTo(receptorAtom(r, 'OG')) / S)); return [r, want, d]; });
    const far = serine.every(([, want, d]) => Math.abs(d - want) < 0.03);
    await tape(f => f.state === 'done'); return [ok && far && t0 === 0 && t === 1, `before the change: ${before.map(d => `${d.text} ${d.got.toFixed(2)}${Math.abs(d.got - d.want) < 0.0101 ? '' : ` WRONG, ${d.want}`}`).join(', ')}. After it: ${after.map(d => d.got.toFixed(2)).join(', ')}. And the two that are far, left as they are: ${serine.map(([r, , d]) => `Ser${r} OG ${d.toFixed(2)}`).join(', ')}`];
  };

  // ================ the change of shape ================
  T.starts = async () => {
    const { film, pressed } = await whole(), coming = film.filter(f => f.state === 'coming'), b = film.findIndex(f => f.off < 1e-6), m = film.findIndex(f => f.shape > 0), e = film.findIndex(f => f.shape === 1), step = film.slice(1).map((f, i) => f.shape - film[i].shape), sec = (film[e].now - film[m].now) / 1000;
    const even = film.slice(m, e + 1).every((f, i, a) => !i || f.shape >= a[i - 1].shape), still = film.slice(0, m).every(f => f.shape === 0), stays = film.slice(e).every(f => f.shape === 1), there = film.slice(m).every(f => f.off < 1e-6), early = !RUN.had[0] && film.slice(0, e).some(f => f.boxes[0]);
    return [pressed && coming.length > 100 && b > 0 && m > b && e > m && even && still && stays && there && sec > 2 && sec < 8 && Math.max(...step) < 0.01 && RUN.boxes[0] && !early, `the receptor stands still for the ${b} frames in which adrenaline comes, and ${m - b} more while it lies in the pocket. Then it changes, in ${sec.toFixed(1)} s, never more than ${(Math.max(...step) * 100).toFixed(2)}% in one frame, never back, and stays at its end; adrenaline does not leave its pose meanwhile; box 4 ${early ? 'TICKED BEFORE THE CHANGE HAD ENDED' : RUN.boxes[0] ? 'ticked when the change had ended, not before' : 'OPEN'}`];
  };
  T.changes = async () => {
    const { film } = await whole(); await atEnd(); const mesh = R().receptor.mesh, ix = where(); let off = 0, moved = 0, pocket = 0, high = 0; const lining = new Set(F.pocket.pocket.residues.map(r => r.resi));
    F.receptor.forEach((a, i) => { const p = local(mesh, ix[i]), w = F.second[i], d = Math.hypot(w[0] - a.x, w[1] - a.y, w[2] - a.z); off = Math.max(off, Math.hypot(p.x - w[0], p.y - w[1], p.z - w[2])); if (d > 0) moved++; const m = Math.hypot(p.x - Math.fround(a.x), p.y - Math.fround(a.y), p.z - Math.fround(a.z)); if (lining.has(a.resi)) pocket = Math.max(pocket, m); if (a.z >= F.active.level) high = Math.max(high, m); });
    // the inner end of helix 6: how far, along the membrane, and is it away from the middle of the inner ends of the seven helices?
    const ca = r => { const i = inFile(r, 'CA'); return [V(F.receptor[i].x, F.receptor[i].y, F.receptor[i].z), local(mesh, ix[i])]; }, mid = V(); for (const h of F.pocket.helices) { let low = null; for (const a of F.receptor) if (a.name === 'CA' && a.resi >= h.a && a.resi <= h.b && (!low || a.z < low.z)) low = a; mid.add(V(low.x, low.y, 0)); } mid.divideScalar(7);
    const [p0, p1] = ca(316), flat = v => V(v.x, v.y, 0), go = flat(p1).sub(flat(p0)), out = flat(p0).sub(mid).normalize(), far = go.length(), straight = go.dot(out), upper = ca(345), others = F.pocket.helices.filter(h => h.n !== 6).map(h => { let m = 0; for (let r = h.a; r <= h.b; r++) if (inFile(r, 'CA') >= 0) { const [a, b] = ca(r); m = Math.max(m, a.distanceTo(b)); } return [h.n, m]; });
    const sent = new Set(film.map(f => f.version)).size;          // the places of the atoms were sent to the chip once, before all this
    return [off < 1e-5 && Math.abs(far - 14) < 0.01 && straight > 0.75 * far && pocket === 0 && high === 0 && upper[0].distanceTo(upper[1]) < 1e-5 && sent === 1 && others.every(([n, m]) => m < 0.85 * far), `all ${F.receptor.length} atoms stand at the invented shape to ${off.toExponential(1)} Å, ${moved} of them have moved. The inner end of helix 6, CA of residue 316, went ${far.toFixed(2)} Å along the membrane, ${straight.toFixed(1)} of it straight away from the middle of the seven helices; its outer half stayed. The ${lining.size} residues of the pocket moved ${pocket} Å, and everything above the level ${high}. The furthest CA of the other helices: ${others.map(([n, m]) => `${n} ${m.toFixed(1)}`).join(', ')}. The places of the atoms were sent to the chip ${sent === 1 ? 'once and not again' : sent + ' TIMES'}: one number changes`];
  };

  // while the atoms are on their way: the laser ends on the atom where it is drawn in that very frame, and the name is right
  T.follows = async () => quietly(async () => {
    const out = []; let ok = true; await clean(); await stand(0, 1.65, 0, 0, -0.25); await letIn(); await rest(); const ix = where(), mesh = R().receptor.mesh;
    for (const t of [0.15, 0.5, 0.85, 1]) {
      await tape(f => f.shape >= t); let right = 0, tried = 0, off = 0, far = 0; const other = [], movers = F.active.atoms.filter(i => { const a = F.receptor[i], w = F.second[i]; return Math.hypot(w[0] - a.x, w[1] - a.y, w[2] - a.z) > 4; });
      for (let k = 0; k < movers.length && tried < 24; k += 2) {
        const i = movers[(k * 7) % movers.length], side = both[tried % 2], aim = room(mesh, local(mesh, ix[i])); D.place(side, D.rest(side), aim); const idle = side === 'left' ? 'right' : 'left'; D.place(idle, D.rest(idle), D.rest(idle).add(down())); await D.step(1);      // the frame is drawn, and the atoms have gone on a little
        const from = D.world(D.slot(side).controller), dir = V(0, 0, -1).applyQuaternion(D.slot(side).controller.getWorldQuaternion(new (R().THREE.Quaternion)())); let near = Infinity, who = -1;
        F.receptor.forEach((a, j) => { if (!isDrawn(a)) return; const o = room(mesh, local(mesh, ix[j])).sub(from), s = o.dot(dir), r = RAD[a.e] * S, q = o.lengthSq() - s * s; if (s > 0 && q < r * r && s - Math.sqrt(r * r - q) < near) { near = s - Math.sqrt(r * r - q); who = j; } });
        if (who < 0 || T.inFront(from, from.clone().addScaledVector(dir, near))) continue; const a = F.receptor[who], w = F.second[who]; tried++; far = Math.max(far, Math.hypot(w[0] - a.x, w[1] - a.y, w[2] - a.z));
        const h = D.slot(side).hit, name = F.names.get(a.resi); if (h?.spec.name === 'receptor') off = Math.max(off, Math.abs(h.distance - near)); if (h?.spec.name === 'receptor' && R().name.visible && R().name.key === name + '|') right++; else other.push(`${name} gave ${h?.spec.name}, ${R().name.key}`);
      }
      const good = tried >= 16 && right === tried && off < 5e-4; ok &&= good; out.push(`at ${Math.round(shape() * 100)}% ${right} of ${tried} named rightly, the laser at most ${mm(off)} mm off ${other.slice(0, 2).join('; ')}`);
    }
    // and what a note says about a part that has moved
    const i = ix[inFile(320, 'CA')]; let note = ''; for (const r of [320, 319, 318, 322, 323]) { const p = receptorAtom(r, 'CB') || receptorAtom(r, 'CA'); D.place('right', D.rest('right'), p); await D.step(2); await press('right'); if (/moved\|/.test(R().note.key || '') && R().note.visible) { note = R().note.key; break; } } await rest();
    ok &&= /illustration/.test(note) && /not a structure/.test(note) && /not a simulation/.test(note); T.movedNote = note; await shut(); await tape(f => f.state === 'done'); return [ok, `${out.join('. ')}. Its note: "${note}"`];
  });

  // ================ the cascade ================
  const beats = F => { let n = 0, top = 0, up = false; for (const f of F) { top = Math.max(top, f.beat); if (!up && f.beat > 0.2) { up = true; n++; } if (f.beat < 0.05) up = false; } return { rate: n / ((F.at(-1).now - F[0].now) / 1000), top }; };
  T.cascade = async () => {
    const { film } = await whole(); await atEnd(); const first = test => film.findIndex(test), s = i => (i < 0 ? 'NEVER' : ((film[i].now - film[e].now) / 1000).toFixed(1)), e = first(f => f.shape === 1), moved = n => first(f => f.at[n].distanceTo(film[0].at[n]) > 0.01), on = n => first(f => f.lit[n] > 0.05), fast = film.length - 1 - [...film].reverse().findIndex(f => f.state !== 'done');
    const quiet = film.slice(0, e + 1).every(f => f.dots === 0 && f.lit.every(v => v === 0) && f.at.every((p, n) => p.distanceTo(film[0].at[n]) < 1e-9));      // nothing at all before the receptor has its new shape
    const steps = [['the G protein comes to the receptor', moved(0)], ['it takes the signal', on(0)], ['the cyclase is switched on', on(2)], ['cAMP appears', first(f => f.dots > 0)], ['protein kinase A is switched on', on(4)], ['its working parts go to the heart', first(f => f.at[4].distanceTo(film[0].at[4]) > 0.35)]];
    const a = beats(film.slice(0, e)), now = await tape((_, k) => k.length > 72 * 6), b = beats(now), before = beats(film.slice(Math.max(0, steps[5][1] - 72 * 5), steps[5][1])), order = steps.every(([, i], k) => i > (k ? steps[k - 1][1] : e));
    // where its parts have arrived: alpha at the cyclase, the working parts at the heart
    const near = (p, q) => middleOf(p).distanceTo(middleOf(q)), ends = near(0, 2) < 0.45 && near(4, 6) < 0.4 && near(5, 6) < 0.4, many = now.at(-1).dots, early = !RUN.had[1] && film.slice(0, first(f => f.state === 'done')).some(f => f.boxes[1]), most = Math.max(...film.map(f => f.texts)), other = Math.max(...film.map(f => f.strange));
    return [quiet && order && ends && a.rate > 0.6 && a.top > 0.2 && b.rate > 1.6 * a.rate && b.top > 1.8 * a.top && Math.abs(before.rate - a.rate) < 0.35 && Math.abs(before.top - a.top) < 0.01 && many >= 12 && RUN.boxes[1] && !early && most <= 3 && other === 0, `nothing of it moves or lights up before the receptor has its new shape. Then, in seconds after that: ${steps.map(([t, i]) => `${t} ${s(i)}`).join(', ')}. ${many} cAMP are there to see. Until the last step the heart beats as before; then faster, ${(b.rate / a.rate).toFixed(1)} times, and stronger, ${(b.top / a.top).toFixed(1)} times as deep, counted from the drawn beat; box 5 ${early ? 'TICKED TOO SOON' : RUN.boxes[1] ? 'ticked at the end, not before' : 'OPEN'}. At most ${most} texts on any frame, and ${other ? other + ' THINGS MORE WITH WRITING ON THEM' : 'no other writing anywhere in the room'}`];
  };
  // each drawn thing: its name when a ray is on it, its note on the trigger, and the laser ends on its skin. No name without a ray
  T.drawnNotes = async () => quietly(async () => {
    await atEnd(); await shut(); const r = R(), said = new Map(), other = []; let right = 0, tried = 0, off = 0; await stand(-0.35, 1.65, 0.15, 0.55, -0.45); const bare = !r.name.visible && !r.note.visible; await D.step(30);
    const targets = [...NAMES.map((_, n) => [TITLES[n], () => middleOf(n)]), ['cAMP', () => dots().at(-2).at], ['cAMP', () => dots().at(-5).at], ['Heart rate and force', () => D.world(r.cascade.trace)]];
    for (const side of both) for (const [title, at] of targets) {
      // a place for the hand from which the line to this body meets it before anything else, by the test's own arithmetic
      const idle = side === 'left' ? 'right' : 'left', places = [D.rest(side)]; for (const x of [-0.4, 0.3, -1.1, 0.8, -1.7]) for (const z of [0.1, -0.4, -0.8]) for (const y of [1.25, 0.95]) places.push(V(x, y, z));
      const own = k => (typeof k === 'number' ? TITLES[k] : k === 'camp' ? 'cAMP' : 'Heart rate and force'); let h = null, from = null;
      for (const p of places) { const aim = at(), dir = aim.clone().sub(p).normalize(), m = meetAny(p, dir); if (m.t === Infinity || own(m.who) !== title || meetReceptor(p, dir) < m.t + 0.01) continue; D.place(side, p, aim); D.place(idle, D.rest(idle), D.rest(idle).add(down())); await D.step(1); h = D.slot(side).hit; from = p; break; }
      tried++; if (!from) { other.push(`${title} cannot be seen from anywhere`); continue; }
      const c = D.slot(side).controller, m = meetAny(D.world(c), V(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new (r.THREE.Quaternion)()))); if (h?.spec.kind === 'cascade') off = Math.max(off, Math.abs(h.distance - m.t));
      if (h?.spec.kind === 'cascade' && r.name.visible && r.name.key === title + '|') right++; else { other.push(`${title} gave ${h?.spec.name}, ${r.name.key}`); continue; }
      if (!said.has(title)) { await press(side); if (r.note.visible && r.note.key.startsWith(title + '|') && !r.name.visible) said.set(title, r.note.key.split('|')[1]); else other.push(`no note for ${title}: ${r.note.key}`); D.place(side, D.rest(side), D.rest(side).add(V(0, 1, 0.3))); await D.step(2); await press(side); if (r.note.visible) other.push('the note stays'); await rest(); }
    }
    const words = [...said.values()], honest = words.every(w => /^Drawn by hand, not (a structure|counted|measured)/.test(w)), bareWords = words.every(w => !/\d/.test(w));
    return [bare && right === tried && said.size === 5 && honest && bareWords && off < 0.002, `no name stands there by itself: ${bare}; ${right} of ${tried} times named rightly, the laser ends at most ${mm(off)} mm from the skin that is drawn; ${said.size} notes, each says first that it is drawn by hand: ${honest}; no number in any of them: ${bareWords} ${other.slice(0, 4).join('; ')}`];
  });

  // ================ everything in its true place, in both eyes ================
  const placeAt = async until => { T.blind(true); await clean(); await stand(0.25, 1.6, -0.1, 0.25, -0.35); await letIn(); await rest(); T.blind(true); await tape(until); T.blind(false); await D.step(2); const p = await T.place(), t = shape(); T.blind(true); return [...p, t]; };
  T.placeBefore = async () => { const [ok, text, t] = await placeAt(f => f.state === 'bound'); return [ok && t === 0, `adrenaline in the pocket, the receptor not changed: ${text}`]; };
  T.placeDuring = async () => { const [ok, text, t] = await placeAt(f => f.shape > 0.4); return [ok && t > 0.4 && t < 0.6, `${Math.round(t * 100)}% of the way: ${text}`]; };
  T.placeAfter = async () => { T.blind(true); await tape(f => f.state === 'done'); T.blind(false); await D.step(2); const [ok, text] = await T.place(); return [ok && shape() === 1 && lit(4) === 1, `in the active shape, the signal at its end: ${text}`]; };

  // ---- for the pictures. The runner looks at them
  const eyesNow = () => R().renderer.xr.getCamera().cameras.map((eye, e) => { const M = R().THREE, view = new M.Matrix4().multiplyMatrices(R().rig.matrixWorld, eye.matrix).invert(); return { e, at: V().setFromMatrixPosition(new M.Matrix4().copy(view).invert()), to: v => { const p = v.clone().applyMatrix4(view), c = new M.Vector4(p.x, p.y, p.z, 1).applyMatrix4(eye.projectionMatrix); return p.z < 0 ? [(e + 0.5 + 0.5 * c.x / c.w) * innerWidth / 2, (0.5 - 0.5 * c.y / c.w) * innerHeight] : null; } }; });
  // the leg of helix 6: which of its atoms does each eye see, and where in the picture? And where did they stand before, in the open now?
  T.shotShape = async t => {
    T.blind(true); if (t === 0) { await clean(); await stand(0.1, 1.55, -0.1, 0, -0.45); await letIn(); } await tape(f => (t === 0 ? f.state === 'bound' : f.shape >= t)); for (const s of both) D.place(s, D.rest(s).add(V(0, -0.2, 0.8)), D.rest(s).add(V(0, -1, 2))); await D.step(1); T.blind(false); await D.step(1);
    const mesh = R().receptor.mesh, ix = where(), P = F.receptor.map((a, j) => room(mesh, local(mesh, ix[j]))), leg = F.receptor.map((a, j) => j).filter(j => F.receptor[j].resi >= 316 && F.receptor[j].resi <= 333), out = [];
    for (const eye of eyesNow()) {
      const free = (p, self) => { const d = p.clone().sub(eye.at), long = d.length(); d.divideScalar(long); let near = long - (self >= 0 ? RAD[F.receptor[self].e] * S : 0); for (let j = 0; j < P.length; j++) { if (j === self || !isDrawn(F.receptor[j])) continue; const o = V().subVectors(P[j], eye.at), s = o.dot(d), r = RAD[F.receptor[j].e] * S, q = o.lengthSq() - s * s; if (s > 0 && q < r * r && s - Math.sqrt(r * r - q) < near) return false; } return meetAny(eye.at, d).t > near; };
      const on = leg.filter(j => free(P[j], j)).map(j => eye.to(P[j])).filter(p => p && p[0] > eye.e * innerWidth / 2 + 4 && p[0] < (eye.e + 1) * innerWidth / 2 - 4 && p[1] > 4 && p[1] < innerHeight - 4);
      // the places where its inner end stood in the first shape, and where the line from this eye now meets nothing of the leg
      const was = leg.filter(j => F.receptor[j].resi <= 322).map(j => room(mesh, V(F.receptor[j].x, F.receptor[j].y, F.receptor[j].z))).filter(p => { const d = p.clone().sub(eye.at).normalize(); return !leg.some(j => { const o = V().subVectors(P[j], eye.at), s = o.dot(d), q = o.lengthSq() - s * s; return q < (2.1 * S) ** 2; }); }).map(p => eye.to(p));
      out.push({ e: eye.e, on, was });
    }
    return { t: shape(), eyes: out };
  };
  // the bodies of the cascade at rest and at the end: a spot on each that the eye sees, and the colour it has to have there
  T.shotSignal = async done => {
    T.blind(true); if (!done) { await clean(); await stand(-0.25, 1.6, 0.25, 0.5, -0.5); } else { await stand(-0.25, 1.6, 0.25, 0.5, -0.5); await letIn(); await tape(f => f.state === 'done'); await D.step(400); }
    for (const s of both) D.place(s, D.rest(s).add(V(0, -0.2, 0.9)), D.rest(s).add(V(0, -1, 2))); await D.step(4); T.blind(false); await D.step(1); const out = [], mesh = R().receptor.mesh, ix = where(), P = F.receptor.map((a, j) => room(mesh, local(mesh, ix[j])));
    for (const eye of eyesNow()) NAMES.forEach((name, n) => {
      const M = bodyMatrix(n); let best = null; const s = bodies()[n];
      for (let k = 0; k < s.corners.length && !best; k += 7) { const p = s.corners[k].clone().multiplyScalar(0.35).applyMatrix4(M), d = p.clone().sub(eye.at), long = d.length(); d.divideScalar(long); const m = meetAny(eye.at, d); if (m.who !== n) continue; if (P.some((q, j) => { if (!isDrawn(F.receptor[j])) return false; const o = V().subVectors(q, eye.at), t = o.dot(d); return t > 0 && t < m.t && o.lengthSq() - t * t < (RAD[F.receptor[j].e] * S) ** 2; })) continue; const x = eye.to(p); if (x && x[0] > eye.e * innerWidth / 2 + 6 && x[0] < (eye.e + 1) * innerWidth / 2 - 6 && x[1] > 6 && x[1] < innerHeight - 6) best = x; }
      out.push({ e: eye.e, name, at: best, lit: lit(n) });
    });
    T.blind(true); return out;
  };

  // ================ what it costs ================
  T.costRun = async () => quietly(async () => {
    const at = [['from his place', 0, 1.65, 0, 0, -0.25], ['0.40 m from the receptor', 0, 1.65, -0.718, 0, -0.28], ['looking along the signal', -0.1, 1.6, 0.2, 0.55, -0.45]], out = {}, was = T.now; await clean(); await stand(0, 1.65, 0); await letIn(); await rest();
    const count = async when => { const list = []; for (const [name, x, y, z, yaw, pitch] of at) { look(V(x, y, z), yaw, pitch); for (const s of both) D.place(s, V(x, y - 0.4, z + 0.5), V(x, y - 2, z + 1)); CLOCK.hz = 1e6; await D.step(2); T.blind(false); await D.step(1); const c = COST(R()); T.blind(true); CLOCK.hz = 72; list.push({ name, all: c.atoms + c.rest + c.plain, atoms: c.atoms, tris: c.triangles, calls: c.calls }); } out[when] = { list, most: Math.max(...list.map(k => k.all)), tris: Math.max(...list.map(k => k.tris)), calls: Math.max(...list.map(k => k.calls)), t: shape() }; };
    await tape(f => f.state === 'bound'); await count('before'); await tape(f => f.shape > 0.45); await count('during'); await tape(f => f.state === 'done'); await count('after'); T.now = was; T.costs = out;
    const { before: a, during: b, after: c } = out, say = k => `${k.most.toFixed(1)} million shader runs, ${Math.round(k.tris / 1000)} thousand triangles, ${k.calls} draw calls (${k.list.map(l => `${l.name} ${l.all.toFixed(1)}`).join(', ')})`;
    return [a.t === 0 && b.t > 0.4 && b.t < 0.6 && c.t === 1 && Math.max(a.most, b.most, c.most) < 12 && Math.max(a.tris, b.tris, c.tris) < 800000 && b.most < a.most * 1.08 && Math.max(a.calls, b.calls, c.calls) < 110, `in one frame of both eyes, at most. Before: ${say(a)}. During the change: ${say(b)}. After: ${say(c)}. Limits of this test: 12 million, 800 thousand, 110`];
  });

  // ================ again, and back ================
  T.replay = async () => {
    await atEnd(); const r = R(), runs = r.course.log.runs, pressed = await T.press('run'), grey = !r.check.buttons.some(b => b.id === 'run'); const film = await tape(f => f.state === 'done', 6000);
    const back = film.findIndex(f => f.shape === 0 && !f.dots && f.off > 0.3), home = film.findIndex(f => f.state === 'coming'), again = film.at(-1), wait = film.every((f, i) => i < home || f.state !== 'easing'), alone = film.slice(0, home).some(f => f.at.every((p, n) => p.distanceTo(PLACES[n]) < 1e-6) && f.lit.every(v => v === 0));
    const jump = Math.max(...film.slice(1).map((f, i) => Math.max(...f.at.map((p, n) => p.distanceTo(film[i].at[n])))));
    return [pressed && grey && back > 0 && home > 0 && alone && wait && again.off < 1e-6 && again.shape === 1 && r.course.log.runs === runs + 1 && jump < 0.05, `the same button again: it is ${grey ? 'grey' : 'NOT GREY'} while the run is on. Adrenaline leaves, the receptor goes back to the crystal shape and every body of the cascade to its place, and then the run plays again to the same end; no body jumps, at most ${mm(jump)} mm in one frame`];
  };
  T.reset = async () => {
    await atEnd(); const r = R(), pressed = await T.press('reset'); const film = await tape(f => f.state === 'rest' && f.open === 0, 2000), mesh = r.receptor.mesh, ix = where(); await D.step(100); let off = 0; F.receptor.forEach((a, i) => { const p = local(mesh, ix[i]); off = Math.max(off, Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z)); });
    const form = furthest(mine(), F.home ||= mine()), sec = (film.at(-1).now - film[0].now) / 1000, calm = beats(await tape((_, k) => k.length > 72 * 6)), body = atHome();
    return [pressed && off < 4e-6 && body < 1e-9 && shape() === 0 && U().uOpen.value === 0 && U().uLower.value === 0 && !dots().length && r.drugs.every(d => !d.out) && !r.adrenaline.out && sec < 8 && calm.top < 0.6, `Reset: in ${sec.toFixed(1)} s every atom of the receptor is back at its crystal place to ${off.toExponential(1)} Å, the pocket is closed, every body of the cascade is home to ${mm(body)} mm, no cAMP is left, the heart beats at its rest, and adrenaline waits where it waited`];
  };

  // ================ the blocked run ================
  // bisoprolol is put into the pocket by his hand, then the button. Every frame is on the tape
  async function hold(shift = [0, 0, 0], turn = 0) { await clean(); await T.press('open'); await D.step(130); await T.poseSecond('right', shift, turn); await D.grip('right', false); await D.step(20); return R().bisoprolol.out; }
  T.blocked = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const had = box('blocked');
    for (const [who, shift, turn] of [['carazolol', null, 0], ['bisoprolol', [0, 0, 0], 0], ['bisoprolol', [0.6, -0.4, 0.5], 150]]) {
      const open = !box('blocked');
      await clean(); if (who === 'bisoprolol') await hold(shift, turn); else { await T.press('open'); await D.step(130); await stand(0, 1.65, -0.95, 0, 0); await T.dock(); await D.step(60); }
      const me = r.drugs.find(d => d.key === who), where0 = me.group.position.clone(); await stand(0, 1.65, 0, 0, -0.15); const lowest = { off: Infinity, gap: Infinity }; await letIn();
      const film = await tape(f => f.state === 'rest', 4000, f => { lowest.off = Math.min(lowest.off, f.off); const A = mine(); me.locate; for (const p of A) for (let i = 0; i < me.now.length; i += 3) lowest.gap = Math.min(lowest.gap, p.distanceTo(r.receptor.model.localToWorld(V(me.now[i], me.now[i + 1], me.now[i + 2])))); });
      await tape((_, k) => k.length > 72 * 14 || (k.length > 20 && !r.lines.length && !r.line.visible)).then(f => film.push(...f)); const mesh = r.receptor.mesh, ix = where(); let off = 0; F.receptor.forEach((a, i) => { const p = local(mesh, ix[i]); off = Math.max(off, Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z)); });
      const still = film.every(f => f.shape === 0 && f.mark === 0), same = new Set(film.map(f => f.version)).size === 1, silent = film.every(f => f.dots === 0 && f.lit.every(v => v === 0) && f.at.every((p, n) => p.distanceTo(PLACES[n]) < 1e-9)), b = beats(film), never = lowest.off > 2 * S, said = [...new Set(film.map(f => f.said))].filter(Boolean), name = who[0].toUpperCase() + who.slice(1);
      const told = said.some(s => s === `${name} holds the place. Adrenaline cannot bind.`) && said.some(s => /no signal runs/.test(s)) && said.some(s => /^A beta blocker works by blocking the body.s own adrenaline and noradrenaline\s+at this receptor, and it does not stop the heart\.$/.test(s)), stays = me.group.position.distanceTo(where0) < 1e-9, texts = Math.max(...film.map(f => f.texts));
      const tick = film.findIndex(f => f.boxes[2]), turnedAway = film.findIndex(f => f.state === 'leaving'), rightBox = !open || (who === 'bisoprolol' ? tick >= turnedAway && turnedAway > 0 : tick < 0);
      const good = rightBox && film.every(f => f.strange === 0) && still && same && silent && never && off < 4e-6 && told && stays && texts <= 3 && b.top < 0.6 && b.rate > 0.6 && lowest.gap / S > 2.5 && r.course.log.bound === (T.boundBefore ??= r.course.log.bound); ok &&= good;
      out.push(`${name}${shift ? `, turned ${turn}°` : ' at its crystal pose'}: adrenaline comes no nearer to its own pose than ${(lowest.off / S).toFixed(1)} Å and touches ${name} at ${(lowest.gap / S).toFixed(1)}. In ${film.length} frames the number that moves the atoms is ${still ? '0 on every one' : 'NOT ALWAYS 0'}, no atom is further than ${off.toExponential(1)} Å from the crystal, ${silent ? 'no body of the cascade moves or lights up and no cAMP appears' : 'THE CASCADE STIRS'}, the heart beats on at rest${told ? '' : `; IT SAID ${said.join(' / ')}`}${stays ? '' : '; THE BLOCKER MOVED'}${!open ? '' : who === 'bisoprolol' ? tick < 0 ? '; BOX 6 OPEN' : tick < turnedAway ? '; BOX 6 TICKED BEFORE IT WAS TURNED AWAY' : '; box 6 ticks when it has been turned away' : tick < 0 ? '; box 6 stays open, it asks for bisoprolol' : '; BOX 6 TICKED WITHOUT BISOPROLOL'}${good ? '' : ' WRONG'}`);
    }
    return [ok && box('blocked'), `${out.join('. ')}. Box 6 ${box('blocked') ? had ? 'had ticked before' : 'ticked' : 'OPEN'}`];
  });
  T.shotBlocked = async k => { T.blind(true); if (k === 0) { await hold(); await stand(0.05, 1.5, -0.2, 0, -0.55); await letIn(); await tape(f => f.low === 1); } else { await tape(f => f.state === 'rest'); } for (const s of both) D.place(s, D.rest(s).add(V(0, -0.2, 0.9)), D.rest(s).add(V(0, -1, 2))); await D.step(3); T.blind(false); await D.step(1); const mesh = R().receptor.mesh, e = eyesNow()[0], P = F.receptor.filter(a => a.z < -4 && a.resi >= 316 && a.resi <= 332).map(a => e.to(room(mesh, V(a.x, a.y, a.z)))); return [Math.min(...P.map(p => p[0])) - 12, Math.min(...P.map(p => p[1])) - 8, Math.max(...P.map(p => p[0])) + 12, Math.max(...P.map(p => p[1])) + 12]; };
  // the pocket holds one. Bisoprolol is put where adrenaline lies: adrenaline goes, and everything ends
  T.givesWay = async () => quietly(async () => {
    const r = R(); await clean(); await letIn(); await tape(f => f.state === 'done'); await T.poseSecond('right', [0, 0, 0], 0); const waits = shape() === 1 && offPose() < 1e-6; await D.grip('right', false); const film = await tape(atRest, 3000), b = beats(await tape((_, k) => k.length > 72 * 6));
    return [waits && film.at(-1).off > 0.3 && shape() === 0 && atHome() < 1e-9 && b.top < 0.6 && r.bisoprolol.out, `while bisoprolol is still in his hand nothing changes; when he lets it go in the pocket adrenaline leaves, and in ${((film.at(-1).now - film[0].now) / 1000).toFixed(1)} s the receptor, the cascade and the heart are back at rest`];
  });

  // ================ adrenaline in his hand ================
  async function carry(side, goal, frames = 40) {                  // until its middle is at this place in the room, unturned
    const M = R().THREE, c = D.slot(side).controller, g = R().adrenaline.group; c.updateWorldMatrix(true, false); g.updateWorldMatrix(true, false); const inHand = c.matrixWorld.clone().invert().multiply(g.matrixWorld), q = R().receptor.model.getWorldQuaternion(new M.Quaternion()), s = V().setFromMatrixScale(g.matrixWorld);
    const to = new M.Matrix4().compose(goal, q, s).multiply(inHand.invert()), p0 = D.world(c), q0 = c.getWorldQuaternion(new M.Quaternion()), p1 = V(), q1 = new M.Quaternion(), s1 = V(); to.decompose(p1, q1, s1);
    for (let i = 1; i <= frames; i++) { const k = i / frames, e = k * k * (3 - 2 * k); D.hold[side] = { p: D.toDevice(p0.clone().lerp(p1, e)), q: D.turnDevice(q0.clone().slerp(q1, e)) }; D.pose(side); await D.step(); } await D.step(3);
  }
  const takeIt = async side => { const p = mine(); for (const at of [D.world(R().adrenaline.group), ...p]) { D.place(side, D.rest(side), at); await D.step(2); if (D.slot(side).hit?.object === R().adrenaline.group) break; } await D.grip(side, true); await D.step(24); return D.slot(side).holding === R().adrenaline.group; };
  T.byHand = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const must = (good, text) => { ok &&= !!good; out.push(good ? text : text.toUpperCase()); }; await clean(); await stand(0, 1.65, 0); const home = mine();
    must(await takeIt('right') && D.world(r.adrenaline.group).distanceTo(D.world(D.slot('right').controller)) < 0.5, 'the grip takes it from afar and it comes to the hand'); await D.grip('right', false); await D.until(() => r.course.state === 'rest', 600); must(furthest(mine(), home) < 1e-6 && shape() === 0, 'let go in the room it flies back to its place');
    await T.press('open'); await D.step(130); await stand(0, 1.65, -0.95, 0, 0); await takeIt('left'); const spot = pose().reduce((s, p) => s.add(p), V()).divideScalar(13).add(V(0, 0.06, 0.1)); await carry('left', spot); const inHand = offPose() / S; await D.grip('left', false); const film = await tape(f => f.state === 'done', 3000); must(film.some(f => f.state === 'bound') && offPose() < 1e-6 && shape() === 1, `let go ${inHand.toFixed(1)} Å from its pose it goes in by itself, binds, and the signal runs`);
    await stand(0, 1.65, -0.95, 0, 0); await takeIt('right'); const held = D.slot('right').holding === r.adrenaline.group; const back = await tape(f => f.shape === 0 && !f.dots, 2000); must(held && back.at(-1).shape === 0 && !back.at(-1).dots, 'taken out of the pocket by hand, the receptor and the signal go back to rest'); await D.grip('right', false); await D.until(() => r.course.state === 'rest', 900); must(furthest(mine(), home) < 1e-6, 'and it goes home');
    const scale = V().setFromMatrixScale(r.adrenaline.group.matrixWorld).x; must(Math.abs(scale - S) < 1e-9, 'never resized'); return [ok, out.join('; ')];
  });

  // ================ nothing of the new furniture stands in a way that has to stay free ================
  T.insideFree = async () => quietly(async () => {
    const r = R(), bad = []; let tried = 0, least = Infinity; await clean(); const pocket = pose().reduce((s, p) => s.add(p), V()).divideScalar(13);
    const near = (a, b, c, reach) => { const d = V().subVectors(b, a), t = Math.min(1, Math.max(0, V().subVectors(c, a).dot(d) / d.lengthSq())); return a.clone().addScaledVector(d, t).distanceTo(c) - reach; };
    for (const end of [false, true]) { if (end) { await stand(0, 1.65, 0); await letIn(); await tape(f => f.state === 'done'); }
      for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) for (const z of [-1.4, -0.7, 0, 0.8, 1.8]) for (const tall of [1.3, 1.75]) { look(V(x, tall, z), Math.atan2(-(pocket.x - x), -(pocket.z - z)), -0.1); for (const s of both) D.place(s, D.rest(s), pocket); await D.step(2); tried++;
        for (const [who, from] of [['eyes', r.head.position.clone()], ...both.map(s => [`${s} hand`, D.world(D.slot(s).controller)])]) NAMES.forEach((name, n) => { const g = near(from, pocket, middleOf(n), bodies()[n].reach * bodyMatrix(n).getMaxScaleOnAxis()); least = Math.min(least, g); if (g < 0) { const d = pocket.clone().sub(from), long = d.length(); if (meetBody(n, from, d.divideScalar(long)) < long) bad.push(`${name} before the ${who} at ${x},${z}`); } }); } }
    const b = r.board.object, board = Math.min(...NAMES.map((_, n) => Math.hypot(b.position.x - middleOf(n).x, b.position.z - middleOf(n).z) - bodies()[n].reach));
    return [!bad.length && board > 0.3, `${tried} places in the room, at rest and with the signal at its end: the eyes and both hands see the pocket past every body ${bad.slice(0, 5).join('; ')}; the nearest stays ${least.toFixed(2)} m clear of such a line, measured to the ball around it, and the board ${board.toFixed(2)} m off`];
  });

  // ================ every word ================
  T.wording = async () => {
    const r = R(), strip = s => s.replace(/\s+/g, ' ').trim(), notes = [r.NOTES.adrenaline, r.NOTES.docked, ...Object.values(r.DRAWN)].map(k => k.join('. ')), lines = Object.values(r.SAID).map(strip), card = strip(document.getElementById('card').textContent), boxes = r.check.boxes.map(b => b.text), moved = T.movedNote || '', own = [...notes, ...lines, ...boxes, moved], all = [...own, card, ...(window.EVER || [])], bad = [];
    const never = [[/\bMD\b|molecular dynamics|trajector/i, 'MD'], [/kcal|kJ|binding free energy|affinit/i, 'an energy'], [/\b\d+(\.\d+)?\s*(s|ms|seconds?|minutes?|Hz|bpm|beats|µM|nM|mM)\b/i, 'a time, a rate or a concentration']];
    for (const t of own) for (const [x, what] of never) if (x.test(t) && !/72 fps/.test(t)) bad.push(`${what} in "${t.slice(0, 60)}"`);
    for (const t of all) { if ((own.includes(t) || t === card ? /6\.39|6\.40?\b/ : /[-\u2212]\s*6\.(39|4)|6\.395/).test(t)) bad.push(`the score of adrenaline in "${t.slice(0, 60)}"`); if (/\u2014|\u2013/.test(t)) bad.push(`a long dash in "${t.slice(0, 60)}"`); }
    const says = [[/active shape is an illustration\b.*not a structure/, lines.join(' '), 'on the screen: the active shape is an illustration, not a structure'], [/drawn, not computed/, lines.join(' '), 'on the screen: the cascade is drawn, not computed'], [/invented\. It is an illustration, not a structure and not a simulation/, card, 'on the page: invented, an illustration'], [/drawn by hand too\. It is not computed/, card, 'on the page: the cascade is drawn'],
      [/A beta blocker works by blocking the body.s own adrenaline and noradrenaline at this receptor, and it does not stop the heart\./, card, 'on the page: the sentence about beta blockers'], [/A beta blocker works by blocking the body.s own adrenaline and noradrenaline at this receptor, and it does not stop the heart\./, lines.join(' '), 'on the screen: the same sentence'],
      [/Ser229 and Ser232 .*not fully engaged.*inactive, antagonist bound structure, where helix 5 has not moved in/, r.NOTES.docked.join(' '), 'in the note of the pose: what is not right about it'], [/Ser229 and Ser232 .*not fully engaged.*inactive, antagonist bound structure, where helix 5 has not moved in/, card, 'on the page: the same']], missing = says.filter(([x, t]) => !x.test(t)).map(k => k[2]);
    const board = r.board.SAYS || r.SAYS, clean_ = !board.some(k => /adrenaline/i.test(k.text)) && !(r.run.adrenaline); if (!clean_) bad.push('adrenaline on the board');
    return [!bad.length && !missing.length && all.length > 60, `${all.length} texts of the page and of its screens: ${bad.length ? bad.slice(0, 4).join('; ') : 'no energy, no time, no rate, no score of adrenaline, nothing called MD, no long dash'}. It says ${missing.length ? 'NOT: ' + missing.join('; ') : says.map(k => k[2]).join('; ')}`];
  };

  // ================ the 87 checks of the pages before: what had to be said anew for this page ================
  // (the changes to their text are in run_r9.py, each with its reason)
  // ================ box 8: real frames, and only those in which the receptor changes its shape ================
  T.runFrames = async () => quietly(async () => {
    const w = R().witness, hz = CLOCK.hz, log = [], open = () => !box('frames'), told = t => log.push(`${t}: ${open() ? 'open' : 'TICKED'}, ${w.held.toFixed(1)} s`); let ok = true; if (!open()) return [false, 'ticked before the test began'];
    await clean(); CLOCK.hz = 72; const from0 = w.held; await stand(0, 1.65, 0); await D.step(72 * 13); ok &&= open() && w.held === from0; told('13 s at 72 fps and nothing changes');
    CLOCK.hz = 36; await letIn(); await tape(f => f.state === 'signal'); ok &&= open() && w.held < 0.2; told('a whole change at 36 fps'); CLOCK.hz = 72; await T.press('reset'); await settle(); const back = w.held; ok &&= open() && back > 2 && back < 3.2; told('the way back at 72');
    await letIn(); await tape(f => f.shape > 0.5); const half = w.held; CLOCK.hz = 50; await tape((f, k) => f.now - k[0].now > 1300); ok &&= open() && w.held < 0.2 && half > 4; told(`half of the next change, ${half.toFixed(1)} s, and then a second at 50`);
    CLOCK.hz = 72; await tape(f => f.state === 'done'); let n = 0, rounds = 0; while (open() && rounds++ < 5) { await T.press('run'); await tape(f => { if (R().course.moving) n++; return !open() || f.state === 'done'; }, 5000); } const at = w.held; CLOCK.hz = hz; ok &&= !open() && at >= 10; log.push(`ticked when ${at.toFixed(1)} s of changes were together`); await T.press('reset'); await settle(); return [ok, log.join('; ')];
  });

  // ================ leaving in the middle ================
  T.midway = async () => quietly(async () => {
    const r = R(), out = []; let ok = true; const must = (good, text) => { ok &&= !!good; out.push(good ? text : text.toUpperCase()); }; await clean(); await stand(0, 1.65, 0); await letIn(); await tape(f => f.shape > 0.4); const t = shape(); await T.press('travel'); await D.until(() => r.travel.here('human'), 500); await D.step(200);
    must(!r.molecules.visible && !r.check.buttons.some(b => ['run', 'reset'].includes(b.id)), 'at human size nothing of it is drawn and its two buttons are grey'); await T.press('travel'); await D.until(() => r.travel.here('protein'), 500); await D.step(2); must(Math.abs(shape() - t) < 0.06 && offPose() < 1e-6, `back at protein size the change goes on where it was, at ${Math.round(shape() * 100)}%`);
    await stand(0, 1.65, 0); const film = await tape(f => f.state === 'done', 4000); must(film.at(-1).shape === 1 && film.at(-1).off < 1e-6 && Math.max(...film.map(f => f.texts)) <= 3, 'and runs to its end, with never more than three texts'); return [ok, out.join('; ')];
  });
  T.leavingRun = async () => { await clean(); await stand(0, 1.65, 0); await letIn(); await tape(f => f.state === 'signal' && f.dots > 3, 4000); return shape() === 1; };
  T.returnedRun = async () => { const r = R(); await D.step(5); const f = frame(); await stand(0, 1.65, 0); return [f.state === 'rest' && f.shape === 0 && !f.dots && atHome() < 1e-9 && !r.adrenaline.out && !r.lines.length, `he left VR while the signal ran and came back: the receptor is inactive, adrenaline waits outside, every body is at its place, and nothing is said`]; };
})();
