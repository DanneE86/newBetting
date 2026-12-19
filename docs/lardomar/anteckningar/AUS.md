# A-League (AUS) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/AUS.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 110 | 34,5 % | 47,1 % | −12,5 pe (−2,7) | 32,7 % | 35 / 37 | modell (inga odds) |
| 2026/27 | 41 | 41,5 % | 47,4 % | −5,9 pe (−0,8) | 36,6 % | 14 / 10 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −0,8). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 20 | 35,0 % | 45,2 % | −0,9 | 35,0 % | 25,4 % | 1,0 |

### 2026/27: vad gick fel

- Kryss: 7 av 20 (35,0 %) mot väntat 5,1 (z 1,0).
- Hemmafavoriter vann 5 av 15 (väntat 7,0), bortafavoriter 2 av 5 (väntat 2,1), favoriter ≥ 60 % 1 av 2 (väntat 1,3).
- Lag sämst mot oddsen (poäng mot förväntat): Adelaide United FC −3,3 (3 m), Melbourne Victory −2,1 (4 m), Western Sydney Wanderers FC −1,9 (4 m), Central Coast Mariners FC −1,3 (3 m).
- Lag bäst mot oddsen: Perth Glory FC +2,4 (3 m), Melbourne City FC +2,4 (3 m), Wellington Phoenix +2,2 (4 m), Auckland FC +2,2 (4 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 7 matcher: grundmodellen rätt 1, oddsen rätt 3.
- Dixon-Coles och oddsen var oense i 10 matcher: DC rätt 5.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/AUS.md](../ligor/AUS.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
