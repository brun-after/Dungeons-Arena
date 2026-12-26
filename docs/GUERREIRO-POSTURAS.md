# Guerreiro · Posturas e balanceamento

**Versão:** 1.1 · **Data:** 26/12/2026

> **Histórico**
> - **1.1 (26/12/2026)** — O efeito das posturas dura 20 s e a recarga delas é dez vezes maior (D-254).

## Controles

Abra Posturas com o primeiro botão de movimento. Durante três segundos, os mesmos três botões passam a escolher uma postura. No teclado, os atalhos respeitam o remapeamento.

| Padrão | Fora da seleção | Com o seletor aberto |
| --- | --- | --- |
| Shift | Abre o seletor | Ofensiva |
| V | Marcha de Guerra | Defensiva |
| X | Salto de Guerra | Técnica |

Cada confirmação inicia só a recarga daquela postura. São 60, 50, 40 e 30 segundos a partir dos níveis 1, 30, 60 e 90. O efeito descrito abaixo dura 20 segundos. Depois dele, as habilidades de classe continuam na versão da postura até a próxima escolha. A confirmação registra o elemento da última habilidade comum lançada. A próxima habilidade comum prepara uma troca futura. A postura inicial é Ofensiva física.

* **Ofensiva** — básicos de lâminas e garras aplicam o estado elemental. Físico causa sangramento por 3 segundos. Vale a mão que realizou o golpe.
* **Defensiva** — do dano correspondente que passou pela proteção, 25% do físico ou 75% do elemental viram cura. Um golpe de 100 pontos físicos retira 75 e cura 25. Um golpe de 100 do elemento protegido retira 25 e cura até 75. O custo de Frenesi fica fora dessa conta.
* **Técnica** — caminhar deixa no ar um rastro que dura 4 segundos e atinge quem passa por ele. Físico racha o terreno e reduz o movimento em 20% por 2 segundos.

Somente a distância percorrida com o bônus da Marcha gera Impulso, até oito pontos em quatro células. O Salto conserva a carga e permite preparar o último golpe escolhido para a queda. Brado lê a carga e a conserva. Parar dissipa a carga em 1,5 segundo.

## Habilidades

| Habilidade | Ofensiva | Defensiva | Técnica |
| --- | --- | --- | --- |
| Redemoinho | Tormenta de Aço | Fortaleza Giratória | Vórtice |
| Investida brutal | Aríete | Avanço da Muralha | Carga de Captura |
| Brado | Grito de Guerra | Bradar do Guardião | Ruptura Sonora |
| Golpe furioso | Corte Devastador | Corte de Contenção | Corte de Reversão |
| Execução | Carnificina | Sentença do Guardião | Decreto de Morte |
| Terremoto | Fratura | Bastião | Abalo Sísmico |

Com Frenesi, iniciar uma habilidade de classe gasta a barra e 20% da vida atual, arredondados e limitados para preservar 1 PV. O custo substitui a vida normalmente gasta pelo Redemoinho. Mana e recarga continuam valendo. Preparar no ar não paga antecipadamente. O básico recupera 5% do dano efetivo e o abate recupera 25% da vida faltante, antes dos demais modificadores.

## Comparação de sobrevivência

O diagnóstico usa o mesmo personagem típico, os mesmos encontros e as sementes 1000, 8919 e 16838. Cada célula da tabela mostra vitórias em 12 tentativas, três por cenário. Os cenários são duelo, pressão, atrito e chefe, com limite de 90 segundos por encontro. A referência é o código de `e88cb45c`. Foram 72 encontros da versão anterior e 216 da nova.

| Dificuldade | Nível | Anterior | Ofensiva | Defensiva | Técnica |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal | 1 | 10 | 12 | 12 | 10 |
| Normal | 10 | 11 | 12 | 12 | 11 |
| Normal | 30 | 12 | 12 | 12 | 12 |
| Pesadelo | 1 | 2 | 3 | 5 | 3 |
| Pesadelo | 10 | 9 | 7 | 11 | 7 |
| Pesadelo | 30 | 8 | 6 | 12 | 9 |
| **Total em 72** | | **52** | **52** | **64** | **52** |

O robô de duelo mantém a postura inicial física. Não alterna para explorar fraquezas. A Defensiva termina o Pesadelo no nível 30 com média de 82% de vida, frente a 40% da Ofensiva e 55% da Técnica. A diferença merece atenção em lutas longas contra inimigos físicos. No Normal, o teto de vitórias esconde a queda na reserva de vida da Ofensiva no nível 30, de 95% na referência para 82% agora.

Três sementes por cenário dão uma comparação exploratória. O teste não mede PvP, latência, composição de grupo nem uma rotação otimizada com troca de elementos. Nenhum percentual de absorção foi ajustado a partir dessa amostra.

A tabela é anterior à duração do efeito (D-254) e não foi medida de novo. Com o efeito valendo 20 de cada 60 segundos no nível 1, a vantagem da Defensiva tende a ser menor do que a mostrada.

### Reprodução

Na árvore atual, execute `npx tsx tools/balanceamento/guerreiro.ts`. Para repetir a referência no commit anterior, execute `npx tsx tools/balanceamento/balancear.ts --diagnostico --classes guerreiro --niveis 1,10,30 --sementes 3 --sem-experimentos`. A suíte `tests/unit/guerreiro-posturas.test.ts` verifica as variantes, os custos e as regras de armas.
