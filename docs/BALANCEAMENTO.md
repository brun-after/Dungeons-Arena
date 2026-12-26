# Balanceamento

**Versão:** 1.8 · **Data:** 26/12/2026

> Gerado por `npm run balancear -- --registrar` (tools/balanceamento, D-061). As metas ficam em
> `src/data/balance.json → metas`; o teste `tests/sim/ritmo.test.ts` protege as principais. Os números que mudaram
> e o antes e depois das calibragens estão em docs/DECISOES.md (D-061, D-071, D-074, D-075, D-076, D-078, D-215, D-223, D-235, D-239, D-246 e D-247).

Sementes: 8 por cenário (1000, 8919, 16838, 24757, 32676, 40595, 48514, 56433). Balance versão 42.

## Resultado: 347/347 metas aprovadas


O identificador `aventureiro` corresponde ao Druida. Nos cenários com equipamento, ele usa garras e escudo,
e o Alquimista usa ombreira e tomo. O Artífice (`tecnoartifice`) usa o Núcleo e luta com os construtos vestidos. As duas armas de classe são da forma comum no nível do personagem.

## Tabelas

### Inimigo comum do mesmo nível, lutas em sequência (mediana)

| Classe | Nível | Golpes | Tempo | Derrotas do jogador |
|---|---|---|---|---|
| aventureiro | 1 | 4 | 3,9 s | 0 |
| aventureiro | 5 | 4 | 3,6 s | 0 |
| aventureiro | 10 | 4 | 5,2 s | 0 |
| guerreiro | 1 | 5 | 6 s | 0 |
| guerreiro | 5 | 5 | 5,7 s | 0 |
| guerreiro | 10 | 4 | 4,7 s | 0 |
| mago | 1 | 5 | 4,4 s | 0 |
| mago | 5 | 5 | 5,7 s | 0 |
| mago | 10 | 5 | 5 s | 0 |
| arqueiro | 1 | 4 | 3,6 s | 0 |
| arqueiro | 5 | 4 | 3 s | 0 |
| arqueiro | 10 | 3 | 2,9 s | 0 |
| necromante | 1 | 4 | 5,1 s | 0 |
| necromante | 5 | 3 | 3,5 s | 0 |
| necromante | 10 | 3 | 3,1 s | 0 |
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
| aventureiro | 1 | 21,1 s | 0 |
| aventureiro | 2 | 19,3 s | 0 |
| aventureiro | 4 | 21,9 s | 0 |
| aventureiro | 6 | 16,5 s | 0 |
| guerreiro | 1 | 26,5 s | 2 |
| guerreiro | 2 | 20,3 s | 0 |
| guerreiro | 4 | 15,8 s | 0 |
| guerreiro | 6 | 15,8 s | 0 |
| mago | 1 | 35,4 s | 2 |
| mago | 2 | 22,9 s | 0 |
| mago | 4 | 16,1 s | 0 |
| mago | 6 | 15,2 s | 0 |
| arqueiro | 1 | 18,6 s | 0 |
| arqueiro | 2 | 16,2 s | 0 |
| arqueiro | 4 | 17,8 s | 0 |
| arqueiro | 6 | 15,5 s | 0 |
| necromante | 1 | 27 s | 0 |
| necromante | 2 | 18,1 s | 0 |
| necromante | 4 | 15 s | 0 |
| necromante | 6 | 14,9 s | 0 |
| alquimista | 1 | 33,8 s | 0 |
| alquimista | 2 | 12,2 s | 0 |
| alquimista | 4 | 14,5 s | 0 |
| alquimista | 6 | 14,4 s | 0 |
| tecnoartifice | 1 | 26,3 s | 0 |
| tecnoartifice | 2 | 18,2 s | 0 |
| tecnoartifice | 4 | 18,2 s | 0 |
| tecnoartifice | 6 | 16,3 s | 0 |

### Dificuldades (Druida; comum no nível 5, chefe sozinho)

