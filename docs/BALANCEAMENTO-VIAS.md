# Balanceamento de estilos e híbridos

Comparação com o combate anterior aos ajustes (c528cba9), usando as mesmas fichas, ações e sementes. Rode `npm run balancear:vias -- --registrar` para atualizar.

São 30 estilos e 60 pares. Cada estilo joga 24 encontros. Cada híbrido joga 48, com cada uma das vias na liderança em metade deles. A simulação usa o equipamento inicial, ranks pelo nível e a primeira escolha de evolução. As variantes ficam ligadas nas habilidades da barra. O bot aciona a técnica, libera cargas, grava páginas e usa a dupla quando disponível.

São quatro sementes por nível (80 e 100), em sala aberta. A luta termina na queda do jogador, na derrota dos oponentes ou em 14 s. O teste mede a abertura e a primeira ativação híbrida, cuja recarga é de 20 s. Não mede a partida inteira nem o desempenho de jogadores humanos.

- Chefe solo contra o chefe padrão do mesmo nível.
- Grupo com um Guerreiro de apoio contra esqueleto, goblin e cultista.
- Duelo no Mundo contra a ficha típica da mesma classe, com lados alternados. A ficha de referência usa a barra normal, sem ativar técnicas manuais. Não é uma liga de todos contra todos.

O índice vai de 0 a 100. Soma 25 pontos de base, até 25 pela fração de vida inimiga removida e até 25 pela vida preservada na equipe. Vitória ou derrota soma ou subtrai até 25, proporcionalmente ao tempo que restou. Nos grupos, cada integrante tem o mesmo peso. Os três cenários pesam igualmente. Uma nota de 50 representa igualdade de vida relativa ao esgotar o tempo. O índice não é uma porcentagem de vitórias.

## Verificações

A faixa de 60 a 95 detecta tanto desvantagem recorrente contra a referência quanto domínio quase imediato. O desvio entre os 90 índices deve ficar abaixo de 8,5 pontos. Em chefe e duelo, no máximo 5% das lutas podem terminar antes de um segundo. Esses critérios complementam as metas gerais.

Desvio entre os índices individuais de 9,0 para 6,0 pontos.

| Cenário | Lutas | Tempo médio antes | Depois | Abaixo de 1 s antes | Depois |
|---|---:|---:|---:|---:|---:|
| Chefe | 1200 | 3,1 s | 4,2 s | 331 | 0 |
| Grupo | 1200 | 7,6 s | 7,3 s | 121 | 129 |
| Duelo | 1200 | 4,6 s | 6,9 s | 266 | 5 |

## Resultados por classe

As colunas de dano e proteção indicam bônus percentuais nos primeiros 8 s. A postura híbrida substitui a principal nesse período. A recarga indicada é a da ativação. As reações condicionais têm seus próprios intervalos.

### Druida

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mestre de Feras | 89,0 | 84,2 | 95,4 | 82,7 | 74,6 | 8% | 6% | 5,0 s |
| Garra Fantasma | 89,2 | 80,7 | 94,4 | 83,1 | 64,7 | 6% | 5% | 20,0 s |
| Alfa | 81,5 | 79,1 | 94,2 | 77,7 | 65,4 | 12% | 9% | 20,0 s |
| Guardião da Alcateia | 76,2 | 75,0 | 91,7 | 79,0 | 54,4 | 15% | 9% | 20,0 s |
| Xamã das Feras | 91,7 | 82,2 | 95,0 | 83,2 | 68,3 | 5% | 6% | 20,0 s |
| Batedor | 87,8 | 84,0 | 95,4 | 76,2 | 80,4 | 6% | 3% | 13,5 s |
| Sombra Errante | 85,6 | 84,6 | 96,2 | 79,3 | 78,2 | 4% | 4% | 20,0 s |
| Armadilheiro | 77,6 | 78,0 | 92,4 | 76,5 | 65,1 | 13% | 8% | 20,0 s |
| Cronista das Sombras | 88,4 | 82,1 | 92,9 | 83,9 | 69,3 | 12% | 6% | 20,0 s |
| Implacável | 82,6 | 83,5 | 95,3 | 80,8 | 74,6 | 11% | 6% | 11,0 s |
| Pioneiro | 80,6 | 79,9 | 93,2 | 77,9 | 68,6 | 13% | 5% | 20,0 s |
| Lâmina de Papel | 84,9 | 79,9 | 90,7 | 77,4 | 71,6 | 9% | 6% | 20,0 s |
| Sobrevivente | 77,4 | 77,1 | 91,9 | 76,2 | 63,3 | 17% | 3% | 9,5 s |
| Ermitão | 79,3 | 78,1 | 90,4 | 78,6 | 65,2 | 16% | 6% | 20,0 s |
| Pergaminhista | 92,1 | 83,3 | 94,6 | 83,7 | 71,5 | 7% | 4% | 12,0 s |

