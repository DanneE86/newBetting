# Brasileirão Série B (BR2) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-11-27. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/BR2.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 323 | 42,7 % | 45,9 % | −3,1 pe (−1,1) | 44,0 % | 101 / 84 | modell (inga odds) |
| 2026/27 | 381 | 47,2 % | 44,0 % | +3,3 pe (1,3) | 45,1 % | 100 / 101 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 1,3). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 45 | 57,8 % | 50,8 % | 1,0 | 20,0 % | 26,2 % | −1,0 |

### 2026/27: vad gick fel

- Kryss: 9 av 45 (20,0 %) mot väntat 11,8 (z −1,0).
- Hemmafavoriter vann 20 av 38 (väntat 19,4), bortafavoriter 6 av 7 (väntat 3,4), favoriter ≥ 60 % 8 av 10 (väntat 7,2).
- Lag sämst mot oddsen (poäng mot förväntat): Londrina −5,0 (5 m), Cuiabá −4,4 (5 m), Operário PR −3,2 (5 m), Náutico −1,4 (4 m).
- Lag bäst mot oddsen: Novorizontino +3,8 (4 m), Vila Nova +3,7 (5 m), Juventude +3,5 (6 m), Botafogo-SP +3,3 (6 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 9 matcher: grundmodellen rätt 1, oddsen rätt 7.
- Dixon-Coles och oddsen var oense i 8 matcher: DC rätt 3.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/BR2.md](../ligor/BR2.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Inga odds. Modellen träffar 47,3 % mot väntat 42,5 % och slår att alltid tippa hemma (45 %). DC ensam gav något bättre logloss (1,022 mot 1,026 i kontrollhalvan).
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller ligor utan odds: DC-vikten i blandningen med grundmodellen (0,5 i dag) prövades. Poolat över alla ligor var 0,8 bäst både i träning och kontroll men vinsten var liten (logloss −0,0025, z under 2) och träffen oförändrad (47,7 %). Vald vikt per liga höll inte i kontrollen. Ingen ändring.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0).
