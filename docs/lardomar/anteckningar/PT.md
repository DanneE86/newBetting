# Primeira Liga (PT) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-12. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/PT.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 306 | 56,9 % | 55,6 % | +1,3 pe (0,5) | 41,2 % | 81 / 51 | modell (inga odds) |
| 2026/27 | 116 | 56,0 % | 55,0 % | +1,1 pe (0,2) | 40,5 % | 26 / 25 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,2). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 306 | 63,1 % | 54,2 % | 3,3 | 18,0 % | 25,0 % | −2,9 |
| 2023/24 | 306 | 57,5 % | 54,6 % | 1,1 | 24,5 % | 24,0 % | 0,2 |
| 2024/25 | 306 | 55,6 % | 54,6 % | 0,3 | 25,8 % | 25,1 % | 0,3 |
| 2025/26 | 306 | 57,5 % | 55,9 % | 0,6 | 27,1 % | 24,4 % | 1,1 |
| 2026/27 | 116 | 53,4 % | 56,3 % | −0,7 | 22,4 % | 24,2 % | −0,5 |

### 2026/27: vad gick fel

- Kryss: 26 av 116 (22,4 %) mot väntat 28,0 (z −0,5).
- Hemmafavoriter vann 37 av 70 (väntat 39,8), bortafavoriter 25 av 46 (väntat 25,5), favoriter ≥ 60 % 32 av 44 (väntat 32,9).
- Lag sämst mot oddsen (poäng mot förväntat): Estoril −11,0 (12 m), Guimaraes −7,9 (13 m), Sp Braga −4,3 (13 m), Maritimo −4,2 (12 m).
- Lag bäst mot oddsen: Santa Clara +7,9 (13 m), Porto +7,4 (13 m), Academico Viseu +6,3 (13 m), Arouca +5,0 (13 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 16 matcher: grundmodellen rätt 6, oddsen rätt 4.
- Dixon-Coles och oddsen var oense i 11 matcher: DC rätt 7.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Oddsen rör sig bort från favoriten (öppning → stängning) | 695 / 347 | +2,2 pe (1,2) | −4,3 pe (−1,7) | −2,1 pe (−1,3) | +3,7 pe (1,6) | ingen säker effekt |
| Bortafavorit | 532 / 344 | +6,0 pe (2,9) | +3,9 pe (1,5) | −5,0 pe (−2,7) | +1,2 pe (0,5) | ingen säker effekt |
| Omgång 1–5 | 270 / 182 | +1,2 pe (0,4) | +4,6 pe (1,3) | −0,3 pe (−0,1) | −1,8 pe (−0,6) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 726 / 384 | +2,2 pe (1,2) | +2,8 pe (1,1) | −1,2 pe (−0,7) | +1,7 pe (0,7) | ingen säker effekt |
| Målsnål match (över 2,5 < 45 %) | 806 / 357 | −0,5 pe (−0,3) | −1,3 pe (−0,5) | −0,7 pe (−0,5) | +4,3 pe (1,8) | ingen säker effekt |
| Storfavorit (≥ 70 %) | 350 / 229 | +8,7 pe (4,0) | +7,2 pe (2,6) | −7,4 pe (−3,9) | −3,8 pe (−1,6) | bekräftad: favoriten underskattad |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/PT.md](../ligor/PT.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Bekräftat i ligan: storfavoriter (≥ 70 %) vinner oftare än öppningsoddsen säger (+8,7 och +6,9 procentenheter, z 4,0 och 2,5). Det ändrar inte vilket tecken som tippas, men omdömet Värde på storfavoriter kan vara för försiktigt. Oddstaket 5 och EV-gränsen gäller fortfarande.
- Tipsens träff 2026/27: 46,8 % mot väntat 57,2 % (z −1,8), inom slumpen men nära gränsen. Följ upp efter fler omgångar.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
