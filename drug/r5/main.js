// The arrival. The page of the membrane, which works on the headset, plus one thing: the change of scale. He starts at human
// size, where the receptor is a speck on the floor, and goes to protein size, which is the page of the membrane as it was, and
// back. The room and he himself stay life size. The molecular world is magnified. How that is done is in travel.js.
// Everything imported from ../m1-2/, ../r1/, ../r2/, ../r3/ and ../r4/ is unchanged.
import * as THREE from 'three';
import { Input, pulse } from '../m1-2/input.js';
import { Grabber } from '../m1-2/grab.js';
import { Walker } from '../m1-2/walk.js';
import { makeRoom, PLAY } from '../m1-2/room.js';
import { checkPanel, before } from '../m1-2/panel.js';
import { Diagnostics } from '../m1-2/diagnostics.js';
import { INTERACTIVE, register, unregister } from '../m1-2/interactive.js';
import { unlock, click } from '../m1-2/sound.js';
import { Tag } from '../r1/tag.js';
import { SCALE } from '../r2/receptor.js';
import { makeLigand, GOOD } from '../r2/ligand.js';
import { makeStand, STAND } from '../r2/stand.js';
import { makeScore } from '../r3/score.js';
import { Readout } from '../r3/readout.js';
import { loadReceptor } from '../r4/receptor.js';
import { Bilayer } from '../r4/bilayer.js';
import { makeLipid } from '../r4/lipid.js';
import { Carry } from '../r4/carry.js';
import { makeHeight } from '../r4/height.js';
import { NOTES, noteFor, membraneNotes, PART } from '../r4/notes.js';
import { Travel, smooth } from './travel.js';
import { makeTunnel } from './tunnel.js';
import { makeMarker } from './marker.js';
import { WristBar } from './wrist.js';
import { Narration } from './line.js';
import { Desk } from './desk.js';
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

// ---- the room of Milestone 1, with a stand in place of the table and the cubes. Nothing here falls, so there is no physics
const room = makeRoom({ scene, world, physics: { addSolid() {}, add() {} } });
for (const o of [room.table, ...room.cubes]) { unregister(o); o.removeFromParent(); }
const stand = register(makeStand(), { kind: 'table', name: 'stand' }), standAt = stand.position.clone();
const DATA = new URL('../data', import.meta.url).href, receptor = await loadReceptor({ data: DATA });
register(receptor.mesh, { kind: 'receptor', name: 'receptor', onSelect: hit => openNote(hit) });
world.add(stand, receptor.model);
// The floor and the sky fill the whole view, and most of them is hidden. Drawn last, the hidden part costs nothing. And
// nothing that throws a shadow moves, except the stand, once in a while: only then the shadows are drawn again.
room.floor.renderOrder = 1; scene.getObjectByName('sky').renderOrder = 2;
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

// ---- the membrane. Its frame stands on the cut: x to the visitor's right, y into the sheet, z up, 0 at the midplane.
// The receptor was aligned to the membrane normal in its own file, and its zero is the midplane, so the two only have to meet
const shapes = await fetch(`${DATA}/lipid.json`).then(r => { if (!r.ok) throw new Error(`lipid.json did not arrive (${r.status})`); return r.json(); });
const bed = new THREE.Object3D(); bed.position.set(receptor.model.position.x, receptor.model.position.y, receptor.cut); bed.rotation.x = -Math.PI / 2; bed.scale.setScalar(SCALE); bed.updateMatrixWorld();
const into = bed.matrixWorld.clone().invert().multiply(receptor.model.matrixWorld);
const sheet = new Bilayer({ data: shapes, measured: receptor.meta.membrane, scale: SCALE, solid: receptor.atoms.map(a => ({ e: a.e, ...new THREE.Vector3(a.x, a.y, a.z).applyMatrix4(into) })) });
sheet.object.position.copy(bed.position); sheet.object.quaternion.copy(bed.quaternion);
world.add(sheet.object); sheet.object.updateMatrixWorld(true);
const NEXT = 0.3;                                                 // metres; the stick brings his eyes no nearer to the cut than this
const height = makeHeight({ sheet, at: receptor.model.localToWorld(new THREE.Vector3(...receptor.meta.pocket.centre)) }); world.add(height.object);

// ---- the change of scale. All that is molecular is one world, built at protein size and in its place. At human size it is a
// speck at the foot of the receptor, too small to be drawn. The room, the stand and he himself are not in it.
const ANGSTROM = 1e-10, MAGNIFIED = SCALE / ANGSTROM;             // metres in the room for one angstrom: 0.030, so 300 million times
const molecules = new THREE.Group(); molecules.name = 'molecular world';
const cell = { group: molecules, magnification: MAGNIFIED, at: new THREE.Vector3(receptor.model.position.x, 0, receptor.model.position.z) };
molecules.add(receptor.model, sheet.object, height.object); world.add(molecules);
const count = n => (n >= 1e9 ? `${+(n / 1e9).toPrecision(3)} billion` : n >= 1e6 ? `${+(n / 1e6).toPrecision(3)} million` : Math.round(n).toLocaleString('en-US'));
const LINES = { human: 'The molecular world is at its true size, magnification 1.', protein: `The molecular world is magnified ${count(MAGNIFIED)} times.` };
const travel = new Travel({ rig, head, start: 'protein', stops: [{ key: 'human', magnification: 1, world: null }, { key: 'protein', magnification: MAGNIFIED, world: cell }],
  on: { start: (from, to) => setOff(from, to), end: (stop, facts) => arrived(stop, facts) } });
const small = () => !travel.here('protein');                      // too small, or on the way: nothing molecular can be pointed at or taken
const tunnel = makeTunnel(), marker = makeMarker(cell.at); scene.add(tunnel.object); world.add(marker.object, marker.running);
register(marker.object, { kind: 'marker', name: 'marker', onSelect: hit => openNote(hit) });
// The receptor and the sheet were measured where they were built. A place in the room is told in that frame first; it is the
// same place as long as the world is at full size and not turned.
const built = (at, out = new THREE.Vector3()) => travel.into(cell, out.copy(at));
// whichever way the world is turned, the light falls on it as it did when it was built
const back = new THREE.Matrix3(), turned = new THREE.Matrix4();
function sameLight(material) { const own = material.onBeforeRender; material.onBeforeRender = (...a) => { own(...a); material.uniforms.uToWorld.value.premultiply(back); }; }
sameLight(receptor.mesh.material); sameLight(sheet.material);

