# Balanceamento

**Versão:** 1.5 · **Data:** 15/12/2026

> Gerado por `npm run balancear -- --registrar` (tools/balanceamento, D-061). As metas ficam em
> `src/data/balance.json → metas`; o teste `tests/sim/ritmo.test.ts` protege as principais. Os números que mudaram
> e o antes e depois das calibragens estão em docs/DECISOES.md (D-061, D-071, D-074, D-075, D-076, D-078, D-215 e D-223).

Sementes: 8 por cenário (1000, 8919, 16838, 24757, 32676, 40595, 48514, 56433). Balance versão 39.

## Resultado: 246/246 metas aprovadas


O identificador `aventureiro` corresponde ao Druida. Nos cenários com equipamento, ele usa garras e escudo,
e o Alquimista usa ombreira e tomo. As duas armas de classe são da forma comum no nível do personagem.

## Tabelas

### Inimigo comum do mesmo nível, lutas em sequência (mediana)

| Classe | Nível | Golpes | Tempo | Derrotas do jogador |
|---|---|---|---|---|
| aventureiro | 1 | 5 | 5,4 s | 0 |
| aventureiro | 5 | 5 | 6,4 s | 0 |
| aventureiro | 10 | 5 | 5,8 s | 0 |
| guerreiro | 1 | 5 | 5,8 s | 0 |
| guerreiro | 5 | 5 | 5,5 s | 0 |
| guerreiro | 10 | 4 | 3,9 s | 0 |
| mago | 1 | 5 | 3,6 s | 0 |
| mago | 5 | 5 | 4 s | 0 |
| mago | 10 | 4 | 3,7 s | 0 |
| arqueiro | 1 | 5 | 6,2 s | 0 |
| arqueiro | 5 | 4 | 5 s | 0 |
| arqueiro | 10 | 5 | 5,5 s | 0 |
| necromante | 1 | 4 | 4,3 s | 0 |
| necromante | 5 | 4 | 4,3 s | 0 |
| necromante | 10 | 4 | 4 s | 0 |
| alquimista | 1 | 5 | 6,6 s | 0 |
| alquimista | 5 | 4 | 5,2 s | 0 |
| alquimista | 10 | 4 | 4,8 s | 0 |

### Quanto o jogador aguenta de um comum (mediana)

| Classe | Nível | Golpes recebidos | Tempo |
|---|---|---|---|
| aventureiro | 1 | 8 | 20,4 s |
| aventureiro | 5 | 7 | 17,8 s |
| aventureiro | 10 | 8 | 16,3 s |
| guerreiro | 1 | 7 | 19,2 s |
| guerreiro | 5 | 7 | 16,9 s |
| guerreiro | 10 | 7 | 16,3 s |
| mago | 1 | 7 | 13,8 s |
| mago | 5 | 7 | 14,8 s |
| mago | 10 | 7 | 15,5 s |
| arqueiro | 1 | 7 | 16 s |
| arqueiro | 5 | 7 | 16,9 s |
| arqueiro | 10 | 8 | 16,3 s |
| necromante | 1 | 7 | 16 s |
| necromante | 5 | 7 | 16,9 s |
| necromante | 10 | 8 | 16,3 s |
| alquimista | 1 | 8 | 19,2 s |
| alquimista | 5 | 8 | 17,8 s |
| alquimista | 10 | 8 | 16,3 s |

### Chefe (nível 1, como na fase 1; jogadores no nível 2; grupo com classes misturadas)

| Classe | Grupo | Tempo | Derrotas do grupo |
|---|---|---|---|
| aventureiro | 1 | 29,1 s | 0 |
| aventureiro | 2 | 25,3 s | 0 |
| aventureiro | 4 | 22,5 s | 0 |
| aventureiro | 6 | 19 s | 0 |
| guerreiro | 1 | 30 s | 1 |
| guerreiro | 2 | 22,7 s | 0 |
| guerreiro | 4 | 22,7 s | 0 |
| guerreiro | 6 | 19,2 s | 0 |
| mago | 1 | 34,2 s | 0 |
| mago | 2 | 20,6 s | 0 |
| mago | 4 | 21,5 s | 0 |
| mago | 6 | 18 s | 0 |
| arqueiro | 1 | 29 s | 0 |
| arqueiro | 2 | 24,9 s | 0 |
| arqueiro | 4 | 21,4 s | 0 |
| arqueiro | 6 | 19 s | 0 |
| necromante | 1 | 29,5 s | 0 |
| necromante | 2 | 24,2 s | 0 |
| necromante | 4 | 19,3 s | 0 |
| necromante | 6 | 18,9 s | 0 |
| alquimista | 1 | 26,8 s | 0 |
| alquimista | 2 | 20,9 s | 0 |
| alquimista | 4 | 21,5 s | 0 |
| alquimista | 6 | 18,5 s | 0 |

