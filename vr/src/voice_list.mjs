import { STEPS, LINES, CASES, CHAT } from './src/content.js';
import fs from 'fs';
const out = [];
for (const s of STEPS) { out.push(['s_' + s.id, 'guide', s.say]); out.push(['o_' + s.id, 'guide', s.ok]); }
for (const [k, v] of Object.entries(LINES)) out.push(['l_' + k, 'guide', v]);
for (const c of CASES) out.push(['t_' + c.id, 'guide', c.say]);
CHAT.forEach(([w, t], i) => out.push(['c_' + String(i).padStart(2, '0'), w, t]));
fs.writeFileSync('voice_list.json', JSON.stringify(out, null, 1)); console.log(out.length, 'clips,', out.reduce((a, b) => a + b[2].split(' ').length, 0), 'words');