// ---- carazolol. It waits over the stand, turned as it is in the crystal
const lig = makeLigand(receptor.ligand), mol = lig.group, model = receptor.model;
model.add(mol, lig.ghost);
model.updateWorldMatrix(true, false);
const home = { p: model.worldToLocal(new THREE.Vector3(STAND.x, STAND.top + 0.1, STAND.z)), q: new THREE.Quaternion() };
const crystal = { p: lig.origin, q: new THREE.Quaternion() };
mol.position.copy(home.p);

const STAY = 4000;                                                // ms; the numbers of a settled molecule stay this long
const log = { taken: 0, let: 0, nearest: Infinity, settled: null, since: 0, frames: 0, reading: 0, placing: 0, aside: 0, changed: false };
const spot = new THREE.Vector3(), OPEN = new THREE.Vector3(0, 0, 6), OUT = new THREE.Vector3(0, -7, 0);     // angstrom: the arcs of the two flights
const score = makeScore(receptor, lig), readout = new Readout(score);
const ligandTrip = new Carry(mol, new THREE.Vector3(0, -0.02, -0.26));
let matched = false, settled = false, settledAt = 0, shownFirst = null;
const inHand = () => input.slots.find(s => s.holding === mol);
const reached = new Set();
const shine = () => lig.glow(reached.size ? 0.35 : 0);
register(mol, {
  kind: 'ligand', name: 'carazolol', grabbable: true, minScale: SCALE, maxScale: SCALE,      // two hands turn it, and never resize it
  onReach: (on, slot) => { if (on) reached.add(slot); else reached.delete(slot); shine(); },
  onSelect: hit => openNote(hit),
  onGrab: slot => { settled = false; shownFirst = null; log.taken++; log.since ||= performance.now(); ligandTrip.taken(slot); },
  onRelease: () => {
    ligandTrip.pull = null; log.let++;
    mol.scale.setScalar(1); mol.quaternion.normalize();
    const d = score.read().rmsd;
    if (receptor.isOpen && d <= GOOD) {                            // near enough: it settles into the crystal pose
      settled = true; settledAt = Infinity; log.settled ??= { d, s: (performance.now() - log.since) / 1000 };
      ligandTrip.send(crystal, 0.35, new THREE.Vector3(), () => { settledAt = performance.now(); click('press'); for (const s of input.slots) pulse(s, 0.7, 90); });
    }
  },
});
function bringBack() {
  for (const s of input.slots) if (s.holding === mol) grabber.end(s);
  settled = false; ligandTrip.send(home, 0.8, OPEN);
}
function moveLigand(dt) {
  ligandTrip.move(dt);
  const holder = inHand();
  if (holder && !ligandTrip.pull && mol.getWorldPosition(spot).distanceTo(ligandTrip.from) > 0.15) check.mark('grab');      // it came with him, or he has carried it
  // the three numbers, once for this frame. The white model and the readout go by the same RMSD
  const began = performance.now(), numbers = holder || readout.visible ? score.read() : null;
  if (numbers) { readout.tell(numbers); log.frames++; log.reading += performance.now() - began; }
  // in the hand and near enough: the white model turns green, which means let go now
  const d = holder && receptor.isOpen ? numbers.rmsd : Infinity, near = d <= GOOD;
  if (d < log.nearest) log.nearest = d;
  if (near !== matched) { matched = near; lig.match(near); if (near) pulse(holder, 0.5, 60); }
  lig.ghost.visible = receptor.opened > 0.5 && !settled;
}

// ---- one lipid. The sheet draws it until the grip takes it; then it is this one, and the sheet has a gap. One at a time.
const lipid = makeLipid(sheet), lipidTrip = new Carry(lipid.group, new THREE.Vector3(0, 0, -0.4)), lipidLog = { out: 0, back: 0 };
sheet.object.add(lipid.group); sameLight(lipid.group.children[0].material);
const holdsLipid = () => input.slots.some(s => s.holding === lipid.group), grips = new Set();
register(sheet.object, {
  kind: 'membrane', name: 'membrane', onSelect: hit => openNote(hit),
  // the lipid that the grip would take shines, but not while the grip would rather take something nearer
  onHover: (hit, slot) => { const l = hit && !lipid.from && !slot.reach && sheet.what(hit)?.lipid; sheet.shine(slot.index, l && sheet.isWhole(l) ? l : null); },
});
register(lipid.group, {
  kind: 'lipid', name: 'lipid', grabbable: true, minScale: SCALE, maxScale: SCALE, onSelect: hit => openNote(hit),
  onReach: (on, slot) => { if (on) grips.add(slot); else grips.delete(slot); lipid.glow(grips.size ? 0.25 : 0); },
  onGrab: slot => { lipidLog.out++; lipidTrip.taken(slot); },
  onRelease: () => {
    lipid.group.scale.setScalar(1); lipid.group.quaternion.normalize();
    lipidTrip.send(lipid.home, 0.8, OUT, () => { lipidLog.back++; lipid.arrive(); if (!small()) click('press'); });
  },
});
// Before the grip looks for something to take: if that would be nothing, and a lipid is under the laser, it steps out of
// the sheet, atom for atom in the same place. The grip then finds it like any other thing that can be taken.
function offerLipid(slot) {
  if (lipid.from || slot.holding || !slot.source) return;
  slot.hit = input.look(slot);
  if (slot.hit?.object !== sheet.object || grabber.candidate(slot)) return;
  sheet.sharp();                                                  // far off, the sheet is drawn as beads; the ray has to meet real atoms
  const l = sheet.what(input.look(slot))?.lipid;
  if (l && sheet.isWhole(l)) lipid.leave(l);
}
let bright = 0;
function moveLipid(dt) {
  if (!lipid.from) return;
  const held = holdsLipid();
  lipidTrip.move(dt);
  if (!held && !lipidTrip.flight && lipid.from) lipid.arrive();       // the grip did not take it after all: it never left
  bright = THREE.MathUtils.clamp(bright + (held ? dt : -dt) / 0.4, 0, 1); lipid.light(bright);     // from the light of the sheet to its own, and back
}

