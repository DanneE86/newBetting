# Serie A (SA) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-11-27. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/SA.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 380 | 52,9 % | 50,9 % | +1,9 pe (0,8) | 39,0 % | 99 / 80 | modell (inga odds) |
| 2026/27 | 120 | 60,8 % | 49,6 % | +11,2 pe (2,5) | 47,5 % | 21 / 26 | modell (inga odds) |

Bedömning 2026/27: bättre än tipsens procent lovade (z 2,5). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 380 | 51,6 % | 51,8 % | −0,1 | 26,3 % | 26,1 % | 0,1 |
| 2023/24 | 380 | 55,5 % | 51,5 % | 1,6 | 29,5 % | 26,3 % | 1,4 |
| 2024/25 | 380 | 53,9 % | 52,2 % | 0,7 | 28,4 % | 26,7 % | 0,8 |
| 2025/26 | 380 | 54,2 % | 52,2 % | 0,8 | 26,1 % | 27,0 % | −0,4 |
| 2026/27 | 120 | 63,3 % | 53,6 % | 2,2 | 17,5 % | 25,0 % | −1,9 |

### 2026/27: vad gick fel

- Kryss: 21 av 120 (17,5 %) mot väntat 30,0 (z −1,9).
- Hemmafavoriter vann 46 av 70 (väntat 38,7), bortafavoriter 30 av 50 (väntat 25,6), favoriter ≥ 60 % 32 av 36 (väntat 24,9).
- Lag sämst mot oddsen (poäng mot förväntat): Udinese −7,4 (12 m), Fiorentina −6,9 (12 m), Venezia −5,8 (12 m), Sassuolo −4,4 (12 m).
- Lag bäst mot oddsen: Lazio +12,9 (12 m), Frosinone +6,5 (12 m), Roma +6,3 (12 m), Milan +5,4 (12 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 17 matcher: grundmodellen rätt 3, oddsen rätt 7.
- Dixon-Coles och oddsen var oense i 6 matcher: DC rätt 1.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Storfavorit (≥ 70 %) | 343 / 117 | +2,4 pe (1,1) | +2,9 pe (0,7) | −1,9 pe (−1,0) | +0,1 pe (0,0) | ingen säker effekt |
| Omgång 1–5 | 304 / 200 | +4,5 pe (1,7) | +0,1 pe (0,0) | −1,2 pe (−0,5) | +2,1 pe (0,7) | ingen säker effekt |
| Bortafavorit | 881 / 471 | +4,0 pe (2,4) | +7,0 pe (3,1) | +0,1 pe (0,1) | −2,5 pe (−1,2) | ingen säker effekt |
| Oddsen rör sig bort från favoriten (öppning → stängning) | 840 / 423 | −0,8 pe (−0,5) | +1,8 pe (0,8) | +0,3 pe (0,2) | +0,3 pe (0,2) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 699 / 454 | +0,5 pe (0,3) | +1,5 pe (0,7) | +0,9 pe (0,5) | +2,6 pe (1,2) | ingen säker effekt |
| Målsnål match (över 2,5 < 45 %) | 252 / 469 | +2,6 pe (0,8) | +1,1 pe (0,5) | −1,4 pe (−0,5) | +3,0 pe (1,4) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/SA.md](../ligor/SA.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn 58,0 % mot väntat 52,1 %. Liga-kalibreringen av öppningsodds (hemmalag överprissatta) gäller fortfarande, se ligafilen.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