### Dificuldades (Druida; comum no nível 5, chefe sozinho)

| Dificuldade | Tempo no comum | Golpes que aguenta | Chefe (vitórias) | Derrotas no chefe |
|---|---|---|---|---|
| facil | 3,7 s | 10 | 22,9 s | 0/4 |
| normal | 6,5 s | 7 | 30,9 s | 0/4 |
| dificil | 7 s | 5 | 37,9 s | 1/4 |
| pesadelo | 10,7 s | 5 | 56,6 s | 3/4 |

### PvP no Livre (nível 10, com o clamp do modo)

| Classe | Tempo para cair |
|---|---|
| aventureiro | 7,5 s |
| guerreiro | 8,4 s |
| mago | 5,8 s |
| arqueiro | 7,3 s |
| necromante | 7 s |
| alquimista | 7,3 s |

### Aviso útil das habilidades inimigas (p95 aproximado da rede)

| Habilidade | Quem usa | Conjuração | Suportado (150 ms) | Degradado (250 ms) |
|---|---|---|---|---|
| salto_do_duende | duende_saltador | 550 ms | 273 ms | 73 ms |
| golpe | goblin, troll, lobo, peregrino, sombra, sentinela, guerreiro_espectral, eco_arcano, servo_ossuario, esqueleto_profano, espectro, coruja_ancia, javali_espiritual, copia_ilusoria, falcao_espectral, duende_saltador, runista_medroso, ticaozinho, floquinho, zunzum, breuzinho, sonequinha, pedrico, estatua_de_gelo, torre_engrenada, cabo_voltaico, cogumelo_pulmao, casulo, braseiro, coluna_antiga, pilar_de_cristal, pedregulho, reflexo_do_sonho | 600 ms | 323 ms | 123 ms |
| golpe_pesado | orc, cavaleiro_da_morte, rei_goblin, cavaleiro_profano, fornalheiro, para_raios, guardiao_de_marmore, monarca_de_geodo | 600 ms | 323 ms | 123 ms |
| golpe_viscoso | slime, mae_colmeia | 600 ms | 323 ms | 123 ms |
| golpe_atordoante | cavaleiro_profano | 600 ms | 323 ms | 123 ms |
| soprar_fornalha | fornalheiro | 600 ms | 323 ms | 123 ms |
| toque_silente | silente | 600 ms | 323 ms | 123 ms |
| cogumelo_bomba | esporeiro | 600 ms | 323 ms | 123 ms |
| cogumelo_bomba_rapido | esporeiro | 600 ms | 323 ms | 123 ms |
| picadas | enxame_putrido | 600 ms | 323 ms | 123 ms |
| mordida_faminta | faminto, sombra_roubada | 600 ms | 323 ms | 123 ms |
| flagelo | penitente | 600 ms | 323 ms | 123 ms |
| sopro_de_pluma | pluminha | 600 ms | 323 ms | 123 ms |
| toque_glacial | imperatriz_das_estatuas | 600 ms | 323 ms | 123 ms |
| toque_do_vazio | o_apagador | 600 ms | 323 ms | 123 ms |
| chuva_fisico | almirante_dos_ventos | 600 ms | 323 ms | 123 ms |
| garra_de_harpia | harpia_soberana | 600 ms | 323 ms | 123 ms |
| raio_vampirico | bruxa_do_pantano, necromante_ancestral, espectro_tempestade | 504 ms | 352 ms | 152 ms |
| teia | aranha | 504 ms | 370 ms | 170 ms |
| faisca_da_bobina | bobinadora, maquinista_voltaico | 600 ms | 386 ms | 186 ms |
| fio_cortante | marionetista | 600 ms | 395 ms | 195 ms |
| flecha_de_vento | velejador, almirante_dos_ventos | 600 ms | 395 ms | 195 ms |
| raio_do_juizo | hierofante | 600 ms | 395 ms | 195 ms |
| estilhaco_gelido | escultor_de_geada | 600 ms | 407 ms | 207 ms |
| lasca_de_espelho | espelhante, rei_das_mascaras | 600 ms | 407 ms | 207 ms |
| lufada | ciclonista | 600 ms | 407 ms | 207 ms |
| golpe_demoniaco | boss, dragao_das_ruinas, dragao_fogo, dragao_gelo, dragao_raio, dragao_veneno | 700 ms | 423 ms | 223 ms |
| seta_arcana | piromante_profano | 600 ms | 423 ms | 223 ms |
| caco_de_vidro | vidraceiro | 600 ms | 423 ms | 223 ms |
| faisca_de_vela | candelinha | 600 ms | 423 ms | 223 ms |
| rajada | ciclonista, o_apagador, almirante_dos_ventos, harpia_soberana | 700 ms | 423 ms | 223 ms |
| olho_do_obelisco | obelisco_vigia | 600 ms | 434 ms | 234 ms |
| sorver_seiva | vampiro | 600 ms | 448 ms | 248 ms |
| lanca_de_gelo | dragao_gelo, arcanista_glacial | 750 ms | 473 ms | 273 ms |
| flecha | esqueleto, flecha_ancora, esqueleto_do_ossuario, arcanista_glacial | 700 ms | 548 ms | 348 ms |
| cadeia_raio | bobinadora, maquinista_voltaico | 800 ms | 586 ms | 386 ms |
| pedra_arremessada | arremessador, monarca_de_geodo | 750 ms | 616 ms | 416 ms |
| explosao_psiquico | rei_das_mascaras | 900 ms | 623 ms | 423 ms |
| explosao_sagrado | hierofante | 900 ms | 623 ms | 423 ms |
| raio_em_cadeia | dragao_raio, necromante_ancestral, espectro_tempestade | 875 ms | 661 ms | 461 ms |
| bola_de_fogo | dragao_fogo, piromante_profano | 1000 ms | 723 ms | 523 ms |
| chuva_gelo | imperatriz_das_estatuas | 1000 ms | 723 ms | 523 ms |
| chuva_raio | maquinista_voltaico | 1000 ms | 723 ms | 523 ms |
| chuva_veneno | mae_colmeia | 1000 ms | 723 ms | 523 ms |
| marca_de_area | cultista, boss, rei_goblin, bruxa_do_pantano, dragao_das_ruinas, dragao_fogo, dragao_gelo, dragao_raio, dragao_veneno, necromante_ancestral, piromante_profano, o_apagador, hierofante | 1200 ms | 923 ms | 723 ms |

