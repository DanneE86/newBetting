# Serie A (SA) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-25. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/SA.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 380 | 52,4 % | 51,4 % | +0,9 pe (0,4) | 39,0 % | 99 / 82 | modell (inga odds) |
| 2026/27 | 160 | 57,5 % | 52,6 % | +4,9 pe (1,3) | 46,3 % | 31 / 37 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 1,3). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 380 | 51,6 % | 51,8 % | −0,1 | 26,3 % | 26,1 % | 0,1 |
| 2023/24 | 380 | 55,5 % | 51,5 % | 1,6 | 29,5 % | 26,3 % | 1,4 |
| 2024/25 | 380 | 53,9 % | 52,2 % | 0,7 | 28,4 % | 26,7 % | 0,8 |
| 2025/26 | 380 | 54,2 % | 52,2 % | 0,8 | 26,1 % | 27,0 % | −0,4 |
| 2026/27 | 160 | 59,4 % | 53,7 % | 1,5 | 19,4 % | 24,8 % | −1,6 |

### 2026/27: vad gick fel

- Kryss: 31 av 160 (19,4 %) mot väntat 39,6 (z −1,6).
- Hemmafavoriter vann 58 av 94 (väntat 52,1), bortafavoriter 37 av 66 (väntat 33,8), favoriter ≥ 60 % 38 av 47 (väntat 32,9).
- Lag sämst mot oddsen (poäng mot förväntat): Fiorentina −11,0 (16 m), Venezia −6,5 (16 m), Napoli −5,9 (16 m), Udinese −5,5 (16 m).
- Lag bäst mot oddsen: Lazio +16,9 (16 m), Frosinone +7,9 (16 m), Milan +6,5 (16 m), Monza +3,7 (16 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 22 matcher: grundmodellen rätt 6, oddsen rätt 8.
- Dixon-Coles och oddsen var oense i 10 matcher: DC rätt 2.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Storfavorit (≥ 70 %) | 343 / 123 | +2,4 pe (1,1) | +2,4 pe (0,6) | −1,9 pe (−1,0) | +0,1 pe (0,0) | ingen säker effekt |
| Omgång 1–5 | 304 / 200 | +4,5 pe (1,7) | +0,1 pe (0,0) | −1,2 pe (−0,5) | +2,1 pe (0,7) | ingen säker effekt |
| Bortafavorit | 881 / 485 | +4,0 pe (2,4) | +6,5 pe (2,9) | +0,1 pe (0,1) | −2,4 pe (−1,2) | ingen säker effekt |
| Oddsen rör sig bort från favoriten (öppning → stängning) | 840 / 435 | −0,8 pe (−0,5) | +1,3 pe (0,6) | +0,3 pe (0,2) | +0,1 pe (0,0) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 699 / 468 | +0,5 pe (0,3) | +0,9 pe (0,4) | +0,9 pe (0,5) | +3,0 pe (1,4) | ingen säker effekt |
| Målsnål match (över 2,5 < 45 %) | 252 / 471 | +2,6 pe (0,8) | +0,9 pe (0,4) | −1,4 pe (−0,5) | +3,0 pe (1,5) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/SA.md](../ligor/SA.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn 58,0 % mot väntat 52,1 %. Liga-kalibreringen av öppningsodds (hemmalag överprissatta) gäller fortfarande, se ligafilen.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
