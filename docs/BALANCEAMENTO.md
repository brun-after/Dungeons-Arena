# Balanceamento

**Versão:** 1.4 · **Data:** 06/12/2026

> Gerado por `npm run balancear -- --registrar` (tools/balanceamento, D-061). As metas ficam em
> `src/data/balance.json → metas`; o teste `tests/sim/ritmo.test.ts` protege as principais. Os números que mudaram
> e o antes e depois das calibragens estão em docs/DECISOES.md (D-061, D-071, D-074, D-075, D-076 e D-078).

Sementes: 8 por cenário (1000, 8919, 16838, 24757, 32676, 40595, 48514, 56433). Balance versão 39.

## Resultado: 246/246 metas aprovadas


## Tabelas

### Inimigo comum do mesmo nível, lutas em sequência (mediana)

| Classe | Nível | Golpes | Tempo | Derrotas do jogador |
|---|---|---|---|---|
| aventureiro | 1 | 4 | 6,6 s | 0 |
| aventureiro | 5 | 4 | 6,7 s | 0 |
| aventureiro | 10 | 4 | 5,9 s | 0 |
| guerreiro | 1 | 5 | 5,8 s | 0 |
| guerreiro | 5 | 5 | 6,8 s | 0 |
| guerreiro | 10 | 3 | 3,8 s | 0 |
| mago | 1 | 5 | 5,4 s | 0 |
| mago | 5 | 5 | 5,8 s | 0 |
| mago | 10 | 4 | 5 s | 0 |
| arqueiro | 1 | 5 | 6,2 s | 0 |
| arqueiro | 5 | 4 | 5 s | 0 |
| arqueiro | 10 | 5 | 5,5 s | 0 |
| necromante | 1 | 4 | 4,3 s | 0 |
| necromante | 5 | 4 | 4,3 s | 0 |
| necromante | 10 | 4 | 4 s | 0 |
| alquimista | 1 | 5 | 6,5 s | 0 |
| alquimista | 5 | 5 | 6,3 s | 0 |
| alquimista | 10 | 4 | 5,6 s | 0 |

### Quanto o jogador aguenta de um comum (mediana)

| Classe | Nível | Golpes recebidos | Tempo |
|---|---|---|---|
| aventureiro | 1 | 8 | 20,4 s |
| aventureiro | 5 | 8 | 19,9 s |
| aventureiro | 10 | 8 | 19 s |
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
| aventureiro | 1 | 33,9 s | 1 |
| aventureiro | 2 | 25,4 s | 0 |
| aventureiro | 4 | 24,4 s | 0 |
| aventureiro | 6 | 20,2 s | 0 |
| guerreiro | 1 | 27,9 s | 0 |
| guerreiro | 2 | 22,2 s | 0 |
| guerreiro | 4 | 22,8 s | 0 |
| guerreiro | 6 | 20 s | 0 |
| mago | 1 | 35 s | 1 |
| mago | 2 | 29 s | 0 |
| mago | 4 | 25,5 s | 0 |
| mago | 6 | 19,6 s | 0 |
| arqueiro | 1 | 29 s | 0 |
| arqueiro | 2 | 24,7 s | 0 |
| arqueiro | 4 | 23,8 s | 0 |
| arqueiro | 6 | 17,6 s | 0 |
| necromante | 1 | 29,5 s | 0 |
| necromante | 2 | 26,9 s | 0 |
| necromante | 4 | 21,3 s | 0 |
| necromante | 6 | 18,9 s | 0 |
| alquimista | 1 | 29,5 s | 3 |
| alquimista | 2 | 24,1 s | 0 |
| alquimista | 4 | 20,4 s | 0 |
| alquimista | 6 | 18,7 s | 0 |

### Dificuldades (aventureiro; comum no nível 5, chefe sozinho)

| Dificuldade | Tempo no comum | Golpes que aguenta | Chefe (vitórias) | Derrotas no chefe |
|---|---|---|---|---|
| facil | 4 s | 12 | 29,9 s | 0/4 |
| normal | 7,6 s | 8 | 43 s | 1/4 |
| dificil | 8,4 s | 7 | 61,5 s | 2/4 |
| pesadelo | 13,6 s | 6 | — | 4/4 |

### PvP no Livre (nível 10, com o clamp do modo)

| Classe | Tempo para cair |
|---|---|
| aventureiro | 5,2 s |
| guerreiro | 8,1 s |
| mago | 7,3 s |
| arqueiro | 7,3 s |
| necromante | 7 s |
| alquimista | 7,3 s |

### Aviso útil das habilidades inimigas (p95 aproximado da rede)

