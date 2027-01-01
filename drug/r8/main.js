// The tablet, the first stop of the journey itself. At human size a tablet stands before him, which he can take and look at. The
// change of scale takes him down to its surface, where bisoprolol molecules lie packed, come off one by one, and drift away. He
// can grip one that has come off, turn it, and let it go, and it drifts on.
//
// Everything imported from ../m1-2/, ../r1/, ../r2/, ../r4/, ../r5/ and ../r7/ is used as it is. One module of those needed a
// change: the check panel of ../r7/check.js has the boxes of another page. check.js in this folder takes that panel and gives it
// the boxes of this one. witness.js is this page's own, as on every page before it.
//
// What is real here: every molecule is data/bisoprolol.pdb, atom for atom. What is drawn: how they are packed, and how they come
// off and drift. Nothing here computes a rate, a time or a concentration, and none is shown.
import * as THREE from 'three';
import { Input } from '../m1-2/input.js';
import { Grabber } from '../m1-2/grab.js';
import { Walker } from '../m1-2/walk.js';
import { makeRoom, PLAY } from '../m1-2/room.js';
import { checkPanel, before } from '../m1-2/panel.js';
import { Diagnostics } from '../m1-2/diagnostics.js';
import { INTERACTIVE, register, unregister } from '../m1-2/interactive.js';
import { unlock, click } from '../m1-2/sound.js';
import { Tag } from '../r1/tag.js';
import { SCALE } from '../r2/receptor.js';
import { parsePDB, centreOf } from '../r2/mol.js';
import { Carry } from '../r4/carry.js';
import { Travel, smooth } from '../r5/travel.js';
import { makeTunnel } from '../r5/tunnel.js';
import { WristBar } from '../r5/wrist.js';
import { Narration } from '../r5/line.js';
import { Desk } from '../r5/desk.js';
import { makeFluid } from './fluid.js';
import { makeTablet, grainPicture, TABLET } from './tablet.js';
import { Solid } from './solid.js';
import { Loose, MOST } from './loose.js';
import { NAMES, NOTES } from './notes.js';
import { DeviceCheck } from './check.js';
import { Witness } from './witness.js';

const BUILD = window.BUILD, SPACE = 'local-floor', FPS = 72, PROFILES = new URL('../lib/profiles', import.meta.url).href;
const SESSION = { optionalFeatures: [SPACE, 'bounded-floor', 'layers', 'hand-tracking'] };   // the set that already opened on this headset
const UP = new THREE.Vector3(0, 1, 0), $ = id => document.getElementById(id);
const tell = (text, tone = '') => { $('note').textContent = text; $('note').className = tone; };

// ---- engine
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('s-gl').textContent = 'off'; $('s-gl').className = 'bad'; tell('This browser cannot draw 3D graphics. Open the page in the Quest 3 Browser.', 'bad'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType(SPACE);
renderer.xr.setFramebufferScaleFactor(1.15);                      // as on the page that held 72 frames a second
renderer.xr.setFoveation(0.3);
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', () => { console.error('the graphics stopped (context lost)'); tell('The graphics stopped. Reload the page.', 'bad'); });

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 60);
const rig = new THREE.Group(); rig.name = 'visitor'; rig.add(camera);
const world = new THREE.Group(); world.name = 'world';
scene.add(rig, world);
const head = { position: new THREE.Vector3(0, 1.6, 0), quaternion: new THREE.Quaternion(), yaw: 0, pitch: 0, height: 0 };

// ---- the room of Milestone 1, with its lights, and with a stand in place of the table and the cubes. Nothing here falls, so there is no physics
const room = makeRoom({ scene, world, physics: { addSolid() {}, add() {} } });
for (const o of [room.table, ...room.cubes]) { unregister(o); o.removeFromParent(); }
const grain = grainPicture(), pill = makeTablet(grain), tablet = pill.object, stand = register(pill.stand, { kind: 'table', name: 'stand' });
world.add(stand);
// The floor and the sky fill the whole view, and most of them is hidden. Drawn last, the hidden part costs nothing. And the
// shadows are drawn again only when something that throws one has moved
const sky = scene.getObjectByName('sky'); room.floor.renderOrder = 8; sky.renderOrder = 9;
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
const fluid = makeFluid({ scene, sky }); fluid.dome.renderOrder = 9; scene.add(fluid.object);
register(fluid.shell, { kind: 'fluid', name: 'fluid', onSelect: hit => openNote(hit) });

// ---- the two worlds of the change of scale. Both grow from one point, the place on the face of the tablet that he goes down to, so
// that place never moves. At human size one of them is the tablet and the other a speck. At the surface the tablet is far too
// large to be seen, and the other one is there at the size that a molecule has at every other stop: 3 cm in the room for 1 angstrom
const DATA = new URL('../data', import.meta.url).href, ANGSTROM = 1e-10, MAGNIFIED = SCALE / ANGSTROM, AT = pill.at;
const bring = async (file, how) => { const r = await fetch(`${DATA}/${file}`); if (!r.ok) throw new Error(`${file} did not arrive (${r.status})`); return r[how](); };
const [text, packing] = await Promise.all([bring('bisoprolol.pdb', 'text'), bring('packing.json', 'json')]);
const file = parsePDB(text), middle = centreOf(file), atoms = file.map(a => ({ ...a, x: a.x - middle.x, y: a.y - middle.y, z: a.z - middle.z }));
const BISOPROLOL = 0xd23c9c;                                      // the colour of its carbon atoms, as on the pages of the receptor
const solid = new Solid({ packing, atoms, carbon: BISOPROLOL, scale: SCALE, floor: AT.y });
const whole = { group: new THREE.Group(), magnification: 1, at: AT }; whole.group.name = 'world of the tablet'; whole.group.add(tablet);
const molecules = new THREE.Group(), bath = new THREE.Group(); molecules.name = 'molecular world'; bath.name = 'frame of the surface';
bath.position.copy(AT); bath.scale.setScalar(SCALE); bath.add(solid.object); molecules.add(bath); world.add(whole.group, molecules);
const cell = { group: molecules, magnification: MAGNIFIED, at: AT };
solid.wall.material.uniforms.uGrain.value = grain;
const wallAt = new THREE.Group(); wallAt.name = 'plane of the surface'; wallAt.position.copy(AT); wallAt.add(solid.wall); world.add(wallAt);      // it is life size, and only its picture grows
for (const o of [solid.object, solid.wall]) register(o, { kind: 'surface', name: 'surface', onSelect: hit => openNote(hit) });
const FRONT = 0.6, ROOMY = 1.5, EYES = 1.65;                      // radians: up to here to the side he still stands before the surface; metres: his eyes from the point he goes down to, at least; how high they are
const RIGHT = { angle: -0.8, distance: 1.15, drop: 0.24 };        // where the check stands: on the right. The line to the tablet, and to the surface, stays free
const loose = new Loose({ atoms, carbon: BISOPROLOL, frame: bath, scale: SCALE, solid, on: { select: hit => openNote(hit) },
  stood: { eyes: new THREE.Vector3(0, EYES - AT.y, ROOMY), keep: [{ to: new THREE.Vector3(-Math.sin(RIGHT.angle) * RIGHT.distance, EYES - AT.y - RIGHT.drop, ROOMY - Math.cos(RIGHT.angle) * RIGHT.distance), wide: 0.44 }] } }); loose.low = AT.y; scene.add(loose.mesh);