// ---- names and notes
const holder = what => { const g = new THREE.Group(); g.name = `place for ${what}`; scene.add(g); return g; };
const HOLD = { name: holder('the name'), note: holder('the note'), line: holder('the narration'), readout: holder('the readout'), check: holder('the check'), diagnostics: holder('the diagnostics'), wrist: holder('the wrist') };
const name = new Tag(HOLD.name, { name: 'name', width: 0.24, px: 400, high: 104, over: true });
const note = new Tag(HOLD.note, { name: 'note', width: 0.56, px: 860, high: 268, lift: 0.2, reach: 1.1 });
const line = new Narration(HOLD.line, LINES);
const tall = (receptor.mesh.geometry.boundingBox.max.z - receptor.mesh.geometry.boundingBox.min.z) / 10;      // nanometres
const WORDS = { ...membraneNotes(receptor.meta), marker: ['Receptor', `It stands here. At its true size it is ${tall.toFixed(0)} nanometres tall, too small to see.`] }, SPEAK = ['receptor', 'ligand', 'membrane', 'lipid', 'marker'];
const speaks = hit => !!hit && SPEAK.includes(hit.spec.kind);
const partOf = hit => (hit.spec.kind === 'lipid' ? lipid.part(hit) : sheet.what(hit)?.part) || 'bilayer';
// Never more than three texts. With the readout and both panels up there is no room for a name, and a note sends the
// diagnostics away. B or Y brings them back.
const full = () => readout.visible && check.visible && diagnostics.visible;
function makeRoomFor() { if (full()) { note.show(false); name.show(false); } }
let asked = false;                                                // this pull of the trigger opened a note, so it must not close it
function openNote(hit) {
  const kind = hit.spec.kind, words = kind === 'marker' ? WORDS.marker : kind === 'ligand' ? NOTES.carazolol : kind === 'receptor' ? noteFor(receptor.residueAt(hit.point)) : WORDS[partOf(hit)];
  say(words, hit.point);
}
function say(words, at) {
  if (full()) diagnostics.show(false);
  line.show(false);
  note.set(...words); note.at(at, head.position); note.show(true); height.show(words === WORDS.height); asked = true;
}
// The height of the pocket, only when he asks for it. The lines go when the note goes
function showHeight() { if (note.visible && height.visible) { note.show(false); asked = true; } else say(WORDS.height, travel.outOf(cell, height.middle.clone())); }

// ---- hands
const input = new Input({
  renderer, rig, scene, profiles: PROFILES,
  on: {
    trigger: (slot, hit) => {
      if (hit?.spec.onSelect) click('press');
      if (!speaks(hit) && !asked) note.show(false);               // a pull anywhere else closes the note
      asked = false;
      if (slot.isHand && !travel.moving) { offerLipid(slot); grabber.start(slot); }
    },
    triggerEnd: slot => { if (slot.isHand) grabber.end(slot); },
    grip: slot => { if (travel.moving) return; offerLipid(slot); grabber.start(slot); },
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
  on: { walk: metres => { if (!small()) { strolled += metres - walkedTo; if (strolled > 0.5) check.mark('move'); } walkedTo = metres; } },
});
let strolled = 0, walkedTo = 0;                                   // metres by the stick at protein size, and in all
// At protein size the stick does not carry him into the sheet. His own steps still can, and then the stick does not throw him
// out. At human size there is nothing to stop at: he may walk round the marker, or over it
const step = walker.stand.bind(walker), wish = new THREE.Vector3(), me = new THREE.Vector3();
walker.stand = (x, z) => {
  if (small()) return step(x, z);
  built(wish.set(x, 0, z), wish); built(head.position, me);
  if (wish.z >= Math.min(receptor.cut + NEXT, me.z)) return step(x, z);
  wish.z = Math.min(receptor.cut + NEXT, me.z); travel.outOf(cell, wish);
  return step(wish.x, wish.z);
};

// ---- panels
const SIDE = { angle: 0.78, distance: 1.2, drop: 0.16 };          // diagnostics on the left, when asked for or when something fails
const RIGHT = { angle: -0.8, distance: 1.15, drop: 0.24 };        // the check on the right. The line to the receptor stays free
const NEAR = { angle: -0.8, distance: 0.85, drop: 0.2 };          // the check when he calls it: beside the way he looks
const witness = new Witness({ renderer, rig });
const check = new DeviceCheck({ pace: () => witness, travel: change, toggle: () => receptor.open(!receptor.isOpen), height: showHeight, bring: bringBack, small: () => travel.stop.key === 'human', busy: () => travel.moving, isOpen: () => receptor.isOpen });
// next to the membrane, and with it in his view
const isClose = () => { if (small()) return false; built(head.position, me); return me.z - receptor.cut < CLOSE && Math.abs(me.x) < sheet.half * SCALE && Math.abs(wrap(head.yaw - cell.turn)) < 1.4; };
const diagnostics = new Diagnostics(() => ({
  build: BUILD, session: renderer.xr.getSession(), space: SPACE, input, height: head.height, raised: rig.position.y,
  fps: witness.fps, longest: witness.longest, script,
  module: travel.moving ? 'changing scale' : small() ? 'human size' : 'protein size', station: isClose() ? 'next to the membrane' : `the wrist says ${wrist.text} nm`, step: `${check.count} of ${check.boxes.length}`,
}));
diagnostics.show(false); readout.show(false); renderer.initTexture(readout.texture);       // sent once now, so that the first grip does not wait for it
HOLD.check.add(check.object); HOLD.diagnostics.add(diagnostics.object); HOLD.readout.add(readout.object);
for (const fault of [check, diagnostics, readout].flatMap(checkPanel)) console.error(fault);
// ---- his height on his left wrist, and who comes first when there are more than three texts
const wrist = new WristBar({ input, head });
const desk = new Desk([[HOLD.wrist, () => wrist.speaks], [HOLD.line, () => line.visible], [HOLD.readout, () => readout.visible], [HOLD.check, () => check.visible], [HOLD.note, () => note.visible], [HOLD.diagnostics, () => diagnostics.visible], [HOLD.name, () => name.visible]].map(([holder, wants]) => ({ holder, wants })));
for (const t of [wrist.letters.texture, ...[...line.pages.values()].map(p => p.texture)]) renderer.initTexture(t);
for (const s of input.slots) witness.watch(s.laser, `laser ${s.index}`);
witness.watch(wrist.plate, 'wrist bar'); witness.watch(line.object, 'narration'); witness.watch(marker.ring, 'marker'); witness.watch(marker.running, 'running rings');
witness.watch(check.face, 'check panel'); witness.watch(diagnostics.face, 'diagnostics'); witness.watch(readout.face, 'readout'); witness.watch(receptor.mesh, 'receptor');
sheet.object.traverse(n => { if (n.isMesh) witness.watch(n, n.name === 'lipid body' ? 'lipid in the hand' : 'membrane'); });
mol.traverse(n => { if (n.isMesh) witness.watch(n, 'carazolol'); }); lig.ghost.traverse(n => { if (n.isMesh) witness.watch(n, 'crystal pose'); });
witness.follow('check', check.texture); witness.follow('diagnostics', diagnostics.texture); witness.follow('readout', readout.texture);

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function inView(p) {
  const x = p.object.position.x - head.position.x, z = p.object.position.z - head.position.z;
  return p.visible && !desk.waits(p === check ? HOLD.check : HOLD.diagnostics) && Math.hypot(x, z) < 2.3 && Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) < Math.max(1.05, (p.round || 0) + 0.4);
}
function put(p, place) { const spot = clearOf(place, p); p.round = Math.abs(spot.angle); p.bring(head, spot); p.show(true); makeRoomFor(); }
function toggle(p, place) { if (inView(p)) p.show(false); else put(p, place); }

