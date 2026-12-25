# Balanceamento

**Versão:** 1.7 · **Data:** 25/12/2026

> Gerado por `npm run balancear -- --registrar` (tools/balanceamento, D-061). As metas ficam em
> `src/data/balance.json → metas`; o teste `tests/sim/ritmo.test.ts` protege as principais. Os números que mudaram
> e o antes e depois das calibragens estão em docs/DECISOES.md (D-061, D-071, D-074, D-075, D-076, D-078, D-215, D-223, D-235, D-239 e D-246).

Sementes: 8 por cenário (1000, 8919, 16838, 24757, 32676, 40595, 48514, 56433). Balance versão 41.

## Resultado: 347/347 metas aprovadas


O identificador `aventureiro` corresponde ao Druida. Nos cenários com equipamento, ele usa garras e escudo,
e o Alquimista usa ombreira e tomo. O Artífice (`tecnoartifice`) usa o Núcleo e luta com os construtos vestidos. As duas armas de classe são da forma comum no nível do personagem.

## Tabelas

### Inimigo comum do mesmo nível, lutas em sequência (mediana)

| Classe | Nível | Golpes | Tempo | Derrotas do jogador |
|---|---|---|---|---|
| aventureiro | 1 | 4 | 5,4 s | 0 |
| aventureiro | 5 | 5 | 6,5 s | 0 |
| aventureiro | 10 | 5 | 6,4 s | 0 |
| guerreiro | 1 | 5 | 6 s | 0 |
| guerreiro | 5 | 5 | 5,7 s | 0 |
| guerreiro | 10 | 4 | 4,7 s | 0 |
| mago | 1 | 4 | 3,9 s | 0 |
| mago | 5 | 5 | 4,2 s | 0 |
| mago | 10 | 4 | 3,7 s | 0 |
| arqueiro | 1 | 4 | 3,6 s | 0 |
| arqueiro | 5 | 4 | 4,2 s | 0 |
| arqueiro | 10 | 4 | 3,6 s | 0 |
| necromante | 1 | 5 | 5,1 s | 0 |
| necromante | 5 | 4 | 5 s | 0 |
| necromante | 10 | 5 | 4,5 s | 0 |
| alquimista | 1 | 5 | 5,1 s | 0 |
| alquimista | 5 | 5 | 5 s | 0 |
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
| aventureiro | 4 | 26,3 s | 0 |
| aventureiro | 6 | 18,5 s | 0 |
| guerreiro | 1 | 26,5 s | 2 |
| guerreiro | 2 | 22 s | 0 |
| guerreiro | 4 | 24 s | 0 |
| guerreiro | 6 | 17,8 s | 0 |
| mago | 1 | 38,2 s | 0 |
| mago | 2 | 29,4 s | 0 |
| mago | 4 | 22,4 s | 0 |
| mago | 6 | 18,6 s | 0 |
| arqueiro | 1 | 25,6 s | 1 |
| arqueiro | 2 | 20,7 s | 0 |
| arqueiro | 4 | 22,7 s | 0 |
| arqueiro | 6 | 16,3 s | 0 |
| necromante | 1 | 31,4 s | 0 |
| necromante | 2 | 23,4 s | 0 |
| necromante | 4 | 21,9 s | 0 |
| necromante | 6 | 17,7 s | 0 |
| alquimista | 1 | 33,8 s | 0 |
| alquimista | 2 | 15,4 s | 0 |
| alquimista | 4 | 19,6 s | 0 |
| alquimista | 6 | 17,3 s | 0 |
| tecnoartifice | 1 | 26,3 s | 0 |
| tecnoartifice | 2 | 21,9 s | 0 |
| tecnoartifice | 4 | 20,9 s | 0 |
| tecnoartifice | 6 | 18,4 s | 0 |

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
| necromante | 6,5 s |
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
| golpe | goblin, troll, lobo, peregrino, sombra, sentinela, guerreiro_espectral, eco_arcano, servo_ossuario, esqueleto_profano, espectro, coruja_ancia, javali_espiritual, copia_ilusoria, falcao_espectral, duende_saltador, runista_medroso, ticaozinho, floquinho, zunzum, breuzinho, sonequinha, pedrico, estatua_de_gelo, torre_engrenada, cabo_voltaico, cogumelo_pulmao, casulo, braseiro, coluna_antiga, pilar_de_cristal, pedregulho, reflexo_do_sonho, sino_estalo, sino_ceifaluz, sino_carcereiro, sino_estandarte, sino_cerva | 600 ms | 323 ms | 123 ms |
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
| estilhaco_gelido | silente, escultor_de_geada, sino_raspa, sino_mariposa, sino_relicario, sino_agulhao, sino_escrivao, sino_haldora, sino_voraz, sino_fundidor, sino_barqueira, sino_astrolabio, sino_vaelthor | 600 ms | 407 ms | 207 ms |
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
| sino_raspa_magia | sino_raspa | 840 ms | 563 ms | 363 ms |
| sino_relicario_magia | sino_relicario, sino_haldora, sino_fundidor, sino_astrolabio | 840 ms | 563 ms | 363 ms |
| cadeia_raio | maquinista_voltaico | 800 ms | 582 ms | 382 ms |
| cadeia_trevas | esqueleto, necromante_ancestral, breuzinho, o_apagador | 800 ms | 586 ms | 386 ms |
| cadeia_veneno | vampiro, slime, dragao_veneno, esporeiro, enxame_putrido | 800 ms | 586 ms | 386 ms |
| cadeia_psiquico | bruxa_do_pantano, runista_medroso, sonequinha, espelhante, marionetista | 800 ms | 586 ms | 386 ms |
| pedra_arremessada | arremessador, obelisco_vigia, monarca_de_geodo | 750 ms | 616 ms | 416 ms |
| chuva_de_flechas | esqueleto, velejador | 900 ms | 623 ms | 423 ms |
| explosao_psiquico | rei_das_mascaras | 900 ms | 623 ms | 423 ms |
| explosao_sagrado | hierofante | 900 ms | 623 ms | 423 ms |
| raio_em_cadeia | dragao_raio, necromante_ancestral, espectro_tempestade, duende_saltador, zunzum, bobinadora | 875 ms | 661 ms | 461 ms |
| sino_estalo_magia | sino_estalo | 960 ms | 683 ms | 483 ms |
| chuva_fogo | goblin, rei_goblin, dragao_fogo | 1000 ms | 723 ms | 523 ms |
| lance_terra | troll, dragao_das_ruinas, arremessador, obelisco_vigia, monarca_de_geodo | 900 ms | 723 ms | 523 ms |
| bola_de_fogo | dragao_fogo, piromante_profano, fornalheiro | 1000 ms | 723 ms | 523 ms |
| chuva_gelo | escultor_de_geada, imperatriz_das_estatuas | 1000 ms | 723 ms | 523 ms |
| chuva_raio | maquinista_voltaico | 1000 ms | 723 ms | 523 ms |
| chuva_veneno | mae_colmeia | 1000 ms | 723 ms | 523 ms |
| sino_agulhao_magia | sino_agulhao | 960 ms | 774 ms | 574 ms |
| sino_ceifaluz_magia | sino_ceifaluz | 1080 ms | 803 ms | 603 ms |
| explosao_raio | dragao_raio, duende_saltador, zunzum, bobinadora, para_raios | 1100 ms | 823 ms | 623 ms |
| sino_mariposa_magia | sino_mariposa, sino_escrivao, sino_carcereiro, sino_voraz, sino_estandarte, sino_barqueira, sino_cerva, sino_vaelthor | 1080 ms | 914 ms | 714 ms |
| marca_de_area | cultista, boss, rei_goblin, bruxa_do_pantano, dragao_das_ruinas, dragao_fogo, dragao_gelo, dragao_raio, dragao_veneno, necromante_ancestral, piromante_profano, o_apagador, hierofante | 1200 ms | 923 ms | 723 ms |
| sino_escrivao_magia | sino_escrivao | 1200 ms | 923 ms | 723 ms |
| sino_voraz_magia | sino_voraz | 1200 ms | 923 ms | 723 ms |
| sino_barqueira_magia | sino_barqueira | 1200 ms | 923 ms | 723 ms |
| sino_vaelthor_magia | sino_vaelthor | 1200 ms | 923 ms | 723 ms |
| sino_fundidor_magia | sino_fundidor | 1320 ms | 1134 ms | 934 ms |
| sino_carcereiro_magia | sino_carcereiro | 1440 ms | 1163 ms | 963 ms |
| sino_estandarte_magia | sino_estandarte | 1440 ms | 1163 ms | 963 ms |
| sino_cerva_magia | sino_cerva | 1440 ms | 1163 ms | 963 ms |
| sino_haldora_magia | sino_haldora | 1320 ms | 1168 ms | 968 ms |
| sino_astrolabio_magia | sino_astrolabio | 1320 ms | 1168 ms | 968 ms |

