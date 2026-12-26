// Lärdom: säger lagens spelarbetyg (365scores, data/spelare365) något som tipsen eller oddsen missar?
// Signal x = betygsform hemma − borta: snitt av startelvans 365-betyg i lagets 5 senaste matcher före matchen (minst 3).
// Testas mot data/reports/tips-backtest.json: tipsmotorns chans (p, utan odds) och oddsens (market).
//   1) Hemmalagets poäng minus väntade poäng mot x (lutning, z).
//   2) Halvtest: p' ∝ p·exp(k·x·[1,0,−1]), k väljs på första halvan (datum), logloss mäts på andra.
// Kör: node scripts/lardomar-spelarbetyg.mjs   (kräver lokal data/spelare365 och config/team-sources.json)
import fs from 'node:fs';
import path from 'node:path';
import { root } from './lib/learnings-data.mjs';
import { loadTeamIds, teamId } from './lib/team-ids.mjs';
import { TeamSources } from './lib/team-sources.mjs';

const D = (...x) => path.join(root, ...x);
const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const ts = TeamSources.fromJSON(readJson(D('config', 'team-sources.json')));
const ids = loadTeamIds();
const N = 5, MIN = 3;

// Lagbetyg per match ur 365scores (startspelarnas snitt), per 365-lag-ID i datumordning
const games = new Map(); // `${d}|${h365}|${a365}` -> true
const byTeam = new Map(); // 365-id -> [[datum, betyg]]
for (const lg of fs.existsSync(D('data', 'spelare365')) ? fs.readdirSync(D('data', 'spelare365')) : []) {
  for (const f of fs.readdirSync(D('data', 'spelare365', lg))) {
    for (const r of Object.values(readJson(D('data', 'spelare365', lg, f))?.matches ?? {})) {
      if (!r.players?.length || !r.hid365) continue;
      for (const [side, id] of [['h', r.hid365], ['a', r.aid365]]) {
        const rs = r.players.filter((p) => p.side === side && p.start && typeof p.rating === 'number').map((p) => p.rating);
        if (rs.length < 8) continue;
        (byTeam.get(String(id)) ?? byTeam.set(String(id), []).get(String(id))).push([r.d, rs.reduce((a, b) => a + b, 0) / rs.length]);
      }
      games.set(`${r.d}|${r.hid365}|${r.aid365}`, true);
    }
  }
}
for (const l of byTeam.values()) l.sort((a, b) => (a[0] < b[0] ? -1 : 1));
const form = (id, date) => {
  const l = byTeam.get(String(id));
  if (!l) return null;
  const prev = l.filter((x) => x[0] < date).slice(-N);
  return prev.length >= MIN ? prev.reduce((a, b) => a + b[1], 0) / prev.length : null;
};

const rows = [];
for (const m of readJson(D('data', 'reports', 'tips-backtest.json')).matches) {
  const h = ts.idIn('lag', teamId(m.league, m.home, ids), '365'), a = ts.idIn('lag', teamId(m.league, m.away, ids), '365');
  if (!h || !a) continue;
  const fh = form(h, m.date), fa = form(a, m.date);
  if (fh == null || fa == null) continue;
  rows.push({ ...m, x: fh - fa });
}
const sd = Math.sqrt(rows.reduce((s, r) => s + r.x * r.x, 0) / rows.length);
for (const r of rows) r.z = r.x / sd; // standardiserad
console.log(`Matcher med betygsform för båda lagen: ${rows.length} (sd för x ${sd.toFixed(3)} betygspoäng), ${new Set(rows.map((r) => r.league)).size} ligor`);

const pts = (res) => (res === 'H' ? 3 : res === 'D' ? 1 : 0);
const slope = (list, key) => {
  const r = list.filter((m) => Array.isArray(m[key]));
  const y = r.map((m) => pts(m.result) - (3 * m[key][0] + m[key][1])), x = r.map((m) => m.z);
  const n = r.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  const sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), b = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / sxx;
  const res = y.map((v, i) => v - my - b * (x[i] - mx)), se = Math.sqrt(res.reduce((s, v) => s + v * v, 0) / (n - 2) / sxx);
  return { n, b, z: b / se };
};
const idx = (res) => (res === 'H' ? 0 : res === 'D' ? 1 : 2);
const adj = (p, k, z) => { const w = [p[0] * Math.exp(k * z), p[1], p[2] * Math.exp(-k * z)]; const s = w[0] + w[1] + w[2]; return w.map((v) => v / s); };
const ll = (list, key, k) => list.reduce((s, m) => s - Math.log(Math.max(1e-9, adj(m[key], k, m.z)[idx(m.result)])), 0) / list.length;
const halfTest = (list, key) => {
  const r = list.filter((m) => Array.isArray(m[key])).sort((a, b) => (a.date < b.date ? -1 : 1));
  const cut = Math.floor(r.length / 2), A = r.slice(0, cut), B = r.slice(cut);
  let best = 0, bestLL = ll(A, key, 0);
  for (let k = -0.5; k <= 0.5001; k += 0.01) { const v = ll(A, key, k); if (v < bestLL) { bestLL = v; best = k; } }
  // z för förbättringen på B: parvis skillnad per match
  const d = B.map((m) => -Math.log(adj(m[key], best, m.z)[idx(m.result)]) + Math.log(m[key][idx(m.result)]));
  const md = d.reduce((a, b) => a + b, 0) / d.length, sdd = Math.sqrt(d.reduce((s, v) => s + (v - md) ** 2, 0) / (d.length - 1));
  return { k: Math.round(best * 100) / 100, cut: B[0]?.date, base: ll(B, key, 0), with: ll(B, key, best), z: md / (sdd / Math.sqrt(d.length)) };
};
const show = (label, list) => {
  const out = [];
  for (const [key, name] of [['p', 'tipsen (utan odds)'], ['market', 'oddsen']]) {
    const s = slope(list, key);
    if (s.n < 100) continue;
    const h = halfTest(list, key);
    out.push(`  mot ${name}: n ${s.n}, lutning ${s.b >= 0 ? '+' : ''}${s.b.toFixed(3)} p per sd (z ${s.z.toFixed(1)}); halvtest k ${h.k} från ${h.cut}: logloss ${h.base.toFixed(4)} → ${h.with.toFixed(4)} (z ${h.z.toFixed(1)})`);
  }
  if (out.length) console.log(`${label}\n${out.join('\n')}`);
};
show('ALLA', rows);
const noOdds = rows.filter((m) => !Array.isArray(m.market));
show(`UTAN ODDS (${noOdds.length} matcher)`, noOdds);
for (const lg of [...new Set(rows.map((r) => r.league))].sort()) show(lg, rows.filter((r) => r.league === lg));
