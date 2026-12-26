// Samma lag i alla källor: källans lag-ID (ESPN, 365scores, Flashscore ...) -> ett gemensamt lag (config/team-sources.json).
// Lag kopplas på ID, aldrig på namn, när kopplingen väl är gjord. En koppling lärs bara från en match som SÄKERT är samma
// match i båda källorna (samma dag, samma resultat, båda lagnamnen lika). Ett lag får aldrig hamna ihop med en motståndare
// (spelat mot varandra = olika lag), och ett källID som pekar på två olika lag är en konflikt som inte används.
import { nameScore } from './match-context.mjs';

export const key = (src, id) => `${src}:${id}`;

/** Lagnamnslikhet 0..1, symmetrisk (bästa av båda hållen). */
export const teamScore = (a, b) => Math.max(nameScore(a, null, b), nameScore(b, null, a));

/** Flashscores matchadress -> lagens [{ slug, id }] (adressen har lagen i bokstavsordning, inte hemma/borta). */
export function flashscoreTeams(url) {
  const m = new URL(url).pathname.match(/\/match\/football\/([^/]+)-([A-Za-z0-9]{8})\/([^/]+)-([A-Za-z0-9]{8})\/?/);
  return m ? [{ slug: m[1], id: m[2] }, { slug: m[3], id: m[4] }] : null;
}

/** Hemma/borta för Flashscores lag: den tilldelning där slugarna liknar lagnamnen mest. Null om det är oklart. */
export function flashscoreSides(url, home, away) {
  const t = flashscoreTeams(url);
  if (!t) return null;
  const n = (s) => s.replace(/-/g, ' ');
  const straight = teamScore(n(t[0].slug), home) + teamScore(n(t[1].slug), away);
  const swapped = teamScore(n(t[1].slug), home) + teamScore(n(t[0].slug), away);
  if (Math.abs(straight - swapped) < 0.3) return null;
  return straight > swapped ? { h: t[0].id, a: t[1].id } : { h: t[1].id, a: t[0].id };
}

/**
 * Register. groups: gruppnummer -> { names: Set, keys: Set }. byKey: "källa:id" -> grupp. rivals: par av grupper som
 * mött varandra. Används i minnet; toJSON/fromJSON för filen.
 */
export class TeamSources {
  constructor() { this.byKey = new Map(); this.groups = new Map(); this.rivals = new Set(); this.conflicts = []; this.next = 1; }

  group(src, id) { return this.byKey.get(key(src, id)) ?? null; }

