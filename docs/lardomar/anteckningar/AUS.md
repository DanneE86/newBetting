# A-League (AUS) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-12. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/AUS.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 110 | 34,5 % | 47,1 % | −12,5 pe (−2,7) | 32,7 % | 35 / 37 | modell (inga odds) |
| 2026/27 | 35 | 42,9 % | 47,0 % | −4,1 pe (−0,5) | 40,0 % | 13 / 7 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −0,5). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 14 | 35,7 % | 45,1 % | −0,7 | 42,9 % | 25,3 % | 1,5 |

### 2026/27: vad gick fel

- Kryss: 6 av 14 (42,9 %) mot väntat 3,5 (z 1,5).
- Hemmafavoriter vann 4 av 10 (väntat 4,7), bortafavoriter 1 av 4 (väntat 1,7), favoriter ≥ 60 % 1 av 2 (väntat 1,3).
- Grundmodellen och oddsen var oense i 5 matcher: grundmodellen rätt 0, oddsen rätt 2.
- Dixon-Coles och oddsen var oense i 8 matcher: DC rätt 4.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/AUS.md](../ligor/AUS.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
