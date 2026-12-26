# MLS (MLS) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-25. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/MLS.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 540 | 48,3 % | 47,9 % | +0,5 pe (0,2) | 44,3 % | 135 / 144 | modell (inga odds) |
| 2026/27 | 538 | 50,7 % | 49,5 % | +1,3 pe (0,6) | 47,2 % | 132 / 133 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,6). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022 | 489 | 48,3 % | 49,7 % | −0,6 | 24,7 % | 25,3 % | −0,3 |
| 2023 | 521 | 47,0 % | 49,3 % | −1,0 | 29,2 % | 25,5 % | 1,9 |
| 2024 | 522 | 46,2 % | 50,3 % | −1,9 | 24,9 % | 24,6 % | 0,1 |
| 2025 | 540 | 49,8 % | 49,2 % | 0,3 | 25,0 % | 24,8 % | 0,1 |
| 2026 | 538 | 51,1 % | 50,5 % | 0,3 | 24,5 % | 23,8 % | 0,4 |

### 2026: vad gick fel

- Kryss: 132 av 538 (24,5 %) mot väntat 127,9 (z 0,4).
- Hemmafavoriter vann 222 av 426 (väntat 221,1), bortafavoriter 53 av 112 (väntat 50,7), favoriter ≥ 60 % 68 av 104 (väntat 69,0).
- Lag sämst mot oddsen (poäng mot förväntat): Los Angeles FC −13,8 (37 m), CF Montreal −10,5 (34 m), San Diego FC −9,8 (34 m), Atlanta Utd −8,3 (34 m).
- Lag bäst mot oddsen: New England Revolution +19,1 (40 m), Nashville SC +15,8 (36 m), Charlotte +11,8 (38 m), FC Dallas +10,6 (37 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Omgång 1–5 | 654 / 304 | −2,0 pe (−1,0) | −2,4 pe (−0,8) | +1,0 pe (0,6) | −0,8 pe (−0,3) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 1433 / 780 | +0,4 pe (0,3) | −3,4 pe (−1,9) | −0,8 pe (−0,7) | +1,9 pe (1,2) | ingen säker effekt |
| Bortafavorit | 549 / 322 | −2,9 pe (−1,4) | +2,1 pe (0,8) | −0,8 pe (−0,4) | +0,2 pe (0,1) | ingen säker effekt |
| Storfavorit (≥ 70 %) | 122 / 51 | +2,8 pe (0,7) | −0,2 pe (−0,0) | −2,6 pe (−0,8) | −0,6 pe (−0,1) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/MLS.md](../ligor/MLS.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn (odds) träffar 49,7 % mot väntat 50,4 %. Webben visade 45,0 % från grundmodellen: grundmodellen och oddsen var oense i 55 matcher, och då hade oddsen rätt 22 gånger mot grundmodellens 13.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
