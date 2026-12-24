# Balanceamento

**Versão:** 1.7 · **Data:** 24/12/2026

> Gerado por `npm run balancear -- --registrar` (tools/balanceamento, D-061). As metas ficam em
> `src/data/balance.json → metas`; o teste `tests/sim/ritmo.test.ts` protege as principais. Os números que mudaram
> e o antes e depois das calibragens estão em docs/DECISOES.md (D-061, D-071, D-074, D-075, D-076, D-078, D-215, D-223, D-235 e D-239).

Sementes: 8 por cenário (1000, 8919, 16838, 24757, 32676, 40595, 48514, 56433). Balance versão 40.

## Resultado: 331/331 metas aprovadas


O identificador `aventureiro` corresponde ao Druida. Nos cenários com equipamento, ele usa garras e escudo,
e o Alquimista usa ombreira e tomo. O Artífice (`tecnoartifice`) usa o Núcleo e luta com os construtos vestidos. As duas armas de classe são da forma comum no nível do personagem.

## Tabelas

### Inimigo comum do mesmo nível, lutas em sequência (mediana)

| Classe | Nível | Golpes | Tempo | Derrotas do jogador |
|---|---|---|---|---|
| aventureiro | 1 | 4 | 5,4 s | 0 |
| aventureiro | 5 | 5 | 6,5 s | 0 |
| aventureiro | 10 | 5 | 5,7 s | 0 |
| guerreiro | 1 | 5 | 6 s | 0 |
| guerreiro | 5 | 5 | 4,8 s | 0 |
| guerreiro | 10 | 4 | 4,2 s | 0 |
| mago | 1 | 4 | 3,7 s | 0 |
| mago | 5 | 4 | 3,7 s | 0 |
| mago | 10 | 5 | 3,7 s | 0 |
| arqueiro | 1 | 5 | 4,7 s | 0 |
| arqueiro | 5 | 5 | 4,2 s | 0 |
| arqueiro | 10 | 4 | 4,7 s | 0 |
| necromante | 1 | 5 | 5,1 s | 0 |
| necromante | 5 | 4 | 5 s | 0 |
| necromante | 10 | 5 | 5,1 s | 0 |
| alquimista | 1 | 5 | 5,1 s | 0 |
| alquimista | 5 | 4 | 4,9 s | 0 |
| alquimista | 10 | 4 | 4,1 s | 0 |
| tecnoartifice | 1 | 3 | 5,7 s | 0 |
| tecnoartifice | 5 | 3 | 4,8 s | 0 |
| tecnoartifice | 10 | 4 | 6 s | 0 |

### Quanto o jogador aguenta de um comum (mediana)

| Classe | Nível | Golpes recebidos | Tempo |
|---|---|---|---|
| aventureiro | 1 | 7 | 18 s |
| aventureiro | 5 | 7 | 16,9 s |
| aventureiro | 10 | 7 | 15,5 s |
| guerreiro | 1 | 7 | 15,2 s |
| guerreiro | 5 | 7 | 14,5 s |
| guerreiro | 10 | 8 | 17,3 s |
| mago | 1 | 6 | 15,2 s |
| mago | 5 | 7 | 14,5 s |
| mago | 10 | 7 | 13,3 s |
| arqueiro | 1 | 6 | 15,2 s |
| arqueiro | 5 | 7 | 14,5 s |
| arqueiro | 10 | 7 | 15,5 s |
| necromante | 1 | 6 | 15,2 s |
| necromante | 5 | 7 | 14,5 s |
| necromante | 10 | 7 | 15,5 s |
| alquimista | 1 | 7 | 18 s |
| alquimista | 5 | 7 | 18,9 s |
| alquimista | 10 | 7 | 17,3 s |
| tecnoartifice | 1 | 7 | 18 s |
| tecnoartifice | 5 | 8 | 17,1 s |
| tecnoartifice | 10 | 7 | 15,5 s |

### Chefe (nível 1, como na fase 1; jogadores no nível 2; grupo com classes misturadas)

