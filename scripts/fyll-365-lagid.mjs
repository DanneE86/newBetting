// Engång/vid behov: lägger till lagens 365scores-ID (hid365/aid365/k365/score365) i redan hämtad data/spelare365
// ur 365scores dagslistor (ett anrop per dag). Behövs för lagregistret (npm run lag:kallor).
import fs from 'node:fs';
import path from 'node:path';
import { root } from './lib/learnings-data.mjs';
import { games365 } from './lib/scores365.mjs';

const dir = path.join(root, 'data', 'spelare365');
let n = 0;
for (const lg of fs.readdirSync(dir)) for (const f of fs.readdirSync(path.join(dir, lg))) {
  const file = path.join(dir, lg, f);
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  let ch = 0;
  for (const r of Object.values(doc.matches)) {
    if (!r.g365 || r.hid365) continue;
    const days = [r.d, new Date(Date.parse(r.d) - 864e5).toISOString().slice(0, 10), new Date(Date.parse(r.d) + 864e5).toISOString().slice(0, 10)];
    let g = null;
    for (const d of days) { g = (await games365(d)).find((x) => x.id === r.g365); if (g) break; }
    if (!g) continue;
    Object.assign(r, { hid365: g.home.id, aid365: g.away.id, k365: g.status.utcTime, score365: g.score });
    ch++; n++;
  }
  if (ch) fs.writeFileSync(file, JSON.stringify(doc), 'utf8');
  console.log(`${lg} ${f}: ${ch} kompletterade`);
}
console.log(`Klart: ${n}`);
