# J1 League (JP1) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/JP1.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 380 | 50,8 % | 46,9 % | +3,9 pe (1,5) | 44,2 % | 96 / 91 | modell (inga odds) |
| 2026/27 | 189 | 48,7 % | 52,5 % | −3,8 pe (−1,1) | 43,9 % | 49 / 48 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −1,1). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022 | 310 | 44,5 % | 46,3 % | −0,6 | 32,3 % | 27,6 % | 1,9 |
| 2023 | 306 | 45,4 % | 46,6 % | −0,4 | 25,5 % | 26,8 % | −0,5 |
| 2024 | 380 | 40,8 % | 46,1 % | −2,1 | 27,4 % | 27,3 % | 0,0 |
| 2025 | 380 | 49,5 % | 44,4 % | 2,0 | 25,5 % | 28,4 % | −1,2 |
| 2026/27 | 189 | 48,7 % | 49,1 % | −0,1 | 25,9 % | 26,1 % | −0,1 |

### 2026/27: vad gick fel

- Kryss: 49 av 189 (25,9 %) mot väntat 49,3 (z −0,1).
- Hemmafavoriter vann 59 av 115 (väntat 58,4), bortafavoriter 33 av 74 (väntat 34,4), favoriter ≥ 60 % 19 av 26 (väntat 17,0).
- Lag sämst mot oddsen (poäng mot förväntat): Avispa Fukuoka −14,4 (19 m), Cerezo Osaka −5,5 (19 m), Urawa Reds −3,9 (19 m), Kashima Antlers −3,7 (19 m).
- Lag bäst mot oddsen: FC Tokyo +8,3 (19 m), Yokohama F. Marinos +6,6 (19 m), Kashiwa Reysol +5,6 (19 m), Machida +4,9 (19 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 37 matcher: grundmodellen rätt 13, oddsen rätt 15.
- Dixon-Coles och oddsen var oense i 40 matcher: DC rätt 11.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Omgång 1–5 | 521 / 198 | +0,1 pe (0,1) | +2,8 pe (0,8) | −0,0 pe (−0,0) | +0,1 pe (0,0) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 1638 / 665 | +1,2 pe (1,0) | −2,5 pe (−1,3) | −1,8 pe (−1,6) | −0,7 pe (−0,4) | ingen säker effekt |
| Bortafavorit | 1254 / 447 | +2,6 pe (1,9) | −2,7 pe (−1,2) | −1,3 pe (−1,0) | −0,3 pe (−0,1) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/JP1.md](../ligor/JP1.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Tipsmotorn träffar över förväntan båda säsongerna (2025/26 z +2,0, 2026/27 z +1,4). Webben visade 50,0 % från grundmodellen, den riktiga träffen är 56,3 %.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
