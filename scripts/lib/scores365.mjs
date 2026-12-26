// Reserv när FotMob nekar (robotskydd, se fotmobBlocked i api-schemas.mjs): 365scores öppna webb-API.
//   fixtures365(tävlings-id)  kommande matcher i en liga (config/leagues.json "s365")
//   games365(datum)           alla fotbollsmatcher ett dygn (UTC), för namnmatchning
//   context365(match)         frånvaro, elva, domare, arena och vila i samma form som fetchMatchContext
// Marknadsvärden finns inte här: missingValueShare blir null, aldrig gissad.
import { getJson, sleep } from './http.mjs';

const BASE = 'https://webws.365scores.com/web';
const GAP_MS = 350; // snällt mot sajten: ett anrop i taget
let queue = Promise.resolve();

function get(p) {
  const run = async () => {
    const r = await getJson(`${BASE}${p}${p.includes('?') ? '&' : '?'}appTypeId=5&langId=1&timezoneName=UTC`, {
      headers: { Referer: 'https://www.365scores.com/', Accept: 'application/json' }, orNull: true, retries: 2, label: '365scores',
    });
    await sleep(GAP_MS);
    return r;
  };
  const p1 = queue.then(run, run);
  queue = p1.catch(() => null);
  return p1;
}

const iso = (t) => new Date(t).toISOString();
/** 365scores match -> samma nyckelfält som FotMobs matchlista. */
export const game365 = (g) => ({
  id: g.id, home: { id: g.homeCompetitor?.id, name: g.homeCompetitor?.name }, away: { id: g.awayCompetitor?.id, name: g.awayCompetitor?.name },
  leagueName: g.competitionDisplayName ?? null, round: g.roundNum ?? null, statusText: g.statusText ?? null,
  finished: g.statusGroup === 4, started: g.statusGroup === 3, status: { utcTime: iso(g.startTime) },
  score: g.statusGroup === 4 && g.homeCompetitor?.score >= 0 ? [g.homeCompetitor.score, g.awayCompetitor.score] : null,
});

export async function fixtures365(comp) {
  const d = await get(`/games/fixtures/?competitions=${comp}`);
  if (!d) throw new Error('365scores svarar inte');
  return (d.games ?? []).filter((g) => g.competitionId === Number(comp)).map(game365);
}

const days = new Map();
export function games365(ymd) {
  if (!days.has(ymd)) {
    const d = ymd.split('-').reverse().join('/');
    days.set(ymd, get(`/games/allscores/?sports=1&startDate=${d}&endDate=${d}`).then((r) => (r?.games ?? []).map(game365)));
  }
  return days.get(ymd);
}

const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400e3 * 10) / 10;

/** Ett lag ur matchdetaljen. around = lagets övriga matcher (game365) för vila och nästa match. */
export function side365(game, isHome, kickoff, around = []) {
  const c = isHome ? game.homeCompetitor : game.awayCompetitor;
  const names = new Map((game.members ?? []).map((m) => [m.id, m.name]));
  const list = (status) => (c?.lineups?.members ?? []).filter((m) => m.status === status && names.has(m.id));
  const t = Date.parse(kickoff);
  let prev = null, next = null;
  for (const g of around) {
    const ft = Date.parse(g.status.utcTime);
    if (g.id === game.id || /postp|cancel|aband/i.test(g.statusText ?? '')) continue;
    const item = { date: g.status.utcTime, tournament: g.leagueName, opponent: g.home.id === c.id ? g.away.name : g.home.name };
    if (ft < t - 3600e3 && (!prev || ft > Date.parse(prev.date))) prev = item;
    if (ft > t + 3600e3 && (!next || ft < Date.parse(next.date))) next = item;
  }
  return {
    fotmobTeam: c?.name ?? null, formation: c?.lineups?.formation || null,
    starters: list(1).map((m) => names.get(m.id)),
    unavailable: list(3).map((m) => ({
      name: names.get(m.id), type: m.suspension ? 'suspension' : m.injury ? 'injury' : null,
      expectedReturn: m.injury?.expectedReturn || null, marketValue: 0,
    })),
    missingValueShare: null, starterValue: null,
    restDays: prev ? daysBetween(prev.date, kickoff) : null, prevMatch: prev, nextMatch: next,
    daysToNext: next ? daysBetween(kickoff, next.date) : null, home: isHome,
  };
}

async function around(id) {
  const [a, b] = [await get(`/games/results/?competitors=${id}`), await get(`/games/fixtures/?competitors=${id}`)];
  return [...(a?.games ?? []), ...(b?.games ?? [])].map(game365);
}

/** hit = träffen ur games365 (namnmatchad av match-context.mjs). */
export async function context365(hit, kickoff) {
  const g = (await get(`/game/?gameId=${hit.id}`))?.game;
  if (!g?.homeCompetitor) return null;
  const home = side365(g, true, kickoff, await around(hit.home.id));
  const away = side365(g, false, kickoff, await around(hit.away.id));
  const st = [g.homeCompetitor, g.awayCompetitor].map((c) => c.lineups?.status ?? null);
  const full = home.starters.length >= 11 && away.starters.length >= 11;
  return {
    source: '365scores', fotmobMatchId: null, scores365Id: hit.id, league: hit.leagueName, round: hit.round,
    lineupType: !full ? 'unavailable' : st.every((s) => /^confirmed$/i.test(s ?? '')) ? 'confirmed' : 'predicted',
    lineupConfirmed: full && st.every((s) => /^confirmed$/i.test(s ?? '')),
    home, away, referee: g.officials?.[0]?.name ?? null,
    stadium: g.venue ? { name: g.venue.name } : null, form: { home: null, away: null }, h2h: null, fetchedAt: new Date().toISOString(),
  };
}
