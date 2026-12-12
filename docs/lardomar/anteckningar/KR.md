# K League 1 (KR) – lärdomar om tipsen

En fil per liga. Den automatiska delen visar hur tipsen gått och vad som blivit fel; den skrivs om dagligen av `node scripts/tips-felanalys.mjs`. Lärdomarna längst ner skrivs för hand (eller av lärdomsagenten), dateras och ligger kvar.

<!-- AUTO:START (skrivs om av scripts/tips-felanalys.mjs, ändra inte här) -->

Uppdaterad 2026-12-12. Källor: `data/reports/pro-evaluation.json` (tipAccuracy), `data/reports/tips-backtest.json`, `data/matcher/KR.csv`.

### Tipsens träff (1X2, samma motor som live)

| Säsong | Matcher | Träff | Väntat (tipsens procent) | Skillnad (z) | Alltid hemma | Missar: kryss / skräll | Styrs av |
|---|---|---|---|---|---|---|---|
| 2025/26 | 178 | 43,8 % | 44,5 % | −0,7 pe (−0,2) | 41,6 % | 46 / 54 | modell (inga odds) |
| 2026/27 | 228 | 42,5 % | 42,6 % | −0,1 pe (−0,0) | 33,8 % | 74 / 57 | modell (inga odds) |

Bedömning 2026/27: inom slumpen (z −0,0). Tipsen slår att alltid tippa hemma.

### Oddsfavoriten och kryssen per säsong

| Säsong | Matcher | Favoriten vann | Oddsens förväntan | z | Kryss | Kryss väntat | z |
|---|---|---|---|---|---|---|---|
| 2026/27 | 18 | 44,4 % | 43,3 % | 0,1 | 27,8 % | 27,4 % | 0,0 |

### 2026/27: vad gick fel

- Kryss: 5 av 18 (27,8 %) mot väntat 4,9 (z 0,0).
- Hemmafavoriter vann 7 av 15 (väntat 6,6), bortafavoriter 1 av 3 (väntat 1,2), favoriter ≥ 60 % 0 av 0 (väntat 0,0).
- Lag sämst mot oddsen (poäng mot förväntat): Pohang Steelers −2,6 (3 m), Bucheon FC 1995 −2,5 (3 m), Jeju SK −2,5 (3 m), FC Seoul −2,0 (3 m).
- Lag bäst mot oddsen: Gimcheon Sangmu +2,4 (3 m), Gangwon FC +2,1 (3 m), Gwangju FC +2,0 (3 m), Ulsan HD FC +1,8 (3 m). Beskrivande: lagens avvikelse mot oddsen håller inte i sig (se ligafilen), så den används inte i tipsen.
- Grundmodellen och oddsen var oense i 3 matcher: grundmodellen rätt 0, oddsen rätt 1.
- Dixon-Coles och oddsen var oense i 5 matcher: DC rätt 2.

Mer om ligan (signaler, kalibrering, Stryktipset): [ligor/KR.md](../ligor/KR.md).

<!-- AUTO:END -->

## Lärdomar och beslut (handskrivet, daterat – nyast överst)

Inga egna lärdomar ännu.
