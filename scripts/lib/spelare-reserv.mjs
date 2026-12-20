// Reserv för spelardatan när FotMob nekar: spelarna per match ur data/matchstats (ESPN/365scores) kopplas till
// FotMob-trupperna (data/trupper) och fyller på data/spelare och data/nyckelspelare. Ren logik utan nätverk/filer.
// Finns i källorna: matcher, starter, minuter, mål, assist, skott, skott på mål, frisparkar, kort.
// Saknas: betyg, xG, passningar, dueller. De behålls som FotMob senast gav dem, aldrig uppskattade.
import { PLAYER_COLS } from './matchstats.mjs';
import { loose, sameName } from './transfermarkt.mjs';

const C = Object.fromEntries(PLAYER_COLS.map((k, i) => [k, i]));
const MIN_TEAM_HITS = 8; // så många olika spelare måste kännas igen för att ett lag ska kopplas

const uniq = (list) => (list.length === 1 ? list[0] : null);
/** Källans spelarnamn -> spelare i truppen. Samma namn först, sedan initial + efternamn; tvetydigt ger null. */
export function matchPlayer(name, squad) {
  const x = loose(name);
  return uniq(squad.filter((p) => loose(p.name) === x)) ?? uniq(squad.filter((p) => sameName(p.name, name)));
}

/**
 * Källans lag -> vårt lag, efter vilka spelare som känns igen (inte lagnamnet). Returnerar
 * Map(källans lag-id -> { team, players: Map(källans spelar-id -> truppspelare) }).
 */
export function linkTeams(matches, squads) {
  const roster = new Map();
  for (const m of matches) for (const p of m.p ?? []) {
    const id = p[C.side] === 'h' ? m.hid : m.aid;
    (roster.get(id) ?? roster.set(id, new Map()).get(id)).set(String(p[C.id]), p[C.name]);
  }
  const out = new Map();
  for (const [id, names] of roster) {
    const ranked = Object.entries(squads).map(([team, x]) => {
      const players = new Map(), taken = new Map();
      for (const [pid, name] of names) {
        const hit = matchPlayer(name, x.players);
        if (!hit) continue;
        players.set(pid, hit);
        taken.set(hit.id, [...(taken.get(hit.id) ?? []), pid]);
      }
      // Två källspelare på samma truppspelare: osäkert, ingen av dem kopplas
      for (const pids of taken.values()) if (pids.length > 1) for (const pid of pids) players.delete(pid);
      return { team, players };
    }).sort((a, b) => b.players.size - a.players.size);
    const [a, b] = ranked;
    if (a && a.players.size >= MIN_TEAM_HITS && a.players.size >= 2 * (b?.players.size ?? 0)) out.set(id, a);
  }
  return out;
}

/** "2026/2027" -> 2026-07-01, "2026" -> 2026-01-01. */
export const seasonStart = (s) => { const y = String(s ?? '').match(/^\d{4}/)?.[0]; return y ? `${y}-${/\//.test(s) ? '07' : '01'}-01` : null; };

const SUMS = { goals: 'g', assists: 'a', shots: 'sh', ShotsOnTarget: 'sot', fouls: 'fc', fouls_won: 'fs', yellow_cards: 'yc', red_cards: 'rc' };
/** Summor per truppspelare från säsongsstarten: Map(FotMob-id -> { stats: {nyckel: summa}, rows: [matchrader, nyast först] }). */
export function seasonSums(matches, links, from, leagueName) {
  const out = new Map();
  for (const m of matches) {
    if (!from || m.d < from) continue;
    for (const p of m.p ?? []) {
      const home = p[C.side] === 'h';
      const link = links.get(home ? m.hid : m.aid);
      const sq = link?.players.get(String(p[C.id]));
      if (!sq) continue;
      const x = out.get(sq.id) ?? out.set(sq.id, { stats: { matches_uppercase: 0, player_started_matches: 0, minutes_played: 0 }, rows: [] }).get(sq.id);
      x.stats.matches_uppercase++;
      x.stats.player_started_matches += p[C.start] ? 1 : 0;
      x.stats.minutes_played += p[C.min] ?? 0;
      for (const [k, c] of Object.entries(SUMS)) if (p[C[c]] != null) x.stats[k] = (x.stats[k] ?? 0) + p[C[c]];
      const opp = links.get(home ? m.aid : m.hid)?.team ?? (home ? m.a : m.h);
      x.rows.push([m.d, link.team, opp, home ? 1 : 0, p[C.min] ?? null, null, p[C.g] ?? 0, p[C.a] ?? 0, p[C.yc] ?? 0, p[C.rc] ?? 0, p[C.start] ? 0 : 1, leagueName]);
    }
  }
  for (const x of out.values()) x.rows.sort((a, b) => (a[0] < b[0] ? 1 : -1));
  return out;
}