| Dificuldade | Tempo no comum | Golpes que aguenta | Chefe (vitórias) | Derrotas no chefe |
|---|---|---|---|---|
| facil | 2,9 s | 10 | 13,9 s | 0/4 |
| normal | 4,2 s | 7 | 22,9 s | 0/4 |
| dificil | 6,9 s | 6 | 30 s | 0/4 |
| pesadelo | 6,9 s | 5 | 31,5 s | 1/4 |

### PvP no Livre (nível 10, com o clamp do modo)

| Classe | Tempo para cair |
|---|---|
| aventureiro | 3,5 s |
| guerreiro | 8,4 s |
| mago | 9,1 s |
| arqueiro | 6,5 s |
| necromante | 5,7 s |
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
| aventureiro | Mestre de Feras 32,8% · Batedor 65,6% · Implacável 32,8% · Sobrevivente 79,7% · Pergaminhista 17,2% | Mestre de Feras 34,4% · Batedor 35,9% · Implacável 18,8% · Sobrevivente 29,7% · Pergaminhista 78,1% | Mestre de Feras 0% · Batedor 0% · Implacável 0% · Sobrevivente 18,8% · Pergaminhista 76,6% | 100% |
| guerreiro | Carniceiro 25% · Duelista 28,1% · Rúnico 15,6% · Comandante 62,5% · Baluarte 48,4% | Carniceiro 50% · Duelista 26,6% · Rúnico 79,7% · Comandante 100% · Baluarte 60,9% | Carniceiro 17,2% · Duelista 0% · Rúnico 79,7% · Comandante 50% · Baluarte 4,7% | 98,4% |
| mago | Artilheiro arcano 23,4% · Ocultista 48,4% · Encantador 49,2% · Guardião arcano 85,9% · Lâmina rúnica 22,7% | Artilheiro arcano 6,3% · Ocultista 34,4% · Encantador 17,2% · Guardião arcano 71,9% · Lâmina rúnica 3,1% | Artilheiro arcano 0% · Ocultista 46,9% · Encantador 0% · Guardião arcano 60,9% · Lâmina rúnica 0% | 100% |
| arqueiro | Atirador 14,8% · Mira firme 49,2% · Inabalável 68,8% · Caçador 78,1% · Flecheiro arcano 21,9% | Atirador 65,6% · Mira firme 45,3% · Inabalável 85,9% · Caçador 20,3% · Flecheiro arcano 68,8% | Atirador 25% · Mira firme 7% · Inabalável 17,2% · Caçador 1,6% · Flecheiro arcano 48,4% | 82,8% |
| necromante | Senhor da Horda 89,8% · Mestre de Elite 81,3% · Pestilento 90,6% · Pacto de Sangue 50% · Ceifador 55,5% | Senhor da Horda 15,6% · Mestre de Elite 57,8% · Pestilento 35,9% · Pacto de Sangue 40,6% · Ceifador 59,4% | Senhor da Horda 12,5% · Mestre de Elite 53,1% · Pestilento 51,6% · Pacto de Sangue 45,3% · Ceifador 63,3% | 100% |
| alquimista | Demolidor 35,9% · Mutagênico 46,9% · Provedor 75% · Destilador 31,3% · Volátil 39,1% | Demolidor 76,6% · Mutagênico 53,1% · Provedor 20,3% · Destilador 20,3% · Volátil 31,3% | Demolidor 78,1% · Mutagênico 0% · Provedor 0% · Destilador 37,5% · Volátil 40,6% | 85,9% |
| tecnoartifice | Canhoneiro 53,9% · Blindado 78,9% · Engenheiro de Campo 45,3% · Mecânico 75,8% · Sucateiro 39,1% | Canhoneiro 39,1% · Blindado 40,6% · Engenheiro de Campo 10,9% · Mecânico 25% · Sucateiro 15,6% | Canhoneiro 35,2% · Blindado 35,9% · Engenheiro de Campo 4,7% · Mecânico 0% · Sucateiro 0,8% | 94,5% |