// A panel must not land inside the receptor or the membrane, nor between the eyes and the pocket, nor on the other panel. Close to the
// receptor, straight ahead is both of the first two. So the wished place is tried first, then others, further and further round.
// The readout is small and needs less room: it brings its own sizes, its own rules in `also`, and it may find no place, null.
const solid = (at, margin) => receptor.holds(built(at, me), margin / cell.k) || sheet.holds(at, margin / cell.k);      // margin: metres in the room, at any scale
const trial = new THREE.Object3D(), edge = new THREE.Vector3(), pocketAt = new THREE.Vector3(), ROUND = [-0.8, 0.8, -1.1, 1.1, -1.5, 1.5, -2.2, 2.2];
function clearOf(place, panel, { round = ROUND, half = 0.45, margin = 0.1, away = 0.55, apart = 0.8, also = () => true, otherwise = place } = {}) {
  model.localToWorld(pocketAt.copy(crystal.p));
  const toPocket = Math.atan2(head.position.x - pocketAt.x, head.position.z - pocketAt.z);
  for (const angle of [place.angle, ...round]) {
    if (Math.abs(wrap(head.yaw + angle - toPocket)) <= away) continue;
    before(trial, head, { ...place, angle }); trial.updateMatrixWorld();
    const free = [-half, 0, half].every(x => !solid(trial.localToWorld(edge.set(x, 0, 0)), margin));
    const alone = [check, diagnostics].every(p => p === panel || !p.visible || p.object.position.distanceTo(trial.position) > apart);
    if (free && alone && also()) return { ...place, angle };
  }
  return otherwise;
}

// ---- where the readout stands. It is in view as long as carazolol is in the hand: it keeps its place in the room while he
// looks about a little, comes along when it would leave his view, and then eases back to where both eyes see all of it.
// And it never stands on the way from a hand to the pocket, nor on the way that carazolol still has to go, as he sees
// them: what is clear to the eyes is clear to the ray. Nor does it stop the ray of a free hand, wherever that points.
// When one of these comes to its place, it goes to the nearest free place at once. It does not glide there, because it
// could glide across the way.
const LOOK = { calm: 0.5, most: 0.62, level: 0.12, tilt: 0.38, steep: 0.6 };       // radians from where he looks: it rests within calm and level
const PLACES = [0.5, 0.62, 0.42, 0.25, 0].flatMap(side => [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45].flatMap(up => [[side, up], [-side, up]]));    // where it may go
const FAR = 0.7, CLOSEST = 0.34, LONG = 0.16;                     // metres from his eyes; half the length of carazolol, which stays free in the pocket
const HAND = 0.05, BODY = 0.1, THIN = 0.035;                      // metres: half a hand; half the width of carazolol; as little as both eyes allow
const eyes = new THREE.Vector3(), here = new THREE.Vector3(), there = new THREE.Vector3(), start3 = new THREE.Vector3(), end3 = new THREE.Vector3();
const { clamp } = THREE.MathUtils;
let seat = null, rest = 0;                                        // the turn of its place in the visitor's own frame, and the height as an angle; frames to wait

// Would a panel at `trial`, w by h metres to each side of its middle, hide any of a way from the eyes? The eyes and its four
// edges make a pyramid. The way, as thick as it is, is cut with the four sides of it. What is left is hidden.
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
const waysFree = (w, h, wide) => !hides(start3.setFromMatrixPosition(mol.matrixWorld), pocketAt, wide ? BODY : THIN, w, h)
  && !input.slots.some(s => s.source && s.controller.visible && hides(start3.setFromMatrixPosition(s.controller.matrixWorld), pocketAt, wide ? HAND : THIN, w, h));
// the ray of a free hand goes 4 metres straight on; it would end on a panel that stands in it, 2 cm of edge included
const raysFree = (w, h) => !input.slots.some(s => {
  if (!s.source || !s.controller.visible || s.holding) return false;
  trial.worldToLocal(here.setFromMatrixPosition(s.controller.matrixWorld)); trial.worldToLocal(there.set(0, 0, -4).applyMatrix4(s.controller.matrixWorld));
  const t = here.z / (here.z - there.z); here.lerp(there, t);
  return t > 0 && t < 1 && Math.abs(here.x) < w + 0.02 && Math.abs(here.y) < h + 0.02;
});
// the other texts have to stay readable. Each is two thick ways, side by side, and together they are as large as it is
const TEXTS = [{ at: check.object, w: check.width, h: check.height }, { at: diagnostics.object, w: diagnostics.width, h: diagnostics.height }, { at: note.mesh, w: 0.56, h: 0.175 }, { at: wrist.words, w: 0.114, h: 0.044 }];
const textsFree = (w, h) => !TEXTS.some(({ at, w: W, h: H }) => at.visible && [-1, 1].some(s => hides(
  at.localToWorld(start3.set(H / 4 - W / 2, s * H / 4, 0)), at.localToWorld(end3.set(W / 2 - H / 4, s * H / 4, 0)), H / 4, w, h)));

