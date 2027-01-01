// The live readout, for the molecule in the hand, with its name and its colour on it, so that with one in each hand nobody
// takes one for the other. A molecule that has a crystal pose in this structure has three numbers. One that has none has two,
// and in the place of the RMSD the panel says so.
//
// The distance is to the nearer of the two carboxylate oxygens of Asp138, as r7/score.js measures it. r6/readout.js named OD2
// on its face; this one does not name an oxygen, because which of the two is nearer is a property of the pose and not of the
// measurement. The line under it says which distance it is.
//
// As in r3/readout.js the numbers are computed on every frame, and the panel is drawn again only when something on it has
// changed, never more than RATE times a second. When another molecule comes to it, it is drawn at once: it never stands there
// with the name or the numbers of the one before. That drawing takes the place of the next one, so the limit still holds.
import { Panel, FONT, rounded } from '../m1-2/panel.js';
import { RATE, BRIDGE } from '../r3/readout.js';
import { GOOD } from '../r2/ligand.js';
import { CUT } from './score.js';

const GREEN = '#58d39b', DIM = '#8fa6b3', LABEL = '#c4d6df', MARK = '#2bb7b0';    // MARK: the colour of Asp138 in the open pocket
export const NO_POSE = 'No crystal pose here, so no RMSD';

// In hundredths of an angstrom. A value over its limit never reads as the limit: 2.003 is not green, so it reads 2.01.
const hundredths = (d, limit) => Math.max(Math.round(d * 100), d > limit ? Math.round(limit * 100) + 1 : 0);

export class Readout extends Panel {
  constructor({ of }) {
    super({ name: 'readout', width: 0.25, height: 0.158, px: 560, edge: 0x24323c });
    this.of = of;
    this.who = null; this.shown = null;                           // the molecule it is about now, and the one it was drawn for
    this.values = [0, null, 0]; this.drawn = [null, null, null];  // contacts, RMSD or null, distance: as they are, and as the panel shows them
    this.last = -Infinity; this.redraws = 0; this.busiest = 0; this.times = [];
  }

  // every frame, and it draws nothing. who: { name, carbon, amine }
  tell(who, { contacts, rmsd, anchor }) {
    this.who = who; this.values[0] = contacts; this.values[1] = rmsd === null ? null : hundredths(rmsd, GOOD); this.values[2] = hundredths(anchor, BRIDGE);
  }

  refresh(now) {
    if (!this.visible || !this.who) return;
    const v = this.values, d = this.drawn, other = this.who !== this.shown, due = this.last + 1000 / RATE;
    if (now < due && !other) return;
    if (!other && v[0] === d[0] && v[1] === d[1] && v[2] === d[2]) return;
    this.last = Math.max(now, other ? due : now); this.shown = this.who; d[0] = v[0]; d[1] = v[1]; d[2] = v[2];
    this.draw(this.g, this.W, this.H);
    this.texture.needsUpdate = true;
    this.redraws++; this.times.push(now);
    while (now - this.times[0] >= 1000) this.times.shift();
    this.busiest = Math.max(this.busiest, this.times.length);     // the most redraws in any one second, for the report
  }
  // does the panel say this, now, about this molecule? For the boxes of the device check
  says(who, contacts, rmsd, anchor) { const d = this.drawn; return this.visible && this.shown === who && d[0] === contacts && d[1] === rmsd && d[2] === anchor; }

  draw(g, W, H) {
    const [contacts, rmsd, anchor] = this.drawn, { name, carbon, amine } = this.shown, right = W - 28;
    g.fillStyle = '#101b23'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    const label = (text, y) => { g.textAlign = 'left'; g.fillStyle = LABEL; g.font = `500 30px ${FONT}`; g.fillText(text, 28, y, 316); };
    const number = (text, y, colour) => { g.textAlign = 'right'; g.fillStyle = colour; g.font = `700 54px ${FONT}`; g.fillText(text, right, y, 210); };
    const angstrom = (n, y, colour, unit) => {
      g.textAlign = 'right'; g.fillStyle = unit; g.font = `500 32px ${FONT}`; g.fillText('Å', right, y);
      g.fillStyle = colour; g.font = `700 54px ${FONT}`; g.fillText((n / 100).toFixed(2), right - 32, y, 180);
    };
    g.fillStyle = '#' + carbon.toString(16).padStart(6, '0'); g.beginPath(); g.arc(40, 36, 12, 0, 2 * Math.PI); g.fill();
    g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `700 32px ${FONT}`; g.fillText(name, 64, 47);
    label('Contact score', 108); number(`${contacts} of ${this.of}`, 108, '#ffffff');
    // the 19 residues are those around the crystal pose of carazolol, so for another molecule they are the residues of the pocket
    g.textAlign = 'left'; g.fillStyle = DIM; g.font = `400 27px ${FONT}`; g.fillText(`Residues within ${CUT} Å, ${rmsd === null ? `of the ${this.of} in the pocket` : 'as in the crystal pose'}`, 28, 146, W - 56);
    g.fillStyle = '#2c3f4b'; g.fillRect(28, 164, W - 56, 2);
    if (rmsd === null) { g.fillStyle = LABEL; g.font = `500 32px ${FONT}`; g.fillText(NO_POSE, 28, 218, W - 56); }
    else { label('RMSD to crystal pose', 224); angstrom(rmsd, 224, rmsd <= GOOD * 100 ? GREEN : '#ffffff', DIM); }
    const near = anchor <= BRIDGE * 100;
    if (near) rounded(g, right - 172, 250, 186, 72, 18, MARK);
    label(`${amine} to Asp138 O`, 306); angstrom(anchor, 306, near ? '#04211f' : '#ffffff', near ? '#04211f' : DIM);
    g.textAlign = 'left'; g.fillStyle = DIM; g.font = `400 27px ${FONT}`; g.fillText('the nearer of its two oxygens', 28, 340, W - 56);
  }
}
