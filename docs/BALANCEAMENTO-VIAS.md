# Balanceamento de estilos e híbridos

Comparação com o combate anterior aos ajustes (c528cba9), usando as mesmas fichas, ações e sementes. Para o Alquimista, cada via ou dupla é comparada com a que ocupava a mesma posição antes da mudança de classe. Rode `npm run balancear:vias -- --registrar` para atualizar.

São 35 estilos e 70 pares. Cada estilo joga 24 encontros. Cada híbrido joga 48, com cada uma das vias na liderança em metade deles. A simulação usa o equipamento inicial, ranks pelo nível e a primeira escolha de evolução. As variantes ficam ligadas nas habilidades da barra. O bot aciona a técnica, libera cargas, grava páginas e usa a dupla quando disponível.

São quatro sementes por nível (80 e 100), em sala aberta. A luta termina na queda do jogador, na derrota dos oponentes ou em 14 s. O teste mede a abertura e a primeira ativação híbrida, cuja recarga é de 20 s. Não mede a partida inteira nem o desempenho de jogadores humanos.

- Chefe solo contra o chefe padrão do mesmo nível.
- Grupo com um Guerreiro de apoio contra esqueleto, goblin e cultista.
- Duelo no Mundo contra a ficha típica da mesma classe, com lados alternados. A ficha de referência usa a barra normal, sem ativar técnicas manuais. Não é uma liga de todos contra todos.

O índice vai de 0 a 100. Soma 25 pontos de base, até 25 pela fração de vida inimiga removida e até 25 pela vida preservada na equipe. Vitória ou derrota soma ou subtrai até 25, proporcionalmente ao tempo que restou. Nos grupos, cada integrante tem o mesmo peso. Os três cenários pesam igualmente. Uma nota de 50 representa igualdade de vida relativa ao esgotar o tempo. O índice não é uma porcentagem de vitórias.

## Verificações

A faixa de 60 a 95 detecta tanto desvantagem recorrente contra a referência quanto domínio quase imediato. O desvio entre os 105 índices deve ficar abaixo de 8,5 pontos. Em chefe e duelo, no máximo 5% das lutas podem terminar antes de um segundo. Esses critérios complementam as metas gerais.

Desvio entre os índices individuais de 9,0 para 5,0 pontos.

| Cenário | Lutas | Tempo médio antes | Depois | Abaixo de 1 s antes | Depois |
|---|---:|---:|---:|---:|---:|
| Chefe | 1400 | 3,1 s | 4,9 s | 331 | 0 |
| Grupo | 1400 | 7,6 s | 7,8 s | 121 | 125 |
| Duelo | 1400 | 4,6 s | 7,4 s | 266 | 7 |

## Resultados por classe

As colunas de dano e proteção indicam bônus percentuais nos primeiros 8 s. A postura híbrida substitui a principal nesse período. A recarga indicada é a da ativação. As reações condicionais têm seus próprios intervalos.

