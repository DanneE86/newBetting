// Spökmatcher i spelschemat: openfootball kan ligga kvar med en gammal match (CH 2026-11-28 "Bristol City vs Wolves"
// när Bristol City spelade West Brom och Wolves Lincoln enligt oddsen). En match utan avsparkstid stryks om något av
// lagen har en annan match med avsparkstid i samma liga inom ett dygn - ett lag spelar inte två ligamatcher samma helg.

const DAY = 86400000;
const near = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) <= DAY;

/** Returnerar { keep, dropped }: dropped = matcher utan avspark som krockar med en bekräftad match för samma lag. */
export function dropClashingFixtures(list) {
  const confirmed = (list ?? []).filter((t) => t.kickoffUtc);
  const dropped = [];
  const keep = (list ?? []).filter((t) => {
    if (t.kickoffUtc) return true;
    const clash = confirmed.find((c) => c !== t && c.league === t.league && near(c.date, t.date)
      && [c.home, c.away].some((x) => x === t.home || x === t.away));
    if (clash) { dropped.push({ match: `${t.home} vs ${t.away}`, date: t.date, league: t.league, clash: `${clash.home} vs ${clash.away}` }); return false; }
    return true;
  });
  return { keep, dropped };
}