const gapTo = eyes => receptor.gap(built(eyes, me)) * cell.k;     // metres in the room from his head to the side of the receptor
const beyond = (x, limit) => Math.sign(x) * Math.max(0, Math.abs(x) - limit);     // how far x is outside -limit to limit

function seatReadout(dt) {
  const began = performance.now(), holder = inHand();
  if (small() || !holder && !(settled && began - settledAt < STAY)) { seat = null; rest = 0; readout.show(false); return; }
  if (rest > 0) { rest--; return; }                               // there was no place at all, with a hand before his face. It looks again soon
  // as near as the pocket, so that the eyes need not refocus, and always the same size to the eye
  const toIt = model.localToWorld(pocketAt.copy(crystal.p)).distanceTo(head.position), depth = receptor.isOpen ? 0.8 * toIt : gapTo(head.position) - 0.05;
  const r = clamp(depth, CLOSEST, FAR), size = r / FAR, w = readout.width / 2 * size, h = readout.height / 2 * size, away = Math.atan(LONG / toIt) + w / r + 0.02;
  const stand = (angle, pitch, spare, strict, fresh = 0) => {     // spare: how much free view it wants around it, in radians
    const W = w + spare * r, H = h + spare * r;
    return clearOf({ angle, pitch, distance: r * Math.cos(pitch), drop: -r * Math.sin(pitch) }, readout, {
      round: [], half: w, margin: strict ? 0.02 : -Infinity, away: away + fresh, apart: 0,
      also: () => waysFree(W, H, strict) && raysFree(W, H) && (!strict || textsFree(W, H)), otherwise: null });
  };
  const first = holder?.side === 'left' ? -1 : 1, level = clamp(head.pitch, -0.45, 0.1), ease = 1 - Math.exp(-dt * 5);     // first: the side of the free hand
  const turn = seat && clamp(wrap(rig.rotation.y + seat.turn - head.yaw), -LOOK.most, LOOK.most), tilt = seat && clamp(seat.pitch, head.pitch - LOOK.tilt, head.pitch + LOOK.tilt);
  // it eases back only into a place with room around it, or a trembling hand would push it out again and again
  const stay = strict => seat && (stand(turn - beyond(turn, LOOK.calm) * ease, tilt - beyond(tilt - level, LOOK.level) * ease, 0.12, strict) || stand(turn, tilt, 0, strict));
  let list = null;
  const move = (spare, strict) => {                               // the nearest place first, and rather beside him than before him
    const x = seat ? turn : first * LOOK.calm, y = seat ? tilt : level;
    list ||= PLACES.map(([a, up]) => ({ a, p: level + up, far: Math.hypot(a - x, level + up - y) + Math.abs(Math.abs(a) - LOOK.calm) }))
      .filter(k => Math.abs(k.p - head.pitch) < LOOK.steep).sort((k, l) => k.far - l.far);
    for (const k of list) { const s = stand(k.a, k.p, spare, strict, strict ? 0.1 : 0); if (s) return s; }
    return null;
  };
  // better close to a way, or in front of a text, than nowhere. But never in the way
  const spot = stay(true) || move(0.16, true) || move(0.06, true) || stay(false) || move(0, false);
  if (seat && (!spot || Math.hypot(spot.angle - turn, spot.pitch - tilt) > 0.1)) log.aside++;
  readout.show(!!spot); makeRoomFor(); if (!spot) rest = 5;
  seat = spot && { turn: head.yaw + spot.angle - rig.rotation.y, pitch: spot.pitch };
  if (spot) { readout.object.scale.setScalar(size); readout.bring(head, spot); readout.object.updateMatrixWorld(); }
  log.placing += performance.now() - began;
}

// ---- where the narration stands: near the place he looks at, wherever that is, and not over another text. He presses the
// button on the panel, so it begins there, over the panel, rather on the side where the receptor stands. While the scale changes
// it keeps its place in the room, and comes along softly when it would leave his view. After the move the rules of the readout
// hold for it too: never on the way from his eyes or from a hand to the pocket, and if one of them comes to its place, it goes to
// the nearest free place at once.
const SAY = { above: 0.2, calm: 0.3, most: 0.45, stay: 2600, far: 1.05, close: 0.5 };       // radians: best so far above the place he looks at; how far from there it may stand while the scale changes, and afterwards; ms after the move; metres from his eyes
const SPOTS = [0.2, 0.28, 0.12, 0.36, 0.44, -0.24, -0.34].flatMap(up => [0, 0.12, -0.12, 0.26, -0.26, 0.4, -0.4].map(side => [side, up]));
let lineAt = null, endsAt = 0, lineFar = SAY.far;                   // its place in the visitor's own frame; when it goes; how far off it stands
function seatLine(dt) {
  if (!line.visible) { lineAt = null; return; }
  if (performance.now() > endsAt) { line.show(false); lineAt = null; return; }
  if (!travel.moving) lineFar = small() ? SAY.far : clamp(gapTo(head.position) - 0.1, SAY.close, SAY.far);      // not inside the receptor
  const r = lineFar, w = line.width / 2 * r, h = line.height / 2 * r;
  const at = lineAt ? { angle: wrap(rig.rotation.y + lineAt.turn - head.yaw), pitch: lineAt.pitch } : { angle: 0, pitch: head.pitch + SAY.above };
  const put3 = (angle, pitch) => { before(trial, head, { angle, distance: r * Math.cos(pitch), drop: -r * Math.sin(pitch) }); trial.updateMatrixWorld(); };
  const free = (angle, pitch) => { put3(angle, pitch); return !hides(pocketAt, pocketAt, small() ? HAND : LONG, w, h) && waysFree(w, h, false) && textsFree(w, h); };
  let good = true;
  if (travel.moving) {
    if (!lineAt) {
      const there = clamp(wrap(Math.atan2(head.position.x - cell.at.x, head.position.z - cell.at.z) - head.yaw), -0.26, 0.26), cost = ([side, up]) => Math.abs(side - there) + Math.abs(up - SAY.above);
      const best = SPOTS.filter(([side]) => Math.abs(side) < 0.3).sort((a, b) => cost(a) - cost(b)).find(([side, up]) => { put3(side, head.pitch + up); return textsFree(w, h); });
      if (best) { at.angle = best[0]; at.pitch = head.pitch + best[1]; }
    }
    const x = at.angle, y = at.pitch - head.pitch - SAY.above, off = Math.hypot(x, y), k = off > SAY.calm ? (off - SAY.calm) / off * (1 - Math.exp(-dt * 6)) : 0;
    at.angle -= x * k; at.pitch -= y * k;
  } else {
    model.localToWorld(pocketAt.copy(crystal.p));
    good = Math.hypot(at.angle, at.pitch - head.pitch - SAY.above) < SAY.most && free(at.angle, at.pitch);
    if (!good) for (const [side, up] of SPOTS) { const pitch = clamp(head.pitch + up, -0.75, 0.9); if (free(side, pitch)) { at.angle = side; at.pitch = pitch; good = true; break; } }
  }
  if (!good) { line.show(false); lineAt = null; return; }           // no place at all. It has been there for the whole move, so it has been read
  lineAt = { turn: head.yaw + at.angle - rig.rotation.y, pitch: at.pitch };
  before(line.object, head, { angle: at.angle, distance: r * Math.cos(at.pitch), drop: -r * Math.sin(at.pitch) }); line.object.scale.setScalar(r); line.object.updateMatrixWorld();
}