### Builds na arena (ficha inteira)

| Classe | Dirigida vence a dispersa (nível 8) | Dirigida vence a dispersa (nível 30) | Dirigida vence a dispersa (nível 60) | Equipado (raro) vence o sem equipamento (nível 8) |
|---|---|---|---|---|
| aventureiro | Mestre de Feras 32,8% · Batedor 79,7% · Implacável 25% · Sobrevivente 96,9% · Pergaminhista 10,9% | Mestre de Feras 25% · Batedor 21,9% · Implacável 10,9% · Sobrevivente 39,1% · Pergaminhista 62,5% | Mestre de Feras 0% · Batedor 0% · Implacável 0% · Sobrevivente 17,2% · Pergaminhista 68,8% | 100% |
| guerreiro | Carniceiro 25% · Duelista 28,1% · Rúnico 15,6% · Comandante 62,5% · Baluarte 48,4% | Carniceiro 50% · Duelista 26,6% · Rúnico 79,7% · Comandante 100% · Baluarte 60,9% | Carniceiro 17,2% · Duelista 0% · Rúnico 79,7% · Comandante 50% · Baluarte 4,7% | 98,4% |
| mago | Artilheiro arcano 1,6% · Ocultista 23,4% · Encantador 32,8% · Guardião arcano 98,4% · Lâmina rúnica 9,4% | Artilheiro arcano 12,5% · Ocultista 3,1% · Encantador 3,1% · Guardião arcano 93% · Lâmina rúnica 4,7% | Artilheiro arcano 0% · Ocultista 6,3% · Encantador 0% · Guardião arcano 90,6% · Lâmina rúnica 0% | 100% |
| arqueiro | Atirador 53,1% · Mira firme 35,9% · Inabalável 62,5% · Caçador 43,8% · Flecheiro arcano 35,9% | Atirador 55,5% · Mira firme 41,4% · Inabalável 89,1% · Caçador 24,2% · Flecheiro arcano 50% | Atirador 50% · Mira firme 35,2% · Inabalável 78,1% · Caçador 15,6% · Flecheiro arcano 55,5% | 90,6% |
| necromante | Senhor da Horda 87,5% · Mestre de Elite 85,9% · Pestilento 79,7% · Pacto de Sangue 53,1% · Ceifador 50% | Senhor da Horda 34,4% · Mestre de Elite 57,8% · Pestilento 14,8% · Pacto de Sangue 12,5% · Ceifador 0% | Senhor da Horda 62,5% · Mestre de Elite 59,4% · Pestilento 26,6% · Pacto de Sangue 17,2% · Ceifador 0% | 100% |
| alquimista | Demolidor 35,9% · Mutagênico 46,9% · Provedor 75% · Destilador 31,3% · Volátil 39,1% | Demolidor 76,6% · Mutagênico 53,1% · Provedor 20,3% · Destilador 20,3% · Volátil 31,3% | Demolidor 78,1% · Mutagênico 0% · Provedor 0% · Destilador 37,5% · Volátil 40,6% | 85,9% |
| tecnoartifice | Canhoneiro 53,9% · Blindado 78,9% · Engenheiro de Campo 45,3% · Mecânico 75,8% · Sucateiro 39,1% | Canhoneiro 39,1% · Blindado 40,6% · Engenheiro de Campo 10,9% · Mecânico 25% · Sucateiro 15,6% | Canhoneiro 35,2% · Blindado 35,9% · Engenheiro de Campo 4,7% · Mecânico 0% · Sucateiro 0,8% | 94,5% |

