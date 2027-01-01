// The plot on the board: the score of every pose of the run against the distance from its amine nitrogen to Asp138, both
// molecules on the same axes, with the value measured in the crystal drawn as a line.
//
// The plot is a control, not a picture. Every dot stands at its own score and its own distance, taken from data/docking.json
// and never typed in here. A dot is picked by the nearest centre, never by a box around it: two poses of one run can lie a
// twentieth of an angstrom and a twentieth of a kcal/mol apart, so boxes large enough to point at would overlap, and a point
// inside two boxes would answer with whichever came first. The nearest centre always answers with exactly one pose.
export const AXIS = { d: [2, 14.5], s: [-7.2, -9.9] };            // angstrom, and the score in kcal/mol: low to high on the page.
// The distance axis runs past the furthest pose so that no dot sits on the frame, where half of it could not be seen or hit.
export const DOT = 8, PICK = 70;                                  // px: how large a dot is drawn, and how far from its centre a ray still finds it
const INK = '#14222d', GRID = '#c6d4db', LABEL = '#44606f', LINE = '#0f7b74';
// the molecules carry their colour as a number, as three.js wants it. A canvas wants the same colour written out
const css = c => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);

// Where every pose sits on the plot, in the pixels of the board's canvas. `at` is the plot's own box on that canvas.
export function layout(data, at, colours, hasPose) {
  const x = d => at.x + (d - AXIS.d[0]) / (AXIS.d[1] - AXIS.d[0]) * at.w;
  const y = s => at.y + (s - AXIS.s[0]) / (AXIS.s[1] - AXIS.s[0]) * at.h;
  const dots = [];
  for (const who of ['carazolol', 'bisoprolol']) {
    (data[who] || []).forEach((pose, i) => {
      const rank = i + 1;
      dots.push({ key: `${who} ${rank}`, who, rank, score: pose.score, asp: pose.asp, rmsd: pose.rmsd,
        cx: x(pose.asp), cy: y(pose.score), colour: css(colours[who]), pose: hasPose(who, rank) });
    });
  }
  return { dots, x, y, at, crystal: data.crystal.asp, line: x(data.crystal.asp) };
}

// the dot whose centre is nearest, within PICK. Exactly one, or none
export function nearest(plot, px, py) {
  let best = null, least = PICK * PICK;
  for (const d of plot.dots) {
    const q = (d.cx - px) ** 2 + (d.cy - py) ** 2;
    if (q < least) { least = q; best = d; }
  }
  return best;
}

export function draw(g, plot, { FONT, chosen }) {
  const { at, dots, x, y } = plot;
  g.save();
  g.fillStyle = '#ffffff'; g.fillRect(at.x, at.y, at.w, at.h);
  g.strokeStyle = GRID; g.lineWidth = 2;
  g.textBaseline = 'alphabetic';

  // ---- the axes, and a grid a student can read a value off
  g.font = `500 30px ${FONT}`; g.textAlign = 'center'; g.fillStyle = LABEL;
  for (let d = AXIS.d[0]; d <= AXIS.d[1] - 0.4; d += 2) {
    g.beginPath(); g.moveTo(x(d), at.y); g.lineTo(x(d), at.y + at.h); g.stroke();
    g.fillText(d.toFixed(0), x(d), at.y + at.h + 40);
  }
  g.textAlign = 'right';
  for (let s = -7.5; s >= AXIS.s[1] + 0.001; s -= 0.5) {
    g.beginPath(); g.moveTo(at.x, y(s)); g.lineTo(at.x + at.w, y(s)); g.stroke();
    g.fillText(s.toFixed(1), at.x - 16, y(s) + 11);
  }
  g.strokeStyle = '#8fa6b3'; g.lineWidth = 3;
  g.strokeRect(at.x, at.y, at.w, at.h);

  // ---- the value measured in the crystal
  g.strokeStyle = LINE; g.lineWidth = 5; g.setLineDash([16, 12]);
  g.beginPath(); g.moveTo(plot.line, at.y); g.lineTo(plot.line, at.y + at.h); g.stroke();
  g.setLineDash([]);
  // along the line and not across the top, where it would lie over the poses that score best
  g.save();
  g.translate(plot.line + 14, at.y + at.h - 16); g.rotate(-Math.PI / 2);
  g.fillStyle = LINE; g.font = `700 28px ${FONT}`; g.textAlign = 'left';
  g.fillText(`${plot.crystal.toFixed(2)} Å in the crystal`, 0, 0);
  g.restore();

  // ---- the poses. A pose whose coordinates are stored is filled; one whose coordinates are not is a ring
  for (const d of dots) {
    const big = d === chosen, r = DOT * (big ? 1.9 : 1);
    g.beginPath(); g.arc(d.cx, d.cy, r, 0, 2 * Math.PI);
    g.fillStyle = d.colour; g.strokeStyle = d.colour; g.lineWidth = 4;
    if (d.pose) { g.fill(); } else { g.stroke(); }
    if (big) { g.beginPath(); g.arc(d.cx, d.cy, r + 10, 0, 2 * Math.PI); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
  }

  // ---- which colour is which molecule, in the corner the poses leave empty
  let lx = at.x + 78;
  for (const who of ['carazolol', 'bisoprolol']) {
    const one = dots.find(d => d.who === who);
    if (!one) continue;
    g.beginPath(); g.arc(lx, at.y + at.h - 66, DOT, 0, 2 * Math.PI); g.fillStyle = one.colour; g.fill();
    g.fillStyle = INK; g.font = `500 29px ${FONT}`; g.textAlign = 'left';
    const text = who[0].toUpperCase() + who.slice(1);
    g.fillText(text, lx + 20, at.y + at.h - 56);
    lx += 40 + g.measureText(text).width + 36;
  }

  // ---- what the axes are
  g.fillStyle = INK; g.font = `600 32px ${FONT}`; g.textAlign = 'center';
  g.fillText('Amine nitrogen to Asp138, nearer oxygen (Å)', at.x + at.w / 2, at.y + at.h + 86);
  g.save();
  g.translate(at.x - 120, at.y + at.h / 2); g.rotate(-Math.PI / 2);
  g.fillText('Docking score (kcal/mol)', 0, 0);
  g.restore();
  g.restore();
}