| Habilidade | Quem usa | Conjuração | Suportado (150 ms) | Degradado (250 ms) |
|---|---|---|---|---|
| salto_do_duende | duende_saltador | 550 ms | 273 ms | 73 ms |
| golpe | goblin, troll, lobo, peregrino, sombra, sentinela, guerreiro_espectral, eco_arcano, servo_ossuario, falcao_companheiro, lobo_companheiro, urso_companheiro, esqueleto_profano, espectro, coruja_ancia, javali_espiritual, copia_ilusoria, falcao_espectral, duende_saltador, runista_medroso, ticaozinho, floquinho, zunzum, breuzinho, sonequinha, pedrico, estatua_de_gelo, torre_engrenada, cabo_voltaico, cogumelo_pulmao, casulo, braseiro, coluna_antiga, pilar_de_cristal, pedregulho, reflexo_do_sonho | 600 ms | 323 ms | 123 ms |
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
| aventureiro | Mestre de Feras 75% · Batedor 73,4% · Implacável 57,8% · Sobrevivente 71,9% · Pergaminhista 42,2% | Mestre de Feras 32,8% · Batedor 75% · Implacável 32,8% · Sobrevivente 39,1% · Pergaminhista 21,9% | Mestre de Feras 0% · Batedor 81,3% · Implacável 40,6% · Sobrevivente 12,5% · Pergaminhista 1,6% | 100% |
| guerreiro | Carniceiro 50% · Duelista 29,7% · Rúnico 39,1% · Comandante 84,4% · Baluarte 82,8% | Carniceiro 48,4% · Duelista 43,8% · Rúnico 35,9% · Comandante 50% · Baluarte 76,6% | Carniceiro 39,1% · Duelista 15,6% · Rúnico 43,8% · Comandante 50% · Baluarte 65,6% | 79,7% |
| mago | Artilheiro arcano 45,3% · Ocultista 35,9% · Encantador 58,6% · Guardião arcano 64,8% · Lâmina rúnica 30,5% | Artilheiro arcano 27,3% · Ocultista 17,2% · Encantador 39,1% · Guardião arcano 43,8% · Lâmina rúnica 14,1% | Artilheiro arcano 0% · Ocultista 0% · Encantador 3,1% · Guardião arcano 78,9% · Lâmina rúnica 0% | 97,7% |
| arqueiro | Atirador 32% · Mira firme 39,8% · Inabalável 86,7% · Caçador 25% · Flecheiro arcano 43,8% | Atirador 32% · Mira firme 12,5% · Inabalável 54,7% · Caçador 0,8% · Flecheiro arcano 33,6% | Atirador 0% · Mira firme 18,8% · Inabalável 79,7% · Caçador 24,2% · Flecheiro arcano 68% | 98,4% |
| necromante | Senhor da Horda 71,9% · Mestre de Elite 81,3% · Pestilento 70,3% · Pacto de Sangue 53,1% · Ceifador 46,9% | Senhor da Horda 25% · Mestre de Elite 81,3% · Pestilento 13,3% · Pacto de Sangue 15,6% · Ceifador 0% | Senhor da Horda 67,2% · Mestre de Elite 95,3% · Pestilento 54,7% · Pacto de Sangue 6,3% · Ceifador 0% | 100% |
| alquimista | Prismático 49,2% · Hermético 46,9% · Artífice 57,8% · Condensador 47,7% · Andarilho de Prata 44,5% | Prismático 45,3% · Hermético 46,9% · Artífice 34,4% · Condensador 37,5% · Andarilho de Prata 12,5% | Prismático 43,8% · Hermético 46,9% · Artífice 25% · Condensador 43,8% · Andarilho de Prata 3,1% | 70,3% |

### Economia (nível 5, comuns em sequência)

| Classe | XP por minuto | Ouro por minuto (estimado) |
|---|---|---|
| aventureiro | 176 | 105,6 |
| guerreiro | 200,2 | 120,1 |
| mago | 139,4 | 83,6 |
| arqueiro | 162,2 | 97,3 |
| necromante | 209,8 | 125,9 |
| alquimista | 161,9 | 97,1 |
| invocação | 24,4% do dano | — |

### Faixa avançada (equipamento raro, Normal, duas sementes; informativo)