  #ensure(src, id, name) {
    const k = key(src, id);
    let g = this.byKey.get(k);
    if (!g) { g = this.next++; this.groups.set(g, { keys: new Set([k]), names: new Set() }); this.byKey.set(k, g); }
    if (name) this.groups.get(g).names.add(name);
    return g;
  }

  #rival(a, b) { return this.rivals.has(`${Math.min(a, b)}|${Math.max(a, b)}`); }

  /** Lagen i en match har mött varandra: får aldrig slås ihop. */
  played(src, hId, hName, aId, aName) {
    const a = this.#ensure(src, hId, hName), b = this.#ensure(src, aId, aName);
    if (a !== b) this.rivals.add(`${Math.min(a, b)}|${Math.max(a, b)}`);
  }

  /** Två lag som är olika klubbar (t.ex. olika ID i vårt register): får aldrig slås ihop. */
  different(srcA, idA, nameA, srcB, idB, nameB) {
    const a = this.#ensure(srcA, idA, nameA), b = this.#ensure(srcB, idB, nameB);
    if (a !== b) this.rivals.add(`${Math.min(a, b)}|${Math.max(a, b)}`);
  }

  /** Samma lag i två källor. Vägras (konflikt) om lagen mött varandra. Returnerar true om kopplat. */
  same(srcA, idA, nameA, srcB, idB, nameB, why = '') {
    const a = this.#ensure(srcA, idA, nameA), b = this.#ensure(srcB, idB, nameB);
    if (a === b) return true;
    if (this.#rival(a, b)) { this.conflicts.push({ a: key(srcA, idA), b: key(srcB, idB), nameA, nameB, why }); return false; }
    // Slå ihop b in i a
    const ga = this.groups.get(a), gb = this.groups.get(b);
    for (const k of gb.keys) { ga.keys.add(k); this.byKey.set(k, a); }
    for (const n of gb.names) ga.names.add(n);
    this.groups.delete(b);
    for (const r of [...this.rivals]) {
      const [x, y] = r.split('|').map(Number);
      if (x === b || y === b) { this.rivals.delete(r); const o = x === b ? y : x; this.rivals.add(`${Math.min(a, o)}|${Math.max(a, o)}`); }
    }
    return true;
  }

  /** Samma lag i källa A och B? true/false/null (okänt). */
  isSame(srcA, idA, srcB, idB) {
    const a = this.group(srcA, idA), b = this.group(srcB, idB);
    if (a == null || b == null) return null;
    if (a === b) return true;
    return this.#rival(a, b) ? false : null;
  }

  /** ID:t för laget i en annan källa (första), eller null. */
  idIn(src, id, other) {
    const g = this.group(src, id);
    if (g == null) return null;
    const k = [...this.groups.get(g).keys].find((x) => x.startsWith(`${other}:`));
    return k ? k.slice(other.length + 1) : null;
  }

  toJSON() {
    return {
      note: 'Samma lag i alla källor (scripts/lib/team-sources.mjs, npm run lag:kallor). Ett lag = en lista källID (källa:id) och namnen källorna använt. Lärs bara från säkert samma match. rivals = lag som mött varandra (slås aldrig ihop).',
      teams: [...this.groups.values()].filter((g) => g.keys.size > 1 || g.names.size).map((g) => ({ ids: [...g.keys].sort(), names: [...g.names].sort() })),
      rivals: [...this.rivals].map((r) => r.split('|').map((g) => [...this.groups.get(Number(g))?.keys ?? []][0]).filter(Boolean)).filter((r) => r.length === 2),
      conflicts: this.conflicts,
    };
  }

  static fromJSON(doc) {
    const t = new TeamSources();
    for (const x of doc?.teams ?? []) {
      const [first, ...rest] = x.ids;
      const [s, ...i] = first.split(':');
      for (const k of rest) { const [s2, ...i2] = k.split(':'); t.same(s, i.join(':'), null, s2, i2.join(':'), null); }
      const g = t.group(s, i.join(':')) ?? t.#ensure(s, i.join(':'));
      for (const n of x.names ?? []) t.groups.get(g).names.add(n);
    }
    for (const [a, b] of doc?.rivals ?? []) {
      const [s1, ...i1] = a.split(':'), [s2, ...i2] = b.split(':');
      const ga = t.group(s1, i1.join(':')), gb = t.group(s2, i2.join(':'));
      if (ga && gb && ga !== gb) t.rivals.add(`${Math.min(ga, gb)}|${Math.max(ga, gb)}`);
    }
    return t;
  }
}

/**
 * Lär kopplingar från en match som finns i två källor. m = { src, h, a, hid, aid, d, k, hg, ag } per källa.
 * Säkert samma match: samma resultat, avspark inom 3 h (om båda har tid), och minst ett lag säkert samma (redan kopplat eller
 * namn ≥ 0,7) medan det andra inte är känt som ett annat lag (och liknar ≥ 0,3 om avsparkstid saknas). Ett lag spelar bara en match åt gången, så
 * motståndaren är då också samma (Internazionale = Inter Milan). Annars lärs inget.
 */
export function learnMatch(ts, x, y) {
  ts.played(x.src, x.hid, x.h, x.aid, x.a);
  ts.played(y.src, y.hid, y.h, y.aid, y.a);
  if (x.hg == null || x.hg !== y.hg || x.ag !== y.ag) return false;
  if (x.k && y.k && Math.abs(Date.parse(x.k) - Date.parse(y.k)) > 3 * 3600e3) return false;
  const side = (ix, nx, iy, ny) => {
    const known = ts.isSame(x.src, ix, y.src, iy);
    return { known, sc: known === true ? 1 : known === false ? -1 : teamScore(nx, ny) };
  };
  const h = side(x.hid, x.h, y.hid, y.h), a = side(x.aid, x.a, y.aid, y.a);
  // Med avspark i båda: det osäkra laget får ha helt annat namn (bara inte känt som ett annat lag). Utan: likna ≥ 0,3.
  const floor = x.k && y.k ? 0 : 0.3;
  if (h.sc < floor || a.sc < floor || Math.max(h.sc, a.sc) < 0.7) return false;
  const why = `${x.d} ${x.h}–${x.a} ${x.hg}-${x.ag}`;
  return ts.same(x.src, x.hid, x.h, y.src, y.hid, y.h, why) && ts.same(x.src, x.aid, x.a, y.src, y.aid, y.a, why);
}
