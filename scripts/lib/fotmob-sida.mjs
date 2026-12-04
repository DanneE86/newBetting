// Reserv för FotMob när API:et (www.fotmob.com/api/data/…) svarar 401 (sedan 2026-12-04): samma data ligger i
// den öppna webbsidans __NEXT_DATA__ och läses med Playwright (Chromium), en sida i taget.
//   leagues?id=X[&season=S]  -> /leagues/X/overview?season=S      pageProps
//   matchDetails?matchId=X   -> /match/X                          pageProps (general, header, content)
//   teams?id=X               -> /teams/X/overview                 pageProps.fallback['team-X']
//   playerData?id=X          -> /players/X                        pageProps.data
// Övriga anrop (playerStats, matches, search/suggest) saknar reserv. Webbläsaren stängs efter IDLE_MS utan anrop,
// så att skripten kan avslutas. Saknas Playwright/Chromium (t.ex. i molnet) blir svaret null.
const SITE = 'https://www.fotmob.com';
const IDLE_MS = 8000;
const GAP_MS = 800; // paus mellan sidor: snällt mot sajten

/** API-adress -> { page, pick } eller null om reserv saknas. Exporteras för testerna. */
export function pageFor(apiUrl) {
  const u = new URL(apiUrl);
  const kind = u.pathname.replace(/^\/api\/data\//, '');
  const q = u.searchParams;
  if (kind === 'leagues' && q.get('id')) {
    const s = q.get('season');
    return { kind, page: `${SITE}/leagues/${q.get('id')}/overview${s ? `?season=${encodeURIComponent(s)}` : ''}`, pick: (pp) => pp };
  }
  if (kind === 'matchDetails' && q.get('matchId')) return { kind, page: `${SITE}/match/${q.get('matchId')}`, pick: (pp) => pp };
  if (kind === 'teams' && q.get('id')) {
    const id = q.get('id');
    return { kind, page: `${SITE}/teams/${id}/overview`, pick: (pp) => pp?.fallback?.[`team-${id}`] ?? null };
  }
  if (kind === 'playerData' && q.get('id')) return { kind, page: `${SITE}/players/${q.get('id')}`, pick: (pp) => pp?.data ?? null };
  return null;
}

let browser = null;
let starting = null;
let idleTimer = null;
let queue = Promise.resolve();
let unavailable = false;

async function getBrowser() {
  if (browser) return browser;
  starting ??= import('playwright').then(({ chromium }) => chromium.launch()).then((b) => (browser = b));
  try { return await starting; } finally { starting = null; }
}

function armIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { const b = browser; browser = null; b?.close().catch(() => {}); }, IDLE_MS);
}

/** Hämtar API-adressens data ur FotMobs webbsida. null om ingen reserv, ingen webbläsare eller ingen data. */
export function fotmobPage(apiUrl) {
  const target = pageFor(apiUrl);
  if (!target || unavailable) return Promise.resolve(null);
  const run = async () => {
    clearTimeout(idleTimer);
    let page;
    try {
      const b = await getBrowser();
      page = await b.newPage();
      const res = await page.goto(target.page, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      if (!res || res.status() >= 400) return null;
      const pp = await page.evaluate(() => {
        const t = document.getElementById('__NEXT_DATA__')?.textContent;
        return t ? JSON.parse(t)?.props?.pageProps ?? null : null;
      });
      return target.pick(pp) ?? null;
    } catch (e) {
      if (/Cannot find (module|package)|Executable doesn't exist/i.test(String(e?.message))) unavailable = true;
      return null;
    } finally {
      await page?.close().catch(() => {});
      await new Promise((r) => setTimeout(r, GAP_MS));
      armIdle();
    }
  };
  const p = queue.then(run, run);
  queue = p.catch(() => null);
  return p;
}