### Economia (nível 5, comuns em sequência)

| Classe | XP por minuto | Ouro por minuto (estimado) |
|---|---|---|
| aventureiro | 541,1 | 324,7 |
| guerreiro | 214,3 | 128,6 |
| mago | 168,8 | 101,3 |
| arqueiro | 258,3 | 155 |
| necromante | 229,4 | 137,6 |
| alquimista | 190 | 114 |
| tecnoartifice | 174,7 | 104,8 |
| invocação | 10,2% do dano | — |

### Níveis 20 a 30 (equipamento raro, Normal, duas sementes; informativo)

| Classe | Nível | Build | Tempo no comum (s) | Vitórias |
|---|---|---|---|---|
| aventureiro | 20 | focada | 4,7 | 12/12 |
| aventureiro | 20 | dispersa | 5 | 12/12 |
| aventureiro | 25 | focada | 4,4 | 12/12 |
| aventureiro | 25 | dispersa | 5 | 12/12 |
| aventureiro | 30 | focada | 4,2 | 12/12 |
| aventureiro | 30 | dispersa | 2,1 | 12/12 |
| guerreiro | 20 | focada | 4,3 | 12/12 |
| guerreiro | 20 | dispersa | 3,4 | 12/12 |
| guerreiro | 25 | focada | 3,6 | 12/12 |
| guerreiro | 25 | dispersa | 3,4 | 12/12 |
| guerreiro | 30 | focada | 3,6 | 12/12 |
| guerreiro | 30 | dispersa | 2,1 | 12/12 |
| mago | 20 | focada | 3,5 | 12/12 |
| mago | 20 | dispersa | 3,5 | 12/12 |
| mago | 25 | focada | 3,6 | 12/12 |
| mago | 25 | dispersa | 2,1 | 12/12 |
| mago | 30 | focada | 4,3 | 12/12 |
| mago | 30 | dispersa | 2,4 | 12/12 |
| arqueiro | 20 | focada | 2,4 | 12/12 |
| arqueiro | 20 | dispersa | 2,2 | 12/12 |
| arqueiro | 25 | focada | 2,8 | 12/12 |
| arqueiro | 25 | dispersa | 2,4 | 12/12 |
| arqueiro | 30 | focada | 3,1 | 12/12 |
| arqueiro | 30 | dispersa | 1,8 | 12/12 |
| necromante | 20 | focada | 2,1 | 12/12 |
| necromante | 20 | dispersa | 2,5 | 12/12 |
| necromante | 25 | focada | 2,1 | 12/12 |
| necromante | 25 | dispersa | 2,3 | 12/12 |
| necromante | 30 | focada | 2,7 | 12/12 |
| necromante | 30 | dispersa | 2,4 | 12/12 |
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
| aventureiro | 20 | 2045,5 | 3185 | 3462,3 | 1643,3 |
| aventureiro | 25 | 1985,5 | 3589,5 | 3686,5 | 2072,3 |
| aventureiro | 30 | 2455,9 | 4261,2 | 4676,3 | 3052 |
| guerreiro | 20 | 2288,1 | 584,2 | 489,6 | 494,1 |
| guerreiro | 25 | 2800 | 1030,7 | 633,5 | 779,8 |
| guerreiro | 30 | 3302,6 | 1406,7 | 1023,4 | 748,5 |
| mago | 20 | 658 | 560,5 | 619,1 | 532,2 |
| mago | 25 | 900,8 | 717,5 | 693,3 | 683,6 |
| mago | 30 | 1260 | 817,9 | 932,4 | 772,1 |
| arqueiro | 20 | 895 | 1062,8 | 1088,7 | 1567,2 |
| arqueiro | 25 | 928,9 | 1249,8 | 1254 | 1217 |
| arqueiro | 30 | 1249,1 | 1476,4 | 1285,9 | 1452,6 |
| necromante | 20 | 735,7 | 899,2 | 973,3 | 1181,7 |
| necromante | 25 | 862,9 | 1080,3 | 1206,6 | 1457 |
| necromante | 30 | 1027,7 | 1288,9 | 1121,4 | 1687,7 |
| alquimista | 20 | 438,8 | 566,1 | 608,1 | 650,2 |
| alquimista | 25 | 631,6 | 948,4 | 751 | 1026,4 |
| alquimista | 30 | 1220,2 | 999,7 | 1032,1 | 1369,6 |
| tecnoartifice | 20 | 485,6 | 467,9 | 430,1 | 517,9 |
| tecnoartifice | 25 | 554,3 | 556,2 | 542,3 | 545,1 |
| tecnoartifice | 30 | 623,6 | 633 | 526,3 | 685,4 |

