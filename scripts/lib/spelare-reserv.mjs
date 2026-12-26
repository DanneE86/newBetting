// Reserv för spelardatan när FotMob nekar: spelarna per match ur data/matchstats (ESPN/365scores) kopplas till
// FotMob-trupperna (data/trupper) och fyller på data/spelare och data/nyckelspelare. Ren logik utan nätverk/filer.
// Finns i källorna: matcher, starter, minuter, mål, assist, skott, skott på mål, frisparkar, kort.
// Betyg, xG, passningar, dueller m.m. kommer från 365scores (sums365, data/spelare365) när den datan finns lokalt;
// annars behålls de som FotMob senast gav dem, aldrig uppskattade.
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
  // Samma minuter: posten skrivs bara om något värde faktiskt ändras (t.ex. 365scores betyg/xG som saknades)
  if (sums.stats.minutes_played < oldMin) return rec;
  const min = sums.stats.minutes_played;
  const stats = { ...old };
  for (const [k, v] of Object.entries(sums.stats)) {
    // Kvoter och snitt (procent, betyg) skrivs som de är; per 90 vore fel
    if (S365_AVG.has(k) || k in S365_RATIO) { stats[k] = [v, v, old[k]?.[2] ?? null]; continue; }
    // Källan kan sakna enstaka händelser: en summa går aldrig bakåt
    const tot = Math.max(v, old[k]?.[0] ?? 0);
    const raw = k === 'matches_uppercase' || k === 'player_started_matches';
    stats[k] = [tot, raw ? tot : k === 'minutes_played' ? 90 : r3((tot / min) * 90), old[k]?.[2] ?? null];
  }
  if (sums.stats.minutes_played === oldMin && same && Object.keys(stats).every((k) => old[k]?.[0] === stats[k][0])) return rec;
  const newest = rec.matches?.[0]?.[0] ?? '';
  return {
    ...rec,
    league: { ...(rec.league ?? {}), name: meta.tournament, season: meta.season, goals: stats.goals?.[0] ?? 0, assists: stats.assists?.[0] ?? 0,
      started: stats.player_started_matches[0], matches_uppercase: stats.matches_uppercase[0], minutes_played: min },
    season: { ...(same ? rec.season : { shots: null }), season: meta.season, tournament: meta.tournament, tournamentId: meta.tournamentId, stats,
      reserv: { src: meta.src, at: meta.at, keys: Object.keys(sums.stats) } },
    ...(same || !rec.season ? {} : { prevSeason: rec.prevSeason ?? rec.season }),
    // Matchbetyget (plats 5) från 365scores när det finns
    matches: [...sums.rows.filter((m) => m[0] > newest).map((m) => (m[5] == null && sums.ratings?.has(m[0]) ? Object.assign([...m], { 5: sums.ratings.get(m[0]) }) : m)), ...(rec.matches ?? [])].slice(0, 10),
  };
}

