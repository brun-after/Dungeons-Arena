# Simulador PvE por domínio do jogador

Versão 1.0 · 30/12/2026 · **Planejado, em pausa** · Dungeons Arena

**Pergunta central:** com a mesma ficha, quanto um jogador ganha ao dominar a classe e interpretar o combate? O caso decisivo é um personagem de nível 30 contra sete inimigos de nível 50. Um especialista deve ter espaço para vencer. Se o iniciante também vence quase sempre sem correr risco, o encontro ensina pouco.

O escopo combinado reúne cinco perfis de execução, três builds e sete classes. O desenho dos testes, as quantidades de lutas e as metas abaixo são propostas para validação. Este documento não altera o jogo, os simuladores existentes, a Defesa ou as metas da CI.

## Por onde retomar

1. Identificar quais revisões da [PR #448](https://github.com/brun-after/Dungeons-Arena/pull/448) e da Defesa híbrida estão disponíveis. Referências locais em 30/12/2026 — combate em `9e467c2a`, Defesa em `f0ae90fb` (D-260). Não presumir que ambas já estejam na mesma versão.
2. Reproduzir a comparação histórica na revisão de combate com as [fichas congeladas](builds-pve.json). Conferir o [método](veteranos-metodo.md), as [tabelas](veteranos.md) e o [CSV](veteranos.csv). Registrar discrepâncias antes de interpretar resultados.
3. Fazer um piloto com o Arqueiro e o Mago na horda 30 × 50. Rodar as três builds e os cinco perfis com as mesmas 30 sementes. São **900 combates por versão**. O Arqueiro mostra o valor do posicionamento. O Mago permite conferir se recuar aumenta a segurança à custa de tempo.
4. Validar os comportamentos nas repetições do piloto. Só depois expandir para as sete classes, os chefes e Hiemália. Manter os parâmetros de combate fixos durante essa etapa.

## Referência histórica

Na rodada final da #448, os dois pilotos usaram as mesmas fichas otimizadas. Números de 210 lutas por piloto no confronto 30 × 50.

| Piloto | Vitórias | Mediana das vitórias | Mediana da vida mínima |
|---|---:|---:|---:|
| Direto | 204/210 | 16,68 s | 78,31% |
| De classe | 210/210 | 15,75 s | 92,03% |

A diferença de 2,86 pontos percentuais em vitórias esconde 13,72 pontos de vida mínima. No Arqueiro, a vida mínima subiu de 45,26% para 89,97%. No Mago, o tempo passou de 12,60 s para 13,98 s e a vida mínima de 79,61% para 91,80%.

Conservar os dois pilotos como referências independentes. O [direto](../src/bench/bot-duelo.ts) já conhece preparo de flechas, fórmulas, posturas e resistências. No ensaio, a defesa automática dele estava desligada. O [de classe](../src/bench/bot-estilo.ts) decide 15 vezes por segundo e possui regras próprias para cada classe. O [executor](../tools/balanceamento/builds/combate.ts) acrescenta técnicas de estilo aos dois. Por isso os resultados antigos não podem ser rebatizados como Iniciante e Especialista.

## Dois eixos independentes

A **build** fixa atributos, equipamento, habilidades, evoluções comuns e exclusivas, passivas, subclasse e técnicas desbloqueadas. Manter as opções básica, especializada e otimizada da busca anterior. A execução determina quais recursos disponíveis serão usados, em que ordem e com qual alvo. Um iniciante pode receber a melhor ficha e um especialista pode jogar com a básica.

| Perfil | Como decide | Evidência observável |
|---|---|---|
| Iniciante | Avança até o inimigo mais próximo e usa a primeira habilidade ofensiva válida da barra. Mantém o ataque básico. | Sem busca de agrupamento, leitura de resistências ou uso deliberado de técnicas avançadas. |
| Casual | Conhece alcance, cura, poção, uma fuga simples e a ultimate quando disponível em perigo ou diante de um grupo. | Reage a um aviso visível e tenta recuperar vida. Pode gastar o recurso cedo. |
| Experiente | Combina habilidades, reserva mana, usa os movimentos da classe, técnicas e ultimate conforme a rotação. | Aproveita uma oportunidade definida para a classe e evita gastar o recurso que precisa para a próxima ação. |
| Veterano | Lê a composição, distingue os três apoios, reage a preparos e guarda recursos para interromper ou explorar uma brecha. | Troca de alvo ou flanqueia quando há vantagem. Pode manter o foco se o inimigo já estiver perto de cair. |
| Especialista | Compara sequências viáveis de curto prazo, pondera risco e custo, adapta o plano quando perde a janela. | Consegue justificar a escolha entre finalizar, interromper, reunir o grupo, preservar uma fuga ou preparar a próxima sequência. |

Os perfis são hipóteses de comportamento. Usar a mesma cadência de decisão no primeiro teste para isolar a qualidade das escolhas. Só depois testar latência, erros e tempo de reação em uma experiência separada. Nenhum perfil recebe bônus ocultos, recursos gratuitos, recargas menores ou conhecimento dos próximos sorteios. Limitar a leitura ao que o jogador poderia observar e ao histórico visível da luta. Não consultar planos privados da IA.

### Exemplos para validar as sete classes

| Classe | Oportunidade a criar no teste | O que registrar |
|---|---|---|
| Guerreiro | Linha frontal protegendo um apoio em preparo | Destino do salto, alvos controlados e golpes durante a brecha |
| Mago | Grupo disperso durante a recarga e agrupado na volta | Posição do totem, alternância elemental, alvos atingidos e retorno seguro |
| Arqueiro | Inimigo se aproxima durante a preparação de flechas | Distância, tiros preparados, disparos perdidos e fuga disponível |
| Necromante | Apoio muda de posição enquanto os servos estão ocupados | Troca de foco, tempo dos servos atacando e mana reservada |
| Alquimista | Inimigos saem da área de uma mistura | Manipulação dos frascos, alvos por detonação e decisão de beber |
| Druida | Troca de formas sob ameaça de silêncio ou congelamento | Tempo em quimera, interrupções, lacunas sem ataque e oportunidades de ultimate |
| Artífice | Grupo abandona a área da Bobina | Tempo até o primeiro disparo, reposicionamento, alvos por peça e sucata aproveitada |

Contar oportunidades reais separadamente das ativações. Uma ultimate que nunca carregou deve aparecer como indisponível. Registrar também quando estava pronta e foi poupada, tentada, interrompida ou concluída.

## Matriz de simulação proposta

| Bloco | Cenários | Lutas por versão |
|---|---|---:|
| Hordas de sete | 30 × 30, 40, 50, 60 e 70, mais 100 × 100 | 18.900 |
| Chefes | Rei 40 × 40, Rei e Dragão 40 × 60 e 80 × 100 | 15.750 |
| Hiemália | 60 × 75 com preferência pela frente e pelos apoios | 6.300 |
| Controles de introdução | Nível 20 contra horda, Rei e trio, somente build básica | 3.150 |
| **Total por versão** | **13 cenários completos e 3 controles** | **44.100** |

Cada cenário completo tem 7 classes × 3 builds × 5 pilotos × 30 sementes. O piloto inicial é um subconjunto. As duas referências históricas ficam em uma execução separada. Em Hiemália, repetir dez sementes por formação compacta, aberta e em flancos. Aplicar a mesma preferência experimental aos cinco pilotos nos dois ensaios dirigidos e medir separadamente a escolha espontânea em um ensaio livre adicional. Não contabilizar a preferência imposta como inteligência do piloto.

### Isolar a reformulação da Defesa

Preparar duas versões com a mesma base de jogo, atributos, equipamentos e IA. Variar somente o cálculo de Defesa. Em D-260, a parcela restante após o desconto fixo é multiplicada por `K / (K + Defesa)`, com K lido de `defesaParaMetade`. Registrar o parâmetro efetivo. Comparar branches inteiras pode misturar diferenças de loot, classes e inteligência inimiga.

A comparação completa das duas fórmulas soma **88.200 lutas**. Registrar dano antes e depois de cada etapa, distinguindo impacto único, sequências, dano periódico, resistência elemental, guarda e escudo. Medir tanto o dano do jogador quanto o recebido por ele. Para verificar a estabilidade do simulador, repetir cada controle com a mesma fórmula. Entre fórmulas diferentes, relatar mudanças no nível 20 em vez de exigir igualdade.

## Relatório e critérios de interpretação

- **Pareamento** — armazenar revisão, regras, classe, nível, ID e conteúdo da ficha, perfil, cenário, formação, posições, recursos iniciais e semente. Ao comparar pilotos, só o perfil muda. Ao comparar fórmulas, só a regra de Defesa muda. Separar o sorteio do piloto do sorteio do combate.
- **Sobrevivência** — vitórias, mortes, limites de 45 s, vida mínima incluindo derrotas, mana e consumíveis. Mostrar contagens e percentuais. Uma vitória em 30 representa 3,33 pontos percentuais.
- **Velocidade** — mediana das vitórias, comparação dos pares em que ambos venceram e frequência de vitórias em até 1 s. Separar aproximação e primeiro impacto.
- **Decisões** — avisos, desvios, interrupções, ações efetivas dos apoios, foco, uso de brechas e custo em recursos. Exibir pelo menos uma repetição explicada por classe em que os perfis divergiram.
- **Painel** — selecionar cenário, classe, fórmula e indicador. Exibir as 15 combinações em cinco linhas de execução e três colunas de build. Comparar na vertical o valor da execução e na horizontal o da construção do personagem.
- **Incerteza** — reservar novas sementes para confirmar tendências após o piloto. Ampliar a amostra quando poucas lutas determinarem a conclusão. Uma estratégia mais segura pode ser mais lenta. Investigar inversões sem forçar a ordem dos resultados.

As referências anteriores para discussão eram 20–35 pontos percentuais de vantagem do tático sobre o direto na horda, avisos em pelo menos 80% das lutas de chefes 20 níveis acima e ganho relevante ao priorizar os apoios em metade dos pares elegíveis. Ganho relevante significa converter derrota em vitória, poupar 15% do tempo ou preservar dez pontos de vida mínima. Reavaliar essas referências com os cinco perfis antes de definir novas metas. Não transformar resultados desejados em regras de decisão dos pilotos.

## Sequência de implementação futura

- [ ] Preservar o comportamento dos simuladores atuais e criar uma seleção explícita de perfil no [ensaio de veteranos](../tools/balanceamento/builds/veteranos.ts).
- [ ] Separar percepção, escolha da ação e emissão de comandos. Passar a decisão de técnicas e híbridos para cada perfil novo. Preservar o comportamento compartilhado nos dois pilotos históricos.
- [ ] Criar testes determinísticos para cada perfil, incluindo falta de mana, recarga, perda do alvo, avisos e habilidades indisponíveis. Verificar que alterar informação invisível não muda a decisão.
- [ ] Executar o piloto, revisar repetições e fechar as regras dos perfis antes de medir as demais classes.
- [ ] Executar a matriz pareada, conferir chaves, duplicações e reprodutibilidade. Entregar dados por luta, painel e comparação de cada classe.
- [ ] Discutir os resultados antes de alterar inimigos, classes ou critérios de aprovação.

**Estudo complementar** — [Quando o modo direto leva vantagem?](ESTUDO-MOVIMENTACAO-PVE.md) mede o efeito da cadência, da caminhada e das decisões de classe. Consultar os resultados antes de definir os perfis.

**Ponto de retomada** — confirmar a revisão da Defesa e começar pela reprodução histórica. A implementação dos cinco perfis continua em pausa.