### Economia (nível 5, comuns em sequência)

| Classe | XP por minuto | Ouro por minuto (estimado) |
|---|---|---|
| aventureiro | 276,5 | 165,9 |
| guerreiro | 214,3 | 128,6 |
| mago | 297,2 | 178,3 |
| arqueiro | 190,9 | 114,5 |
| necromante | 185,5 | 111,3 |
| alquimista | 190 | 114 |
| tecnoartifice | 174,7 | 104,8 |
| invocação | 19,7% do dano | — |

### Níveis 20 a 30 (equipamento raro, Normal, duas sementes; informativo)

| Classe | Nível | Build | Tempo no comum (s) | Vitórias |
|---|---|---|---|---|
| aventureiro | 20 | focada | 4,9 | 12/12 |
| aventureiro | 20 | dispersa | 4,7 | 12/12 |
| aventureiro | 25 | focada | 9,4 | 12/12 |
| aventureiro | 25 | dispersa | 4,4 | 12/12 |
| aventureiro | 30 | focada | 4,9 | 12/12 |
| aventureiro | 30 | dispersa | 4,5 | 12/12 |
| guerreiro | 20 | focada | 4,3 | 12/12 |
| guerreiro | 20 | dispersa | 3,4 | 12/12 |
| guerreiro | 25 | focada | 3,6 | 12/12 |
| guerreiro | 25 | dispersa | 3,4 | 12/12 |
| guerreiro | 30 | focada | 3,6 | 12/12 |
| guerreiro | 30 | dispersa | 2,1 | 12/12 |
| mago | 20 | focada | 3,5 | 12/12 |
| mago | 20 | dispersa | 2,5 | 12/12 |
| mago | 25 | focada | 3,9 | 12/12 |
| mago | 25 | dispersa | 3,2 | 12/12 |
| mago | 30 | focada | 3,5 | 12/12 |
| mago | 30 | dispersa | 2,7 | 12/12 |
| arqueiro | 20 | focada | 3,7 | 12/12 |
| arqueiro | 20 | dispersa | 3,1 | 12/12 |
| arqueiro | 25 | focada | 4,6 | 12/12 |
| arqueiro | 25 | dispersa | 2,2 | 12/12 |
| arqueiro | 30 | focada | 3,1 | 12/12 |
| arqueiro | 30 | dispersa | 1,9 | 12/12 |
| necromante | 20 | focada | 5,1 | 12/12 |
| necromante | 20 | dispersa | 5,6 | 12/12 |
| necromante | 25 | focada | 4,8 | 12/12 |
| necromante | 25 | dispersa | 4,3 | 12/12 |
| necromante | 30 | focada | 4,7 | 12/12 |
| necromante | 30 | dispersa | 4,5 | 12/12 |
| alquimista | 20 | focada | 3,6 | 12/12 |
| alquimista | 20 | dispersa | 4,3 | 12/12 |
| alquimista | 25 | focada | 3,5 | 12/12 |
| alquimista | 25 | dispersa | 2,5 | 12/12 |
| alquimista | 30 | focada | 3,7 | 12/12 |
| alquimista | 30 | dispersa | 2 | 12/12 |
| tecnoartifice | 20 | focada | 5,8 | 12/12 |
| tecnoartifice | 20 | dispersa | 5,3 | 12/12 |
| tecnoartifice | 25 | focada | 5,8 | 12/12 |
| tecnoartifice | 25 | dispersa | 5,1 | 12/12 |
| tecnoartifice | 30 | focada | 5,8 | 12/12 |
| tecnoartifice | 30 | dispersa | 3,1 | 12/12 |

