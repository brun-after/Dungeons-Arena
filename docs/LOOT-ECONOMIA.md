# Loot, lojas e economia

## Como escolher onde caçar

O jogo decide primeiro se há uma arma. Em um abate comum neutro, a chance é de 4%. Em um elite, chega a 12%. Cada chefe elegível garante uma arma. A cada 20 abates equivalentes sem arma, a próxima rolagem que completa esse limite entrega uma arma. Armadura usa os limites de 20 sem peça e 60 sem peça rara ou melhor. Livro fixo tem limite de 80. Coletar, ignorar ou vender o resultado não muda os contadores.

Depois de sair uma arma, o jogo decide sua família.

| Parcela | Como funciona |
|---|---|
| 75% geral | Uma das oito famílias com chances iguais |
| 20% temática | A espécie favorece duas famílias com 35% cada e distribui 5% para cada outra. Sem tema, sorteio geral |
| 5% pessoal | Família natural da classe, com preferência por um atributo investido se houver um único favorito compatível |

Entre as armas de um Necromante, a família de cajados representa 16,875% em terreno neutro, 21,375% em espécies que a favorecem e 15,375% nas que favorecem outras famílias. Nunca há garantia de família por sequência de azar. No cooperativo, os participantes dividem o pacote e alternam a referência pessoal. As bancas não consultam a classe do cliente.

A vida, a potência, os marcos de invocação e o retorno dos servos independem do cajado. A afinidade continua relevante para os demais bônus contínuos de estilo do Necromante, que conservam 90% do bônus sem ela. Armas diferentes ainda alteram o ataque básico e os efeitos emprestados.

O Monstruário mostra chances para o primeiro abate na zona do leitor. A repetição no Mundo reduz o valor efetivo do abate até o piso de 25%. O sorteio de arma é separado do de armadura, apoio, livros e materiais. No Mundo, o destaque por família altera apenas a exibição.

## Reserva e serviços

- Novos personagens de Campanha e Mundo começam com uma arma simples sorteada. É possível guardá-la manualmente. Ao substituir a reserva na mão, ela deixa de ocupar espaço. Quando a mão principal ficar vazia, a reserva volta se não estiver na mochila.
- A partir de 60 abates equivalentes o ferreiro aceita encomendas por família, com um minério de ferro e o valor da faixa. A primeira encomenda é vinculada.
- O escriba aceita três títulos diferentes da escola desejada, um cristal arcano e ouro. A prévia mostra os livros consumidos. A cópia de estudo é vinculada.
- O ferreiro desmonta peças geradas em minério e guarda o resto fracionário. Confira a prévia antes da confirmação. Itens vinculados permanecem com o personagem.
- Seis troféus do mesmo exclusivo de covil permitem encomendar uma versão vinculada. A primeira conclusão do desafio rende um troféu adicional se o original não cair. Receber o original encerra o ciclo.
- O Necromante Ancestral concede o molde de Cajado do Ossuário ao ser derrotado sem servos do exército vivos, uma vez por personagem. A sala secreta gerada também oferece um livro.

## Referência de equilíbrio

A simulação compara 3.000 goblins por nível, em cenário neutro, com venda integral dos itens e valor esperado de ouro direto. A base usa a regra anterior de 50% de revenda. O cálculo foi repetido nos modos Campanha e Mundo sem modificadores locais. O teste de regressão fica em `tests/unit/reforma-economia.test.ts`.

| Nível | Ouro por abate antes | Com a nova revenda, antes da compensação | Com compensação |
|---|---:|---:|---:|
| 1 | 39,25 | 20,66 | 35,66 |
| 10 | 64,47 | 39,79 | 60,79 |
| 30 | 173,41 | 89,58 | 159,58 |
| 60 | 295,06 | 159,66 | 270,66 |
| 100 | 468,88 | 251,40 | 426,40 |

As faixas públicas de 200, 500, 1.000 e 1.800 de ouro são provisórias. A referência acima mede renda bruta por abate. Ainda é preciso medir sessões de dez minutos com deslocamento, gastos, missões, mortes e descarte seletivo antes de interpretar essas faixas como renda típica. A alteração não recalcula saldos ou anúncios existentes.
