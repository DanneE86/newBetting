import { test, expect, type Page } from '@playwright/test';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';

// Fliken "Hästar": travmodellen (scripts/lib/trav-model.mjs), systembyggaren (gui/public/hast-engine.js) och GUI:t.
// Enhetstesterna använder påhittade ATG-svar och går utan nät.
const ROOT = path.resolve(__dirname, '..');
const model = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'trav-model.mjs')).href);
const engine = () => import(pathToFileURL(path.join(ROOT, 'gui', 'public', 'hast-engine.js')).href);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
/** Egen summa i systembyggarens budgetrad (bara 500 kr finns som knapp). */
async function setBudget(page: any, kr: number) {
  await page.fill('#hs-budget', String(kr));
  await page.press('#hs-budget', 'Tab');
  await expect(page.locator('#hs-budget')).toHaveValue(String(kr));
}

// ---------- Påhittade ATG-svar ----------
const rec = (date: string, place: string, o: any = {}) => ({
  date, place, kmTime: { minutes: 1, seconds: o.sec ?? 14, tenths: 0 }, odds: 500, galloped: !!o.g,
  race: { id: `${date}_1_1`, startMethod: o.method ?? 'auto', firstPrize: 5000000 },
  track: { id: 1, name: 'Solvalla' },
  start: { distance: o.dist ?? 2140, postPosition: o.post ?? 1, driver: { id: o.driver ?? 1, firstName: 'K', lastName: 'Kusk' } },
});
function start(nr: number, o: any = {}) {
  return {
    number: nr, postPosition: o.post ?? nr, distance: o.distance ?? 2140, scratched: !!o.scratched,
    horse: {
      name: `Häst ${nr}`, money: 100000, shoes: { reported: true, front: { hasShoe: o.barfota ? false : true, changed: !!o.barfota }, back: { hasShoe: o.barfota ? false : true, changed: false } },
      statistics: { life: { starts: 20, placement: { '1': o.wins ?? 2 }, earningsPerStart: o.eps ?? 500000 } },
      trainer: { firstName: 'T', lastName: `Tränare ${nr}`, statistics: { years: { '2026': { starts: 50, placement: { '1': 5 } } } } },
      results: { records: o.records ?? [rec('2026-09-20', '2'), rec('2026-09-01', '3')] },
    },
    driver: { id: o.driver ?? nr, firstName: 'K', lastName: `Kusk ${nr}`, statistics: { years: { '2026': { starts: 100, placement: { '1': o.dw ?? 10 } } } } },
    pools: { vinnare: o.odds ? { odds: o.odds } : undefined, V85: o.streck != null ? { betDistribution: o.streck } : undefined },
    result: o.place != null ? { place: o.place } : undefined,
  };
}
function race(number: number, starts: any[], o: any = {}) {
  return { id: `2026-10-03_5_${number}`, number, date: '2026-10-03', distance: 2140, startMethod: o.method ?? 'auto', startTime: `2026-10-03T${String(14 + number).padStart(2, '0')}:00:00`,
    track: { id: 5, name: 'Solvalla' }, pools: { vinnare: { turnover: o.turnover ?? 100000000 } }, starts };
}

// ---------- Faktorer ----------

test.describe('trav-model: faktorer', () => {
  test('normRecord sparar skor, banunderlag och loppform per tidigare start', async () => {
    const { normRecord } = await model();
    const raw: any = rec('2026-09-01', '1');
    raw.start.horse = { shoes: { front: false, back: true } };
    raw.track.condition = 'heavy';
    raw.race.sport = 'monté';
    expect(normRecord(raw)).toMatchObject({ shoes: { front: false, back: true }, trackCondition: 'heavy', sport: 'monté' });
    // saknas uppgiften blir det null, inte fel
    expect(normRecord(rec('2026-09-01', '1'))).toMatchObject({ shoes: null, trackCondition: null, sport: null });
  });

  test('formScore: placeringspoäng med nyast tyngst, galopp = 0', async () => {
    const { formScore, normRecord } = await model();
    const r = (p: string, g = false) => normRecord(rec('2026-09-01', p, { g }));
    expect(formScore([r('1'), r('1'), r('1'), r('1'), r('1')])).toBe(100);
    expect(formScore([r('0'), r('0'), r('0')])).toBe(0);
    expect(formScore([r('1', true)])).toBe(0);
    // seger senast väger mer än seger för fem starter sedan
    expect(formScore([r('1'), r('0'), r('0'), r('0'), r('0')])).toBeGreaterThan(formScore([r('0'), r('0'), r('0'), r('0'), r('1')]));
    expect(formScore([])).toBeNull();
  });

  test('gallopRisk krymps mot 10 % och speedSeconds föredrar samma startmetod', async () => {
    const { gallopRisk, speedSeconds, normRecord } = await model();
    expect(gallopRisk([])).toBeCloseTo(0.1, 5);
    const g = [1, 2, 3, 4, 5].map(() => normRecord(rec('2026-09-01', '0', { g: true })));
    expect(gallopRisk(g)).toBeCloseTo((5 + 0.5) / 10, 5);
    const rs = [rec('2026-09-03', '1', { sec: 12, method: 'volte' }), rec('2026-09-02', '1', { sec: 13, method: 'volte' }), rec('2026-09-01', '1', { sec: 20, method: 'auto' })].map(normRecord);
    expect(speedSeconds(rs, 'volte')).toBeCloseTo(72.5, 5);
    expect(speedSeconds(rs, 'auto')).toBeCloseTo(73, 5); // bara 1 autostart -> alla starter
  });

  test('earlyPositionEdge: innerspår i autostart bäst, tillägg sämst', async () => {
    const { earlyPositionEdge } = await model();
    expect(earlyPositionEdge(1, 'auto', 0)).toBeGreaterThan(earlyPositionEdge(5, 'auto', 0));
    expect(earlyPositionEdge(5, 'auto', 0)).toBeGreaterThan(earlyPositionEdge(10, 'auto', 0));
    expect(earlyPositionEdge(1, 'volte', 20)).toBeLessThan(earlyPositionEdge(8, 'volte', 0));
  });
});

// ---------- Normalisering ----------

test.describe('trav-model: normalizeGame', () => {
  test('streck /10000, odds /100 och ingen historik från tävlingsdagen (inget läckage i backtest)', async () => {
    const { normalizeGame } = await model();
    const leak = rec('2026-10-03', '1');
    const g = normalizeGame({ id: 'V85_2026-10-03_5_1', type: 'V85', races: [race(1, [start(1, { odds: 250, streck: 4520, records: [leak, rec('2026-09-01', '2')] })])] });
    const s = g.races[0].starts[0];
    expect(s.streck).toBeCloseTo(0.452, 5);
    expect(s.odds).toBeCloseTo(2.5, 5);
    expect(s.records.map((r: any) => r.date)).toEqual(['2026-09-01']);
    expect(g.races[0].winTurnover).toBe(1000000);
    expect(g.type).toBe('V85');
  });

  test('resultsOf: vinnare per lopp, dött lopp ger två', async () => {
    const { resultsOf } = await model();
    const g = { races: [race(1, [start(1, { place: 1 }), start(2, { place: 2 })]), race(2, [start(1, { place: 1 }), start(2, { place: 1 })]), race(3, [start(1)])] };
    expect(resultsOf(g)).toEqual({ 1: [1], 2: [1, 2] });
  });
});

// ---------- Analys ----------

function game(o: any = {}) {
  const starts = [
    start(1, { odds: 200, streck: 6000, dw: 25 }),
    start(2, { odds: 400, streck: 2000 }),
    start(3, { odds: 600, streck: 1500 }),
    start(4, { odds: 3000, streck: 500, records: [rec('2026-09-20', '1'), rec('2026-09-10', '1'), rec('2026-09-01', '1')] }),
    start(5, { scratched: true, streck: 0 }),
  ];
  return { id: 'V85_2026-10-03_5_1', type: 'V85', races: [race(1, starts, o), race(2, starts.map((s) => ({ ...s })), o)] };
}

test.describe('hästpoäng 0–100', () => {
  test('horseScore: fast log-skala, 0,5 % = 0, 60 % = 100, stigande med chansen', async () => {
    const { horseScore } = await model();
    expect(horseScore(0.005)).toBe(0);
    expect(horseScore(0.001)).toBe(0);
    expect(horseScore(0.6)).toBe(100);
    expect(horseScore(0.9)).toBe(100);
    expect(horseScore(0.04)).toBe(43);
    expect(horseScore(0.25)).toBe(82);
    expect(horseScore(null)).toBeNull();
    const ps = [0.01, 0.03, 0.08, 0.15, 0.3, 0.5];
    const xs = ps.map(horseScore);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });

  test('analyzeRace: total följer chansen, delpoäng 0–100 per område, strukna utan poäng', async () => {
    const { normalizeGame, analyzeGame, horseScore } = await model();
    const a = analyzeGame(normalizeGame(game()));
    const r = a.races[0];
    const live = r.horses.filter((h: any) => !h.scratched);
    for (const h of live) {
      expect(h.poang.total).toBe(horseScore(h.p));
      for (const k of ['form', 'fart', 'klass', 'spar', 'kusk', 'tranare', 'utrustning', 'tempo', 'marknad']) {
        expect(h.poang[k]).toBeGreaterThanOrEqual(0);
        expect(h.poang[k]).toBeLessThanOrEqual(100);
      }
    }
    // sorterat på chans → poängen faller eller står still nedåt i tabellen
    for (let i = 1; i < live.length; i++) expect(live[i].poang.total).toBeLessThanOrEqual(live[i - 1].poang.total);
    expect(r.horses.find((h: any) => h.scratched).poang).toBeUndefined();
    // häst 4 vann sina tre senaste: bäst form i loppet. Häst 1 mest streckad: högst streckpoäng
    const by = (nr: number) => live.find((h: any) => h.nr === nr);
    expect(by(4).poang.form).toBe(Math.max(...live.map((h: any) => h.poang.form)));
    expect(by(1).poang.marknad).toBe(Math.max(...live.map((h: any) => h.poang.marknad)));
  });

  test('groupScores: riktning efter vad som är bra för hästen, lika fält = 50', async () => {
    const { groupScores } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'trav-features.mjs')).href);
    const zero = [0, 0, 0];
    const X: any = new Proxy({}, { get: () => zero });
    const flat = groupScores({ n: 3, X, lq: [-1, -1, -1], hasMarket: true });
    for (const g of Object.values(flat) as number[][]) expect(g).toEqual([50, 50, 50]);
    // galopp är emot: flest galopper ger lägst formpoäng; skor på är emot i utrustning
    const X2: any = new Proxy({ galopp: [2, 0, -2], skorPa: [1, 0, -1] }, { get: (t: any, k) => t[k] ?? zero });
    const g2 = groupScores({ n: 3, X: X2, lq: [-1, -2, -3], hasMarket: true });
    expect(g2.form[0]).toBeLessThan(g2.form[2]);
    expect(g2.utrustning[0]).toBeLessThan(g2.utrustning[2]);
    expect(g2.marknad[0]).toBeGreaterThan(g2.marknad[2]);
  });
});

test.describe('trav-model: analyzeRace och analyzeGame', () => {
  test('chanserna summerar till 1, strukna utanför, A–D och spelvärde = chans / streck', async () => {
    const { normalizeGame, analyzeGame, VALUE_MIN, RANK_LIMITS } = await model();
    const a = analyzeGame(normalizeGame(game()));
    for (const r of a.races) {
      const live = r.horses.filter((h: any) => !h.scratched);
      expect(sum(live.map((h: any) => h.p))).toBeCloseTo(1, 2);
      expect(r.horses.at(-1).scratched).toBe(true);
      for (const h of live) {
        // value räknas på oavrundade värden, p och marketPct sparas avrundade till 3 decimaler
        expect(Math.abs(h.value - h.p / h.marketPct) / (h.p / h.marketPct)).toBeLessThan(0.02);
        expect(h.isValue).toBe(h.value >= VALUE_MIN && h.p >= 0.03);
        const want = h.p >= RANK_LIMITS.A || (h === live[0] && h.p >= 0.12) ? 'A' : h.p >= RANK_LIMITS.B ? 'B' : h.p >= RANK_LIMITS.C ? 'C' : 'D';
        expect(h.rank).toBe(want);
        for (const k of ['form', 'kusk', 'spar', 'total', 'tempo']) expect(h.scores[k]).toBeGreaterThanOrEqual(0);
        expect(h.position).toBeTruthy();
      }
      expect(r.favorite.nr).toBe(1);
      expect(['STARK FAVORIT', 'NORMAL FAVORIT', 'SÅRBAR FAVORIT']).toContain(r.favorite.status);
      expect(r.tempo.scenarios.length).toBeGreaterThanOrEqual(1);
    }
  });

  test('oddsvikten följer vinnarpotten: liten pott -> strecket styr, stor pott -> oddsen styr', async () => {
    const { normalizeGame, analyzeGame } = await model();
    const small = analyzeGame(normalizeGame(game({ turnover: 2000000 }))).races[0]; // 20 000 kr
    const big = analyzeGame(normalizeGame(game({ turnover: 1000000000 }))).races[0]; // 10 milj kr
    expect(small.oddsWeight).toBeLessThan(0.1);
    expect(big.oddsWeight).toBeGreaterThan(0.9);
  });

  test('utan odds och streck: lika marknadsbas, fundamenta avgör', async () => {
    const { normalizeGame, analyzeGame } = await model();
    const g = game();
    for (const r of g.races) for (const s of r.starts) s.pools = {} as any;
    const r = analyzeGame(normalizeGame(g)).races[0];
    expect(r.hasOdds).toBe(false);
    expect(r.horses[0].marketSource).toBe('odds');
    expect(sum(r.horses.filter((h: any) => !h.scratched).map((h: any) => h.p))).toBeCloseTo(1, 2);
  });

  test('kommentarer bygger bara på data: kuskbyte, barfota, tillägg, lång vila', async () => {
    const { normalizeGame, analyzeGame } = await model();
    const g = game();
    g.races[0].starts[1] = start(2, { odds: 400, streck: 2000, driver: 99, barfota: true, distance: 2160, records: [rec('2026-06-01', '4', { driver: 7 })] });
    const h = analyzeGame(normalizeGame(g)).races[0].horses.find((x: any) => x.nr === 2);
    const c = h.comments.join(' | ');
    expect(c).toContain('Kuskbyte');
    expect(c).toContain('Barfota runt om (ändrat)');
    expect(c).toContain('Tillägg 20 m');
    expect(c).toMatch(/Lång vila \(\d+ dagar\)/);
  });

  test('skrällar kräver ett belagt skäl utöver låg spelprocent', async () => {
    const { pickUpsets } = await model();
    const h = (nr: number, o: any) => ({ nr, horse: `H${nr}`, scratched: false, p: 0.1, marketPct: 0.05, value: 2, marketP: 0.2, marketSource: 'streck', position: 'Bakom', driver: 'K', scores: { form: 10, kusk: 10, fart: 10 }, ...o });
    const races = [{ leg: 1, number: 1, horses: [h(1, { scores: { form: 90, kusk: 10, fart: 10 } }), h(2, {}), h(3, {}), h(4, {}), h(5, {}), h(6, { p: 0.5, marketPct: 0.75, value: 0.66 })] }];
    // nr 2–5 har samma poäng: topp 3 tar de första, men nr 1 har klart bäst form
    const ups = pickUpsets(races);
    expect(ups.map((u: any) => u.nr)).toContain(1);
    expect(ups.every((u: any) => u.why.some((w: string) => !w.startsWith('vinnaroddsen')))).toBe(true);
    // utan några skäl alls: ingen skräll
    const none = pickUpsets([{ leg: 1, number: 1, horses: [h(1, { marketP: null })].map((x) => ({ ...x, scores: { form: 0, kusk: 0, fart: 0 } })) }]);
    expect(none.length).toBe(1); // ensam häst är topp 3 i allt -> har skäl
  });

  test('vad folket missar: underspelade (streck 3–20 %, modellen ≥ 1,5×) och överspelade favoriter (streck ≥ 20 %, modellen < 0,8×)', async () => {
    const { pickFolketMissar, FOLKET_MISSAR, normalizeGame, analyzeGame } = await model();
    expect(FOLKET_MISSAR).toMatchObject({ missad: { streckMin: 0.03, streckMax: 0.2, kvot: 1.5 }, overspelad: { streckMin: 0.2, kvot: 0.8 } });
    const h = (nr: number, p: number, s: number, o: any = {}) => ({ nr, horse: `H${nr}`, scratched: false, p, marketPct: s, marketSource: 'streck', ...o });
    const races = [{ leg: 1, number: 1, horses: [
      h(1, 0.2, 0.5), // 0,4×: överspelad
      h(2, 0.18, 0.25), // 0,72×: överspelad
      h(10, 0.17, 0.2), // 0,85×: inte överspelad
      h(3, 0.2, 0.08), // 2,5×: underspelad
      h(4, 0.16, 0.1), // 1,6×: underspelad
      h(5, 0.05, 0.02), // streck under 3 %: aldrig
      h(6, 0.4, 0.19), // 2,1× och streck 19 %: underspelad
      h(11, 0.4, 0.2), // streck 20 %: inte underspelad
      h(7, 0.3, 0.1, { scratched: true }),
      h(8, 0.3, 0.1, { marketSource: 'odds' }), // DD-odds räknas inte
      h(9, 0.1, 0.08), // 1,25×: neutral
    ] }];
    const fm = pickFolketMissar(races);
    expect(fm.missade.map((x: any) => x.nr)).toEqual([6, 3, 4]); // sorterat på chansen
    expect(fm.overspelade.map((x: any) => x.nr)).toEqual([1, 2]);
    expect(fm.missade[0]).toMatchObject({ leg: 1, raceNr: 1, kvot: 2.105 });
    const a = analyzeGame(normalizeGame(game()));
    expect(a.folketMissar).toHaveProperty('missade');
    expect(a.folketMissar).toHaveProperty('overspelade');
    expect(a.folketMissar).toHaveProperty('odds');
  });

  test('vad folket missar: vinnaroddsen ≥ 1,6 × strecket och streck under 15 % markeras', async () => {
    const { pickFolketMissar, FOLKET_MISSAR } = await model();
    expect(FOLKET_MISSAR.odds).toMatchObject({ streckMax: 0.15, kvot: 1.6 });
    const h = (nr: number, p: number, s: number, oddsP: number | null) => ({ nr, horse: `H${nr}`, scratched: false, p, marketPct: s, marketP: oddsP, marketSource: 'streck' });
    const fm = pickFolketMissar([{ leg: 2, number: 3, horses: [
      h(1, 0.05, 0.05, 0.09), // 1,8×: med
      h(2, 0.08, 0.1, 0.17), // 1,7×: med
      h(3, 0.05, 0.05, 0.07), // 1,4×: inte
      h(4, 0.2, 0.16, 0.4), // streck 16 %: inte
      h(5, 0.05, 0.05, null), // utan odds: inte
    ] }]);
    expect(fm.odds.map((x: any) => x.nr)).toEqual([2, 1]); // sorterat på chansen
    expect(fm.odds[1]).toMatchObject({ leg: 2, raceNr: 3, oddsP: 0.09, oddsKvot: 1.8 });
  });

  test('underspelade: modell + vinnarodds mot strecket, summan 1 per lopp, streck 2–20 % och kvot ≥ 1,5', async () => {
    const { underspeladRace, pickUnderspelade, UNDERSPELAD, normalizeGame, analyzeGame } = await model();
    expect(UNDERSPELAD).toMatchObject({ beta: { modell: 0.65, odds: 0.8, lag5: -0.267 }, streckMin: 0.02, streckMax: 0.2, kvot: 1.5 });
    const h = (nr: number, p: number, s: number, oddsP: number | null, o: any = {}) => ({ nr, horse: `H${nr}`, scratched: false, p, marketPct: s, marketP: oddsP, marketSource: 'streck', ...o });
    // Alla tre källorna lika: ingen signal, chansen = strecket
    const flat = underspeladRace({ leg: 1, number: 1, horses: [h(1, 0.5, 0.5, 0.5), h(2, 0.3, 0.3, 0.3), h(3, 0.2, 0.2, 0.2)] });
    for (const x of flat.horses) expect(x.underKvot).toBeCloseTo(1, 2);
    const race = underspeladRace({ leg: 3, number: 5, horses: [
      h(1, 0.45, 0.6, 0.5), // överspelad favorit
      h(2, 0.2, 0.2, 0.15),
      h(3, 0.2, 0.1, 0.25), // modell 2× och odds 2,5×: underspelad
      h(4, 0.1, 0.06, 0.06), // bara modellen tror mer
      h(5, 0.05, 0.04, null), // utan odds: oddsen tar strecket
      h(6, 0.3, 0.1, 0.3, { scratched: true }),
    ] });
    const live = race.horses.filter((x: any) => !x.scratched);
    expect(sum(live.map((x: any) => x.pUnder))).toBeCloseTo(1, 2);
    expect(race.horses[5].pUnder).toBeUndefined();
    const k = Object.fromEntries(live.map((x: any) => [x.nr, x.underKvot]));
    expect(k[3]).toBeGreaterThan(1.5);
    expect(k[1]).toBeLessThan(1);
    expect(k[4]).toBeGreaterThan(1); // modellens del räcker för att lyfta
    expect(k[3]).toBeGreaterThan(k[4]); // oddsen förstärker
    const list = pickUnderspelade([race]);
    expect(list.map((x: any) => x.nr)).toEqual([3]);
    expect(list[0]).toMatchObject({ leg: 3, raceNr: 5, nr: 3, marketPct: 0.1, oddsP: 0.25 });
    // Under 2 % streck, 20 % eller mer, och DD-odds räknas aldrig
    const edge = underspeladRace({ leg: 1, number: 1, horses: [h(1, 0.6, 0.79, 0.6), h(2, 0.1, 0.01, 0.1), h(3, 0.3, 0.2, 0.3)] });
    expect(edge.horses[1].underKvot).toBeGreaterThan(1.5);
    expect(pickUnderspelade([edge])).toEqual([]);
    const dd = underspeladRace({ leg: 1, number: 1, horses: [h(1, 0.5, 0.5, 0.5, { marketSource: 'odds' }), h(2, 0.5, 0.5, 0.5, { marketSource: 'odds' })] });
    expect(dd.horses[0].underKvot).toBeUndefined();
    const a = analyzeGame(normalizeGame(game()));
    expect(Array.isArray(a.folketMissar.underspelade)).toBe(true);
  });

  test('underspelade: senaste sparade V-spelsanalysen har underspelade-listan och kvoten på hästarna', async () => {
    const latest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'hastar', 'index.json'), 'utf8')).latest;
    const file = path.join(ROOT, 'data', 'hastar', 'analys', `${latest}.json`);
    test.skip(!latest || /^(dd|ld)_/.test(latest) || !fs.existsSync(file), 'ingen sparad V-spelsanalys');
    const a = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(Array.isArray(a.folketMissar.underspelade)).toBe(true);
    for (const u of a.folketMissar.underspelade) {
      expect(u.marketPct).toBeGreaterThanOrEqual(0.02);
      expect(u.marketPct).toBeLessThan(0.2);
      expect(u.underKvot).toBeGreaterThanOrEqual(1.5);
    }
    expect(a.races.some((r: any) => r.horses.some((h: any) => h.underKvot != null))).toBe(true);
  });

  test('öppet lopp (13+ hästar och volte eller tillägg): favoritens chans × OPEN_FAV.mul, summan 1', async () => {
    const F = await import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'trav-features.mjs')).href);
    expect(F.OPEN_FAV).toEqual({ minField: 13, mul: 0.9 });
    const field = (n: number, method: string, tillagg = false) => ({ startMethod: method, distance: 2140,
      starts: Array.from({ length: n }, (_, i) => ({ nr: i + 1, scratched: false, distance: tillagg && i >= n - 3 ? 2160 : 2140 })) });
    expect(F.isOpenRace(field(13, 'volte'))).toBe(true);
    expect(F.isOpenRace(field(13, 'auto', true))).toBe(true);
    expect(F.isOpenRace(field(13, 'auto'))).toBe(false); // auto utan tillägg
    expect(F.isOpenRace(field(12, 'volte'))).toBe(false); // för litet fält
    const r = field(13, 'volte');
    const lq = Array.from({ length: 13 }, (_, i) => (i === 4 ? -0.7 : -3)); // nr 5 är folkets favorit
    const p0 = Array.from({ length: 13 }, (_, i) => (i === 4 ? 0.4 : 0.05));
    const p = F.adjustOpenFav(r, { n: 13, lq, hasMarket: true }, [...p0]);
    expect(p[4]).toBeCloseTo(0.36, 6);
    expect(sum(p)).toBeCloseTo(1, 9);
    expect(p[0] / p[1]).toBeCloseTo(1, 9); // övriga behåller sin inbördes ordning
    expect(p[0]).toBeGreaterThan(0.05);
    // Inte öppet lopp eller ingen marknad: oförändrat
    expect(F.adjustOpenFav(field(10, 'volte'), { n: 13, lq, hasMarket: true }, [...p0])).toEqual(p0);
    expect(F.adjustOpenFav(r, { n: 13, lq, hasMarket: false }, [...p0])).toEqual(p0);
  });

  test('Dagens Dubbel: sannolikhet = p1 × p2, fair = 1/p, EV = p × odds − 1', async () => {
    const { analyzeDD } = await model();
    const r1 = { number: 7, horses: [{ nr: 1, horse: 'A', p: 0.5 }, { nr: 2, horse: 'B', p: 0.5 }] };
    const r2 = { number: 8, horses: [{ nr: 1, horse: 'C', p: 0.4 }, { nr: 2, horse: 'D', p: 0.6 }] };
    const combo = [[400, 1000], [600, 300]]; // öre: 1-1 4,00 · 1-2 10,00 · 2-1 6,00 · 2-2 3,00
    const dd = analyzeDD(r1, r2, combo);
    const c12 = dd.byP.find((c: any) => c.combo === '1-2');
    expect(c12.p).toBeCloseTo(0.3, 5);
    expect(c12.fair).toBeCloseTo(3.333, 2);
    expect(c12.odds).toBe(10);
    expect(c12.ev).toBeCloseTo(2, 5);
    expect(dd.byEv[0].combo).toBe('1-2');
    expect(dd.races).toEqual([7, 8]);
  });
});

