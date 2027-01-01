// The board: a surface that stands in the room, at the height and the angle of something read standing up. It carries the
// docking run, the wording that goes with it, and the plot. It does not follow the head and it is not a label.
//
// Its texture is 2400 by 1267 and costs a great deal to send to the graphics chip, so it is drawn again only when the pose
// that is chosen changes. Never once a frame, and never because a ray has wandered onto another dot: a ray moves often, and
// following it with the texture would cost more in a second than everything else on this page. Instead the dot under the ray
// is marked by a ring, which is a mesh that only moves, and named by the tag that follows the ray, which the page already has.
// The count of redraws in any ten seconds is kept, for the report and for the tests.
//
// The dots are not buttons of the panel. Panel.at() finds a button by the box around it, and boxes large enough to point at
// would overlap where two poses of one run nearly coincide. So the plot has a plane of its own in front of the face, with its
// own handlers, and a dot is found by the nearest centre. at, press and touchedBy are left to Panel, as they must be.
import * as THREE from 'three';
import { Panel, FONT } from '../m1-2/panel.js';
import { register } from '../m1-2/interactive.js';
import { pulse } from '../m1-2/input.js';
import * as Plot from './plot.js';

export const SIZE = { width: 1.8, height: 0.95, px: 2400 };
export const PLOT = { x: 1260, y: 150, w: 1080, h: 850 };         // the plot's box on the canvas
// Where the board may stand: on the side of the room away from the receptor, each facing the middle. The first is the one he
// meets when he turns round. The others are there for the case where he has walked behind the board, which would put it
// between his eyes and the pocket: then it steps to the first of these that leaves every line free.
export const STANDS = [
  { x: 0, z: 1.75 }, { x: -1.45, z: 1.3 }, { x: 1.45, z: 1.3 }, { x: -1.85, z: 0.25 }, { x: 1.85, z: 0.25 },
  { x: -2.1, z: 1.75 }, { x: 2.1, z: 1.75 }, { x: -2.4, z: -0.5 }, { x: 2.4, z: -0.5 }, { x: 0, z: 2.9 },
];
export const RING = 19;                                           // px on the canvas: how large the ring round the dot under a ray is drawn
export const MIDDLE = 1.35, TILT = -0.07;                         // metres: the middle of the board over the floor; radians: leaned back, as a board on a wall is
// The readout of the station before is allowed 7 redraws in ten seconds. This texture is far larger than that one, so the
// board holds itself well under: no more than LIMIT in any WINDOW. A change that would go over is not thrown away, it waits,
// and the next drawing shows the state as it is then. So a visitor who pulls the trigger on dot after dot always ends with
// the right thing on the board, and the chip is never asked for more than LIMIT of these in ten seconds.
export const WINDOW = 10000, LIMIT = 5;
const READ = { near: 0.55, far: 2.1, square: 0.7, facing: 0.75 };  // metres from the face, radians off its normal, and radians between the way he looks and the board
const INK = '#14222d', DIM = '#50636d', PAPER = '#f7f9fa';

const wrap = (g, text, width) => {                                // text into lines that fit, by measuring
  const out = [];
  for (const part of text.split('\n')) {
    let line = '';
    for (const word of part.split(' ')) {
      const longer = line ? line + ' ' + word : word;
      if (line && g.measureText(longer).width > width) { out.push(line); line = word; } else line = longer;
    }
    out.push(line);
  }
  return out;
};

