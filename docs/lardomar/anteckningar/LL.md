# La Liga (LL) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/LL.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 380 | 52,9 % | 52,1 % | +0,8 pe (0,3) | 48,9 % | 93 / 86 | modell (inga odds) |
| 2026/27 | 162 | 54,3 % | 52,5 % | +1,8 pe (0,5) | 40,7 % | 43 / 31 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,5). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 380 | 53,4 % | 51,1 % | 0,9 | 23,4 % | 26,8 % | −1,5 |
| 2023/24 | 380 | 55,5 % | 51,7 % | 1,5 | 28,2 % | 26,3 % | 0,8 |
| 2024/25 | 380 | 56,1 % | 52,4 % | 1,5 | 25,5 % | 26,5 % | −0,5 |
| 2025/26 | 380 | 54,5 % | 50,6 % | 1,6 | 24,5 % | 26,4 % | −0,9 |
| 2026/27 | 162 | 54,3 % | 54,8 % | −0,1 | 26,5 % | 24,0 % | 0,8 |

### 2026/27: vad gick fel

- Kryss: 43 av 162 (26,5 %) mot väntat 38,9 (z 0,8).
- Hemmafavoriter vann 57 av 111 (väntat 61,5), bortafavoriter 30 av 51 (väntat 27,2), favoriter ≥ 60 % 42 av 53 (väntat 39,1).
- Lag sämst mot oddsen (poäng mot förväntat): Malaga −9,2 (16 m), Celta −7,1 (16 m), Levante −3,8 (16 m), Getafe −3,7 (16 m).
- Lag bäst mot oddsen: Betis +6,4 (16 m), Barcelona +6,2 (17 m), Sevilla +4,7 (16 m), Ath Madrid +4,1 (17 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 19 matcher: grundmodellen rätt 5, oddsen rätt 8.
- Dixon-Coles och oddsen var oense i 14 matcher: DC rätt 3.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Målsnål match (över 2,5 < 45 %) | 969 / 517 | +0,9 pe (0,6) | −0,8 pe (−0,4) | +1,4 pe (1,0) | +1,0 pe (0,5) | ingen säker effekt |
| Omgång 1–5 | 306 / 203 | −2,6 pe (−1,0) | +4,4 pe (1,3) | +2,7 pe (1,1) | −1,0 pe (−0,3) | ingen säker effekt |
| Oddsen rör sig bort från favoriten (öppning → stängning) | 799 / 410 | −2,4 pe (−1,4) | +2,4 pe (1,0) | +1,3 pe (0,8) | +0,1 pe (0,1) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 865 / 508 | −0,2 pe (−0,1) | +2,4 pe (1,1) | +3,1 pe (2,0) | +2,3 pe (1,1) | ingen säker effekt |
| Bortafavorit | 721 / 387 | −0,1 pe (−0,0) | +3,7 pe (1,5) | +0,8 pe (0,5) | +2,4 pe (1,1) | ingen säker effekt |
| Storfavorit (≥ 70 %) | 237 / 154 | −4,3 pe (−1,6) | +11,8 pe (3,5) | +1,5 pe (0,6) | −8,3 pe (−2,9) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/LL.md](../ligor/LL.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn 55,1 % mot väntat 53,4 %. Webben visade 51,0 % från grundmodellen.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