// ---------- Backtest ----------

test('backtest: kalibrering, ranking, spikar och logloss', async () => {
  const { backtest } = await model();
  const h = (nr: number, p: number, rank: string) => ({ nr, p, rank, marketPct: p, marketP: p, odds: 1 / p, isValue: false, scratched: false });
  const analysis = {
    races: [
      { number: 1, distance: 2140, startMethod: 'auto', track: 'Solvalla', horses: [h(1, 0.6, 'A'), h(2, 0.3, 'A'), h(3, 0.1, 'B')] },
      { number: 2, distance: 1640, startMethod: 'volte', track: 'Solvalla', horses: [h(1, 0.5, 'A'), h(2, 0.5, 'A')] },
    ],
    spikes: { sakerhet: { raceNr: 1, nr: 1 } },
    upsets: [{ raceNr: 1, nr: 3 }],
  };
  const bt = backtest([{ analysis, results: { 1: [1], 2: [2] } }]);
  expect(bt.races).toBe(2);
  expect(bt.topHitRate).toBe(0.5);
  expect(bt.spikes.sakerhet).toMatchObject({ n: 1, wins: 1 });
  expect(bt.upsets).toMatchObject({ n: 1, wins: 0 });
  expect(bt.rank.A.n).toBe(4);
  expect(bt.rank.A.wins).toBe(2);
  expect(bt.logLoss).toBeCloseTo((-Math.log(0.6) - Math.log(0.5)) / 2, 3);
  expect(sum(bt.calibration.map((c: any) => c.n))).toBe(5);
});

// ---------- Systembyggare ----------

const legsFixture = () =>
  [1, 2, 3, 4].map((leg) => ({
    leg, number: leg + 4,
    horses: [
      { nr: 1, p: 0.45, marketPct: 0.6, rank: 'A' },
      { nr: 2, p: 0.25, marketPct: 0.15, rank: 'A' },
      { nr: 3, p: 0.15, marketPct: 0.12, rank: 'B' },
      { nr: 4, p: 0.1, marketPct: 0.08, rank: 'B' },
      { nr: 5, p: 0.05, marketPct: 0.05, rank: 'C' },
      { nr: 6, p: 0.0, marketPct: 0.0, rank: 'D', scratched: true },
    ],
  }));

test.describe('hast-engine: systembyggaren', () => {
  test('rakt system håller budgeten, rader = produkten, strukna spelas aldrig', async () => {
    const { buildSystem, rowCount } = await engine();
    for (const budget of [10, 50, 100, 200]) {
      const s = buildSystem(legsFixture(), { budget, price: 0.5 });
      expect(s.cost).toBeLessThanOrEqual(budget);
      expect(s.rows).toBe(rowCount(s));
      expect(s.cost).toBeCloseTo(s.rows * 0.5, 5);
      expect(s.legs.flatMap((l: any) => l.horses)).not.toContain(6);
      expect(s.hit).toBeGreaterThan(0);
    }
    // större budget ger aldrig lägre träffchans
    const a = buildSystem(legsFixture(), { budget: 20, price: 0.5 });
    const b = buildSystem(legsFixture(), { budget: 200, price: 0.5 });
    expect(b.hit).toBeGreaterThanOrEqual(a.hit);
  });

  test('spelvärde väger in: underspelad häst går före överspelad med samma chans', async () => {
    const { buildSystem, weight } = await engine();
    const legs = [{ leg: 1, number: 1, horses: [{ nr: 1, p: 0.3, marketPct: 0.6 }, { nr: 2, p: 0.3, marketPct: 0.15 }, { nr: 3, p: 0.4, marketPct: 0.25 }] }];
    expect(weight(legs[0].horses[1])).toBeGreaterThan(weight(legs[0].horses[0]));
    const s = buildSystem(legs, { budget: 1, price: 0.5, spikes: null }); // 2 rader
    expect(s.legs[0].horses.sort()).toEqual([2, 3]);
  });

  test('storvinstsystem: budget, rader = produkten, strukna aldrig, högsta rad-spärren eller träffsystemet', async () => {
    const { buildBigSystem, rowCount, MIN_TOP } = await engine();
    for (const budget of [10, 50, 100, 200]) {
      const s = buildBigSystem(legsFixture(), { budget, price: 0.5, minTop: 0, target: 50 });
      expect(s.cost).toBeLessThanOrEqual(budget);
      expect(s.rows).toBe(rowCount(s));
      expect(s.legs.flatMap((l: any) => l.horses)).not.toContain(6);
      expect(s.big).toBe(true);
      expect(s.bigShare).toBeGreaterThan(0);
      expect(s.bigShare).toBeLessThanOrEqual(1);
    }
    // spärren: når systemet inte minTop byggs träffsystemet i stället (big = false)
    const f = buildBigSystem(legsFixture(), { budget: 10, price: 0.5, minTop: MIN_TOP });
    if (!f.big) expect(f.bigShare).toBeNull();
    else expect(f.topPayout).toBeGreaterThanOrEqual(MIN_TOP);
    // låst spik respekteras
    expect(buildBigSystem(legsFixture(), { budget: 100, price: 0.5, minTop: 0, locked: { 2: [3] } }).legs[1].horses).toEqual([3]);
  });

  test('storvinstsystem väljer raden som når målet före en trolig men lågt betalande häst', async () => {
    const { buildBigSystem, buildSystem } = await engine();
    // en avdelning, 2 rader: favorit + häst 3 (streck 10 %, rad ger 1,25 kr ≥ målet 1 kr) slår häst 2 (streck 40 %, 0,31 kr)
    const legs = [{ leg: 1, number: 1, horses: [{ nr: 1, p: 0.5, marketPct: 0.5 }, { nr: 2, p: 0.3, marketPct: 0.4 }, { nr: 3, p: 0.2, marketPct: 0.1 }] }];
    const big = buildBigSystem(legs, { budget: 1, price: 0.5, minTop: 0, topShare: 0.25, target: 1, spikes: null });
    expect(big.legs[0].horses.sort()).toEqual([1, 3]);
    // väntad andel av målet: 0,5 · 0,25/1 + 0,2 · 1 = 0,325
    expect(big.bigShare).toBeCloseTo(0.325, 2);
    // träffsystemet (bara chansen) tar häst 2 i stället
    expect(buildSystem(legs, { budget: 1, price: 0.5, alpha: 0, spikes: null }).legs[0].horses.sort()).toEqual([1, 2]);
  });

  test('låst spik respekteras', async () => {
    const { buildSystem } = await engine();
    const s = buildSystem(legsFixture(), { budget: 100, price: 0.5, locked: { 2: [3] } });
    expect(s.legs[1].horses).toEqual([3]);
  });

  test('alltid exakt en spik (högst chans), övriga avdelningar minst två hästar; spikes 2 ger två', async () => {
    const { buildSystem, buildBigSystem, reduceSystem, SPIKES } = await engine();
    expect(SPIKES).toBe(1);
    // 8 avdelningar, olika starka favoriter
    const legs = [0.62, 0.3, 0.55, 0.33, 0.4, 0.35, 0.31, 0.45].map((fav, i) => ({
      leg: i + 1, number: i + 1,
      horses: [fav, (1 - fav) * 0.4, (1 - fav) * 0.3, (1 - fav) * 0.2, (1 - fav) * 0.1].map((p, j) => ({ nr: j + 1, p, marketPct: j === 0 ? Math.min(0.8, fav * 1.1) : p * 0.95 })),
    }));
    const check = (s: any, n = 1) => {
      const spikes = s.legs.filter((l: any) => l.horses.length === 1);
      expect(spikes).toHaveLength(n);
      for (const l of spikes) expect(l.horses).toEqual([1]); // nr 1 har högst chans i varje avdelning
      for (const l of s.legs.filter((l: any) => l.horses.length !== 1)) expect(l.horses.length).toBeGreaterThanOrEqual(2);
    };
    for (const budget of [100, 500, 2000]) {
      check(buildSystem(legs, { budget, price: 0.25, alpha: 0, minTop: 50000, topShare: 0.26 }));
      check(buildBigSystem(legs, { budget, price: 0.25, minTop: 50000, topShare: 0.26 }));
      check(reduceSystem(legs, {}, { budget, price: 0.25, minTop: 50000, topShare: 0.26 }).base);
      check(buildSystem(legs, { budget, price: 0.25, alpha: 0, minTop: 50000, topShare: 0.26, spikes: 2 }), 2);
      check(reduceSystem(legs, {}, { budget, price: 0.25, minTop: 50000, topShare: 0.26, spikes: 2 }).base, 2);
    }
    // Träffsystemet spikar den starkaste favoriten (med två spikar de två starkaste)
    const spikLegs = (s: any) => s.legs.filter((l: any) => l.horses.length === 1).map((l: any) => l.leg).sort();
    expect(spikLegs(buildSystem(legs, { budget: 500, price: 0.25, alpha: 0 }))).toEqual([1]);
    expect(spikLegs(buildSystem(legs, { budget: 500, price: 0.25, alpha: 0, spikes: 2 }))).toEqual([1, 3]);
    // Egen låst enhästavdelning räknas som spiken: ingen spik till läggs
    const lk = buildSystem(legs, { budget: 500, price: 0.25, alpha: 0, locked: { 4: [2] } });
    expect(lk.legs[3].horses).toEqual([2]);
    expect(lk.legs.filter((l: any) => l.horses.length === 1)).toHaveLength(1);
    // spikes: null = fritt som förut (stor budget ger inga spikar)
    expect(buildSystem(legs, { budget: 5000, price: 0.25, alpha: 0, spikes: null }).legs.filter((l: any) => l.horses.length === 1).length).toBeLessThan(2);
  });

  test('bygg eget system: egna spikar och egna hästar hålls, systemet fyller i resten och lägger till spikar som fattas', async () => {
    const { buildSystem, buildBigSystem, reduceSystem } = await engine();
    const legs = [0.62, 0.3, 0.55, 0.33, 0.4, 0.35, 0.31, 0.45].map((fav, i) => ({
      leg: i + 1, number: i + 1,
      horses: [fav, (1 - fav) * 0.4, (1 - fav) * 0.3, (1 - fav) * 0.2, (1 - fav) * 0.1].map((p, j) => ({ nr: j + 1, p, marketPct: j === 0 ? Math.min(0.8, fav * 1.1) : p * 0.95 })),
    }));
    const spikes = (s: any) => s.legs.filter((l: any) => l.horses.length === 1).map((l: any) => l.leg).sort();
    // tre egna spikar (även skrällar) + en avdelning med exakt tre egna hästar: inga fler spikar läggs till
    const locked = { 2: [4], 4: [5], 6: [3], 7: [2, 3, 5] };
    for (const s of [
      buildSystem(legs, { budget: 500, price: 0.25, alpha: 0, minTop: 50000, topShare: 0.26, locked }),
      buildBigSystem(legs, { budget: 500, price: 0.25, minTop: 50000, topShare: 0.26, locked }),
      reduceSystem(legs, {}, { budget: 500, price: 0.25, minTop: 50000, topShare: 0.26, locked }).base,
    ]) {
      expect(s.legs[1].horses).toEqual([4]);
      expect(s.legs[3].horses).toEqual([5]);
      expect(s.legs[5].horses).toEqual([3]);
      expect([...s.legs[6].horses].sort()).toEqual([2, 3, 5]);
      expect(spikes(s)).toEqual([2, 4, 6]);
      for (const l of s.legs) if (![2, 4, 6].includes(l.leg)) expect(l.horses.length).toBeGreaterThanOrEqual(2);
    }
    // en egen spik räcker (SPIKES = 1); med spikes 2 lägger systemet till en till
    const one = buildSystem(legs, { budget: 500, price: 0.25, alpha: 0, locked: { 5: [2] } });
    expect(one.legs[4].horses).toEqual([2]);
    expect(spikes(one)).toEqual([5]);
    expect(spikes(buildSystem(legs, { budget: 500, price: 0.25, alpha: 0, locked: { 5: [2] }, spikes: 2 }))).toHaveLength(2);
    expect(one.cost).toBeLessThanOrEqual(500);
  });

  test('reducerat system: villkoren håller på varje rad och budgeten håller', async () => {
    const { reduceSystem, rowsToText, SKRALL_MAX } = await engine();
    const legs = legsFixture();
    const conds = { maxA: 3, minA: 1, maxSkrall: 1, minStreck: 60, maxStreck: 200 };
    const r = reduceSystem(legs, conds, { budget: 20, price: 0.5, expand: 8 });
    expect(r.count).toBeLessThanOrEqual(40);
    expect(r.cost).toBeLessThanOrEqual(20);
    expect(r.passed).toBeLessThanOrEqual(r.total);
    const byNr = (leg: number, nr: number) => legs[leg].horses.find((h) => h.nr === nr)!;
    for (const row of r.rows) {
      const hs = row.map((nr: number, i: number) => byNr(i, nr));
      const a = hs.filter((h) => h.rank === 'A').length;
      expect(a).toBeGreaterThanOrEqual(1);
      expect(a).toBeLessThanOrEqual(3);
      expect(hs.filter((h) => h.marketPct < SKRALL_MAX).length).toBeLessThanOrEqual(1);
      const st = sum(hs.map((h) => h.marketPct * 100));
      expect(st).toBeGreaterThanOrEqual(60);
    }
    expect(rowsToText([[1, 2], [3, 4]])).toBe('1,2\n3,4');
  });

  test('Spela som: skrällsystemet rakt och storvinstsystemet reducerat håller budget och rätt rader', async () => {
    const { buildBigSystem, reduceSystem, SKRALL_MAX, SPIKES, rowCount } = await engine();
    const legs = legsFixture();
    const o = { budget: 100, price: 0.5, topShare: 0.2, minTop: 0 };
    const s = buildBigSystem(legs, { ...o, minSkrall: 3 });
    expect(s.cost).toBeLessThanOrEqual(100);
    expect(rowCount(s) * 0.5).toBeCloseTo(s.cost, 5);
    expect(s.legs.filter((l: any) => l.horses.length === 1).length).toBe(SPIKES);
    // skrällar i minst tre avdelningar, annars kan ingen rad ha tre
    const isSkrall = (i: number, nr: number) => legs[i].horses.find((h) => h.nr === nr)!.marketPct < SKRALL_MAX;
    expect(s.legs.filter((l: any, i: number) => l.horses.some((nr: number) => isSkrall(i, nr))).length).toBeGreaterThanOrEqual(3);
    // reducerat storvinstsystem: raderna ur storvinstsystemet på 4 × budget, inom budget
    const r = reduceSystem(legs, {}, { ...o, expand: 4, big: true });
    expect(r.cost).toBeLessThanOrEqual(100);
    expect(r.base.legs).toEqual(buildBigSystem(legs, { ...o, budget: 400 }).legs);
    for (const row of r.rows) row.forEach((nr: number, i: number) => expect(r.base.legs[i].horses).toContain(nr));
  });

  test('ATG-länk till omgången och kupongmall per avdelning', async () => {
    const { atgGameUrl, atgReducedUrl, couponText } = await engine();
    expect(atgGameUrl('V85_2026-10-03_11_5')).toBe('https://www.atg.se/spel/V85_2026-10-03_11_5');
    expect(atgReducedUrl('V85')).toBe('https://www.atg.se/spel/reducerat/V85');
    expect(couponText([{ leg: 1, horses: [12, 8, 7] }, { leg: 2, horses: [6] }])).toBe('Avd 1: 7 8 12\nAvd 2: 6 (spik)');
  });

  test('reduceSystem minRowTop: varje rad kan ge minst så många kr vid alla rätt', async () => {
    const { reduceSystem, rowPayout } = await engine();
    const legs = legsFixture();
    const free = reduceSystem(legs, {}, { budget: 50, price: 0.5, expand: 8, topShare: 0.2 });
    const top = (r: number[]) => rowPayout(r.reduce((p, nr, i) => p * Math.max(1e-4, legs[i].horses.find((h: any) => h.nr === nr).marketPct), 1), 0.5, 0.2)!;
    const tops = free.rows.map(top).sort((a, b) => a - b);
    const limit = tops[Math.floor(tops.length / 2)];
    const r = reduceSystem(legs, { minRowTop: limit }, { budget: 50, price: 0.5, expand: 8, topShare: 0.2 });
    expect(r.count).toBeGreaterThan(0);
    expect(r.passed).toBeLessThan(free.passed);
    for (const row of r.rows) expect(top(row)).toBeGreaterThanOrEqual(limit);
    // tomt fält = inget villkor
    expect(reduceSystem(legs, { minRowTop: '' }, { budget: 50, price: 0.5, expand: 8, topShare: 0.2 }).passed).toBe(free.passed);
  });

  test('50 000-systemet sorterar efter värdevikt (RAD_TOP_SORT = w sedan 2026-10-30); sortBy p behåller raderna med högst chans', async () => {
    const { reduceSystem, RAD_TOP_SORT } = await engine();
    expect(RAD_TOP_SORT).toBe('w');
    const legs = legsFixture();
    const opts = { budget: 5, price: 0.5, expand: 8, topShare: 0.2, alpha: 2 };
    const pRow = (r: number[]) => r.reduce((p, nr, i) => p * legs[i].horses.find((h: any) => h.nr === nr).p, 1);
    const byP = reduceSystem(legs, {}, { ...opts, sortBy: 'p' });
    const byW = reduceSystem(legs, {}, opts);
    expect(byP.count).toBe(10);
    expect(byP.total).toBeGreaterThan(10);
    // Alla rader i utgångssystemet: varje behållen rad har minst lika hög chans som varje bortvald
    const all = byP.base.legs.reduce((acc: number[][], l: any) => acc.flatMap((r) => l.horses.map((nr: number) => [...r, nr])), [[]]);
    const keep = new Set(byP.rows.map(String));
    const minKept = Math.min(...byP.rows.map(pRow));
    const maxDropped = Math.max(...all.filter((r: number[]) => !keep.has(String(r))).map(pRow));
    expect(minKept).toBeGreaterThanOrEqual(maxDropped - 1e-12);
    expect(byP.hit).toBeGreaterThanOrEqual(byW.hit - 1e-12);
  });

  test('ATG-fil: rader slås ihop till färre kuponger utan att raderna ändras', async () => {
    const { compressRows, couponRows, reduceSystem } = await engine();
    const expand = (cs: number[][][]) => cs.flatMap((c) => c.reduce<number[][]>((acc, s) => acc.flatMap((r) => s.map((nr) => [...r, nr])), [[]]));
    const key = (rows: number[][]) => rows.map((r) => r.join(',')).sort();
    const r = reduceSystem(legsFixture(), { maxSkrall: 1 }, { budget: 20, price: 0.5, expand: 8 });
    const c = compressRows(r.rows);
    expect(c.length).toBeLessThan(r.rows.length);
    expect(couponRows(c)).toBe(r.rows.length);
    expect(key(expand(c))).toEqual(key(r.rows));
    // ett helt rakt system blir en enda kupong
    expect(compressRows([[1, 2], [1, 4], [3, 2], [3, 4]])).toEqual([[[1, 3], [2, 4]]]);
  });

  test('ATG-fil: XML enligt ATG:s filinlämningsschema (v85Coupon, 15 tecken per avdelning, banans kod)', async () => {
    const { atgFileXml, parseGameId, ATG_FILE_TYPES } = await engine();
    expect(parseGameId('V85_2026-10-03_11_5')).toEqual({ date: '2026-10-03', trackcode: 11 });
    expect(parseGameId('trasigt')).toBeNull();
    const legs8 = [[7, 8], [6], [2, 6, 8], [5], [2, 6], [4], [3, 5], [4, 8, 12, 14]];
    const xml = atgFileXml({ type: 'V85', gameId: 'V85_2026-10-03_11_5', coupons: [legs8, legs8], now: new Date('2026-10-03T10:00:00Z') });
    expect(xml).toContain('schemaversion="ATG File Betting XSD ver 1.8"');
    expect(xml.match(/<v85Coupon /g)).toHaveLength(2);
    expect(xml).toContain('<v85Coupon couponid="2" date="2026-10-03" trackcode="11" betmultiplier="1">');
    expect(xml).toContain('<leg legno="1" marks="000000110000000"/>');
    expect(xml).toContain('<leg legno="8" marks="000100010001010"/>');
    for (const m of xml.matchAll(/marks="([01]+)"/g)) expect(m[1]).toHaveLength(15);
    expect(xml.match(/<leg /g)).toHaveLength(16);
    // fel spelform, fel antal avdelningar, ogiltigt startnummer och för många kuponger stoppas
    expect(() => atgFileXml({ type: 'dd', gameId: 'V85_2026-10-03_11_5', coupons: [legs8] })).toThrow();
    expect(() => atgFileXml({ type: 'V85', gameId: 'V85_2026-10-03_11_5', coupons: [legs8.slice(1)] })).toThrow(/avdelningar/);
    expect(() => atgFileXml({ type: 'V85', gameId: 'V85_2026-10-03_11_5', coupons: [[[16], ...legs8.slice(1)]] })).toThrow(/ogiltiga/);
    expect(() => atgFileXml({ type: 'V85', gameId: 'V85_2026-10-03_11_5', coupons: Array(ATG_FILE_TYPES.V85.max + 1).fill(legs8) })).toThrow(/högst 5000/);
  });

  test('ATG-fil: checksumma CRC16/ARC, fyra hex-tecken sist i filnamnet', async () => {
    const { crc16, atgFileName } = await engine();
    expect(crc16('123456789')).toBe('bb3d'); // kontrollvärde för CRC-16/ARC (samma som Princetons CRC16.java)
    expect(crc16('')).toBe('0000');
    expect(crc16('a')).toHaveLength(4);
    expect(atgFileName('V85_2026-10-03_11_5-960-rader', '123456789')).toBe('V85_2026-10-03_11_5-960-rader-bb3d.xml');
  });

  test('radpris: V85 och V75 0,50 kr, V86 0,25 kr, nya V75 0,60 kr från 2026-11-28', async () => {
    const { ROW_PRICE } = await engine();
    expect(ROW_PRICE.V85).toBe(0.5);
    expect(ROW_PRICE.V75).toBe(0.5);
    expect(ROW_PRICE.V86).toBe(0.25);
    // nya V75 från 2026-11-28: 60 öre; äldre omgångar (bakkörning) räknas med 50 öre
    const { rowPrice } = await engine();
    expect(rowPrice('V75', '2025-06-07')).toBe(0.5);
    expect(rowPrice('V75', '2026-11-27')).toBe(0.5);
    expect(rowPrice('V75', '2026-11-28')).toBe(0.6);
    expect(rowPrice('V85', '2026-11-28')).toBe(0.5);
    expect(rowPrice('V86', '2027-01-01')).toBe(0.25);
    expect(rowPrice('okänd', '2026-01-01')).toBe(1);
  });
});