| Classe | Nível | Build | Tempo no comum (s) | Vitórias |
|---|---|---|---|---|
| aventureiro | 20 | focada | 8,5 | 12/12 |
| aventureiro | 20 | dispersa | 6,2 | 12/12 |
| aventureiro | 25 | focada | 6,3 | 12/12 |
| aventureiro | 25 | dispersa | 4,7 | 12/12 |
| aventureiro | 30 | focada | 5,3 | 12/12 |
| aventureiro | 30 | dispersa | 4,3 | 12/12 |
| guerreiro | 20 | focada | 4,9 | 12/12 |
| guerreiro | 20 | dispersa | 2,6 | 12/12 |
| guerreiro | 25 | focada | 3,1 | 12/12 |
| guerreiro | 25 | dispersa | 2,6 | 12/12 |
| guerreiro | 30 | focada | 3,6 | 12/12 |
| guerreiro | 30 | dispersa | 1,6 | 12/12 |
| mago | 20 | focada | 4,6 | 12/12 |
| mago | 20 | dispersa | 4,3 | 12/12 |
| mago | 25 | focada | 2,7 | 12/12 |
| mago | 25 | dispersa | 4,5 | 12/12 |
| mago | 30 | focada | 3,1 | 12/12 |
| mago | 30 | dispersa | 3 | 12/12 |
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
| alquimista | 20 | focada | 5 | 12/12 |
| alquimista | 20 | dispersa | 6,3 | 12/12 |
| alquimista | 25 | focada | 5,2 | 12/12 |
| alquimista | 25 | dispersa | 4,4 | 12/12 |
| alquimista | 30 | focada | 5,6 | 12/12 |
| alquimista | 30 | dispersa | 3,6 | 12/12 |

### XP por minuto na faixa avançada (build focada, equipamento raro)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo |
|---|---|---|---|---|---|
| aventureiro | 20 | 21,9 | 44,7 | 142,2 | 484,4 |
| aventureiro | 25 | 30,4 | 68,1 | 174,5 | 664,7 |
| aventureiro | 30 | 41,2 | 69,1 | 207,9 | 811,6 |
| guerreiro | 20 | 102,9 | 72,8 | 144,3 | 489,5 |
| guerreiro | 25 | 141,2 | 104,4 | 154,1 | 851 |
| guerreiro | 30 | 191,6 | 140 | 268,7 | 758,8 |
| mago | 20 | 26,9 | 46,7 | 165 | 944,8 |
| mago | 25 | 38,8 | 68,5 | 248,3 | 830,1 |
| mago | 30 | 76,5 | 93,5 | 280,9 | 1054,1 |
| arqueiro | 20 | 39,1 | 90 | 316,1 | 904,2 |
| arqueiro | 25 | 37,3 | 63,3 | 184,7 | 513,9 |
| arqueiro | 30 | 55,2 | 82,8 | 205,1 | 593 |
| necromante | 20 | 23,2 | 47,1 | 143,2 | 482,4 |
| necromante | 25 | 33 | 66,6 | 160,2 | 627,5 |
| necromante | 30 | 45,4 | 79,6 | 203,2 | 573,1 |
| alquimista | 20 | 25,7 | 40,3 | 148,9 | 611 |
| alquimista | 25 | 31,9 | 57,6 | 186,5 | 656,4 |
| alquimista | 30 | 46,4 | 66,9 | 223,8 | 947,4 |

### Níveis altos (equipamento raro do nível, Normal, duas sementes)

| Classe | Nível | Vitórias | Tempo no comum (s) |
|---|---|---|---|
| aventureiro | 50 | 100% | 4,6 |
| aventureiro | 75 | 100% | 4,4 |
| aventureiro | 100 | 100% | 4,3 |
| guerreiro | 50 | 100% | 3,6 |
| guerreiro | 75 | 100% | 4,4 |
| guerreiro | 100 | 100% | 3,5 |
| mago | 50 | 100% | 3,8 |
| mago | 75 | 100% | 3,5 |
| mago | 100 | 100% | 4 |
| arqueiro | 50 | 100% | 3,9 |
| arqueiro | 75 | 100% | 3,8 |
| arqueiro | 100 | 100% | 3,2 |
| necromante | 50 | 100% | 4,6 |
| necromante | 75 | 100% | 5,7 |
| necromante | 100 | 100% | 5,3 |
| alquimista | 50 | 100% | 6,8 |
| alquimista | 75 | 100% | 6 |
| alquimista | 100 | 100% | 9,3 |

### Ritmo até o 100 (só combate, mediana das classes)

| Trecho | Minutos de combate |
|---|---|
| 1 › 30 | 485 |
| 30 › 100 | 5685,6 |

### Mundo: regiões (meio da faixa, equipamento incomum; informativo além das vitórias)