// ---- the move. It can start from anywhere, whatever he holds and wherever he looks
const FRONT = 1.2, ROOMY = 1.35, SINK = 0.98;                     // radians: so far to the side he still stands before the open side; metres: his eyes from the middle of the receptor, at least; how deep the stand goes
let standTurn = 0, needsStand = false;
function change() {
  if (travel.moving) return;
  const down = travel.stop.key === 'human';
  travel.go(down ? 'protein' : 'human', down ? arrival() : null);
}

// Where he will stand, and which way the world comes up. If he has walked round the marker, it comes up turned towards him.
// If he stands where the receptor will be, he is moved back from it, straight, and no further than he has to.
function arrival() {
  const x = head.position.x - cell.at.x, z = head.position.z - cell.at.z, far = Math.hypot(x, z), from = far > 0.25 ? Math.atan2(x, z) : head.yaw;
  if (Math.abs(wrap(from - cell.turn)) > FRONT) cell.turn = Math.abs(wrap(from)) > FRONT ? from : 0;
  needsStand = cell.turn !== standTurn;
  back.setFromMatrix4(turned.makeRotationY(-cell.turn));
  return far < ROOMY ? { x: cell.at.x + Math.sin(from) * ROOMY, z: cell.at.z + Math.cos(from) * ROOMY } : null;
}
function setOff(from, to) {
  // What he holds goes with its own world. A lipid goes home into the sheet. Carazolol goes home to its stand, or stays in the
  // pocket if he was about to let it go there. What lies somewhere keeps its place.
  const drug = !!inHand();
  for (const s of input.slots) if (s.holding) grabber.end(s);
  if (drug && !settled) ligandTrip.send(home, 0.8, OPEN);
  note.show(false); height.show(false); name.show(false); readout.show(false); seat = null; walker.stop(); check.sort(); gliding = false; left = 0;
  for (const s of input.slots) { grabber.reach(s, null); input.point(s, null); }
  line.say(to.key); line.show(true); lineAt = null; endsAt = Infinity;
  lineFar = to.key === 'human' ? SAY.far : travel.ahead(() => clamp(gapTo(head.position) - 0.1, SAY.close, SAY.far));
  for (const p of [check, diagnostics]) if (p.visible && travel.ahead(() => inTheWay(p))) { const o = new THREE.Object3D(); travel.ahead(() => before(o, head, clearOf(p === check ? RIGHT : SIDE, p))); moveOver.set(p, o); }
}
function arrived(stop, facts) {
  for (const s of input.slots) s.jumping = false;
  endsAt = performance.now() + SAY.stay; check.sort(); witness.closely = 6; moveOver.clear();
  for (const p of [check, diagnostics]) if (p.visible && inTheWay(p)) { const at = clearOf(p === check ? RIGHT : SIDE, p); p.round = Math.abs(at.angle); p.bring(head, at); facts.panels = true; }
  if (stop.key === 'protein' && settled) settledAt = performance.now();      // it is still in the pocket: its numbers are shown once more
  if (!facts.whole) return;                                       // he left VR on the way: no box ticks for that
  if (facts.seconds >= 2 && facts.seconds <= 3 && line.visible) check.mark('travel');
  if (stop.key === 'human') wentUp = true; else if (wentUp && check.done.get('travel')) check.mark('again');
}
let wentUp = false;
const moveOver = new Map();                                       // panels that stand where the molecular world will be: where they go while it is still small

// Is a panel in the way, where it stands now? Not in the receptor or the sheet, not between his eyes and the pocket, not
// between a hand and the pocket
function inTheWay(p) {
  const at = p.object, half = p.width / 2, w = half + 0.03, h = p.height / 2 + 0.03;
  at.updateWorldMatrix(true, false); model.localToWorld(pocketAt.copy(crystal.p));
  if ([-half, 0, half].some(x => solid(at.localToWorld(edge.set(x, 0, 0)), 0.02))) return true;
  const to = Math.hypot(at.position.x - head.position.x, at.position.z - head.position.z), turn = a => Math.atan2(head.position.x - a.x, head.position.z - a.z);
  if (to < head.position.distanceTo(pocketAt) + 0.3 && Math.abs(wrap(turn(at.position) - turn(pocketAt))) < Math.atan2(half, to) + 0.1) return true;
  return input.slots.some(s => {
    if (!s.source || !s.controller.visible) return false;
    at.worldToLocal(here.setFromMatrixPosition(s.controller.matrixWorld)); at.worldToLocal(there.copy(pocketAt));
    const t = here.z / (here.z - there.z); here.lerp(there, t);
    return t > 0 && t < 1 && Math.abs(here.x) < w && Math.abs(here.y) < h;
  });
}