| Classe | Grupo | Tempo | Derrotas do grupo |
|---|---|---|---|
| aventureiro | 1 | 31 s | 0 |
| aventureiro | 2 | 22,7 s | 0 |
| aventureiro | 4 | 26,9 s | 0 |
| aventureiro | 6 | 18,9 s | 0 |
| guerreiro | 1 | 26,5 s | 2 |
| guerreiro | 2 | 22 s | 0 |
| guerreiro | 4 | 24,1 s | 0 |
| guerreiro | 6 | 17,9 s | 0 |
| mago | 1 | 37 s | 0 |
| mago | 2 | 28,2 s | 0 |
| mago | 4 | 22,7 s | 0 |
| mago | 6 | 18,6 s | 0 |
| arqueiro | 1 | 29,4 s | 1 |
| arqueiro | 2 | 22,1 s | 0 |
| arqueiro | 4 | 22,4 s | 0 |
| arqueiro | 6 | 16,4 s | 0 |
| necromante | 1 | 31,4 s | 0 |
| necromante | 2 | 23,4 s | 0 |
| necromante | 4 | 21,9 s | 0 |
| necromante | 6 | 18 s | 0 |
| alquimista | 1 | 33,8 s | 0 |
| alquimista | 2 | 15,4 s | 0 |
| alquimista | 4 | 19,6 s | 0 |
| alquimista | 6 | 17,4 s | 0 |
| tecnoartifice | 1 | 26,3 s | 0 |
| tecnoartifice | 2 | 21,9 s | 0 |
| tecnoartifice | 4 | 19,9 s | 0 |
| tecnoartifice | 6 | 18,8 s | 0 |

### Dificuldades (Druida; comum no nível 5, chefe sozinho)

| Dificuldade | Tempo no comum | Golpes que aguenta | Chefe (vitórias) | Derrotas no chefe |
|---|---|---|---|---|
| facil | 3,3 s | 10 | 20,4 s | 0/4 |
| normal | 7,1 s | 7 | 31 s | 0/4 |
| dificil | 6,4 s | 6 | 36,4 s | 0/4 |
| pesadelo | 10,3 s | 5 | — | 4/4 |

### PvP no Livre (nível 10, com o clamp do modo)

| Classe | Tempo para cair |
|---|---|
| aventureiro | 8,7 s |
| guerreiro | 8,4 s |
| mago | 5,9 s |
| arqueiro | 7 s |
| necromante | 6 s |
| alquimista | 8,4 s |
| tecnoartifice | 9,9 s |

### Aviso útil das habilidades inimigas (p95 aproximado da rede)