### Druida

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mestre de Feras | 89,0 | 84,2 | 95,4 | 82,7 | 74,6 | 8% | 6% | 5,0 s |
| Garra Fantasma | 89,2 | 80,7 | 94,4 | 83,1 | 64,7 | 6% | 5% | 20,0 s |
| Alfa | 81,5 | 79,1 | 94,1 | 77,7 | 65,4 | 12% | 9% | 20,0 s |
| Guardião da Alcateia | 76,2 | 75,0 | 91,7 | 79,0 | 54,4 | 15% | 9% | 20,0 s |
| Xamã das Feras | 91,7 | 82,2 | 94,2 | 83,2 | 69,2 | 5% | 6% | 20,0 s |
| Batedor | 87,8 | 84,0 | 95,4 | 76,2 | 80,4 | 6% | 3% | 13,5 s |
| Sombra Errante | 85,6 | 84,6 | 96,2 | 79,3 | 78,2 | 4% | 4% | 20,0 s |
| Armadilheiro | 77,6 | 78,0 | 92,4 | 76,5 | 65,1 | 13% | 8% | 20,0 s |
| Cronista das Sombras | 88,4 | 81,6 | 91,8 | 83,9 | 68,9 | 12% | 6% | 20,0 s |
| Implacável | 82,6 | 83,5 | 95,3 | 80,8 | 74,6 | 11% | 6% | 11,0 s |
| Pioneiro | 80,6 | 79,9 | 93,2 | 77,9 | 68,6 | 13% | 5% | 20,0 s |
| Lâmina de Papel | 84,9 | 79,2 | 88,9 | 77,4 | 71,4 | 9% | 6% | 20,0 s |
| Sobrevivente | 77,4 | 77,1 | 91,9 | 76,2 | 63,3 | 17% | 3% | 9,5 s |
| Ermitão | 79,3 | 78,1 | 89,3 | 78,4 | 66,5 | 16% | 6% | 20,0 s |
| Pergaminhista | 92,1 | 83,1 | 93,0 | 83,7 | 72,4 | 7% | 4% | 12,0 s |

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
| Fortaleza Rúnica | 91,9 | 91,6 | 91,7 | 97,6 | 85,5 | 3% | 2% | 20,0 s |
| Comandante | 90,8 | 90,2 | 93,5 | 98,2 | 79,0 | 6% | 16% | 10,5 s |
| Marechal | 92,0 | 91,3 | 92,8 | 97,0 | 84,2 | 10% | 8% | 20,0 s |
| Baluarte | 93,9 | 88,2 | 90,5 | 91,9 | 82,1 | 10% | 0% | 13,0 s |

### Mago

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Artilheiro arcano | 76,0 | 78,0 | 91,2 | 87,3 | 55,5 | 3% | 16% | 4,5 s |
| Arauto do Caos | 75,2 | 81,1 | 90,5 | 86,7 | 66,0 | 4% | 7% | 20,0 s |
| Maestro das Chamas | 78,6 | 81,2 | 94,7 | 86,9 | 61,9 | 3% | 5% | 20,0 s |
| Bastião Solar | 70,4 | 75,2 | 87,9 | 85,9 | 51,8 | 12% | 11% | 20,0 s |
| Espada Celeste | 70,9 | 75,3 | 88,1 | 89,3 | 48,6 | 9% | 14% | 20,0 s |
| Ocultista | 65,7 | 84,9 | 92,6 | 93,3 | 68,9 | 14% | 14% | 9,5 s |
| Oráculo Sombrio | 74,9 | 85,7 | 94,3 | 89,0 | 73,8 | 8% | 9% | 20,0 s |
| Carcereiro do Abismo | 87,3 | 83,0 | 86,5 | 87,6 | 74,7 | 5% | 7% | 20,0 s |
| Espinho Maldito | 65,5 | 81,6 | 92,2 | 89,7 | 63,0 | 18% | 18% | 20,0 s |
| Encantador | 83,8 | 83,5 | 90,4 | 90,0 | 70,0 | 0% | 4% | 5,5 s |
| Templário Astral | 78,9 | 78,0 | 87,7 | 86,2 | 60,0 | 8% | 6% | 20,0 s |
| Dançarino de Runas | 72,6 | 81,2 | 93,6 | 88,0 | 62,2 | 9% | 11% | 20,0 s |
| Guardião arcano | 66,8 | 75,4 | 82,7 | 81,6 | 62,0 | 10% | 5% | 10,5 s |
| Cavaleiro Arcano | 70,9 | 77,4 | 86,6 | 83,7 | 61,9 | 12% | 10% | 20,0 s |
| Lâmina rúnica | 64,1 | 76,8 | 92,4 | 83,3 | 54,8 | 19% | 16% | 9,0 s |