const r3 = (x) => Math.round(x * 1000) / 1000;
/**
 * Fyller på en spelarpost (data/spelare) med nyare summor. Bara om källan har fler minuter än posten, annars
 * returneras posten orörd. Percentilen sätts av percentiles(). meta = { season, tournament, tournamentId, at, src }.
 */
export function refreshRecord(rec, sums, meta) {
  if (!sums || !(sums.stats.minutes_played > 0)) return rec;
  const same = rec.season && rec.season.tournamentId === meta.tournamentId && rec.season.season === meta.season;
  const old = same ? rec.season.stats ?? {} : {};
  const oldMin = old.minutes_played?.[0] ?? (same && rec.league?.season === meta.season ? rec.league?.minutes_played : 0) ?? 0;
  if (sums.stats.minutes_played <= oldMin) return rec;
  const min = sums.stats.minutes_played;
  const stats = { ...old };
  for (const [k, v] of Object.entries(sums.stats)) {
    // Källan kan sakna enstaka händelser: en summa går aldrig bakåt
    const tot = Math.max(v, old[k]?.[0] ?? 0);
    const raw = k === 'matches_uppercase' || k === 'player_started_matches';
    stats[k] = [tot, raw ? tot : k === 'minutes_played' ? 90 : r3((tot / min) * 90), old[k]?.[2] ?? null];
  }
  const newest = rec.matches?.[0]?.[0] ?? '';
  return {
    ...rec,
    league: { ...(rec.league ?? {}), name: meta.tournament, season: meta.season, goals: stats.goals?.[0] ?? 0, assists: stats.assists?.[0] ?? 0,
      started: stats.player_started_matches[0], matches_uppercase: stats.matches_uppercase[0], minutes_played: min },
    season: { ...(same ? rec.season : { shots: null }), season: meta.season, tournament: meta.tournament, tournamentId: meta.tournamentId, stats,
      reserv: { src: meta.src, at: meta.at, keys: Object.keys(sums.stats) } },
    ...(same || !rec.season ? {} : { prevSeason: rec.prevSeason ?? rec.season }),
    matches: [...sums.rows.filter((m) => m[0] > newest), ...(rec.matches ?? [])].slice(0, 10),
  };
}

/** Percentiler per 90 mot samma positionsgrupp för de påfyllda nyckeltalen (minst 5 jämförbara, annars lämnas värdet). */
export function percentiles(players) {
  const by = new Map();
  for (const p of players) if (p.season?.stats) (by.get(p.position?.group) ?? by.set(p.position?.group, []).get(p.position?.group)).push(p);
  for (const list of by.values()) for (const k of Object.keys(SUMS)) {
    const vals = list.map((p) => p.season.stats[k]?.[1]).filter(Number.isFinite);
    if (vals.length < 5) continue;
    for (const p of list) {
      if (!p.season.reserv?.keys.includes(k)) continue;
      const v = p.season.stats[k][1];
      const below = vals.filter((x) => x < v).length, eq = vals.filter((x) => x === v).length;
      // Kort och frisparkar: få är bra (FotMobs riktning)
      const pct = (below + eq / 2) / vals.length * 100;
      p.season.stats[k][2] = Math.round((['fouls', 'yellow_cards', 'red_cards'].includes(k) ? 100 - pct : pct) * 10) / 10;
      if (p.nyckeltal?.[k]) p.nyckeltal[k] = p.season.stats[k];
    }
  }
}

/**
 * Matcher som saknas i data/nyckelspelare -> kompakta matchposter med FotMob-id:n. En match tas bara med om alla
 * startspelare i båda lagen är kopplade, eller om de okopplade inte finns i truppen alls (sålda): annars skulle en
 * ordinarie spelare felaktigt se frånvarande ut. xG saknas (null).
 */
export function keyMatches(matches, links, squads, after) {
  const out = {}, names = {};
  let skipped = 0;
  for (const m of matches) {
    const H = links.get(m.hid), A = links.get(m.aid);
    if (!H || !A || m.d <= (after.get(H.team) ?? '') || m.d <= (after.get(A.team) ?? '')) continue;
    const p = [];
    let unsure = false, starters = 0;
    for (const x of m.p ?? []) {
      const side = x[C.side] === 'h' ? 0 : 1, link = side ? A : H;
      const sq = link.players.get(String(x[C.id]));
      if (x[C.start]) starters++;
      if (!sq) {
        const last = loose(x[C.name]).split(' ').at(-1);
        if (squads[link.team].players.some((q) => loose(q.name).split(' ').includes(last))) unsure = true;
        continue;
      }
      if (typeof sq.id !== 'number') continue;
      names[sq.id] = sq.name;
      p.push([sq.id, side, x[C.start] ? 1 : 0, x[C.min] ?? 0, 0, 0, x[C.g] ?? 0, x[C.a] ?? 0]);
    }
    if (unsure || starters < 22) { skipped++; continue; }
    out[`${m.src}-${m.id}`] = { d: m.d, h: squads[H.team].fotmobId, a: squads[A.team].fotmobId, xg: null, p };
  }
  return { matches: out, names, skipped };
}
