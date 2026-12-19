# Premiership (SC) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-19. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/SC.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 228 | 53,1 % | 53,0 % | +0,1 pe (0,0) | 44,7 % | 61 / 46 | modell (inga odds) |
| 2026/27 | 105 | 50,5 % | 53,1 % | −2,6 pe (−0,6) | 42,9 % | 19 / 33 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −0,6). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2022/23 | 228 | 61,4 % | 54,7 % | 2,1 | 17,5 % | 24,3 % | −2,4 |
| 2023/24 | 228 | 53,5 % | 55,0 % | −0,5 | 26,8 % | 24,0 % | 1,0 |
| 2024/25 | 228 | 55,3 % | 55,3 % | −0,0 | 21,1 % | 23,6 % | −0,9 |
| 2025/26 | 228 | 51,3 % | 54,4 % | −1,0 | 26,8 % | 24,1 % | 0,9 |
| 2026/27 | 105 | 51,4 % | 54,2 % | −0,6 | 18,1 % | 23,3 % | −1,3 |

### 2026/27: vad gick fel

- Kryss: 19 av 105 (18,1 %) mot väntat 24,4 (z −1,3).
- Hemmafavoriter vann 36 av 71 (väntat 39,1), bortafavoriter 18 av 34 (väntat 17,8), favoriter ≥ 60 % 26 av 32 (väntat 22,8).
- Lag sämst mot oddsen (poäng mot förväntat): Hibernian −8,8 (17 m), Motherwell −5,6 (18 m), Aberdeen −4,6 (18 m), Kilmarnock −0,2 (18 m).
- Lag bäst mot oddsen: Falkirk +6,3 (18 m), Hearts +6,1 (17 m), Rangers +5,4 (17 m), Celtic +1,8 (17 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 12 matcher: grundmodellen rätt 2, oddsen rätt 5.
- Dixon-Coles och oddsen var oense i 12 matcher: DC rätt 3.

### Vad systemet kan missa: situationer mot öppningsoddsen

Favoritens vinst och kryss mot oddsens förväntan. Träning = före 2023/24, kontroll = 2023/24–. Bekräftad = |z| ≥ 2,5 i träning och ≥ 2 i kontroll med samma tecken.

| Situation | n tr / ko | Favorit tr (z) | Favorit ko (z) | Kryss tr (z) | Kryss ko (z) | Bedömning |
|---|---|---|---|---|---|---|
| Storfavorit (≥ 70 %) | 277 / 139 | +1,8 pe (0,7) | +5,3 pe (1,5) | +0,2 pe (0,1) | −3,8 pe (−1,3) | ingen säker effekt |
| Omgång 1–5 | 183 / 121 | +1,9 pe (0,5) | −8,0 pe (−1,8) | −1,7 pe (−0,6) | +8,2 pe (2,1) | ingen säker effekt |
| Oddsen rör sig bort från favoriten (öppning → stängning) | 445 / 213 | −1,1 pe (−0,5) | −3,1 pe (−0,9) | −0,1 pe (−0,1) | +4,5 pe (1,5) | ingen säker effekt |
| Jämn match (favorit < 45 %) | 481 / 281 | +3,5 pe (1,6) | −4,7 pe (−1,6) | −1,7 pe (−0,8) | +1,1 pe (0,4) | ingen säker effekt |
| Målsnål match (över 2,5 < 45 %) | 515 / 81 | +3,5 pe (1,6) | +6,4 pe (1,2) | −1,0 pe (−0,5) | −2,4 pe (−0,5) | ingen säker effekt |
| Bortafavorit | 499 / 274 | +0,6 pe (0,3) | −2,8 pe (−1,0) | +1,3 pe (0,7) | +1,3 pe (0,5) | ingen säker effekt |

Oddsrörelser mot favoriten är redan inräknade när tipset bygger på de senaste oddsen (motorn läser om oddsen vid varje körning). Storfavoriters underskattning ändrar inte vilket tecken som tippas.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/SC.md](../ligor/SC.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