const count = n => (n >= 1e9 ? `${+(n / 1e9).toPrecision(3)} billion` : n >= 1e6 ? `${+(n / 1e6).toPrecision(3)} million` : Math.round(n).toLocaleString('en-US'));
const LINES = { human: 'Human size. The molecular world is at its true size, magnification 1.', surface: `The surface of the tablet, magnified ${count(MAGNIFIED)} times.` };
const travel = new Travel({ rig, head, start: 'surface', stops: [{ key: 'human', magnification: 1, world: whole }, { key: 'surface', magnification: MAGNIFIED, world: cell }],
  on: { start: (from, to) => setOff(from, to), end: (stop, facts) => arrived(stop, facts) } });
const small = () => !travel.here('surface');                      // too small, or on the way: nothing molecular can be pointed at or taken
const tunnel = makeTunnel(); scene.add(tunnel.object);
// The surface was laid out where the world was built. A place in the room is told in that frame first: metres from AT, x to the
// right, y up, z out of the solid
const framed = (at, out = new THREE.Vector3()) => travel.into(cell, out.copy(at)).sub(AT), unframed = at => travel.outOf(cell, at.add(AT));
// whichever way the world is turned, the light falls on it as it did when it was built
const back = new THREE.Matrix3(), turned = new THREE.Matrix4();
function sameLight(material) { const own = material.onBeforeRender; material.onBeforeRender = (...a) => { own(...a); material.uniforms.uToWorld.value.premultiply(back); }; }
sameLight(solid.material); sameLight(loose.material);

// ---- what is seen on the way. All of it follows from the magnification alone, so the way up is the way down, backwards. The face of
// the tablet grows until it fills the view. Its grain goes on growing, always finer. Then the molecules come out of it, and the
// fluid closes round him
const rise = (x, from, to) => smooth((x - from) / (to - from)), { lerp, clamp } = THREE.MathUtils;
function follow() {
  const M = travel.magnification, k = cell.k, p = Math.log10(M), q = Math.log10(k), u = solid.wall.material.uniforms, there = travel.here('surface');
  const face = rise(p, 0.3, 1.1), dry = 1 - rise(q, -3.9, -2.6), wet = there ? 1 : travel.here('human') ? 0 : rise(q, -3.0, -0.5);
  solid.object.visible = dry < 0.5; loose.mesh.visible = molecules.visible && solid.object.visible;
  solid.wall.visible = face > 0;
  u.uFace.value = face; u.uDry.value = dry; u.uK.value = k; u.uZoom.value = Math.log2(M); u.uSharp.value = 1 - 0.75 * rise(p, 0.9, 3); u.uSize.value = pill.flat * Math.min(M, 2000); u.uLower.value = pill.beside * Math.min(M, 2000);
  solid.wall.position.z = 0.0006 + solid.face * SCALE * k; wallAt.rotation.y = cell.turn;
  fluid.set(wet, there);
}

// ---- the tablet in his hand. Let go, it goes back to its stand
const tabletTrip = new Carry(tablet, new THREE.Vector3(0, -0.015, -0.16)), ARC = new THREE.Vector3(0, 0.1, 0.04), tabletLog = { taken: 0 }, grips = new Set();
register(tablet, {
  kind: 'tablet', name: 'tablet', grabbable: true, minScale: 1, maxScale: 1,
  onReach: (on, slot) => { if (on) grips.add(slot); else grips.delete(slot); pill.glow(grips.size ? 0.07 : 0); },
  onSelect: hit => openNote(hit),
  onGrab: slot => { tabletLog.taken++; tabletTrip.taken(slot); },
  onRelease: () => { tablet.scale.setScalar(1); tablet.quaternion.normalize(); tabletTrip.send(pill.home, travel.moving ? 0.35 : 0.8, ARC, () => { if (travel.here('human')) click('press'); }); },
});
const holds = o => input.slots.some(s => s.holding === o);
function moveTablet(dt) {
  const busy = holds(tablet) || !!tabletTrip.flight;
  tabletTrip.move(dt);
  if (busy) renderer.shadowMap.needsUpdate = true;
}

