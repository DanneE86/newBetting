// Spelarstatistik per match från 365scores (betyg, xG, xA, passningar, dueller m.m., ~45 värden). BARA LOKALT:
// data/spelare365/ är gitignorerad. Kopplar matcherna i data/matchstats (ESPN/365scores) till 365scores matchdetalj.
//   npm run spelare365                   alla ligor och cuper, nyaste matcherna först
//   npm run spelare365 -- PL CL          bara dessa
//   npm run spelare365 -- --paus 3       sekunder mellan matcher (standard 3)
// Redan hämtade matcher tas aldrig om. 5 uteblivna svar i rad = stopp (försöker inte gå runt något).
import fs from 'node:fs';
import path from 'node:path';
import { root } from './lib/learnings-data.mjs';
import { CUPS } from './lib/cups.mjs';
import { getJson, sleep } from './lib/http.mjs';
import { game365, games365 } from './lib/scores365.mjs';
import { pick365, players365 } from './lib/spelare365.mjs';
import { TeamSources } from './lib/team-sources.mjs';

const args = process.argv.slice(2);
const pi = args.indexOf('--paus');
const PAUS = pi >= 0 ? Number(args[pi + 1]) : 3;
const only = args.filter((a, i) => !a.startsWith('--') && (pi < 0 || i !== pi + 1)).map((a) => a.toUpperCase());
const D = (...x) => path.join(root, 'data', ...x);
const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };
const log = (s) => console.log(`${new Date().toLocaleTimeString('sv-SE')} ${s}`);
const detail = (id) => getJson(`https://webws.365scores.com/web/game/?appTypeId=5&langId=1&timezoneName=UTC&gameId=${id}`, {
  headers: { Referer: 'https://www.365scores.com/', Accept: 'application/json' }, orNull: true, retries: 1, label: '365scores' });

const all = fs.readdirSync(D('matchstats')).filter((c) => fs.statSync(D('matchstats', c)).isDirectory());
const order = ['PL', ...CUPS, 'LL', 'SA', 'BL', 'L1', 'CH'];
const codes = [...order.filter((c) => all.includes(c)), ...all.filter((c) => !order.includes(c))].filter((c) => !only.length || only.includes(c));
const now = new Date();
const today = now.toISOString().slice(0, 10);

// Dagen före och efter också: 365scores kan ha avsparken på andra sidan midnatt (UTC)
const shift = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
// Lagregistret först (config/team-sources.json, npm run lag:kallor): båda lagen kända = matchen på lag-ID, inte namn
const teams = TeamSources.fromJSON(readJson(path.join(root, 'config', 'team-sources.json')));
// Ett lag känt räcker när avspark (±3 h) och resultat stämmer: ett lag spelar bara en match åt gången (som learnMatch)
const byIds = (m, games) => {
  const h = teams.idIn('espn', m.hid, '365'), a = teams.idIn('espn', m.aid, '365');
  if (!h && !a) return undefined;
  const t = Date.parse(m.k);
  const hit = games.filter((g) => (h ? String(g.home.id) === h : true) && (a ? String(g.away.id) === a : true)
    && (h && a ? true : Math.abs(Date.parse(g.status.utcTime) - t) <= 3 * 3600e3 && g.score?.[0] === m.hg && g.score?.[1] === m.ag
      && teams.isSame('espn', h ? m.aid : m.hid, '365', h ? g.away.id : g.home.id) !== false));
  return hit.length === 1 ? hit[0] : h && a ? null : undefined;
};
const find = async (m) => {
  const days = [await games365(m.d), [...await games365(shift(m.d, -1)), ...await games365(shift(m.d, 1))]];
  for (const games of days) {
    const g = byIds(m, games);
    if (g) return g.id;
    if (g === undefined) { const p = pick365(m, games); if (p) return p.id; }
  }
  return null;
};

let fails = 0, total = 0, miss = 0;
outer: for (const code of codes) {
  const years = [now.getUTCFullYear(), now.getUTCFullYear() - 1];
  for (const y of years) {
    const ms = readJson(D('matchstats', code, `${y}.json`))?.matches;
    if (!ms) continue;
    const file = D('spelare365', code, `${y}.json`);
    const doc = readJson(file, { source: '365scores (bara lokalt)', matches: {} });
    // 365scores sparar ungefär ett år bakåt
    const todo = Object.entries(ms).filter(([id, m]) => !doc.matches[id]?.g365 && m.k && m.d < today && m.d >= new Date(now - 400 * 864e5).toISOString().slice(0, 10))
      .sort((x, z) => z[1].k.localeCompare(x[1].k));
    if (!todo.length) continue;
    log(`${code} ${y}: ${todo.length} matcher kvar`);
    let n = 0, nm = 0;
    for (const [id, m] of todo) {
      const g365 = m.src === '365' ? Number(m.id ?? String(id).replace(/^365-/, '')) : await find(m);
      if (!g365) { doc.matches[id] = { d: m.d, h: m.h, a: m.a, g365: null }; nm++; miss++; continue; }
      await sleep(PAUS * 1000 * (0.7 + Math.random() * 0.6));
      const r = await detail(g365);
      if (!r?.game) { if (++fails >= 5) { log('365scores svarar inte (5 gånger i rad). Stoppar.'); process.exitCode = 2; break outer; } continue; }
      fails = 0;
      const p = players365(r.game);
      const g = game365(r.game);
      doc.matches[id] = { d: m.d, h: m.h, a: m.a, g365, h365: g.home.name, a365: g.away.name, hid365: g.home.id, aid365: g.away.id, k365: g.status.utcTime, score365: g.score, at: new Date().toISOString(), players: p };
      n++; total++;
      if (n % 20 === 0) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(doc), 'utf8'); log(`${code} ${y}: ${n} hämtade, ${nm} utan koppling (senast ${m.d} ${m.h}–${m.a}, ${p.length} spelare, ${p.filter((x) => x.rating).length} med betyg)`); }
    }
    doc.updatedAt = new Date().toISOString();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(doc), 'utf8');
    log(`${code} ${y}: klart, ${n} hämtade, ${nm} utan koppling`);
  }
}
log(`Klart: ${total} matcher, ${miss} utan koppling till 365scores`);