| Habilidade | Quem usa | Conjuração | Suportado (150 ms) | Degradado (250 ms) |
|---|---|---|---|---|
| lamina_em_brasa | goblin | 550 ms | 273 ms | 73 ms |
| investida_fogo | goblin, rei_goblin, dragao_fogo, ticaozinho | 550 ms | 273 ms | 73 ms |
| nova_gelo | orc, dragao_gelo, floquinho, silente, escultor_de_geada | 550 ms | 273 ms | 73 ms |
| investida_fisico | orc, lobo | 550 ms | 273 ms | 73 ms |
| nova_terra | troll, dragao_das_ruinas, arremessador, pedrico, obelisco_vigia, monarca_de_geodo | 550 ms | 273 ms | 73 ms |
| nova_sagrado | cultista, boss, guardiao_de_marmore, hierofante | 550 ms | 273 ms | 73 ms |
| corte_dilacerante | lobo | 550 ms | 273 ms | 73 ms |
| amarra_vento | lobo, pluminha, velejador, ciclonista, almirante_dos_ventos, harpia_soberana | 550 ms | 273 ms | 73 ms |
| cadeia_sombria | aranha, breuzinho | 550 ms | 273 ms | 73 ms |
| prisao_psiquico | bruxa_do_pantano, espelhante, marionetista, rei_das_mascaras | 550 ms | 273 ms | 73 ms |
| nova_raio | dragao_raio, zunzum, para_raios | 550 ms | 273 ms | 73 ms |
| prisao_trevas | necromante_ancestral, o_apagador | 550 ms | 273 ms | 73 ms |
| prisao_terra | arremessador, obelisco_vigia | 550 ms | 273 ms | 73 ms |
| salto_do_duende | duende_saltador | 550 ms | 273 ms | 73 ms |
| anel_de_chamas | ticaozinho | 550 ms | 273 ms | 73 ms |
| incinerar | vidraceiro | 550 ms | 273 ms | 73 ms |
| tiro_em_leque | vidraceiro, almirante_dos_ventos | 550 ms | 273 ms | 73 ms |
| investida | floquinho | 550 ms | 273 ms | 73 ms |
| prisao_gelo | silente | 550 ms | 273 ms | 73 ms |
| corrente | para_raios | 550 ms | 273 ms | 73 ms |
| ceifa_de_almas | faminto | 550 ms | 273 ms | 73 ms |
| presa_dupla | faminto | 550 ms | 273 ms | 73 ms |
| desafio | penitente | 550 ms | 273 ms | 73 ms |
| investida_de_escudo | guardiao_de_marmore | 550 ms | 273 ms | 73 ms |
| toque_funesto | breuzinho | 488 ms | 274 ms | 74 ms |
| flecha_arcana | velejador | 495 ms | 274 ms | 74 ms |
| golpe | goblin, troll, lobo, peregrino, sombra, sentinela, guerreiro_espectral, eco_arcano, servo_ossuario, esqueleto_profano, espectro, coruja_ancia, javali_espiritual, copia_ilusoria, falcao_espectral, duende_saltador, runista_medroso, ticaozinho, floquinho, zunzum, breuzinho, sonequinha, pedrico, estatua_de_gelo, torre_engrenada, cabo_voltaico, cogumelo_pulmao, casulo, braseiro, coluna_antiga, pilar_de_cristal, pedregulho, reflexo_do_sonho | 600 ms | 323 ms | 123 ms |
| golpe_pesado | orc, cavaleiro_da_morte, rei_goblin, cavaleiro_profano, fornalheiro, para_raios, pedrico, guardiao_de_marmore, monarca_de_geodo | 600 ms | 323 ms | 123 ms |
| nova_glacial | orc, silente | 600 ms | 323 ms | 123 ms |
| golpe_atordoante | orc, cavaleiro_profano | 600 ms | 323 ms | 123 ms |
| estaca_de_pedra | troll | 500 ms | 323 ms | 123 ms |
| dreno_veneno | vampiro, dragao_veneno, enxame_putrido, mae_colmeia | 600 ms | 323 ms | 123 ms |
| golpe_viscoso | slime, mae_colmeia | 600 ms | 323 ms | 123 ms |
| pedregulho | arremessador | 600 ms | 323 ms | 123 ms |
| soprar_fornalha | fornalheiro | 600 ms | 323 ms | 123 ms |
| toque_glacial | floquinho, imperatriz_das_estatuas | 600 ms | 323 ms | 123 ms |
| toque_silente | silente | 600 ms | 323 ms | 123 ms |
| cogumelo_bomba | esporeiro | 600 ms | 323 ms | 123 ms |
| cogumelo_bomba_rapido | esporeiro | 600 ms | 323 ms | 123 ms |
| picadas | enxame_putrido | 600 ms | 323 ms | 123 ms |
| dardo_toxico | enxame_putrido | 500 ms | 323 ms | 123 ms |
| mordida_faminta | faminto, sombra_roubada | 600 ms | 323 ms | 123 ms |
| dreno_trevas | faminto | 600 ms | 323 ms | 123 ms |
| lanca_radiante | candelinha | 500 ms | 323 ms | 123 ms |
| flagelo | penitente | 600 ms | 323 ms | 123 ms |
| sopro_de_pluma | pluminha | 600 ms | 323 ms | 123 ms |
| toque_do_vazio | o_apagador | 600 ms | 323 ms | 123 ms |
| chuva_fisico | almirante_dos_ventos | 600 ms | 323 ms | 123 ms |
| garra_de_harpia | harpia_soberana | 600 ms | 323 ms | 123 ms |
| cabecada_arvore | arvore_viva | 600 ms | 323 ms | 123 ms |
| raio_vampirico | vampiro, bruxa_do_pantano, necromante_ancestral, espectro_tempestade | 504 ms | 352 ms | 152 ms |
| teia | aranha | 504 ms | 370 ms | 170 ms |
| flecha_perfurante | esqueleto | 600 ms | 386 ms | 186 ms |
| faisca_da_bobina | zunzum, bobinadora, maquinista_voltaico | 600 ms | 386 ms | 186 ms |
| raio_do_juizo | cultista, candelinha, guardiao_de_marmore, hierofante | 600 ms | 395 ms | 195 ms |
| fio_cortante | marionetista | 600 ms | 395 ms | 195 ms |
| flecha_de_vento | velejador, almirante_dos_ventos | 600 ms | 395 ms | 195 ms |
| projetil_fogo | goblin, rei_goblin, dragao_fogo, ticaozinho, vidraceiro, fornalheiro, candelinha | 600 ms | 407 ms | 207 ms |
| fragmentos_vento | lobo, pluminha, velejador, ciclonista, harpia_soberana | 600 ms | 407 ms | 207 ms |
| mente_partida | runista_medroso, sonequinha, espelhante, rei_das_mascaras | 600 ms | 407 ms | 207 ms |
| fragmentos_fogo | vidraceiro | 600 ms | 407 ms | 207 ms |
| estilhaco_gelido | silente, escultor_de_geada | 600 ms | 407 ms | 207 ms |
| rastro_gelo | silente | 600 ms | 407 ms | 207 ms |
| fragmentos_veneno | enxame_putrido | 600 ms | 407 ms | 207 ms |
| lasca_de_espelho | espelhante, rei_das_mascaras | 600 ms | 407 ms | 207 ms |
| lufada | pluminha, ciclonista | 600 ms | 407 ms | 207 ms |
| projetil_fisico | velejador, ciclonista, almirante_dos_ventos, harpia_soberana | 600 ms | 407 ms | 207 ms |
| rajada | lobo, pluminha, ciclonista, o_apagador, almirante_dos_ventos, harpia_soberana | 700 ms | 423 ms | 223 ms |
| golpe_demoniaco | boss, dragao_das_ruinas, dragao_fogo, dragao_gelo, dragao_raio, dragao_veneno | 700 ms | 423 ms | 223 ms |
| seta_arcana | piromante_profano | 600 ms | 423 ms | 223 ms |
| faisca_de_vela | ticaozinho, candelinha | 600 ms | 423 ms | 223 ms |
| caco_de_vidro | vidraceiro | 600 ms | 423 ms | 223 ms |
| lanca_tempestuosa | bobinadora, para_raios, ciclonista, maquinista_voltaico | 700 ms | 423 ms | 223 ms |
| olho_do_obelisco | obelisco_vigia | 600 ms | 434 ms | 234 ms |
| projetil_trevas | esqueleto, aranha, necromante_ancestral, breuzinho, faminto, o_apagador | 600 ms | 448 ms | 248 ms |
| sorver_seiva | vampiro | 600 ms | 448 ms | 248 ms |
| cuspe_de_gosma | slime | 600 ms | 466 ms | 266 ms |
| lanca_de_gelo | dragao_gelo, arcanista_glacial | 750 ms | 473 ms | 273 ms |
| feixe_sagrado | cultista, boss, candelinha, penitente, guardiao_de_marmore | 800 ms | 523 ms | 323 ms |
| feixe_gelo | dragao_gelo, floquinho, imperatriz_das_estatuas | 800 ms | 523 ms | 323 ms |
| feixe_fogo | vidraceiro | 800 ms | 523 ms | 323 ms |
| feixe_raio | bobinadora | 800 ms | 523 ms | 323 ms |
| folhas_arvore | arvore_viva | 800 ms | 523 ms | 323 ms |
| flecha | esqueleto, flecha_ancora, esqueleto_do_ossuario, arcanista_glacial | 700 ms | 548 ms | 348 ms |
| cadeia_raio | maquinista_voltaico | 800 ms | 582 ms | 382 ms |
| cadeia_trevas | esqueleto, necromante_ancestral, breuzinho, o_apagador | 800 ms | 586 ms | 386 ms |
| cadeia_veneno | vampiro, slime, dragao_veneno, esporeiro, enxame_putrido | 800 ms | 586 ms | 386 ms |
| cadeia_psiquico | bruxa_do_pantano, runista_medroso, sonequinha, espelhante, marionetista | 800 ms | 586 ms | 386 ms |
| pedra_arremessada | arremessador, obelisco_vigia, monarca_de_geodo | 750 ms | 616 ms | 416 ms |
| chuva_de_flechas | esqueleto, velejador | 900 ms | 623 ms | 423 ms |
| explosao_psiquico | rei_das_mascaras | 900 ms | 623 ms | 423 ms |
| explosao_sagrado | hierofante | 900 ms | 623 ms | 423 ms |
| raio_em_cadeia | dragao_raio, necromante_ancestral, espectro_tempestade, duende_saltador, zunzum, bobinadora | 875 ms | 661 ms | 461 ms |
| chuva_fogo | goblin, rei_goblin, dragao_fogo | 1000 ms | 723 ms | 523 ms |
| lance_terra | troll, dragao_das_ruinas, arremessador, obelisco_vigia, monarca_de_geodo | 900 ms | 723 ms | 523 ms |
| bola_de_fogo | dragao_fogo, piromante_profano, fornalheiro | 1000 ms | 723 ms | 523 ms |
| chuva_gelo | escultor_de_geada, imperatriz_das_estatuas | 1000 ms | 723 ms | 523 ms |
| chuva_raio | maquinista_voltaico | 1000 ms | 723 ms | 523 ms |
| chuva_veneno | mae_colmeia | 1000 ms | 723 ms | 523 ms |
| explosao_raio | dragao_raio, duende_saltador, zunzum, bobinadora, para_raios | 1100 ms | 823 ms | 623 ms |
| marca_de_area | cultista, boss, rei_goblin, bruxa_do_pantano, dragao_das_ruinas, dragao_fogo, dragao_gelo, dragao_raio, dragao_veneno, necromante_ancestral, piromante_profano, o_apagador, hierofante | 1200 ms | 923 ms | 723 ms |

