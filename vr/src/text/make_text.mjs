// Writes src/tutor_text.js and src/ar.js (what the screen shows) and the two lists for the voices.
import fs from 'fs';
import { STEPS, LINES, CASES, CHAT, QUESTIONS } from '../src/content.js';
import EN from './tutor_en.mjs';
import AR from './tutor_ar.mjs';
import * as LAB from './lab_ar.mjs';
import { shown, spoken, plainAr, plainLine, sayEn } from './speech.mjs';
const map = (T, f) => ({ intro: T.intro.map(i => ({ t: i.t, x: f(i.x) })), steps: Object.fromEntries(Object.entries(T.steps).map(([k, s]) => [k, { what: f(s.what), why: f(s.why), act: s.act.map(a => a.map(f)), done: f(s.done) }])), more: Object.fromEntries(Object.entries(T.more).map(([k, a]) => [k, a.map(f)])) });
const J = o => JSON.stringify(o, null, 1);
fs.writeFileSync('../src/tutor_text.js', `// Made by text/make_text.mjs from text/tutor_en.mjs and text/tutor_ar.mjs. Do not edit here.\nexport const TUTOR = {\n en: ${J(map(EN, shown))},\n ar: ${J(map(AR, plainAr))}\n};\n`);
const steps = Object.fromEntries(Object.entries(LAB.STEPS).map(([k, s]) => [k, { title: s.title, tasks: s.tasks, why: s.why, say: plainLine(s.say), ok: plainLine(s.ok) }]));
const lab = { PHASES: LAB.PHASES, STATIONS: LAB.STATIONS, STEPS: steps, LINES: Object.fromEntries(Object.entries(LAB.LINES).map(([k, v]) => [k, plainLine(v)])), CASES: Object.fromEntries(Object.entries(LAB.CASES).map(([k, c]) => [k, { name: c.name, look: c.look, cause: c.cause, fix: c.fix, say: plainLine(c.say) }])), QUESTIONS: LAB.QUESTIONS.map(q => ({ q: q.q, a: q.a, x: plainAr(q.x) })), EFFECTS: LAB.EFFECTS, EQUIPMENT: LAB.EQUIPMENT };
fs.writeFileSync('../src/ar.js', `// Made by text/make_text.mjs from text/lab_ar.mjs. Do not edit here.\nexport const AR = ${J(lab)};\n`);
// ---- voices
const QSAY = ['Binding warms the sample cell, so the instrument supplies less heating power. The signal goes down.', 'The midpoint is the molar ratio at which the sites are used up. It gives n, the number of sites per enzyme.', 'Steepness reflects the c value. At the same enzyme concentration, a steeper curve means a lower K D.', 'Values of zero point nine to one point one mean one site. A small deviation usually means that some of the protein is not active, or that a concentration is slightly wrong.', 'A negative delta H favours binding, and a positive minus T delta S opposes it. The sulfonamide binds the zinc ion, and forms hydrogen bonds.', 'Fourteen laboratories found that the scatter between experiments is larger than the error of one fit. Repeats and controls matter.'];
const tutor = (T, f, who, out) => { T.intro.forEach((i, k) => out.push([`i_${k}`, who, f(i.x)])); for (const [k, s] of Object.entries(T.steps)) { out.push([`w_${k}`, who, f(s.what)], [`y_${k}`, who, f(s.why)]); s.act.forEach((a, i) => out.push([`a_${k}_${i}`, who, f(a.join(' '))])); out.push([`d_${k}`, who, f(s.done)]); } for (const [k, a] of Object.entries(T.more)) out.push([`m_${k}`, who, f(/^run/.test(k) ? a.join(' ') : a[1])]); };
const en = [], ar = [];
for (const s of STEPS) en.push(['s_' + s.id, 'guide', s.say], ['o_' + s.id, 'guide', s.ok]); for (const [k, v] of Object.entries(LINES)) en.push(['l_' + k, 'guide', v]); for (const c of CASES) en.push(['t_' + c.id, 'guide', c.say]); CHAT.forEach(([w, t], i) => en.push(['c_' + String(i).padStart(2, '0'), w, t])); QSAY.forEach((t, i) => en.push(['q_' + i, 'guide', t])); tutor(EN, sayEn, 'guide', en);
for (const s of STEPS) { const b = LAB.STEPS[s.id]; ar.push(['s_' + s.id, 'guide', b.say], ['o_' + s.id, 'guide', b.ok]); } for (const k in LINES) ar.push(['l_' + k, 'guide', LAB.LINES[k]]); for (const c of CASES) ar.push(['t_' + c.id, 'guide', LAB.CASES[c.id].say]); LAB.CHAT.forEach(([w, t], i) => ar.push(['c_' + String(i).padStart(2, '0'), w, t])); LAB.QUESTIONS.forEach((q, i) => ar.push(['q_' + i, 'guide', spoken(q.x)])); tutor(AR, spoken, 'guide', ar);
fs.writeFileSync('../voice_list.json', J(en)); fs.writeFileSync('../voice_list_ar.json', J(ar));
const w = L => L.reduce((a, b) => a + b[2].split(' ').length, 0); console.log('English', en.length, 'clips', w(en), 'words; Arabic', ar.length, 'clips', w(ar), 'words');