### Arqueiro

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Atirador | 87,1 | 78,6 | 92,1 | 93,5 | 50,3 | 4% | 5% | 12,0 s |
| Olho da Tempestade | 69,5 | 76,4 | 90,3 | 84,9 | 54,1 | 16% | 12% | 20,0 s |
| Bateria de Cerco | 85,8 | 78,1 | 92,3 | 84,7 | 57,4 | 5% | 5% | 20,0 s |
| Chuva de Farpas | 85,0 | 83,4 | 93,8 | 88,8 | 67,6 | 7% | 4% | 20,0 s |
| Tormenta Elétrica | 82,9 | 85,5 | 94,9 | 88,7 | 72,9 | 6% | 9% | 20,0 s |
| Mira firme | 67,0 | 79,8 | 88,7 | 79,4 | 71,3 | 20% | 17% | 4,5 s |
| Torre de Vigia | 79,3 | 80,4 | 90,5 | 77,3 | 73,5 | 15% | 6% | 20,0 s |
| Algoz da Floresta | 72,8 | 82,5 | 91,4 | 80,9 | 75,2 | 14% | 10% | 20,0 s |
| Cometa Azul | 79,7 | 81,1 | 91,7 | 82,7 | 69,0 | 17% | 14% | 20,0 s |
| Inabalável | 84,4 | 84,4 | 94,9 | 83,1 | 75,4 | 6% | 2% | 12,5 s |
| Guarda da Mata | 85,5 | 82,2 | 93,7 | 88,6 | 64,3 | 7% | 4% | 20,0 s |
| Muralha de Gelo | 88,2 | 85,7 | 95,1 | 90,6 | 71,4 | 6% | 4% | 20,0 s |
| Caçador | 89,2 | 83,8 | 95,7 | 94,4 | 61,2 | 5% | 6% | 11,0 s |
| Predador Elemental | 93,5 | 87,1 | 96,2 | 93,6 | 71,6 | 0% | 2% | 20,0 s |
| Flecheiro arcano | 92,2 | 89,7 | 96,3 | 89,9 | 82,9 | 0% | 5% | 1,5 s |

### Necromante

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Senhor da Horda | 85,6 | 77,3 | 87,4 | 79,8 | 64,7 | 10% | 8% | 9,5 s |
| General dos Ossos | 85,3 | 83,3 | 92,0 | 84,7 | 73,2 | 10% | 9% | 20,0 s |
| Legião da Peste | 85,7 | 84,1 | 90,7 | 84,4 | 77,2 | 6% | 5% | 20,0 s |
| Dízimo Rubro | 76,4 | 76,5 | 90,6 | 81,2 | 57,6 | 14% | 10% | 20,0 s |
| Exército das Almas | 72,7 | 78,7 | 87,7 | 77,6 | 70,8 | 19% | 14% | 20,0 s |
| Mestre de Elite | 90,4 | 84,1 | 90,1 | 89,7 | 72,5 | 6% | 7% | 4,5 s |
| Aberração | 88,2 | 84,6 | 91,7 | 85,1 | 77,1 | 4% | 6% | 20,0 s |
| Quimera Carmesim | 79,5 | 81,3 | 91,5 | 85,8 | 66,4 | 13% | 9% | 20,0 s |
| Carrasco Imortal | 72,9 | 79,2 | 88,3 | 78,7 | 70,6 | 16% | 10% | 20,0 s |
| Pestilento | 87,6 | 86,2 | 91,9 | 85,6 | 81,1 | 4% | 4% | 13,5 s |
| Sangue Tóxico | 79,2 | 81,7 | 90,1 | 86,4 | 68,4 | 13% | 8% | 20,0 s |
| Arauto da Ruína | 78,4 | 82,1 | 87,1 | 81,7 | 77,4 | 11% | 9% | 20,0 s |
| Pacto de Sangue | 66,0 | 75,9 | 89,3 | 86,8 | 51,8 | 18% | 13% | 9,5 s |
| Lorde Vampírico | 57,8 | 77,1 | 85,4 | 76,9 | 69,0 | 22% | 15% | 20,0 s |
| Ceifador | 57,5 | 79,1 | 86,2 | 77,1 | 73,8 | 24% | 16% | 7,5 s |