### Builds na arena (ficha inteira)

| Classe | Dirigida vence a dispersa (nível 8) | Dirigida vence a dispersa (nível 30) | Dirigida vence a dispersa (nível 60) | Equipado (raro) vence o sem equipamento (nível 8) |
|---|---|---|---|---|
| aventureiro | Mestre de Feras 28,1% · Batedor 76,6% · Implacável 26,6% · Sobrevivente 98,4% · Pergaminhista 15,6% | Mestre de Feras 50% · Batedor 57,8% · Implacável 10,9% · Sobrevivente 59,4% · Pergaminhista 75% | Mestre de Feras 20,3% · Batedor 45,3% · Implacável 4,7% · Sobrevivente 56,3% · Pergaminhista 65,6% | 100% |
| guerreiro | Carniceiro 25% · Duelista 26,6% · Rúnico 15,6% · Comandante 60,9% · Baluarte 45,3% | Carniceiro 48,4% · Duelista 26,6% · Rúnico 79,7% · Comandante 100% · Baluarte 64,1% | Carniceiro 6,3% · Duelista 0% · Rúnico 79,7% · Comandante 50% · Baluarte 14,1% | 96,9% |
| mago | Artilheiro arcano 1,6% · Ocultista 26,6% · Encantador 31,3% · Guardião arcano 96,9% · Lâmina rúnica 12,5% | Artilheiro arcano 9,4% · Ocultista 6,3% · Encantador 3,1% · Guardião arcano 87,5% · Lâmina rúnica 1,6% | Artilheiro arcano 1,6% · Ocultista 0% · Encantador 0% · Guardião arcano 92,2% · Lâmina rúnica 0% | 100% |
| arqueiro | Atirador 49,2% · Mira firme 42,2% · Inabalável 68,8% · Caçador 42,2% · Flecheiro arcano 46,9% | Atirador 56,3% · Mira firme 27,3% · Inabalável 87,5% · Caçador 5,5% · Flecheiro arcano 36,7% | Atirador 37,5% · Mira firme 4,7% · Inabalável 84,4% · Caçador 0% · Flecheiro arcano 22,7% | 100% |
| necromante | Senhor da Horda 82,8% · Mestre de Elite 88,3% · Pestilento 81,3% · Pacto de Sangue 62,5% · Ceifador 53,1% | Senhor da Horda 40,6% · Mestre de Elite 64,1% · Pestilento 17,2% · Pacto de Sangue 14,1% · Ceifador 0% | Senhor da Horda 89,1% · Mestre de Elite 81,3% · Pestilento 50% · Pacto de Sangue 12,5% · Ceifador 0% | 100% |
| alquimista | Demolidor 35,9% · Mutagênico 46,9% · Provedor 75% · Destilador 31,3% · Volátil 39,1% | Demolidor 76,6% · Mutagênico 53,1% · Provedor 20,3% · Destilador 20,3% · Volátil 31,3% | Demolidor 65,6% · Mutagênico 31,3% · Provedor 28,1% · Destilador 60,9% · Volátil 39,1% | 85,9% |
| tecnoartifice | Canhoneiro 53,9% · Blindado 78,9% · Engenheiro de Campo 45,3% · Mecânico 75,8% · Sucateiro 39,1% | Canhoneiro 40,6% · Blindado 35,2% · Engenheiro de Campo 12,5% · Mecânico 23,4% · Sucateiro 14,8% | Canhoneiro 36,7% · Blindado 15,6% · Engenheiro de Campo 0% · Mecânico 0% · Sucateiro 0% | 94,5% |