// ---- names and notes
const holder = what => { const g = new THREE.Group(); g.name = `place for ${what}`; scene.add(g); return g; };
const HOLD = { name: holder('the name'), note: holder('the note'), line: holder('the narration'), check: holder('the check'), diagnostics: holder('the diagnostics'), wrist: holder('the wrist') };
const name = new Tag(HOLD.name, { name: 'name', width: 0.24, px: 400, high: 104, over: true });
const note = new Tag(HOLD.note, { name: 'note', width: 0.56, px: 860, high: 314, lift: 0.2, reach: 1.1 });
const line = new Narration(HOLD.line, LINES);
const speaks = hit => !!hit && hit.spec.kind in NAMES;
let asked = false;                                                // this pull of the trigger opened or closed a note, so it must not close it again
function openNote(hit) { say(NOTES[hit.spec.kind], hit.point); }
// One note at a time. The same thing asked for again closes its note: at the surface there is nothing else to point at that would
function say(words, at) {
  asked = true; line.show(false);
  if (note.visible && !desk.waits(HOLD.note) && note.key === words.join('|')) { note.show(false); return; }
  note.set(...words); seatNote(at); note.show(true);
}
// Where a note stands: before the thing that it is about, and before every molecule that would hide it, but not nearer to his eyes than
// it can be read well. Where both cannot be had, it goes to the side, up or down, to the nearest direction in which they can
const READ = 0.62, NOTE = { side: 0.24, up: 0.1, lift: 0.153 };   // metres; radians: half of a note as he sees it, and how much r1/tag.js lifts it
const ROUNDS = [0, 0.15, 0.3, 0.45, 0.6, 0.75].flatMap(r => (r ? Array.from({ length: 12 }, (_, i) => [r * Math.cos(i * Math.PI / 6), r * Math.sin(i * Math.PI / 6), r]) : [[0, 0, 0]]));
const turnOfWay = v => Math.atan2(-v.x, -v.z), riseOf = v => Math.atan2(v.y, Math.hypot(v.x, v.z)), wayOf = (yaw, pitch, out) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const on = new THREE.Vector3(), to3 = new THREE.Vector3(), up3 = new THREE.Vector3();
// what can hide a note: the atoms of the molecules that have come off, or the tablet. Seen from his eyes: x, y, z, how far its surface is, how wide half of it looks
function inHisView() {
  const e = head.position, list = [], put = (p, r) => { p.sub(e); const far = p.length(); list.push([p.x, p.y, p.z, far - r, Math.asin(Math.min(1, r / far))]); };
  if (travel.stop.key === 'human') put(tablet.getWorldPosition(here), TABLET.radius);
  else for (const m of loose.live) { m.group.updateWorldMatrix(true, false); atoms.forEach((k, t) => put(here.set(k.x, k.y, k.z).applyMatrix4(m.group.matrixWorld), solid.radii[t] * SCALE)); }
  return list;
}
// metres from his eyes to the first thing that would stand before a note in this direction, or to the surface
function roomBefore(list, yaw, pitch) {
  let room = 9; wayOf(yaw, pitch, on); to3.set(Math.cos(yaw), 0, -Math.sin(yaw)); up3.crossVectors(to3, on);      // the frame of the note: towards it, to its right, up
  for (const [x, y, z, far, wide] of list) {
    if (far >= room) continue; const ahead = x * on.x + y * on.y + z * on.z; if (ahead <= 0) continue;
    if (Math.abs(Math.atan2(x * to3.x + z * to3.z, ahead)) < NOTE.side + wide && Math.abs(Math.atan2(x * up3.x + y * up3.y + z * up3.z, ahead)) < NOTE.up + wide) room = far;
  }
  if (travel.stop.key === 'human') return room;
  const e = head.position, now = gap(e), then = gap(here.copy(on).add(e)); return then < now ? Math.min(room, now / (now - then) - 0.05) : room;
}
function seatNote(at) {
  const e = head.position, far = e.distanceTo(at), before3 = far - Math.min(0.16, far * 0.4), yaw = turnOfWay(here.copy(at).sub(e)), pitch = riseOf(here), list = inHisView(); let best = null, least = Infinity;
  const over = (y, p) => [check, diagnostics].some(k => { if (!k.visible) return false; const d = there.copy(k.object.position).sub(e), a = Math.atan(k.width / 2 / d.length()), b = Math.atan(k.height / 2 / d.length()); return Math.abs(wrap(turnOfWay(d) - y)) < NOTE.side + a && Math.abs(riseOf(d) - p) < NOTE.up + b; });
  for (const [x, y, r] of ROUNDS) {
    if (r >= least) break;                                        // it cannot get better any more
    const a = yaw + x / Math.cos(pitch), b = clamp(pitch + y, -1.1, 1.1), room = roomBefore(list, a, b + NOTE.lift) - 0.04, stand = Math.min(r ? note.reach : before3, note.reach, room), off = Math.hypot(wrap(a - head.yaw), b + NOTE.lift - head.pitch);
    const cost = r + 0.25 * off + (off > 0.62 ? 2 : 0) + (stand < READ ? 4 + 6 * (READ - stand) : 0) + (r && over(a, b + NOTE.lift) ? 0.5 : 0);
    if (cost < least) { least = cost; best = { a, b, stand: Math.max(0.3, stand) }; }
  }
  note.at(wayOf(best.a, best.b, here).multiplyScalar(best.stand + 0.16).add(e), e);
}
// The note of the button stands beside the panel, on the side of what he came to look at
function showReal() {
  const at = check.object.position, a = Math.atan2(head.position.x - at.x, head.position.z - at.z), to = aimAt(aim), b = Math.atan2(head.position.x - to.x, head.position.z - to.z), turn = a + (Math.sign(wrap(b - a)) || 1) * 0.66;
  say(NOTES.real, here.set(head.position.x - Math.sin(turn) * 1.4, head.position.y - 0.34, head.position.z - Math.cos(turn) * 1.4));
}

// ---- hands
const input = new Input({
  renderer, rig, scene, profiles: PROFILES,
  on: {
    trigger: (slot, hit) => {
      if (hit?.spec.onSelect) click('press');
      if (!speaks(hit) && !asked) note.show(false);               // a pull anywhere else closes the note
      asked = false;
      if (slot.isHand && !travel.moving) grabber.start(slot);
    },
    triggerEnd: slot => { if (slot.isHand) grabber.end(slot); },
    grip: slot => { if (travel.moving) return; grabber.start(slot); },
    gripEnd: slot => grabber.end(slot),
    lost: slot => { grabber.end(slot); grabber.reach(slot, null); },
    button: button => {
      if (travel.moving) return;
      if (button === 'A' || button === 'X') toggle(check, NEAR);
      if (button === 'B' || button === 'Y') toggle(diagnostics, SIDE);
    },
  },
});
const grabber = new Grabber({ input, rig, world, on: { grab: () => { click('grab'); note.show(false); line.show(false); }, release: () => click('drop') } });
const walker = new Walker({
  rig, input, head, scene, radius: PLAY,
  on: { walk: metres => { if (metres > 0.5) check.mark('move'); }, turn: () => check.mark('move') },
});
// At the surface the stick does not carry him into the solid. His own steps still can, and then the stick does not throw him out
const NEXT = 0.5, step = walker.stand.bind(walker), wish = new THREE.Vector3(), me = new THREE.Vector3();      // metres; the stick brings his eyes no nearer to the surface than this
const gap = at => framed(at, me).z - solid.face * SCALE;          // metres from a place in the room to the surface, straight
walker.stand = (x, z) => {
  if (small()) return step(x, z);
  const now = gap(head.position), least = Math.min(NEXT, now); framed(wish.set(x, head.position.y, z), wish);
  const short = least + solid.face * SCALE - wish.z; if (short <= 0) return step(x, z);
  wish.z += short; unframed(wish);
  return step(wish.x, wish.z);
};

