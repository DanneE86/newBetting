# Pro League (BE) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-25. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/BE.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 311 | 44,4 % | 49,2 % | −4,9 pe (−1,8) | 40,5 % | 79 / 94 | modell (inga odds) |
| 2026/27 | 135 | 54,8 % | 50,8 % | +4,0 pe (1,0) | 48,1 % | 30 / 31 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 1,0). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 306 | 55,2 % | 52,0 % | 1,2 | 22,2 % | 24,5 % | −0,9 |
| 2023/24 | 312 | 53,2 % | 52,5 % | 0,3 | 26,0 % | 24,1 % | 0,8 |
| 2024/25 | 312 | 53,2 % | 50,9 % | 0,8 | 28,8 % | 25,2 % | 1,5 |
| 2025/26 | 311 | 46,3 % | 50,0 % | −1,3 | 25,4 % | 25,6 % | −0,1 |
| 2026/27 | 135 | 59,3 % | 51,9 % | 1,8 | 22,2 % | 24,4 % | −0,6 |

### 2026/27: vad gick fel

- Kryss: 30 av 135 (22,2 %) mot väntat 33,0 (z −0,6).
- Hemmafavoriter vann 49 av 83 (väntat 45,2), bortafavoriter 31 av 52 (väntat 24,9), favoriter ≥ 60 % 28 av 36 (väntat 24,8).
- Lag sämst mot oddsen (poäng mot förväntat): Kortrijk −7,7 (15 m), St Truiden −6,0 (15 m), RAAL La Louviere −3,8 (15 m), Mechelen −3,3 (15 m).
- Lag bäst mot oddsen: St. Gilloise +7,8 (15 m), Anderlecht +7,0 (15 m), Gent +6,4 (15 m), Charleroi +4,6 (15 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 23 matcher: grundmodellen rätt 5, oddsen rätt 12.
- Dixon-Coles och oddsen var oense i 22 matcher: DC rätt 4.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Oddsen rör sig bort från favoriten (öppning → stängning) | 642 / 373 | −4,8 pe (−2,5) | −3,9 pe (−1,5) | +0,7 pe (0,4) | +5,9 pe (2,6) | ingen säker effekt |
| Bortafavorit | 573 / 372 | +2,8 pe (1,4) | +2,3 pe (0,9) | −3,2 pe (−1,8) | −1,3 pe (−0,6) | ingen säker effekt |
| Omgång 1–5 | 258 / 170 | −2,9 pe (−0,9) | +3,1 pe (0,8) | −3,5 pe (−1,3) | +0,7 pe (0,2) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 529 / 394 | −1,7 pe (−0,8) | −0,2 pe (−0,1) | −0,2 pe (−0,1) | +4,5 pe (2,0) | ingen säker effekt |
| Storfavorit (≥ 70 %) | 146 / 68 | +1,0 pe (0,3) | +3,5 pe (0,7) | −1,5 pe (−0,5) | −1,1 pe (−0,2) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/BE.md](../ligor/BE.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