### Economia (nível 5, comuns em sequência)

| Classe | XP por minuto | Ouro por minuto (estimado) |
|---|---|---|
| aventureiro | 276,5 | 165,9 |
| guerreiro | 222 | 133,2 |
| mago | 297,2 | 178,3 |
| arqueiro | 175,4 | 105,3 |
| necromante | 184,9 | 110,9 |
| alquimista | 190 | 114 |
| tecnoartifice | 174,7 | 104,8 |
| invocação | 19,7% do dano | — |

### Níveis 20 a 30 (equipamento raro, Normal, duas sementes; informativo)

| Classe | Nível | Build | Tempo no comum (s) | Vitórias |
|---|---|---|---|---|
| aventureiro | 20 | focada | 8,4 | 12/12 |
| aventureiro | 20 | dispersa | 7,1 | 12/12 |
| aventureiro | 25 | focada | 8,7 | 12/12 |
| aventureiro | 25 | dispersa | 8,9 | 12/12 |
| aventureiro | 30 | focada | 7,4 | 12/12 |
| aventureiro | 30 | dispersa | 7,9 | 12/12 |
| guerreiro | 20 | focada | 4,5 | 12/12 |
| guerreiro | 20 | dispersa | 3,2 | 12/12 |
| guerreiro | 25 | focada | 4,8 | 12/12 |
| guerreiro | 25 | dispersa | 2,4 | 12/12 |
| guerreiro | 30 | focada | 3,4 | 12/12 |
| guerreiro | 30 | dispersa | 2,1 | 12/12 |
| mago | 20 | focada | 3,8 | 12/12 |
| mago | 20 | dispersa | 2,3 | 12/12 |
| mago | 25 | focada | 2,5 | 12/12 |
| mago | 25 | dispersa | 3,2 | 12/12 |
| mago | 30 | focada | 3,5 | 12/12 |
| mago | 30 | dispersa | 2,6 | 12/12 |
| arqueiro | 20 | focada | 4,6 | 12/12 |
| arqueiro | 20 | dispersa | 3,5 | 12/12 |
| arqueiro | 25 | focada | 4,1 | 12/12 |
| arqueiro | 25 | dispersa | 2,8 | 12/12 |
| arqueiro | 30 | focada | 4,6 | 12/12 |
| arqueiro | 30 | dispersa | 2,2 | 12/12 |
| necromante | 20 | focada | 5,6 | 12/12 |
| necromante | 20 | dispersa | 5,7 | 12/12 |
| necromante | 25 | focada | 5,2 | 12/12 |
| necromante | 25 | dispersa | 5,4 | 12/12 |
| necromante | 30 | focada | 5,1 | 12/12 |
| necromante | 30 | dispersa | 5,6 | 12/12 |
| alquimista | 20 | focada | 3,6 | 12/12 |
| alquimista | 20 | dispersa | 4,3 | 12/12 |
| alquimista | 25 | focada | 3,5 | 12/12 |
| alquimista | 25 | dispersa | 2,9 | 12/12 |
| alquimista | 30 | focada | 3,7 | 12/12 |
| alquimista | 30 | dispersa | 2 | 12/12 |
| tecnoartifice | 20 | focada | 5,8 | 12/12 |
| tecnoartifice | 20 | dispersa | 5,1 | 12/12 |
| tecnoartifice | 25 | focada | 5,8 | 12/12 |
| tecnoartifice | 25 | dispersa | 5,1 | 12/12 |
| tecnoartifice | 30 | focada | 5,8 | 12/12 |
| tecnoartifice | 30 | dispersa | 3,2 | 12/12 |

