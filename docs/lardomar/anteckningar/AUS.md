# A-League (AUS) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-11-27. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/AUS.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 110 | 37,3 % | 46,3 % | −9,1 pe (−1,9) | 32,7 % | 35 / 34 | modell (inga odds) |
| 2026/27 | 29 | 44,8 % | 46,3 % | −1,5 pe (−0,2) | 48,3 % | 12 / 4 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −0,2). Tipsen träffar sämre än att alltid tippa hemma – granska.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 12 | 33,3 % | 45,2 % | −0,8 | 41,7 % | 25,2 % | 1,3 |

### 2026/27: vad gick fel

- Kryss: 5 av 12 (41,7 %) mot väntat 3,0 (z 1,3).
- Hemmafavoriter vann 4 av 9 (väntat 4,3), bortafavoriter 0 av 3 (väntat 1,2), favoriter ≥ 60 % 1 av 2 (väntat 1,3).
- Grundmodellen och oddsen var oense i 3 matcher: grundmodellen rätt 0, oddsen rätt 0.
- Dixon-Coles och oddsen var oense i 6 matcher: DC rätt 3.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/AUS.md](../ligor/AUS.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