### Guerreiro

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Carniceiro | 89,3 | 82,5 | 92,2 | 94,7 | 60,7 | 5% | 10% | 11,5 s |
| Gladiador | 97,8 | 92,1 | 93,6 | 96,7 | 86,0 | 3% | 6% | 20,0 s |
| Runa de Sangue | 98,3 | 92,7 | 93,7 | 96,4 | 88,2 | 0% | 5% | 20,0 s |
| Senhor da Guerra | 92,1 | 90,6 | 93,0 | 97,0 | 81,9 | 6% | 12% | 20,0 s |
| Colosso | 96,0 | 90,8 | 92,7 | 96,4 | 83,3 | 5% | 6% | 20,0 s |
| Duelista | 90,8 | 88,9 | 92,3 | 94,2 | 80,1 | 3% | 5% | 6,0 s |
| Esgrimista Arcano | 92,8 | 89,8 | 91,8 | 93,9 | 83,9 | 0% | 4% | 20,0 s |
| Capitão da Guarda | 96,8 | 91,6 | 95,0 | 95,6 | 84,3 | 3% | 5% | 20,0 s |
| Defensor Real | 87,3 | 88,6 | 91,1 | 90,1 | 84,6 | 9% | 7% | 20,0 s |
| Rúnico | 97,7 | 92,9 | 94,1 | 96,1 | 88,7 | 0% | 0% | 2,0 s |
| Porta-selo | 99,1 | 94,6 | 94,2 | 97,9 | 91,7 | 0% | 0% | 20,0 s |
| Fortaleza Rúnica | 91,9 | 88,7 | 91,4 | 97,6 | 77,2 | 3% | 2% | 20,0 s |
| Comandante | 90,8 | 90,2 | 93,5 | 98,2 | 79,0 | 6% | 16% | 10,5 s |
| Marechal | 92,0 | 91,3 | 92,8 | 97,0 | 84,2 | 10% | 8% | 20,0 s |
| Baluarte | 93,9 | 88,2 | 90,5 | 91,9 | 82,1 | 10% | 0% | 13,0 s |

### Mago

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Artilheiro arcano | 76,0 | 73,7 | 93,1 | 77,7 | 50,4 | 3% | 16% | 4,5 s |
| Arauto do Caos | 75,2 | 75,5 | 90,1 | 87,6 | 48,7 | 4% | 7% | 20,0 s |
| Maestro das Chamas | 78,6 | 84,0 | 94,7 | 88,7 | 68,7 | 3% | 5% | 20,0 s |
| Bastião Solar | 70,4 | 79,7 | 93,9 | 84,4 | 60,8 | 12% | 11% | 20,0 s |
| Espada Celeste | 70,9 | 73,7 | 94,3 | 85,0 | 42,0 | 9% | 14% | 20,0 s |
| Ocultista | 65,7 | 73,0 | 95,3 | 90,2 | 33,6 | 14% | 14% | 9,5 s |
| Oráculo Sombrio | 74,9 | 83,8 | 95,8 | 86,9 | 68,7 | 8% | 9% | 20,0 s |
| Carcereiro do Abismo | 87,3 | 83,3 | 93,7 | 81,3 | 75,0 | 5% | 7% | 20,0 s |
| Espinho Maldito | 65,5 | 70,9 | 95,5 | 87,3 | 30,0 | 18% | 18% | 20,0 s |
| Encantador | 83,8 | 89,1 | 96,1 | 88,9 | 82,4 | 0% | 4% | 5,5 s |
| Templário Astral | 78,9 | 82,7 | 93,4 | 85,8 | 68,9 | 8% | 6% | 20,0 s |
| Dançarino de Runas | 72,6 | 80,1 | 96,1 | 88,6 | 55,6 | 9% | 11% | 20,0 s |
| Guardião arcano | 66,8 | 76,0 | 92,6 | 85,0 | 50,4 | 10% | 5% | 10,5 s |
| Cavaleiro Arcano | 70,9 | 74,5 | 92,9 | 82,5 | 48,2 | 12% | 10% | 20,0 s |
| Lâmina rúnica | 64,1 | 72,4 | 95,5 | 86,2 | 35,5 | 19% | 16% | 9,0 s |

### Arqueiro

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Atirador | 87,1 | 87,0 | 86,0 | 95,5 | 79,7 | 4% | 5% | 12,0 s |
| Olho da Tempestade | 69,5 | 73,3 | 86,9 | 85,6 | 47,3 | 16% | 12% | 20,0 s |
| Bateria de Cerco | 85,8 | 84,8 | 90,4 | 85,6 | 78,4 | 5% | 5% | 20,0 s |
| Chuva de Farpas | 85,0 | 84,6 | 91,5 | 89,4 | 72,9 | 7% | 4% | 20,0 s |
| Tormenta Elétrica | 82,9 | 85,1 | 90,3 | 95,2 | 69,8 | 6% | 9% | 20,0 s |
| Mira firme | 67,0 | 70,3 | 87,2 | 77,3 | 46,4 | 20% | 17% | 4,5 s |
| Torre de Vigia | 79,3 | 81,4 | 89,4 | 77,0 | 77,7 | 15% | 6% | 20,0 s |
| Algoz da Floresta | 72,8 | 74,0 | 88,1 | 79,4 | 54,5 | 14% | 10% | 20,0 s |
| Cometa Azul | 79,7 | 74,9 | 87,2 | 78,8 | 58,5 | 17% | 14% | 20,0 s |
| Inabalável | 84,4 | 84,4 | 93,7 | 86,3 | 73,3 | 6% | 2% | 12,5 s |
| Guarda da Mata | 85,5 | 85,0 | 93,6 | 83,3 | 78,0 | 7% | 4% | 20,0 s |
| Muralha de Gelo | 88,2 | 87,5 | 93,8 | 90,0 | 78,6 | 6% | 4% | 20,0 s |
| Caçador | 89,2 | 90,2 | 95,5 | 87,3 | 87,8 | 5% | 6% | 11,0 s |
| Predador Elemental | 93,5 | 93,0 | 95,4 | 97,0 | 86,6 | 0% | 2% | 20,0 s |
| Flecheiro arcano | 92,2 | 91,8 | 92,7 | 96,0 | 86,8 | 0% | 5% | 1,5 s |