### XP por minuto nos níveis 20 a 30 (build focada, equipamento raro)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo |
|---|---|---|---|---|---|
| aventureiro | 20 | 1198,2 | 946,7 | 611,9 | 466 |
| aventureiro | 25 | 1205,9 | 944,8 | 642,5 | 564 |
| aventureiro | 30 | 2450,7 | 1337,2 | 1020,5 | 800,8 |
| guerreiro | 20 | 2347,8 | 623,8 | 568,8 | 502 |
| guerreiro | 25 | 2800 | 1100,5 | 867,9 | 842 |
| guerreiro | 30 | 3302,6 | 1214 | 1095 | 720,4 |
| mago | 20 | 866,3 | 1091,1 | 1140,6 | 881,9 |
| mago | 25 | 1142,8 | 1313,6 | 1339,4 | 1592,3 |
| mago | 30 | 1321,8 | 1551,6 | 1683,1 | 1359,2 |
| arqueiro | 20 | 856,2 | 865 | 783,7 | 915,7 |
| arqueiro | 25 | 801,6 | 748,4 | 793,4 | 706,1 |
| arqueiro | 30 | 904,9 | 734,5 | 968,2 | 787,8 |
| necromante | 20 | 614,6 | 586,9 | 595,5 | 418,1 |
| necromante | 25 | 635,3 | 677,3 | 642,5 | 497,8 |
| necromante | 30 | 863,8 | 876,8 | 764,6 | 798,9 |
| alquimista | 20 | 438,8 | 566,1 | 608,1 | 650,2 |
| alquimista | 25 | 684,4 | 948,4 | 751 | 1026,4 |
| alquimista | 30 | 1220,2 | 999,7 | 1032,1 | 1369,6 |
| tecnoartifice | 20 | 485,6 | 467,9 | 430,1 | 522,9 |
| tecnoartifice | 25 | 554,3 | 556,2 | 555,7 | 558,9 |
| tecnoartifice | 30 | 623,6 | 733 | 688,8 | 728,6 |