// ---- panels
const SIDE = { angle: 0.78, distance: 1.2, drop: 0.16 };          // diagnostics on the left, when asked for or when something fails
const NEAR = { angle: -0.8, distance: 0.85, drop: 0.165 };        // the check when he calls it: beside the way he looks
const witness = new Witness({ renderer, rig });
const check = new DeviceCheck({ pace: () => ({ fps: witness.fps, held: witness.held, board: witness.coming }), travel: change, real: showReal, small: () => travel.stop.key === 'human', busy: () => travel.moving });
const diagnostics = new Diagnostics(() => ({
  build: BUILD, session: renderer.xr.getSession(), space: SPACE, input, height: head.height, raised: rig.position.y,
  fps: witness.fps, longest: witness.longest, script,
  module: travel.moving ? 'changing scale' : small() ? 'human size' : 'the surface', station: small() ? `the wrist says ${wrist.text} nm` : `${loose.live.length} of ${MOST} in flight, the wrist says ${wrist.text} nm`, step: `${check.count} of ${check.boxes.length}`,
}));
diagnostics.show(false);
HOLD.check.add(check.object); HOLD.diagnostics.add(diagnostics.object);
for (const fault of [check, diagnostics].flatMap(checkPanel)) console.error(fault);
// ---- his height on his left wrist, and who comes first when there are more than three texts
const wrist = new WristBar({ input, head });
const desk = new Desk([[HOLD.wrist, () => wrist.speaks], [HOLD.line, () => line.visible], [HOLD.check, () => check.visible], [HOLD.note, () => note.visible], [HOLD.diagnostics, () => diagnostics.visible], [HOLD.name, () => name.visible]].map(([holder, wants]) => ({ holder, wants })));
for (const t of [wrist.letters.texture, solid.map, grain, ...[...line.pages.values()].map(p => p.texture)]) renderer.initTexture(t);
for (const s of input.slots) witness.watch(s.laser, `laser ${s.index}`);
witness.watch(wrist.plate, 'wrist bar'); witness.watch(line.object, 'narration'); witness.watch(check.face, 'check panel'); witness.watch(diagnostics.face, 'diagnostics');
tablet.traverse(n => { if (n.isMesh) witness.watch(n, 'tablet'); }); stand.traverse(n => { if (n.isMesh) witness.watch(n, 'stand'); });
solid.object.traverse(n => { if (n.isMesh) witness.watch(n, 'solid'); }); witness.watch(solid.wall, 'solid further off'); witness.watch(fluid.specks, 'specks');
witness.watch(loose.mesh, 'loose molecules', () => loose.live.map(m => [loose.material.uniforms.uPlace.value[m.w], m.group.matrixWorld]));
witness.follow('check', check.texture); witness.follow('diagnostics', diagnostics.texture);

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function inView(p) {
  const x = p.object.position.x - head.position.x, z = p.object.position.z - head.position.z;
  return p.visible && !desk.waits(p === check ? HOLD.check : HOLD.diagnostics) && Math.hypot(x, z) < 2.3 && Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) < Math.max(1.05, (p.round || 0) + 0.4);
}
function put(p, place) { const spot = clearOf(place, p); p.round = Math.abs(spot.angle); p.bring(head, spot); p.show(true); }
function toggle(p, place) { if (inView(p)) p.show(false); else put(p, place); }

// What he came to look at: the tablet, or the middle of the clear part of the surface. No panel may stand between it and his eyes, nor
// between it and a hand
const aim = new THREE.Vector3(), LOOKAT = new THREE.Vector3(0, 0.12, 0.1);
const aimAt = out => (travel.stop.key === 'human' && !travel.moving ? out.copy(pill.home.p).applyMatrix4(whole.group.matrixWorld) : unframed(out.copy(LOOKAT).setZ(LOOKAT.z + solid.face * SCALE)));
// The wished place is tried first, then others, further and further round. A panel must not land in the solid either, nor on the other panel
const into = (at, margin) => !!(cell.k > 0.5) && gap(at) < margin; // margin: metres in the room
const trial = new THREE.Object3D(), edge = new THREE.Vector3(), ROUND = [-0.8, 0.8, -1.1, 1.1, -1.5, 1.5, -2.2, 2.2];
function clearOf(place, panel, { round = ROUND, half = 0.45, margin = 0.1, away = 0.55, apart = 0.8, also = () => true, otherwise = place } = {}) {
  aimAt(aim);
  const toAim = Math.atan2(head.position.x - aim.x, head.position.z - aim.z);
  for (const angle of [place.angle, ...round]) {
    if (Math.abs(wrap(head.yaw + angle - toAim)) <= away) continue;
    before(trial, head, { ...place, angle }); trial.updateMatrixWorld();
    const free = [-half, 0, half].every(x => !into(trial.localToWorld(edge.set(x, 0, 0)), margin));
    const alone = [check, diagnostics].every(p => p === panel || !p.visible || p.object.position.distanceTo(trial.position) > apart);
    if (free && alone && also()) return { ...place, angle };
  }
  return otherwise;
}

const HAND = 0.05, THIN = 0.035;                                  // metres: half a hand; as little as both eyes allow
const eyes = new THREE.Vector3(), here = new THREE.Vector3(), there = new THREE.Vector3(), start3 = new THREE.Vector3(), end3 = new THREE.Vector3();
// Would a panel at `trial`, w by h metres to each side of its middle, hide any of a way from the eyes? The eyes and its four
// edges make a pyramid. The way, as thick as it is, is cut with the four sides of it. What is left is hidden. (r5/main.js, unchanged)
function hides(from, to, thick, w, h) {
  trial.worldToLocal(eyes.copy(head.position)); trial.worldToLocal(here.copy(from)); trial.worldToLocal(there.copy(to));
  const d = eyes.z;
  let lo = 0, hi = 1;
  for (let side = 0; side < 4; side++) {
    const s = side & 1 ? 1 : -1, reach = side < 2 ? w : h;
    const a = reach * (d - here.z) + d * (thick + s * (side < 2 ? here.x : here.y)), b = reach * (d - there.z) + d * (thick + s * (side < 2 ? there.x : there.y));
    if (a < 0 && b < 0) return false;
    if (a < 0) lo = Math.max(lo, a / (a - b)); else if (b < 0) hi = Math.min(hi, a / (a - b));
  }
  return lo <= hi;
}
const waysFree = (w, h) => !input.slots.some(s => s.source && s.controller.visible && hides(start3.setFromMatrixPosition(s.controller.matrixWorld), aim, THIN, w, h));
// the other texts have to stay readable. Each is two thick ways, side by side, and together they are as large as it is
const TEXTS = [{ at: check.object, w: check.width, h: check.height }, { at: diagnostics.object, w: diagnostics.width, h: diagnostics.height }, { at: note.mesh, w: 0.56, h: 0.205 }, { at: wrist.words, w: 0.114, h: 0.044 }];
const textsFree = (w, h) => !TEXTS.some(({ at, w: W, h: H }) => at.visible && [-1, 1].some(s => hides(
  at.localToWorld(start3.set(H / 4 - W / 2, s * H / 4, 0)), at.localToWorld(end3.set(W / 2 - H / 4, s * H / 4, 0)), H / 4, w, h)));

