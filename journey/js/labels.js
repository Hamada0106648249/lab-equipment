// Labels. Nothing in these scenes should be an unexplained coloured ball.
// Three kinds: a permanent name on the main parts, a pin you can point at for the detail,
// and an amber caution wherever something is modelled rather than measured.
import * as T from '../lib/three.min.js';
import { Panel, C, font, rr, wrapText } from './gfx.js';

const INK = '#0f2230', TEAL = '#0f8f93', CARE = '#d2651a';

class Plate extends Panel {
  constructor(text, sub, kind) {
    const nl = sub ? (sub.length > 54 ? 3 : sub.length > 26 ? 2 : 1) : 0;
    super(.40, .40 * (72 + nl * 30) / 520, 520, { alpha: true });
    this.mesh.renderOrder = 26; this.mesh.material.depthTest = false;
    this.paint = (x, w, h) => {
      x.clearRect(0, 0, w, h);
      rr(x, 0, 0, w, h, 14, kind === 'care' ? '#2a1708f2' : '#0d1f2bf2');
      x.fillStyle = kind === 'care' ? CARE : TEAL; x.fillRect(0, 0, 8, h);
      font(x, 27, 700); x.fillStyle = '#fff'; x.fillText(text, 22, 42, w - 40);
      if (sub) { font(x, 21, 500); x.fillStyle = kind === 'care' ? '#f0c89a' : '#9fc3cb'; wrapText(x, sub, 22, 76, w - 40, 27, 3); }
    };
    this.draw();
  }
}

export class Labels {
  constructor(app) {
    this.app = app; this.group = null; this.items = []; this.notes = [];
    this.dot = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9),
      new T.MeshBasicMaterial({ color: 0x8fe8e0, toneMapped: false, transparent: true, opacity: .92 }), 64);
    this.dot.frustumCulled = false; this.dot.count = 0; app.scene.add(this.dot);
    this.ring = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9),
      new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: .20, depthWrite: false }), 64);
    this.ring.frustumCulled = false; this.ring.count = 0; this.ring.renderOrder = 4; app.scene.add(this.ring);
    this.lineMat = new T.LineBasicMaterial({ color: 0xbfe6ea, transparent: true, opacity: .5, depthTest: false });
    this.hover = new Plate('', '', 'fact'); this.hover.mesh.visible = false; app.scene.add(this.hover.mesh);
    this.hoverFor = null;
    this.v = new T.Vector3(); this.m = new T.Matrix4();
  }
  use(group) { this.group = group; }
  // list items: { p:[x,y,z] in model space, name, sub, kind:'fact'|'care', fixed:true to show a permanent plate }
  set(list) {
    for (const n of this.notes) { this.app.scene.remove(n.mesh); if (n.line) this.app.scene.remove(n.line); }
    this.notes = []; this.items = list || [];
    for (const it of this.items) {
      if (!it.fixed) continue;
      const pl = new Plate(it.name, it.sub, it.kind);
      const g = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]);
      const line = new T.Line(g, this.lineMat); line.renderOrder = 5; line.frustumCulled = false;
      this.app.scene.add(pl.mesh, line);
      this.notes.push({ mesh: pl.mesh, line, it });
    }
    this.hover.mesh.visible = false; this.hoverFor = null; this.stuck = null;
    this.dot.count = this.items.length; this.ring.count = this.items.length;
    this.dot.instanceMatrix.needsUpdate = true;
    // the pointer asks for these, in world space
    this.stuck = null;
    this.app.input.pins = () => this.items.map(it => ({
      pos: () => this.world(it.p), r: .05, label: () => it.name, sub: () => it.sub, item: it,
      // pressing a pin keeps its note open, so a student can read it without holding the controller still
      fire: p => { p?.pulse?.(.45, 28); this.stuck = this.stuck === it ? null : it; }
    }));
  }
  world(p) { return this.v.set(p[0], p[2], -p[1]).applyMatrix4(this.group.matrixWorld).clone(); }
  update() {
    if (!this.group) return;
    const head = this.app.input.head, S = new T.Vector3(1, 1, 1);
    this.group.updateMatrixWorld();
    this.items.forEach((it, i) => {
      const w = this.world(it.p), d = Math.max(.35, w.distanceTo(head));
      const r = Math.min(.05, .016 * d);
      this.m.compose(w, new T.Quaternion(), S.set(r, r, r)); this.dot.setMatrixAt(i, this.m);
      this.m.compose(w, new T.Quaternion(), S.set(r * 2.1, r * 2.1, r * 2.1)); this.ring.setMatrixAt(i, this.m);
    });
    this.dot.instanceMatrix.needsUpdate = true; this.ring.instanceMatrix.needsUpdate = true;

    // permanent plates stand a little above their part and always face the visitor
    for (const n of this.notes) {
      const w = this.world(n.it.p), off = n.it.off || [0, .34, 0];
      const q = w.clone().add(new T.Vector3(off[0], off[1], off[2]));
      n.mesh.position.copy(q); n.mesh.lookAt(head);
      const sc = Math.max(.6, Math.min(1.7, q.distanceTo(head) / 1.5)); n.mesh.scale.setScalar(sc);
      const pts = n.line.geometry.attributes.position;
      pts.setXYZ(0, w.x, w.y, w.z); pts.setXYZ(1, q.x, q.y - n.mesh.geometry.parameters.height * sc * .5, q.z);
      pts.needsUpdate = true; n.line.geometry.computeBoundingSphere();
    }

    // whatever the pointer is on gets the full note beside it
    let hit = null;
    for (const p of [...this.app.input.xr, this.app.input.mouse]) if (p.active && p.hit?.type === 'pin') { hit = p.hit.item.item; break; }
    if (!hit) hit = this.stuck;                       // a pressed pin stays open until it is pressed again
    if (hit !== this.hoverFor) {
      this.hoverFor = hit;
      if (hit) { this.app.scene.remove(this.hover.mesh); this.hover = new Plate(hit.name, hit.sub, hit.kind); this.app.scene.add(this.hover.mesh); }
      this.hover.mesh.visible = !!hit;
    }
    if (hit) {
      const w = this.world(hit.p);
      this.hover.mesh.position.copy(w).add(new T.Vector3(0, .17, 0));
      this.hover.mesh.lookAt(head);
      this.hover.mesh.scale.setScalar(Math.max(.7, Math.min(2, w.distanceTo(head) / 1.4)));
    }
  }
}