### XP por minuto nos níveis 20 a 30 (build focada, equipamento raro)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo |
|---|---|---|---|---|---|
| aventureiro | 20 | 2655,7 | 2793,4 | 1229,1 | 1081,7 |
| aventureiro | 25 | 2572,8 | 3174,3 | 1713,5 | 1366,2 |
| aventureiro | 30 | 3238 | 3836,2 | 2428,9 | 1904,7 |
| guerreiro | 20 | 2288,1 | 584,2 | 489,6 | 494,1 |
| guerreiro | 25 | 2800 | 1030,7 | 633,5 | 779,8 |
| guerreiro | 30 | 3302,6 | 1406,7 | 1023,4 | 748,5 |
| mago | 20 | 904 | 1070,6 | 869,7 | 854,1 |
| mago | 25 | 1125,8 | 1185 | 1240,8 | 1226,9 |
| mago | 30 | 1290,9 | 1430,1 | 1564,1 | 1359,2 |
| arqueiro | 20 | 905 | 984 | 969,5 | 1157,2 |
| arqueiro | 25 | 892,6 | 823,7 | 1019,7 | 887,1 |
| arqueiro | 30 | 1025,8 | 956,5 | 1079,4 | 986,7 |
| necromante | 20 | 621,6 | 661,7 | 631,7 | 596,7 |
| necromante | 25 | 659,6 | 779,5 | 741,2 | 741,1 |
| necromante | 30 | 897,9 | 1001,1 | 862,8 | 855 |
| alquimista | 20 | 438,8 | 566,1 | 608,1 | 650,2 |
| alquimista | 25 | 631,6 | 948,4 | 751 | 1026,4 |
| alquimista | 30 | 1220,2 | 999,7 | 1032,1 | 1369,6 |
| tecnoartifice | 20 | 485,6 | 467,9 | 430,1 | 517,9 |
| tecnoartifice | 25 | 554,3 | 556,2 | 542,3 | 545,1 |
| tecnoartifice | 30 | 623,6 | 633 | 526,3 | 685,4 |

