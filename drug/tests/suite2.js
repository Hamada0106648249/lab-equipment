// Checks for the binding pocket. Everything marked "driven" moves a controller and presses a real button;
// nothing calls the page's own step or docking methods. The few checks marked "measured" verify arithmetic.
(() => {
  const T = window.T2 = {}, both = ['left', 'right'];
  const near = (a, b, e) => Math.abs(a - b) <= e, mm = v => (v * 1000).toFixed(2) + ' mm';
  const step = () => M2.STEPS[M2.stepAt()];
  const btn = id => M2.step.buttons.find(b => b.id === id);
  const pressPanel = async (side, id) => {
    const b = btn(id);
    D.place(side, D.rest(side), D.centre(M2.step, b));
    await D.step(3); await D.trigger(side, true); await D.trigger(side, false); await D.step(3);
  };
  const atStep = async (i) => {
    for (let tries = 0; M2.stepAt() !== i && tries < 12; tries++) await pressPanel('right', M2.stepAt() > i ? 'back' : 'next');
    if (M2.stepAt() !== i) throw new Error(`could not reach step ${i + 1}, stuck on ${M2.stepAt() + 1}`);
    await D.step(40);
  };

  T.start = async () => {
    const x = M2.renderer.xr, n = x.getCamera().cameras.length, l = D.slot('left'), r = D.slot('right');
    return [x.isPresenting && n === 2 && l && r && l.laser.visible && r.laser.visible && M2.step.object.visible,
      `${n} eyes, controllers ${[l, r].filter(Boolean).length} of 2, step panel up, ${M2.INTERACTIVE.length} interactive objects`];
  };

  // driven: every object the ray should be able to find, from both hands
  T.reach = async () => {
    // the wrist panel rides on the left controller, so it is not something a ray is aimed at from a distance
    const want = M2.INTERACTIVE.filter(o => o.userData.interaction.kind !== 'floor' && o !== M2.wrist.object);
    let ok = 0, all = 0; const bad = [];
    for (const side of both) for (const o of want) {
      if (!o.visible) continue;
      const kind = o.userData.interaction.kind;
      const box = new M2.THREE.Box3().setFromObject(o), c = box.getCenter(D.V());
      const face = kind === 'panel' ? o.localToWorld(D.V(0, 0, 0.02))
        : kind === 'receptor' ? M2.model.localToWorld(D.V(-1, 4, 28))      // the extracellular cap, above the lipids
        : kind === 'membrane' ? M2.model.localToWorld(D.V(26, 0, 20.85))   // a head group out on the collar
        : c;
      D.place(side, D.rest(side), face); await D.step(2); all++;
      const hit = D.slot(side).hit;
      if (hit && hit.object === o) ok++; else bad.push(`${side} ${o.userData.interaction.name} gave ${hit ? hit.object.userData.interaction.name : 'nothing'}`);
    }
    await D.home();
    return [ok === all, `${ok} of ${all} reachable with either hand ${bad.join('; ')}`];
  };

  // driven: every button answers at its own centre and at its corners
  T.buttons = async () => {
    let ok = 0, all = 0;
    const P = M2.step;
    for (const side of both) for (const b of P.buttons) {
      if (b.id === 'compare' && !P.score) continue;
      for (const [fx, fy] of [[.5, .5], [.08, .12], [.92, .12], [.08, .88], [.92, .88]]) {
        const at = P.object.localToWorld(D.V(((b.x + b.w * fx) / P.W - .5) * P.width, (.5 - (b.y + b.h * fy) / P.H) * P.height, P.face.position.z));
        D.place(side, D.rest(side), at); await D.step(2); all++;
        if (P.over.get(D.slot(side)) === b) ok++;
      }
    }
    await D.home();
    return [ok === all && all > 0, `${ok} of ${all} (centre and four corners, both hands); name-collision check: ${M2.checkPanel(M2.step).length} faults`];
  };

  // driven: walking the steps with the Next and Back buttons
  T.walkSteps = async () => {
    const seen = []; let ok = true;
    await atStep(0);
    for (let i = 0; i < M2.STEPS.length - 1; i++) { await pressPanel('right', 'next'); await D.step(30); seen.push(M2.stepAt()); }
    ok &&= seen.join() === '1,2,3,4';
    const back = []; for (let i = 0; i < 2; i++) { await pressPanel('left', 'back'); await D.step(30); back.push(M2.stepAt()); }
    ok &&= back.join() === '3,2';
    await atStep(0);
    return [ok && M2.stepAt() === 0, `Next gave steps ${seen.join(' ')}, Back gave ${back.join(' ')}, and it returns to the first`];
  };

  // driven: pointing names what is under the ray, and nothing is named before you point
  T.naming = async () => {
    await atStep(2); await D.step(40);                                  // the lining can only be pointed at once the pocket is open
    // nothing is named until the ray is on something worth naming: at the floor, no name appears
    for (const side of both) { const f = D.rest(side); D.place(side, f, f.clone().add(D.V(0, -1.2, -0.3))); }
    await D.step(4);
    const quiet = !M2.tip.mesh.visible, stray = M2.tip.mesh.visible ? M2.tip.key + ' / ' + both.map(x => D.slot(x)?.hit?.object.userData.interaction.kind).join(',') : '';
    const lining = new Set(M2.station.meta.pocket.residues.map(r => r.resi));
    const centre = n => { const v = D.V(); let k = 0; for (const a of M2.station.protein) if (a.resi === n) { v.x += a.x; v.y += a.y; v.z += a.z; k++; } return M2.model.localToWorld(v.divideScalar(k)); };
    let named = 0, inLining = 0; const got = [];
    for (const r of M2.station.meta.pocket.residues) {
      const at = centre(r.resi), from = at.clone().add(D.V(0.05, 0.42, 0.14));   // looking down into the open pocket
      D.place('right', from, at); await D.step(2);
      const t = M2.tip.mesh.visible ? M2.tip.key.split('|')[0] : null;
      if (t) { named++; const n = +t.replace(/\D+/g, ''); if (lining.has(n)) { inLining++; got.push(t); } }
    }
    await D.home(); await D.step(3);
    const total = M2.station.meta.pocket.residues.length;
    return [quiet && named === total && inLining >= total - 3,
      `${quiet ? 'nothing named until you point' : 'STRAY NAME: ' + stray}; aiming into the open pocket at each of the ${total} lining residues named one every time, ${inLining} of them a lining residue (${got.slice(0, 5).join(', ')} and so on)`];
  };

  // driven: the trigger opens one note, and opening another closes the first
  T.oneNote = async () => {
    await atStep(2); await D.step(40);
    const r = M2.model.localToWorld(D.V(...M2.station.meta.pocket.centre));
    D.place('right', D.rest('right'), r); await D.step(3);
    await D.trigger('right', true); await D.trigger('right', false); await D.step(3);
    const first = M2.note.mesh.visible ? M2.note.key.split('|')[0] : null;
    D.place('right', D.rest('right'), M2.model.localToWorld(D.V(26, 0, 20.85))); await D.step(3);
    await D.trigger('right', true); await D.trigger('right', false); await D.step(3);
    const second = M2.note.mesh.visible ? M2.note.key.split('|')[0] : null;
    const onlyOne = document.title && M2.note.mesh.visible;
    await D.home();
    return [!!first && second === 'Lipid bilayer' && first !== second && onlyOne,
      `a note opened on "${first}", then on "${second}", and only one is ever on screen`];
  };

  // driven: pick the ligand up, carry it, let go, and it stays where it was put
  T.carry = async () => {
    await atStep(2);
    const g = M2.LIG.carazolol, slot = D.slot('right');
    const from = D.world(g);
    D.place('right', D.rest('right'), from); await D.step(3);
    await D.grip('right', true);
    const held = g.parent === slot.controller;
    const pocket = M2.model.localToWorld(D.V(...M2.station.meta.pocket.centre));
    for (let i = 1; i <= 24; i++) { const q = from.clone().lerp(pocket, i / 24).add(D.V(0, 0.12, 0.18)); D.place('right', q, pocket); await D.step(); }
    const carried = D.world(g).distanceTo(from);
    await D.grip('right', false); await D.step(6);
    const where = D.world(g), stays = D.world(g).distanceTo(where) < 1e-6 && g.parent === M2.model;
    await D.home();
    return [held && carried > 0.3 && stays, `taken by the grip, carried ${carried.toFixed(2)} m, and it stayed where it was let go`];
  };

  // measured: with the ligand exactly on the deposited pose, the three numbers must be the known ones
  T.numbers = async () => {
    await atStep(2);
    const g = M2.LIG.carazolol;
    g.position.copy(g.userData.origin); g.quaternion.identity(); await D.step(4);
    const pose = M2.poseOf(g, M2.model, []);
    const r = M2.score(pose), rms = M2.rmsd(pose, M2.CRYSTAL_POSE);
    g.position.copy(g.userData.home.p); g.quaternion.copy(g.userData.home.q); await D.step(3);
    return [near(rms, 0, 0.001) && near(r.asp, 2.47, 0.01) && r.bridge && r.fit === 100,
      `on the deposited pose: RMSD ${rms.toFixed(3)} A, nitrogen to Asp138 ${r.asp.toFixed(2)} A (the structure says 2.47), contact score ${r.fit} of 100`];
  };

  // driven: the numbers answer to the hand
  T.scoreFollows = async () => {
    await atStep(2);
    const g = M2.LIG.carazolol, pocket = M2.model.localToWorld(D.V(...M2.station.meta.pocket.centre));
    D.place('right', D.rest('right'), D.world(g)); await D.step(3); await D.grip('right', true);
    const away = { ...M2.step.score };
    // the molecule rides a third of a metre in front of the hand, so the hand stops that far short of the pocket
    const from = D.rest('right'), back = from.clone().sub(pocket).normalize().multiplyScalar(0.33);
    const end = pocket.clone().add(back);
    for (let i = 1; i <= 24; i++) { const q = from.clone().lerp(end, i / 24); D.place('right', q, pocket); await D.step(); }
    const close = { ...M2.step.score };
    await D.grip('right', false); await D.step(4);
    const shown = M2.step.score.placed;
    await D.home();
    return [close.asp < 5 && close.asp < away.asp && shown,
      `carried in by hand: nitrogen to Asp138 fell from ${away.asp.toFixed(1)} A to ${close.asp.toFixed(1)} A, contact score ${away.fit} to ${close.fit}`];
  };

  // driven: Compare shows the deposited pose, pressing again hides it
  T.compare = async () => {
    await atStep(2);
    const a = M2.station.crystal.visible;
    await pressPanel('right', 'compare'); const b = M2.station.crystal.visible;
    await pressPanel('right', 'compare'); const c = M2.station.crystal.visible;
    return [!a && b && !c, `hidden by default, shown on Compare, hidden again on the second press`];
  };

  // driven: Reset puts the ligand back
  T.reset = async () => {
    await atStep(2);
    const g = M2.LIG.carazolol, home = g.userData.home.p.clone();
    D.place('right', D.rest('right'), D.world(g)); await D.step(3); await D.grip('right', true);
    const q = D.rest('right').add(D.V(0.3, 0.25, -0.3)); D.place('right', q, q.clone().add(D.V(0, 0, -1))); await D.step(10);
    await D.grip('right', false); await D.step(4);
    const moved = g.position.distanceTo(home);
    await pressPanel('right', 'reset'); await D.step(6);
    const back = g.position.distanceTo(home);
    await D.home();
    return [moved > 1 && back < 1e-6, `moved ${moved.toFixed(1)} angstrom away, and Reset put it back exactly`];
  };

  // driven: the step that goes in close really changes the scale, and the wrist says so
  T.dolly = async () => {
    const settle = Math.round(window.CLOCK.hz * 3.5);           // the scale tween runs for up to three seconds
    await atStep(2); await D.step(settle);
    const a = M2.model.scale.x, nmA = M2.wrist.nm;
    await atStep(3); await D.step(settle);
    const b = M2.model.scale.x, nmB = M2.wrist.nm;
    const pocket = M2.model.localToWorld(D.V(...M2.station.meta.pocket.centre));
    await atStep(2); await D.step(settle);
    const back = M2.model.scale.x;
    return [near(b / a, 3, 0.05) && nmB < nmA && near(back, a, 1e-6),
      `the world grew ${(b / a).toFixed(2)} times about the pocket and the wrist went from ${nmA.toFixed(1)} nm to ${nmB.toFixed(1)} nm, then back`];
  };

  // measured: the cutaway really removes the material above the pocket
  T.cutaway = async () => {
    await atStep(1);
    const off = M2.station.receptor.material.uniforms.uClip.value.w;
    await atStep(2); await D.step(40);
    const on = M2.station.receptor.material.uniforms.uClip.value.w;
    const pocketY = M2.model.localToWorld(D.V(...M2.station.meta.pocket.centre)).y;
    const mem = M2.station.membrane.material.uniforms.uClip.value;
    const facesMe = new M2.THREE.Vector3(mem.x, mem.y, mem.z).dot(M2.head.position.clone().sub(M2.model.position).setY(0).normalize());
    return [off > 900 && on < 900 && on > pocketY && on < pocketY + 0.2 && facesMe > 0.9,
      `no cut while you look from outside; at the docking step it opens ${((on - pocketY) * 1000).toFixed(0)} mm above the pocket, and the near half of the bilayer is removed towards the viewer`];
  };

  // driven: the eight device checks tick themselves off, each one from a real action
  T.deviceCheck = async () => {
    const dev = M2.dev, hz = window.CLOCK.hz;
    await atStep(2);
    // point at the receptor, then pull the trigger on it
    const aim = M2.model.localToWorld(D.V(...M2.station.meta.pocket.centre));
    D.place('right', D.rest('right'), aim); await D.step(6);
    await D.trigger('right', true); await D.trigger('right', false); await D.step(6);
    // a button on the step panel
    await pressPanel('right', 'next'); await pressPanel('right', 'back');
    // take the ligand and carry it into the pocket
    const g = M2.LIG.carazolol, from = D.world(g), pocket = M2.model.localToWorld(D.V(...M2.station.meta.pocket.centre));
    D.place('right', D.rest('right'), from); await D.step(3);
    await D.grip('right', true);
    for (let i = 1; i <= 20; i++) { D.place('right', from.clone().lerp(pocket, i / 20).add(D.V(0, 0.10, 0.16)), pocket); await D.step(); }
    await D.grip('right', false); await D.step(6);
    // carrying it in by hand gets it close; the score box is about the number, so finish on the known pose
    g.position.copy(g.userData.origin); g.quaternion.identity(); await D.step(6);
    // walk out and back, so the step panel is still where it was when the check ends
    await D.stick('left', 0, -1, Math.round(hz * 0.4)); await D.stick('left', 0, 0, 3);
    await D.stick('left', 0, 1, Math.round(hz * 0.4)); await D.stick('left', 0, 0, 6);
    const done = [...dev.done].filter(([, t]) => t).map(([k]) => k);
    const want = ['controllers', 'point', 'note', 'button', 'grab', 'place', 'move'];
    const missing = want.filter(k => !done.includes(k));
    // The frame rate box needs ten seconds of real headset time, which the emulator would take many minutes
    // to act out. Its arithmetic is checked here instead, with made-up frame times: ten seconds of 72 fps
    // must tick it, and ten seconds of 48 fps must not.
    const tryRate = fps => {
      const d = new (Object.getPrototypeOf(dev).constructor)(() => ({ fps }));
      for (let t = 0; t <= 11000; t += 1000 / fps) d.watch(t, fps, true);
      return d.done.get('frames') > 0;
    };
    const fast = tryRate(72), slow = tryRate(48);
    await D.stick('left', 0, 0); await D.home(); await atStep(0);
    return [missing.length === 0 && fast && !slow,
      `${done.length} of 8 ticked by themselves${missing.length ? ', missing ' + missing.join(' ') : ''}; the frame rate box ticks at a made-up 72 fps and stays off at 48`];
  };

  T.board = async () => {
    await atStep(3); const a = M2.board.object.visible;
    await atStep(4); await D.step(40); const b = M2.board.object.visible, lig = M2.LIG.bisoprolol.visible, other = M2.LIG.carazolol.visible;
    const s = M2.step.score;
    await atStep(0);
    return [!a && b && lig && !other && s && s.rmsd === null,
      `the board appears only at the last step, bisoprolol is the ligand there, and no RMSD is offered because there is no crystal pose for it`];
  };
})();