### Níveis altos (equipamento raro do nível, Normal)

| Classe | Nível | Vitórias | Tempo no comum (s) |
|---|---|---|---|
| aventureiro | 50 | 100% | 2,4 |
| aventureiro | 75 | 100% | 2,2 |
| aventureiro | 100 | 100% | 1,9 |
| guerreiro | 50 | 100% | 3,3 |
| guerreiro | 75 | 100% | 2,9 |
| guerreiro | 100 | 100% | 2,7 |
| mago | 50 | 100% | 4,2 |
| mago | 75 | 100% | 4,2 |
| mago | 100 | 100% | 3,3 |
| arqueiro | 50 | 100% | 2,6 |
| arqueiro | 75 | 100% | 2,1 |
| arqueiro | 100 | 100% | 1,5 |
| necromante | 50 | 100% | 2,5 |
| necromante | 75 | 100% | 2,7 |
| necromante | 100 | 100% | 2,6 |
| alquimista | 50 | 100% | 3,3 |
| alquimista | 75 | 100% | 2,6 |
| alquimista | 100 | 100% | 4 |
| tecnoartifice | 50 | 100% | 5,8 |
| tecnoartifice | 75 | 100% | 5,9 |
| tecnoartifice | 100 | 100% | 5,4 |

### Ritmo até o 100 (só combate, mediana das classes)

| Modo | Minutos do 1 ao 30 | Minutos do 30 ao 100 | Horas até o 100 |
|---|---|---|---|
| Campanha | 116,4 | 1119,3 | 20,6 |
| Mundo | 267,5 | 2612,4 | 48 |

### Mundo: regiões (meio da faixa, equipamento incomum; informativo além das vitórias)

| Região | Nível | Vitórias | XP por hora de combate | Min de combate por nível |
|---|---|---|---|---|
| vila_do_centro | 3 | 100% | 10924 | 1,9 |
| campos_do_oeste | 4 | 100% | 12651 | 2,7 |
| encosta_do_leste | 7 | 100% | 9109 | 10 |
| floresta_antiga | 7 | 100% | 19119 | 4,8 |
| ruinas_do_norte | 23 | 100% | 50792 | 16,2 |
| pico_gelado | 13 | 100% | 18251 | 15,4 |
| pantano_sombrio | 15 | 100% | 44550 | 8,2 |
| bosque_do_sul | 8 | 100% | 22028 | 5,3 |
| colinas_do_sudeste | 11 | 99,1% | 18520 | 11,1 |
| serra_das_vigilias | 21 | 98,2% | 30743 | 22,5 |
| mata_dos_enforcados | 25 | 100% | 49131 | 19,6 |
| escarpa_do_corvo | 25 | 100% | 42809 | 22,5 |
| fortes_da_cinza | 21 | 100% | 45667 | 15,1 |
| passo_da_geada | 25 | 100% | 59453 | 16,2 |
| vale_dos_sinos | 25 | 100% | 43484 | 22,2 |
| salgueiros_de_cobre | 21 | 99% | 42226 | 16,4 |
| brejo_das_lanternas | 26 | 100% | 67358 | 15,4 |
| terracos_do_poente | 25 | 99,1% | 37714 | 25,6 |
| vau_do_sal | 21 | 100% | 33873 | 20,4 |
| penhascos_da_bruma | 25 | 100% | 59453 | 16,2 |
| charneca_dos_tordos | 26 | 100% | 63656 | 16,3 |
| pedralva | 21 | 98,2% | 30743 | 22,5 |
| pantano_das_mascaras | 25 | 100% | 65042 | 14,8 |
| campinas_do_ambar | 26 | 100% | 48700 | 21,3 |
| bosque_de_vidro | 21 | 100% | 42639 | 16,2 |