### Builds na arena (ficha inteira)

| Classe | Dirigida vence a dispersa (nível 8) | Dirigida vence a dispersa (nível 30) | Dirigida vence a dispersa (nível 60) | Equipado (raro) vence o sem equipamento (nível 8) |
|---|---|---|---|---|
| aventureiro | Mestre de Feras 28,1% · Batedor 40,6% · Implacável 25% · Sobrevivente 57,8% · Pergaminhista 12,5% | Mestre de Feras 46,9% · Batedor 62,5% · Implacável 48,4% · Sobrevivente 64,1% · Pergaminhista 9,4% | Mestre de Feras 21,9% · Batedor 48,4% · Implacável 25% · Sobrevivente 10,9% · Pergaminhista 17,2% | 100% |
| guerreiro | Carniceiro 21,9% · Duelista 26,6% · Rúnico 18,8% · Comandante 67,2% · Baluarte 50% | Carniceiro 46,9% · Duelista 28,1% · Rúnico 79,7% · Comandante 100% · Baluarte 65,6% | Carniceiro 14,1% · Duelista 0% · Rúnico 35,9% · Comandante 50% · Baluarte 18,8% | 98,4% |
| mago | Artilheiro arcano 46,1% · Ocultista 34,4% · Encantador 59,4% · Guardião arcano 68% · Lâmina rúnica 26,6% | Artilheiro arcano 27,3% · Ocultista 15,6% · Encantador 39,8% · Guardião arcano 44,5% · Lâmina rúnica 14,1% | Artilheiro arcano 0% · Ocultista 0% · Encantador 13,3% · Guardião arcano 76,6% · Lâmina rúnica 0% | 96,9% |
| arqueiro | Atirador 32% · Mira firme 39,8% · Inabalável 86,7% · Caçador 25% · Flecheiro arcano 43,8% | Atirador 32% · Mira firme 12,5% · Inabalável 54,7% · Caçador 0,8% · Flecheiro arcano 33,6% | Atirador 0% · Mira firme 18,8% · Inabalável 79,7% · Caçador 24,2% · Flecheiro arcano 68% | 98,4% |
| necromante | Senhor da Horda 71,9% · Mestre de Elite 81,3% · Pestilento 70,3% · Pacto de Sangue 53,1% · Ceifador 46,9% | Senhor da Horda 25% · Mestre de Elite 81,3% · Pestilento 13,3% · Pacto de Sangue 15,6% · Ceifador 0% | Senhor da Horda 67,2% · Mestre de Elite 95,3% · Pestilento 54,7% · Pacto de Sangue 6,3% · Ceifador 0% | 100% |
| alquimista | Prismático 50% · Hermético 50,8% · Artífice 54,7% · Condensador 48,4% · Andarilho de Prata 46,1% | Prismático 39,1% · Hermético 46,9% · Artífice 32,8% · Condensador 36,7% · Andarilho de Prata 15,6% | Prismático 40,6% · Hermético 34,4% · Artífice 37,5% · Condensador 46,9% · Andarilho de Prata 34,4% | 71,9% |

