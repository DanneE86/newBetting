// Underspelade hästar: skattar och bakkör UNDERSPELAD i scripts/lib/trav-model.mjs.
//   chans ∝ streck · exp(β·x) per lopp (villkorad logit, strecket som utgångspunkt), x = log(modell/streck),
//   log(vinnarodds/streck), streck < 5 % (+ valfria: hist5, forand). Testår tränas bara på åren före.
//   node scripts/hastar-underspelad.mjs [faktorer...]            ärlig bakkörning 2024–2026
//   ALLA=1 node scripts/hastar-underspelad.mjs modell odds lag5  slutvikter på alla år
// Kräver data/hastar/historik/skrallmissar-cache.json.gz (node scripts/hastar-skrallmissar.mjs --cache).
import zlib from "node:zlib";
import fs from "node:fs";
const c = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL("../data/hastar/historik/skrallmissar-cache.json.gz", import.meta.url))));
const races = [];
for (const g of c.games)
  for (const L of g.legs) {
    const hs = L.horses.filter((h) => h.streck > 0 && h.pMkt > 0 && h.odds > 0);
    if (hs.length < 4 || !L.winners?.length) continue;
    const s = hs.reduce((a, h) => a + h.streck, 0);
    const io = hs.reduce((a, h) => a + 1 / h.odds, 0);
    const pm = hs.reduce((a, h) => a + h.pMkt, 0);
    races.push({
      year: g.date.slice(0, 4), leg: L.leg, auto: L.startMethod === "auto",
      horses: hs.map((h) => {
        const st = h.streck / s, op = 1 / h.odds / io, pk = h.pMkt / pm;
        const ao = h.avgOdds5 > 0 ? 1 / h.avgOdds5 : null;
        return { st, op, pk, win: L.winners.includes(h.nr) ? 1 : 0, z: h.z, father: h.father, post: h.post, ao };
      }),
    });
  }
const FEATS = {
  modell: (h) => Math.log(h.pk / h.st),
  odds: (h) => Math.log(h.op / h.st),
  lag5: (h) => (h.st < 0.05 ? 1 : 0),
  hist5: (h) => (h.ao ? Math.max(-3, Math.min(3, Math.log(h.ao / h.st))) : 0),
  forand: (h) => h.z?.forandringar ?? 0,
};
const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FEATS);
for (const r of races) for (const h of r.horses) h.x = keys.map((k) => FEATS[k](h));
function fit(train) {
  const b = keys.map(() => 0);
  for (let it = 0; it < 300; it++) {
    const g = b.map(() => 0), H = b.map(() => 0);
    for (const r of train) {
      const w = r.horses.map((h) => h.st * Math.exp(h.x.reduce((a, x, j) => a + x * b[j], 0)));
      const W = w.reduce((a, x) => a + x, 0);
      const ex = keys.map((_, j) => r.horses.reduce((a, h, i) => a + (w[i] / W) * h.x[j], 0));
      for (const [i, h] of r.horses.entries()) for (let j = 0; j < keys.length; j++) {
        g[j] += (h.win - w[i] / W) * h.x[j];
        H[j] += (w[i] / W) * (h.x[j] - ex[j]) ** 2;
      }
    }
    for (let j = 0; j < b.length; j++) b[j] += g[j] / (H[j] + 1e-9) * 0.7;
  }
  return b;
}
const pred = (r, b) => {
  const w = r.horses.map((h) => h.st * Math.exp(h.x.reduce((a, x, j) => a + x * b[j], 0)));
  const W = w.reduce((a, x) => a + x, 0);
  return w.map((x) => x / W);
};
const years = process.env.ALLA ? ["2027"] : ["2024", "2025", "2026"];
const all = [];
let ll = 0, llS = 0, n = 0;
for (const y of years) {
  const b = fit(races.filter((r) => r.year < y));
  console.log(y, "β", keys.map((k, j) => `${k}=${b[j].toFixed(3)}`).join(" "));
  for (const r of races.filter((r) => r.year === y)) {
    const p = pred(r, b);
    r.horses.forEach((h, i) => { all.push({ leg: r.leg, y, st: h.st, p: p[i], k: p[i] / h.st, win: h.win, op: h.op, pk: h.pk }); if (h.win) { ll -= Math.log(p[i]); llS -= Math.log(h.st); n++; } });
  }
}
console.log(`logloss/lopp: underspelad ${(ll / n).toFixed(4)} streck ${(llS / n).toFixed(4)}  (${n} lopp)`);
// A/E mot strecket per kvot-grupp, streck 2–25 %
const groups = [[0, 0.7], [0.7, 0.9], [0.9, 1.1], [1.1, 1.3], [1.3, 1.6], [1.6, 2], [2, 99]];
for (const [lo, hi] of groups) {
  const per = years.map((y) => {
    const s = all.filter((a) => a.y === y && a.st >= 0.02 && a.st < 0.25 && a.k >= lo && a.k < hi);
    const w = s.reduce((a, x) => a + x.win, 0), e = s.reduce((a, x) => a + x.st, 0);
    return { n: s.length, ae: w / e };
  });
  console.log(`kvot ${lo}-${hi}: ` + per.map((p, i) => `${years[i]} n=${p.n} A/E=${p.ae.toFixed(2)}`).join(" | "));
}
// Jämför: gamla regeln (modell ≥1,5× streck 3–20 %) och odds-regeln
for (const [name, f] of [["gammal modell≥1,5", (a) => a.st >= 0.03 && a.st < 0.2 && a.pk >= 1.5 * a.st], ["odds≥1,6 <15%", (a) => a.st < 0.15 && a.op >= 1.6 * a.st], ["ny k≥1,3 3–20%", (a) => a.st >= 0.03 && a.st < 0.2 && a.k >= 1.3], ["ny k≥1,5 2–20%", (a) => a.st >= 0.02 && a.st < 0.2 && a.k >= 1.5]]) {
  const per = years.map((y) => { const s = all.filter((a) => a.y === y && f(a)); const w = s.reduce((a, x) => a + x.win, 0), e = s.reduce((a, x) => a + x.st, 0); return `${y} n=${s.length} vinn=${w} A/E=${(w / e).toFixed(2)}`; });
  console.log(name.padEnd(20), per.join(" | "));
}
for (const [nm, f] of [["avd 1", (a) => a.leg === 1], ["avd 2-3", (a) => a.leg >= 2 && a.leg <= 3], ["avd 4+", (a) => a.leg >= 4]]) {
  const s = all.filter((a) => f(a) && a.st >= 0.02 && a.st < 0.2 && a.k >= 1.5); const w = s.reduce((a, x) => a + x.win, 0), e = s.reduce((a, x) => a + x.st, 0);
  const s2 = all.filter((a) => f(a) && a.st >= 0.02 && a.st < 0.2 && a.pk >= 1.5*a.st); const w2 = s2.reduce((a, x) => a + x.win, 0), e2 = s2.reduce((a, x) => a + x.st, 0);
  console.log(nm, `ny k≥1,5: n=${s.length} A/E=${(w / e).toFixed(2)} | bara modell: n=${s2.length} A/E=${(w2/e2).toFixed(2)}`);
}