### Níveis altos (equipamento raro do nível, Normal)

| Classe | Nível | Vitórias | Tempo no comum (s) |
|---|---|---|---|
| aventureiro | 50 | 100% | 5 |
| aventureiro | 75 | 100% | 3,2 |
| aventureiro | 100 | 100% | 3,2 |
| guerreiro | 50 | 100% | 3,3 |
| guerreiro | 75 | 100% | 2,9 |
| guerreiro | 100 | 100% | 2,7 |
| mago | 50 | 100% | 3,3 |
| mago | 75 | 100% | 2,9 |
| mago | 100 | 100% | 3,3 |
| arqueiro | 50 | 100% | 3,6 |
| arqueiro | 75 | 100% | 3 |
| arqueiro | 100 | 100% | 2,9 |
| necromante | 50 | 100% | 4 |
| necromante | 75 | 100% | 5 |
| necromante | 100 | 100% | 5,2 |
| alquimista | 50 | 100% | 3,3 |
| alquimista | 75 | 100% | 2,6 |
| alquimista | 100 | 100% | 4 |
| tecnoartifice | 50 | 100% | 5,8 |
| tecnoartifice | 75 | 100% | 5,9 |
| tecnoartifice | 100 | 100% | 5,4 |

### Ritmo até o 100 (só combate, mediana das classes)

| Modo | Minutos do 1 ao 30 | Minutos do 30 ao 100 | Horas até o 100 |
|---|---|---|---|
| Campanha | 119,6 | 1180,8 | 21,7 |
| Mundo | 274,8 | 2755,8 | 50,5 |

### Mundo: regiões (meio da faixa, equipamento incomum; informativo além das vitórias)

| Região | Nível | Vitórias | XP por hora de combate | Min de combate por nível |
|---|---|---|---|---|
| vila_do_centro | 3 | 100% | 9540 | 2,2 |
| campos_do_oeste | 4 | 100% | 10468 | 3,3 |
| encosta_do_leste | 7 | 97,6% | 9278 | 9,8 |
| floresta_antiga | 7 | 100% | 13900 | 6,6 |
| ruinas_do_norte | 23 | 100% | 46627 | 17,6 |
| pico_gelado | 13 | 100% | 23110 | 12,2 |
| pantano_sombrio | 15 | 100% | 35946 | 10,2 |
| bosque_do_sul | 8 | 100% | 20377 | 5,7 |
| colinas_do_sudeste | 11 | 97,3% | 19557 | 10,6 |
| serra_das_vigilias | 21 | 94,6% | 30743 | 22,5 |
| mata_dos_enforcados | 25 | 100% | 46961 | 20,5 |
| escarpa_do_corvo | 25 | 94% | 38143 | 25,3 |
| fortes_da_cinza | 21 | 100% | 45667 | 15,1 |
| passo_da_geada | 25 | 100% | 48918 | 19,7 |
| vale_dos_sinos | 25 | 100% | 43484 | 22,2 |
| salgueiros_de_cobre | 21 | 99% | 42226 | 16,4 |
| brejo_das_lanternas | 26 | 100% | 47406 | 21,9 |
| terracos_do_poente | 25 | 92% | 37714 | 25,6 |
| vau_do_sal | 21 | 100% | 35237 | 19,6 |
| penhascos_da_bruma | 25 | 100% | 48918 | 19,7 |
| charneca_dos_tordos | 26 | 100% | 61845 | 16,8 |
| pedralva | 21 | 94,6% | 30743 | 22,5 |
| pantano_das_mascaras | 25 | 100% | 53373 | 18,1 |
| campinas_do_ambar | 26 | 100% | 48700 | 21,3 |
| bosque_de_vidro | 21 | 100% | 42639 | 16,2 |