### Economia (nível 5, comuns em sequência)

| Classe | XP por minuto | Ouro por minuto (estimado) |
|---|---|---|
| aventureiro | 295,7 | 177,4 |
| guerreiro | 215,3 | 129,2 |
| mago | 179 | 107,4 |
| arqueiro | 162,2 | 97,3 |
| necromante | 209,8 | 125,9 |
| alquimista | 211,9 | 127,1 |
| invocação | 19% do dano | — |

### Faixa avançada (equipamento raro, Normal, duas sementes; informativo)

| Classe | Nível | Build | Tempo no comum (s) | Vitórias |
|---|---|---|---|---|
| aventureiro | 20 | focada | 9,6 | 12/12 |
| aventureiro | 20 | dispersa | 8,2 | 12/12 |
| aventureiro | 25 | focada | 9,9 | 12/12 |
| aventureiro | 25 | dispersa | 6,5 | 12/12 |
| aventureiro | 30 | focada | 11,1 | 12/12 |
| aventureiro | 30 | dispersa | 5,1 | 12/12 |
| guerreiro | 20 | focada | 4,3 | 12/12 |
| guerreiro | 20 | dispersa | 2,7 | 12/12 |
| guerreiro | 25 | focada | 3,3 | 12/12 |
| guerreiro | 25 | dispersa | 2,2 | 12/12 |
| guerreiro | 30 | focada | 2,8 | 12/12 |
| guerreiro | 30 | dispersa | 2,2 | 12/12 |
| mago | 20 | focada | 3,1 | 12/12 |
| mago | 20 | dispersa | 2,9 | 12/12 |
| mago | 25 | focada | 2,8 | 12/12 |
| mago | 25 | dispersa | 2,6 | 12/12 |
| mago | 30 | focada | 2,8 | 12/12 |
| mago | 30 | dispersa | 4 | 12/12 |
| arqueiro | 20 | focada | 4,6 | 12/12 |
| arqueiro | 20 | dispersa | 3,6 | 12/12 |
| arqueiro | 25 | focada | 5,9 | 12/12 |
| arqueiro | 25 | dispersa | 2,8 | 12/12 |
| arqueiro | 30 | focada | 3,5 | 12/12 |
| arqueiro | 30 | dispersa | 4,7 | 12/12 |
| necromante | 20 | focada | 4,9 | 12/12 |
| necromante | 20 | dispersa | 6,2 | 12/12 |
| necromante | 25 | focada | 5 | 12/12 |
| necromante | 25 | dispersa | 4,2 | 12/12 |
| necromante | 30 | focada | 5,2 | 12/12 |
| necromante | 30 | dispersa | 6,5 | 12/12 |
| alquimista | 20 | focada | 4,4 | 12/12 |
| alquimista | 20 | dispersa | 4,4 | 12/12 |
| alquimista | 25 | focada | 6,5 | 12/12 |
| alquimista | 25 | dispersa | 3,1 | 12/12 |
| alquimista | 30 | focada | 6,6 | 12/12 |
| alquimista | 30 | dispersa | 2,9 | 12/12 |

