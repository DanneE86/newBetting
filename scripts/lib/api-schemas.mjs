// Formatkontroll (zod) för svaren från FotMob, Svenska Spel och ATG. Bara fälten koden bygger på krävs;
// övriga fält får finnas eller saknas. Används via getJson(url, { schema }) i scripts/lib/http.mjs.
// Ändrar en källa sitt format loggas en tydlig varning i stället för att fel siffror går vidare tyst.
import { z } from 'zod';
import { getJson, FormatError, noteFormatError } from './http.mjs';
import { fotmobPage, pageFor } from './fotmob-sida.mjs';

const id = z.union([z.string(), z.number()]);
const team = z.object({ id, name: z.string() });

// ---------- FotMob ----------
export const FM = 'https://www.fotmob.com/api/data';

export const fotmobSchemas = {
  leagues: z.object({
    details: z.object({ id, name: z.string(), selectedSeason: z.string().optional() }),
    table: z.array(z.object({ data: z.object({}).optional() })).nullish(), // gamla säsonger på webbsidan: null
    fixtures: z.object({
      allMatches: z.array(z.object({ id, home: team, away: team, status: z.object({ utcTime: z.string().optional() }).optional() })),
    }).optional(),
  }),
  matchDetails: z.object({
    general: z.object({ matchId: id, leagueName: z.string().optional(), matchTimeUTCDate: z.string().optional() }),
    header: z.object({ teams: z.array(team) }).optional(),
    content: z.object({ lineup: z.unknown().optional(), matchFacts: z.unknown().optional(), stats: z.unknown().optional() }),
  }),
  teams: z.object({
    details: z.object({ id, name: z.string() }),
    squad: z.object({ squad: z.array(z.object({ members: z.array(z.unknown()).optional() })).nullish() }).nullish(),
    fixtures: z.object({ allFixtures: z.object({ fixtures: z.array(z.unknown()) }).optional() }).optional(),
  }),
  playerData: z.object({
    id: z.number(), name: z.string(),
    careerHistory: z.object({ careerItems: z.unknown().optional() }).nullish(),
  }),
  playerStats: z.object({}),
  matches: z.object({
    leagues: z.array(z.object({ id: id.optional(), matches: z.array(z.object({ id, home: team, away: team })) })),
  }),
  suggest: z.array(z.object({ suggestions: z.array(z.object({ type: z.string(), id })).optional() })),
};

/**
 * FotMob-anrop med formatkontroll. kind = nyckel i fotmobSchemas, query = '?id=47' osv.
 * Returnerar null vid 404, nätverksfel eller formatfel (som loggas). 403 räknas som strypning.
 */
export function fotmob(kind, query, o = {}) {
  return fotmobGet(`${FM}/${kind === 'suggest' ? 'search/suggest' : kind}${query}`, o);
}

/** Som fotmob() men med hel URL: schemat väljs efter sökvägen (…/api/data/<kind>). Okänd sökväg = ingen kontroll. */
export async function fotmobGet(url, o = {}) {
  const u = new URL(url);
  if (!u.hostname.endsWith('fotmob.com')) return getJson(url, { orNull: true, ...o });
  const p = u.pathname.replace(/^\/api\/data\//, '');
  const kind = p === 'search/suggest' ? 'suggest' : p;
  const opts = {
    orNull: true, throttleStatus: [429, 403], headers: { Accept: 'application/json' },
    schema: fotmobSchemas[kind], label: `FotMob ${kind}`, ...o,
  };
  // API:et spärrat (401 sedan 2026-12-04): läs samma data ur webbsidan (lib/fotmob-sida.mjs). Har sidan en gång
  // svarat när API:et inte gjorde det går resten av körningen direkt till sidan.
  // Robotskydd (403 TURNSTILE, sedan 2026-12-20): fråga inte mer den här körningen, vare sig API:et eller sidan.
  // Anroparna byter till 365scores/Transfermarkt eller behåller sparad data.
  const nekad = () => {
    if (opts.orNull === false) throw new Error('FotMob nekar (robotskydd)');
    return null;
  };
  if (botWall) return nekad();
  opts.onBotWall = () => {
    if (!botWall) console.log('  FotMob nekar (robotskydd) – använder andra källor eller sparad data');
    botWall = true;
  };
  const hasPage = !!pageFor(url);
  if (!hasPage) return getJson(url, opts);
  // orNull: false (anroparen vill ha felet): kastas först om även sidan saknar data
  let apiErr = null;
  if (!fotmobApiBlocked) {
    try {
      const data = await getJson(url, opts);
      if (data != null) return data;
    } catch (e) { apiErr = e; }
  }
  if (botWall) return nekad();
  const data = await fotmobPage(url);
  const fail = () => {
    if (opts.orNull === false) throw apiErr ?? new Error(`FotMob: ingen data varken från API:et eller sidan (${url})`);
    return null;
  };
  if (data == null) return fail();
  const schema = fotmobSchemas[kind];
  const r = schema ? schema.safeParse(data) : { success: true };
  if (!r.success) {
    noteFormatError(new FormatError(`FotMob-sida ${kind}`, url, r.error.issues), (s) => console.log(s));
    return fail();
  }
  if (!fotmobApiBlocked) { fotmobApiBlocked = true; console.log('  FotMob-API:et svarar inte – läser webbsidorna i stället'); }
  return data;
}
let fotmobApiBlocked = false;
let botWall = false;
/** Har FotMob svarat med robotskydd under körningen? */
export const fotmobBlocked = () => botWall;

// ---------- Svenska Spel ----------
const drawEvent = z.object({ eventNumber: z.number(), cancelled: z.boolean().optional() });
const draw = z.object({ drawNumber: z.number(), drawState: z.string().optional(), regCloseTime: z.string().optional(), drawEvents: z.array(drawEvent).optional() });
export const svsSchemas = {
  draws: z.object({ draws: z.array(draw) }),
  draw: z.object({ draw }),
  result: z.object({ result: z.object({ drawNumber: z.number().optional(), events: z.array(z.unknown()).optional(), distribution: z.array(z.unknown()).optional() }).nullish() }),
};

// ---------- The Odds API (v4, /sports/<key>/odds) ----------
const oddsOutcome = z.object({ name: z.string(), price: z.number() });
export const oddsApiSchemas = {
  odds: z.array(z.object({
    commence_time: z.string(), home_team: z.string(), away_team: z.string(),
    bookmakers: z.array(z.object({ key: z.string(), title: z.string(), markets: z.array(z.object({ key: z.string(), outcomes: z.array(oddsOutcome) })).optional() })).optional(),
  })),
};

// ---------- Öppna oddskällor till hemmaregeln (scripts/slabolagen/oppna-odds.mjs) ----------
export const pinnacleSchemas = {
  matchups: z.array(z.object({ id: z.number(), type: z.string(), startTime: z.string().optional() })),
  markets: z.array(z.object({ matchupId: z.number(), type: z.string(), period: z.number(), prices: z.array(z.object({ price: z.number() })) })),
};
export const kambiSchemas = {
  listView: z.object({ events: z.array(z.object({ event: z.object({ start: z.string(), state: z.string() }) })) }),
};

// ---------- ATG ----------
export const atgSchemas = {
  calendar: z.object({ date: z.string(), tracks: z.array(z.object({ id: z.number(), name: z.string() })).optional(), games: z.record(z.string(), z.array(z.object({ id: z.string().optional(), status: z.string().optional() }))) }),
  game: z.object({ id: z.string(), races: z.array(z.object({ id: z.string(), starts: z.array(z.object({ number: z.number() })) })) }),
};
