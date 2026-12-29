// Three numbers while carazolol is in the hand, and nothing else.
//
// They are computed on every frame, but drawing a panel is slow on the headset. So the panel is drawn again only when a
// number on it has changed, and never more than RATE times a second. The old station drew its panel on every frame.
import { Panel, FONT, rounded } from '../m1-2/panel.js';
import { GOOD } from '../r2/ligand.js';
import { CUT } from './score.js';

export const RATE = 6;                                            // redraws in one second, at most
export const BRIDGE = 3.5;                                        // angstrom; from here on the distance to Asp138 is marked
const GREEN = '#58d39b', DIM = '#8fa6b3', LABEL = '#c4d6df', MARK = '#2bb7b0';    // MARK: the colour of Asp138 in the open pocket

// In hundredths of an angstrom. A value over its limit never reads as the limit: 2.003 is not green, so it reads 2.01.
const hundredths = (d, limit) => Math.max(Math.round(d * 100), d > limit ? Math.round(limit * 100) + 1 : 0);

export class Readout extends Panel {
  constructor({ of }) {
    super({ name: 'readout', width: 0.25, height: 0.158, px: 560, edge: 0x24323c });
    this.of = of;
    this.values = [0, 0, 0]; this.drawn = [null, null, null];     // contacts, RMSD and distance: as they are, and as the panel shows them
    this.last = -Infinity; this.redraws = 0; this.busiest = 0; this.times = [];
  }

  tell({ contacts, rmsd, anchor }) {                              // every frame, and it draws nothing
    this.values[0] = contacts; this.values[1] = hundredths(rmsd, GOOD); this.values[2] = hundredths(anchor, BRIDGE);
  }

  refresh(now) {
    if (!this.visible || now - this.last < 1000 / RATE) return;
    const v = this.values, d = this.drawn;
    if (v[0] === d[0] && v[1] === d[1] && v[2] === d[2]) return;
    this.last = now; d[0] = v[0]; d[1] = v[1]; d[2] = v[2];
    this.draw(this.g, this.W, this.H);
    this.texture.needsUpdate = true;
    this.redraws++; this.times.push(now);
    while (now - this.times[0] >= 1000) this.times.shift();
    this.busiest = Math.max(this.busiest, this.times.length);     // the most redraws in any one second, for the report
  }

  draw(g, W, H) {
    const [contacts, rmsd, anchor] = this.drawn, right = W - 28;
    g.fillStyle = '#101b23'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    const label = (text, y) => { g.textAlign = 'left'; g.fillStyle = LABEL; g.font = `500 30px ${FONT}`; g.fillText(text, 28, y, 316); };
    const number = (text, y, colour) => { g.textAlign = 'right'; g.fillStyle = colour; g.font = `700 54px ${FONT}`; g.fillText(text, right, y, 210); };
    const angstrom = (n, y, colour, unit) => {
      g.textAlign = 'right'; g.fillStyle = unit; g.font = `500 32px ${FONT}`; g.fillText('Å', right, y);
      g.fillStyle = colour; g.font = `700 54px ${FONT}`; g.fillText((n / 100).toFixed(2), right - 32, y, 180);
    };
    label('Contact score', 74); number(`${contacts} of ${this.of}`, 74, '#ffffff');
    g.textAlign = 'left'; g.fillStyle = DIM; g.font = `400 27px ${FONT}`; g.fillText(`Residues within ${CUT} Å, as in the crystal pose`, 28, 116, W - 56);
    g.fillStyle = '#2c3f4b'; g.fillRect(28, 142, W - 56, 2);
    label('RMSD to crystal pose', 212); angstrom(rmsd, 212, rmsd <= GOOD * 100 ? GREEN : '#ffffff', DIM);
    const near = anchor <= BRIDGE * 100;
    if (near) rounded(g, right - 172, 248, 186, 72, 18, MARK);
    label('N19 to Asp138 OD2', 304); angstrom(anchor, 304, near ? '#04211f' : '#ffffff', near ? '#04211f' : DIM);
  }
}
