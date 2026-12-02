# Aceite da direção de arte e jogabilidade

## Santuário e Barreira de luz

**Aceitas as duas correções.** Na cena isométrica de Santuário, a cúpula indica o interior curativo e o elo fecha no inimigo da borda. Na Barreira de luz, três painéis dourados mostram onde o caminho fecha. O selo verde atravessa a faixa de painéis e deixa uma margem de cura nos dois lados. Um aliado ferido pode ocupá-la e recuperar vida.

| Caso reproduzido | Antes | Na chegada e no primeiro pulso |
|---|---|---|
| Santuário, aliado interior | 10 PV | 21 PV. A cura de chegada e o pulso valeram. |
| Santuário, hostil interior | 10 PV, livre | 10 PV, livre. |
| Santuário, hostil na borda | 10 PV, livre | 10 PV, enraizado. |
| Barreira de luz, aliado na margem | 10 PV, chão livre | 12 PV, três segmentos sólidos e campo de cura de raio 1. |

![Antes e depois do Santuário e da Barreira de luz na cena isométrica](imagens/aceite-santuario-barreira.png)

Os quatro quadros vieram do cliente em Chromium, numa sala de teste de semente 9. Usamos a mesma cena Pixi, câmera, entidades e barramento de efeitos da campanha. O Aventureiro lançou Santuário com Grito do falcão e Instinto de sobrevivência nas duas primeiras teclas e medidor cheio. O Mago usou Barreira de luz em (6,5). Os números sob os quadros vêm do estado da simulação no instante da captura.

Os testes de combate também cobrem o aliado na borda, o hostil fora do Santuário, a expiração do campo e a colocação da Barreira sobre uma entidade. Com o centro ocupado, formaram-se os dois segmentos laterais e a margem continuou curando. Na Explosão de cadáver, o evento visual acompanha o servo sacrificado. Sem servo elegível, a tentativa termina sem explosão. Em Renascer, com dois aliados caídos, apenas o mais próximo retorna, com 30% da vida máxima.

## Camuflagem do Arqueiro

**Aceita para PvP.** Antes da ativação, o Arqueiro aparece nas duas perspectivas. Após o comando de Camuflagem e 32 ticks de caminhada para o norte, o dono ainda vê o corpo a 50% de opacidade. Na imagem do adversário, o corpo, o anel e a barra desaparecem e o chão não denuncia a rota com folhas. O ataque revela o Arqueiro nos dois clientes e o corpo volta à opacidade integral. A direção manteve a trilha discreta para o dono.

![O Arqueiro e seu oponente antes, durante e depois da Camuflagem](imagens/aceite-camuflagem-pvp.png)

Cada linha reproduz a mesma rota de semente 9 no modo Livre com o ID local de um dos jogadores. O Arqueiro e o Mago pertencem a equipes hostis. São duas execuções locais da simulação e da apresentação usadas na arena. A captura documenta a visibilidade no cliente. Não mede latência de rede.

## Camuflagem do Arqueiro

**Aceita para PvP.** Antes da ativação, o Arqueiro aparece nas duas perspectivas. Após o comando de Camuflagem e 32 ticks de caminhada para o norte, o dono ainda vê o corpo a 50% de opacidade. Na imagem do adversário, o corpo, o anel e a barra desaparecem e o chão não denuncia a rota com folhas. O ataque revela o Arqueiro nos dois clientes e o corpo volta à opacidade integral. A direção manteve a trilha discreta para o dono.

![O Arqueiro e seu oponente antes, durante e depois da Camuflagem](imagens/aceite-camuflagem-pvp.png)

Cada linha reproduz a mesma rota de semente 9 no modo Livre com o ID local de um dos jogadores. O Arqueiro e o Mago pertencem a equipes hostis. São duas execuções locais da simulação e da apresentação usadas na arena. A captura documenta a visibilidade no cliente. Não mede latência de rede.

## Reprodução

Com Node 24, as dependências do repositório e Chrome instalado, execute `node tools/relatorios/capturar-defesas.mjs` na raiz. A variável opcional `CHROME_BIN` seleciona outro executável Chromium. O roteiro lê a arte local e gera a captura com os valores efetivamente produzidos. A suíte `tests/unit/direcao-ultimates.test.ts` exercita as regras no motor, inclusive as famílias de catálogo.

As pranchas documentam ensaios dirigidos no cliente local. A abertura de cada ultimate, o alcance, os estados e as etapas condicionais também passam por testes de simulação. O aceite visual individual das demais habilidades permanece limitado às capturas e aos cenários descritos na revisão.