### Mundo: covis de boss (no nível do covil; grupo de 3 com classes misturadas)

| Covil | Boss | Nível | Sozinho | Em grupo | Vitórias do grupo |
|---|---|---|---|---|---|
| minas_do_rei_goblin | rei_goblin | 12 | 31,8 s | 32,4 s | 100% |
| cabana_da_bruxa | bruxa_do_pantano | 18 | 51,6 s | 36 s | 100% |
| ninho_do_dragao | dragao_das_ruinas | 28 | 39,3 s | 44,8 s | 100% |

### Ouro por minuto e custo do primeiro tomo (sem desconto; só ouro direto, sem venda de loot)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo | Tomo no Normal (min) | Tomo no Pesadelo (min) |
|---|---|---|---|---|---|---|---|
| aventureiro | 20 | 1841,3 | 1721,3 | 614,5 | 590 | 5,8 | 16,9 |
| aventureiro | 25 | 1555 | 1712,1 | 1025,7 | 703 | 5,8 | 14,2 |
| aventureiro | 30 | 1991,1 | 2163,8 | 1455,4 | 1194,1 | 4,6 | 8,4 |
| guerreiro | 20 | 1301,7 | 347,7 | 333,8 | 232,3 | 28,8 | 43,1 |
| guerreiro | 25 | 1620,5 | 489,8 | 361,3 | 341,5 | 20,4 | 29,3 |
| guerreiro | 30 | 1969,2 | 651,4 | 615,2 | 391,6 | 15,4 | 25,5 |
| mago | 20 | 490,2 | 633,3 | 625,1 | 575,7 | 15,8 | 17,4 |
| mago | 25 | 684,5 | 656,4 | 754,4 | 781,3 | 15,2 | 12,8 |
| mago | 30 | 773,7 | 845,4 | 713,8 | 793,2 | 11,8 | 12,6 |
| arqueiro | 20 | 579,2 | 672,2 | 622,5 | 739 | 14,9 | 13,5 |
| arqueiro | 25 | 640,9 | 470,7 | 641,5 | 471 | 21,2 | 21,2 |
| arqueiro | 30 | 732,7 | 506,5 | 711 | 609,4 | 19,7 | 16,4 |
| necromante | 20 | 348,1 | 454,4 | 366,1 | 363,8 | 22 | 27,5 |
| necromante | 25 | 374,5 | 463,6 | 501,1 | 421,9 | 21,6 | 23,7 |
| necromante | 30 | 496,4 | 540 | 530,7 | 532,1 | 18,5 | 18,8 |
| alquimista | 20 | 245,7 | 328,9 | 312,7 | 341,7 | 30,4 | 29,3 |
| alquimista | 25 | 391 | 594,5 | 412,5 | 545,1 | 16,8 | 18,3 |
| alquimista | 30 | 689,7 | 581,1 | 565,2 | 848,1 | 17,2 | 11,8 |
| tecnoartifice | 20 | 280,6 | 250,4 | 327,5 | 311,2 | 39,9 | 32,1 |
| tecnoartifice | 25 | 314,7 | 253 | 325,9 | 319,3 | 39,5 | 31,3 |
| tecnoartifice | 30 | 366 | 410 | 393,7 | 368,2 | 24,4 | 27,2 |

