# 2. Bundesliga (BL2) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-11-27. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/BL2.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 306 | 48,0 % | 45,7 % | +2,4 pe (0,8) | 46,1 % | 74 / 85 | modell (inga odds) |
| 2026/27 | 108 | 52,8 % | 44,7 % | +8,1 pe (1,7) | 47,2 % | 29 / 22 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 1,7). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 306 | 49,7 % | 46,5 % | 1,1 | 23,9 % | 26,2 % | −0,9 |
| 2023/24 | 306 | 51,0 % | 47,7 % | 1,2 | 23,2 % | 25,0 % | −0,7 |
| 2024/25 | 306 | 42,8 % | 48,5 % | −2,0 | 28,1 % | 25,2 % | 1,2 |
| 2025/26 | 306 | 50,3 % | 46,7 % | 1,3 | 24,2 % | 25,7 % | −0,6 |
| 2026/27 | 108 | 49,1 % | 46,5 % | 0,5 | 26,9 % | 24,8 % | 0,5 |

### 2026/27: vad gick fel

- Kryss: 29 av 108 (26,9 %) mot väntat 26,7 (z 0,5).
- Hemmafavoriter vann 41 av 78 (väntat 37,4), bortafavoriter 12 av 30 (väntat 12,8), favoriter ≥ 60 % 5 av 8 (väntat 5,1).
- Lag sämst mot oddsen (poäng mot förväntat): Holstein Kiel −8,2 (12 m), Dresden −4,3 (12 m), Hannover −4,0 (12 m), St Pauli −3,6 (12 m).
- Lag bäst mot oddsen: Hertha +14,9 (12 m), Kaiserslautern +6,2 (12 m), Nurnberg +5,9 (12 m), Magdeburg +5,4 (12 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 19 matcher: grundmodellen rätt 5, oddsen rätt 8.
- Dixon-Coles och oddsen var oense i 19 matcher: DC rätt 7.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Jämn match (favorit < 45 %) | 960 / 511 | −0,1 pe (−0,1) | +4,1 pe (1,9) | −0,9 pe (−0,6) | −0,1 pe (−0,1) | ingen säker effekt |
| Omgång 1–5 | 270 / 180 | +0,9 pe (0,3) | +3,7 pe (1,0) | +0,9 pe (0,3) | −2,5 pe (−0,8) | ingen säker effekt |
| Oddsen rör sig bort från favoriten (öppning → stängning) | 725 / 362 | −4,0 pe (−2,2) | −2,6 pe (−1,0) | +1,5 pe (0,9) | +3,8 pe (1,7) | ingen säker effekt |
| Bortafavorit | 514 / 282 | −2,9 pe (−1,4) | +0,8 pe (0,3) | +0,8 pe (0,4) | +0,9 pe (0,3) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/BL2.md](../ligor/BL2.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn 44,4 % mot väntat 46,4 %. Grundmodellen och oddsen var oense i 11 matcher, och oddsen hade rätt 5 gånger mot grundmodellens 2.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