// once a frame, before anything else moves
function move(dt, now) {
  if (travel.moving) {
    travel.update(dt, now); witness.closely = Math.max(witness.closely, 1);
    if (travel.moving) for (const s of input.slots) s.jumping = true;                                       // no laser and no pointing, as while he chooses a place to jump to
    for (const [p, to] of moveOver) { const k = 1 - Math.exp(-dt * 9); p.object.position.lerp(to.position, k); p.object.quaternion.slerp(to.quaternion, k); }
  }
  tunnel.follow(travel); marker.follow(travel, 'human'); moveStand();
  wrist.tell(travel.nanometres(head.position.y), travel.magnification);
  if (travel.done.length) travel.done.at(-1).says ??= wrist.text;
}
// The stand belongs to the room and stays where it is. Only if the world comes up turned towards him, the stand has to come
// along: it goes down into the floor at its old place, and comes up at its new one.
function moveStand() {
  if (!needsStand) return;
  const t = travel.moving ? travel.t : 1, down = smooth(t / 0.2), up = smooth((t - 0.72) / 0.28);
  if (t > 0.5 && standTurn !== cell.turn) {
    standTurn = cell.turn;
    const x = standAt.x, z = standAt.z; travel.turnAbout(cell, stand.position.set(x, 0, z)); stand.rotation.y = standTurn;
    sun.position.set(stand.position.x - x, 0, stand.position.z - z).add(sunAt); sun.target.position.set(stand.position.x - x, 0, stand.position.z - z).add(sunTo);      // so that its shadow comes along. The light is the same
  }
  stand.position.y = -SINK * (t > 0.5 ? 1 - up : down);
  renderer.shadowMap.needsUpdate = true;
  if (!travel.moving) needsStand = false;
}
const sun = scene.children.find(o => o.isDirectionalLight), sunAt = sun.position.clone(), sunTo = sun.target.position.clone();

// Do all three numbers change while the hand moves it? By what the panel shows, not by what was computed. For the report
function watchNumbers() {
  if (log.changed || !readout.visible || !inHand() || ligandTrip.pull) return;
  const shown = readout.drawn;
  if (!shownFirst && readout.values.every((v, i) => v === shown[i])) shownFirst = { was: shown.slice(), changed: [false, false, false] };
  shownFirst?.was.forEach((v, i) => { if (shown[i] !== v) shownFirst.changed[i] = true; });
  if (shownFirst?.changed.every(Boolean)) log.changed = true;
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
function follow(dt) {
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

// ---- the visitor starts in the middle and faces the receptor, wherever he really stands and looks (Milestone 1, unchanged)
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
    if (cell.turn && travel.stop.key === 'protein') { travel.turnAbout(cell, rig.position); rig.rotation.y += cell.turn; }      // before the open side, whichever way the world is turned
    rig.position.y = p.y < SEATED ? STANDING - p.y : 0;
  }
  risen = rig.position.y > 0 && p.y > SEATED + 0.08 ? risen + dt : 0;
  if (risen > 0.7) rig.position.y = Math.max(0, rig.position.y - dt * 0.9);
  head.position.applyAxisAngle(UP, rig.rotation.y).add(rig.position);
  head.quaternion.premultiply(rig.quaternion);
  head.yaw = turnOf(head.quaternion); head.pitch = euler.x;
  if (placing > 0 && --placing === 0) { check.bring(head, RIGHT); diagnostics.bring(head, SIDE); }
}

// ---- what is being pointed at. One name at a time, and none while a note is open
let shownFor = 0;
function nameIt(dt) {
  let best = null;
  for (const s of input.slots) if (s.source && !s.holding && speaks(s.hit) && (!best || s.hit.distance < best.distance)) best = s.hit;
  const kind = best?.spec.kind;
  const text = best && !travel.moving && !note.visible && !full() && (kind === 'marker' ? 'Receptor' : kind === 'ligand' ? 'Carazolol' : kind === 'receptor' ? receptor.residueAt(best.point)?.name : PART[partOf(best)]);
  name.show(!!text);
  shownFor = text && kind === 'membrane' && !desk.waits(HOLD.name) ? shownFor + dt : 0;
  if (!text) return;
  name.set(text); name.at(best.point, head.position);
  if (shownFor > 0.5) check.mark('point');                         // long enough to be seen, not a ray passing by
}
let readFor = 0;
function watchWrist(dt) { readFor = wrist.speaks ? readFor + dt : 0; if (readFor > 0.5) check.mark('wrist'); }      // long enough to be read
function watchHands() {
  const l = input.side('left'), r = input.side('right');
  if (l?.controller.visible && r?.controller.visible) check.mark('controllers');
  check.warn(input.quiet ? 'No controllers yet. Pull a trigger on each one.\nStill nothing? Press the Menu button, then Resume.' : '');
}

// one broken part must not take the others down with it
const told = new Map();
function guard(part, job) {
  try { job(); } catch (e) {
    const t = performance.now();
    if (t - (told.get(part) ?? -1e9) > 1000) { told.set(part, t); console.error(part + ':', e); }
  }
}

const CLOSE = 1.2, SAVE = 5000;                                   // metres from the cut: next to the membrane; ms
let last = 0, script = '0.0', cost = 0, spent = 0, saved = 0;
function frame(now, xrFrame) {
  const began = performance.now(), dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), session = renderer.xr.getSession();
  last = now;
  if (session && xrFrame) {
    guard('head', () => readHead(xrFrame, dt));
    guard('controllers', () => input.read(session, now));
    guard('the move', () => move(dt, now));
    if (!travel.moving) guard('walking', () => walker.update(dt));
    guard('pocket', () => receptor.update(dt));
    guard('detail', detail);
    scene.updateMatrixWorld();
    guard('wrist', () => { wrist.update(dt); watchWrist(dt); });
    guard('readout', () => seatReadout(dt));                      // before the rays, so that no ray ever meets it on its way
    guard('narration', () => seatLine(dt));
    guard('texts', () => desk.settle());                          // before the rays too: no ray ends on a text that waits
    guard('pointing', () => input.aim(head.position));
    if (!travel.moving) guard('grabbing', () => grabber.update(now));
    guard('carazolol', () => moveLigand(dt));
    guard('lipid', () => moveLipid(dt));
    guard('panels', () => { if (!travel.moving) follow(dt); watchHands(); nameIt(dt); if (!note.visible) height.show(false); watchErrors(); desk.settle(); });
    guard('pace', () => {
      witness.frame(now, { visible: session.visibilityState === 'visible', zone: travel.moving ? 'moving' : small() ? 'small' : !isClose() ? 'far' : input.slots.some(s => s.holding) ? 'holding' : receptor.isOpen ? 'pocket' : 'close', script: spent, triangles: renderer.info.render.triangles });
      if (witness.held >= 10) check.mark('frames');
      if (now - saved > SAVE) { saved = now; keep(); witness.save(report(false), false); }
    });
  }
  if (warming && xrFrame) guard('warming', warm);
  guard('drawing', () => { readout.refresh(performance.now()); watchNumbers(); check.refresh(performance.now()); diagnostics.refresh(performance.now()); });
  spent = performance.now() - began; cost += (spent - cost) * 0.05; script = cost.toFixed(1);
  renderer.render(scene, camera);
}
// How finely the molecules are drawn goes by how large they look to him: by his distance in their own frame
function detail() { if (molecules.visible) { sheet.see(head.position); receptor.see(built(head.position, me)); } }

