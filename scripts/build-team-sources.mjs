// Bygger config/team-sources.json: samma lag i alla källor (ESPN, 365scores, Flashscore) och vårt eget lag-ID
// (config/team-ids.json, källa "lag"). Logik: scripts/lib/team-sources.mjs. Läser bara sparad data, inga nätanrop.
//   npm run lag:kallor
// Skriver ut lag som inte kunnat kopplas och konflikter (två lag som mött varandra men namnmässigt liknar varandra).
import fs from 'node:fs';
import path from 'node:path';
import { root } from './lib/learnings-data.mjs';
import { loadTeamIds, teamId } from './lib/team-ids.mjs';
import { canonTeam } from './lib/team-aliases.mjs';
import { TeamSources, flashscoreSides, learnMatch, teamScore } from './lib/team-sources.mjs';

const D = (...x) => path.join(root, 'data', ...x);
const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };
const FILE = path.join(root, 'config', 'team-sources.json');
const ts = new TeamSources();
const ids = loadTeamIds(); // byggs om från grunden varje gång: allt kommer ur sparad data
const leagueGroups = new Map(); // liga -> Set av grupper (via källID)
const recent = new Map(); // liga -> källID som spelat senaste 400 dagarna (för rapporten)
const since = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
const seen = (lg, src, id) => (leagueGroups.get(lg) ?? leagueGroups.set(lg, new Set()).get(lg)).add(`${src}:${id}`);

// Flashscores "20.12.2026 17:30" är svensk tid (webbläsaren här): som lokal tid
const fsTime = (s) => { const m = s?.match(/(\d+)\.(\d+)\.(\d+) (\d+):(\d+)/); return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5]).toISOString() : null; };
const fsDate = (s) => fsTime(s)?.slice(0, 10) ?? null;

// Olika ID i vårt register (samma liga) = olika klubbar, även när namnen liknar (Yamaga / Montedio Yamagata)
for (const [lg, teams] of Object.entries(ids)) {
  const list = [...new Map(Object.entries(teams).map(([n, id]) => [id, n])).entries()];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) ts.different('lag', list[i][0], list[i][1], 'lag', list[j][0], list[j][1]);
}

let learned = 0, tried = 0;
const leagues = fs.readdirSync(D('matchstats')).filter((c) => fs.statSync(D('matchstats', c)).isDirectory());
for (const lg of leagues) {
  const ms = [];
  for (const f of fs.readdirSync(D('matchstats', lg)).filter((x) => /^\d{4}\.json$/.test(x))) {
    for (const m of Object.values(readJson(D('matchstats', lg, f))?.matches ?? {})) {
      if (m.hid == null || m.aid == null) continue;
      const src = m.src === '365' ? '365' : 'espn';
      ts.played(src, m.hid, m.h, m.aid, m.a);
      seen(lg, src, m.hid); seen(lg, src, m.aid);
      if (m.d >= since) for (const x of [m.hid, m.aid]) (recent.get(lg) ?? recent.set(lg, new Set()).get(lg)).add(`${src}:${x}`);
      ms.push({ src, h: m.h, a: m.a, hid: m.hid, aid: m.aid, d: m.d, k: m.k, hg: m.hg, ag: m.ag });
    }
  }
  const byDay = new Map();
  for (const m of ms) (byDay.get(m.d) ?? byDay.set(m.d, []).get(m.d)).push(m);
  const best = (o, days) => {
    const c = days.flatMap((d) => byDay.get(d) ?? []).filter((m) => m.hg === o.hg && m.ag === o.ag && m.src !== o.src)
      .map((m) => ({ m, s: teamScore(m.h, o.h) + teamScore(m.a, o.a) })).sort((x, y) => y.s - x.s);
    return c.length && (!c[1] || c[1].s < c[0].s) ? c[0].m : null;
  };
  const shift = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

  // Vår egen historik (data/matcher, våra lagnamn och lag-ID): samma säkra matchkoppling som källorna
  const first = ms.map((m) => m.d).sort()[0];
  const csv = D('matcher', `${lg}.csv`);
  if (first && fs.existsSync(csv)) {
    const [head, ...lines] = fs.readFileSync(csv, 'utf8').trim().split(/\r?\n/);
    const col = Object.fromEntries(head.split(',').map((c, i) => [c, i]));
    for (const line of lines) {
      const r = line.split(',');
      if (r[col.status] !== 'spelad' || r[col.date] < first || r[col.hg] === '') continue;
      const hid = teamId(lg, r[col.home], ids), aid = teamId(lg, r[col.away], ids);
      if (hid == null || aid == null) continue;
      const o = { src: 'lag', h: r[col.home], a: r[col.away], hid, aid, d: r[col.date], k: r[col.kickoff] || null, hg: +r[col.hg], ag: +r[col.ag] };
      tried++;
      const m = best(o, [o.d]);
      if (m) { if (learnMatch(ts, m, o)) learned++; } else ts.played(o.src, o.hid, o.h, o.aid, o.a);
    }
  }

  // 365scores spelardata: lagens 365-ID sparas från och med 2026-12-21 (hid365/aid365)
  for (const f of fs.existsSync(D('spelare365', lg)) ? fs.readdirSync(D('spelare365', lg)) : []) {
    const doc = readJson(D('spelare365', lg, f));
    const src = readJson(D('matchstats', lg, f))?.matches ?? {};
    for (const [id, r] of Object.entries(doc?.matches ?? {})) {
      const m = src[id];
      if (!r.hid365 || !m || m.src === '365') continue;
      tried++;
      seen(lg, '365', r.hid365); seen(lg, '365', r.aid365);
      if (learnMatch(ts, { src: 'espn', h: m.h, a: m.a, hid: m.hid, aid: m.aid, d: m.d, k: m.k, hg: m.hg, ag: m.ag },
        { src: '365', h: r.h365, a: r.a365, hid: r.hid365, aid: r.aid365, k: r.k365, hg: r.score365?.[0], ag: r.score365?.[1] })) learned++;
    }
  }
  // Flashscore
  const fdoc = readJson(D('flashscore', `${lg}.json`));
  for (const r of Object.values(fdoc?.matches ?? {})) {
    if (!r.players?.length || !r.score) continue;
    const sides = r.hid ? { h: r.hid, a: r.aid } : flashscoreSides(r.url, r.h, r.a);
    const sc = r.score.match(/^(\d+)-(\d+)/);
    if (!sides || !sc) continue;
    const o = { src: 'flashscore', h: r.h, a: r.a, hid: sides.h, aid: sides.a, d: fsDate(r.start), k: fsTime(r.start), hg: +sc[1], ag: +sc[2] };
    seen(lg, 'flashscore', o.hid); seen(lg, 'flashscore', o.aid);
    const m = o.d && best(o, [o.d, shift(o.d, -1), shift(o.d, 1)]);
    tried++;
    if (m) { if (learnMatch(ts, m, o)) learned++; } else ts.played(o.src, o.hid, o.h, o.aid, o.a);
  }
}

