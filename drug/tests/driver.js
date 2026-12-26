// Drives the emulated Quest 3 the way a person does: moves the controllers, pulls triggers and grips, pushes sticks.
// It reads the page's state to judge the result. It never calls a method of the page.
(() => {
  // ---- a clock the test advances, so that every frame is one headset frame however slow this machine is
  const real = { raf: window.requestAnimationFrame.bind(window), timeout: window.setTimeout.bind(window) };
  const C = window.CLOCK = { now: 1000, hz: 72, queue: new Map(), id: 0, manual: false };
  const realNow = performance.now.bind(performance);
  performance.now = () => C.manual ? C.now : realNow();
  window.requestAnimationFrame = f => { if (!C.manual) return real.raf(t => f(t)); C.queue.set(++C.id, f); return C.id; };
  window.cancelAnimationFrame = i => C.queue.delete(i);
  const breathe = () => new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });

  const D = window.D = {
    noise: 0, hold: {}, sticks: {},
    async step(n = 1) {
      for (let i = 0; i < n; i++) {
        C.now += 1000 / C.hz;
        if (D.noise) for (const s of ['left', 'right']) D.pose(s);
        const run = [...C.queue.values()]; C.queue.clear();
        for (const f of run) f(C.now);
        await breathe();
      }
    },
    async until(test, max = 400) { for (let i = 0; i < max; i++) { if (test()) return i; await D.step(); } return -1; },
    V: (...a) => new M1.THREE.Vector3(...a),
    world: o => o.getWorldPosition(D.V()),
    // the world as the headset sees it: the page may have moved and turned its visitor
    toDevice(v) { return v.clone().applyMatrix4(M1.rig.matrixWorld.clone().invert()); },
    turnDevice(q) { return M1.rig.getWorldQuaternion(new M1.THREE.Quaternion()).invert().multiply(q); },
    pose(side) {
      const h = D.hold[side]; if (!h) return;
      const c = xr.controllers[side], p = h.p, q = h.q, k = D.noise, g = () => (Math.random() + Math.random() + Math.random() - 1.5) * k;
      c.position.set(p.x + g() * 0.0015, p.y + g() * 0.0015, p.z + g() * 0.0015);
      const j = new M1.THREE.Quaternion().setFromEuler(new M1.THREE.Euler(g() * 0.007, g() * 0.007, g() * 0.007)).premultiply(q);
      c.quaternion.set(j.x, j.y, j.z, j.w);
    },
    // put a controller at a place in the world, pointing at another place
    place(side, from, at) {
      const T = M1.THREE, m = new T.Matrix4().lookAt(from, at, D.V(0, 1, 0)), q = new T.Quaternion().setFromRotationMatrix(m);
      D.hold[side] = { p: D.toDevice(from), q: D.turnDevice(q) }; D.pose(side);
    },
    // a natural hand position: beside the chest, a little forward
    rest(side) {
      const h = M1.head, s = side === 'left' ? -1 : 1, y = h.yaw, f = D.V(-Math.sin(y), 0, -Math.cos(y)), r = D.V(Math.cos(y), 0, -Math.sin(y));
      return h.position.clone().addScaledVector(r, 0.2 * s).addScaledVector(f, 0.18).add(D.V(0, -0.38, 0));
    },
    slot: side => M1.input.slots.find(s => s.source?.handedness === side),
    async button(side, id, on, frames = 4) {
      const c = xr.controllers[side], a = c.getButtonValue(id);
      for (let i = 1; i <= frames; i++) { c.updateButtonValue(id, a + ((on ? 1 : 0) - a) * i / frames); await D.step(); }
      await D.step(2);
    },
    trigger: (side, on) => D.button(side, 'trigger', on),
    grip: (side, on, frames) => D.button(side, 'squeeze', on, frames),
    async tap(side, id) { xr.controllers[side].updateButtonValue(id, 1); await D.step(4); xr.controllers[side].updateButtonValue(id, 0); await D.step(4); },
    async stick(side, x, y, frames = 1) { xr.controllers[side].updateAxes('thumbstick', x, y); await D.step(frames); },
    centre(panel, b) { return panel.object.localToWorld(panel.centre(b)); },
    async settle() { await D.until(() => M1.physics.items.every(i => i.state === 'free' && i.body.velocity.length() < 0.03), 500); await D.step(10); },
    // call every cube back by pressing its button
    async tidy(side = 'right') {
      for (const b of M1.panel.buttons) { D.place(side, D.rest(side), D.centre(M1.panel, b)); await D.step(2); await D.trigger(side, true); await D.trigger(side, false); }
      await D.settle();
    },
    async home() { for (const s of ['left', 'right']) D.place(s, D.rest(s), D.rest(s).add(D.V(0, -0.3, -0.6))); await D.step(2); },
  };
})();
