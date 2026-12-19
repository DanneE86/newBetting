# Superligaen (DK) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/DK.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 192 | 51,6 % | 50,6 % | +1,0 pe (0,3) | 41,7 % | 45 / 48 | modell (inga odds) |
| 2026/27 | 102 | 52,9 % | 49,6 % | +3,4 pe (0,7) | 45,1 % | 30 / 18 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,7). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 193 | 45,6 % | 48,1 % | −0,7 | 28,0 % | 26,0 % | 0,6 |
| 2023/24 | 193 | 51,3 % | 51,5 % | −0,0 | 25,4 % | 25,1 % | 0,1 |
| 2024/25 | 192 | 50,0 % | 50,3 % | −0,1 | 28,1 % | 24,8 % | 1,1 |
| 2025/26 | 192 | 53,1 % | 51,4 % | 0,5 | 23,4 % | 24,1 % | −0,2 |
| 2026/27 | 102 | 54,9 % | 53,4 % | 0,3 | 29,4 % | 23,4 % | 1,4 |

### 2026/27: vad gick fel

- Kryss: 30 av 102 (29,4 %) mot väntat 23,9 (z 1,4).
- Hemmafavoriter vann 38 av 63 (väntat 34,6), bortafavoriter 18 av 39 (väntat 19,9), favoriter ≥ 60 % 18 av 29 (väntat 19,6).
- Lag sämst mot oddsen (poäng mot förväntat): Lyngby −7,8 (17 m), Sonderjyske −5,5 (17 m), Brondby −4,3 (17 m), Aarhus −3,9 (17 m).
- Lag bäst mot oddsen: Midtjylland +7,7 (17 m), Viborg +5,1 (17 m), Horsens +3,9 (17 m), Odense +3,9 (17 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 22 matcher: grundmodellen rätt 8, oddsen rätt 10.
- Dixon-Coles och oddsen var oense i 9 matcher: DC rätt 2.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Jämn match (favorit < 45 %) | 1027 / 233 | −1,0 pe (−0,6) | +2,2 pe (0,7) | +1,0 pe (0,7) | −3,2 pe (−1,1) | ingen säker effekt |
| Omgång 1–5 | 363 / 122 | −3,0 pe (−1,2) | +4,3 pe (1,0) | +2,2 pe (0,9) | −2,7 pe (−0,7) | ingen säker effekt |
| Bortafavorit | 824 / 253 | −0,4 pe (−0,2) | +0,2 pe (0,1) | +0,6 pe (0,4) | +0,8 pe (0,3) | ingen säker effekt |
| Storfavorit (≥ 70 %) | 96 / 39 | +3,8 pe (0,8) | −7,5 pe (−1,1) | −2,0 pe (−0,5) | +9,6 pe (1,6) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/DK.md](../ligor/DK.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn 50,0 % mot väntat 54,1 % (54 matcher), inom slumpen.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
