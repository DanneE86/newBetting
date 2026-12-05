// Cloudflare Pages: live-strykningar från ATG för en sparad V-omgång (/live/atg?id=V75_2026-12-05_6_5).
// Webbversionen kan inte köra hämtningen (ingen server), så "Hämta data" på hästfliken frågar ATG här efter
// strukna hästar och bygger om systemen utan dem (gui/static-mode.js). Kräver inloggning (_middleware.js).
const ID = /^[A-Za-z0-9]+_\d{4}-\d{2}-\d{2}_\d+_\d+$/;

export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!ID.test(id)) return json(400, { error: "Okänt spel-id" });
  const res = await fetch(`https://www.atg.se/services/racinginfo/v1/api/games/${encodeURIComponent(id)}`, { cf: { cacheTtl: 0 } });
  if (!res.ok) return json(502, { error: `ATG svarade ${res.status}` });
  const game = await res.json();
  return json(200, {
    id,
    status: game.status || null,
    fetchedAt: new Date().toISOString(),
    races: (game.races || []).map((r, i) => ({
      leg: i + 1,
      number: r.number,
      scratched: (r.starts || []).filter((s) => s.scratched).map((s) => s.number),
    })),
  });
}

function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