/** Percentiler per 90 mot samma positionsgrupp för de påfyllda nyckeltalen (minst 5 jämförbara, annars lämnas värdet). */
export function percentiles(players) {
  const by = new Map();
  for (const p of players) if (p.season?.stats) (by.get(p.position?.group) ?? by.set(p.position?.group, []).get(p.position?.group)).push(p);
  const keys = [...Object.keys(SUMS), ...Object.values(S365_SUM), ...Object.keys(S365_RATIO), 'duel_won', ...S365_AVG];
  for (const list of by.values()) for (const k of keys) {
    const vals = list.map((p) => p.season.stats[k]?.[1]).filter(Number.isFinite);
    if (vals.length < 5) continue;
    for (const p of list) {
      if (!p.season.reserv?.keys.includes(k)) continue;
      const v = p.season.stats[k][1];
      const below = vals.filter((x) => x < v).length, eq = vals.filter((x) => x === v).length;
      // Kort och frisparkar: få är bra (FotMobs riktning)
      const pct = (below + eq / 2) / vals.length * 100;
      p.season.stats[k][2] = Math.round((LOW_GOOD.has(k) ? 100 - pct : pct) * 10) / 10;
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

// ---- 365scores avancerade värden (data/spelare365, npm run spelare365) ----
// 365scores namn -> FotMobs nyckel. Summor (per 90 räknas), kvoter (procent) och snitt (betyg) hålls isär.
const OK = (v) => (v && typeof v === 'object' ? v.ok : v);
const N = (v) => (v && typeof v === 'object' ? v.n : null);
export const S365_SUM = {
  'Expected Goals': 'expected_goals', 'Expected Assists': 'expected_assists', 'Expected Goals On Target': 'expected_goals_on_target',
  'Key Passes': 'chances_created', 'Big Chances Created': 'big_chance_created_team_title', 'Passes Completed': 'successful_passes',
  'Long Passes Completed': 'long_balls_accurate', 'Crosses Completed': 'crosses_succeeeded', 'Successful Dribbles': 'dribbles_succeeded',
  'Was Dribbled Past': 'dribbled_past', 'Tackles Won': 'matchstats.headers.tackles', 'Aerial Duels Won': 'aerials_won',
  'Interceptions': 'interceptions', 'Clearances': 'clearances', 'Ball Recovery': 'recoveries', 'Touches': 'touches',
  'Goalkeeper Saves': 'saves', 'Expected Goals Prevented': 'goals_prevented', 'High Claims': 'keeper_high_claim',
  'Played Sweeper': 'keeper_sweeper', 'Error Led To Goal': 'error_led_to_goal',
};
// Kvot = summa lyckade / summa försök (alla matcher), i procent
export const S365_RATIO = {
  successful_passes_accuracy: ['Passes Completed'], long_ball_succeeeded_accuracy: ['Long Passes Completed'],
  crosses_succeeeded_accuracy: ['Crosses Completed'], aerials_won_percent: ['Aerial Duels Won'],
  duel_won_percent: ['Aerial Duels Won', 'Ground Duels Won'],
};
export const S365_AVG = new Set(['rating']);
// Lägre är bättre (percentilen vänds)
const LOW_GOOD = new Set(['fouls', 'yellow_cards', 'red_cards', 'dribbled_past', 'error_led_to_goal']);

/** 365scores matchposter (data/spelare365/<liga>/<år>.json matches) -> pseudo-matcher i matchstats-form för linkTeams. */
export function as365Matches(records) {
  const out = [];
  for (const r of records) {
    if (!r.players?.length || !r.hid365) continue;
    const p = r.players.map((x) => { const row = Array(Object.keys(C).length).fill(null); row[C.id] = x.id; row[C.name] = x.name; row[C.side] = x.side; return row; });
    out.push({ d: r.d, hid: `365:${r.hid365}`, aid: `365:${r.aid365}`, p, raw: r });
  }
  return out;
}

/**
 * Avancerade summor per truppspelare från 365scores: Map(FotMob-id -> { stats, ratings: Map(datum -> betyg) }).
 * links = linkTeams(as365Matches(...), squads). Bara matcher från säsongsstart `from`.
 */
export function sums365(pseudo, links, from) {
  const out = new Map();
  for (const m of pseudo) {
    if (!from || m.d < from) continue;
    for (const x of m.raw.players) {
      const link = links.get(x.side === 'h' ? m.hid : m.aid);
      const sq = link?.players.get(String(x.id));
      if (!sq) continue;
      const o = out.get(sq.id) ?? out.set(sq.id, { sum: {}, ok: {}, n: {}, rating: [], ratings: new Map() }).get(sq.id);
      for (const [name, key] of Object.entries(S365_SUM)) if (x.s[name] != null) o.sum[key] = (o.sum[key] ?? 0) + (OK(x.s[name]) ?? 0);
      for (const [key, names] of Object.entries(S365_RATIO)) for (const name of names) {
        const v = x.s[name];
        if (v && typeof v === 'object' && v.n > 0) { o.ok[key] = (o.ok[key] ?? 0) + v.ok; o.n[key] = (o.n[key] ?? 0) + N(v); }
      }
      if (typeof x.rating === 'number') { o.rating.push(x.rating); o.ratings.set(m.d, x.rating); }
    }
  }
  const res = new Map();
  for (const [id, o] of out) {
    const stats = { ...Object.fromEntries(Object.entries(o.sum).map(([k, v]) => [k, Math.round(v * 100) / 100])) };
    // Duell totalt = luft + mark
    if (o.ok.duel_won_percent != null) stats.duel_won = o.ok.duel_won_percent;
    for (const k of Object.keys(o.n)) if (o.n[k] >= 5) stats[k] = Math.round((o.ok[k] / o.n[k]) * 1000) / 10;
    if (o.rating.length) stats.rating = Math.round((o.rating.reduce((a, b) => a + b, 0) / o.rating.length) * 100) / 100;
    res.set(id, { stats, ratings: o.ratings });
  }
  return res;
}