### XP por minuto na faixa avançada (build focada, equipamento raro)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo |
|---|---|---|---|---|---|
| aventureiro | 20 | 53,3 | 72,1 | 190,2 | 538,5 |
| aventureiro | 25 | 52,7 | 89,3 | 172,8 | 514,3 |
| aventureiro | 30 | 97,6 | 128,6 | 289,9 | 766,3 |
| guerreiro | 20 | 104,3 | 73,7 | 157,9 | 623,8 |
| guerreiro | 25 | 143,6 | 106,1 | 197,4 | 891,6 |
| guerreiro | 30 | 194,9 | 143,4 | 330,9 | 631,5 |
| mago | 20 | 29,1 | 72,2 | 182,4 | 963,7 |
| mago | 25 | 30,7 | 102,6 | 320,1 | 1154,4 |
| mago | 30 | 57,3 | 103,9 | 331,8 | 1408,5 |
| arqueiro | 20 | 39,1 | 90 | 316,1 | 904,2 |
| arqueiro | 25 | 37,3 | 63,3 | 184,7 | 513,9 |
| arqueiro | 30 | 55,2 | 82,8 | 205,1 | 593 |
| necromante | 20 | 23,2 | 47,1 | 143,2 | 482,4 |
| necromante | 25 | 33 | 66,6 | 160,2 | 627,5 |
| necromante | 30 | 45,4 | 79,6 | 203,2 | 573,1 |
| alquimista | 20 | 30,2 | 47 | 165,9 | 665,6 |
| alquimista | 25 | 31 | 70,2 | 193,7 | 922,2 |
| alquimista | 30 | 59,2 | 83,2 | 243,9 | 1120,8 |

### Níveis altos (equipamento raro do nível, Normal, duas sementes)

| Classe | Nível | Vitórias | Tempo no comum (s) |
|---|---|---|---|
| aventureiro | 50 | 100% | 11,9 |
| aventureiro | 75 | 100% | 8,5 |
| aventureiro | 100 | 100% | 6,8 |
| guerreiro | 50 | 100% | 4,1 |
| guerreiro | 75 | 100% | 2,9 |
| guerreiro | 100 | 100% | 2,8 |
| mago | 50 | 100% | 2,8 |
| mago | 75 | 100% | 3,7 |
| mago | 100 | 100% | 3,2 |
| arqueiro | 50 | 100% | 3,9 |
| arqueiro | 75 | 100% | 3,8 |
| arqueiro | 100 | 100% | 3,2 |
| necromante | 50 | 100% | 4,6 |
| necromante | 75 | 100% | 5,7 |
| necromante | 100 | 100% | 5,3 |
| alquimista | 50 | 100% | 3,1 |
| alquimista | 75 | 100% | 4,3 |
| alquimista | 100 | 100% | 4 |

### Ritmo até o 100 (só combate, mediana das classes)

| Trecho | Minutos de combate |
|---|---|
| 1 › 30 | 364,5 |
| 30 › 100 | 4735,9 |

### Mundo: regiões (meio da faixa, equipamento incomum; informativo além das vitórias)