// ---- where the narration stands: near the place he looks at, wherever that is, and not over another text. He presses the
// button on the panel, so it begins there, over the panel, rather on the side of what he came to look at. While the scale changes
// it keeps its place in the room, and comes along softly when it would leave his view. After the move it may not stand on the way from
// his eyes or from a hand to the tablet or to the surface, and if one of them comes to its place, it goes to the nearest free place at once.
const SAY = { above: 0.2, calm: 0.3, most: 0.45, stay: 2600, far: 1.05, close: 0.5 };       // radians: best so far above the place he looks at; how far from there it may stand while the scale changes, and afterwards; ms after the move; metres from his eyes
const SPOTS = [0.2, 0.28, 0.12, 0.36, 0.44, -0.24, -0.34].flatMap(up => [0, 0.12, -0.12, 0.26, -0.26, 0.4, -0.4].map(side => [side, up]));
let lineAt = null, endsAt = 0, lineFar = SAY.far;                   // its place in the visitor's own frame; when it goes; how far off it stands
const lineRoom = () => clamp(gap(head.position) - 0.35, SAY.close, SAY.far);      // not inside the solid
function seatLine(dt) {
  if (!line.visible) { lineAt = null; return; }
  if (performance.now() > endsAt) { line.show(false); lineAt = null; return; }
  if (!travel.moving) lineFar = small() ? SAY.far : lineRoom();
  const r = lineFar, w = line.width / 2 * r, h = line.height / 2 * r;
  const at = lineAt ? { angle: wrap(rig.rotation.y + lineAt.turn - head.yaw), pitch: lineAt.pitch } : { angle: 0, pitch: head.pitch + SAY.above };
  const put3 = (angle, pitch) => { before(trial, head, { angle, distance: r * Math.cos(pitch), drop: -r * Math.sin(pitch) }); trial.updateMatrixWorld(); };
  aimAt(aim);
  const free = (angle, pitch) => { put3(angle, pitch); return !hides(aim, aim, small() ? HAND * 1.6 : 0.12, w, h) && waysFree(w, h) && textsFree(w, h); };
  let good = true;
  if (travel.moving) {
    if (!lineAt) {
      const there = clamp(wrap(Math.atan2(head.position.x - AT.x, head.position.z - AT.z) - head.yaw), -0.26, 0.26), cost = ([side, up]) => Math.abs(side - there) + Math.abs(up - SAY.above);
      const best = SPOTS.filter(([side]) => Math.abs(side) < 0.3).sort((a, b) => cost(a) - cost(b)).find(([side, up]) => { put3(side, head.pitch + up); return textsFree(w, h); });
      if (best) { at.angle = best[0]; at.pitch = head.pitch + best[1]; }
    }
    const x = at.angle, y = at.pitch - head.pitch - SAY.above, off = Math.hypot(x, y), k = off > SAY.calm ? (off - SAY.calm) / off * (1 - Math.exp(-dt * 6)) : 0;
    at.angle -= x * k; at.pitch -= y * k;
  } else {
    good = Math.hypot(at.angle, at.pitch - head.pitch - SAY.above) < SAY.most && free(at.angle, at.pitch);
    if (!good) for (const [side, up] of SPOTS) { const pitch = clamp(head.pitch + up, -0.75, 0.9); if (free(side, pitch)) { at.angle = side; at.pitch = pitch; good = true; break; } }
  }
  if (!good) { line.show(false); lineAt = null; return; }           // no place at all. It has been there for the whole move, so it has been read
  lineAt = { turn: head.yaw + at.angle - rig.rotation.y, pitch: at.pitch };
  before(line.object, head, { angle: at.angle, distance: r * Math.cos(at.pitch), drop: -r * Math.sin(at.pitch) }); line.object.scale.setScalar(r); line.object.updateMatrixWorld();
}

// ---- the move. It can start from anywhere, whatever he holds and wherever he looks
const SINK = 1.3;                                                 // metres: how deep the stand goes
let turnFrom = 0;                                                 // which way the tablet faced when he set off
function change() {
  if (travel.moving) return;
  const down = travel.stop.key === 'human';
  travel.go(down ? 'surface' : 'human', down ? arrival() : null);
}
// Where he will stand, and which way the surface comes up. If he has walked round the tablet, it comes up turned towards him. If he
// stands where the solid will be, or too close to it, he is moved back from it, straight, and no further than he has to
function arrival() {
  const x = head.position.x - AT.x, z = head.position.z - AT.z, far = Math.hypot(x, z), from = far > 0.25 ? Math.atan2(x, z) : head.yaw;
  turnFrom = whole.turn;
  if (Math.abs(wrap(from - cell.turn)) > FRONT) cell.turn = Math.abs(wrap(from)) > FRONT ? from : 0;
  back.setFromMatrix4(turned.makeRotationY(-cell.turn));
  return far < ROOMY ? { x: AT.x + Math.sin(from) * ROOMY, z: AT.z + Math.cos(from) * ROOMY } : null;
}
function setOff(from, to) {
  // What he holds stays in its own world. The tablet goes back to its stand, and a molecule drifts on
  for (const s of input.slots) if (s.holding) grabber.end(s);
  if (tabletTrip.flight) tabletTrip.flight.seconds = 0.35;
  note.show(false); name.show(false); walker.stop(); check.sort(); gliding = false; left = 0;
  for (const s of input.slots) { grabber.reach(s, null); input.point(s, null); }
  line.say(to.key); line.show(true); lineAt = null; endsAt = Infinity; spoken = true; numberBefore = wrist.text; readBelow = 0;
  lineFar = to.key === 'human' ? SAY.far : travel.ahead(lineRoom);
  for (const p of [check, diagnostics]) if (p.visible && travel.ahead(() => inTheWay(p))) { const o = new THREE.Object3D(); travel.ahead(() => before(o, head, clearOf(p === check ? RIGHT : SIDE, p))); moveOver.set(p, o); }
}
function arrived(stop, facts) {
  for (const s of input.slots) s.jumping = false;
  endsAt = performance.now() + SAY.stay; check.sort(); witness.closely = 6; moveOver.clear();
  for (const p of [check, diagnostics]) if (p.visible && inTheWay(p)) { const at = clearOf(p === check ? RIGHT : SIDE, p); p.round = Math.abs(at.angle); p.bring(head, at); facts.panels = true; }
  if (stop.key === 'human') loose.reset();                        // the next time he goes down, the surface is as it was. It is got ready in small steps, in ready()
  else went = facts.whole && facts.seconds >= 2 && facts.seconds <= 3 && spoken && line.visible;
}
let spoken = false, went = false, numberBefore = '', readBelow = 0;
const moveOver = new Map();                                       // panels that stand where the surface will be: where they go while it is still small