test('kommande omgång: närmaste stora V-spelet, inte dagens V64', async () => {
  const { pickUpcoming } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'fetch-hastar.mjs')).href);
  const days = [
    { date: '2026-10-15', games: [
      { id: 'V65_2026-10-15_79_1', type: 'V65', status: 'bettable' },
      { id: 'V64_2026-10-15_11_5', type: 'V64', status: 'bettable' },
      { id: 'dd_2026-10-15_11_9', type: 'dd', status: 'bettable' },
    ] },
    { date: '2026-10-16', games: [{ id: 'V64_2026-10-16_18_4', type: 'V64', status: 'bettable' }] },
    { date: '2026-10-17', games: [
      { id: 'V85_2026-10-17_16_5', type: 'V85', status: 'bettable' },
      { id: 'V65_2026-10-17_80_5', type: 'V65', status: 'bettable' },
      { id: 'dd_2026-10-17_16_11', type: 'dd', status: 'bettable' },
      { id: 'V85_gammal', type: 'V85', status: 'results' },
    ] },
  ];
  const hit = pickUpcoming(days);
  expect(hit.date).toBe('2026-10-17');
  expect(hit.upcomingId).toBe('V85_2026-10-17_16_5');
  expect(hit.games.map((g: { id: string }) => g.id)).toEqual(['V85_2026-10-17_16_5', 'V65_2026-10-17_80_5', 'dd_2026-10-17_16_11']);
  expect(pickUpcoming([{ date: '2026-10-15', games: days[0].games }]).upcomingId).toBe('V65_2026-10-15_79_1');
  expect(pickUpcoming([])).toBeNull();
});

test('fliken öppnar på hämtad omgång före kommande som inte är hämtad, annars på kommande', async () => {
  const { opensSavedFirst } = await engine();
  const v64 = { id: 'V64_2026-11-02_18_4', date: '2026-11-02' };
  const v86 = { date: '2026-11-04', upcomingId: 'V86_2026-11-04_40_1' };
  expect(opensSavedFirst(v64, v86, [v64.id], '2026-11-02')).toBe(true);
  // kommande redan hämtad: stort V-spel går först, som förut
  expect(opensSavedFirst(v64, v86, [v64.id, v86.upcomingId], '2026-11-02')).toBe(false);
  // gårdagens omgång, samma dag som kommande, ingen sparad analys
  expect(opensSavedFirst(v64, v86, [v64.id], '2026-11-03')).toBe(false);
  expect(opensSavedFirst({ id: 'V85', date: '2026-11-04' }, v86, [], '2026-11-02')).toBe(false);
  expect(opensSavedFirst(null, v86, [], '2026-11-02')).toBe(false);
});

// ---------- GUI ----------

