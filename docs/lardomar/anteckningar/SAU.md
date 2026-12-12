# Saudi Pro League (SAU) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-12. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/SAU.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 252 | 57,5 % | 56,2 % | +1,4 pe (0,5) | 45,2 % | 59 / 48 | modell (inga odds) |
| 2026/27 | 124 | 54,8 % | 53,8 % | +1,0 pe (0,2) | 42,7 % | 34 / 22 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,2). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 16 | 56,3 % | 58,6 % | −0,2 | 18,8 % | 21,1 % | −0,2 |

### 2026/27: vad gick fel

- Kryss: 3 av 16 (18,8 %) mot väntat 3,4 (z −0,2).
- Hemmafavoriter vann 7 av 10 (väntat 5,8), bortafavoriter 2 av 6 (väntat 3,6), favoriter ≥ 60 % 6 av 6 (väntat 4,5).
- Grundmodellen och oddsen var oense i 12 matcher: grundmodellen rätt 4, oddsen rätt 4.
- Dixon-Coles och oddsen var oense i 6 matcher: DC rätt 3.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/SAU.md](../ligor/SAU.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
