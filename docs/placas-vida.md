# Placas de vida, reforços e objetivos de arena

## O que o jogador vê

A barra de baixo mostra os PV do inimigo. A faixa superior mostra as placas e o painel do alvo informa os PV da placa ativa. Em azul, há imunidade temporária. Em violeta, o chefe só pode sofrer dano depois de derrubados os objetivos dourados.

Enquanto houver placas, elas recebem 30% do dano dos servos, reanimados e ecos da horda do Necromante, tanto nos chefes quanto nos comuns. A Flecha-âncora do Arqueiro, os golens do Mago, os construtos do Artífice e os mortos emprestados pelo cajado a outras classes desgastam a placa normalmente. Um servo que causaria 100 de dano desgasta 30 PV da placa ativa. Se perfurar, também tira 100 PV da vida. Sem placas, os 100 vão para a vida. Frações de dano se acumulam na placa. A regra vale mesmo sob posse e preserva o dano dos ataques do jogador.

Cada placa começa com `arredondar(PV máximos × nível da ameaça / 500)`, com mínimo de 1 PV. Um chefe de nível 100 com 10.000 PV tem 10 placas de 2.000 PV cada. Um golpe de 500 após as defesas tira 500 da placa. Se perfurar, também tira 500 da vida. Quando a placa tem só 100 PV restantes, o mesmo golpe perfurante tira esses 100 e os 500 da vida. Nenhum excesso passa para outra placa.

| Nível | Placas de chefe | Placas de comum | Primeira chamada | Intervalo | Reforços por onda | Limite vivo |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 2 | 0 | 7,5 s | 18 s | 1 | 2 |
| 25 | 4 | 0 | 6,4 s | 15,6 s | 1 | 2 |
| 50 | 6 | 2 | 5,3 s | 13,1 s | 2 | 3 |
| 75 | 8 | 2 | 4,1 s | 10,5 s | 2 | 3 |
| 100 | 10 | 3 | 3 s | 8 s | 3 | 4 |

- Cada quebra descarta o excesso do golpe. A próxima placa fica imune por 1 a 3 s nos chefes ou por 1 s nos comuns. A última deixa o corpo desprotegido. Se a vida acabar antes das placas, a criatura pode morrer. Curas em combate só afetam a vida. Depois da retirada, o chefe também repara as placas.
- No nível 100, o preparo das ações dos chefes encurta de 25% a 45% conforme perdem placas. Nos comuns, de 12% a 20%. Um preparo com pelo menos 300 ms conserva esse mínimo. A recarga da habilidade continua igual.
- Silenciar ou controlar o chefe adia a chamada. Os reforços acompanham a dimensão, duram até 24 s, desaparecem na morte definitiva do chefe e não dão XP ou saque. Eles não sustentam o escudo da arena.

## Como perfurar

O ataque precisa causar dano. As vantagens não se multiplicam quando mais de uma condição é atendida. Nenhuma atravessa o escudo dos objetivos ou a imunidade de troca de placa. Projéteis que saem durante o voo ou o balanço levam a vantagem mesmo se o personagem já tiver pousado ao acertar.

| Classe | Ações e condições |
|---|---|
| Necromante | Domínio estritamente acima de 95%, inimigo enganado pela cópia do seu Posto dos Mortos ou primeiro ataque de cada servo sob posse. Repossuir o mesmo servo não recarrega a vantagem. |
| Mago | Primeiro ataque de cada voo, descargas da Sobrecarga e efeitos elementais das habilidades de classe, incluindo pulsos e dano periódico. |
| Guerreiro | Primeiro golpe com a postura ativa e dano nos 3 s após acionar Marcha de Guerra. |
| Arqueiro | Flecha que atravessou a Linha do Espelho e sua cópia, primeiro ataque no balanço da corda ou próximo ataque após uma esquiva confirmada com Salto para Trás. |
| Alquimista | Mistura ou frasco instabilizado por atrair ou repelir, efeito de Beber ativo ou dano nos 2 s após um movimento da classe. |
| Artífice | Dano nos 2 s após vestir ou plantar a peça e primeiro ataque após reposicioná-la com Remanejar. |
| Druida | Primeiro ataque contra cada alvo marcado pelo X, inclusive o eco da transformação se a marca ainda estiver disponível. Os três primeiros ataques na quimera também perfuram. |