test.describe('GUI: fliken Hästar', () => {
  const port = 4300 + Math.floor(Math.random() * 80);
  const base = `http://127.0.0.1:${port}`;
  let server: ChildProcess;
  test.beforeAll(async () => {
    server = spawn(process.execPath, [path.join(ROOT, 'gui', 'server.mjs')], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
    for (let i = 0; i < 100; i++) {
      try { await fetch(base + '/'); return; } catch { await new Promise((r) => setTimeout(r, 200)); }
    }
    throw new Error('GUI-servern startade inte');
  });
  test.afterAll(() => server?.kill());
  // Samma val som alignAnalysis i hastar.js: sidan visar den kommande omgången om den är sparad, annars den senaste
  const shownState = async (page: Page) => {
    const state = await (await page.request.get(base + '/api/hastar')).json();
    const next = await (await page.request.get(base + '/api/hastar/spel?kommande=1')).json().catch(() => null);
    const id = next?.upcomingId || next?.games?.[0]?.id;
    if (!id || state.analysis?.id === id || !state.index?.analyses?.some((x: { id: string }) => x.id === id)) return state;
    return (await page.request.get(base + `/api/hastar?id=${encodeURIComponent(id)}`)).json();
  };

  test('/hastar visar fliken, Kort sagt och dolda tipsdelar', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '/tips');
    await page.click('.view-tab[data-view="hastar"]');
    await expect(page).toHaveURL(base + '/hastar');
    await expect(page.locator('#hastar-view')).toBeVisible();
    await expect(page.locator('#hastar-view h2')).toContainText('Hästar');
    // vänta tills sidan bytt till den kommande omgången, annars ritas korten om mitt i klicken
    const shown = (await shownState(page)).analysis;
    if (shown?.date) await expect(page.locator('#hastar-view h2')).toContainText(shown.date, { timeout: 20_000 });
    // Alla kort (Kort sagt, Vad folket missar, spikarna, Sårbara favoriter, Skrällar …) är hopfällda från start
    const kort = page.locator('details.hs-kort.hs-fold');
    await expect(kort.locator('summary h3')).toHaveText('Kort sagt');
    await expect(page.locator('details.hs-fold[open]')).toHaveCount(0);
    await expect(kort.locator('p')).toBeHidden();
    await kort.locator('summary').click();
    await expect(kort).toHaveAttribute('open', '');
    await expect(kort.locator('p')).toBeVisible();
    await kort.locator('summary').click();
    await expect(kort.locator('p')).toBeHidden();
    const analysis = (await shownState(page)).analysis;
    if (analysis && analysis.type !== 'dd') {
      await expect(page.locator('.hs-cards > :not(details.hs-fold)')).toHaveCount(0);
      for (const t of ['Bästa spiken', 'Sårbara favoriter', 'Skrällar']) {
        await expect(page.locator('.hs-cards details.hs-fold > summary h4', { hasText: t }).first()).toBeVisible();
      }
    }
    if (analysis?.folketMissar) {
      const fm = page.locator('details.hs-folket');
      await expect(fm.locator('summary h4')).toContainText('Vad folket missar');
      await expect(fm.locator('.hs-lead')).toBeHidden();
      await fm.locator('summary').click();
      await expect(fm.locator('.hs-lead')).toContainText('Kort sagt');
      // underspelade, överspelade favoriter och vinnaroddsen tror mer
      await expect(fm.locator('h5')).toHaveCount(3);
    }
    if (analysis && analysis.type !== 'dd') {
      // Skrällomgångsmätaren: läget syns i rubriken och stapeln även hopfällt, förklaringen när kortet öppnas
      const { skrallOmgang } = await engine();
      const s = skrallOmgang(analysis.races.map((r: any) => ({ horses: r.horses })), analysis.type);
      const omg = page.locator('details.hs-omg');
      if (s.oneIn == null) await expect(omg).toHaveCount(0);
      else {
        await expect(omg.locator('summary h4')).toContainText(`1 på ${s.oneIn.toLocaleString('sv-SE')}`);
        if (s.level) {
          await expect(omg).toHaveClass(new RegExp(`is-${s.level}`));
          await expect(omg.locator('.hs-omg-bar .is-on')).toHaveCount(1);
        }
        await omg.locator('summary').click();
        await expect(omg.locator('.hs-lead')).toContainText('Kort sagt');
        await expect(omg.locator('.hs-note')).toContainText('Så läser du det här');
        await omg.locator('summary').click();
      }
    }
    await expect(page.locator('main')).toBeHidden();
    await expect(page.locator('#stryktips-view')).toBeHidden();
    await page.click('.view-tab[data-view="tips"]');
    await expect(page.locator('#hastar-view')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('avdelningarna: hopfällda med din rad, mobil har Till raden och Nästa avdelning, öppna står kvar vid omritning', async ({ page }) => {
    const state = await shownState(page);
    test.skip(!state.analysis || state.analysis.type === 'dd' || state.analysis.races.length < 2, 'Ingen sparad V-spelsanalys i data/hastar');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/hastar');
    const avd1 = page.locator('#hs-avd-1');
    await expect(avd1).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('details.hs-race[open]')).toHaveCount(0);
    await expect(page.locator('details.hs-race > summary .hs-race-picks')).toHaveCount(state.analysis.races.length);
    await expect(avd1.locator('.hs-table')).toBeHidden();
    // avdelningschipet i raden öppnar avdelningen
    await page.click('#hs-rad-1 .hs-leg-link');
    await expect(avd1).toHaveAttribute('open', '');
    await expect(avd1.locator('.hs-table')).toBeVisible();
    await expect(avd1.locator('.hs-race-nav [data-act="to-row"]')).toBeVisible();
    // Nästa: stänger avd 1 och öppnar avd 2
    const leg2 = state.analysis.races[1].leg;
    await avd1.locator('[data-act="next-avd"]').click();
    await expect(avd1).not.toHaveAttribute('open', '');
    await expect(page.locator('#hs-avd-' + leg2)).toHaveAttribute('open', '');
    // Till raden: systemraden för avdelningen hamnar i bild och markeras
    await page.locator('#hs-avd-' + leg2 + ' [data-act="to-row"]').click();
    await expect(page.locator('#hs-rad-' + leg2)).toHaveClass(/is-flash/);
    await expect(page.locator('#hs-rad-' + leg2)).toBeInViewport();
    // omritning (byt budget) stänger inte den öppna avdelningen
    await setBudget(page, 1000);
    await expect(page.locator('#hs-avd-' + leg2)).toHaveAttribute('open', '');
    // sista avdelningen har Stäng i stället för Nästa
    const last = page.locator('details.hs-race').nth(state.analysis.races.length - 1);
    await last.locator('> summary').click();
    await expect(last.locator('[data-act="next-avd"]')).toHaveCount(0);
    await last.locator('[data-act="close-avd"]').click();
    await expect(last).not.toHaveAttribute('open', '');
    // på dator syns inte mobilknapparna
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator('#hs-avd-' + leg2 + ' > summary').scrollIntoViewIfNeeded();
    await expect(page.locator('#hs-avd-' + leg2 + ' .hs-race-nav')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('webbygget (?publik=1) får aldrig Interbet-fält, lokalt läggs de tillbaka ur data/hastar/interbet', async ({ request }) => {
    const publik = await (await request.get(base + '/api/hastar?publik=1')).json();
    test.skip(!publik.analysis, 'Ingen sparad analys');
    const ibFalt = (a: any) => a.races.flatMap((r: any) => r.horses).filter((h: any) => 'ibP' in h || 'ibScore' in h).length;
    expect(ibFalt(publik.analysis)).toBe(0);
    const priv = path.join(ROOT, 'data', 'hastar', 'interbet', `${publik.analysis.id}.json`);
    if (fs.existsSync(priv)) expect(ibFalt((await (await request.get(base + '/api/hastar')).json()).analysis)).toBeGreaterThan(0);
  });

  test('sparad analys: lopptabeller, värdebedömning, starttid och systembyggare inom budget', async ({ page }) => {
    const state = await shownState(page);
    test.skip(!state.analysis || state.analysis.type === 'dd', 'Ingen sparad V-spelsanalys i data/hastar');
    await page.goto(base + '/hastar');
    await expect(page.locator('.hs-race').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.hs-race')).toHaveCount(state.analysis.races.length);
    // varje häst med streck har en Värde/Ej värde-bedömning, varje lopp en starttid
    const live = state.analysis.races[0].horses.filter((h: any) => !h.scratched).length;
    await expect(page.locator('.hs-race').first().locator('.hs-verdict')).toHaveCount(live);
    await expect(page.locator('.hs-race-head small').first()).toContainText('start');
    // hästpoäng 0–100 för varje ej struken häst, högst för den med störst chans
    const pts = (await page.locator('.hs-race').first().locator('.hs-score b').allInnerTexts()).map(Number);
    expect(pts).toHaveLength(live);
    for (const x of pts) expect(x).toBeGreaterThanOrEqual(0), expect(x).toBeLessThanOrEqual(100);
    expect(pts[0]).toBe(Math.max(...pts));
    // galopp senaste 10 för varje ej struken häst: rutor nyast först, senaste markerad, "Galopp senast" när den galopperade
    const first = page.locator('.hs-race').first();
    await expect(first.locator('.hs-gal')).toHaveCount(live);
    const horses = state.analysis.races[0].horses.filter((h: any) => !h.scratched);
    for (let i = 0; i < horses.length; i++) {
      const list = horses[i].galopp10 ?? horses[i].last5 ?? [];
      const cell = first.locator('.hs-gal').nth(i);
      if (!list.length) continue;
      await expect(cell.locator('.hs-gal-box')).toHaveCount(Math.min(10, list.length));
      await expect(cell.locator('.hs-gal-box').first()).toHaveClass(/is-latest/);
      await expect(cell.locator('.hs-gal-box.is-latest')).toHaveCount(1);
      const g = list.filter((x: any) => x.g ?? x.galloped).length;
      await expect(cell.locator('.hs-gal-head b')).toHaveText(`${g} av ${list.length}`);
      await expect(cell.locator('.hs-gal-flag')).toHaveCount((list[0].g ?? list[0].galloped) ? 1 : 0);
    }
    // uppföljningen visas (tom eller med tabell)
    await expect(page.locator('.hs-follow h3')).toContainText('Uppföljning på riktigt');
    if (state.uppfoljning?.games) await expect(page.locator('.hs-follow tbody tr').first()).toBeVisible();
    // standard = storvinstsystemet (2026-10-11): förklaras i klartext, värdefokus gäller inte där
    await expect(page.locator('[data-mode="stor"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.hs-stor-text')).toContainText('Kort sagt:');
    await expect(page.locator('#hs-focus')).toHaveCount(0);
    // budgetraden: bara 500 kr som knapp, annars egen summa
    await expect(page.locator('.hs-system > .hs-budget [data-budget]')).toHaveCount(1);
    await expect(page.locator('.hs-system > .hs-budget [data-budget="500"]')).toHaveAttribute('aria-pressed', 'true');
    for (const b of [100, 1000]) {
      await setBudget(page, b);
      const txt = await page.locator('.hs-sys-sum:not(.hs-sys-top):not(.hs-sys-skrall)').innerText();
      const cost = Number(txt.match(/([\d\s]+)\s*kr/)![1].replace(/\s/g, ''));
      expect(cost).toBeLessThanOrEqual(b);
      // skrällraden: antal avdelningar med häst under 10 % streck, högst antalet avdelningar
      const sk = (await page.locator('.hs-sys-skrall').innerText()).match(/i (\d+) av (\d+) avdelningar/)!;
      expect(Number(sk[1])).toBeLessThanOrEqual(Number(sk[2]));
      // högsta rad visas och klarar 50 000 kr-golvet (eller så visas varning om att budgeten inte räcker)
      const top = await page.locator('.hs-sys-top').innerText();
      const topKr = Number(top.match(/ca ([\d\s]+)\s*kr/)![1].replace(/\s/g, ''));
      if (!(await page.locator('.hs-system .hs-msg.is-error').count())) expect(topKr).toBeGreaterThanOrEqual(50000);
    }
    // spärrvalet: 50 000 (alltid) som standard, 1 miljon går att välja
    await expect(page.locator('#hs-top')).toHaveValue('50000');
    await page.selectOption('#hs-top', '1000000');
    await expect(page.locator('.hs-sys-top')).toBeVisible();
    // värde förklaras i klartext, värdefokus beskrivs och värdehästar märks
    await expect(page.locator('.hs-value-explain')).toContainText('vinner oftare än folket tror');
    // träffsystemet: värdefokus Standard (spelformens bakkörda val) är förvalt och förklaras
    await page.click('[data-mode="rakt"]');
    await expect(page.locator('[data-mode="stor"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#hs-focus')).toHaveValue('standard');
    await expect(page.locator('.hs-focus-text')).toContainText('Standard:');
    await page.selectOption('#hs-focus', 'hog');
    await expect(page.locator('.hs-focus-text')).toContainText('Hög:');
    const valuePicks = await page.locator('.hs-sys-legs .hs-pick.is-value').count();
    expect(valuePicks).toBe(await page.locator('.hs-sys-legs .hs-pick-value').count());
    // alla tippade hästar visar hur streckade de är, spikar och garderingar
    const picks = page.locator('.hs-sys-legs .hs-pick');
    await expect(page.locator('.hs-sys-legs .hs-pick-streck')).toHaveCount(await picks.count());
    for (const t of await page.locator('.hs-sys-legs .hs-pick-streck').allTextContents()) expect(t).toMatch(/^\d+ %$/);
    // varje avdelning: spik märks, annars antal hästar
    for (const leg of await page.locator('.hs-sys-leg').all()) {
      const n = await leg.locator('.hs-pick').count();
      if (n === 1) await expect(leg.locator('.hs-spik')).toHaveCount(1);
      else await expect(leg.locator('.hs-sys-count')).toHaveText(`${n} hästar`);
      // hästarna står i nummerordning
      const nrs = (await leg.locator('.hs-pick-nr').allInnerTexts()).map(Number);
      expect(nrs).toEqual([...nrs].sort((x, y) => x - y));
    }
    await expect(page.locator('.hs-sys-key')).toContainText('andel av folket som streckat hästen');
    // galopprisk syns på varje tippad häst med starter: "G n/m" med risknivå, ram om galopp senast
    const gals = page.locator('.hs-sys-legs .hs-pick-gal');
    expect(await gals.count()).toBeGreaterThan(0);
    for (const g of await gals.all()) {
      const [, n, m] = ((await g.textContent()) || '').match(/^G (\d+)\/(\d+)$/) || [];
      expect(Number(m)).toBeGreaterThan(0);
      expect(Number(n)).toBeLessThanOrEqual(Number(m));
      await expect(g).toHaveClass(/is-(lag|medel|hog)/);
    }
    await expect(page.locator('.hs-sys-key')).toContainText('galopp senaste 10 starterna');
    // ATG: länken går till omgången, kupongmallen har en rad per avdelning
    await expect(page.locator('.hs-atg-actions a')).toHaveAttribute('href', 'https://www.atg.se/spel/' + state.analysis.id);
    const coupon = ((await page.locator('.hs-coupon').textContent()) || '').trim().split('\n');
    expect(coupon).toHaveLength(state.analysis.races.length);
    expect(coupon[0]).toMatch(/^Avd 1: \d+/);
    // ATG-fil för raka systemet: en kupong, en avdelning per lopp
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="atg-file"]')]);
    expect(dl.suggestedFilename()).toMatch(new RegExp('^' + state.analysis.id + '-\\d+-rader-[0-9a-f]{4}\\.xml$'));
    const xml = fs.readFileSync((await dl.path())!, 'utf8');
    // checksumman i filnamnet stämmer med filens innehåll (annars varnar ATG för checksummefel)
    const { crc16 } = await engine();
    expect(dl.suggestedFilename().slice(-8, -4)).toBe(crc16(xml));
    expect(xml.match(/Coupon couponid=/g)).toHaveLength(1);
    expect(xml.match(/<leg /g)).toHaveLength(state.analysis.races.length);
    // reducerat: filen innehåller exakt de rader som spelas
    await page.click('[data-mode="reducerat"]');
    await expect(page.locator('.hs-conds')).toBeVisible();
    await expect(page.locator('.hs-sys-sum:not(.hs-sys-top):not(.hs-sys-skrall)')).toContainText('klarar villkoren');
    await expect(page.locator('.hs-atg-steps')).toContainText('Välj fil');
    const played = Number((await page.locator('.hs-sys-sum:not(.hs-sys-top):not(.hs-sys-skrall) b').innerText()).match(/^([\d\s]+) rader/)![1].replace(/\s/g, ''));
    const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="atg-file"]')]);
    expect(dl2.suggestedFilename()).toContain('-' + played + '-rader-');
    expect(dl2.suggestedFilename().slice(-8, -4)).toBe(crc16(fs.readFileSync((await dl2.path())!, 'utf8')));
    // Skrällsystem-knappen: reducerat, utgång 16 ×, minst 3 skrällar; Reducerat system tar bort skrällkravet igen
    await page.click('[data-mode="skrall3"]');
    await expect(page.locator('[data-mode="skrall3"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#hs-expand')).toHaveValue('16');
    await expect(page.locator('[data-cond="minSkrall"]')).toHaveValue('3');
    // Skrällsystemet väljer minst 1 000 kr (200 kr gick minus alla bakkörda år) och varnar om man sänker
    await expect(page.locator('#hs-budget')).toHaveValue('1000');
    await expect(page.locator('.hs-skrall-budget')).toHaveCount(0);
    await setBudget(page, 200);
    await expect(page.locator('.hs-skrall-budget')).toContainText('gått minus');
    await setBudget(page, 1000);
    await expect(page.locator('.hs-skrall-budget')).toHaveCount(0);
    await page.click('[data-mode="reducerat"]');
    await expect(page.locator('[data-mode="skrall3"]')).toHaveAttribute('aria-pressed', 'false');
    // 50 000-systemet: utgång 16 ×, varje rad minst 50 000 kr, minst 2 000 kr, varnar om man sänker
    await page.click('[data-mode="rad50k"]');
    await expect(page.locator('[data-mode="rad50k"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-mode="skrall3"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-mode="reducerat"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#hs-expand')).toHaveValue('16');
    await expect(page.locator('[data-cond="minRowTop"]')).toHaveValue('50000');
    await expect(page.locator('[data-cond="minSkrall"]')).toHaveValue('');
    await expect(page.locator('#hs-budget')).toHaveValue('2000');
    await expect(page.locator('.hs-radtop-text')).toContainText('Kort sagt');
    await expect(page.locator('.hs-radtop-budget')).toHaveCount(0);
    await page.locator('.hs-system > .hs-budget [data-budget="500"]').click();
    await expect(page.locator('.hs-radtop-budget')).toContainText('gick minus');
    await page.click('[data-mode="skrall3"]');
    await expect(page.locator('[data-cond="minRowTop"]')).toHaveValue('');
    await expect(page.locator('[data-mode="rad50k"]')).toHaveAttribute('aria-pressed', 'false');
    await page.click('[data-mode="rad50k"]');
    await page.click('[data-mode="reducerat"]');
    await expect(page.locator('[data-cond="minRowTop"]')).toHaveValue('');
  });

  test('Spela som: rakt eller reducerat för varje system, priset står ovanför hästarna och stämmer med ATG-filen', async ({ page }) => {
    const state = await shownState(page);
    test.skip(!state.analysis || state.analysis.type === 'dd', 'Ingen sparad V-spelsanalys i data/hastar');
    await page.goto(base + '/hastar');
    const line = page.locator('.hs-play-line');
    await expect(line).toBeVisible({ timeout: 20_000 });
    const num = (t: string, re: RegExp) => Number(t.match(re)![1].replace(/\s/g, ''));
    for (const mode of ['stor', 'rakt', 'skrall3', 'rad50k'])
      for (const form of ['rakt', 'reducerat']) {
        await page.click(`[data-mode="${mode}"]`);
        await setBudget(page, 500);
        await page.click(`[data-form="${form}"]`);
        await expect(page.locator(`[data-form="${form}"]`)).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('[data-form][aria-pressed="true"]')).toHaveCount(1);
        if (form === 'reducerat' && mode !== 'stor' && !(await line.count())) continue; // inga rader klarar villkoren
        const txt = await line.innerText();
        const rows = num(txt, /spelar ([\d\s]+) rader/);
        expect(num(txt, /rader för ([\d\s]+)\s*kr/)).toBeLessThanOrEqual(500);
        const shown = (await Promise.all((await page.locator('.hs-sys-leg').all()).map((l) => l.locator('.hs-pick').count()))).reduce((x, n) => x * n, 1);
        if (form === 'rakt') {
          expect(rows).toBe(shown);
          await expect(line).toContainText('för hand');
          await expect(page.locator('.hs-conds')).toHaveCount(0);
        } else {
          expect(rows).toBeLessThanOrEqual(shown);
          await expect(line).toContainText('ATG-fil');
          // hela utgångssystemet ska inte gå att kopiera som om det vore kupongen
          await expect(page.locator('[data-act="copy-coupon"]')).toHaveCount(0);
        }
        if (await page.locator('[data-act="atg-file"]').count()) {
          const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="atg-file"]')]);
          expect(dl.suggestedFilename()).toContain(`-${rows}-rader-`);
        }
      }
  });

  test('bygg eget system: klickad häst blir din spik, flera hästar spelas exakt, Rensa tar bort', async ({ page }) => {
    const state = await shownState(page);
    test.skip(!state.analysis || state.analysis.type === 'dd', 'Ingen sparad V-spelsanalys i data/hastar');
    await page.goto(base + '/hastar');
    await expect(page.locator('.hs-egna')).toBeVisible({ timeout: 20_000 });
    await page.locator('.hs-egna > summary').click();
    await expect(page.locator('.hs-egna .hs-kort-inline')).toContainText('Kort sagt:');
    const [r1, r2] = state.analysis.races;
    const live = (r: any) => r.horses.filter((h: any) => !h.scratched && h.p != null).sort((x: any, y: any) => x.p - y.p);
    // lägst chans i avdelning 1 som egen spik – det skulle systemet aldrig välja själv
    const spik = live(r1)[0].nr;
    // varje klickbar häst visar bara streck (n %) och galopprisk (G n/m) som i systemvyn
    expect(await page.locator('.hs-egna-pick .hs-egna-streck').count()).toBeGreaterThan(0);
    for (const t of await page.locator('.hs-egna-pick .hs-egna-streck').allTextContents()) expect(t).toMatch(/^(\d+ %|–)$/);
    expect(await page.locator('.hs-egna-pick small:not(.hs-egna-streck)').count()).toBe(0);
    const ownGals = page.locator('.hs-egna-pick .hs-pick-gal');
    expect(await ownGals.count()).toBeGreaterThan(0);
    for (const t of await ownGals.allTextContents()) expect(t).toMatch(/^G \d+\/\d+$/);
    await expect(page.locator('.hs-egna-key')).toContainText('G = galopp senaste 10');
    await page.click(`[data-own-leg="${r1.leg}"][data-own-nr="${spik}"]`);
    await expect(page.locator('.hs-egna')).toHaveAttribute('open', '');
    const rad1 = page.locator(`#hs-rad-${r1.leg}`);
    await expect(rad1.locator('.hs-spik')).toHaveText('Din spik');
    await expect(rad1.locator('.hs-pick-nr')).toHaveText([String(spik)]);
    // två egna hästar i avdelning 2 spelas exakt
    const two = live(r2).slice(0, 2).map((h: any) => h.nr);
    for (const nr of two) await page.click(`[data-own-leg="${r2.leg}"][data-own-nr="${nr}"]`);
    const nrs = (await page.locator(`#hs-rad-${r2.leg} .hs-pick-nr`).allInnerTexts()).map(Number).sort((x, y) => x - y);
    expect(nrs).toEqual([...two].sort((x: number, y: number) => x - y));
    await expect(page.locator(`#hs-rad-${r2.leg} .hs-own-tag`)).toBeVisible();
    // systemet har fortfarande minst en spik och håller budgeten (500 kr förval)
    expect(await page.locator('.hs-sys-leg.is-spik').count()).toBeGreaterThanOrEqual(1);
    const txt = await page.locator('.hs-sys-sum:not(.hs-sys-top):not(.hs-sys-skrall)').innerText();
    expect(Number(txt.match(/([\d\s]+)\s*kr/)![1].replace(/\s/g, ''))).toBeLessThanOrEqual(500);
    // orörda avdelningar: systemets hästar är markerade i panelen och stämmer med systemraden
    const r3 = state.analysis.races[2];
    if (r3) {
      const auto = (await page.locator(`[data-own-row="${r3.leg}"] .hs-egna-pick.is-auto b`).allInnerTexts()).map(Number).sort((x, y) => x - y);
      const sysNrs = (await page.locator(`#hs-rad-${r3.leg} .hs-pick-nr`).allInnerTexts()).map(Number).sort((x, y) => x - y);
      expect(auto).toEqual(sysNrs);
      await expect(page.locator(`[data-own-row="${r3.leg}"] .hs-egna-state`)).toContainText('Auto');
    }
    // egna valda avdelningar behåller systemets förslag (streckad ram) och skriver ut det
    const recNrs = (await page.locator(`[data-own-row="${r2.leg}"] .hs-egna-pick.is-auto b`).allInnerTexts()).map(Number);
    expect(recNrs.length).toBeGreaterThanOrEqual(1);
    await expect(page.locator(`[data-own-row="${r2.leg}"] .hs-egna-rec`)).toHaveText(`Förslag: ${[...recNrs].sort((x, y) => x - y).join(', ')}`);
    await expect(page.locator(`[data-own-row="${r1.leg}"] .hs-egna-pick.is-auto`).first()).toBeVisible();
    await expect(page.locator(`[data-own-row="${r2.leg}"] .hs-egna-state`)).toContainText('Dina 2');
    // egen summa i panelen styr systemet och budgetraden
    await expect(page.locator('.hs-egna-sum')).toContainText('av 500 kr');
    await page.fill('#hs-own-budget', '1500');
    await page.press('#hs-own-budget', 'Tab');
    await expect(page.locator('.hs-egna-sum')).toContainText('av 1 500 kr');
    await expect(page.locator('#hs-budget')).toHaveValue('1500');
    await expect(page.locator('.hs-egna')).toHaveAttribute('open', '');
    const sumTxt = await page.locator('.hs-egna-sum b').innerText();
    expect(Number(sumTxt.match(/([\d\s]+)\s*kr/)![1].replace(/\s/g, ''))).toBeLessThanOrEqual(1500);
    await page.locator('.hs-egna [data-budget="500"]').click();
    await expect(page.locator('#hs-own-budget')).toHaveValue('500');
    // klick igen tar bort valet, Rensa tar bort allt
    await page.click(`[data-own-leg="${r1.leg}"][data-own-nr="${spik}"]`);
    await expect(rad1).not.toHaveClass(/is-own/);
    await page.click('[data-act="own-clear"]');
    await expect(page.locator('.hs-sys-leg.is-own')).toHaveCount(0);
  });

  test('bygg eget system: Skapa system efter minst ett val ger rakt system med ATG-fil och länkar, även när reducerat är valt', async ({ page }) => {
    const state = await shownState(page);
    test.skip(!state.analysis || state.analysis.type === 'dd', 'Ingen sparad V-spelsanalys i data/hastar');
    await page.goto(base + '/hastar');
    await expect(page.locator('.hs-egna')).toBeVisible({ timeout: 20_000 });
    await page.click('[data-mode="reducerat"]');
    await page.locator('.hs-egna > summary').click();
    // ingen knapp innan något är valt
    await expect(page.locator('[data-act="own-build"]')).toHaveCount(0);
    // rubriken säger i klartext vad läget är
    await expect(page.locator('.hs-egna-status')).toHaveText('Inga egna val än');
    await expect(page.locator('.hs-egna-sub')).toContainText('systemet fyller resten');
    const r1 = state.analysis.races[0];
    const nr = r1.horses.filter((h: any) => !h.scratched && h.p != null)[0].nr;
    await page.click(`[data-own-leg="${r1.leg}"][data-own-nr="${nr}"]`);
    await expect(page.locator('.hs-egna-result')).toHaveCount(0);
    await expect(page.locator('.hs-egna-status')).toContainText(`Du har valt i 1 av ${state.analysis.races.length} avdelningar`);
    await page.click('[data-act="own-build"]');
    await expect(page.locator('.hs-egna-status')).toContainText('Klart ·');
    const res = page.locator('.hs-egna-result');
    await expect(res).toBeVisible();
    await expect(res).toContainText('rakt system, en kupong');
    // kupongen: en rad per avdelning, din spik i avdelning 1
    const lines = ((await res.locator('.hs-egna-coupon').textContent()) || '').trim().split('\n');
    expect(lines).toHaveLength(state.analysis.races.length);
    expect(lines[0]).toBe(`Avd ${r1.leg}: ${nr} (spik)`);
    const cost = Number((await res.locator('.hs-sys-sum b').innerText()).match(/([\d\s]+)\s*kr/)![1].replace(/\s/g, ''));
    expect(cost).toBeLessThanOrEqual(500);
    // länkar till ATG: omgången och filinlämningen
    await expect(res.locator(`a[href="https://www.atg.se/spel/${state.analysis.id}"]`)).toBeVisible();
    await expect(res.locator('a[href="https://www.atg.se/spel/reducerat"]').first()).toBeVisible();
    // filen: en kupong, samma rader som kupongen
    const [dl] = await Promise.all([page.waitForEvent('download'), res.locator('[data-act="own-atg-file"]').click()]);
    const xml = fs.readFileSync((await dl.path())!, 'utf8');
    expect(xml.match(/Coupon couponid=/g)).toHaveLength(1);
    expect(xml.match(/<leg /g)).toHaveLength(state.analysis.races.length);
    const rows = lines.reduce((a, l) => a * l.split(':')[1].replace('(spik)', '').trim().split(/\s+/).length, 1);
    expect(dl.suggestedFilename()).toContain('-' + rows + '-rader-');
    const { crc16 } = await engine();
    expect(dl.suggestedFilename().slice(-8, -4)).toBe(crc16(xml));
    // Rensa tar bort systemet och knappen
    await page.click('[data-act="own-clear"]');
    await expect(page.locator('.hs-egna-result')).toHaveCount(0);
    await expect(page.locator('[data-act="own-build"]')).toHaveCount(0);
  });

  test('mobil: ingen sidscroll i sidled', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/hastar');
    await expect(page.locator('#hastar-view h2')).toBeVisible();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});

// ---------- Säsongsbakkörning (scripts/lib/hast-sasong.mjs) ----------
const sasong = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'hast-sasong.mjs')).href);