// Is a panel in the way, where it stands now? Not in the solid, not between his eyes and what he came to look at, not between that
// and a hand
function inTheWay(p) {
  const at = p.object, half = p.width / 2, w = half + 0.03, h = p.height / 2 + 0.03;
  at.updateWorldMatrix(true, false); aimAt(aim); if (travel.moving && travel.way.to.key === 'human') aim.copy(pill.home.p).applyMatrix4(whole.group.matrixWorld);
  if ([-half, 0, half].some(x => into(at.localToWorld(edge.set(x, 0, 0)), 0.02))) return true;
  const to = Math.hypot(at.position.x - head.position.x, at.position.z - head.position.z), turn = a => Math.atan2(head.position.x - a.x, head.position.z - a.z);
  if (to < head.position.distanceTo(aim) + 0.3 && Math.abs(wrap(turn(at.position) - turn(aim))) < Math.atan2(half, to) + 0.1) return true;
  return input.slots.some(s => {
    if (!s.source || !s.controller.visible) return false;
    at.worldToLocal(here.setFromMatrixPosition(s.controller.matrixWorld)); at.worldToLocal(there.copy(aim));
    const t = here.z / (here.z - there.z); here.lerp(there, t);
    return t > 0 && t < 1 && Math.abs(here.x) < w && Math.abs(here.y) < h;
  });
}

// once a frame, before anything else moves
function move(dt, now) {
  if (travel.moving) {
    const way = travel.way; if (way.to.key === 'surface') whole.turn = turnFrom + wrap(cell.turn - turnFrom) * smooth(way.t / 0.17);      // the tablet turns to him first
    travel.update(dt, now); witness.closely = Math.max(witness.closely, 1);
    if (travel.moving) for (const s of input.slots) s.jumping = true;                                       // no laser and no pointing, as while he chooses a place to jump to
    for (const [p, to] of moveOver) { const k = 1 - Math.exp(-dt * 9); p.object.position.lerp(to.position, k); p.object.quaternion.slerp(to.quaternion, k); }
    if (!line.visible) spoken = false;
  }
  follow(); tunnel.follow(travel); moveStand();
  wrist.tell(travel.nanometres(head.position.y), travel.magnification);
  if (travel.done.length) travel.done.at(-1).says ??= wrist.text;
}
// The stand belongs to the room and stays life size. It goes down into the floor as he sets off, and comes up again under the tablet
// at the end of the way back, turned as the tablet is
let sunk = -1, stoodAt = 0;
function moveStand() {
  const w = travel.way, down = !w ? +(travel.stop.key !== 'human') : w.to.key === 'surface' ? smooth(w.t / 0.2) : 1 - smooth((w.t - 0.74) / 0.25);
  if (down === sunk && whole.turn === stoodAt) return;
  sunk = down; stoodAt = whole.turn;
  travel.turnAbout(whole, stand.position.set(0, 0, TABLET.z)).setY(-SINK * down); stand.rotation.y = stoodAt; stand.visible = down < 1;
  travel.turnAbout(whole, sun.position.copy(sunAt)); travel.turnAbout(whole, sun.target.position.copy(sunTo));      // the light comes along, so that it falls on the face of the tablet as before
  for (const n of tablet.children) n.castShadow = down === 0; renderer.shadowMap.needsUpdate = true;
}
const sun = scene.children.find(o => o.isDirectionalLight), sunAt = sun.position.clone(), sunTo = sun.target.position.clone();

// ---- the surface, once a frame. Molecules come off and drift only while he stands there. Each line that has to stay clear is from his
// eyes to a panel or a note: a molecule gives way to it. And when a hand points at a panel, the line from that hand to the place it points at
const LINES3 = [[check, () => check.visible && !desk.waits(HOLD.check), check.object, 0.44], [diagnostics, () => diagnostics.visible && !desk.waits(HOLD.diagnostics), diagnostics.object, 0.52], [note, () => note.visible && !desk.waits(HOLD.note), note.mesh, 0.32]].map(([, on, object, wide]) => ({ on, object, wide, to: new THREE.Vector3() }));
const POINTED = [0, 1].map(() => ({ from: new THREE.Vector3(), to: new THREE.Vector3(), wide: 0.2 }));
// does this hand point at the panel, whatever is in between? Then `at` is the place on it, and start3 the hand
function pointsAt(hand, panel, at) {
  start3.setFromMatrixPosition(hand.matrixWorld); panel.object.worldToLocal(here.copy(start3)); panel.object.worldToLocal(there.set(0, 0, -1).applyMatrix4(hand.matrixWorld)).sub(here);
  const t = -here.z / there.z; if (!(t > 0) || here.z < 0) return false; here.addScaledVector(there, t);
  if (Math.abs(here.x) > panel.width / 2 + 0.06 || Math.abs(here.y) > panel.height / 2 + 0.06) return false;
  panel.object.localToWorld(at.copy(here)); return true;
}
function surface(dt) {
  if (small()) { if (loose.ahead > 0) loose.ready(); return; }
  if (loose.ahead > 0) loose.ready(Infinity);
  framed(head.position, loose.eyes); loose.keep = LINES3.filter(k => k.on()); for (const k of loose.keep) framed(k.object.position, k.to);
  for (const s of input.slots) for (const p of [check, diagnostics]) if (p.visible && s.source && !s.holding && s.controller.visible && pointsAt(s.controller, p, POINTED[s.index].to)) { const k = POINTED[s.index]; framed(start3, k.from); framed(k.to, k.to); loose.keep.push(k); }
  loose.move(dt); solid.move(dt); solid.see(gap(head.position)); fluid.move(dt, head.position);
  solid.wall.position.z = 0.0006 + solid.face * SCALE;
}

// something failed: the diagnostics open by themselves, so that it is seen
let failures = 0;
function watchErrors() {
  if (window.ERRORS.total === failures) return;
  if (!failures && !diagnostics.visible) put(diagnostics, SIDE);
  failures = window.ERRORS.total;
}
// left behind for a moment, the diagnostics glide back to his left side
const goal = new THREE.Object3D();
let left = 0, gliding = false;
function glide(dt) {
  if (!diagnostics.visible) return;
  const at = diagnostics.object.position, x = at.x - head.position.x, z = at.z - head.position.z;
  left = Math.hypot(x, z) > 2.3 || Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) > 1.75 ? left + dt : 0;
  if (left > 0.7) gliding = true;
  if (!gliding) return;
  const spot = clearOf(SIDE, diagnostics); diagnostics.round = Math.abs(spot.angle); before(goal, head, spot);
  const k = 1 - Math.exp(-dt * 7);
  at.lerp(goal.position, k); diagnostics.object.quaternion.slerp(goal.quaternion, k);
  if (at.distanceTo(goal.position) < 0.03) gliding = false;
}