### Alquimista

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Demolidor | 83,7 | 82,7 | 92,6 | 84,9 | 70,7 | 2% | 4% | 13,0 s |
| Carne de Cerco | 77,2 | 83,0 | 91,1 | 87,5 | 70,4 | 8% | 5% | 20,0 s |
| Sapador | 75,7 | 87,7 | 94,8 | 87,6 | 80,7 | 4% | 5% | 20,0 s |
| Fratura Dirigida | 83,0 | 83,7 | 92,8 | 87,8 | 70,4 | 3% | 4% | 20,0 s |
| Salto de Mina | 82,9 | 86,9 | 92,3 | 89,7 | 78,6 | 11% | 10% | 20,0 s |
| Mutagênico | 84,3 | 83,6 | 91,1 | 86,1 | 73,7 | 11% | 2% | 11,5 s |
| Simbiose | 83,3 | 86,0 | 92,1 | 85,0 | 81,0 | 6% | 7% | 20,0 s |
| Antídoto Reverso | 80,5 | 82,8 | 88,7 | 85,0 | 74,6 | 9% | 5% | 20,0 s |
| Exalação | 83,3 | 84,7 | 89,5 | 86,9 | 77,7 | 10% | 9% | 20,0 s |
| Provedor | 79,1 | 85,3 | 93,1 | 85,1 | 77,6 | 8% | 8% | 11,0 s |
| Ampola Bipartida | 76,5 | 87,2 | 92,0 | 85,3 | 84,2 | 11% | 7% | 20,0 s |
| Turbina de Escolta | 80,3 | 87,4 | 93,4 | 86,5 | 82,4 | 9% | 13% | 20,0 s |
| Destilador | 79,3 | 83,5 | 91,7 | 85,4 | 73,4 | 4% | 3% | 12,0 s |
| Destilação a Vapor | 83,6 | 86,5 | 92,4 | 87,8 | 79,4 | 14% | 11% | 20,0 s |
| Volátil | 82,5 | 86,5 | 93,3 | 87,4 | 78,9 | 8% | 9% | 10,5 s |

### Artífice

| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Canhoneiro | novo | 82,9 | 90,4 | 76,8 | 81,5 | 6% | 4% | 11,5 s |
| Casamata | novo | 77,2 | 82,1 | 76,8 | 72,7 | 8% | 8% | 20,0 s |
| Linha de Tiro | novo | 78,8 | 87,4 | 76,8 | 72,3 | 7% | 5% | 20,0 s |
| Pólvora Fresca | novo | 80,6 | 89,6 | 81,9 | 70,2 | 6% | 6% | 20,0 s |
| Metralha | novo | 81,2 | 92,3 | 78,1 | 73,3 | 9% | 5% | 20,0 s |
| Blindado | novo | 76,6 | 83,7 | 71,9 | 74,3 | 4% | 6% | 12,0 s |
| Praça-forte | novo | 73,0 | 78,0 | 74,0 | 66,9 | 5% | 7% | 20,0 s |
| Oficina Blindada | novo | 75,2 | 83,0 | 72,0 | 70,6 | 5% | 7% | 20,0 s |
| Couraça de Refugo | novo | 76,1 | 88,5 | 73,6 | 66,1 | 8% | 7% | 20,0 s |
| Engenheiro de Campo | novo | 73,6 | 84,2 | 68,8 | 67,9 | 5% | 5% | 11,0 s |
| Mestre de Obras | novo | 74,9 | 85,8 | 75,6 | 63,5 | 6% | 6% | 20,0 s |
| Reaproveitar | novo | 72,4 | 87,3 | 76,6 | 53,3 | 7% | 5% | 20,0 s |
| Mecânico | novo | 74,5 | 85,8 | 78,7 | 59,0 | 5% | 6% | 11,5 s |
| Gambiarra | novo | 79,3 | 90,5 | 76,0 | 71,3 | 7% | 6% | 20,0 s |
| Sucateiro | novo | 77,9 | 92,1 | 75,2 | 66,3 | 8% | 4% | 10,0 s |