## Três encontros com escudo

| Chefe | O que derrubar | O que acontece a seguir |
|---|---|---|
| Dragão da Tempestade Engrenada | 3 torres | A última deixa o dragão exposto por 8 s, com 25% de dano adicional nos golpes. O escudo não volta. |
| Monarca de Geodo | 4 pilares | O geodo abre por 15 s. Os pilares retornam no ciclo seguinte sem recuperar as placas perdidas. |
| Necromante Ancestral | Tecelã do Sepulcro e Devorador do Sepulcro | A derrota dos dois libera as placas. A sombra roubada não mantém o escudo. |

Torres e pilares vivos voltam a recuperar aproximadamente 25% dos PV máximos por segundo após 1,25 s sem dano. Uma estrutura livre também permite reparar 25% do dano recebido pelas outras desde o último pulso, a cada 250 ms. Esse auxílio não acumula com o número de estruturas livres. Uma estrutura destruída não recebe reparo.

Em um teste controlado com 3 torres de 1.200 PV e 120 de dano total por pulso, concentrar o dano em uma torre por vez exigiu 36 pulsos (9 s). Dividir o mesmo dano entre as três exigiu 30 pulsos (7,5 s). Esse teste isola a mecânica de reparo. Não mede movimentação, sobrevivência ou coordenação de jogadores reais.

## Simulações com perfuração

A medição antecede a redução do dano da horda do Necromante contra placas. O [estudo do robô de classe](ESTUDO-PERFURACAO-ROBO.md) compara 504 pares de lutas com as novas placas, antes e depois de treinar as sete classes. O [painel interativo](perfuracao-robo.html) permite filtrar por classe, build e encontro.

## Comparação histórica da versão anterior

A amostra abaixo foi feita quando as placas dividiam os PV do inimigo. Ela antecede a reserva independente e a perfuração de classe. Consulte os testes de [reservas e objetivos](../tests/unit/placas-vida.test.ts) e [perfuração](../tests/unit/perfuracao-placas.test.ts) para conferir as regras atuais.

[Amostra pareada de 168 lutas antes e 168 depois](placas-vida-amostra.csv). Foram usadas as sete classes de [builds-pve.json](builds-pve.json), três perfis, dois modos e quatro cenários de [combate.ts](../tools/balanceamento/builds/combate.ts). Uma execução por combinação, índice 0, formação compacta na horda com apoios, limite de 45 s. A referência é a rodada anterior de penetração e leitura defensiva. Os cenários de chefe aqui medem placas, conjuração e escoltas. Os três encontros com escudo são cobertos separadamente nos [testes de arena](../tests/unit/placas-vida.test.ts).

| Encontro | Vitórias diretas antes → depois (21) | Vitórias de classe antes → depois (21) | Mediana das vitórias antes → depois |
|---|---:|---:|---:|
| Jogador 30 × horda 50 | 18 → 16 | 20 → 18 | 21,0 → 28,4 s |
| Jogador 40 × Rei das Fagulhas 60 | 21 → 15 | 21 → 21 | 7,2 → 23,2 s |
| Jogador 40 × Dragão do Silêncio 60 | 17 → 1 | 21 → 10 | 13,5 → 31,0 s |
| Jogador 60 × horda com apoios 75 | 20 → 14 | 21 → 21 | 6,9 → 16,9 s |

O maior dano no primeiro segundo após o primeiro acerto caiu de 87,7% para 16,7% da vida do Rei e de 67,0% para 16,7% da vida do Dragão do Silêncio. Os dois têm seis placas no nível 60.

As vitórias no modo de classe passaram de 83 para 70 em 84 lutas. No direto, de 76 para 46. O Dragão do Silêncio concentrou 22 mortes e 9 lutas que atingiram o limite. Antes de rebalancear classes, vale testar outro intervalo de reforço nesse encontro e medir o uso de habilidades pelos robôs durante a imunidade. A mediana considera apenas vitórias e muda com as fichas que conseguem completar cada encontro.

O [estudo da horda e dos equipamentos](ESTUDO-INVOCACOES-PLACAS.md) isola a redução nas placas da nova curva de dano dos itens e inclui um [painel por classe, build e encontro](invocacoes-placas.html).
