# J1 League (JP1) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-25. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/JP1.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 380 | 50,8 % | 46,9 % | +3,9 pe (1,5) | 44,2 % | 96 / 91 | modell (inga odds) |
| 2026/27 | 199 | 48,7 % | 52,4 % | −3,7 pe (−1,1) | 44,7 % | 52 / 50 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −1,1). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022 | 310 | 44,5 % | 46,3 % | −0,6 | 32,3 % | 27,6 % | 1,9 |
| 2023 | 306 | 45,4 % | 46,6 % | −0,4 | 25,5 % | 26,8 % | −0,5 |
| 2024 | 380 | 40,8 % | 46,1 % | −2,1 | 27,4 % | 27,3 % | 0,0 |
| 2025 | 380 | 49,5 % | 44,4 % | 2,0 | 25,5 % | 28,4 % | −1,2 |
| 2026/27 | 199 | 48,7 % | 49,0 % | −0,1 | 26,1 % | 26,1 % | 0,0 |

### 2026/27: vad gick fel

- Kryss: 52 av 199 (26,1 %) mot väntat 52,0 (z 0,0).
- Hemmafavoriter vann 63 av 120 (väntat 60,6), bortafavoriter 34 av 79 (väntat 37,0), favoriter ≥ 60 % 19 av 27 (väntat 17,6).
- Lag sämst mot oddsen (poäng mot förväntat): Avispa Fukuoka −14,7 (20 m), Cerezo Osaka −6,6 (20 m), Urawa Reds −4,7 (20 m), V-Varen Nagasaki −3,4 (20 m).
- Lag bäst mot oddsen: FC Tokyo +7,2 (20 m), Vissel Kobe +6,3 (19 m), Yokohama F. Marinos +5,5 (20 m), Chiba +5,1 (20 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 40 matcher: grundmodellen rätt 14, oddsen rätt 15.
- Dixon-Coles och oddsen var oense i 41 matcher: DC rätt 11.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Omgång 1–5 | 521 / 198 | +0,1 pe (0,1) | +2,8 pe (0,8) | −0,0 pe (−0,0) | +0,1 pe (0,0) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 1638 / 671 | +1,2 pe (1,0) | −2,4 pe (−1,3) | −1,8 pe (−1,6) | −0,8 pe (−0,5) | ingen säker effekt |
| Bortafavorit | 1254 / 452 | +2,6 pe (1,9) | −3,0 pe (−1,3) | −1,3 pe (−1,0) | −0,1 pe (−0,1) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/JP1.md](../ligor/JP1.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn träffar över förväntan båda säsongerna (2025/26 z +2,0, 2026/27 z +1,4). Webben visade 50,0 % från grundmodellen, den riktiga träffen är 56,3 %.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