### Níveis altos (equipamento raro do nível, Normal, duas sementes)

| Classe | Nível | Vitórias | Tempo no comum (s) |
|---|---|---|---|
| aventureiro | 50 | 100% | 8,4 |
| aventureiro | 75 | 100% | 7,2 |
| aventureiro | 100 | 100% | 4,4 |
| guerreiro | 50 | 100% | 3,6 |
| guerreiro | 75 | 100% | 2,4 |
| guerreiro | 100 | 100% | 2,5 |
| mago | 50 | 100% | 2,1 |
| mago | 75 | 100% | 2,3 |
| mago | 100 | 100% | 3,8 |
| arqueiro | 50 | 100% | 3 |
| arqueiro | 75 | 100% | 4,1 |
| arqueiro | 100 | 100% | 3,6 |
| necromante | 50 | 100% | 4,2 |
| necromante | 75 | 100% | 6,5 |
| necromante | 100 | 100% | 6,5 |
| alquimista | 50 | 100% | 3,1 |
| alquimista | 75 | 100% | 2,6 |
| alquimista | 100 | 100% | 4,7 |
| tecnoartifice | 50 | 100% | 4,1 |
| tecnoartifice | 75 | 100% | 5,8 |
| tecnoartifice | 100 | 100% | 5,8 |

### Ritmo até o 100 (só combate, mediana das classes)

| Modo | Minutos do 1 ao 30 | Minutos do 30 ao 100 | Horas até o 100 |
|---|---|---|---|
| Campanha | 127,6 | 1196,9 | 22,1 |
| Mundo | 195,5 | 1862,3 | 34,3 |

### Mundo: regiões (meio da faixa, equipamento incomum; informativo além das vitórias)