// ---- the visitor starts in the middle and faces the tablet, wherever he really stands and looks (Milestone 1, unchanged)
const SEATED = 1.35, STANDING = 1.55;
let placing = 0, risen = 0;
const euler = new THREE.Euler(), turnOf = q => euler.setFromQuaternion(q, 'YXZ').y;
function readHead(frame, dt) {
  const pose = frame.getViewerPose(renderer.xr.getReferenceSpace());
  if (!pose) return;
  const { position: p, orientation: o } = pose.transform;
  head.quaternion.set(o.x, o.y, o.z, o.w);
  head.position.set(p.x, p.y, p.z);
  head.height = p.y;
  if (placing > 0) {
    rig.rotation.set(0, -turnOf(head.quaternion), 0);
    rig.position.copy(head.position).setY(0).applyAxisAngle(UP, rig.rotation.y).negate();
    if (travel.stop.key === 'surface') { rig.position.z += Math.max(0, ROOMY + AT.z); travel.turnAbout(cell, rig.position); rig.rotation.y += cell.turn; }      // before the surface, and not in it, whichever way it is turned
    rig.position.y = p.y < SEATED ? STANDING - p.y : 0;
  }
  risen = rig.position.y > 0 && p.y > SEATED + 0.08 ? risen + dt : 0;
  if (risen > 0.7) rig.position.y = Math.max(0, rig.position.y - dt * 0.9);
  head.position.applyAxisAngle(UP, rig.rotation.y).add(rig.position);
  head.quaternion.premultiply(rig.quaternion);
  head.yaw = turnOf(head.quaternion); head.pitch = euler.x;
  if (placing > 0 && --placing === 0) { check.bring(head, RIGHT); diagnostics.bring(head, SIDE); }
}

// ---- what is being pointed at. One name at a time, none while a note is open, and none for what he does not look at. If his hands point
// at two things, a molecule or the tablet comes before the surface, and all of them before the fluid, which is everywhere
const RANK = { molecule: 0, tablet: 0, surface: 1, fluid: 2 }, LOOKED = Math.cos(0.8), way = new THREE.Vector3();
function nameIt() {
  let best = null, least = Infinity;
  if (!travel.moving && !note.visible) for (const s of input.slots) {
    if (!s.source || s.holding || !speaks(s.hit) || way.copy(s.hit.point).sub(head.position).normalize().dot(eyes.set(0, 0, -1).applyQuaternion(head.quaternion)) < LOOKED) continue;
    const rank = RANK[s.hit.spec.kind] * 100 + s.hit.distance; if (rank < least) { least = rank; best = s.hit; }
  }
  name.show(!!best);
  if (best) { name.set(NAMES[best.spec.kind]); name.at(best.point, head.position); }
}
function watchHands() {
  const l = input.side('left'), r = input.side('right');
  if (l?.controller.visible && r?.controller.visible) check.mark('controllers');
  check.warn(input.quiet ? 'No controllers yet. Pull a trigger on each one.\nStill nothing? Press the Menu button, then Resume.' : '');
}

// ---- the boxes of the device check. Each ticks by what is on the screen or where a thing really is
const STEADY = 0.5, CARRIED = 0.15, DRIFTED = 0.06;               // seconds: long enough to be seen; metres: it came with him; metres: it has gone on by itself
let namedFor = 0, noteFor = 0;
const from = new THREE.Vector3(), now3 = new THREE.Vector3();
function watchBoxes(dt) {
  const seen = holder => !desk.waits(holder);
  namedFor = name.visible && seen(HOLD.name) && name.key === `${NAMES.tablet}|` ? namedFor + dt : 0; if (namedFor > STEADY) check.mark('tablet');
  noteFor = note.visible && seen(HOLD.note) && note.key === NOTES.tablet.join('|') ? noteFor + dt : 0; if (noteFor > STEADY) check.mark('note');
  // box 4: the move took him down with its line on the screen all the way, and he has read the new number on his wrist
  const below = went && travel.here('surface');
  readBelow = below && wrist.speaks && seen(HOLD.wrist) && wrist.text !== numberBefore ? readBelow + dt : 0; if (readBelow > STEADY) check.mark('down');
  check.wait(below && !check.done.get('down'));
  // box 5: it is in his hand and has come with it. Box 6: he has let it go, and it has gone on by itself
  for (const m of loose.live) {
    if (loose.held(m)) { m.group.getWorldPosition(now3); if (!m.carried) { m.carried = now3.clone(); continue; } if (now3.distanceTo(m.carried) > CARRIED) check.mark('grab'); } else m.carried = null;
    if (m.let && !loose.held(m) && m.since > STEADY && m.let.far > DRIFTED) check.mark('drift');
  }
}

// one broken part must not take the others down with it
const told = new Map();
function guard(part, job) {
  try { job(); } catch (e) {
    const t = performance.now();
    if (t - (told.get(part) ?? -1e9) > 1000) { told.set(part, t); console.error(part + ':', e); }
  }
}

const SAVE = 5000, LATELY = 12000;                                // ms; ms: molecules are coming off if one has come off within this time
let last = 0, script = '0.0', cost = 0, spent = 0, saved = 0, cameOff = 0, offBefore = 0;
function frame(now, xrFrame) {
  const began = performance.now(), dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), session = renderer.xr.getSession();
  last = now;
  if (session && xrFrame) {
    guard('head', () => readHead(xrFrame, dt));
    guard('controllers', () => input.read(session, now));
    guard('the move', () => move(dt, now));
    if (!travel.moving) guard('walking', () => walker.update(dt));
    guard('the surface', () => surface(dt));                      // before the rays, so that a ray meets every molecule where it is drawn
    scene.updateMatrixWorld();
    guard('wrist', () => wrist.update(dt));
    guard('narration', () => seatLine(dt));
    guard('texts', () => desk.settle());                          // before the rays too: no ray ends on a text that waits
    guard('pointing', () => input.aim(head.position));
    if (!travel.moving) guard('grabbing', () => grabber.update(now));
    guard('tablet', () => moveTablet(dt));
    guard('panels', () => { if (!travel.moving) glide(dt); watchHands(); nameIt(); watchErrors(); desk.settle(); });
    guard('places', () => loose.send());                          // last of all: where each of them is in this frame
    guard('pace', () => {
      if (loose.log.off !== offBefore) { offBefore = loose.log.off; if (!small()) cameOff = now; }
      witness.frame(now, { visible: session.visibilityState === 'visible', zone: travel.moving ? 'moving' : small() ? 'small' : input.slots.some(s => s.holding) ? 'holding' : 'surface', coming: !small() && now - cameOff < LATELY && loose.live.length > 2, script: spent, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls });
      if (witness.held >= 10) check.mark('frames');
      if (now - saved > SAVE) { saved = now; keep(); witness.save(report(false), false); }
    });
  }
  if (warming && xrFrame) guard('warming', warm);
  guard('drawing', () => { if (session) watchBoxes(dt); check.refresh(performance.now()); diagnostics.refresh(performance.now()); });
  spent = performance.now() - began; cost += (spent - cost) * 0.05; script = cost.toFixed(1);
  renderer.render(scene, camera);
}

