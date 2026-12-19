# Serie B (SB) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/SB.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 380 | 47,6 % | 46,5 % | +1,1 pe (0,5) | 45,0 % | 112 / 87 | modell (inga odds) |
| 2026/27 | 170 | 40,6 % | 45,8 % | −5,2 pe (−1,4) | 41,8 % | 51 / 50 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −1,4). Tipsen träffar sämre än att alltid tippa hemma – granska.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 380 | 42,6 % | 44,5 % | −0,8 | 32,1 % | 29,9 % | 1,0 |
| 2023/24 | 380 | 45,5 % | 45,0 % | 0,2 | 32,1 % | 29,8 % | 1,0 |
| 2024/25 | 380 | 43,4 % | 44,4 % | −0,4 | 33,9 % | 30,6 % | 1,4 |
| 2025/26 | 380 | 49,2 % | 46,7 % | 1,0 | 31,1 % | 29,2 % | 0,8 |
| 2026/27 | 170 | 43,5 % | 46,7 % | −0,8 | 30,0 % | 28,3 % | 0,5 |

### 2026/27: vad gick fel

- Kryss: 51 av 170 (30,0 %) mot väntat 48,0 (z 0,5).
- Hemmafavoriter vann 56 av 124 (väntat 60,0), bortafavoriter 18 av 46 (väntat 19,4), favoriter ≥ 60 % 12 av 13 (väntat 8,4).
- Lag sämst mot oddsen (poäng mot förväntat): Virtus Entella −8,2 (17 m), Vicenza −7,5 (17 m), Verona −7,3 (17 m), Empoli −6,9 (17 m).
- Lag bäst mot oddsen: Palermo +7,3 (17 m), Sudtirol +5,7 (17 m), Modena +5,6 (17 m), Mantova +5,5 (17 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 33 matcher: grundmodellen rätt 11, oddsen rätt 11.
- Dixon-Coles och oddsen var oense i 23 matcher: DC rätt 5.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Målsnål match (över 2,5 < 45 %) | 1178 / 712 | −1,1 pe (−0,7) | −4,0 pe (−2,2) | +4,1 pe (3,1) | +5,1 pe (2,9) | bekräftad: kryss underskattat |
| Omgång 1–5 | 306 / 205 | +3,4 pe (1,2) | −4,1 pe (−1,2) | +1,4 pe (0,5) | +2,8 pe (0,9) | ingen säker effekt |
| Oddsen rör sig bort från favoriten (öppning → stängning) | 985 / 465 | −5,6 pe (−3,5) | −5,1 pe (−2,2) | +5,7 pe (3,9) | +4,0 pe (1,9) | bekräftad: favoriten överskattad |
| Jämn match (favorit < 45 %) | 1295 / 746 | −0,8 pe (−0,6) | −3,7 pe (−2,1) | +4,3 pe (3,4) | +5,8 pe (3,4) | bekräftad: kryss underskattat |
| Bortafavorit | 493 / 331 | +1,0 pe (0,4) | −0,2 pe (−0,1) | +3,4 pe (1,6) | +2,3 pe (0,9) | ingen säker effekt |
| Uppflyttad favorit | 66 / 37 | −4,4 pe (−0,7) | −3,9 pe (−0,5) | +2,6 pe (0,5) | +10,8 pe (1,4) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/SB.md](../ligor/SB.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Bekräftat i ligan (träning före 2023/24, kontroll 2023/24–): kryss är underprissatt i målsnåla matcher (över 2,5 < 45 %, z 3,1 och 3,0) och i jämna matcher (favorit < 45 %, z 3,4 och 3,3). Det används redan i liga-kalibreringen av Oddset-oddsen (kryssparametern) och syns i omdömet Värde på kryss. En kryssregel för själva tipset prövades och gav ingen högre träff (tröskel 0 valdes på träningen).
- Oddsrörelser bort från favoriten är bekräftade (favoriten −5,6 och −5,2 procentenheter, z −3,5 och −2,3). Det fångas genom att tipset bygger på de senaste oddsen.
- Tipsens träff 2026/27: 46,0 % mot väntat 46,3 % (z 0,0).
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
