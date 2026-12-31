// The change of scale: how the visitor goes from one stop of the journey to the next. Every later stop calls this.
//
// The room and the visitor stay life size. What changes is the magnification of the molecular world. So everything that his
// own body measures in metres stays right at every stop, without a second set of numbers: how fast he walks, how far he
// reaches, where a jump may land, how far off the panels stand, the near and the far plane of his view. In the molecular
// world each of them changes with the magnification, and nanometres() says to what.
//
// A stop:  { key, magnification, world }. world: what is seen there, or null when nothing of it is large enough.
// A world: { group, magnification, at }. The group is built in the room at its full size. It has that size at this
// magnification, and grows from, and shrinks to, the place `at` on the floor. A world that is not at its own stop is smaller
// or larger, as the magnification says, and it is not drawn when it is too small to be seen or far too large.
import * as THREE from 'three';

export const SECONDS = 2.5;                                       // how long a move takes
const SMALLEST = 3e-4, LARGEST = 40;                              // of its full size. The smallest is under a millimetre for the whole receptor
const STEP = 0.05;                                                // seconds; after a late frame the picture goes on from where it was, it does not jump
const SLIDE = 0.42;                                               // the part of the move in which he is brought to his place, if he has to be. Nothing has grown yet by then
const UP = new THREE.Vector3(0, 1, 0);

export const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// How much of the way has gone, counted in powers of ten. At an end where a world is seen it slows down twice as gently.
// The powers of ten in between, where nothing is large enough to be seen, go by quickly.
function part(t, seenAtStart, seenAtEnd) {
  const s = smooth(t), slow = 1 - (1 - s) * (1 - s);
  if (seenAtStart && seenAtEnd) return s < 0.5 ? 2 * s * s : 1 - 2 * (1 - s) * (1 - s);
  return seenAtEnd ? slow : seenAtStart ? s * s : s;
}

export class Travel {
  // rig, head: the visitor. on: { start(from, to), end(stop, facts) }
  constructor({ rig, head, stops, start, seconds = SECONDS, on = {} }) {
    Object.assign(this, { rig, head, stops, seconds, on });
    this.worlds = [...new Set(stops.map(s => s.world).filter(Boolean))];
    for (const w of this.worlds) { w.turn = 0; w.k = 1; }
    this.way = null; this.done = [];                              // done: what every move really took, for the report
    this.set(start);
  }

  get moving() { return !!this.way; }
  get t() { return this.way ? this.way.t : 0; }                   // 0 to 1, how much of the time of this move has gone
  here(key) { return !this.way && this.stop.key === key; }
  find(key) { const s = this.stops.find(k => k.key === key); if (!s) throw new Error(`there is no stop called ${key}`); return s; }
  nanometres(metres) { return metres / this.magnification * 1e9; }      // a length in the room, told in the molecular world as it is now

  // Put every world at this magnification. At its own one a world stands exactly as it was built.
  show(magnification) {
    this.magnification = magnification;
    for (const w of this.worlds) {
      const k = w.k = magnification / w.magnification, g = w.group;
      g.visible = k >= SMALLEST && k <= LARGEST;
      g.quaternion.setFromAxisAngle(UP, w.turn); g.scale.setScalar(k);
      g.position.copy(w.at).applyAxisAngle(UP, w.turn).multiplyScalar(-k).add(w.at);
      g.updateMatrixWorld(true);
    }
  }
  // a place in the room, told in the frame that this world was built in, and back
  into(world, at) { return at.sub(world.at).applyAxisAngle(UP, -world.turn).divideScalar(world.k).add(world.at); }
  outOf(world, at) { return at.sub(world.at).multiplyScalar(world.k).applyAxisAngle(UP, world.turn).add(world.at); }

  // a place in the room that belongs to this world but is not magnified: where it is when the world has been turned
  turnAbout(world, at) { return at.sub(world.at).applyAxisAngle(UP, world.turn).add(world.at); }

  // at once, and only while he sees nothing of it: before a visit begins and after it has ended
  set(key) { this.way = null; this.stop = this.find(key); this.show(this.stop.magnification); }

  // Set off. to: { x, z }, where he will stand, if he cannot stay where he is. It says no while a move is on.
  go(key, to = null) {
    const stop = this.find(key), h = this.head.position;
    if (this.way || stop === this.stop) return false;
    this.way = { from: this.stop, to: stop, t: 0, x: to ? to.x - h.x : 0, z: to ? to.z - h.z : 0, slid: 0, began: 0, last: 0, longest: 0 };
    this.on.start?.(this.stop, stop);
    return true;
  }

  // once a frame. now: the time that the headset gives this frame, in ms
  update(dt, now) {
    const w = this.way;
    if (!w) return;
    if (w.last) w.longest = Math.max(w.longest, now - w.last); else w.began = now - dt * 1000;
    w.last = now;
    w.t = Math.min(1, w.t + Math.min(dt, STEP) / this.seconds);
    this.slide(smooth(w.t / SLIDE));
    if (w.t === 1) return this.arrive(true);
    this.show(w.from.magnification * (w.to.magnification / w.from.magnification) ** part(w.t, !!w.from.world, !!w.to.world));
  }
  // along the floor, straight, never turned and never up or down
  slide(s) {
    const w = this.way, d = s - w.slid;
    w.slid = s;
    if (!d || !(w.x || w.z)) return;
    this.rig.position.x += w.x * d; this.rig.position.z += w.z * d;
    this.head.position.x += w.x * d; this.head.position.z += w.z * d;
  }
  // whole: he has seen all of it
  arrive(whole) {
    const w = this.way;
    this.slide(1);
    this.way = null; this.stop = w.to; this.show(w.to.magnification);
    const facts = { from: w.from.key, to: w.to.key, whole, seconds: (w.last - w.began) / 1000, longest: w.longest, slid: Math.hypot(w.x, w.z), scale: w.to.world?.group.scale.x ?? null };
    this.done.push(facts);
    this.on.end?.(w.to, facts);
  }
  finish() { if (this.way) this.arrive(false); }                  // the visit ends on the way

  // How will it be at the end of this move? The worlds and the visitor are put there, the question is asked, and all is put
  // back, before anything is drawn.
  ahead(question) {
    const w = this.way;
    if (!w) return question();
    const h = this.head.position, x = w.x * (1 - w.slid), z = w.z * (1 - w.slid), now = this.magnification;
    h.x += x; h.z += z; this.show(w.to.magnification);
    try { return question(); } finally { h.x -= x; h.z -= z; this.show(now); }
  }
}