| Região | Nível | Vitórias | XP por hora de combate | Min de combate por nível |
|---|---|---|---|---|
| vila_do_centro | 3 | 100% | 9477 | 1,5 |
| campos_do_oeste | 4 | 100% | 10994 | 2,1 |
| encosta_do_leste | 7 | 97,6% | 8783 | 6,9 |
| floresta_antiga | 7 | 100% | 14602 | 4,2 |
| ruinas_do_norte | 23 | 98,4% | 47167 | 11,6 |
| pico_gelado | 13 | 100% | 18251 | 10,3 |
| pantano_sombrio | 15 | 100% | 34924 | 7 |
| bosque_do_sul | 8 | 100% | 19686 | 3,9 |
| colinas_do_sudeste | 11 | 98,2% | 18520 | 7,4 |
| serra_das_vigilias | 21 | 89,3% | 30743 | 15 |
| mata_dos_enforcados | 25 | 100% | 43907 | 14,6 |
| escarpa_do_corvo | 25 | 94% | 30096 | 21,4 |
| fortes_da_cinza | 21 | 98,4% | 44373 | 10,4 |
| passo_da_geada | 25 | 100% | 41606 | 15,4 |
| vale_dos_sinos | 25 | 100% | 41604 | 15,4 |
| salgueiros_de_cobre | 21 | 100% | 41559 | 11,1 |
| brejo_das_lanternas | 26 | 99,1% | 47406 | 14,6 |
| terracos_do_poente | 25 | 89,3% | 33697 | 19,1 |
| vau_do_sal | 21 | 95,2% | 26989 | 17,1 |
| penhascos_da_bruma | 25 | 100% | 41606 | 15,4 |
| charneca_dos_tordos | 26 | 100% | 41397 | 16,7 |
| pedralva | 21 | 89,3% | 30743 | 15 |
| pantano_das_mascaras | 25 | 99,1% | 48496 | 13,3 |
| campinas_do_ambar | 26 | 100% | 44064 | 15,7 |
| bosque_de_vidro | 21 | 100% | 38940 | 11,8 |

### Mundo: covis de boss (no nível do covil; grupo de 3 com classes misturadas)

| Covil | Boss | Nível | Sozinho | Em grupo | Vitórias do grupo |
|---|---|---|---|---|---|
| minas_do_rei_goblin | rei_goblin | 12 | 30,8 s | 33,5 s | 100% |
| cabana_da_bruxa | bruxa_do_pantano | 18 | 49,5 s | 40,6 s | 100% |
| ninho_do_dragao | dragao_das_ruinas | 28 | 36,2 s | 45,4 s | 100% |

### Ouro por minuto e custo do primeiro tomo (sem desconto; só ouro direto, sem venda de loot)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo | Tomo no Normal (min) | Tomo no Pesadelo (min) |
|---|---|---|---|---|---|---|---|
| aventureiro | 20 | 617,8 | 616,7 | 266 | 291,4 | 16,2 | 34,3 |
| aventureiro | 25 | 812,8 | 559,1 | 395,1 | 353 | 17,9 | 28,3 |
| aventureiro | 30 | 1499,4 | 905,8 | 637,8 | 445 | 11 | 22,5 |
| guerreiro | 20 | 1367 | 362,4 | 384,6 | 236 | 27,6 | 42,4 |
| guerreiro | 25 | 1620,5 | 523 | 529,7 | 407,2 | 19,1 | 24,6 |
| guerreiro | 30 | 1969,2 | 690,7 | 660,5 | 392,6 | 14,5 | 25,5 |
| mago | 20 | 458,2 | 626,3 | 686,9 | 526 | 16 | 19 |
| mago | 25 | 715,8 | 754,5 | 742 | 976,3 | 13,3 | 10,2 |
| mago | 30 | 677,3 | 871,3 | 824,9 | 765,9 | 11,5 | 13,1 |
| arqueiro | 20 | 521,4 | 520,8 | 403 | 479,2 | 19,2 | 20,9 |
| arqueiro | 25 | 443,4 | 466,9 | 447 | 414,9 | 21,4 | 24,1 |
| arqueiro | 30 | 460,9 | 432,4 | 601,3 | 402,4 | 23,1 | 24,8 |
| necromante | 20 | 303,2 | 388,5 | 284,2 | 293,9 | 25,7 | 34 |
| necromante | 25 | 370 | 456,2 | 322,7 | 302,5 | 21,9 | 33,1 |
| necromante | 30 | 421,2 | 520,5 | 465,7 | 536,7 | 19,2 | 18,6 |
| alquimista | 20 | 245,7 | 328,9 | 312,7 | 341,7 | 30,4 | 29,3 |
| alquimista | 25 | 421,2 | 594,5 | 412,5 | 545,1 | 16,8 | 18,3 |
| alquimista | 30 | 689,7 | 581,1 | 565,2 | 848,1 | 17,2 | 11,8 |
| tecnoartifice | 20 | 280,6 | 250,4 | 327,5 | 314,2 | 39,9 | 31,8 |
| tecnoartifice | 25 | 314,7 | 253 | 382,2 | 295,8 | 39,5 | 33,8 |
| tecnoartifice | 30 | 366 | 447,7 | 426,4 | 391,4 | 22,3 | 25,6 |

