# Liga Profesional (AR) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/AR.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 510 | 41,8 % | 45,6 % | −3,8 pe (−1,8) | 40,8 % | 148 / 149 | modell (inga odds) |
| 2026/27 | 509 | 45,8 % | 45,3 % | +0,5 pe (0,2) | 42,2 % | 146 / 130 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z 0,2). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022 | 580 | 44,5 % | 46,2 % | −0,9 | 30,3 % | 29,1 % | 0,6 |
| 2023 | 582 | 43,5 % | 45,2 % | −0,8 | 33,5 % | 30,6 % | 1,5 |
| 2024 | 581 | 45,3 % | 46,5 % | −0,6 | 32,2 % | 30,5 % | 0,9 |
| 2025 | 510 | 42,0 % | 45,3 % | −1,5 | 31,8 % | 31,4 % | 0,2 |
| 2026 | 509 | 44,4 % | 46,0 % | −0,8 | 30,3 % | 30,8 % | −0,3 |

### 2026: vad gick fel

- Kryss: 154 av 509 (30,3 %) mot väntat 157,0 (z −0,3).
- Hemmafavoriter vann 174 av 372 (väntat 178,2), bortafavoriter 53 av 137 (väntat 55,6), favoriter ≥ 60 % 39 av 52 (väntat 34,1).
- Lag sämst mot oddsen (poäng mot förväntat): Dep. Riestra −16,9 (32 m), Estudiantes Rio Cuarto −14,3 (32 m), Aldosivi −13,4 (32 m), Racing Club −11,3 (34 m).
- Lag bäst mot oddsen: Gimnasia L.P. +17,1 (36 m), Barracas Central +15,2 (34 m), Rosario Central +10,1 (39 m), Velez Sarsfield +9,1 (35 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Omgång 1–5 | 770 / 273 | +0,9 pe (0,5) | +2,3 pe (0,8) | −0,0 pe (−0,0) | −1,6 pe (−0,6) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 2217 / 1072 | −0,4 pe (−0,4) | −3,7 pe (−2,5) | +0,4 pe (0,4) | +2,0 pe (1,4) | ingen säker effekt |
| Bortafavorit | 1077 / 493 | −0,4 pe (−0,3) | −6,5 pe (−3,0) | +0,7 pe (0,5) | +3,2 pe (1,5) | ingen säker effekt |
| Storfavorit (≥ 70 %) | 92 / 33 | −1,7 pe (−0,4) | +6,8 pe (0,9) | −1,0 pe (−0,2) | −17,2 pe (−2,6) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/AR.md](../ligor/AR.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

### 2026-09-28: felanalys och förbättringsvarv

- Argentina har hög kryssandel (30–32 %) och favoriten vinner bara 42–45 %. Därför är träffen låg, 43,3 % mot väntat 45,6 % (z −0,9). Oddsen är rätt prissatta över tid, så det finns inget att rätta i tipsen.
- Webbens träffruta visar nu tipsmotorns riktiga träff (samma motor som live: senaste oddsen i ligor med odds, annars DC + grundmodell). Förut visade den grundmodellens träff, trots att den inte styr tipsen i ligor med odds. Rutan visar också "väntat", alltså vad tipsens egna procent lovade. Skillnaden mot väntat, räknad som z, avgör om missarna är slump (|z| < 2) eller ett systemfel.
- Gäller alla ligor med odds: kryssregeln (tippa X när krysset ligger nära favoriten) prövades i 14 ligor med tröskel vald på träning och gav lägre träff i kontrollen (50,78 % → 50,66 %). Förkastad. Senaste oddsen före avspark träffar 0,5 procentenheter oftare än öppningsoddsen (51,25 % mot 50,78 %, kontroll 2023/24–). Motorn läser om oddsen vid varje körning, så tipset ska alltid bygga på de senaste oddsen.
- Gäller alla ligor: ett kryssöverskott tidigt på säsongen håller inte i sig (257 ligasäsonger, lutning −0,04, z −1,0). Justera inte för det.
