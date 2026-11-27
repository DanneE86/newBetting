# K League 1 (KR) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-11-27. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/KR.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 178 | 42,7 % | 43,6 % | −0,9 pe (−0,3) | 41,6 % | 46 / 56 | modell (inga odds) |
| 2026/27 | 216 | 39,4 % | 41,7 % | −2,4 pe (−0,7) | 32,4 % | 73 / 58 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −0,7). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 12 | 41,7 % | 44,3 % | −0,2 | 41,7 % | 27,3 % | 1,1 |

### 2026/27: vad gick fel

- Kryss: 5 av 12 (41,7 %) mot väntat 3,3 (z 1,1).
- Hemmafavoriter vann 5 av 10 (väntat 4,5), bortafavoriter 0 av 2 (väntat 0,8), favoriter ≥ 60 % 0 av 0 (väntat 0,0).
- Grundmodellen och oddsen var oense i 2 matcher: grundmodellen rätt 0, oddsen rätt 1.
- Dixon-Coles och oddsen var oense i 2 matcher: DC rätt 0.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/KR.md](../ligor/KR.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