### Mundo: covis de boss (no nível do covil; grupo de 3 com classes misturadas)

| Covil | Boss | Nível | Sozinho | Em grupo | Vitórias do grupo |
|---|---|---|---|---|---|
| minas_do_rei_goblin | rei_goblin | 12 | 31,8 s | 31,8 s | 100% |
| cabana_da_bruxa | bruxa_do_pantano | 18 | 51,6 s | 43,6 s | 100% |
| ninho_do_dragao | dragao_das_ruinas | 28 | 39,3 s | 36,3 s | 100% |

### Ouro por minuto e custo do primeiro tomo (sem desconto; só ouro direto, sem venda de loot)

| Classe | Nível | Fácil | Normal | Difícil | Pesadelo | Tomo no Normal (min) | Tomo no Pesadelo (min) |
|---|---|---|---|---|---|---|---|
| aventureiro | 20 | 1118,2 | 2254,2 | 2154,1 | 783,4 | 4,4 | 12,8 |
| aventureiro | 25 | 1120 | 2270,9 | 1999 | 1070,2 | 4,4 | 9,3 |
| aventureiro | 30 | 1372,9 | 2697,4 | 2542,3 | 1733,9 | 3,7 | 5,8 |
| guerreiro | 20 | 1301,7 | 347,7 | 333,8 | 232,3 | 28,8 | 43,1 |
| guerreiro | 25 | 1620,5 | 489,8 | 361,3 | 341,5 | 20,4 | 29,3 |
| guerreiro | 30 | 1969,2 | 651,4 | 615,2 | 391,6 | 15,4 | 25,5 |
| mago | 20 | 350,9 | 302 | 348,2 | 371,7 | 33,1 | 26,9 |
| mago | 25 | 504,9 | 387 | 379,2 | 391,7 | 25,8 | 25,5 |
| mago | 30 | 731,7 | 388,8 | 601,2 | 456,6 | 25,7 | 21,9 |
| arqueiro | 20 | 545 | 654,9 | 655,7 | 785,3 | 15,3 | 12,7 |
| arqueiro | 25 | 507 | 761,5 | 671,1 | 570,8 | 13,1 | 17,5 |
| arqueiro | 30 | 609,1 | 927,3 | 635,3 | 773,5 | 10,8 | 12,9 |
| necromante | 20 | 382,6 | 405,3 | 420,3 | 754,6 | 24,7 | 13,3 |
| necromante | 25 | 496,2 | 491,3 | 693,9 | 773,7 | 20,4 | 12,9 |
| necromante | 30 | 612,8 | 707,9 | 534 | 883 | 14,1 | 11,3 |
| alquimista | 20 | 245,7 | 328,9 | 312,7 | 341,7 | 30,4 | 29,3 |
| alquimista | 25 | 391 | 594,5 | 412,5 | 545,1 | 16,8 | 18,3 |
| alquimista | 30 | 689,7 | 581,1 | 565,2 | 848,1 | 17,2 | 11,8 |
| tecnoartifice | 20 | 280,6 | 250,4 | 327,5 | 311,2 | 39,9 | 32,1 |
| tecnoartifice | 25 | 314,7 | 253 | 325,9 | 319,3 | 39,5 | 31,3 |
| tecnoartifice | 30 | 366 | 410 | 393,7 | 368,2 | 24,4 | 27,2 |

