// Spelardata från andra källor när FotMob nekar: fyller på data/spelare och data/nyckelspelare ur data/matchstats
// (ESPN/365scores per match, npm run matchstats) och, när den finns lokalt, betyg/xG/passningar/dueller ur data/spelare365
// (npm run spelare365). Logiken: scripts/lib/spelare-reserv.mjs. Inga egna nätanrop.
//   npm run spelare:reserv                 alla ligor (ej cuper) med trupp och matchstatistik
//   npm run spelare:reserv -- L1 BR        bara dessa
//   npm run spelare:reserv -- --kontroll   skriver inget: jämför med FotMobs egna siffror (ligor FotMob nyss uppdaterat)
import fs from 'node:fs';
import path from 'node:path';
import { root } from './lib/learnings-data.mjs';
import { isCup } from './lib/cups.mjs';
import { pruneStore } from './lib/key-absences.mjs';
import { GROUPS, positionGroup } from './lib/player-positions.mjs';
import { as365Matches, keyMatches, linkTeams, percentiles, refreshRecord, seasonStart, seasonSums, sums365 } from './lib/spelare-reserv.mjs';

const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };
const D = (...x) => path.join(root, 'data', ...x);
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--')).map((a) => a.toUpperCase());
const CHECK = args.includes('--kontroll');
const mode = (list) => { const n = {}; for (const x of list) n[x] = (n[x] ?? 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; };
const at = new Date().toISOString();
// Skotten räknas för olika mot FotMob här (kontroll 2026-12-20: 20–58 % lika, övriga ligor 70–93 %)
const NO_SHOTS = new Set(['HR', 'GR', 'EK', 'KR', 'CAN']);

const codes = fs.readdirSync(D('matchstats')).filter((c) => fs.existsSync(D('trupper', `${c}.json`)) && !isCup(c) && (!only.length || only.includes(c)));
for (const code of codes) {
  const squads = readJson(D('trupper', `${code}.json`))?.teams;
  const file = D('spelare', `${code}.json`);
  const doc = readJson(file);
  if (!squads) continue;
  const y = new Date().getUTCFullYear();
  const matches = [y - 1, y].flatMap((x) => Object.values(readJson(D('matchstats', code, `${x}.json`), { matches: {} }).matches)).filter((m) => m.p?.length);
  if (!matches.length) { console.log(`${code.padEnd(5)} ingen spelarstatistik i matchstats`); continue; }
  const recent = matches.filter((m) => m.d >= new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10));
  const links = linkTeams(recent, squads);
  const last = recent.map((m) => m.d).sort().at(-1);
  const info = [`${links.size}/${Object.keys(squads).length} lag kopplade`, `senaste match ${last}`];

  if (doc?.teams) {
    const recs = Object.values(doc.teams).flatMap((t) => t.players);
    // Ligans tävling och säsong enligt FotMob (vanligast bland spelarna)
    const key = mode(recs.filter((p) => p.season?.season && p.season.tournamentId).map((p) => `${p.season.tournamentId}|${p.season.tournament}|${p.season.season}`));
    if (key) {
      const [tid, tournament, season] = key.split('|');
      const from = seasonStart(season);
      const meta = { tournamentId: Number(tid), tournament, season, at, src: mode(recent.map((m) => m.src)) === '365' ? '365scores' : 'ESPN' };
      const sums = seasonSums(recent, links, from, tournament);
      // 365scores avancerade värden (lokal data/spelare365): lagen kopplas på spelarnamnen, precis som ovan
      const recs365 = [y - 1, y].flatMap((x) => Object.values(readJson(D('spelare365', code, `${x}.json`), { matches: {} }).matches));
      const pseudo = as365Matches(recs365);
      let adv = 0;
      if (pseudo.length) {
        for (const [id, a] of sums365(pseudo, linkTeams(pseudo, squads), from)) {
          const x = sums.get(id);
          if (!x) continue;
          Object.assign(x.stats, a.stats);
          x.ratings = a.ratings;
          adv++;
        }
        meta.src += '+365scores';
      }
      info.push(`avancerat (365scores) för ${adv} spelare`);
      if (!CHECK && NO_SHOTS.has(code)) for (const x of sums.values()) { delete x.stats.shots; delete x.stats.ShotsOnTarget; }
      if (CHECK) {
        // Samma antal matcher i båda källorna = jämförbara spelare
        let n = 0; const ok = { minutes_played: 0, goals: 0, assists: 0, shots: 0, yellow_cards: 0 };
        for (const p of recs) {
          const s = sums.get(p.id)?.stats, f = p.season?.stats;
          if (!s || p.season?.tournamentId !== meta.tournamentId || !f?.minutes_played || f.matches_uppercase?.[0] !== s.matches_uppercase) continue;
          n++;
          for (const k of Object.keys(ok)) if (Math.abs((f[k]?.[0] ?? 0) - (s[k] ?? 0)) <= (k === 'minutes_played' ? 0.05 * f[k][0] + 5 : 0)) ok[k]++;
        }
        console.log(`${code.padEnd(5)} ${info.join(', ')} | jämförda ${n}: ${Object.entries(ok).map(([k, v]) => `${k} ${n ? Math.round((v / n) * 100) : 0} %`).join(', ')}`);
      } else {
        const prev = new Map(recs.map((p) => [String(p.id), p]));
        let upd = 0, fresh = 0;
        const teams = {};
        for (const [team, x] of Object.entries(squads)) {
          teams[team] = { fotmobId: x.fotmobId ?? null, players: x.players.map((p) => {
            const old = prev.get(String(p.id));
            let rec = old ? { ...old, team } : null;
            if (!rec) {
              // Ny i truppen sedan FotMob senast svarade: position och uppgifter ur truppen
              const pos = positionGroup({ squadPosition: p.position, role: p.role });
              fresh++;
              rec = { id: p.id, name: p.name, team, position: { group: pos.group, label: GROUPS[pos.group] ?? null, source: pos.source, fotmob: null, transfermarkt: null, squad: p.position ?? null, differs: false },
                info: { age: p.age, born: p.born, height: p.height, country: p.country, shirt: p.number, marketValue: p.value, injury: p.injury }, season: null, prevSeason: null, nyckeltal: {} };
            }
            const r = refreshRecord(rec, sums.get(p.id), meta);
            if (r !== rec) upd++;
            return r;
          }) };
        }
        if (upd || fresh) {
          percentiles(Object.values(teams).flatMap((t) => t.players));
          fs.writeFileSync(file, JSON.stringify({ ...doc, reservAt: at, reservSource: meta.src, teams }), 'utf8');
        }
        info.push(`${upd} spelare uppdaterade, ${fresh} nya i trupperna`);
      }
    }
  }
  if (CHECK) continue;

  const kf = D('nyckelspelare', `${code}.json`);
  const store = readJson(kf);
  if (store?.matches) {
    const after = new Map(Object.entries(squads).map(([team, x]) => [team, Object.values(store.matches).filter((m) => m.h === x.fotmobId || m.a === x.fotmobId).map((m) => m.d).sort().at(-1) ?? '']));
    const k = keyMatches(recent, links, squads, after);
    const n = Object.keys(k.matches).length;
    if (n) {
      Object.assign(store.matches, k.matches);
      store.names = { ...store.names, ...k.names };
      pruneStore(store);
      fs.writeFileSync(kf, `${JSON.stringify({ ...store, updatedAt: at, source: 'FotMob matchDetails (Opta), påfylld från ESPN/365scores' })}\n`);
    }
    info.push(`nyckelspelare: ${n} nya matcher${k.skipped ? `, ${k.skipped} osäkra hoppade över` : ''}`);
  }
  console.log(`${code.padEnd(5)} ${info.join(', ')}`);
}
