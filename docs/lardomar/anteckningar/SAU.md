# Saudi Pro League (SAU) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/SAU.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 252 | 57,5 % | 56,2 % | +1,4 pe (0,5) | 45,2 % | 59 / 48 | modell (inga odds) |
| 2026/27 | 133 | 57,1 % | 54,0 % | +3,1 pe (0,8) | 42,9 % | 34 / 23 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,8). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 25 | 72,0 % | 58,9 % | 1,4 | 12,0 % | 20,8 % | −1,1 |

### 2026/27: vad gick fel

- Kryss: 3 av 25 (12,0 %) mot väntat 5,2 (z −1,1).
- Hemmafavoriter vann 11 av 14 (väntat 8,2), bortafavoriter 7 av 11 (väntat 6,5), favoriter ≥ 60 % 11 av 11 (väntat 8,2).
- Lag sämst mot oddsen (poäng mot förväntat): Al Faisaly −2,9 (3 m), Al Ettifaq −2,2 (4 m), Neom SC −1,4 (3 m), Abha −0,9 (3 m).
- Lag bäst mot oddsen: Al Shabab +4,8 (3 m), Al Nassr +2,5 (3 m), Al Hilal +1,8 (4 m), Al Taawoun +1,3 (4 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 14 matcher: grundmodellen rätt 4, oddsen rätt 6.
- Dixon-Coles och oddsen var oense i 7 matcher: DC rätt 3.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/SAU.md](../ligor/SAU.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