export class Board extends Panel {
  // data: data/docking.json as it came. colours: the carbon colour of each molecule. hasPose(who, rank): are coordinates stored?
  // words: the lines of the left column. on: { chose(dot), missing(dot) }
  constructor({ data, colours, hasPose, words, on = {} }) {
    super({ name: 'board', ...SIZE, edge: 0x2b3a44 });
    this.on = on; this.words = words; this.data = data;
    this.plot = Plot.layout(data, PLOT, colours, hasPose);
    this.chosen = null; this.over = new Map(); this.message = null;
    this.redraws = 0; this.times = []; this.busiest = 0; this.held = 0; this.smallest = 27; this.drawnMessage = null; this.spot = null;

    // the plane that the rays meet, a hair in front of the face, exactly over the plot
    const w = PLOT.w / this.W * this.width, h = PLOT.h / this.H * this.height;
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false }));
    this.sheet.name = 'plot';
    this.sheet.position.set((PLOT.x + PLOT.w / 2) / this.W * this.width - this.width / 2, this.height / 2 - (PLOT.y + PLOT.h / 2) / this.H * this.height, this.face.position.z + 0.002);
    this.object.add(this.sheet);

    // the ring that marks the dot under a ray. A mesh, so that following the ray costs nothing but a move
    const out = RING / this.W * this.width;
    this.mark = new THREE.Mesh(new THREE.RingGeometry(out * 0.66, out, 28), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95 }));
    this.mark.name = 'the dot under the ray'; this.mark.visible = false; this.mark.raycast = () => {};
    this.object.add(this.mark);
    register(this.sheet, {
      kind: 'plot', name: 'plot',
      onHover: (hit, slot) => this.pointAt(slot, this.dotAt(hit)),
      onSelect: (hit, slot) => { const d = this.dotAt(hit); if (d) this.choose(d, slot); else this.clear(slot); },
    });
  }

  // ---- where it stands. It is placed in the room, once, and then it stays.
  // The place is kept in `spot` and never in `at`: Panel.at(u, v) is the hit test, and a property of that name on the instance
  // would shadow the method and kill every button on the face. checkPanel() catches a subclass that defines at, press or
  // touchedBy on its prototype; it cannot see one assigned to the instance, so the rule is kept here by hand.
  place({ x, z }) {
    this.object.position.set(x, MIDDLE, z);
    // Object3D.lookAt turns a thing that is not a camera so that its +Z points at what it looks at, and the face of a Panel is
    // on its +Z. So this alone turns the face to the middle of the room, where the visitor is. Then it leans back a little.
    this.object.lookAt(0, MIDDLE, 0);
    this.object.rotateX(TILT);
    this.object.updateMatrixWorld(true);
    this.spot = { x, z };
  }

  // ---- the dots
  dotAt(hit) {
    if (!hit || hit.mesh !== this.sheet || !hit.uv) return null;
    return Plot.nearest(this.plot, PLOT.x + hit.uv.x * PLOT.w, PLOT.y + (1 - hit.uv.y) * PLOT.h);
  }
  // The ring follows the ray. Nothing is drawn again for this: the texture does not change when a ray moves.
  pointAt(slot, dot) {
    const was = this.over.get(slot) || null;
    if (was === (dot || null)) return;
    if (dot) this.over.set(slot, dot); else this.over.delete(slot);
    const now = this.hovered;
    this.mark.visible = !!now;
    if (now) {
      this.mark.position.set((now.cx / this.W - 0.5) * this.width, this.height / 2 - now.cy / this.H * this.height, this.face.position.z + 0.003);
      this.mark.material.color.set(now.colour);
    }
  }
  get hovered() { for (const d of this.over.values()) return d; return null; }

  choose(dot, slot) {
    pulse(slot);
    if (!dot.pose) { this.chosen = null; this.message = { dot, stored: false }; this.dirty = true; this.on.missing?.(dot); return; }
    this.chosen = dot; this.message = { dot, stored: true }; this.dirty = true;
    this.on.chose?.(dot);
  }
  clear(slot) { if (!this.chosen && !this.message) return; this.chosen = null; this.message = null; this.dirty = true; if (slot) pulse(slot); this.on.cleared?.(); }

  // what a dot is called, for the name that follows the ray. The same words the panel ticks its box by
  nameOf(dot) { return dot ? `${dot.who[0].toUpperCase()}${dot.who.slice(1)} pose ${dot.rank}` : null; }

  // ---- can he read it from where he is now? Measured from the face, not from its middle in the room. Standing before it is
  // not enough: he has to be turned towards it, or a visitor with his back to the board would be counted as reading it.
  reads(head) {
    if (!this.visible) return false;
    const to = this.object.worldToLocal(new THREE.Vector3().copy(head.position));
    const off = Math.atan2(Math.hypot(to.x, to.y), Math.abs(to.z));
    const there = this.object.position, toward = Math.atan2(there.x - head.position.x, there.z - head.position.z);
    const away = Math.abs(Math.atan2(Math.sin(toward - (head.yaw + Math.PI)), Math.cos(toward - (head.yaw + Math.PI))));
    return to.z > READ.near && to.z < READ.far && off < READ.square && away < READ.facing && Math.abs(to.x) < this.width && Math.abs(to.y) < this.height;
  }
  // the smallest letters on it, as an angle at his eyes, in degrees. The test asks for this, so it is measured and not assumed
  letters(head) {
    const d = this.object.position.distanceTo(head.position), mm = this.smallest / this.H * this.height;
    return THREE.MathUtils.radToDeg(Math.atan2(mm, Math.max(0.2, d)));
  }

  refresh(now) {
    if (!this.dirty || !this.object.visible) return;
    while (this.times.length && now - this.times[0] >= WINDOW) this.times.shift();
    if (this.times.length >= LIMIT) { this.held++; return; }     // over budget: it keeps its dirty mark and draws when the window allows
    super.refresh(now);
    this.redraws++; this.times.push(now);
    this.busiest = Math.max(this.busiest, this.times.length);
  }

  draw(g, W, H) {
    this.drawnMessage = this.message;
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';

    // ---- the left column: what the run was, in words
    g.fillStyle = INK; g.font = `700 58px ${FONT}`;
    g.fillText('The docking run', 60, 92);
    let y = 160;
    for (const { text, bold, small } of this.words) {
      const size = small ? 27 : 30;
      g.font = `${bold ? 700 : 400} ${size}px ${FONT}`;
      g.fillStyle = small ? DIM : INK;
      for (const line of wrap(g, text, 1000)) { g.fillText(line, 60, y); y += size + 10; }
      y += 16;
    }
    this.smallest = 27;

    // ---- the plot
    Plot.draw(g, this.plot, { FONT, chosen: this.chosen });

    // ---- under the plot: which dot is in hand, and whether its coordinates are stored
    const box = { x: PLOT.x, y: PLOT.y + PLOT.h + 132, w: PLOT.w };
    g.font = `500 30px ${FONT}`;
    const m = this.message, name = m && `${m.dot.who[0].toUpperCase()}${m.dot.who.slice(1)} pose ${m.dot.rank}`;
    const said = m ? (m.stored
      ? `${name}, score ${m.dot.score.toFixed(2)} and ${m.dot.asp.toFixed(2)} Å, is in the pocket, drawn as a prediction.`
      : `${name}, score ${m.dot.score.toFixed(2)} and ${m.dot.asp.toFixed(2)} Å: the pose is not stored. Its numbers are on the plot, its coordinates are not in this build, so no pose is drawn.`)
      : 'Point at a dot to name it. Pull the trigger to put that pose in the pocket.';
    g.fillStyle = m && !m.stored ? '#9a4a10' : INK;
    let my = box.y;
    for (const line of wrap(g, said, box.w)) { g.fillText(line, box.x, my); my += 38; }

    // ---- the key: a filled dot holds coordinates, a ring does not
    g.font = `400 27px ${FONT}`; g.fillStyle = DIM;
    g.fillText('Filled dot: coordinates stored, the pose can be shown.   Ring: numbers only.   White cage in the pocket: the measured crystal pose.   Coloured cage: a prediction.', box.x, H - 34, box.w);
  }
}
