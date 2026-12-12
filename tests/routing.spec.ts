import { test, expect } from '@playwright/test';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';

// Sidadresser i webben: /tips, /stryktipset, /europatipset. Kor mot gui/server.mjs lokalt.
const root = path.resolve(__dirname, '..');
const port = 4100 + Math.floor(Math.random() * 80);
const base = `http://127.0.0.1:${port}`;

// Sidan startar i läget Skrällar: testerna här gäller läget Alla (om testet inte själv valt annat)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (localStorage.getItem('betting.upsetOnly') == null) localStorage.setItem('betting.upsetOnly', '0'); });
});
let server: ChildProcess;

test.beforeAll(async () => {
  server = spawn(process.execPath, [path.join(root, 'gui', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try { await fetch(base + '/'); return; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  throw new Error('GUI-servern startade inte');
});
test.afterAll(() => server?.kill());

const activeTab = (page: any) => page.locator('.view-tab.active').getAttribute('data-view');

test('flikarna ger /tips och /stryktipset, bakåt fungerar', async ({ page }) => {
  await page.goto(base + '/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/');
  await expect(page).toHaveURL(base + '/tips');
  await page.click('.view-tab[data-view="stryktipset"]');
  await expect(page).toHaveURL(base + '/stryktipset');
  expect(await activeTab(page)).toBe('stryktipset');
  await expect(page.locator('#stryktips-view')).toBeVisible();
  await page.click('.view-tab[data-view="tips"]');
  await expect(page).toHaveURL(base + '/tips');
  await expect(page.locator('#stryktips-view')).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(base + '/stryktipset');
  await expect(page.locator('#stryktips-view')).toBeVisible();
});

test('Europatipset finns i menyn och nås via /europatipset', async ({ page }) => {
  await page.goto(base + '/tips');
  await expect(page.locator('.view-tab')).toHaveCount(4);
  await page.click('.view-tab[data-view="europatipset"]');
  await expect(page).toHaveURL(base + '/europatipset');
  await expect(page.locator('#stryktips-view h2')).toContainText('Europatipset', { timeout: 30_000 });
  await page.goto(base + '/stryktipset');
  await expect(page.locator('#stryktips-view')).not.toContainText('Europatipset omgång');
  await page.goto(base + '/europatipset');
  await expect(page.locator('#stryktips-view')).toBeVisible();
  await expect(page.locator('#stryktips-view h2')).toContainText('Europatipset', { timeout: 30_000 });
});

test('gamla #stryktips-länkar skickas till de nya adresserna', async ({ page }) => {
  await page.goto(base + '/#stryktips/backtest');
  await expect(page).toHaveURL(base + '/stryktipset/backtest');
  await expect(page.locator('#stryktips-view')).toBeVisible();
  await page.goto(base + '/#stryktips/europatipset/reducera');
  await expect(page).toHaveURL(base + '/europatipset');
});

test('Stryktipset: en sida, egna krav genererar kupong A', async ({ page }) => {
  // Kupongen räknas i webbläsaren och tar upp till en minut per generering
  test.setTimeout(900_000);
  await page.goto(base + '/tips');
  await page.evaluate(() => localStorage.clear());
  await page.click('.view-tab[data-view="stryktipset"]');
  await expect(page).toHaveURL(base + '/stryktipset');
  await expect(page.locator('#stryktips-view h2')).toContainText('Stryktipset', { timeout: 30_000 });
  const rows = page.locator('.sb-row');
  await expect(rows).toHaveCount(13, { timeout: 240_000 });
  // Modellens procent märkt M och folkets streck F i varje ruta (2026-10-30); överstreckat (folket ≥ 10 enh. över vår chans) markeras
  const folk = await page.locator('.sb-row .sb-sign').evaluateAll((bs) => bs.map((b) => ({
    txt: b.querySelector('.sb-folk')?.textContent || '', over: !!b.querySelector('.sb-folk.over'),
    m: b.querySelector('small')!.textContent!, p: parseInt(b.querySelector('small')!.textContent!.replace(/\D/g, ''), 10), f: parseInt((b.querySelector('.sb-folk')?.textContent || '').replace(/\D/g, ''), 10),
  })));
  expect(folk).toHaveLength(39);
  for (const x of folk) {
    expect(x.m, 'modellens procent märkt M').toMatch(/^M \d+ %$/);
    expect(x.txt).toMatch(/^F \d+ %$/);
    if (Math.abs(x.f - x.p) >= 2 && Math.abs(x.f - x.p - 10) >= 2) expect(x.over, `${x.txt} mot ${x.p} %`).toBe(x.f - x.p >= 10); // avrundning: bara tydliga fall
  }
  // Kupongen genereras direkt, utan krav
  await expect(page.locator('.sb-table tbody tr')).toHaveCount(13, { timeout: 240_000 });
  // Filkupong A (2026-10-11, bara A sedan 2026-10-24): högst 4 spikar (3 starka + 1 skräll, 2026-10-20); starka bara
  // när datan klarar 55 % (2026-10-25), så färre går bra
  const cellsA = await page.locator('.sb-table tbody tr').evaluateAll((trs) => trs.map((tr) => tr.children[2].textContent!.replace(/⚠.*$/s, '').replace('skräll', '').trim()));
  const nSpik = cellsA.filter((a) => a.split('+').length === 1).length;
  expect(nSpik).toBeGreaterThanOrEqual(1);
  expect(nSpik).toBeLessThanOrEqual(4);
  // Klick på turmatch fäller ut en förklaring i enkla ord
  const turBtn = page.locator('.sb-list .tur-btn').first();
  if (await turBtn.count()) {
    await turBtn.click();
    await expect(page.locator('.sb-list .tur-explain')).toContainText('Varför är det en turmatch?');
    await expect(page.locator('.sb-list .tur-explain .tur-dots span')).toHaveCount(10);
    await page.locator('.sb-list .tur-btn').first().click();
    await expect(page.locator('.sb-list .tur-explain')).toHaveCount(0);
  }
  // De gamla backtestrutorna (Gambling Cabin-systemen) togs bort 2026-10-11; färgrutan finns kvar
  await expect(page.locator('.st-colors').first()).toBeAttached();
  // Bara kupong A (2026-10-24): inget "Gäller"-val, alla krav gäller A
  // Spik X på match 1, halvgardering 1X på match 2, helgardering 1X2 på match 6
  await rows.nth(0).locator('.sb-sign[data-sign="X"]').click();
  await rows.nth(1).locator('.sb-sign[data-sign="1"]').click();
  await rows.nth(1).locator('.sb-sign[data-sign="X"]').click();
  for (const s of ['1', 'X', '2']) await rows.nth(5).locator(`.sb-sign[data-sign="${s}"]`).click();
  await expect(rows.nth(1).locator('.sb-krav-lbl')).toHaveText('1X');
  await expect(page.locator('.sb-scope')).toHaveCount(0);
  // Generera kräver inte att matcherna är låsta (2026-10-12)
  await expect(page.locator('.sb-seal.on')).toHaveCount(0);
  await page.click('#sb-generate');
  const table = page.locator('.sb-table tbody tr');
  await expect(table).toHaveCount(13);
  await expect(table.nth(0).locator('td').nth(1)).toHaveText(/^🔒 X(?: ⚠.*)?$/, { timeout: 240_000 });
  // Tabellen ligger först, kupongkorten (filerna) under den
  const order = await page.locator('.sb-result').evaluate((el) => {
    const t = el.querySelector('.sb-table')!, c = el.querySelector('.sb-coupons')!;
    return !!(t.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
  // Kupongen spelar bara tecken som finns i raderna: krav 1X kan bli 1, X eller 1 + X beroende på strecken
  await expect(table.nth(1).locator('td').nth(1)).toHaveText(/^🔒 (?:1|X|1 \+ X)(?: ⚠.*)?$/);
  await expect(table.nth(5).locator('td').nth(1)).toHaveText(/^🔒 [1X2](?: \+ [1X2])*(?: ⚠.*)?$/);
  await expect(table.nth(3).locator('td').nth(1)).not.toContainText('🔒');
  // Bara kolumnen Kupong A och turkolumnen
  await expect(page.locator('.sb-table thead th')).toHaveText(['#', 'Match', 'Kupong A', 'Tur']);
  // Filkupong (2026-10-11, bara A sedan 2026-10-24): kortet med nedladdning till Egna rader, ingen Gambling Cabin
  await expect(page.locator('.sb-coupon')).toHaveCount(1);
  const card = page.locator('.sb-coupon');
  await expect(card.locator('h3')).toContainText(/Kupong A 500 rader/);
  await expect(card).toContainText(/(minst|≥) 30\s000 kr/);
  await expect(card).not.toContainText('Gambling Cabin');
  await expect(card).not.toContainText('Chans 13 rätt');
  // Öppen omgång: nedladdning av filen; avgjord omgång: texten om att filen går att ladda ner när kupongen är öppen
  if (await card.locator('a[download]').count()) await expect(card.locator('a[download]')).toHaveAttribute('download', /-A\.txt$/);
  else await expect(card).toContainText('Filen går att ladda ner när kupongen är öppen');
  await expect(page.locator('.sb-result')).not.toContainText(/Kupong [BC]\b/);
  // Egen summa (2026-10-12): bara A i åtgärdsraden, 500 kr som standard
  const budgets = page.locator('input[data-file-budget]');
  await expect(budgets).toHaveCount(1);
  await expect(budgets).toHaveValue('500');
  await budgets.fill('300');
  await expect(page.locator('.sb-actionbar')).toHaveClass(/is-dirty/);
  await budgets.fill('500');
  await budgets.dispatchEvent('change');
  // Egen fördelning % (2026-10-12, bara A sedan 2026-10-24): Av visar hur kupongen spelat, På ger en redigerbar rad som ska bli 100 %
  const share = rows.nth(6).locator('.sb-defall');
  await expect(share).toHaveCount(1);
  await expect(share.locator('.sb-defall-line')).toHaveCount(1);
  // Andelen rader på 1/X/2 som en delad stapel med procent, summerar till 100 (2026-12-12)
  await expect(share.locator('.sb-defall-key')).toHaveCount(3);
  const andelar = await share.locator('.sb-defall-key').allTextContents();
  const summa = andelar.reduce((t, x) => t + Number(x.match(/(\d+) %/)![1]), 0);
  expect(Math.abs(summa - 100)).toBeLessThanOrEqual(2);
  expect(await share.locator('.sb-defall-seg').count()).toBeGreaterThanOrEqual(1);
  // Olåst match (Generera kräver inga lås sedan 2026-10-12) går att ändra direkt
  await expect(share.locator('[data-defall-toggle]')).toBeEnabled();
  await rows.nth(6).locator('[data-defall-toggle]').click();
  const shareOn = rows.nth(6).locator('.sb-defall');
  await expect(shareOn.locator('.sb-defall-edit')).toHaveCount(1);
  await shareOn.locator('input[data-defall-sys="A"][data-defall="0"]').fill('99');
  await expect(shareOn.locator('.sb-defall-edit[data-defall-sys="A"]')).toHaveClass(/is-bad/);
  await shareOn.locator('[data-defall-model]').click();
  await expect(rows.nth(6).locator('.sb-defall-edit.is-bad')).toHaveCount(0);
  await expect(rows.nth(6).locator('.sb-defall-sum').first()).toHaveText('100 %');
  await rows.nth(6).locator('[data-defall-toggle]').click();
  await expect(rows.nth(6).locator('.sb-defall-edit')).toHaveCount(0);
  await rows.nth(6).locator('.sb-seal').click();
  await expect(page.locator('.sb-seal.on')).toHaveCount(1);
  // Turmatcher, matcher och vanliga missar är hopfällda – fäll ut vid behov
  await page.locator('.st-history > summary').click();
  await expect(page.locator('.st-miss')).toContainText('Vanliga missar');
  await expect(page.locator('.st-miss-table tbody tr').first()).toBeVisible();
  await page.locator('.st-matches > summary').click();
  await expect(page.locator('.st-match .st-tip.sysb')).toHaveCount(0);
  // Turknapparna skriver aldrig över ett eget krav
  // Öppna turpanelen bara om den är stängd (klick på rubriken stänger en öppen panel)
  if (!(await page.locator('.st-tur').evaluate((el) => (el as HTMLDetailsElement).open))) await page.locator('.st-tur > summary').click();
  const turAdd = page.locator('.sb-tur-add');
  // En turmatch utan eget krav (testet har redan lagt krav på några matcher)
  const freeNrs: string[] = [];
  for (const nr of await turAdd.evaluateAll((els) => els.map((x) => x.getAttribute('data-ev') || ''))) {
    if (!(await page.locator(`.sb-row[data-ev="${nr}"] .sb-sign.on`).count())) freeNrs.push(nr);
  }
  if (freeNrs.length) {
    const nr = freeNrs[0];
    const row = page.locator(`.sb-row[data-ev="${nr}"]`);
    // Lås upp för att kunna ändra (bara om raden är låst – annars skulle klicket låsa den)
    if (/\bon\b/.test((await row.locator('.sb-seal').getAttribute('class')) || '')) await row.locator('.sb-seal').click();
    await row.locator('.sb-sign[data-sign="X"]').click();
    await expect(page.locator(`.sb-tur-add[data-ev="${nr}"]`)).toHaveCount(0);
    await page.locator('.sb-tur-all').click({ timeout: 5_000 }).catch(() => {});
    await expect(row.locator('.sb-krav-lbl')).toHaveText('X');
    await row.locator('.sb-sign[data-sign="X"]').click();
  }
  // Spikarna ligger kvar efter omladdning
  await page.reload();
  await expect(page.locator('.sb-row').nth(0).locator('.sb-sign.on')).toHaveText(/X/, { timeout: 30_000 });
  // Gamla adressen /stryktipset/b går till samma sida
  await page.goto(base + '/stryktipset/b');
  await expect(page).toHaveURL(base + '/stryktipset');
});

test('Europatipset har samma sida via /europatipset', async ({ page }) => {
  test.setTimeout(900_000);
  await page.goto(base + '/europatipset/b');
  await expect(page).toHaveURL(base + '/europatipset');
  await expect(page.locator('#stryktips-view h2')).toContainText('Europatipset', { timeout: 30_000 });
  await expect(page.locator('.sb-row')).toHaveCount(13, { timeout: 300_000 });
  await expect(page.locator('.sb-coupon')).toHaveCount(1, { timeout: 300_000 }); // bara A (fil) sedan 2026-10-24
  await expect(page.locator('.view-tab.active')).toHaveAttribute('data-view', 'europatipset');
  // Krav 1X på sista matchen låses i A
  await page.evaluate(() => localStorage.clear());
  const last = page.locator('.sb-row').nth(12);
  await last.locator('.sb-sign[data-sign="1"]').click();
  await last.locator('.sb-sign[data-sign="X"]').click();
  await page.click('#sb-generate');
  const row = page.locator('.sb-table tbody tr').nth(12);
  await expect(row.locator('td').nth(1)).toHaveText(/^🔒 (?:1|X|1 \+ X)(?: ⚠.*)?$/, { timeout: 300_000 });
  await expect(row.locator('td')).toHaveCount(3);
  await page.evaluate(() => localStorage.clear());
});

// Domarsvit (minst 5 raka segrar/förluster med matchens domare) markeras tydligt på Oddset-tipsen och Stryktipset
const refFlag = (home: string, away: string) => ({
  referee: 'Anthony Taylor', flagged: true,
  home: { team: home, matches: 7, record: { w: 6, d: 0, l: 1 }, streak: { res: 'W', n: 6 }, flag: 'wins', last: [{ date: '2026-01-01', opp: away, home: true, score: '2-0', res: 'W' }] },
  away: { team: away, matches: 7, record: { w: 1, d: 1, l: 5 }, streak: { res: 'L', n: 5 }, flag: 'losses', last: [] },
});

test('Oddset: domarsvit markeras på tipskorten', async ({ page }) => {
  await page.route('**/api/dashboard*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    for (const k of ['bestUpcoming', 'allCandidates']) for (const t of body[k] || []) t.referee = refFlag(t.home, t.away);
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/tips');
  const alert = page.locator('.ref-alert').first();
  const badge = page.locator('.ref-badge').first();
  await expect(alert.or(badge).first()).toBeVisible({ timeout: 30_000 });
  if (await alert.count()) {
    await expect(alert).toContainText('Anthony Taylor');
    await expect(alert).toContainText('6 raka segrar');
    await expect(alert).toContainText('5 raka förluster');
    await expect(alert).toHaveClass(/mixed/);
  }
});

// Uppskjuten match utan nytt datum (Sabadell–Andorra 3 okt 2026): ligger kvar märkt, aldrig bland bästa tipsen
test('Oddset: uppskjuten match visas som "Uppskjuten – nytt datum saknas"', async ({ page }) => {
  let pp: any = null;
  await page.route('**/api/dashboard*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const all = body.allCandidates || [];
    if (all.length) {
      pp = { ...all[0], home: 'Sabadell', away: 'Andorra', match: 'Sabadell vs Andorra', date: '2026-10-03', kickoffUtc: '2026-10-03T16:30:00Z', postponed: true, tipScore: 0.99 };
      body.allCandidates = [pp, ...all];
      body.bestUpcoming = [pp, ...(body.bestUpcoming || [])];
    }
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/tips');
  await expect(page.locator('.cand-row, .tip').first()).toBeVisible({ timeout: 30_000 });
  test.skip(!pp, 'inga tips i listan just nu');
  const id = `${pp.league}|${pp.date}|Sabadell|Andorra`;
  const time = page.locator(`[data-tip-id="${id}"] time.postponed`).first();
  await expect(time).toBeVisible();
  await expect(time).toContainText('Uppskjuten – nytt datum saknas');
  await expect(time).toContainText('var ');
  // Hög tipScore men uppskjuten: aldrig i gruppen "dagens bästa"/"bästa tips" (får ligga märkt under sin liga)
  const topIds = await page.locator('#tips').evaluate((root) => {
    const head = [...root.querySelectorAll('h3.tip-group-head')].find((h) => /bästa/.test(h.textContent || ''));
    const ids: string[] = [];
    for (let el = head?.nextElementSibling; el && el.tagName !== 'H3'; el = el.nextElementSibling) ids.push(el.getAttribute('data-tip-id') || '');
    return ids;
  });
  expect(topIds).not.toContain(id);
});

test('Stryktipset: domarsvit markeras på matcherna', async ({ page }) => {
  await page.route('**/api/stryktips', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    for (const p of body.products || []) for (const e of p.events || []) e.refereeStreak = refFlag(e.home, e.away);
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/stryktipset');
  const badge = page.locator('#stryktips-view .ref-badge').first();
  await expect(badge).toBeVisible({ timeout: 30_000 });
  await expect(badge).toContainText('domarsvit');
  await expect(badge).toHaveAttribute('title', /Anthony Taylor.*6 raka segrar.*5 raka förluster/);
});

test('Oddset: knappen Domare bredvid Duellanalys visar domarstatistik för engelska matcher', async ({ page }) => {
  // API: ligasnitt och alla ligans domare för en riktig engelsk match
  const dash = await (await fetch(base + '/api/dashboard')).json();
  const eng = [...(dash.allCandidates || [])].find((t: any) => ['PL', 'CH', 'EL1'].includes(t.league) && !t.postponed && t.date >= new Date().toLocaleDateString('sv-SE')); // kommande, inte uppskjuten
  test.skip(!eng, 'inga engelska matcher i tipsen just nu');
  const qs = new URLSearchParams({ league: eng.league, date: eng.date, home: eng.home, away: eng.away });
  const api = await (await fetch(`${base}/api/referees?${qs}`)).json();
  expect(api.leagueAvg.yellowPg).toBeGreaterThan(1);
  expect(api.leagueAvg.foulsPg).toBeGreaterThan(10);
  expect(api.referees.length).toBeGreaterThan(5);
  expect(api.referees[0]).toHaveProperty('yellowVsAvg');
  expect((await fetch(`${base}/api/referees?league=XX&date=2026-10-10&home=A&away=B`)).status).toBe(404);

  // GUI: bara den engelska matchen som kort, knappen ligger direkt efter Duellanalys
  await page.route('**/api/dashboard*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    body.bestUpcoming = [eng];
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/tips');
  // Bästa tipsen överst hämtas även ur alla kandidater: välj just den engelska matchens kort
  const card = page.locator(`.tip[data-tip-id="${eng.league}|${eng.date}|${eng.home}|${eng.away}"]:has(.btn-referee)`).first();
  await expect(card).toBeVisible({ timeout: 30_000 });
  // Första klassen är knappens krok (resten är ds-btn-klasser)
  const order = await card.locator('.tip-actions button').evaluateAll((els) => els.map((e) => e.classList[0]));
  expect(order[order.indexOf('btn-matchup') + 1]).toBe('btn-referee');
  await card.locator('.btn-referee').click();
  await expect(card.locator('.rf-wrap')).toBeVisible({ timeout: 30_000 });
  await expect(card.locator('.rf-all summary')).toContainText('Alla domare i');
  await expect(card.locator('.rf-table tfoot')).toContainText('Ligasnitt');
  await expect(card.locator('.rf-stats')).toContainText(/ligasnitt|ligan/i);
  // Tabellen i matchpanelen har samma säsongsval (årets som standard) och klickbara domare
  await expect(card.locator('.rf-all [data-rf-season] option:checked')).toContainText('(i år)');
  expect(api.teamRecs).toBeTruthy();
});

test('Matchens domarpanel: domarens alla matcher med vardera laget, inbördes möten markeras', async ({ page }) => {
  const dash = await (await fetch(base + '/api/dashboard')).json();
  const eng = [...(dash.allCandidates || [])].find((t: any) => ['PL', 'CH', 'EL1'].includes(t.league) && !t.postponed && t.date >= new Date().toLocaleDateString('sv-SE')); // kommande, inte uppskjuten
  test.skip(!eng, 'inga engelska matcher i tipsen just nu');
  const games = (opp: string) => [
    { date: '2026-09-01', league: eng.league, opp, home: true, score: '2-1', res: 'W', yc: 2 },
    { date: '2026-03-01', league: eng.league, opp: 'Annat lag', home: false, score: '0-0', res: 'D', yc: null },
    { date: '2025-11-01', league: eng.league, opp: 'Tredje laget', home: true, score: '0-1', res: 'L', yc: 1 },
  ];
  const side = (team: string, opp: string) => ({ team, matches: 3, record: { w: 1, d: 1, l: 1 }, streak: { res: 'W', n: 1 }, flag: null, yellowPg: 1.5, last: [], games: games(opp) });
  await page.route('**/api/dashboard*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    body.bestUpcoming = [eng];
    await route.fulfill({ response: res, json: body });
  });
  await page.route('**/api/referees?*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    body.teams = { home: 'Hemma', away: 'Borta' };
    body.referee = { referee: 'Test Domare', key: 't domare', matches: 30, yellowPg: 3.5, otherLeagues: false, home: side('Hemma', 'Borta'), away: side('Borta', 'Hemma') };
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/tips');
  const card = page.locator('.tip:has(.btn-referee)').first();
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.locator('.btn-referee').click();
  const teams = card.locator('.rf-teams .rf-team');
  await expect(teams).toHaveCount(2, { timeout: 30_000 });
  await expect(teams.first().locator('.rf-teamgames summary')).toContainText('Alla 3 matcher med domaren');
  await expect(teams.first().locator('.rf-teamgames tbody tr')).toHaveCount(3);
  // Inbördes mötet (mot det andra laget) markeras och listas ovanför
  await expect(teams.first().locator('tr.rf-involved')).toHaveCount(1);
  await expect(teams.first().locator('tr.rf-involved')).toContainText('2-1');
  await expect(card.locator('.rf-h2h')).toContainText('Inbördes med domaren');
});

test('Ligaraden: Domare sist i raden visar ligans domare, sortering och filter på gula/röda/straffar', async ({ page }) => {
  await page.goto(base + '/tips');
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/tips');
  await page.click('.filter-pill[data-group="england"]');
  const sub = page.locator('#league-sub .filter-pill');
  await expect(sub.last()).toHaveAttribute('data-refleague', '');
  await sub.last().click();
  const view = page.locator('#ref-league');
  // Domartabellen (kommande matcher med domare ligger i en egen tabell .rf-appt ovanför)
  const table = view.locator('.rf-table:not(.rf-appt)');
  await expect(table).toBeVisible({ timeout: 30_000 });
  await expect(view).toContainText('Ligasnitt');
  await expect(view.locator('.rf-stats')).toContainText('Straffar per match');
  // 1 / X / 2 ska stå på en rad (ingen radbrytning i värdet)
  const x12 = view.locator('.rf-stat-1x2 .rf-v');
  const lh = await x12.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight) || 24);
  expect((await x12.boundingBox())!.height).toBeLessThan(lh * 1.5);
  await expect(table.locator('thead')).toContainText('Straffar');
  // Röda/m och Straffar/m är borttagna (ointressanta)
  await expect(table.locator('thead')).not.toContainText('Röda/m');
  await expect(table.locator('thead')).not.toContainText('Straffar/m');
  // Sortera på straffar: fallande, sedan stigande vid nytt klick
  await view.locator('.rf-chip[data-rf-sort="pen"]').click();
  await expect(view.locator('.rf-chip[data-rf-sort="pen"]')).toContainText('▼');
  await view.locator('.rf-chip[data-rf-sort="pen"]').click();
  await expect(view.locator('.rf-chip[data-rf-sort="pen"]')).toContainText('▲');
  // Filter: bara domare med fler gula än snittet
  const before = await table.locator('tbody tr').count();
  await view.locator('.rf-chip[data-rf-filter="yellow"]').click();
  await expect(view.locator('.rf-chip[data-rf-filter="yellow"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await table.locator('tbody tr').count()).toBeLessThanOrEqual(before);
  for (const txt of await table.locator('tbody tr td:nth-child(4) .rf-diff').allTextContents()) expect(txt.startsWith('+')).toBeTruthy();
  await view.locator('.rf-chip[data-rf-filter="yellow"]').click();

  // Säsong: årets som standard, äldre valbara – rubrik, ligasnitt och tabell följer valet
  const season = view.locator('[data-rf-season]');
  await expect(season.locator('option:checked')).toContainText('(i år)');
  await expect(view.locator('.rf-league-sub')).toContainText('säsongen');
  const nowAvg = await table.locator('tfoot td').nth(1).textContent();
  const prevId = await season.locator('option').nth(1).getAttribute('value');
  await season.selectOption(prevId!);
  await expect(view.locator('.rf-league-sub')).toContainText(await season.locator('option:checked').textContent() as string);
  expect(Number(await table.locator('tfoot td').nth(1).textContent())).toBeGreaterThan(Number(nowAvg));
  // Sorteringen ligger kvar när säsongen byts
  await expect(view.locator('.rf-chip[data-rf-sort="pen"]')).toContainText('▲');
  await season.selectOption('all');
  await expect(view.locator('.rf-league-sub')).toContainText('senaste 3 säsongerna');
  await season.selectOption(prevId!);

  // Klick på domaren: alla matcher hen dömt den säsongen, med resultat
  const ref = table.locator('.rf-ref').first();
  const n = Number(await table.locator('tbody tr:has(.rf-ref) td:nth-child(2)').first().textContent());
  await ref.click();
  await expect(ref).toHaveAttribute('aria-expanded', 'true');
  const games = view.locator('.rf-games-row .rf-games-table tbody tr');
  await expect(games).toHaveCount(n);
  await expect(games.first().locator('td:nth-child(3)')).toHaveText(/^\d+–\d+$/);
  await expect(view.locator('.rf-games-sum')).toContainText(`${n} matcher`);
  // Hemmasegrar markeras: lika många markerade rader som siffran i sammanfattningen
  const homeWins = Number((await view.locator('.rf-homewin-key').textContent())!.match(/\d+/)![0]);
  await expect(view.locator('.rf-games-row tr.rf-homewin')).toHaveCount(homeWins);
  await ref.click();
  await expect(view.locator('.rf-games-row')).toHaveCount(0);
  // Byt liga i vyn och stäng
  await view.locator('[data-ref-tab="CH"]').click();
  await expect(view.locator('.rf-name')).toContainText('Championship', { timeout: 30_000 });
  await view.locator('[data-ref-close]').click();
  await expect(view).toBeHidden();
});

test('Ligans domarvy kraschar inte om servern skickar gamla svaret (seasons som tal)', async ({ page }) => {
  // En gammal, ej omstartad server gav seasons: 3 och inga reports -> "(d.seasons || []).find is not a function"
  await page.route('**/api/refleague?*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, seasons: 3, reports: undefined } });
  });
  await page.goto(base + '/tips');
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/tips');
  await page.click('.filter-pill[data-group="england"]');
  await page.locator('#league-sub .filter-pill').last().click();
  const view = page.locator('#ref-league');
  // Domartabellen (kommande matcher med domare ligger i en egen tabell .rf-appt ovanför)
  const table = view.locator('.rf-table:not(.rf-appt)');
  await expect(table).toBeVisible({ timeout: 30_000 });
  await expect(view).not.toContainText('is not a function');
  await expect(view.locator('[data-rf-season]')).toHaveCount(0);
});

test('Alla kandidater fälls ut när man går in i en liga', async ({ page }) => {
  await page.goto(base + '/tips');
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/tips');
  await page.waitForSelector('#league-filters .filter-pill[data-group], #league-filters .filter-pill[data-league]:not([data-league="ALL"])', { timeout: 30_000 });
  await expect(page.locator('#cand-wrap')).not.toHaveAttribute('open', '');
  await page.click('.filter-pill[data-group="england"]');
  await expect(page.locator('#cand-wrap')).toHaveAttribute('open', '');
  await expect(page.locator('#candidates .cand-row').first()).toBeVisible({ timeout: 30_000 });
  // Även efter omladdning med sparad liga
  await page.reload();
  await expect(page.locator('#cand-wrap')).toHaveAttribute('open', '', { timeout: 30_000 });
});

test('Oddset: tipskortet har raden Kort Ö/U med domare och spela från för 3.5/4.5/5.5', async ({ page }) => {
  const cards = {
    line: 4.5, pick: 'OVER 4.5', confidence: 0.56, expCards: 4.9, leagueAvg: 4.1, dataTo: new Date().toISOString().slice(0, 10),
    pOver: { '3.5': 0.75, '4.5': 0.56, '5.5': 0.36 }, referee: { name: 'Anthony Taylor', matches: 40, cardsPg: 5.2, factor: 1.15 },
  };
  await page.route('**/api/dashboard*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    for (const k of ['bestUpcoming', 'allCandidates']) for (const t of body[k] || []) t.tips = {
      ...t.tips,
      '1X2': { pick: '2', confidence: 0.421, probs: { home: 0.325, draw: 0.254, away: 0.421 } },
      BTTS: { pick: 'JA', confidence: 0.538, pYes: 0.538 },
      OU25: { ...(t.tips?.OU25 || {}), pick: 'OVER 2.5', confidence: 0.527, pOver: 0.527 },
      CARDS: cards,
      BOTH_CARDS: { pick: 'JA', pYes: 0.8, confidence: 0.8 },
    };
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/tips');
  const row = page.locator('tr[data-mkt="CARDS"]').first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(row.locator('td.mkt')).toHaveText('Kort 4.5');
  await expect(row.locator('.odd-pill.is-tip')).toContainText('Ö');
  await expect(row).toContainText('Proj. 4,9 kort');
  await expect(row).toContainText('Anthony Taylor 5,2/match');
  // Spela från = (1 + 8 %) / chans: 4.5 Ö 1.08/0.56 = 1.93, 3.5 U 1.08/0.25 = 4.32, 5.5 Ö 1.08/0.36 = 3
  await expect(row).toContainText('4.5: Ö 1.93');
  await expect(row).toContainText('3.5: Ö 1.44 / U 4.32');
  await expect(row).toContainText('5.5: Ö 3 /');
  await expect(row.locator('td.val')).toContainText('spela från 1.93');
  await expect(row.locator('td.num')).toHaveText('56%');
  // Klick på U visar under-linjens värde och chans: 1 - 0.56 = 44 %, spela från 1.08/0.44 = 2.45
  await row.locator('.odd-pill[data-key="under"]').click();
  await expect(row.locator('td.val')).toContainText('spela från 2.45');
  await expect(row.locator('td.num')).toHaveText('44%');
  await row.locator('.odd-pill[data-key="over"]').click();
  await expect(row.locator('td.num')).toHaveText('56%');
  // Båda lagen får kort: Ja 1.08/0.8 = 1.35, Nej 1.08/0.2 = 5.4
  const both = page.locator('tr[data-mkt="BOTH_CARDS"]').first();
  await expect(both.locator('td.mkt')).toHaveText('Båda kort');
  await expect(both.locator('.odd-pill.is-tip')).toContainText('JA');
  await expect(both).toContainText('Spela från – Ja 1.35 / Nej 5.4');
  await expect(both.locator('td.val')).toContainText('spela från 1.35');
  await expect(both.locator('td.num')).toHaveText('80%');
  await both.locator('.odd-pill[data-key="bc-no"]').click();
  await expect(both.locator('td.val')).toContainText('spela från 5.4');
  await expect(both.locator('td.num')).toHaveText('20%');
  // 1X2: chansen för alla tre tecknen (bara data), valt tecken i fetstil; BTTS: varje utfall har sin egen chans
  const x12 = page.locator('#tips tr[data-mkt="1X2"]').first();
  await expect(x12.locator('td.num .ch3')).toHaveText(['1 33%', 'X 25%', '2 42%']);
  await expect(x12.locator('td.num .ch3.is-sel')).toHaveText('2 42%');
  await x12.locator('.odd-pill[data-key="home"]').click();
  await expect(x12.locator('td.num .ch3.is-sel')).toHaveText('1 33%');
  await x12.locator('.odd-pill[data-key="draw"]').click();
  await expect(x12.locator('td.num .ch3.is-sel')).toHaveText('X 25%');
  const btts = page.locator('#tips tr[data-mkt="BTTS"]').first();
  await expect(btts.locator('td.num')).toHaveText('54%');
  await btts.locator('.odd-pill[data-key="btts-no"]').click();
  await expect(btts.locator('td.num')).toHaveText('46%');
  const ou = page.locator('#tips tr[data-mkt="OU25"]').first();
  await expect(ou.locator('td.num')).toHaveText('53%');
  await ou.locator('.odd-pill[data-key="under"]').click();
  await expect(ou.locator('td.num')).toHaveText('47%');
});

test('Oddset: bästa tipsen överst kommer från kommande omgång, även utan värdetips', async ({ page }) => {
  // Allsvenskan: inget värdetips i omgången 9–12 okt, ett värdetips 24 okt. Överst ska omgångens bästa kandidater stå.
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
  await page.route('**/api/dashboard*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const src = [...(body.allCandidates || []), ...(body.bestUpcoming || [])][0];
    const mk = (home: string, away: string, date: string, tipScore: number, p1 = 0.65, odds = 1.6) => ({
      ...src, postponed: false, matchStatus: null, league: 'AS', home, away, match: `${home} vs ${away}`, date, kickoffUtc: `${date}T13:00:00Z`, tipScore,
      tips: { ...src.tips, '1X2': { pick: '1', confidence: p1 } },
      pro: { ...src.pro, verdicts: {}, odds: { home: odds, draw: 3.5, away: 5, over25: 1.9, under25: 1.9 } },
    });
    body.allCandidates = [mk('Goteborg', 'Vasteras SK', day(5), 0.4, 0.62), mk('Hammarby', 'Djurgarden', day(7), 0.9, 0.7), mk('Malmo FF', 'Kalmar', day(8), 0.7, 0.66)];
    body.bestUpcoming = [mk('Sirius', 'AIK', day(20), 0.5)];
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/tips');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('betting.valueOnly', '0'); });
  await page.goto(base + '/tips');
  const head = page.locator('#tips .tip-group-head').first();
  await expect(head).toContainText('Omgången', { timeout: 30_000 });
  await expect(head).toContainText('3 matcher');
  // Högst 1X2-chans först
  await expect(page.locator('#tips .tip').first()).toContainText('Hammarby');
});

test('Oddset: bästa tips = 1X2 över 60 %, högst 3, i läget Alla bara odds över 1.4', async ({ page }) => {
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
  await page.route('**/api/dashboard*', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const src = [...(body.allCandidates || []), ...(body.bestUpcoming || [])][0];
    const mk = (home: string, p1: number, odds: number) => ({
      ...src, postponed: false, matchStatus: null, league: 'AS', home, away: 'Borta', match: `${home} vs Borta`, date: day(5), kickoffUtc: `${day(5)}T13:00:00Z`, tipScore: 0.6,
      tips: { ...src.tips, '1X2': { pick: '1', confidence: p1 } },
      pro: { ...src.pro, verdicts: {}, odds: { home: odds, draw: 3.5, away: 5, over25: 1.9, under25: 1.9 } },
    });
    body.allCandidates = [
      mk('Lag60', 0.6, 1.8), // exakt 60 % räcker inte
      mk('Lag59', 0.59, 2.0),
      mk('Lag75Lagodds', 0.75, 1.3), // odds under 1.4 i läget Alla
      mk('Lag14', 0.72, 1.4), // exakt 1.4 räcker inte
      mk('Lag61', 0.61, 1.9),
      mk('Lag63', 0.63, 1.7),
    ];
    body.bestUpcoming = [];
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(base + '/tips');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('betting.valueOnly', '0'); });
  await page.goto(base + '/tips');
  const head = page.locator('#tips .tip-group-head').first();
  await expect(head).toContainText('bästa', { timeout: 30_000 });
  // Bara två klarar kraven: färre än 3 visas
  await expect(head).toContainText('2 matcher');
  const titles = await page.locator('#tips .tip h3.match').evaluateAll((els) => els.slice(0, 2).map((e) => e.textContent));
  expect(titles[0]).toContain('Lag63');
  expect(titles[1]).toContain('Lag61');
});