test.describe('hast-sasong: rättning mot ATG:s utdelning', () => {
  test('rakt system: rader per antal rätt = uppräkning rad för rad', async () => {
    const { rowsByCorrect, rowsByCorrectList } = await sasong();
    const sys = [[1, 2], [3], [4, 5, 6]];
    const winners = [[2], [7], [4, 5]]; // dött lopp i avd 3
    const rows: number[][] = [];
    for (const a of sys[0]) for (const b of sys[1]) for (const c of sys[2]) rows.push([a, b, c]);
    expect(rowsByCorrect(sys, winners)).toEqual(rowsByCorrectList(rows, winners));
    expect(rowsByCorrect(sys, winners)).toEqual([1, 3, 2, 0]);
    expect(sum(rowsByCorrect(sys, winners))).toBe(6);
  });

  test('utdelning i öre per rad, jackpott ger 0 kr, insats = rader × radpris', async () => {
    const { settle } = await sasong();
    const payouts = { '6': { systems: 1, jackpot: true }, '7': { systems: 10, payout: 2100 }, '8': { systems: 2, payout: 96400 } };
    const counts = [0, 0, 0, 0, 0, 0, 5, 3, 1]; // 9 rader
    const s = settle(counts, payouts, 0.25);
    expect(s.cost).toBe(2.25);
    expect(s.win).toBe(3 * 21 + 964);
    expect(s.net).toBeCloseTo(s.win - 2.25, 5);
    expect(s.best).toBe(8);
    expect(s.wins['6']).toBeUndefined();
    expect(s.wins['8']).toEqual({ rows: 1, kr: 964 });
  });

  test('vinnare per avdelning och avgjord omgång', async () => {
    const { legWinners, isSettled } = await sasong();
    const g = { payouts: { '2': { payout: 100 } }, races: [
      { starts: [{ nr: 1, result: { place: 1 } }, { nr: 2, result: { place: 1 } }, { nr: 3, result: { place: 3 } }] },
      { starts: [{ nr: 4, result: { place: 2 } }, { nr: 5, result: { place: '1' } }] },
    ] };
    expect(legWinners(g)).toEqual([[1, 2], [5]]);
    expect(isSettled(g)).toBe(true);
    expect(isSettled({ ...g, payouts: null })).toBe(false);
    expect(isSettled({ ...g, races: [{ starts: [{ nr: 1, result: null }] }] })).toBe(false);
  });

  test('summering: ROI, största vinst och största nedgång', async () => {
    const { summarize } = await sasong();
    const s = summarize([
      { id: 'a', legs: 8, cost: 100, win: 0, best: 5 },
      { id: 'b', legs: 8, cost: 100, win: 0, best: 6 },
      { id: 'c', legs: 8, cost: 100, win: 500, best: 8 },
    ]);
    expect(s).toMatchObject({ games: 3, cost: 300, win: 500, net: 200, hitGames: 1, allRight: 1, maxDrawdown: 200 });
    expect(s.roi).toBeCloseTo(0.667, 3);
    expect(s.biggest).toEqual({ id: 'c', win: 500 });
  });
});

// ---------- Inlärd modell (scripts/lib/trav-features.mjs) ----------
const features = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'trav-features.mjs')).href);

// Påhittat normaliserat lopp: n hästar, vinnare = winner, streck/odds per häst
function normRace(id: string, date: string, n: number, winner: number, o: any = {}) {
  return {
    id, number: 1, distance: 2140, startMethod: 'auto', startTime: `${date}T18:00:00`, track: 'Solvalla', winTurnover: 1000000,
    starts: Array.from({ length: n }, (_, i) => ({
      nr: i + 1, post: i + 1, distance: 2140, scratched: false, horse: `H${id}-${i + 1}`, age: 5, sex: 'gelding',
      driverId: 100 + i, driverYear: { starts: 50, wins: 5 }, trainerYear: { starts: 50, wins: 5 },
      shoes: { front: !(o.barfota?.includes(i + 1)), back: !(o.barfota?.includes(i + 1)), changed: false },
      sulky: { text: 'Vanlig', changed: false }, odds: o.odds?.[i] ?? 10, streck: o.streck?.[i] ?? 1 / n,
      result: { place: i + 1 === winner ? 1 : 5 },
      records: [{ date: '2026-01-01', place: 3, km: 75, odds: 8, track: 'Solvalla', startMethod: 'auto', distance: 2140, post: 2, driverId: 100 + i }],
    })),
  };
}

test.describe('säsongsbakkörning: fältet per avdelning', () => {
  test('runBacktest sparar [nr, chans, streck, rank] per ej struken häst och avdelning', async () => {
    const { runBacktest } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'hastar-sasong.mjs')).href);
    const r1 = { ...normRace('2026-01-03_1_1', '2026-01-03', 6, 2, { streck: [0.4, 0.2, 0.15, 0.1, 0.1, 0.05] }), leg: 1 };
    const r2 = { ...normRace('2026-01-03_1_2', '2026-01-03', 5, 5), leg: 2, number: 2 };
    r2.starts[0].scratched = true;
    const game = { id: 'V85_2026-01-03_1_5', type: 'V85', date: '2026-01-03', track: 'Solvalla', payouts: {}, races: [r1, r2] };
    const out = runBacktest([game], { budgets: [100], variants: ['rakt'], alpha: 0 });
    const field = out.games[0].field;
    expect(field.map((f: any[]) => f.map((h) => h[0]))).toEqual([[1, 2, 3, 4, 5, 6], [2, 3, 4, 5]]);
    for (const f of field) {
      expect(sum(f.map((h: any[]) => h[1]))).toBeCloseTo(1, 2);
      for (const h of f) expect(['A', 'B', 'C', 'D']).toContain(h[3]);
    }
    expect(field[0][0][2]).toBeCloseTo(0.4, 2);
  });
});

test.describe('loppets förstapris', () => {
  test('parsePrize läser förstapriset ur ATG:s pristext', async () => {
    const { parsePrize } = await model();
    expect(parsePrize('Pris: 150.000-75.000-40.000 kr (8 prisplacerade). Lägst 2.500 kr')).toBe(150000);
    expect(parsePrize('Pris: 1.000.000-500.000 kr')).toBe(1000000);
    // utländska lopp: ingen "Pris:", valuta sist (räknas om till ungefär kr)
    expect(parsePrize('18.000-9.000-6.000-4.500-3.500-(3.000) NOK')).toBe(18000);
    expect(parsePrize('7500-5000-3500-2500-2000 DKK')).toBe(11250);
    expect(parsePrize('10.000-5.000 EUR')).toBe(115000);
    for (const t of [null, '', 'Inget pris', 'Pris: -']) expect(parsePrize(t)).toBeNull();
  });

  test('normalizeGame sparar förstapriset; komplettering fyller bara i lopp som saknar det', async () => {
    const { normalizeGame } = await model();
    const { addPrizes } = await sasong();
    const g = normalizeGame({ id: 'V85_2026-01-03_1_5', type: 'V85', races: [{ id: 'R1', date: '2026-01-03', number: 1, prize: 'Pris: 200.000-100.000 kr', starts: [] }] }, {});
    expect(g.races[0].firstPrize).toBe(200000);
    const old = { races: [{ id: 'R1' }, { id: 'R2', firstPrize: 5 }, { id: 'R3' }] };
    addPrizes(old, { races: [{ id: 'R1', prize: 'Pris: 80.000-40.000 kr' }, { id: 'R2', prize: 'Pris: 1.000 kr' }, { id: 'R3', prize: 'okänd' }] });
    expect(old.races.map((r: any) => r.firstPrize)).toEqual([80000, 5, null]);
  });

  test('avel, hemmabanor, rekord per distans, banunderlag och resultat sparas; komplettering fyller i gamla omgångar', async () => {
    const { normalizeGame } = await model();
    const { addExtras, lacksExtras } = await sasong();
    const st: any = start(1, { place: 1 });
    st.horse.id = 77;
    st.horse.pedigree = { father: { name: 'Far' }, mother: { name: 'Mor' }, grandfather: { name: 'Morfar' } };
    st.horse.homeTrack = { name: 'Boden' };
    st.horse.trainer.id = 9;
    st.horse.trainer.homeTrack = { name: 'Umåker' };
    st.driver.homeTrack = { name: 'Solvalla' };
    st.horse.statistics.life.records = [{ startMethod: 'auto', distance: 'medium', time: { minutes: 1, seconds: 12, tenths: 5 }, year: '2026' }];
    st.horse.statistics.lastFiveStarts = { averageOdds: 930 };
    st.result = { place: 1, finishOrder: 1, kmTime: { minutes: 1, seconds: 13, tenths: 0 }, finalOdds: 2.25, prizeMoney: 125000 };
    const r: any = race(1, [st]);
    r.track.condition = 'light';
    r.result = { victoryMargin: 'nos' };
    r.terms = ['3-åriga ston', '2140 m'];
    const g = normalizeGame({ id: 'V85_2026-10-03_5_1', type: 'V85', races: [r] });
    const s = g.races[0].starts[0];
    expect(s).toMatchObject({ horseId: 77, father: 'Far', grandfather: 'Morfar', horseHome: 'Boden', trainerId: 9, trainerHome: 'Umåker', driverHome: 'Solvalla', avgOdds5: 9.3 });
    expect(s.lifeRecords).toEqual([{ method: 'auto', dist: 'medium', km: 72.5, year: 2026 }]);
    expect(s.result).toMatchObject({ place: 1, km: 73, finalOdds: 2.25, prizeMoney: 125000 });
    expect(g.races[0]).toMatchObject({ condition: 'light', margin: 'nos', terms: '3-åriga ston 2140 m' });
    expect(lacksExtras(g)).toBe(false);
    // gammal sparad omgång utan fälten: kompletteras från spel-svaret, placeringen behålls
    const old: any = { races: [{ id: r.id, starts: [{ nr: 1, result: { place: 1 } }] }] };
    expect(lacksExtras(old)).toBe(true);
    addExtras(old, { races: [r] });
    expect(old.races[0]).toMatchObject({ condition: 'light', margin: 'nos' });
    expect(old.races[0].starts[0]).toMatchObject({ father: 'Far', horseHome: 'Boden', result: { place: 1, km: 73 } });
    expect(lacksExtras(old)).toBe(false);
  });

  test('streckSnapshot: streck, vinnarodds och platsodds per lopp och häst, strukna utanför', async () => {
    const { streckSnapshot } = await model();
    const g: any = { id: 'V85_2026-10-03_5_1', type: 'V85', pools: { V85: { turnover: 500000000 } }, races: [race(1, [start(1, { streck: 4520, odds: 250 }), start(2, { streck: 300 }), start(3, { scratched: true, streck: 0 })])] };
    g.races[0].starts[0].pools.plats = { minOdds: 120, maxOdds: 140 };
    g.races[0].starts[0].pools.V85.trend = 0.0125;
    const snap = streckSnapshot(g, '2026-10-03T08:00:00Z');
    expect(snap.at).toBe('2026-10-03T08:00:00Z');
    expect(snap.turnover).toBe(5000000);
    expect(snap.races['2026-10-03_5_1']).toEqual({ 1: [0.452, 2.5, 1.2, 0.0125], 2: [0.03, null, null, null] });
  });

});

test.describe('hast-lopp: fältets resultat i tidigare lopp', () => {
  const lopp = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'hast-lopp.mjs')).href);
  const km = (s: number, t = 0) => ({ minutes: 1, seconds: s, tenths: t });
  const atgRace: any = {
    id: '2026-09-16_7_7', date: '2026-09-16', distance: 1640, startMethod: 'auto', track: { name: 'Jägersro' },
    starts: [
      { number: 1, horse: { id: 11, name: 'Etta' }, result: { place: 1, finishOrder: 1, kmTime: km(10, 9), finalOdds: 5.29 } },
      { number: 2, horse: { id: 12, name: 'Tvåa' }, result: { place: 2, finishOrder: 2, kmTime: km(11, 0), finalOdds: 3.09 } },
      { number: 3, horse: { id: 13, name: 'Galopp' }, result: { place: 0, finishOrder: 6, kmTime: km(14, 0), galloped: true, finalOdds: 9 } },
      { number: 4, horse: { id: 14, name: 'Diskad' }, result: { finishOrder: 41, kmTime: { code: 'u' }, galloped: true, disqualified: true, finalOdds: 20 } },
      { number: 5, horse: { id: 15, name: 'Struken' }, result: { finishOrder: 55, finalOdds: 0 } },
    ],
  };

  test('compactRace + fieldInfo: meter efter vinnaren, vinnaren minus avståndet till tvåan, strukna utanför', async () => {
    const { compactRace, fieldInfo } = await lopp();
    const c = compactRace(atgRace);
    expect(c.starts.length).toBe(4);
    // 0,1 s/km × 1 640 m / 70,9 s/km ≈ 2,3 m
    expect(fieldInfo(c, 12, null)).toMatchObject({ efter: 2.3, falt: 4, galopp: 0 });
    expect(fieldInfo(c, 11, null)!.efter).toBe(-2.3);
    expect(fieldInfo(c, 13, null)!.galopp).toBe(1);
    expect(fieldInfo(c, 14, null)).toMatchObject({ efter: null, motFalt: null, galopp: 1 });
    expect(fieldInfo(c, null, 'Tvåa (SE)')!.efter).toBe(2.3);
    expect(fieldInfo(c, 99, 'Okänd')).toBeNull();
  });

  test('attachFieldInfo: datum + bana hittar loppet utan lopp-id, lopp-id går före', async () => {
    const { compactRace, indexRaces, attachFieldInfo } = await lopp();
    const c = compactRace(atgRace);
    const game: any = { races: [{ starts: [{ horseId: 12, horse: 'Tvåa', records: [{ date: '2026-09-16', track: 'Jägersro' }, { date: '2026-08-01', track: 'Åby' }] }] }] };
    expect(attachFieldInfo([game], indexRaces([c]))).toBe(1);
    expect(game.races[0].starts[0].records[0]).toMatchObject({ efter: 2.3, falt: 4 });
    expect(game.races[0].starts[0].records[1].efter).toBeUndefined();
    const live: any = { races: [{ starts: [{ horseId: 11, horse: 'Etta', records: [{ date: '2026-09-16', track: 'Annan', raceId: c.id }] }] }] };
    expect(attachFieldInfo([live], new Map(), { byId: new Map([[c.id, c]]) })).toBe(1);
    expect(live.races[0].starts[0].records[0].efter).toBe(-2.3);
  });
});

test.describe('trav-features: inlärning', () => {
  test('z inom loppet: snitt 0, saknat = 0, konstant = 0', async () => {
    const { zScores } = await features();
    const z = zScores([1, 2, 3, null]);
    expect(z[3]).toBe(0);
    expect(z[0] + z[1] + z[2]).toBeCloseTo(0, 9);
    expect(zScores([4, 4, 4])).toEqual([0, 0, 0]);
  });

  test('kuskform räknar bara starter före loppdagen (inget facit)', async () => {
    const { driverIndex } = await features();
    const g = { races: [{ starts: [{ horse: 'A', records: [
      { date: '2026-03-01', place: 1, driverId: 7 }, { date: '2026-02-01', place: 4, driverId: 7 }, { date: '2026-04-01', place: 1, driverId: 7 },
    ] }] }] };
    const f = driverIndex([g]);
    expect(f(7, '2026-03-15')).toEqual({ starts: 2, wins: 1 });
    expect(f(7, '2026-03-01')).toEqual({ starts: 1, wins: 0 });
    expect(f(8, '2026-03-01')).toBeNull();
  });

  test('fitLogit hittar en verklig effekt: barfota vinner oftare än marknaden tror', async () => {
    const { buildRows, fitLogit, evaluate } = await features();
    const { postTable } = await model();
    // 400 lopp, 8 hästar, lika marknad; barfota (nr 1–2) vinner varannan gång
    const games = Array.from({ length: 400 }, (_, k) => ({ id: `G${k}`, type: 'V64', races: [
      normRace(`R${k}`, '2026-05-01', 8, k % 2 === 0 ? 1 + (k % 4 === 0 ? 0 : 1) : 3 + (k % 6), { barfota: [1, 2] }),
    ] }));
    const rows = buildRows(games, { postTable });
    expect(rows).toHaveLength(400);
    const b = fitLogit(rows, ['barfota'], { lambda: 1, iters: 300 });
    expect(b.barfota).toBeGreaterThan(0.3);
    const m = fitLogit(rows, [], {});
    expect(evaluate(rows, b, ['barfota']).logLoss).toBeLessThan(evaluate(rows, m, []).logLoss);
  });

  test('skobyte räknas mot förra starten: barfota runt om → skor bak = skor PÅ, inte av', async () => {
    const { shoeChange, rawFeatures } = await features();
    const bare = { front: false, back: false };
    const shod = { front: true, back: true };
    // Readly Brodde, V85 Boden 2026-10-03: barfota runt om senast, skor bak i dag
    expect(shoeChange({ front: false, back: true, changed: true }, bare)).toEqual({ av: 0, pa: 1 });
    // skor runt om senast, barfota bak i dag = skor av
    expect(shoeChange({ front: true, back: false, changed: true }, shod)).toEqual({ av: 1, pa: 0 });
    expect(shoeChange({ front: false, back: false, changed: true }, shod)).toEqual({ av: 1, pa: 0 });
    // av fram och på bak samtidigt = varken eller
    expect(shoeChange({ front: false, back: true, changed: true }, { front: true, back: false })).toEqual({ av: 0, pa: 0 });
    // inget byte, eller okänd sko i dag
    expect(shoeChange({ front: false, back: true, changed: false }, bare)).toEqual({ av: 0, pa: 0 });
    expect(shoeChange({ front: null, back: true, changed: true }, bare)).toEqual({ av: 0, pa: 0 });
    // utan förra startens skor: bara säkra fall
    expect(shoeChange({ front: false, back: false, changed: true }, null)).toEqual({ av: 1, pa: 0 });
    expect(shoeChange({ front: true, back: true, changed: true }, { front: null, back: null })).toEqual({ av: 0, pa: 1 });
    expect(shoeChange({ front: false, back: true, changed: true }, null)).toEqual({ av: 0, pa: 0 });
    // rawFeatures använder senaste ej strukna starten
    const race = { startTime: '2026-10-03T15:00:00', distance: 2140, startMethod: 'auto' };
    const h = { shoes: { front: false, back: true, changed: true }, records: [
      { date: '2026-09-20', scratched: true, shoes: shod },
      { date: '2026-09-06', place: 1, km: 72.7, shoes: bare },
    ] };
    const f = rawFeatures(race, h, {});
    expect(f.skorPa).toBe(1);
    expect(f.skorAv).toBe(0);
  });

  test('kommentaren säger skor på/av när riktningen är känd', async () => {
    const { analyzeRace } = await model();
    const race = normRace('K', '2026-05-01', 3, 1);
    race.starts[0].shoes = { front: false, back: true, changed: true };
    (race.starts[0].records[0] as any).shoes = { front: false, back: false };
    race.starts[1].shoes = { front: true, back: false, changed: true };
    (race.starts[1].records[0] as any).shoes = { front: true, back: true };
    race.starts[2].shoes = { front: false, back: true, changed: true };
    const a = analyzeRace(race, {}, { learned: false });
    const c = (nr: number) => a.horses.find((h: any) => h.nr === nr).comments;
    expect(c(1)).toContain('Skor på (ändrat)');
    expect(c(2)).toContain('Skor av (ändrat)');
    expect(c(3)).toContain('Skoändring');
  });

  test('samma lopp i två spel (V86 + V64) räknas en gång', async () => {
    const { buildRows } = await features();
    const { postTable } = await model();
    const r = normRace('X', '2026-05-01', 6, 2);
    const rows = buildRows([{ id: 'A', type: 'V86', races: [r] }, { id: 'B', type: 'V64', races: [r] }], { postTable });
    expect(rows).toHaveLength(1);
  });

  test('analyzeRace med inlärda vikter: chanser summerar till 1, marknad 1 + 0 vikter = marknaden', async () => {
    const { analyzeRace } = await model();
    const { FEATURE_KEYS } = await features();
    const race = normRace('Y', '2026-05-01', 4, 1, { odds: [2, 4, 8, 16], streck: [0.5, 0.25, 0.15, 0.1] });
    const zero = { market: 1, weights: Object.fromEntries(FEATURE_KEYS.map((k: string) => [k, 0])) };
    const a = analyzeRace(race, {}, { learned: zero });
    const ps = a.horses.map((h: any) => h.p);
    expect(sum(ps)).toBeCloseTo(1, 2);
    // ren marknad: favoriten (nr 1) högst, ordningen följer oddsen
    expect(a.horses.map((h: any) => h.nr)).toEqual([1, 2, 3, 4]);
    // positiv barfotavikt flyttar chans till barfotahästen
    const bf = normRace('Z', '2026-05-01', 4, 1, { odds: [4, 4, 4, 4], streck: [0.25, 0.25, 0.25, 0.25], barfota: [3] });
    const w = { market: 1, weights: { ...zero.weights, barfota: 0.5 } };
    const b = analyzeRace(bf, {}, { learned: w });
    expect(b.horses[0].nr).toBe(3);
    // learned: false = gamla handsatta vikter
    expect(analyzeRace(bf, {}, { learned: false }).horses.find((h: any) => h.nr === 3).p).toBeCloseTo(0.25, 1);
  });
});