// The first move must not wait for the graphics chip. At the start of a visit, all that a move will show is drawn once, as a
// speck or outside his view, so that every shader is built and every shape has been sent before it is needed.
let warming = false;
function warm() {
  const kept = []; scene.add(wrist.object);
  for (const o of [molecules, solid.wall, fluid.dome, fluid.specks, loose.mesh, tunnel.object, wrist.object, line.object, note.mesh, name.mesh]) {
    if (o !== wrist.object && o !== molecules && o !== loose.mesh) o.scale.setScalar(1e-6);
    o.traverse(n => { kept.push([n, n.visible, n.frustumCulled]); n.visible = true; n.frustumCulled = false; });
  }
  scene.updateMatrixWorld(); renderer.render(scene, camera);
  for (const [n, seen, culled] of kept) { n.visible = seen; n.frustumCulled = culled; }
  for (const o of [tunnel.object, solid.wall, fluid.dome, fluid.specks]) o.scale.setScalar(1); warming = false;
}

// ---- in and out of VR
let rows = [];                                                    // the diagnostics as they were in VR; afterwards they are empty
const keep = () => { rows = diagnostics.rows().filter(r => !['errors', ''].includes(r[0]) || r[2] === 'head'); witness.layer(); };
const byHand = () => [
  `tablet: taken ${tabletLog.taken} times`,
  `molecules: ${loose.log.off} have come off in this visit to the surface, at most ${loose.log.most} of ${MOST} in flight at one time, ${loose.log.gone} faded far off; taken ${loose.log.taken} times, let go ${loose.log.let} times, the furthest one drifted ${loose.log.drifted.toFixed(2)} m after it was let go`,
  `solid: ${solid.places.length} places in a layer, ${solid.taken} molecules have left, the foremost layer is number ${solid.front + 1}`,
  `moves: ${travel.done.length ? travel.done.slice(-12).map(d => `to the ${d.to} ${d.whole ? `in ${d.seconds.toFixed(2)} s` : 'not finished, he left'}, longest frame ${Math.round(d.longest)} ms, wrist ${d.says} nm${d.slid ? `, moved back ${d.slid.toFixed(2)} m` : ''}${d.panels ? ', a panel was put aside' : ''}`).join('; ') : 'none'}`, ''];
const report = ended => witness.report({ build: BUILD, check, rows, ended, more: byHand() });
async function start(session) {
  try { await renderer.xr.setSession(session); }
  catch (e) { console.error(e); tell(`VR did not start: ${e.message}`, 'bad'); session.end().catch(() => {}); }
}
async function enter() {
  unlock();
  try { await start(await navigator.xr.requestSession('immersive-vr', SESSION)); }
  catch (e) { console.error(e); tell(`The headset refused to start VR: ${e.message}`, 'bad'); }
}
const offer = () => navigator.xr.offerSession?.('immersive-vr', SESSION).then(start).catch(() => {});
renderer.xr.addEventListener('sessionstart', () => {
  const session = renderer.xr.getSession();
  travel.set('human'); went = false; check.sort(); moveOver.clear(); follow(); moveStand(); warming = true;
  placing = 8; last = saved = performance.now(); input.restart(); witness.begin(); gliding = false; left = 0;
  $('card').hidden = true;
  // the headset may start at 90 frames a second; this page is built for 72
  try { if (Array.from(session.supportedFrameRates || []).includes(FPS)) session.updateTargetFrameRate(FPS).catch(() => {}); } catch { /* it keeps its own rate */ }
  renderer.xr.getReferenceSpace().addEventListener('reset', () => { placing = 2; });
});
renderer.xr.addEventListener('sessionend', () => {
  travel.finish(); line.show(false);                              // he left on the way: it ends here
  const text = report(true); witness.save(text, true);
  for (const s of input.slots) if (s.holding) grabber.end(s);      // whatever he held has been let go; the tablet belongs on its stand
  tabletTrip.flight = tabletTrip.pull = null; whole.group.add(tablet); tablet.position.copy(pill.home.p); tablet.quaternion.copy(pill.home.q); tablet.scale.setScalar(1);
  walker.stop(); note.show(false); name.show(false); preview();
  $('card').hidden = false; showReport(witness.short(check), text);
  tell('You left VR. Please copy the report and paste it into the chat.'); offer();
});

function showReport(short, full) {
  $('visit').hidden = false; $('short').textContent = short; $('full').textContent = full; $('copy').textContent = 'Copy the report';
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(full); $('copy').textContent = 'Copied. Paste it into the chat.'; }
    catch { $('more').open = true; getSelection().selectAllChildren($('full')); $('copy').textContent = 'Selected below. Copy it by hand.'; }
  };
}
function preview() {                                               // the picture behind the page: the surface, as he will see it, as it is when he arrives
  cell.turn = whole.turn = 0; back.identity(); travel.set('surface'); loose.reset(); loose.ready(Infinity); loose.send(); check.sort(); follow(); tunnel.follow(travel); moveStand(); wrist.object.visible = false; desk.settle();
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(-0.25, 1.55, AT.z + ROOMY + 0.1); camera.rotation.set(-0.05, 0.1, 0);
  camera.fov = 62; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  head.position.set(0, 1.62, AT.z + ROOMY); head.yaw = 0;
  check.bring(head, RIGHT); diagnostics.bring(head, SIDE); solid.see(ROOMY); fluid.move(0, head.position);
}
addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// Read-only window for the tests. They look here; they never act here.
window.R8 = { THREE, BUILD, INTERACTIVE, travel, molecules, whole, cell, bath, tunnel, wrist, line, desk, HOLD, LINES, MAGNIFIED, input, grabber, walker, room, stand, pill, tablet, tabletTrip, solid, loose, fluid, file, atoms, MOST, NAMES, NOTES, AT, TABLET, check, panel: check, diagnostics, name, note, witness, head, rig, scene, renderer, camera, checkPanel, SCALE,
  state: () => ({ tablet: !!tabletTrip.pull || !!tabletTrip.flight, ahead: loose.ahead }) };

preview();
renderer.render(scene, camera);                                   // everything of the surface goes to the graphics chip once now
renderer.setAnimationLoop(frame);
const earlier = Witness.left();
if (earlier) showReport(earlier.ended ? 'The report of your last visit is kept here.' : 'The last visit stopped without warning. Please send its report.', earlier.text);
const able = navigator.xr ? await navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : false;
$('s-gl').textContent = 'working'; $('s-gl').className = 'ok';
$('s-xr').textContent = able ? 'ready' : 'not found'; $('s-xr').className = able ? 'ok' : '';
if (able) { $('enter').hidden = false; $('enter').onclick = enter; offer(); tell('Put the headset on and press Enter VR.'); }
else {
  $('send').hidden = false; $('send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname);
  tell('This page needs the Quest 3. Open this same address in the headset\u2019s Browser.');
}
window.READY = true;