### Necromante

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Senhor da Horda | 85,6 | 84,3 | 90,5 | 81,0 | 81,4 | 10% | 8% | 9,5 s |
| General dos Ossos | 85,3 | 85,9 | 92,9 | 84,6 | 80,2 | 10% | 9% | 20,0 s |
| Legião da Peste | 85,7 | 85,9 | 92,3 | 83,8 | 81,6 | 6% | 5% | 20,0 s |
| Dízimo Rubro | 76,4 | 79,2 | 90,9 | 81,0 | 65,6 | 14% | 10% | 20,0 s |
| Exército das Almas | 72,7 | 77,7 | 89,2 | 78,8 | 65,0 | 19% | 14% | 20,0 s |
| Mestre de Elite | 90,4 | 90,8 | 93,4 | 89,4 | 89,5 | 6% | 7% | 4,5 s |
| Aberração | 88,2 | 88,5 | 92,9 | 85,5 | 87,0 | 4% | 6% | 20,0 s |
| Quimera Carmesim | 79,5 | 81,5 | 92,6 | 86,6 | 65,3 | 13% | 9% | 20,0 s |
| Carrasco Imortal | 72,9 | 80,4 | 91,2 | 82,8 | 67,2 | 16% | 10% | 20,0 s |
| Pestilento | 87,6 | 88,0 | 92,4 | 85,1 | 86,6 | 4% | 4% | 13,5 s |
| Sangue Tóxico | 79,2 | 83,2 | 91,0 | 85,9 | 72,8 | 13% | 8% | 20,0 s |
| Arauto da Ruína | 78,4 | 84,7 | 87,9 | 82,3 | 83,9 | 11% | 9% | 20,0 s |
| Pacto de Sangue | 66,0 | 69,7 | 89,9 | 82,1 | 37,2 | 18% | 13% | 9,5 s |
| Lorde Vampírico | 57,8 | 71,4 | 86,5 | 76,5 | 51,2 | 22% | 15% | 20,0 s |
| Ceifador | 57,5 | 71,9 | 86,8 | 75,4 | 53,6 | 24% | 16% | 7,5 s |

### Alquimista

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Prismático | 83,7 | 85,6 | 93,3 | 86,2 | 77,2 | 2% | 4% | 13,0 s |
| Vitral Sagrado | 77,2 | 79,0 | 91,4 | 85,0 | 60,7 | 8% | 5% | 20,0 s |
| Óptico | 75,7 | 80,6 | 92,3 | 89,3 | 60,4 | 4% | 5% | 20,0 s |
| Sol Engarrafado | 83,0 | 85,8 | 93,3 | 87,1 | 76,9 | 3% | 4% | 20,0 s |
| Miragem | 82,9 | 85,9 | 93,7 | 84,9 | 79,1 | 11% | 10% | 20,0 s |
| Hermético | 84,3 | 84,7 | 91,0 | 83,1 | 80,0 | 11% | 2% | 11,5 s |
| Arquiteto de Selos | 83,3 | 83,8 | 90,5 | 82,1 | 78,7 | 6% | 7% | 20,0 s |
| Câmara de Vácuo | 80,5 | 82,6 | 90,5 | 81,2 | 76,0 | 9% | 5% | 20,0 s |
| Espelho de Prata | 83,3 | 84,2 | 91,3 | 81,7 | 79,5 | 10% | 9% | 20,0 s |
| Artífice | 79,1 | 84,0 | 91,0 | 86,2 | 74,9 | 8% | 8% | 11,0 s |
| Engenheiro de Cerco | 76,5 | 78,0 | 91,5 | 80,7 | 61,8 | 11% | 7% | 20,0 s |
| Mecânico Nômade | 80,3 | 84,3 | 92,7 | 86,4 | 73,9 | 9% | 13% | 20,0 s |
| Condensador | 79,3 | 78,9 | 93,0 | 87,9 | 55,8 | 4% | 3% | 12,0 s |
| Névoa Metálica | 83,6 | 86,1 | 93,0 | 87,8 | 77,5 | 14% | 11% | 20,0 s |
| Andarilho de Prata | 82,5 | 85,4 | 92,3 | 85,2 | 78,8 | 8% | 9% | 10,5 s |
