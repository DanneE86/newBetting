// Justering av Oddset-tipsets 1X2 (bara data, inga odds) – felanalys 2026-12-04.
//
// 1) Hemmajustering: Dixon-Coles gav hemmalaget 1–2 procentenheter för lite i alla perioder
//    (2025: 42,5 % mot 44,3 %, vår 2026: 42,8 mot 43,6, höst 2026: 42,7 mot 44,1).
// 2) Lagform mot modellen: lag som tagit fler poäng än modellen väntade de senaste FORM_N matcherna fortsätter
//    göra det en aning (t.ex. Man United 2025/26: 13 hemmasegrar av 19 mot modellens 7,6).
//
// Anpassat på 7 439 matcher 2025, kontroll på vår 2026 (5 633) och höst 2026 (4 988), log-loss:
//   vår 1,0199 -> 1,0195, höst 1,0136 -> 1,0128; träff hösten 49,9 % -> 50,5 %.
// Båda flyttar bara hemma mot borta på logit-skalan; krysset skalas om men ändras inte direkt.
export const HOME_SHIFT = 0.05;
export const FORM_BETA = 0.03;
export const FORM_N = 10;

const pts = (r, side) => (side === 'h' ? (r === 'H' ? 3 : r === 'D' ? 1 : 0) : (r === 'A' ? 3 : r === 'D' ? 1 : 0));
const xPts = (p, side) => (side === 'h' ? 3 * p[0] + p[1] : 3 * p[2] + p[1]);

/** [hemma, kryss, borta] -> justerat och normerat. x = hemmalagets formövertag (poäng/match) mot bortalaget. */
export function adjust1x2(p, x = 0) {
  const s = HOME_SHIFT + FORM_BETA * x;
  const q = [p[0] * Math.exp(s), p[1], p[2] * Math.exp(-s)];
  const t = q[0] + q[1] + q[2];
  return q.map((v) => v / t);
}

/** Löpande lagform mot modellen per liga|lag. Matcherna ska läggas till i datumordning. */
export function makeFormTracker() {
  const hist = new Map();
  const form = (league, team) => {
    const a = hist.get(`${league}|${team}`);
    if (!a?.length) return 0;
    const t = a.slice(-FORM_N);
    // färre än FORM_N matcher: krymp mot 0
    return (t.reduce((s, v) => s + v, 0) / t.length) * Math.min(1, t.length / FORM_N);
  };
  return {
    /** Hemmalagets formövertag i poäng per match (positivt = hemmalaget slår modellen mer). */
    x: (league, home, away) => form(league, home) - form(league, away),
    form,
    /** pRaw = modellens [H,D,A] före justering, result = 'H' | 'D' | 'A'. */
    add(league, home, away, pRaw, result) {
      if (!pRaw || !['H', 'D', 'A'].includes(result)) return;
      for (const [team, side] of [[home, 'h'], [away, 'a']]) {
        const k = `${league}|${team}`;
        if (!hist.has(k)) hist.set(k, []);
        const a = hist.get(k);
        a.push(pts(result, side) - xPts(pRaw, side));
        if (a.length > FORM_N) a.shift();
      }
    },
  };
}

// Oenighet med oddsen (felanalys 2026-12-04): när modellens chans för det tippade tecknet ligger mer än
// OVERSURE_GAP över oddsens (utan marginal) har oddsen nästan alltid rätt. Bästa tips-kandidater (>60 %) i
// tips-backtest: modellen över oddsen >8 enh. vann 55 % (149/270) mot lovade ~66 %; utan dem träff 72–73 %.
// Bara visning och urval – procenten ändras inte (1X2 bedöms utan odds).
export const OVERSURE_GAP = 0.08;
const PICK_KEY = { 1: 'home', X: 'draw', 2: 'away' };

/** tip1x2 = tips['1X2'] ({ pick, probs }), fair = { home, draw, away } utan marginal. null om ingen varning. */
export function overSure(tip1x2, fair) {
  const k = PICK_KEY[tip1x2?.pick];
  const model = k ? tip1x2?.probs?.[k] : null;
  const odds = k ? fair?.[k] : null;
  if (model == null || odds == null || !(odds > 0)) return null;
  const gap = model - odds;
  return gap > OVERSURE_GAP ? { model: Math.round(model * 1000) / 1000, odds: Math.round(odds * 1000) / 1000, gap: Math.round(gap * 1000) / 1000 } : null;
}

// Målmarknaderna (felanalys 2026-12-04, iteration 2): Dixon-Coles är för säker på BTTS och Ö 2,5 (lutning ~0,5–0,6
// på logit-skalan) och underskattar målen (BTTS-utfall 55–57 % mot modellens 53–55 %). Tips-sidans BTTS kom dessutom
// från tumregelmodellen i Update-BettingStore.ps1 (BTTS Nej träffade 47 % live). Kalibrering a + b·logit(p), anpassad
// på 2025 och kontrollerad: BTTS log-loss vår 0,6844 -> 0,6823, höst 0,6831 -> 0,6806; Ö 2,5 vår 0,6841 -> 0,6809,
// höst 0,6791 -> 0,6767. Live-loggen okt–dec 2026 (samma matcher): BTTS 54,0 % -> 55,8 %, Ö/U utan odds 55,0 -> 56,0 %.
// Konstanterna nedan = anpassning på senaste 12 månaderna (rullande 12 mån var bäst i kontrollen).
export const GOAL_CAL = { btts: [0.15, 0.59], over25: [0.11, 0.64] };

/** Kalibrerad chans för 'btts' eller 'over25' ur Dixon-Coles rå chans. */
export function calGoal(kind, p) {
  const c = GOAL_CAL[kind];
  if (!c || p == null || !(p > 0 && p < 1)) return p;
  return 1 / (1 + Math.exp(-(c[0] + c[1] * Math.log(p / (1 - p)))));
}
