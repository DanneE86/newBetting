# Saudi Pro League (SAU) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-25. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/SAU.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 252 | 57,5 % | 56,2 % | +1,4 pe (0,5) | 45,2 % | 59 / 48 | modell (inga odds) |
| 2026/27 | 135 | 57,0 % | 54,2 % | +2,9 pe (0,7) | 42,2 % | 35 / 23 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,7). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 27 | 70,4 % | 59,3 % | 1,2 | 14,8 % | 20,6 % | −0,7 |

### 2026/27: vad gick fel

- Kryss: 4 av 27 (14,8 %) mot väntat 5,6 (z −0,7).
- Hemmafavoriter vann 11 av 15 (väntat 8,7), bortafavoriter 8 av 12 (väntat 7,3), favoriter ≥ 60 % 12 av 12 (väntat 9,0).
- Lag sämst mot oddsen (poäng mot förväntat): Al Faisaly −2,9 (3 m), Al Ettifaq −2,2 (4 m), Al Ittihad −1,5 (4 m), Neom SC −1,4 (3 m).
- Lag bäst mot oddsen: Al Shabab +4,6 (4 m), Al Nassr +2,5 (3 m), Al Hilal +2,2 (5 m), Al Taawoun +1,3 (4 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 14 matcher: grundmodellen rätt 4, oddsen rätt 6.
- Dixon-Coles och oddsen var oense i 7 matcher: DC rätt 3.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/SAU.md](../ligor/SAU.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