test('inlärd modell: marknaden = streck när det finns, inga faktorer från slutodds', async () => {
  const { raceRow, FEATURE_KEYS } = await features();
  expect(FEATURE_KEYS).not.toContain('oddsMotStreck');
  // Odds säger nr 4 favorit, strecket säger nr 1 – lq ska följa strecket
  const race = normRace('S', '2026-05-01', 4, 1, { odds: [16, 8, 4, 1.5], streck: [0.5, 0.25, 0.15, 0.1] });
  const row = raceRow(race, {});
  expect(row.lq[0]).toBeCloseTo(Math.log(0.5), 5);
  expect(row.lq[3]).toBeCloseTo(Math.log(0.1), 5);
  // Utan streck (t.ex. Dagens Dubbel): vinnaroddsen
  const dd = normRace('D', '2026-05-01', 3, 1, { odds: [2, 4, 4], streck: [0, 0, 0] });
  const r2 = raceRow(dd, {});
  expect(r2.lq[0]).toBeGreaterThan(r2.lq[1]);
  // Sparade vikter använder bara kända faktorer
  const { LEARNED } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'trav-weights.mjs')).href);
  if (LEARNED) for (const k of Object.keys(LEARNED.weights)) expect(FEATURE_KEYS).toContain(k);
});

test('ren data borttagen 2026-10-14: sparade vikter har marknaden, chansen följer strecket', async () => {
  const { LEARNED } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'trav-weights.mjs')).href);
  const { MARKET_KEYS, DATA_KEYS } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'trav-features.mjs')).href);
  for (const k of MARKET_KEYS) expect(DATA_KEYS).not.toContain(k);
  expect(LEARNED.mode ?? 'marknad').toBe('marknad');
  expect(LEARNED.market).toBeGreaterThan(0);
  // Samma lopp med omvända streck och odds: hästen som blir storfavorit får högre chans
  const { analyzeRace } = await model();
  const a = normRace('S', '2026-05-01', 4, 1, { odds: [16, 8, 4, 1.5], streck: [0.05, 0.1, 0.15, 0.7] });
  const b = normRace('S', '2026-05-01', 4, 1, { odds: [1.5, 4, 8, 16], streck: [0.7, 0.15, 0.1, 0.05] });
  const pa = analyzeRace(a, {}).horses, pb = analyzeRace(b, {}).horses;
  expect(pa.find((x: any) => x.nr === 4).p).toBeGreaterThan(pb.find((x: any) => x.nr === 4).p);
});

test('långdistansrekord (2600 m+): bara i långa lopp, samma startmetod, nytt rekord = i år eller förra året', async () => {
  const { rawFeatures, raceRow, FEATURE_KEYS } = await features();
  expect(FEATURE_KEYS).toEqual(expect.arrayContaining(['langRekord', 'langRekordNy']));
  const recs = [
    [{ method: 'volte', dist: 'long', km: 74.0, year: 2026 }, { method: 'auto', dist: 'long', km: 72.0, year: 2025 }],
    [{ method: 'volte', dist: 'long', km: 76.5, year: 2022 }],
    [{ method: 'auto', dist: 'medium', km: 71.0, year: 2026 }],
  ];
  const race = normRace('L', '2026-05-01', 3, 1);
  race.distance = 2640;
  race.startMethod = 'volte';
  race.starts.forEach((s: any, i: number) => { s.distance = 2640; s.lifeRecords = recs[i]; });
  const f = race.starts.map((s: any) => rawFeatures(race, s, {}));
  expect(f[0].langRekord).toBe(-74.0); // voltrekordet, inte autostartsrekordet
  expect(f[0].langRekordNy).toBe(1);
  expect(f[1].langRekordNy).toBe(0); // satt 2022
  expect(f[2].langRekord).toBeNull(); // bara medeldistansrekord
  const row = raceRow(race, {});
  expect(row.X.langRekord[0]).toBeGreaterThan(row.X.langRekord[1]);
  // Medeldistans: faktorn påverkar inte
  const kort = normRace('K', '2026-05-01', 3, 1);
  kort.starts.forEach((s: any, i: number) => { s.lifeRecords = recs[i]; });
  expect(rawFeatures(kort, kort.starts[0], {}).langRekord).toBeNull();
  expect(raceRow(kort, {}).X.langRekord).toEqual([0, 0, 0]);
});

test('galopp10: de 10 senaste ej strukna starterna nyast först, galopp och disk markerade', async () => {
  const { galopp10, analyzeRace } = await model();
  const recs = Array.from({ length: 13 }, (_, i) => ({ date: `2026-09-${String(28 - i).padStart(2, '0')}`, track: 'Solvalla', distance: 2140, startMethod: 'auto', place: i % 4 === 0 ? 0 : 2, galloped: i % 4 === 0, disqualified: i === 4, scratched: i === 1 }));
  const g = galopp10(recs);
  expect(g).toHaveLength(10);
  expect(g[0]).toEqual({ date: '2026-09-28', track: 'Solvalla', dist: 2140, method: 'auto', place: 0, g: true, d: false });
  expect(g.map((x: any) => x.date)).not.toContain('2026-09-27'); // struken räknas inte
  expect(g.find((x: any) => x.date === '2026-09-24')).toMatchObject({ g: true, d: true });
  expect(galopp10([])).toEqual([]);
  // analyzeRace skickar med galopp10 per häst
  const race = normRace('G', '2026-10-10', 3, 1);
  race.starts[0].records = recs;
  const h = analyzeRace(race, {}).horses.find((x: any) => x.nr === 1);
  expect(h.galopp10).toHaveLength(10);
  expect(h.galopp10[0].g).toBe(true);
});

test('distans, galopp och kusk+häst: samma distansklass, hela karriären, bara starter med dagens kusk', async () => {
  const { rawFeatures, FEATURE_KEYS } = await features();
  expect(FEATURE_KEYS).toEqual(expect.arrayContaining(['distVana', 'distSeger', 'distGalopp', 'galoppLiv', 'kuskHast', 'kuskHastStark', 'distKm']));
  const race = normRace('D', '2026-10-10', 3, 1);
  race.distance = 3140;
  race.startMethod = 'volte';
  const rec = (distance: number, place: number, driverId: number, galloped = false) => ({ date: '2026-09-01', place, km: 74, galloped, track: 'Solvalla', startMethod: 'volte', distance, driverId });
  // Aldrig gått 3000 m+ och galopperar ofta (som Mister Malabar)
  race.starts[0].driverId = 1;
  race.starts[0].records = [rec(2640, 1, 1), rec(2140, 0, 2, true), rec(2140, 1, 3), rec(2140, 0, 3, true)];
  // Långdistansspecialist, vann med dagens kusk (som Monsieur Chocolat)
  race.starts[1].driverId = 5;
  race.starts[1].records = [rec(3180, 1, 4), rec(3160, 5, 6), rec(3674, 1, 5), rec(2660, 6, 6), { ...rec(3180, 1, 4), scratched: true }];
  race.starts[2].driverId = null;
  race.starts[2].records = [];
  const f = race.starts.map((s: any) => rawFeatures(race, s, {}));
  expect(f[0].distVana).toBe(0);
  expect(f[0].distSeger).toBeCloseTo(0.5 / 5, 6);
  expect(f[1].distVana).toBeCloseTo(Math.log(4), 6); // 3 starter 3000 m+, strukna räknas inte
  expect(f[1].distSeger).toBeCloseTo((2 + 0.5) / 8, 6);
  expect(f[1].distGalopp).toBeCloseTo(0.5 / 8, 6);
  expect(f[0].galoppLiv).toBeCloseTo(2.5 / 9, 6);
  expect(f[0].galoppLiv).toBeGreaterThan(f[1].galoppLiv);
  expect(f[0].kuskHast).toBeCloseTo((1 + 0.3) / 4, 6);
  expect(f[1].kuskHast).toBeCloseTo((1 + 0.3) / 4, 6);
  expect(f[2].kuskHast).toBeNull();
  // Stark kusk+häst: minst 3 starter och minst hälften vunna
  expect(f[0].kuskHastStark).toBe(0); // 1 start med kusken
  expect(f[1].kuskHastStark).toBe(0); // 1 av 1 räcker inte
  expect(f[2].kuskHastStark).toBeNull();
  const stark = normRace('S', '2026-10-10', 3, 1);
  stark.starts[0].driverId = 9;
  stark.starts[0].records = [rec(2140, 1, 9), rec(2140, 1, 9), rec(2140, 5, 9), rec(2140, 1, 2)];
  stark.starts[1].driverId = 9;
  stark.starts[1].records = [rec(2140, 1, 9), rec(2140, 4, 9), rec(2140, 5, 9)];
  expect(rawFeatures(stark, stark.starts[0], {}).kuskHastStark).toBe(1); // 2 av 3
  expect(rawFeatures(stark, stark.starts[1], {}).kuskHastStark).toBe(0); // 1 av 3
  // Bästa km på distansen: samma distansklass och startmetod, utan galopp, 3 senaste
  expect(f[1].distKm).toBe(-74); // voltstarter 3000 m+
  expect(f[0].distKm).toBeNull(); // aldrig gått distansen
  const km = normRace('K', '2026-10-10', 3, 1);
  km.distance = 2640;
  km.startMethod = 'auto';
  km.starts[0].records = [
    { ...rec(2640, 1, 1), km: 71.9, startMethod: 'auto' },
    { ...rec(2640, 0, 1, true), km: 70.0, startMethod: 'auto' }, // galopp räknas inte
    { ...rec(2640, 2, 1), km: 70.5, startMethod: 'volte' }, // annan startmetod
    { ...rec(2140, 1, 1), km: 70.1, startMethod: 'auto' }, // annan distansklass
  ];
  expect(rawFeatures(km, km.starts[0], {}).distKm).toBe(-71.9);
  // Distansklasser: 2640 (lång) och 3140 (extra lång) är inte samma klass
  const mellan = normRace('M', '2026-10-10', 3, 1);
  mellan.distance = 2640;
  mellan.starts[0].records = [rec(2640, 1, 1), rec(2660, 1, 1), rec(3140, 1, 1)];
  expect(rawFeatures(mellan, mellan.starts[0], {}).distVana).toBeCloseTo(Math.log(3), 6);
});

test('favoritleverans: segrar som favorit (odds ≤ 2,5) krympt mot 0,45, null utan favoritstarter', async () => {
  const { rawFeatures, FEATURE_KEYS } = await features();
  expect(FEATURE_KEYS).toContain('favLev');
  const race = normRace('F', '2026-05-01', 3, 1);
  const rec = (odds: number, place: number) => ({ date: '2026-04-01', place, km: 75, odds, track: 'Solvalla', startMethod: 'auto', distance: 2140 });
  race.starts[0].records = [rec(1.5, 1), rec(2.0, 1), rec(2.5, 1)]; // 3 av 3 som favorit
  race.starts[1].records = [rec(1.8, 4), rec(2.2, 5), rec(9.0, 1)]; // 0 av 2 (odds 9 räknas inte)
  race.starts[2].records = [rec(12, 1)];
  const f = race.starts.map((s: any) => rawFeatures(race, s, {}));
  expect(f[0].favLev).toBeCloseTo((3 + 0.45 * 3) / 6, 6);
  expect(f[1].favLev).toBeCloseTo((0 + 0.45 * 3) / 5, 6);
  expect(f[2].favLev).toBeNull();
});

test('tränarbyte: historik ur V-spelsstarter, bara starter före datumet, ≤ 90 dagar = 1, null utan start inom ett år', async () => {
  const { trainerTimeline, trainerIndex, rawFeatures, buildRows, FEATURE_KEYS } = await features();
  expect(FEATURE_KEYS).toContain('tranareByte90');
  const g = (date: string, trainers: number[]) => {
    const r = normRace(`T${date}`, date, trainers.length, 1);
    r.starts.forEach((s: any, i: number) => { s.horseId = i + 1; s.trainerId = trainers[i]; });
    return { id: `V85_${date}`, type: 'V85', date, races: [r] };
  };
  const games = [g('2025-01-10', [7, 8, 9]), g('2026-03-01', [7, 5, 9]), g('2026-05-01', [6, 5, 9])];
  const tl = trainerTimeline(games);
  expect(tl[1]).toEqual([['2025-01-10', 7], ['2026-03-01', 7], ['2026-05-01', 6]]);
  const idx = trainerIndex(tl);
  expect(idx(1, 6, '2026-05-01')).toBe(0); // byter nu (inte facit: dagens start räknas inte)
  expect(idx(2, 5, '2026-05-01')).toBe(61); // bytte 2026-03-01
  expect(idx(3, 9, '2026-05-01')).toBe(Infinity); // samma tränare hela tiden
  expect(idx(2, 5, '2026-03-01')).toBeNull(); // förra starten 2025-01-10 är över ett år gammal
  expect(idx(99, 1, '2026-05-01')).toBeNull();
  // Faktorn: ≤ 90 dagar = 1, annars 0, saknas = null
  const race = games[2].races[0];
  const f = race.starts.map((s: any) => rawFeatures(race, s, { trainerHist: idx }));
  expect(f.map((x: any) => x.tranareByte90)).toEqual([1, 1, 0]);
  expect(rawFeatures(race, race.starts[0], {}).tranareByte90).toBeNull();
  // buildRows bygger historiken själv ur omgångarna
  const rows = buildRows(games, { withMarketOnly: false });
  const last = rows.find((r: any) => r.date === '2026-05-01');
  expect(last.X.tranareByte90[0]).toBeGreaterThan(last.X.tranareByte90[2]);
});

test('förändringar: barfota nu, jänkare nu, toppkusk nu och ned i klass räknas ihop (0–4)', async () => {
  const { rawFeatures, FEATURE_KEYS } = await features();
  expect(FEATURE_KEYS).toContain('forandringar');
  const race: any = normRace('Ä', '2026-05-01', 4, 1);
  race.firstPrize = 30000;
  const last = { date: '2026-04-01', place: 4, km: 75, odds: 9, track: 'Solvalla', startMethod: 'auto', distance: 2140, driverId: 1, firstPrize: 60000 };
  race.starts.forEach((s: any) => { s.records = [{ ...last }]; s.driverId = 1; });
  // Häst 0: alla fyra – barfota runt om (ändrat), jänkare, ny kusk som vinner 20 %, halverat förstapris
  Object.assign(race.starts[0], { shoes: { front: false, back: false, changed: true }, sulky: { text: 'Amerikansk', changed: true }, driverId: 2, driverYear: { starts: 100, wins: 20 } });
  // Häst 1: ny kusk men bara 10 % segrar, skor bara bak av (inte barfota runt om), vanlig vagn bytt
  Object.assign(race.starts[1], { shoes: { front: true, back: false, changed: true }, sulky: { text: 'Vanlig', changed: true }, driverId: 3, driverYear: { starts: 100, wins: 10 } });
  // Häst 2: toppkusk med för få starter räknas inte; samma klass
  Object.assign(race.starts[2], { driverId: 4, driverYear: { starts: 10, wins: 5 } });
  race.starts[2].records[0].firstPrize = 30000;
  // Häst 3: ingen tidigare start – bara utrustningen kan räknas
  Object.assign(race.starts[3], { records: [], shoes: { front: false, back: false, changed: true } });
  const f = race.starts.map((s: any) => rawFeatures(race, s, {}));
  expect(f.map((x: any) => x.forandringar)).toEqual([4, 1, 0, 1]); // häst 1: bara ned i klass
});

test('skarpt läge: tränarhistorik ur fil plus dagens omgång, null utan fil', async () => {
  const { loadTrainerHist } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'fetch-hastar.mjs')).href);
  const tmp = path.join((await import('os')).tmpdir(), `tranare-${process.pid}.json`);
  fs.writeFileSync(tmp, JSON.stringify({ 1: [['2026-04-01', 7]] }));
  try {
    const r = normRace('S', '2026-05-01', 1, 1);
    r.starts[0].horseId = 1;
    r.starts[0].trainerId = 6;
    const idx = loadTrainerHist([{ id: 'x', date: '2026-05-01', races: [r] }], tmp);
    expect(idx(1, 6, '2026-05-01')).toBe(0);
    expect(idx(1, 6, '2026-05-02')).toBe(1); // dagens omgång läggs till historiken
    expect(loadTrainerHist([], tmp + '.saknas')).toBeNull();
  } finally {
    fs.rmSync(tmp, { force: true });
  }
});

// ---------- Högsta rad-spärr (hast-engine) ----------
const topLegs = () => Array.from({ length: 8 }, (_, i) => ({
  leg: i + 1, number: i + 1,
  horses: [0.4, 0.25, 0.15, 0.1, 0.06, 0.04].map((s, j) => ({ nr: j + 1, p: s * (j === 4 ? 1.5 : 1) / 1.03, marketPct: s, rank: j === 0 ? 'A' : 'B' })),
}));
const streckProd = (legs: any[], sysLegs: any[]) => sysLegs.reduce((a: number, l: any, i: number) =>
  a * Math.min(...l.horses.map((nr: number) => legs[i].horses.find((h: any) => h.nr === nr).marketPct)), 1);