| Região | Nível | Vitórias | XP por hora de combate | Min de combate por nível |
|---|---|---|---|---|
| vila_do_centro | 3 | 100% | 10025 | 0,6 |
| campos_do_oeste | 4 | 100% | 12447 | 0,7 |
| encosta_do_leste | 7 | 93,1% | 11273 | 2,1 |
| floresta_antiga | 7 | 100% | 16312 | 1,5 |
| ruinas_do_norte | 23 | 98,1% | 3962 | 34,8 |
| pico_gelado | 13 | 96,7% | 29288 | 2,7 |
| pantano_sombrio | 15 | 100% | 39381 | 2,3 |
| bosque_do_sul | 8 | 100% | 20420 | 1,5 |
| colinas_do_sudeste | 11 | 91,7% | 18259 | 3,6 |
| serra_das_vigilias | 21 | 91,7% | 2926 | 43,1 |
| mata_dos_enforcados | 25 | 100% | 4830 | 31,1 |
| escarpa_do_corvo | 25 | 90,3% | 3171 | 47,3 |
| fortes_da_cinza | 21 | 98,1% | 3932 | 32 |
| passo_da_geada | 25 | 96,7% | 4935 | 30,4 |
| vale_dos_sinos | 25 | 100% | 4082 | 36,7 |
| salgueiros_de_cobre | 21 | 100% | 4095 | 30,8 |
| brejo_das_lanternas | 26 | 96,9% | 6076 | 25,7 |
| terracos_do_poente | 25 | 87,5% | 3534 | 42,4 |
| vau_do_sal | 21 | 90,3% | 2646 | 47,6 |
| penhascos_da_bruma | 25 | 96,7% | 4935 | 30,4 |
| charneca_dos_tordos | 26 | 97,6% | 5176 | 30,1 |
| pedralva | 21 | 91,7% | 2926 | 43,1 |
| pantano_das_mascaras | 25 | 99% | 5719 | 26,2 |
| campinas_do_ambar | 26 | 100% | 4113 | 37,9 |
| bosque_de_vidro | 21 | 100% | 4179 | 30,2 |

### Mundo: covis de boss (no nível do covil; grupo de 3 com classes misturadas)

| Covil | Boss | Nível | Sozinho | Em grupo | Vitórias do grupo |
|---|---|---|---|---|---|
| minas_do_rei_goblin | rei_goblin | 12 | 32,3 s | 30,7 s | 100% |
| cabana_da_bruxa | bruxa_do_pantano | 18 | 60,3 s | 31,3 s | 100% |
| ninho_do_dragao | dragao_das_ruinas | 28 | 35,7 s | 35,9 s | 100% |

### Ouro por minuto e custo do primeiro tomo (sem desconto; só ouro direto, sem venda de loot)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo | Tomo no Normal (min) | Tomo no Pesadelo (min) |
|---|---|---|---|---|---|---|---|
| aventureiro | 20 | 617,8 | 516,4 | 329,9 | 348,9 | 19,4 | 28,7 |
| aventureiro | 25 | 647,7 | 551,8 | 390 | 300,4 | 18,1 | 33,3 |
| aventureiro | 30 | 934,7 | 890,1 | 653,8 | 492,7 | 11,2 | 20,3 |
| guerreiro | 20 | 1367 | 423,9 | 325,4 | 311,9 | 23,6 | 32,1 |
| guerreiro | 25 | 1620,5 | 562,5 | 438,6 | 350,8 | 17,8 | 28,5 |
| guerreiro | 30 | 1969,2 | 728,1 | 711,1 | 345,5 | 13,7 | 28,9 |
| mago | 20 | 393,5 | 526,8 | 385,3 | 574,2 | 19 | 17,4 |
| mago | 25 | 363,7 | 534,7 | 610 | 680,3 | 18,7 | 14,7 |
| mago | 30 | 569,8 | 671,5 | 767,1 | 881,1 | 14,9 | 11,3 |
| arqueiro | 20 | 582,4 | 727,5 | 571 | 486 | 13,7 | 20,6 |
| arqueiro | 25 | 524,2 | 437,5 | 407,4 | 323,2 | 22,9 | 30,9 |
| arqueiro | 30 | 612,6 | 564,6 | 453,8 | 370,9 | 17,7 | 27 |
| necromante | 20 | 303,3 | 351 | 330,2 | 352,8 | 28,5 | 28,3 |
| necromante | 25 | 415,2 | 417,9 | 369,6 | 336,4 | 23,9 | 29,7 |
| necromante | 30 | 489,7 | 465,6 | 495,8 | 367,7 | 21,5 | 27,2 |
| alquimista | 20 | 413,1 | 330,8 | 392,7 | 384,1 | 30,2 | 26 |
| alquimista | 25 | 319 | 465,7 | 405,7 | 579,9 | 21,5 | 17,2 |
| alquimista | 30 | 713,8 | 482,3 | 487,8 | 536,8 | 20,7 | 18,6 |

