// Tolkning och matchkoppling för 365scores spelarstatistik (scripts/fetch-spelare365.mjs). Ren logik, inga nätanrop.
import { nameScore } from './match-context.mjs';

/** "90'" -> 90, "26/37 (70%)" -> { ok: 26, n: 37 }, "0.45" -> 0.45, "-" -> 0, annat -> null */
export const val365 = (s) => {
  const t = String(s ?? '').trim().replace(/'$/, '');
  if (!t) return null;
  if (t === '-') return 0;
  const m = t.match(/^(\d+)\/(\d+)/);
  if (m) return { ok: Number(m[1]), n: Number(m[2]) };
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Spelarna ur 365scores matchdetalj (game). */
export function players365(game) {
  const names = new Map((game.members ?? []).map((m) => [m.id, m]));
  const out = [];
  for (const [side, c] of [['h', game.homeCompetitor], ['a', game.awayCompetitor]]) {
    for (const m of c?.lineups?.members ?? []) {
      if (!m.hasStats && !m.stats?.length) continue;
      const info = names.get(m.id) ?? {};
      const s = {};
      for (const x of m.stats ?? []) if (x.name) s[x.name] = val365(x.value);
      out.push({ id: m.id, athleteId: info.athleteId ?? null, name: info.name ?? null, side, pos: m.position?.name ?? null,
        start: m.status === 1, rating: typeof m.ranking === 'number' ? m.ranking : null, s });
    }
  }
  return out;
}

// Namn som skiljer för mycket mellan ESPN och 365scores (sett 2026-12-21)
export const ALIAS365 = {
  'Internazionale': 'Inter Milan', 'Paris Saint-Germain': 'PSG', 'F.C. København': 'FC Copenhagen', 'Red Star Belgrade': 'FK Crvena zvezda',
  'AGF': 'Aarhus', 'Liga de Quito': 'LDU', 'Al Qadsiah': 'Qadisiya', 'Al-Khaldiya SC': 'Al Khalidiyah', 'Andijan': 'Pfc Andijon',
  'Stade Rennais': 'Rennes', 'Deportivo': 'Deportivo La Coruña', 'Sint-Truidense': 'Sint-Truiden',
};
const score = (ours, theirs) => Math.max(nameScore(ours, null, theirs), ALIAS365[ours] ? nameScore(ALIAS365[ours], null, theirs) : 0);

/**
 * Bästa 365scores-match för en match ur data/matchstats ({ k, h, a }), bland dagens matcher (game365-form).
 * Avspark inom 3 h, båda lagen lika (≥ 0,7), eller ≥ 0,5 om resultatet också stämmer (Sheffield United ≠ Sheffield
 * Wednesday bara på namnet). Ingen annan kandidat lika bra. Annars null.
 */
export function pick365(m, games) {
  const t = Date.parse(m.k);
  const scored = games.filter((g) => Math.abs(Date.parse(g.status.utcTime) - t) <= 3 * 3600e3).map((g) => {
    const h = score(m.h, g.home.name), a = score(m.a, g.away.name);
    return { g, h, a, sum: h + a };
  }).filter((x) => {
    const same = Array.isArray(x.g.score) && x.g.score[0] === m.hg && x.g.score[1] === m.ag;
    const min = same ? 0.5 : 0.7;
    return x.h >= min && x.a >= min;
  }).sort((x, y) => y.sum - x.sum);
  if (!scored.length || (scored[1] && scored[1].sum === scored[0].sum)) return null;
  return scored[0].g;
}