test.describe('hast-engine: skrällomgång', () => {
  const omgLegs = (fav: number[], extra: any[] = []) => fav.map((f, i) => ({
    horses: [{ nr: 1, marketPct: f }, ...[2, 3, 4, 5].map((nr) => ({ nr, marketPct: (1 - f) / 4 })), ...(i === 0 ? extra : [])],
  }));

  test('favoritraden = produkten av största strecket per avdelning, normerat och utan strukna', async () => {
    const { skrallOmgang } = await engine();
    // 0,5^8 = 1 på 256
    expect(skrallOmgang(omgLegs(Array(8).fill(0.5)), 'V85').oneIn).toBe(256);
    // streck i procent (summa 100) ger samma svar som andelar
    const pctLegs = omgLegs(Array(8).fill(0.5)).map((l) => ({ horses: l.horses.map((h) => ({ ...h, marketPct: h.marketPct * 100 })) }));
    expect(skrallOmgang(pctLegs, 'V85').oneIn).toBe(256);
    // en struken storfavorit räknas inte: avdelningen blir 0,5/0,5 igen
    const scr = omgLegs(Array(8).fill(0.5), [{ nr: 9, marketPct: 5, scratched: true }]);
    expect(skrallOmgang(scr, 'V85').oneIn).toBe(256);
    // saknat streck i någon avdelning = ingen mätare
    expect(skrallOmgang([...omgLegs(Array(7).fill(0.5)), { horses: [{ nr: 1, marketPct: 0 }] }], 'V85')).toMatchObject({ oneIn: null, level: null });
  });

  test('nivå mot gränserna per spelform; okänd spelform får ingen nivå', async () => {
    const { skrallOmgang, SKRALL_OMG } = await engine();
    expect(Object.keys(SKRALL_OMG).sort()).toEqual(['GS75', 'V75', 'V85', 'V86']);
    for (const [, [osaker, saker]] of Object.entries(SKRALL_OMG) as [string, number[]][]) expect(osaker).toBeGreaterThan(saker);
    const legsFor = (oneIn: number, n = 8) => omgLegs(Array(n).fill(Math.pow(1 / oneIn, 1 / n)));
    const [o, s] = SKRALL_OMG.V85;
    expect(skrallOmgang(legsFor(o * 1.05), 'V85').level).toBe('osaker');
    expect(skrallOmgang(legsFor((o + s) / 2), 'V85').level).toBe('mitt');
    expect(skrallOmgang(legsFor(s * 0.9), 'V85').level).toBe('saker');
    // samma omgång kan vara osäker i GS75 men säker i V86 – gränserna är per spelform
    expect(skrallOmgang(legsFor(1000, 7), 'GS75').level).toBe('osaker');
    expect(skrallOmgang(legsFor(1000, 8), 'V86').level).toBe('saker');
    const v64 = skrallOmgang(legsFor(500, 6), 'V64');
    expect(v64.level).toBeNull();
    expect(v64.oneIn).toBe(500);
  });

  test('gränserna är tredjedelar per spelform i skrällmiss-cachen', async () => {
    const f = path.join(ROOT, 'data', 'hastar', 'historik', 'skrallmissar-cache.json.gz');
    test.skip(!fs.existsSync(f), 'skrallmissar-cache saknas');
    const { skrallOmgang, SKRALL_OMG } = await engine();
    const zlib = await import('zlib');
    const games = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8')).games;
    for (const [t, lim] of Object.entries(SKRALL_OMG) as [string, number[]][]) {
      const lv = games.filter((g: any) => g.type === t)
        .map((g: any) => skrallOmgang(g.legs.map((l: any) => ({ horses: l.horses.map((h: any) => ({ marketPct: h.streck })) })), t).level)
        .filter(Boolean);
      expect(lv.length, t).toBeGreaterThan(50);
      for (const k of ['osaker', 'mitt', 'saker']) {
        const share = lv.filter((x: string) => x === k).length / lv.length;
        expect(share, `${t} ${k}`).toBeGreaterThan(0.25);
        expect(share, `${t} ${k}`).toBeLessThan(0.42);
      }
    }
  });
});

test.describe('hast-engine: standard per spelform', () => {
  test('V85 och V75 spelas med Hög (alpha 1), övriga med Träff (alpha 0)', async () => {
    const { defaultAlpha, DEFAULT_ALPHA, buildSystem, TOP_SHARE, EV_ALPHAS } = await engine();
    expect(DEFAULT_ALPHA).toEqual({ V85: 1, V75: 1 });
    // ren data borttagen 2026-10-14: utdelningsläget provar värdefokus igen
    expect(EV_ALPHAS).toEqual([0, 0.5, 1, 1.5, 2, 3]);
    expect(defaultAlpha('V85')).toBe(1);
    expect(defaultAlpha('V75')).toBe(1);
    for (const t of ['V86', 'GS75', 'V64', 'V65', 'dd', undefined]) expect(defaultAlpha(t)).toBe(0);
    // standardvalet ger exakt samma system som Hög
    const legs = topLegs();
    const a = buildSystem(legs, { budget: 500, price: 0.5, alpha: defaultAlpha('V85'), minTop: 50000, topShare: TOP_SHARE.V85 });
    const b = buildSystem(legs, { budget: 500, price: 0.5, alpha: 1, minTop: 50000, topShare: TOP_SHARE.V85 });
    expect(a.legs).toEqual(b.legs);
  });

  test('skrallLegs = avdelningar med minst en häst under 10 % streck, i rakt och reducerat system', async () => {
    const { buildSystem, reduceSystem, SKRALL_MAX } = await engine();
    const legs = topLegs();
    for (const alpha of [0, 1]) {
      const s = buildSystem(legs, { budget: 500, price: 0.5, alpha, minTop: 50000, topShare: 0.195 });
      const byLeg = legs.map((l) => Object.fromEntries(l.horses.map((h) => [h.nr, h])));
      const expected = s.legs.filter((l, i) => l.horses.some((nr) => byLeg[i][nr].marketPct < SKRALL_MAX)).length;
      expect(s.skrallLegs).toBe(expected);
      expect(s.skrallLegs).toBeGreaterThanOrEqual(0);
      expect(s.skrallLegs).toBeLessThanOrEqual(legs.length);
    }
    const r = reduceSystem(legs, {}, { budget: 200, price: 0.5, alpha: 1, minTop: 50000, topShare: 0.195 });
    expect(typeof r.base.skrallLegs).toBe('number');
    // Hög värdevikt tar minst lika många skrällavdelningar som ren vinstchans i testomgången
    const lo = buildSystem(legs, { budget: 500, price: 0.5, alpha: 0, minTop: 50000, topShare: 0.195 });
    const hi = buildSystem(legs, { budget: 500, price: 0.5, alpha: 1, minTop: 50000, topShare: 0.195 });
    expect(hi.skrallLegs).toBeGreaterThanOrEqual(lo.skrallLegs);
  });
});

test.describe('hast-engine: högsta rad minst X kr vid alla rätt', () => {
  test('utdelning = potandel × radpris / streckprodukt; alla system har minst 50 000 kr som golv', async () => {
    const { rowPayout, MIN_TOP, TOP_LEVELS, TOP_SHARE } = await engine();
    expect(rowPayout(1e-6, 0.5, 0.195)).toBeCloseTo(97500, 0);
    expect(MIN_TOP).toBe(50000);
    expect(Math.min(...TOP_LEVELS)).toBe(MIN_TOP);
    expect(TOP_LEVELS).toContain(1000000);
    expect(TOP_SHARE.V85).toBe(0.195);
  });

  test('rakt system: högsta raden når spärren, budgeten håller, topRow = lägst streck per avdelning', async () => {
    const { buildSystem, TOP_SHARE } = await engine();
    const legs = topLegs();
    for (const minTop of [50000, 250000, 1000000]) {
      const s = buildSystem(legs, { budget: 500, price: 0.5, alpha: 0, minTop, topShare: TOP_SHARE.V85 });
      expect(s.topOk).toBe(true);
      expect(s.cost).toBeLessThanOrEqual(500);
      expect(s.topPayout).toBeGreaterThanOrEqual(minTop);
      expect(s.topPayout).toBeCloseTo((0.195 * 0.5) / streckProd(legs, s.legs), 0);
      s.legs.forEach((l: any, i: number) => {
        const low = l.horses.reduce((m: number, nr: number) => Math.min(m, legs[i].horses.find((h: any) => h.nr === nr).marketPct), 1);
        expect(legs[i].horses.find((h: any) => h.nr === s.topRow[i]).marketPct).toBe(low);
      });
    }
    // högre spärr kostar träffchans, aldrig tvärtom
    const a = buildSystem(legs, { budget: 500, price: 0.5, alpha: 0, minTop: 50000, topShare: 0.195 });
    const b = buildSystem(legs, { budget: 500, price: 0.5, alpha: 0, minTop: 1000000, topShare: 0.195 });
    expect(b.hit).toBeLessThanOrEqual(a.hit + 1e-12);
  });

  test('spärren som optimering: minst lika hög träffchans som att bara lägga till skrällar', async () => {
    const { buildSystem } = await engine();
    const legs = topLegs();
    const s = buildSystem(legs, { budget: 500, price: 0.5, alpha: 0, minTop: 1000000, topShare: 0.195 });
    // jämför med ett handbyggt system som klarar spärren: favorit + 5:an i varje avd (2^8 = 256 rader)
    const hand = legs.reduce((a, l) => a * (l.horses[0].p + l.horses[4].p), 1);
    const handTop = (0.195 * 0.5) / Math.pow(0.06, 8);
    expect(handTop).toBeGreaterThan(1000000);
    expect(s.hit).toBeGreaterThanOrEqual(hand);
  });

  test('omöjlig spärr inom budget: vanligt system och topOk = false', async () => {
    const { buildSystem } = await engine();
    const s = buildSystem(topLegs(), { budget: 1, price: 0.5, alpha: 0, minTop: 1e12, topShare: 0.195 });
    expect(s.topOk).toBe(false);
    expect(s.cost).toBeLessThanOrEqual(1);
  });

  test('reducerat system: minst en spelad rad når spärren', async () => {
    const { reduceSystem } = await engine();
    const legs = topLegs();
    const r = reduceSystem(legs, {}, { budget: 100, price: 0.5, alpha: 0, expand: 4, minTop: 1000000, topShare: 0.195 });
    expect(r.topOk).toBe(true);
    expect(r.count).toBeLessThanOrEqual(200);
    const best = Math.max(...r.rows.map((row: number[]) => (0.195 * 0.5) / row.reduce((a, nr, i) => a * legs[i].horses.find((h: any) => h.nr === nr).marketPct, 1)));
    expect(best).toBeGreaterThanOrEqual(1000000);
  });
});

// ---------- Förväntad utdelning och uppföljning ----------

const uppf = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'hast-uppfoljning.mjs')).href);
const fakeLegs = (n: number, ps: number[][], ss?: number[][]) =>
  Array.from({ length: n }, (_, i) => ({ leg: i + 1, number: i + 1, horses: ps[i].map((p, j) => ({ nr: j + 1, p, marketPct: ss ? ss[i][j] : p, scratched: false })) }));

test.describe('hast-engine: förväntad utdelning', () => {
  test('högsta nivån räknas exakt: andel · radpris · Π Σ chans/streck', async () => {
    const { simulateOutcomes, expectedReturn } = await engine();
    // okänd spelform med 2 avdelningar: bara högsta nivån (andel 0,25)
    const legs = fakeLegs(2, [[0.5, 0.3, 0.2], [0.6, 0.4]], [[0.25, 0.5, 0.25], [0.5, 0.5]]);
    const o = simulateOutcomes(legs, { type: 'X', price: 1, sims: 50 });
    const e = expectedReturn([[1, 3], [2]], o, 1);
    expect(e.ev).toBeCloseTo(0.25 * 1 * (0.5 / 0.25 + 0.2 / 0.25) * (0.4 / 0.5), 6);
    // chans = streck: varje system får tillbaka potandelen, oavsett hästar
    const fair = fakeLegs(2, [[0.5, 0.3, 0.2], [0.6, 0.4]]);
    const of = simulateOutcomes(fair, { type: 'X', price: 1, sims: 50 });
    for (const sys of [[[1], [1]], [[1, 2, 3], [2]], [[3], [1, 2]]]) expect(expectedReturn(sys, of, 1).roi).toBeCloseTo(-0.75, 6);
  });

  test('V85 med chans = streck: återbetalning nära summan av nivåernas andelar (59 %), samma siffror vid samma frö', async () => {
    const { simulateOutcomes, expectedReturn, TIER_SHARE } = await engine();
    const ps = Array.from({ length: 8 }, () => [0.4, 0.25, 0.15, 0.1, 0.06, 0.04]);
    const legs = fakeLegs(8, ps);
    const o = simulateOutcomes(legs, { type: 'V85', price: 0.5, sims: 3000, seed: 7 });
    const sys = Array.from({ length: 8 }, (_, i) => (i < 4 ? [1, 2] : [1]));
    const e = expectedReturn(sys, o, 0.5);
    const total = Object.values(TIER_SHARE.V85).reduce((a: number, b: any) => a + b, 0) as number;
    expect(e.roi).toBeGreaterThan(total - 1 - 0.12);
    expect(e.roi).toBeLessThanOrEqual(total - 1 + 0.05);
    expect(expectedReturn(sys, simulateOutcomes(legs, { type: 'V85', price: 0.5, sims: 3000, seed: 7 }), 0.5).ev).toBe(e.ev);
  });

  test('buildValueSystem: väljer kandidaten med högst förväntad återbetalning, inom budget och högsta rad-spärren', async () => {
    const { buildValueSystem, MIN_TOP } = await engine();
    // avdelning 1: häst 3 är kraftigt understreckad
    const ps = Array.from({ length: 8 }, () => [0.45, 0.3, 0.15, 0.1]);
    const ss = Array.from({ length: 8 }, (_, i) => (i === 0 ? [0.55, 0.35, 0.03, 0.07] : [0.45, 0.3, 0.15, 0.1]));
    const v = buildValueSystem(fakeLegs(8, ps, ss), { budget: 100, price: 0.5, minTop: MIN_TOP, topShare: 0.195, type: 'V85', sims: 500 });
    expect(v.cost).toBeLessThanOrEqual(100);
    expect(v.topOk).toBe(true);
    expect(v.evRoi).toBe(Math.max(...v.candidates.map((c: any) => c.roi)));
    expect(v.legs[0].horses).toContain(3);
  });
});

test.describe('uppföljning: hämtningstider och frysta system', () => {
  test('fetchSlots: kl. 10, 2 h, 45 och 15 min före start; dueSlots tar bara passerade och ogjorda före start', async () => {
    const { fetchSlots, dueSlots } = await uppf();
    const start = new Date(2026, 9, 3, 15, 0).getTime();
    expect(fetchSlots(start).map((s: any) => [s.key, new Date(s.at).getHours(), new Date(s.at).getMinutes()])).toEqual([['kl10', 10, 0], ['t-120', 13, 0], ['t-45', 14, 15], ['t-15', 14, 45]]);
    // tidig start: 2 h före ligger före kl. 10 och tas bort
    expect(fetchSlots(new Date(2026, 9, 4, 11, 0).getTime()).map((s: any) => s.key)).toEqual(['kl10', 't-45', 't-15']);
    const at = (h: number, m: number) => new Date(2026, 9, 3, h, m).getTime();
    expect(dueSlots(start, at(9, 50))).toEqual([]);
    expect(dueSlots(start, at(14, 20)).map((s: any) => s.key)).toEqual(['kl10', 't-120', 't-45']);
    expect(dueSlots(start, at(14, 20), ['kl10', 't-120']).map((s: any) => s.key)).toEqual(['t-45']);
    expect(dueSlots(start, at(15, 1))).toEqual([]);
  });

  test('freezeSystems → settleFrozen → summarizeFollow: tre system per budget, rättade mot utdelningen', async () => {
    const { normalizeGame, analyzeGame } = await model();
    const { freezeSystems, settleFrozen, summarizeFollow, FOLLOW_BUDGETS } = await uppf();
    const a = { ...analyzeGame(normalizeGame(game())), fetchedAt: '2026-10-03T08:00:00Z' };
    const fr = freezeSystems(a, { sims: 200 });
    expect(Object.keys(fr.systems)).toEqual(['storvinst', 'standard', 'utdelning', 'skrall3', 'rad50k']);
    // 50 000-systemet fryses bara på 2 000 kr och håller budgeten
    const { RAD_TOP_MIN_BUDGET } = await engine();
    expect(Object.keys(fr.systems.rad50k)).toEqual([String(RAD_TOP_MIN_BUDGET)]);
    expect(fr.systems.rad50k[RAD_TOP_MIN_BUDGET].cost).toBeLessThanOrEqual(RAD_TOP_MIN_BUDGET);
    for (const b of FOLLOW_BUDGETS) {
      expect(fr.systems.standard[b].cost).toBeLessThanOrEqual(b);
      expect(fr.systems.storvinst[b].cost).toBeLessThanOrEqual(b);
      expect(fr.systems.storvinst[b].kind).toBe('rakt');
      expect(fr.systems.utdelning[b].cost).toBeLessThanOrEqual(b);
    }
    const s = settleFrozen(fr, [[1], [1]], { '2': { payout: 10000 } });
    const std = s.systems.standard[200];
    expect(std.result.win).toBe(std.legs[0].includes(1) && std.legs[1].includes(1) ? 100 : 0);
    const sum = summarizeFollow([s, { ...s, id: 'X' }]);
    expect(sum.standard[200].games).toBe(2);
    expect(sum.standard[200].cost).toBeCloseTo(2 * std.result.cost, 2);
    expect(Object.keys(summarizeFollow([fr]).standard)).toEqual([]); // orättade räknas inte
  });
});

