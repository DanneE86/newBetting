// Webbversion (Cloudflare Pages): laddas före app.js och styr om /api/* till förbyggda
// JSON-filer i /api/ (scripts/build-static-site.mjs). Knappar som kräver servern döljs.
(() => {
  const realFetch = window.fetch.bind(window);
  const json = (status, body) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const readOnly = () =>
    json(403, { error: "Webbversionen är skrivskyddad – data uppdateras när du trycker Hämta i den lokala appen." });

  let analyses = null;
  const loadAnalyses = async () => {
    if (!analyses) analyses = realFetch("/api/analyze.json").then((r) => (r.ok ? r.json() : {}));
    return analyses;
  };
  const matchups = {};
  const loadMatchups = async (league) => {
    if (!matchups[league]) matchups[league] = realFetch(`/api/matchup/${encodeURIComponent(league)}.json`).then((r) => (r.ok ? r.json() : {}));
    return matchups[league];
  };
  const referees = {};
  const loadReferees = async (league) => {
    if (!referees[league]) referees[league] = realFetch(`/api/referees/${encodeURIComponent(league)}.json`).then((r) => (r.ok ? r.json() : {}));
    return referees[league];
  };
  // Startelvor: en fil per liga (Oddset) eller kupong (svs-stryktipset, svs-europatipset), samma gruppering som keyGroup
  const elvor = {};
  const elvaGroup = (key) => {
    const p = String(key).split("|");
    return p[0] === "svs" ? `svs-${p[1]}` : p[0];
  };
  const loadElvor = async (g) => {
    if (!elvor[g]) elvor[g] = realFetch(`/api/startelva/${encodeURIComponent(g)}.json`).then((r) => (r.ok ? r.json() : {}));
    return elvor[g];
  };
  let teams = null;
  const loadTeams = async () => {
    if (!teams) teams = realFetch("/api/team.json").then((r) => (r.ok ? r.json() : {}));
    return teams;
  };

  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith("/api/") || url.pathname.endsWith(".json")) {
      return realFetch(input, init);
    }
    // Hästar "Hämta data": ATG:s strykningar live via /live/atg (functions/live/atg.js), systemen byggs om utan dem
    if (url.pathname === "/api/hastar/fetch" && (init.method || "GET").toUpperCase() === "POST") return hastarScratch(url.searchParams.get("id"));
    if ((init.method || "GET").toUpperCase() !== "GET") return readOnly();

    if (url.pathname === "/api/analyze") {
      const p = url.searchParams;
      const key = [p.get("league"), p.get("date"), p.get("home"), p.get("away")].join("|");
      const hit = (await loadAnalyses())[key];
      return hit ? json(200, hit) : json(404, { error: "Ingen förberäknad analys för matchen" });
    }
    if (url.pathname === "/api/matchup") {
      const p = url.searchParams;
      const key = [p.get("league"), p.get("date"), p.get("home"), p.get("away")].join("|");
      const hit = (await loadMatchups(p.get("league")))[key];
      return hit ? json(200, hit) : json(404, { error: "Ingen förberäknad duellanalys för matchen" });
    }
    if (url.pathname === "/api/refleague") {
      const res = await realFetch(`/api/refleague/${encodeURIComponent(url.searchParams.get("league") || "")}.json`);
      return res.ok ? res : json(404, { error: "Ingen domardata för ligan än" });
    }
    if (url.pathname === "/api/referees") {
      const p = url.searchParams;
      const key = [p.get("league"), p.get("date"), p.get("home"), p.get("away")].join("|");
      const hit = (await loadReferees(p.get("league")))[key];
      return hit ? json(200, hit) : json(404, { error: "Ingen domardata för matchen än" });
    }
    if (url.pathname === "/api/startelva") {
      const key = url.searchParams.get("key") || "";
      const hit = (await loadElvor(elvaGroup(key)))[key];
      return hit ? json(200, hit) : json(404, { error: "Ingen startelva hämtad för matchen än" });
    }
    if (url.pathname === "/api/team") {
      const p = url.searchParams;
      const hit = (await loadTeams())[[p.get("league"), p.get("team"), p.get("opp"), p.get("venue")].join("|")];
      return hit ? json(200, hit) : json(404, { error: "Ingen förberäknad lagdata för matchen" });
    }
    // Hästar: ATG:s kalender nås inte härifrån, så dagens spel = de sparade omgångarna.
    // kommande=1: närmaste sparade omgång från och med fran/datum (stort V-spel före V64/V65).
    if (url.pathname === "/api/hastar/spel") {
      const res = await realFetch("/api/hastar.json", { cache: "no-store" });
      const state = res.ok ? await res.json().catch(() => ({})) : {};
      const analyses = (state.index?.analyses || []).filter((x) => !x.backtestOnly);
      const asGame = (x) => ({ id: x.id, type: x.type, track: x.track || null, status: null, startTime: null });
      const BIG = ["V86", "V85", "V75", "GS75"];
      if (url.searchParams.get("kommande") === "1") {
        const from = url.searchParams.get("fran") || url.searchParams.get("datum") || new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });
        const rows = analyses.filter((x) => x.date >= from).sort((a, b) => a.date.localeCompare(b.date));
        const hit = rows.find((x) => BIG.includes(x.type)) || rows[0];
        const date = hit?.date || from;
        const games = analyses.filter((x) => x.date === date).map(asGame);
        const rank = (t) => (BIG.indexOf(t) < 0 ? 99 : BIG.indexOf(t));
        games.sort((a, b) => rank(a.type) - rank(b.type));
        return json(200, { date, games, upcomingId: hit?.id || null, saved: true });
      }
      const date = url.searchParams.get("datum") || "";
      const games = analyses.filter((x) => x.date === date).map(asGame);
      return json(200, { date, games, saved: true });
    }
    return realFetch(`${url.pathname}.json`, { cache: "no-store" });
  };

  /**
   * Strykningar på webben: läser den publicerade analysen, frågar ATG vilka hästar som är strukna nu och markerar dem.
   * Chans (p) och streck (marketPct) fördelas om på de kvarvarande i avdelningen, värdet räknas om, och kort som pekar
   * på en struken häst tas bort. Hela modellen körs bara i den lokala appen.
   */
  const hastarScratch = async (id) => {
    const res = await realFetch("/api/hastar.json", { cache: "no-store" });
    const state = res.ok ? await res.json().catch(() => null) : null;
    const a = state?.analysis;
    if (!a) return json(404, { error: "Ingen publicerad omgång att uppdatera" });
    if (id && id !== a.id) return json(409, { error: "Webbversionen har bara den publicerade omgången – hämta andra omgångar i den lokala appen." });
    const lr = await realFetch(`/live/atg?id=${encodeURIComponent(a.id)}`, { cache: "no-store" });
    const live = await lr.json().catch(() => ({}));
    if (!lr.ok || live.error) return json(502, { error: live.error || `Kunde inte läsa ATG (HTTP ${lr.status})` });
    const out = applyScratchings(a, live);
    return json(200, { ...state, analysis: out.analysis, liveScratch: { fetchedAt: live.fetchedAt, nya: out.nya } });
  };

  const applyScratchings = (a, live) => {
    const byNr = new Map((live.races || []).map((r) => [r.number, new Set(r.scratched || [])]));
    const gone = new Set();
    const nya = [];
    const races = (a.races || []).map((r) => {
      const s = byNr.get(r.number);
      if (!s) return r;
      const horses = r.horses.map((h) => {
        if (!s.has(h.nr) || h.scratched) return h;
        nya.push({ leg: r.leg, nr: h.nr, horse: h.horse || h.name || null });
        return { ...h, scratched: true };
      });
      for (const h of horses) if (h.scratched) gone.add(`${r.leg}|${h.nr}`);
      if (!horses.some((h, i) => h.scratched && !r.horses[i].scratched)) return r;
      const left = horses.filter((h) => !h.scratched);
      const ps = left.reduce((x, h) => x + (h.p || 0), 0) || 1;
      const ms = left.reduce((x, h) => x + (h.marketPct || 0), 0) || 1;
      return {
        ...r,
        horses: horses.map((h) => {
          if (h.scratched) return h;
          const p = (h.p || 0) / ps;
          const marketPct = h.marketPct == null ? h.marketPct : h.marketPct / ms;
          return { ...h, p, marketPct, value: marketPct > 0 ? p / marketPct : h.value };
        }),
      };
    });
    const keep = (e) => !(e && gone.has(`${e.leg}|${e.nr}`));
    const pick = (x) => (Array.isArray(x) ? x.filter(keep) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, Array.isArray(v) ? v.filter(keep) : v && v.nr != null && !keep(v) ? null : v])) : x);
    return {
      nya,
      analysis: { ...a, races, spikes: pick(a.spikes), upsets: pick(a.upsets), folketMissar: pick(a.folketMissar), vulnerable: pick(a.vulnerable), scratchCheckedAt: live.fetchedAt || null },
    };
  };

  // Ingen server som strömmar loggar: stäng direkt så att GUI:t inte väntar.
  window.EventSource = class {
    constructor() {
      setTimeout(() => this.onmessage?.({ data: JSON.stringify({ type: "done", replay: true, ok: true }) }), 0);
    }
    close() {}
  };

  const style = document.createElement("style");
  style.textContent = `#btn-fetch, #scan-run, .btn-lineup, .se-refresh, #st-fetch, #foot-local { display: none !important; }`;
  document.head.appendChild(style);
})();
