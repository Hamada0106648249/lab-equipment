// How high the pocket lies in the membrane, drawn only when he asks: one line at the midplane, one at the level of the
// ligand's middle, and an arrow between them. No words here; they are in the note that opens with it.
import * as THREE from 'three';

const OUT = 0.06, THICK = 0.0045, LONG = 1.12, ARROW = 0.95, NOTE = 0.62;   // metres: in front of the cut; half as thick as a line; from the pocket to the left: the lines, the arrow, the note

// at: the middle of the ligand site, in the room
export function makeHeight({ sheet, at }) {
  const object = new THREE.Group(); object.name = 'pocket height'; object.visible = false;
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), middle = sheet.object.position.y, tall = at.y - middle;
  const add = (geometry, x, y) => { const m = new THREE.Mesh(geometry, white); m.position.set(x, y, 0); m.raycast = () => {}; object.add(m); };
  for (const y of [middle, at.y]) add(new THREE.BoxGeometry(LONG, 2 * THICK, 2 * THICK), -LONG / 2, y);
  add(new THREE.SphereGeometry(3 * THICK, 20, 14), 0, at.y);
  add(new THREE.BoxGeometry(2 * THICK, tall - 0.06, 2 * THICK), -ARROW, middle + tall / 2);
  for (const [s, y] of [[1, at.y], [-1, middle]]) add(new THREE.ConeGeometry(0.016, 0.045, 20).translate(0, -0.0225, 0).rotateZ(s > 0 ? 0 : Math.PI), -ARROW, y - s * THICK);
  object.position.set(at.x, 0, sheet.object.position.z + OUT);
  return { object, tall, middle: new THREE.Vector3(at.x - NOTE, at.y, object.position.z), show(on) { object.visible = on; }, get visible() { return object.visible; } };
}