// The first move must not wait for the graphics chip. At the start of a visit, all that a move will show is drawn once, as a
// speck or outside his view, so that every shader is built and every shape has been sent before it is needed.
let warming = false;
function warm() {
  const kept = []; scene.add(wrist.object);
  for (const o of [molecules, tunnel.object, marker.running, wrist.object, line.object, readout.object, note.mesh, name.mesh]) {
    if (o !== wrist.object && o !== marker.running && o !== molecules) o.scale.setScalar(1e-6);
    o.traverse(n => { kept.push([n, n.visible, n.frustumCulled]); n.visible = true; n.frustumCulled = false; });
  }
  scene.updateMatrixWorld(); renderer.render(scene, camera);
  for (const [n, seen, culled] of kept) { n.visible = seen; n.frustumCulled = culled; }
  tunnel.object.scale.setScalar(1); warming = false;
}

// ---- in and out of VR
let rows = [];                                                    // the diagnostics as they were in VR; afterwards they are empty
const keep = () => { rows = diagnostics.rows().filter(r => !['errors', ''].includes(r[0]) || r[2] === 'head'); witness.layer(); };
const byHand = () => [
  `carazolol: taken ${log.taken} times, let go ${log.let} times, nearest to the crystal pose ${Number.isFinite(log.nearest) ? log.nearest.toFixed(2) + ' angstrom' : 'not tried'}`,
  `lipid: taken out ${lipidLog.out} times, back in its place ${lipidLog.back} times`,
  `moves: ${travel.done.length ? travel.done.slice(-12).map(d => `to ${d.to} size ${d.whole ? `in ${d.seconds.toFixed(2)} s` : 'not finished, he left'}, longest frame ${Math.round(d.longest)} ms, wrist ${d.says} nm${d.slid ? `, moved back ${d.slid.toFixed(2)} m` : ''}${d.panels ? ', a panel was put aside' : ''}`).join('; ') : 'none'}`,
  log.settled ? `settled from ${log.settled.d.toFixed(2)} angstrom, ${log.settled.s.toFixed(0)} s after it was first taken` : 'not settled',
  log.frames ? `readout: on for ${log.frames} frames, redrawn ${readout.redraws} times, at most ${readout.busiest} in one second, moved aside ${log.aside} times, all three numbers changed in the hand: ${log.changed ? 'yes' : 'no'}` : 'readout: not shown',
  log.frames ? `readout work in one frame: numbers ${(log.reading / log.frames).toFixed(3)} ms, place ${(log.placing / log.frames).toFixed(3)} ms` : '', ''];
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
  travel.set('human'); wentUp = false; needsStand = false; check.sort(); moveOver.clear(); warming = true;
  placing = 8; last = saved = performance.now(); input.restart(); witness.begin(); gliding = false; left = 0;
  $('card').hidden = true;
  // the headset may start at 90 frames a second; this page is built for 72
  try { if (Array.from(session.supportedFrameRates || []).includes(FPS)) session.updateTargetFrameRate(FPS).catch(() => {}); } catch { /* it keeps its own rate */ }
  renderer.xr.getReferenceSpace().addEventListener('reset', () => { placing = 2; });
});
renderer.xr.addEventListener('sessionend', () => {
  travel.finish(); line.show(false); moveStand();                  // he left on the way: it ends here
  const text = report(true); witness.save(text, true);
  if (lipid.from) { lipidTrip.flight = null; lipid.arrive(); }         // whatever he held has been let go; a lipid belongs in the sheet
  walker.stop(); note.show(false); name.show(false); readout.show(false); seat = null; preview();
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
function preview() {                                               // the picture behind the page: protein size, as he will see it
  cell.turn = 0; back.identity(); if (standTurn) { needsStand = true; moveStand(); } travel.set('protein'); check.sort(); tunnel.follow(travel); marker.follow(travel, 'human'); wrist.object.visible = false; desk.settle();
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(0.05, 1.62, 0.75); camera.rotation.set(-0.16, 0.02, 0);
  camera.fov = 55; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  head.position.set(0, 1.62, 0); head.yaw = 0;
  check.bring(head, RIGHT); diagnostics.bring(head, SIDE);
  sheet.see(camera.position); receptor.see(camera.position);
}
addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// Read-only window for the tests. They look here; they never act here.
window.R5 = { THREE, BUILD, INTERACTIVE, travel, molecules, cell, tunnel, marker, wrist, line, desk, HOLD, LINES, MAGNIFIED, input, grabber, walker, room, stand, receptor, sheet, lipid, lipidLog, height, WORDS, PART, lig, mol, home, log, check, panel: check, diagnostics, readout, name, note, witness, head, rig, scene, renderer, camera, checkPanel, STAND, SCALE, GOOD,
  state: () => ({ pull: !!ligandTrip.pull, flight: !!ligandTrip.flight, matched, settled, drawing: !!lipidTrip.pull, returning: !!lipidTrip.flight }) };

preview();
// every piece of the sheet goes to the graphics chip once now, so that no first look at one has to wait for it
const shut = [];
sheet.object.traverse(o => { shut.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
renderer.render(scene, camera);
for (const [o, seen, culled] of shut) { o.visible = seen; o.frustumCulled = culled; }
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
