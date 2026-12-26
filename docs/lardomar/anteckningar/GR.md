# Super League (GR) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-25. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/GR.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 236 | 51,3 % | 52,2 % | −0,9 pe (−0,3) | 41,1 % | 65 / 50 | modell (inga odds) |
| 2026/27 | 105 | 62,9 % | 54,2 % | +8,7 pe (1,9) | 48,6 % | 23 / 16 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 1,9). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 240 | 50,8 % | 54,7 % | −1,2 | 30,0 % | 26,3 % | 1,3 |
| 2023/24 | 240 | 57,5 % | 56,2 % | 0,4 | 25,8 % | 24,4 % | 0,5 |
| 2024/25 | 233 | 51,5 % | 54,9 % | −1,1 | 22,3 % | 25,7 % | −1,2 |
| 2025/26 | 236 | 53,0 % | 55,6 % | −0,8 | 28,4 % | 25,1 % | 1,2 |
| 2026/27 | 105 | 65,7 % | 56,5 % | 2,0 | 21,9 % | 24,4 % | −0,6 |

### 2026/27: vad gick fel

- Kryss: 23 av 105 (21,9 %) mot väntat 25,6 (z −0,6).
- Hemmafavoriter vann 46 av 71 (väntat 39,9), bortafavoriter 24 av 34 (väntat 19,2), favoriter ≥ 60 % 39 av 44 (väntat 32,3).
- Lag sämst mot oddsen (poäng mot förväntat): Atromitos −9,5 (15 m), Volos NFC −9,2 (15 m), Asteras Tripolis −8,5 (15 m), Levadeiakos −7,6 (15 m).
- Lag bäst mot oddsen: OFI Crete +9,2 (15 m), Panathinaikos +9,0 (15 m), Aris +4,9 (15 m), Kifisia +4,4 (15 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 9 matcher: grundmodellen rätt 2, oddsen rätt 4.
- Dixon-Coles och oddsen var oense i 14 matcher: DC rätt 1.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Oddsen rör sig bort från favoriten (öppning → stängning) | 560 / 261 | −5,7 pe (−2,8) | −8,1 pe (−2,7) | +2,9 pe (1,6) | +2,8 pe (1,0) | bekräftad: favoriten överskattad |
| Målsnål match (över 2,5 < 45 %) | 985 / 322 | −4,1 pe (−2,6) | −3,2 pe (−1,2) | +3,9 pe (2,7) | +1,7 pe (0,7) | ingen säker effekt |
| Omgång 1–5 | 221 / 142 | −2,4 pe (−0,7) | −3,8 pe (−1,0) | +4,8 pe (1,6) | +7,7 pe (2,2) | ingen säker effekt |
| Storfavorit (≥ 70 %) | 248 / 176 | +6,6 pe (2,5) | +3,6 pe (1,2) | −3,9 pe (−1,7) | −1,4 pe (−0,5) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 500 / 269 | −5,1 pe (−2,3) | −2,3 pe (−0,8) | +4,4 pe (2,1) | +1,7 pe (0,6) | ingen säker effekt |
| Bortafavorit | 415 / 252 | +2,2 pe (0,9) | +1,5 pe (0,5) | −1,0 pe (−0,5) | −0,9 pe (−0,3) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/GR.md](../ligor/GR.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Bekräftat i ligan: oddsrörelser bort från favoriten (favoriten −5,7 och −8,6 procentenheter mot öppningsoddsen, z −2,8 och −3,0). Senaste oddsen ska styra, och det gör de.
- Webben visade 45,0 % (grundmodellen, 20 matcher). Tipsmotorn ligger på 62,9 % (35 matcher) mot väntat 57,5 %.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
