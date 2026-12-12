GPU: ANGLE (Intel, Intel(R) UHD Graphics (0x00004628) Direct3D11 vs_5_0 ps_5_0, D3D11) · 1280×720 · 30 s por medida · mediana de 3 repetições · qualidade alta

O jogo (`ui/cena.ts`) com `&cena=2d` e com `&cena=3d` (D-221). Os quatro primeiros cenários são da rodada completa de
11/12/2026; a vila com 60 monstros, da rodada seguinte, depois de os monstros comuns voltarem ao atlas (`--so vila-cheia`).

| Cenário | Cena | Cena + GPU p50 (ms) | Cena + GPU p95 (ms) | fps | Veredito |
|---|---|---|---|---|---|
| Vila do Centro, dia | 2D (Pixi + palco vivo) | 14,4 | 25,2 | 37,4 | referência |
| Vila do Centro, dia | 3D com sombra | 13 | 21,3 | 36,9 | ganho (15,5% menor) |
| Vila do Centro, dia | 3D sem sombra | 11,7 | 19 | 38,1 | ganho (24,6% menor) |
| Floresta Antiga, dia | 2D (Pixi + palco vivo) | 20,3 | 35,6 | 23,1 | referência |
| Floresta Antiga, dia | 3D com sombra | 20,7 | 36 | 21,7 | empate (1,1%) |
| Floresta Antiga, dia | 3D sem sombra | 19,1 | 32,7 | 21,9 | ganho (8,1% menor) |
| Vila do Centro, noite com tocha | 2D (Pixi + palco vivo) | 15,5 | 25,2 | 34,8 | referência |
| Vila do Centro, noite com tocha | 3D com sombra | 13,2 | 21,4 | 36,7 | ganho (15,1% menor) |
| Vila do Centro, noite com tocha | 3D sem sombra | 12,5 | 20,8 | 37,7 | ganho (17,5% menor) |
| Vila do Centro, dia, zoom 0,6 | 2D (Pixi + palco vivo) | 16,2 | 30,3 | 31,2 | referência |
| Vila do Centro, dia, zoom 0,6 | 3D com sombra | 15,4 | 26,8 | 27,1 | ganho (11,6% menor) |
| Vila do Centro, dia, zoom 0,6 | 3D sem sombra | 15,3 | 26,5 | 30,3 | ganho (12,5% menor) |
| Vila do Centro, dia, 60 monstros | 2D (Pixi + palco vivo) | 20,9 | 37 | 21,3 | referência |
| Vila do Centro, dia, 60 monstros | 3D com sombra | 17,5 | 29,8 | 20,1 | ganho (19,5% menor) |
| Vila do Centro, dia, 60 monstros | 3D sem sombra | 17,1 | 30,1 | 20,6 | ganho (18,6% menor) |

Critério (3D com sombra ≤ 2D + 5% em todos): atingido