| Região | Nível | Vitórias | XP por hora de combate | Min de combate por nível |
|---|---|---|---|---|
| vila_do_centro | 3 | 100% | 9572 | 0,6 |
| campos_do_oeste | 4 | 100% | 12447 | 0,7 |
| encosta_do_leste | 7 | 100% | 10766 | 2,2 |
| floresta_antiga | 7 | 100% | 15185 | 1,6 |
| ruinas_do_norte | 23 | 99,1% | 3819 | 36,1 |
| pico_gelado | 13 | 96,7% | 26529 | 2,9 |
| pantano_sombrio | 15 | 100% | 32400 | 2,8 |
| bosque_do_sul | 8 | 100% | 19209 | 1,6 |
| colinas_do_sudeste | 11 | 96,9% | 16456 | 4 |
| serra_das_vigilias | 21 | 96,9% | 2673 | 47,1 |
| mata_dos_enforcados | 25 | 99% | 3750 | 40 |
| escarpa_do_corvo | 25 | 97,2% | 3072 | 48,8 |
| fortes_da_cinza | 21 | 99,1% | 3733 | 33,8 |
| passo_da_geada | 25 | 98,3% | 3915 | 38,3 |
| vale_dos_sinos | 25 | 100% | 3584 | 41,8 |
| salgueiros_de_cobre | 21 | 100% | 3205 | 39,3 |
| brejo_das_lanternas | 26 | 96,9% | 4561 | 34,2 |
| terracos_do_poente | 25 | 96,9% | 2947 | 50,9 |
| vau_do_sal | 21 | 88,9% | 2646 | 47,6 |
| penhascos_da_bruma | 25 | 98,3% | 3915 | 38,3 |
| charneca_dos_tordos | 26 | 95,2% | 3997 | 39 |
| pedralva | 21 | 96,9% | 2673 | 47,1 |
| pantano_das_mascaras | 25 | 95,8% | 4177 | 35,9 |
| campinas_do_ambar | 26 | 100% | 3677 | 42,4 |
| bosque_de_vidro | 21 | 100% | 3284 | 38,4 |

### Mundo: covis de boss (no nível do covil; grupo de 3 com classes misturadas)

| Covil | Boss | Nível | Sozinho | Em grupo | Vitórias do grupo |
|---|---|---|---|---|---|
| minas_do_rei_goblin | rei_goblin | 12 | 40,5 s | 34,1 s | 100% |
| cabana_da_bruxa | bruxa_do_pantano | 18 | 64,8 s | 36,9 s | 100% |
| ninho_do_dragao | dragao_das_ruinas | 28 | 50,3 s | 46,3 s | 100% |

### Ouro por minuto e custo do primeiro tomo (sem desconto; só ouro direto, sem venda de loot)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo | Tomo no Normal (min) | Tomo no Pesadelo (min) |
|---|---|---|---|---|---|---|---|
| aventureiro | 20 | 339,6 | 273,6 | 253,9 | 232,1 | 36,5 | 43,1 |
| aventureiro | 25 | 338,3 | 476,6 | 402,7 | 398,6 | 21 | 25,1 |
| aventureiro | 30 | 399,3 | 407,5 | 451,3 | 438,2 | 24,5 | 22,8 |
| guerreiro | 20 | 1347,4 | 418,9 | 278,3 | 255 | 23,9 | 39,2 |
| guerreiro | 25 | 1593,3 | 553,6 | 359,5 | 301,2 | 18,1 | 33,2 |
| guerreiro | 30 | 1936,1 | 710,7 | 588,9 | 417,4 | 14,1 | 24 |
| mago | 20 | 384,8 | 309,4 | 331,7 | 600,3 | 32,3 | 16,7 |
| mago | 25 | 493,7 | 355 | 526,4 | 487,8 | 28,2 | 20,5 |
| mago | 30 | 761,1 | 608,8 | 506 | 520,2 | 16,4 | 19,2 |
| arqueiro | 20 | 582,4 | 727,5 | 571 | 486 | 13,7 | 20,6 |
| arqueiro | 25 | 524,2 | 437,5 | 407,4 | 323,2 | 22,9 | 30,9 |
| arqueiro | 30 | 612,6 | 564,6 | 453,8 | 370,9 | 17,7 | 27 |
| necromante | 20 | 303,3 | 351 | 330,2 | 352,8 | 28,5 | 28,3 |
| necromante | 25 | 415,2 | 417,9 | 369,6 | 336,4 | 23,9 | 29,7 |
| necromante | 30 | 489,7 | 465,6 | 495,8 | 367,7 | 21,5 | 27,2 |
| alquimista | 20 | 355,1 | 251,6 | 322 | 365,3 | 39,7 | 27,4 |
| alquimista | 25 | 380,7 | 308,7 | 427,3 | 339,5 | 32,4 | 29,5 |
| alquimista | 30 | 463,7 | 310,4 | 498,4 | 431,8 | 32,2 | 23,2 |