// Vårt eget lag-ID för lag utan matchkoppling ovan: exakt namn först, annars entydigt bästa namn ≥ 0,8 bland ligans lag
let ours = 0, oursMiss = [];
for (const [lg, teams] of Object.entries(ids)) {
  const groups = [...new Set([...(leagueGroups.get(lg) ?? [])].map((k) => ts.group(...k.split(/:(.*)/s).slice(0, 2))))].filter((g) => g != null);
  const names = (g) => [...ts.groups.get(g)?.names ?? []];
  const taken = new Set();
  for (const [name, id] of Object.entries(teams)) {
    if (ts.group('lag', id) != null && groups.includes(ts.group('lag', id))) { ours++; continue; }
    const want = canonTeam(lg, name);
    let g = groups.find((x) => !taken.has(x) && names(x).some((n) => n === name || canonTeam(lg, n) === want));
    if (g == null) {
      const sc = groups.filter((x) => !taken.has(x)).map((x) => ({ x, s: Math.max(...names(x).map((n) => teamScore(n, name)), 0) })).sort((p, q) => q.s - p.s);
      if (sc[0]?.s >= 0.8 && (!sc[1] || sc[1].s < sc[0].s)) g = sc[0].x;
    }
    if (g == null) { continue; }
    const [src, ...rest] = [...ts.groups.get(g).keys][0].split(':');
    if (ts.same('lag', id, name, src, rest.join(':'), null, `team-ids ${lg}`)) { taken.add(g); ours++; }
  }
}
for (const lg of Object.keys(ids)) {
  // Lag som spelat i ligan det senaste året utan eget ID (efter alla ligor: Chelsea i CL kopplas via PL)
  const names = (g) => [...ts.groups.get(g)?.names ?? []];
  const now = [...new Set([...(recent.get(lg) ?? [])].map((k) => ts.group(...k.split(/:(.*)/s).slice(0, 2))))].filter((g) => g != null);
  for (const g of now) if (![...ts.groups.get(g)?.keys ?? []].some((k) => k.startsWith('lag:'))) oursMiss.push(`${lg}: ${names(g).join(' / ')}`);
}

fs.writeFileSync(FILE, `${JSON.stringify({ ...ts.toJSON(), updatedAt: new Date().toISOString() }, null, 1)}\n`, 'utf8');
const multi = [...ts.groups.values()].filter((g) => new Set([...g.keys].map((k) => k.split(':')[0])).size > 1).length;
console.log(`Matcher i två källor: ${tried}, säkert kopplade: ${learned}. Lag i flera källor: ${multi}. Kopplade till eget lag-ID: ${ours}.`);
console.log(`Konflikter (vägrade sammanslagningar): ${ts.conflicts.length}`);
for (const c of ts.conflicts.slice(0, 15)) console.log(`  ${c.nameA} (${c.a}) ≠ ${c.nameB} (${c.b}) – ${c.why}`);
console.log(`Lag utan eget lag-ID (ligor i team-ids.json): ${oursMiss.length}`);
for (const x of oursMiss.slice(0, 25)) console.log(`  ${x}`);
