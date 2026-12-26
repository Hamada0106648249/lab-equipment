// Each check returns [passed, what was measured].
(() => {
  const near = (a, b, e) => Math.abs(a - b) <= e, mm = v => (v * 1000).toFixed(2) + ' mm', deg = r => (r * 180 / Math.PI).toFixed(2) + '°';
  const T = window.T = {}, both = ['left', 'right'];
  const pose = o => { const T3 = M1.THREE, p = D.V(), q = new T3.Quaternion(), s = D.V(); o.updateWorldMatrix(true, false); o.matrixWorld.decompose(p, q, s); return { p, q, s }; };
  const jump = (a, b) => [a.p.distanceTo(b.p), a.q.angleTo(b.q), a.s.distanceTo(b.s)];

  T.start = async () => {
    const x = M1.renderer.xr, n = x.getCamera().cameras.length, l = D.slot('left'), r = D.slot('right');
    return [x.isPresenting && n === 2 && l && r && l.controller.visible && r.controller.visible && l.laser.visible && r.laser.visible,
      `${n} eyes, controllers ${[l, r].filter(Boolean).length} of 2, lasers ${[l, r].filter(s => s?.laser.visible && s.controller.visible).length} of 2, models loaded ${[l, r].filter(s => s?.model.children.length).length} of 2`];
  };

  T.reachObjects = async () => {
    let ok = 0, all = 0; const bad = [];
    const spot = { floor: () => D.V(1.5, 0, 0.3), table: () => D.V(0.16, 0.88, -0.52) };
    for (const side of both) for (const o of M1.INTERACTIVE) {
      const kind = o.userData.interaction.kind, at = spot[kind]?.() || (kind === 'panel' ? o.localToWorld(D.V(0, 0.05, 0.0075)) : D.world(o));
      D.place(side, D.rest(side), at); await D.step(2); all++;
      const hit = D.slot(side).hit; if (hit?.object === o) ok++; else bad.push(`${side} ${o.name} gave ${hit?.object.name}`);
    }
    await D.home();
    return [ok === all && all === 14, `${ok} of ${all} (${M1.INTERACTIVE.length} objects, each with both hands) ${bad.join('; ')}`];
  };

  T.reachButtons = async () => {
    let ok = 0, all = 0;
    for (const side of both) for (const b of M1.panel.buttons) for (const [fx, fy] of [[.5, .5], [.06, .1], [.94, .1], [.06, .9], [.94, .9]]) {
      const P = M1.panel, at = P.object.localToWorld(D.V(((b.x + b.w * fx) / P.W - .5) * P.width, (.5 - (b.y + b.h * fy) / P.H) * P.height, P.face.position.z));
      D.place(side, D.rest(side), at); await D.step(2); all++;
      if (P.over.get(D.slot(side)) === b) ok++;
    }
    await D.home();
    return [ok === all && all === 30, `${ok} of ${all} (3 buttons, centre and four corners, both hands); own-centre check faults: ${M1.checkPanel(M1.panel).length}`];
  };

  T.press = async () => {
    let ok = 0, all = 0;
    for (const side of both) for (const b of M1.panel.buttons) {
      const n = b.count || 0, cube = M1.room.cubes.find(c => c.name === b.id), y0 = cube.position.y; let top = y0;
      D.place(side, D.rest(side), D.centre(M1.panel, b)); await D.step(2);
      await D.trigger(side, true); await D.trigger(side, false);
      for (let i = 0; i < 70; i++) { await D.step(); top = Math.max(top, cube.position.y); }
      all++; if (b.count === n + 1 && top > y0 + 0.1) ok++;
    }
    await D.home(); await D.settle();
    return [ok === all && all === 6, `${ok} of ${all} presses counted once each, and the cube answered`];
  };

  T.triggerCubes = async () => {
    let ok = 0;
    for (const side of both) for (const c of M1.room.cubes) { const n = c.userData.selected || 0; D.place(side, D.rest(side), D.world(c)); await D.step(2); await D.trigger(side, true); await D.trigger(side, false); if (c.userData.selected === n + 1) ok++; }
    await D.home();
    return [ok === 6, `${ok} of 6`];
  };

  T.grab = async () => {
    let ok = 0, all = 0, worst = [0, 0, 0], drift = 0, spun = 0, fall = 0.5 * 9.81 * (3.6 / CLOCK.hz) ** 2 + 0.001, off = [0, 0, 0]; const bad = [];
    for (const side of both) for (const c of M1.room.cubes) {
      all++; const slot = D.slot(side), home = c.parent;
      D.place(side, D.rest(side), D.world(c)); await D.step(3);
      const before = pose(c), outlined = c.children[0].visible;
      await D.grip(side, true);
      const held = pose(c), j = jump(before, held); worst = worst.map((w, i) => Math.max(w, j[i]));
      const parent = c.parent === slot.controller, rel0 = c.position.clone(), rq0 = c.quaternion.clone().normalize();
      const from = D.rest(side), at = D.world(c);
      for (let i = 1; i <= 40; i++) { const k = i / 40; D.place(side, from.clone().add(D.V(0, 0.1 * k, 0.05 * k)), at.clone().add(D.V(0.1 * Math.sin(k * 3), 0.25 * k, 0))); await D.step(); drift = Math.max(drift, c.position.distanceTo(rel0)); spun = Math.max(spun, c.quaternion.clone().normalize().angleTo(rq0)); }
      const lifted = D.world(c).y - before.p.y; await D.step(6);
      const b2 = pose(c); await D.button(side, 'squeeze', false, 1);
      // one frame of free fall is allowed; more than that would be a jump
      const j2 = jump(b2, pose(c)); off = off.map((w, i) => Math.max(w, j2[i]));
      const back = c.parent === home;
      await D.settle();
      if (parent && back && outlined && lifted > 0.15 && !slot.holding) ok++; else bad.push(`${side} ${c.name}: parent ${parent} back ${back} outlined ${outlined} lifted ${lifted.toFixed(2)}`);
      await D.tidy(side);
    }
    await D.home();
    return [ok === all && all === 6 && worst[0] < 1e-4 && worst[1] < 1e-3 && drift < 1e-4 && spun < 1e-3 && off[0] < fall, `${ok} of ${all}; on grab the cube jumped ${mm(worst[0])} and ${deg(worst[1])}, slipped ${mm(drift)} and ${deg(spun)} while carried; three frames after release ${mm(off[0])} (free fall allows ${mm(fall)}) ${bad.join('; ')}`];
  };

  T.grabNear = async () => {
    const out = []; let ok = true;
    const c = M1.room.cubes[1], p = D.world(c);
    for (const [gap, want] of [[0.10, true], [0.17, true], [0.26, false]]) {
      // controller above the cube, laser pointing at the sky
      const from = p.clone().add(D.V(0, 0.06 + gap, 0)); D.place('right', from, from.clone().add(D.V(0.3, 1, 0.2))); await D.step(3);
      const slot = D.slot('right'), d = M1.grabber.distance(slot, c);
      await D.grip('right', true); await D.step(5); const got = c.parent === slot.controller; await D.grip('right', false); await D.settle();
      out.push(`${(d * 100).toFixed(0)} cm: ${got ? 'taken' : 'not taken'}`); ok &&= got === (d <= 0.15);
    }
    await D.tidy();
    return [ok, out.join(', ') + ' (limit 15 cm)'];
  };

  T.touchWins = async () => {
    // hand resting on the red cube while the laser runs on into the green one
    const [red, green] = M1.room.cubes, a = D.world(red), b = D.world(green), slot = D.slot('left');
    const from = a.clone().add(D.V(0.075, 0.0, 0)); D.place('left', from, b); await D.step(3);
    const on = slot.hit?.object.name, edge = [red, green].filter(c => c.children[0].visible).map(c => c.name).join();
    await D.grip('left', true); const got = slot.holding?.name; await D.grip('left', false); await D.settle();
    // and from inside a cube
    D.place('left', a.clone(), b); await D.step(3); const inside = slot.hit?.object.name;
    await D.home(); await D.tidy();
    return [got === 'Red cube' && edge === 'Red cube' && inside === 'Red cube', `laser on ${on}, outlined ${edge}, taken ${got}; laser from inside the red cube meets ${inside}`];
  };

  T.throw = async () => {
    const out = []; let ok = true;
    for (const [name, v] of [['forward', D.V(0, 1.2, -2.6)], ['sideways', D.V(2.4, 1.4, 0.4)]]) {
      const c = M1.room.cubes[2], slot = D.slot('right'), p = D.world(c), from = p.clone().add(D.V(0, 0.05, 0.12));
      D.place('right', from, p); await D.step(3); await D.grip('right', true);
      const start = from.clone().add(D.V(0, 0.35, 0)), look = D.V(0, -0.1, -1);
      for (let i = 0; i <= 20; i++) { const q = from.clone().lerp(start, i / 20); D.place('right', q, q.clone().add(look)); await D.step(); }
      const q = start.clone(); for (let i = 0; i < 12; i++) { q.addScaledVector(v, 1 / C.hz); D.place('right', q, q.clone().add(look)); await D.step(); }
      xr.controllers.right.updateButtonValue('squeeze', 0); q.addScaledVector(v, 1 / C.hz); D.place('right', q, q.clone().add(look)); await D.step();
      const b = M1.physics.of(c).body.velocity, got = D.V(b.x, b.y, b.z); got.y += 9.81 / C.hz;       // undo the frame of gravity already applied
      const turn = got.angleTo(v), ratio = got.length() / v.length();
      let far = 0; for (let i = 0; i < 200; i++) { await D.step(); far = Math.max(far, Math.hypot(c.position.x - q.x, c.position.z - q.z)); }
      out.push(`${name}: hand ${v.length().toFixed(2)} m/s, cube ${got.length().toFixed(2)} m/s, ${deg(turn)} off, flew ${far.toFixed(1)} m`);
      ok &&= near(ratio, 1, 0.06) && turn < 0.09 && far > 0.8 && c.parent.name === 'world';
      await D.home(); await D.tidy();
    }
    return [ok, out.join('; ')];
  };
  const C = CLOCK;

  T.comesHome = async () => {
    const c = M1.room.cubes[0], i = M1.physics.of(c), slot = D.slot('left');
    D.place('left', D.rest('left'), D.world(c)); await D.step(3); await D.grip('left', true);
    const v = D.V(-7, 4, 1.5), q = D.rest('left'), look = D.V(0, 0, -1);
    for (let k = 0; k < 8; k++) { q.addScaledVector(v, 1 / C.hz); D.place('left', q, q.clone().add(look)); await D.step(); }
    xr.controllers.left.updateButtonValue('squeeze', 0); let far = 0;
    const n = await D.until(() => { far = Math.max(far, Math.hypot(c.position.x, c.position.z)); return i.state === 'home'; }, 600);
    await D.until(() => i.state === 'free', 200); await D.settle(); await D.home();
    const e = c.position.distanceTo(i.home.p);
    return [n > 0 && e < 0.003 && c.scale.x === 1 && c.parent.name === 'world', `left the play area (${far.toFixed(1)} m out), came back to ${mm(e)} from its place`];
  };

  T.twoHands = async () => {
    const c = M1.room.cubes[1], p = D.world(c), T3 = M1.THREE, L = D.slot('left'), R = D.slot('right');
    const put = async (gap, yaw, lift, frames) => { for (let i = 1; i <= frames; i++) { const k = i / frames, g = put.g + (gap - put.g) * k, y = put.y + (yaw - put.y) * k, h = put.h + (lift - put.h) * k, m = p.clone().add(D.V(0, h, 0)), d = D.V(Math.cos(y), 0, -Math.sin(y)).multiplyScalar(g / 2); D.place('left', m.clone().sub(d), m); D.place('right', m.clone().add(d), m); await D.step(); } put.g = gap; put.y = yaw; put.h = lift; };
    put.g = 0.2; put.y = 0; put.h = 0; await put(0.2, 0, 0, 2); await D.step(2);
    await D.grip('left', true); await put(0.2, 0, 0.3, 20);
    const b0 = pose(c); await D.grip('right', true); const j0 = jump(b0, pose(c));
    const q0 = pose(c).q; await put(0.5, 0, 0.3, 40); const s1 = c.scale.x;
    await put(0.5, Math.PI * 40 / 180, 0.3, 40); const turned = q0.angleTo(pose(c).q);
    await put(0.3, Math.PI * 40 / 180, 0.3, 30); const s2 = c.scale.x;
    const b1 = pose(c); await D.grip('right', false); const j1 = jump(b1, pose(c)), stays = c.parent === L.controller && !R.holding;
    await D.grip('left', false); await D.settle();
    const rest = c.position.y - 0.88, half = 0.06 * c.scale.x, free = c.parent.name === 'world';
    await D.home(); await D.tidy();
    return [near(s1, 2.5, 0.02) && near(s2, 1.5, 0.02) && near(turned, 40 * Math.PI / 180, 0.01) && j0[0] < 1e-4 && j1[0] < 1e-4 && stays && free && near(rest, half, 0.01) && c.scale.x === 1,
      `hands ×2.50 apart, cube ×${s1.toFixed(2)}; back to ×1.50, cube ×${s2.toFixed(2)}; hands turned 40.0°, cube ${deg(turned)}; second grip jumped ${mm(j0[0])}, letting one hand go ${mm(j1[0])}; rests on the table at its new size (${mm(rest)} against ${mm(half)})`];
  };

  T.roll = async () => {
    // both wrists rolled about the line between the hands
    const c = M1.room.cubes[1], p = D.world(c).add(D.V(0, 0, 0)), T3 = M1.THREE;
    const put = roll => { for (const [s, x] of [['left', -0.1], ['right', 0.1]]) { D.place(s, p.clone().add(D.V(x, 0, 0)), p); const h = D.hold[s]; h.q = D.turnDevice(new T3.Quaternion().setFromAxisAngle(D.V(1, 0, 0), roll)).multiply(D.turnDevice(new T3.Quaternion()).invert()).multiply(h.q); D.pose(s); } };
    put(0); await D.step(3); await D.grip('left', true); await D.grip('right', true); const q0 = pose(c).q;
    for (let i = 1; i <= 30; i++) { put(i / 30 * Math.PI / 4); await D.step(); }
    const a = q0.angleTo(pose(c).q); await D.grip('right', false); await D.grip('left', false); await D.home(); await D.settle(); await D.tidy();
    return [near(a, Math.PI / 4, 0.02), `wrists rolled 45.0°, cube ${deg(a)}`];
  };

  T.reset = async () => { face(0); xr.recenter(); await D.step(10); if (!M1.panel.visible) await D.tap('right', 'a-button'); if (!M1.diagnostics.visible) await D.tap('right', 'b-button'); await D.home(); };
  const face = yaw => { const q = new M1.THREE.Quaternion().setFromAxisAngle(D.V(0, 1, 0), yaw); xr.quaternion.set(q.x, q.y, q.z, q.w); };
  T.walk = async () => {
    const out = []; let ok = true; const h = M1.head, S = Math.round(CLOCK.hz);
    for (const yaw of [0, Math.PI / 2, -2.2]) {
      const base = h.yaw; face(yaw); await D.step(2); const p = h.position.clone(), w = h.yaw;
      await D.stick('left', 0, -1, S); await D.stick('left', 0, 0, 2);
      const d = h.position.clone().sub(p), off = d.angleTo(D.V(-Math.sin(w), 0, -Math.cos(w)));
      out.push(`looking ${deg(yaw)}: ${d.length().toFixed(2)} m in 1 s, ${deg(off)} from the gaze`); ok &&= near(d.length(), 1.5, 0.05) && off < 0.01;
      await D.stick('left', 0, 1, S); await D.stick('left', 0, 0, 2);
    }
    face(0); await D.step(2);
    const p = h.position.clone(); await D.stick('left', 0.12, -0.1, S); const creep = h.position.distanceTo(p); await D.stick('left', 0, 0, 2);
    await D.stick('left', 1, 0, S * 6); const edge = Math.hypot(h.position.x, h.position.z); await D.stick('left', 0, 0, 2);
    await D.stick('left', -1, 0, Math.round(S * edge / 1.5)); await D.stick('left', 0, 0, 2);
    ok &&= creep < 1e-6 && near(edge, 4, 0.01);
    return [ok, out.join('; ') + `; a worn stick resting at 0.16 moves him ${mm(creep)}; stops at the ring (${edge.toFixed(2)} m)`];
  };

  T.turn = async () => {
    const h = M1.head, p = h.position.clone(), out = []; let ok = true;
    for (const [x, want] of [[1, -30], [1, -30], [-1, 30], [-1, 30]]) {
      const a = M1.rig.rotation.y; await D.stick('right', x, 0.1, 60); const d = (M1.rig.rotation.y - a) * 180 / Math.PI; await D.stick('right', 0, 0, 4);
      out.push(d.toFixed(1) + '°'); ok &&= near(d, want, 0.01);
    }
    const slip = h.position.distanceTo(p);
    return [ok && slip < 1e-3, `held for 60 frames each: ${out.join(', ')}; head moved ${mm(slip)}`];
  };

  T.teleport = async () => {
    const h = M1.head, out = []; let ok = true;
    const go = async (at) => { D.place('right', D.rest('right'), at); await D.step(2); await D.stick('right', 0.1, -1, 6); const w = M1.walker, s = { arc: w.arc.visible, land: w.landing?.clone() || null }; const p = h.position.clone(); await D.stick('right', 0, 0, 3); return { ...s, moved: h.position.distanceTo(p), end: h.position.clone(), after: w.arc.visible }; };
    const table = await go(D.V(0, 0.88, -0.7)); ok &&= table.arc && !table.land && table.moved < 1e-6; out.push(`onto the table: ${table.land ? 'landed' : 'refused'}`);
    const a = await go(D.rest('right').add(D.V(0.55, 0.12, -1)));
    ok &&= a.arc && a.land && Math.hypot(a.end.x - a.land.x, a.end.z - a.land.z) < 1e-3 && !a.after; out.push(a.land ? `landed ${mm(Math.hypot(a.end.x - a.land.x, a.end.z - a.land.z))} from the ring, ${a.moved.toFixed(2)} m away` : 'no landing');
    const p = h.position.clone(), far = await go(p.clone().add(D.V(3, 1.6, 0.5))); ok &&= far.arc && !far.land && far.moved < 1e-6; out.push(`beyond the ring: ${far.land ? 'landed' : 'refused'}, moved ${mm(far.moved)}`);
    // back to the table
    const back = await go(D.V(0, 0.75, 0.0)); out.push(`back: ${Math.hypot(back.end.x, back.end.z).toFixed(2)} m from the start`);
    await D.home();
    return [ok, out.join('; ')];
  };

  T.panels = async () => {
    const out = []; let ok = true; const P = M1.panel, G = M1.diagnostics;
    const at = D.world(P.object).clone(), h = M1.head;
    for (const [side, a, b] of [['right', 'a-button', 'b-button'], ['left', 'x-button', 'y-button']]) {
      const s = [P.visible, G.visible]; await D.tap(side, a); s.push(P.visible); await D.tap(side, b); s.push(G.visible);
      // a hidden panel must not stop the laser
      const spot = D.world(P.object); D.place(side, D.rest(side), spot); await D.step(2); const through = D.slot(side).hit?.object.name || 'nothing';
      await D.tap(side, a); await D.tap(side, b); const back = [P.visible, G.visible];
      D.place(side, D.rest(side), D.world(P.object)); await D.step(2); const again = D.slot(side).hit?.object.name, d = D.world(P.object).distanceTo(h.position);
      ok &&= s.join() === 'true,true,false,false' && through !== 'test panel' && back.every(Boolean) && again === 'test panel';
      out.push(`${side}: hidden, laser passes to ${through}, brought back at ${d.toFixed(2)} m`);
    }
    await D.home();
    return [ok, out.join('; ')];
  };

  T.follow = async () => {
    // walk away; the diagnostics come along, and a panel left behind is brought by one press
    const h = M1.head, G = M1.diagnostics.object; face(Math.PI); await D.step(2); await D.stick('left', 0, -1, 72 * 2); await D.stick('left', 0, 0, 120);
    const d = Math.hypot(G.position.x - h.position.x, G.position.z - h.position.z); await D.tap('right', 'a-button');
    const e = Math.hypot(M1.panel.object.position.x - h.position.x, M1.panel.object.position.z - h.position.z), v = M1.panel.visible;
    await D.stick('left', 0, 1, 72 * 2); await D.stick('left', 0, 0, 2); face(0); await D.step(120);
    return [near(d, 1.2, 0.08) && v && near(e, 1, 0.02), `after 3 m the diagnostics are ${d.toFixed(2)} m from him, one press of A brings the panel to ${e.toFixed(2)} m`];
  };

  T.reconnect = async () => {
    const out = []; let ok = true; const c = M1.room.cubes[0]; await D.home();
    D.place('right', D.rest('right'), D.world(c)); await D.step(3); await D.grip('right', true); const had = D.slot('right')?.holding?.name;
    xr.controllers.right.connected = false; await D.step(4); const free = c.parent.name, gone = !D.slot('right');
    xr.controllers.right.updateButtonValue('squeeze', 0); xr.controllers.left.connected = false; await D.step(4);
    // come back in the other order, so that they swap places inside three.js
    const was = 'left first'; xr.controllers.right.connected = true; await D.step(4); xr.controllers.left.connected = true; await D.step(4); await D.settle();
    const order = M1.input.slots.map(s => s.side).join();
    const a = M1.rig.rotation.y; await D.stick('right', 1, 0, 5); await D.stick('right', 0, 0, 3); const turned = Math.abs(M1.rig.rotation.y - a) > 0.5; await D.stick('right', -1, 0, 5); await D.stick('right', 0, 0, 3);
    const p = M1.head.position.clone(); await D.stick('left', 0, -1, 20); await D.stick('left', 0, 1, 20); await D.stick('left', 0, 0, 2);
    await D.tidy('left'); D.place('right', D.rest('right'), D.world(c)); await D.step(3); await D.grip('right', true); const again = D.slot('right').holding?.name; await D.grip('right', false); await D.home(); await D.settle(); await D.tidy();
    ok = had === 'Red cube' && free === 'world' && gone && turned && again === 'Red cube';
    return [ok, `switched off while holding ${had}: cube back in the ${free}; back on in the order ${order}: right stick turns ${turned}, right grip takes ${again}`];
  };

  T.hands = async () => {
    xr.primaryInputMode = 'hand'; await D.step(8);
    const slots = M1.input.slots.filter(s => s.source), bare = slots.filter(s => s.isHand).length, b = M1.panel.buttons[0], n = b.count, c = M1.room.cubes[1], hand = xr.hands.right;
    const point = (from, at) => { const T3 = M1.THREE, q = new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().lookAt(from, at, D.V(0, 1, 0))), p = D.toDevice(from), r = D.turnDevice(q); hand.position.set(p.x, p.y, p.z); hand.quaternion.set(r.x, r.y, r.z, r.w); };
    // the pointing ray of an emulated hand is not its own axis: correct for the difference
    const aim = async at => { let goal = at.clone(); const from = D.rest('right'); for (let i = 0; i < 6; i++) { point(from, goal); await D.step(2); const s = M1.input.slots.find(k => k.source?.handedness === 'right'), o = D.V().setFromMatrixPosition(s.controller.matrixWorld), d = D.V(0, 0, -1).transformDirection(s.controller.matrixWorld), reach = o.distanceTo(at); goal.add(at.clone().sub(o.addScaledVector(d, reach))); } };
    const pinch = async v => { hand.updatePinchValue(v); await D.step(4); };
    await aim(D.centre(M1.panel, b)); await pinch(1); await pinch(0); const pressed = b.count - n; await D.settle();
    await aim(D.world(c)); await pinch(1); const s = M1.input.slots.find(k => k.source?.handedness === 'right'), held = s.holding?.name; await pinch(0); const free = !s.holding && c.parent.name === 'world';
    xr.primaryInputMode = 'controller'; await D.step(8); const back = M1.input.slots.filter(k => k.source && !k.isHand).length; await D.settle(); await D.home(); await D.tidy();
    return [bare === 2 && pressed === 1 && held === 'Green cube' && free && back === 2, `${bare} of 2 hands seen; a pinch pressed the button ${pressed} time; pinch and hold took the ${held}; back to ${back} of 2 controllers`];
  };

  T.blur = async () => {
    // the Meta menu opens while a cube is in the hand and the grip is let go behind it
    const c = M1.room.cubes[2]; D.place('right', D.rest('right'), D.world(c)); await D.step(3); await D.grip('right', true); const had = D.slot('right').holding?.name;
    xr.updateVisibilityState('visible-blurred'); await D.step(20); const n = M1.panel.buttons.map(b => b.count).join();
    xr.controllers.right.updateButtonValue('squeeze', 0); await D.step(10); xr.updateVisibilityState('visible'); await D.step(40);
    const free = !D.slot('right').holding && c.parent.name === 'world'; await D.settle(); await D.home(); await D.tidy();
    return [had === 'Blue cube' && free, `held ${had}, menu opened, grip let go, menu closed: cube ${free ? 'was released, not stuck' : 'is stuck to the hand'}`];
  };

  // starts seated, then stands up
  T.standsUp = async () => {
    xr.position.set(0, 1.18, 0); xr.recenter(); await D.step(12); const a = M1.head.position.y, r = M1.rig.position.y;
    xr.position.set(0, 1.64, 0); await D.step(Math.round(CLOCK.hz * 1.6)); const b = M1.head.position.y;
    xr.position.set(0, 1.62, 0); await D.step(4); xr.recenter(); await D.step(12);
    return [near(a, 1.55, 0.01) && near(r, 0.37, 0.01) && near(b, 1.64, 0.01), `seated eyes at 1.18 m see from ${a.toFixed(2)} m; after standing up, eyes at 1.64 m see from ${b.toFixed(2)} m`];
  };

  T.recentre = async () => {
    await D.stick('left', 1, 0, 90); await D.stick('left', 0, 0, 2); await D.stick('right', 1, 0, 5); await D.stick('right', 0, 0, 3);
    const before = Math.hypot(M1.head.position.x, M1.head.position.z); xr.recenter(); await D.step(10);
    const d = Math.hypot(M1.head.position.x, M1.head.position.z); await D.home();
    return [d < 0.01 && Math.abs(M1.head.yaw) < 0.01, `${before.toFixed(2)} m away and turned; after holding the Meta button ${mm(d)} from the start, facing the table within ${deg(Math.abs(M1.head.yaw))}`];
  };

  // the eight tasks of the panel, done in one go with a trembling hand and a worn stick
  T.acceptance = async () => {
    const P = M1.panel, done = () => P.finished; D.noise = 1; const start = done();
    await D.home(); await D.tidy('right');
    for (const c of M1.room.cubes) { D.place('right', D.rest('right'), D.world(c)); await D.step(4); await D.grip('right', true); await D.step(10); await D.grip('right', false); await D.settle(); }
    await D.tidy('left');
    const c = M1.room.cubes[0], p = D.world(c), v = D.V(-1.5, 1.5, -2); D.place('right', p.clone().add(D.V(0, 0.05, 0.12)), p); await D.step(4); await D.grip('right', true);
    const q = p.clone().add(D.V(0, 0.4, 0.12)); D.place('right', q, q.clone().add(D.V(0, 0, -1))); await D.step(10); for (let i = 0; i < 10; i++) { q.addScaledVector(v, 1 / CLOCK.hz); D.place('right', q, q.clone().add(D.V(0, 0, -1))); await D.step(); } xr.controllers.right.updateButtonValue('squeeze', 0); await D.step(3);
    await D.home(); await D.tidy('left');
    const g = D.world(M1.room.cubes[1]), grab2 = d => { D.place('left', g.clone().add(D.V(-d, 0.02, 0.02)), g); D.place('right', g.clone().add(D.V(d, 0.02, 0.02)), g); };
    grab2(0.09); await D.step(4); await D.grip('left', true); await D.grip('right', true); for (let i = 0; i < 20; i++) { grab2(0.09 + 0.008 * i); await D.step(); } await D.grip('right', false); await D.grip('left', false); await D.home();
    await D.stick('left', 0.05, -0.95, 80); await D.stick('left', 0.05, 0.03, 4);
    await D.stick('right', 0.9, 0.1, 6); await D.stick('right', 0.04, 0.05, 4);
    D.place('right', D.rest('right'), D.rest('right').add(D.V(0.2, 0.1, 1).applyAxisAngle(D.V(0, 1, 0), M1.head.yaw))); await D.step(2); await D.stick('right', 0.1, -0.95, 8); await D.stick('right', 0.03, 0.05, 4);
    D.noise = 0; await D.home(); xr.recenter(); await D.step(10); await D.tidy();
    return [done() === 8, `${done()} of 8, open: ${P.tasks.filter(t => t.done.size < t.need).map(t => t.id).join(', ') || 'none'}`];
  };
})();