test.describe('Interbet stannar lokalt (logiken kommer ur en app)', () => {
  const privat = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'hast-privat.mjs')).href);

  test('splitPrivate tar bort ibP/ibScore, mergePrivate lägger tillbaka dem', async () => {
    const { splitPrivate, mergePrivate } = await privat();
    const a = { id: 'x', races: [{ leg: 1, horses: [{ nr: 1, p: 0.4, ibP: 0.3, ibScore: 12.5 }, { nr: 2, p: 0.6 }] }] };
    const { analysis, priv } = splitPrivate(a);
    expect(JSON.stringify(analysis)).not.toMatch(/ib(P|Score)/);
    expect(priv).toEqual({ 1: { 1: { ibP: 0.3, ibScore: 12.5 } } });
    expect(mergePrivate(analysis, priv)).toEqual(a);
    expect(splitPrivate({ races: [{ leg: 1, horses: [{ nr: 1, p: 1 }] }] }).priv).toBeNull();
    expect(a.races[0].horses[0].ibP).toBe(0.3); // originalet orört
  });

  test('git innehåller ingen apk, Interbet-logik eller Interbet-data', async () => {
    const { execFileSync } = await import('child_process');
    const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n');
    expect(files.filter((f) => /\.apk$|interbet-model|hastar-compare|compare-interbet|data\/hastar\/interbet\//i.test(f))).toEqual([]);
    const analyser = files.filter((f) => /^data\/hastar\/(analys\/.*|index|backtest|uppfoljning)\.?json$|^data\/hastar\/analys\//.test(f));
    for (const f of analyser) expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toMatch(/"ibP"/);
  });
});

test.describe('V4 och Lunch Dubbel', () => {
  test('V4 kostar 2 kr per rad och 4 rätt får 75 % av omsättningen; V4 kan lämnas in som fil', async () => {
    const { ROW_PRICE, rowPrice, TOP_SHARE, TIER_SHARE, ATG_FILE_TYPES } = await engine();
    expect(ROW_PRICE.V4).toBe(2);
    expect(rowPrice('V4', '2026-10-30')).toBe(2);
    expect(TOP_SHARE.V4).toBe(0.75);
    expect(TIER_SHARE.V4).toEqual({ 4: 0.75 });
    expect(ATG_FILE_TYPES.V4.legs).toBe(4);
  });

  test('V4 hämtas med Lunch Dubbel, övriga V-spel med Dagens Dubbel; dubbelspelen står sist i spellistan', async () => {
    const { GAME_TYPES, companionDoubleType, pickUpcoming } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'fetch-hastar.mjs')).href);
    expect(GAME_TYPES).toEqual(expect.arrayContaining(['V4', 'ld', 'dd']));
    expect(companionDoubleType('V4')).toBe('ld');
    expect(companionDoubleType('V85')).toBe('dd');
    expect(companionDoubleType('dd')).toBeNull();
    expect(companionDoubleType('ld')).toBeNull();
    const day = { date: '2026-10-31', games: [
      { id: 'ld_2026-10-31_78_3', type: 'ld', status: 'bettable' },
      { id: 'V4_2026-10-31_78_1', type: 'V4', status: 'bettable' },
      { id: 'V85_2026-10-31_7_5', type: 'V85', status: 'bettable' },
      { id: 'dd_2026-10-31_7_9', type: 'dd', status: 'bettable' },
    ] };
    const hit = pickUpcoming([day]);
    expect(hit.upcomingId).toBe('V85_2026-10-31_7_5');
    expect(hit.games.map((g: { id: string }) => g.id)).toEqual(['V85_2026-10-31_7_5', 'V4_2026-10-31_78_1', 'ld_2026-10-31_78_3', 'dd_2026-10-31_7_9']);
    // bara V4 och LD: V4 är kommande spel, LD aldrig
    expect(pickUpcoming([{ date: day.date, games: day.games.slice(0, 2) }]).upcomingId).toBe('V4_2026-10-31_78_1');
  });

  test('Lunch Dubbel analyseras som Dagens Dubbel: kombinationsodds ur LD-potten, dd.type = ld', async () => {
    const { normalizeGame, analyzeGame } = await model();
    const odds = [[1500, 3000, 4000, 9000], [2500, 5000, 6000, 12000], [3000, 6000, 8000, 15000], [9000, 20000, 25000, 40000]];
    const g = normalizeGame({ ...game(), id: 'ld_2026-10-03_5_1', type: 'ld', pools: { ld: { comboOdds: odds }, dd: { comboOdds: [[1]] } } });
    expect(g.comboOdds).toEqual(odds);
    const a = analyzeGame(g);
    expect(a.dd.type).toBe('ld');
    expect(a.dd.hasOdds).toBe(true);
    expect(a.dd.byP[0].combo).toBe('1-1');
    expect(a.dd.byP[0].odds).toBe(15);
    // V85 med DD-spel: dubbelspelet är dd
    const v = normalizeGame(game());
    const dd = normalizeGame({ ...game(), id: 'dd_2026-10-03_5_1', type: 'dd' });
    expect(analyzeGame(v, dd).dd.type).toBe('dd');
  });
});

test.describe('Fa/Fo-delpoäng och tider (bara visning)', () => {
  const pub = (f: string) => import(pathToFileURL(path.join(ROOT, 'gui', 'public', f)).href);

  test('analysen sparar Fa-referensen med samma chans; chanserna ändras inte av den', async () => {
    const { normalizeGame, analyzeGame, FA_REPLACED_FACTORS } = await model();
    expect(FA_REPLACED_FACTORS).toEqual(['fart', 'rekord', 'bastKm3', 'kmSenast', 'efterSenast', 'efterSnitt3', 'naraUtanPlats', 'motFalt3']);
    for (const opts of [{}, { learned: false }]) {
      const a = analyzeGame(normalizeGame(game()), null, opts);
      for (const h of a.races[0].horses.filter((x: any) => !x.scratched)) {
        expect(h.faBaseline.version).toBe(3);
        expect(h.faBaseline.p).toBeCloseTo(h.p, 3); // h.p sparas avrundad, referensen oavrundad
        for (const k of ['timeContribution', 'formContribution', 'formWeight', 'weight', 'speedZ']) expect(Number.isFinite(h.faBaseline[k]), k).toBe(true);
        expect(h.faBaseline.formWeight).toBeGreaterThanOrEqual(0);
      }
    }
    const without = analyzeGame(normalizeGame(game()));
    const p = without.races[0].horses.map((h: any) => h.p);
    for (const r of without.races) for (const h of r.horses) delete h.faBaseline;
    expect(analyzeGame(normalizeGame(game())).races[0].horses.map((h: any) => h.p)).toEqual(p);
  });

  test('omräknad tid: distansklass, startmetod, tillägg och galopp med placering −0,5 s; ogiltiga starter utanför', async () => {
    const { convertedTime, distanceClass, faTime } = await pub('hastar-times.js');
    expect([distanceClass(1640), distanceClass(2140), distanceClass(2640), distanceClass(null)]).toEqual(['short', 'medium', 'long', null]);
    const race = { distance: 2140, startMethod: 'auto' };
    const horse = { distance: 2140 };
    expect(convertedTime({ km: 72, distance: 2140, startMethod: 'auto' }, race, horse).time).toBe(72);
    // kort → medel: +1,0 s, volt → auto: −0,5 s
    expect(convertedTime({ km: 72, distance: 1640, startMethod: 'volte' }, race, horse).time).toBe(72.5);
    // 20 m tillägg i dag: +0,5 s
    expect(convertedTime({ km: 72, distance: 2140, startMethod: 'auto' }, race, { distance: 2160 }).time).toBe(72.5);
    // galopp med placering räknas med 0,5 s avdrag, galopp utan placering och diskning inte alls
    expect(convertedTime({ km: 72, distance: 2140, startMethod: 'auto', galloped: true, place: 3 }, race, horse).time).toBe(71.5);
    expect(convertedTime({ km: 72, distance: 2140, startMethod: 'auto', galloped: true, place: 0 }, race, horse)).toBeNull();
    expect(convertedTime({ km: 72, distance: 2140, startMethod: 'auto', disqualified: true }, race, horse)).toBeNull();
    // kallblod: dubbla justeringar
    expect(convertedTime({ km: 80, distance: 1640, startMethod: 'auto' }, { ...race, breed: 'kallblod' }, horse).time).toBe(82);
    // Fa = 50/30/20, saknad kolumn räknas bort
    expect(faTime({ last5: { time: 70 }, current: { time: 72 }, lifetime: { time: 74 } })).toBeCloseTo(0.5 * 70 + 0.3 * 72 + 0.2 * 74, 9);
    expect(faTime({ last5: { time: 70 }, lifetime: { time: 75 } })).toBeCloseTo((0.5 * 70 + 0.2 * 75) / 0.7, 9);
    expect(faTime({})).toBeNull();
  });

  const fakeRace = () => {
    const rs = (km: number[]) => km.map((k, i) => ({ date: `2026-09-${String(20 - i).padStart(2, '0')}`, raceId: `r${k}${i}`, km: k, distance: 2140, startMethod: 'auto', place: i + 1 }));
    const horse = (nr: number, km: number[], p: number) => ({ nr, horse: `H${nr}`, p, marketPct: p, distance: 2140, timeHistory: rs(km), lifeRecords: [],
      poang: { total: 50, form: 50 }, faBaseline: { version: 3, p, speedZ: 0, timeContribution: 0, formContribution: 0, formWeight: 0.08, weight: 0.06 } });
    return { distance: 2140, startMethod: 'auto', horses: [horse(1, [71, 72, 73], 0.5), horse(2, [73, 74, 75], 0.3), horse(3, [75, 76, 77], 0.2)] };
  };

  test('Fa/Fo-jämförelsen: chanserna summerar till 1, snabbast höjs, vikt 0 = ingen ändring, saknad referens = inget tal', async () => {
    const { faComparison } = await pub('hastar-fa.js');
    const race = fakeRace();
    const c = faComparison(race, 5, '2026-10-01');
    expect(sum([1, 2, 3].map((nr) => c.get(nr).p))).toBeCloseTo(1, 9);
    expect(c.get(1).p).toBeGreaterThan(0.5);
    expect(c.get(3).p).toBeLessThan(0.2);
    // tids- och formvikt 0 och inga gamla bidrag: tillbaka till modellens chans
    const zero = faComparison(race, 5, '2026-10-01', 0, 0);
    for (const h of race.horses) expect(zero.get(h.nr).p).toBeCloseTo(h.p, 9);
    // modellens chans och fält ändras aldrig
    expect(race.horses.map((h) => h.p)).toEqual([0.5, 0.3, 0.2]);
    const old = { ...race, horses: race.horses.map((h) => ({ ...h, faBaseline: { ...h.faBaseline, version: 2 } })) };
    expect([...faComparison(old, 5, '2026-10-01').values()]).toEqual([null, null, null]);
  });

  test('tider och RT/FT/LI: starter på eller efter omgångens dag räknas inte, bästa tiden rankas 1', async () => {
    const { raceTimes, timeFactors } = await pub('hastar-times.js');
    const race = fakeRace();
    const t = raceTimes(race, 5, '2026-10-01');
    expect(t.get(1).last5.time).toBe(71);
    expect(t.get(1).last5.rank).toBe(1);
    expect(t.get(3).last5.rank).toBe(3);
    expect(t.get(1).last5.star).toBe(true); // 2 s före näst bästa
    // cutoff före alla starter: inga tider
    expect(raceTimes(race, 5, '2026-09-01').get(1).last5).toBeNull();
    const f = timeFactors(race, 5, '2026-10-01');
    // tiderna blir sämre för varje äldre lopp = bättre för varje nyare: förbättring i rad
    expect(f.get(1).direction).toBe(-1);
    expect(f.get(1).streak).toBe(2);
    expect(f.get(1).count).toBe(3);
  });

  test('Travsport-tidskällan ersätter ATG-starterna bara i visningen; utan historik är ATG reserv', async () => {
    const { presentationRace } = await pub('hastar-source.js');
    const race = fakeRace();
    race.horses[0] = { ...race.horses[0], travsportHistory: { complete: true, records: [{ date: '2026-09-25', km: 70 }, { date: '2026-10-05', km: 69 }] } } as any;
    const shown = presentationRace(race, 'travsport', '2026-10-01');
    expect(shown.horses[0].timeSource).toBe('travsport');
    expect(shown.horses[0].timeHistory).toEqual([{ date: '2026-09-25', km: 70 }]);
    expect(shown.horses[1].timeSource).toBe('atg');
    expect(presentationRace(race, 'atg', '2026-10-01').horses[0].timeHistory).toBe(race.horses[0].timeHistory);
    expect(race.horses[0].timeHistory.length).toBe(3); // originalet orört
  });
});

test.describe('Travsport-historik ur Sportinfo-filerna', () => {
  const lib = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'travsport-history.mjs')).href);
  const job = () => import(pathToFileURL(path.join(ROOT, 'scripts', 'lib', 'travsport-history-job.mjs')).href);
  const doc = {
    kalla: 'https://sportapp.travsport.se/sportinfo/horse/ts743074/results', hamtad: '2026-10-15',
    hast: { namn: 'Ersa Frej' },
    sasong: [{ ar: 'Livs', starter: 5 }],
    starter: [
      { datum: '2026-10-17', lopp: 9, bana: 'Gävle', kategori: 'r', spar: 3, distans: '2160', resultat: null, tid: null, km_tid: null },
      { datum: '2026-09-29', lopp: 3, bana: 'Romme', kategori: null, spar: 2, distans: '2200', resultat: 'd', tid: '11g', km_tid: null, skor: 'Barfota fram', vagn: 'Sulky' },
      { datum: '2026-09-12', lopp: 6, bana: 'Hagmyren', kategori: 'r', spar: 7, distans: '2160', resultat: '0', tid: '25,6', km_tid: '1.25,6', autostart: false, galopp: false, kusk: 'Blom Nathalie', vinst_kr: 2500 },
      { datum: '2026-07-24', lopp: 10, bana: 'Romme', kategori: null, spar: 5, distans: '2640', resultat: '3', tid: '26,4a', km_tid: '1.26,4', autostart: true, galopp: false, vagn: 'Amerikansk sulky', skor: 'Barfota runt om' },
      { datum: '2026-07-06', lopp: 4, bana: 'Rättvik', kategori: null, spar: 9, distans: '1640', resultat: '0', tid: '24,1ag', km_tid: '1.24,1', autostart: true, galopp: true },
      { datum: '2026-06-12', lopp: 3, bana: 'Bollnäs', kategori: 'm', spar: 5, distans: '2140', resultat: '6', tid: '31,2ag', km_tid: '1.31,2', autostart: true, galopp: true },
      { datum: '2026-05-01', lopp: 1, bana: 'Romme', kategori: 'k', distans: '2140', resultat: '1', tid: '30,0', km_tid: '1.30,0' },
      { datum: '2026-04-01', lopp: 2, bana: 'Romme', kategori: null, distans: '2140', resultat: 'str, feber', tid: null, km_tid: null },
    ],
  };

  test('starterna: km-tid, startmetod, galopp, diskning, utrustning; kval, strykning och kommande räknas bort', async () => {
    const { historyFromSportinfo, kmOf } = await lib();
    expect(kmOf('1.25,6')).toBeCloseTo(85.6, 9);
    expect(kmOf('1.09,9')).toBeCloseTo(69.9, 9);
    expect(kmOf(null)).toBeNull();
    const h = historyFromSportinfo(doc, 743074);
    expect(h.records.map((r: any) => r.date)).toEqual(['2026-09-29', '2026-09-12', '2026-07-24', '2026-07-06', '2026-06-12']);
    expect(h.complete).toBe(true);
    expect(h.lifeStarts).toBe(5);
    const [disq, unplaced, third, gallop, monte] = h.records;
    expect(disq).toMatchObject({ disqualified: true, km: null, place: null, galloped: true, shoeKey: '01', sulkyKey: 'normal' });
    expect(unplaced).toMatchObject({ place: 0, startMethod: 'volte', distance: 2160, driver: 'Blom Nathalie', prize: 2500 });
    expect(unplaced.km).toBeCloseTo(85.6, 9);
    expect(third).toMatchObject({ place: 3, startMethod: 'auto', sulkyKey: 'american', shoeKey: '00' });
    expect(gallop).toMatchObject({ galloped: true, place: 0 });
    expect(monte.sport).toBe('monte');
    expect(historyFromSportinfo({ ...doc, sasong: [{ ar: 'Livs', starter: 9 }] }, 743074).complete).toBe(false);
  });

  test('readHistory läser data/hastar/travsport/ts<id>.json, null för okänd häst eller ogiltigt id', async () => {
    const { readHistory, cachePath, validHorseId } = await lib();
    const root = fs.mkdtempSync(path.join((await import('os')).tmpdir(), 'trav-hist-'));
    fs.mkdirSync(path.join(root, 'data', 'hastar', 'travsport'), { recursive: true });
    fs.writeFileSync(cachePath(root, 743074), JSON.stringify(doc));
    expect(path.basename(cachePath(root, 743074))).toBe('ts743074.json');
    expect(readHistory(root, 743074).name).toBe('Ersa Frej');
    expect(readHistory(root, 111111)).toBeNull();
    expect(readHistory(root, '../x')).toBeNull();
    expect([validHorseId(743074), validHorseId('0123'), validHorseId(null)]).toEqual([true, false, false]);
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('historikjobbet följer fetch-travsport-hast.mjs: hämtade, redan sparade, fel och robotkontroll', async () => {
    const { startHistoryJob, historyJob, cancelHistoryJob, parseLine } = await job();
    expect(parseLine('Sparade data/hastar/travsport/ts780569.json (40 starter, Häst)')).toEqual({ id: 'ts780569', kind: 'fetched' });
    expect(parseLine('ts780569 finns redan, hoppar över (data/hastar/travsport/ts780569.json)')).toEqual({ id: 'ts780569', kind: 'cached' });
    expect(parseLine('ts780569: sidan saknar hästnamn, hoppar över')).toMatchObject({ id: 'ts780569', kind: 'error' });
    expect(parseLine('Sportinfo visar fortfarande robotkontroll. Körningen avbryts.')).toMatchObject({ id: null, kind: 'error' });
    expect(parseLine('Väntar innan nästa häst (25.0 s)')).toBeNull();
    const { EventEmitter } = await import('events');
    let args: string[] = [];
    let proc: any;
    const run = (a: string[]) => {
      args = a;
      proc = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), kill: () => proc.emit('close', null) });
      return proc;
    };
    const analysis = { id: 'V85_x', races: [
      { leg: 1, number: 5, horses: [{ nr: 1, horse: 'A', horseId: 780569 }, { nr: 2, horse: 'B', horseId: 780570 }, { nr: 3, horse: 'C', horseId: 780571, scratched: true }] },
      { leg: 2, number: 6, horses: [{ nr: 1, horse: 'D', horseId: 780572 }] },
    ] };
    expect(() => startHistoryJob(ROOT, analysis, { leg: 9, run })).toThrow('Avdelningen finns inte');
    startHistoryJob(ROOT, analysis, { leg: 1, force: true, run });
    expect(args).toEqual(['ts780569', 'ts780570', '--igen']);
    expect(() => startHistoryJob(ROOT, analysis, { run })).toThrow('pågår redan');
    proc.stdout.emit('data', 'Öppnar https://sportapp.travsport.se/sportinfo/horse/ts780569/results\nSparade data/hastar/travsport/ts780569.json (4');
    expect(historyJob()).toMatchObject({ currentHorse: 'A', currentLeg: 1, currentRaceNumber: 5, done: 0 });
    proc.stdout.emit('data', '0 starter, A)\nts780570 finns redan, hoppar över\n');
    proc.emit('close', 0);
    expect(historyJob()).toMatchObject({ status: 'complete', total: 2, done: 2, fetched: 1, cached: 1, errors: [] });
    // hela omgången, robotkontroll på stderr, avbrott
    startHistoryJob(ROOT, analysis, { run });
    expect(args).toEqual(['ts780569', 'ts780570', 'ts780572']);
    proc.stderr.emit('data', 'Sportinfo visar fortfarande robotkontroll. Körningen avbryts.\n');
    cancelHistoryJob();
    expect(historyJob().status).toBe('cancelled');
    expect(historyJob().errors.length).toBe(1);
  });

  test('webbsidan får aldrig Travsport-historiken; lokalt fästs den vid hästen och tidskällan sparas', async () => {
    const { hastarState } = await import(pathToFileURL(path.join(ROOT, 'gui', 'hastar-routes.mjs')).href);
    const { normalizeGame, analyzeGame } = await model();
    const root = fs.mkdtempSync(path.join((await import('os')).tmpdir(), 'trav-state-'));
    const dir = path.join(root, 'data', 'hastar');
    for (const d of ['analys', 'travsport']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    fs.mkdirSync(path.join(root, 'config'));
    const a = analyzeGame(normalizeGame(game()));
    a.id = 'V85_2026-10-03_5_1';
    a.date = '2026-10-03';
    a.races[0].horses[0].horseId = 743074;
    fs.writeFileSync(path.join(dir, 'analys', `${a.id}.json`), JSON.stringify(a));
    fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ latest: a.id, analyses: [{ id: a.id }] }));
    fs.writeFileSync(path.join(dir, 'travsport', 'ts743074.json'), JSON.stringify(doc));
    const local = hastarState(root, a.id);
    expect(local.analysis.races[0].horses[0].travsportHistory.name).toBe('Ersa Frej');
    expect(local).toMatchObject({ local: true, timeSource: 'travsport' });
    const web = hastarState(root, a.id, { publik: true });
    expect(JSON.stringify(web)).not.toMatch(/travsportHistory|Ersa Frej/);
    expect(web).toMatchObject({ local: false, timeSource: 'atg', historyJob: null });
    fs.writeFileSync(path.join(root, 'config', 'hastar-presentation.json'), JSON.stringify({ timeSource: 'atg' }));
    expect(hastarState(root, a.id).timeSource).toBe('atg');
    // ATG-starterna ur sparade analyser blir tidshistorik
    expect(local.analysis.races[0].horses[0].timeHistory.length).toBeGreaterThan(0);
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('Sportinfo-filer och tidskällan är gitignorerade', async () => {
    const { execFileSync } = await import('child_process');
    const ignored = (f: string) => {
      try {
        execFileSync('git', ['check-ignore', '-q', f], { cwd: ROOT });
        return true;
      } catch {
        return false;
      }
    };
    expect(ignored('data/hastar/travsport/ts743074.json')).toBe(true);
    expect(ignored('config/hastar-presentation.json')).toBe(true);
  });
});
