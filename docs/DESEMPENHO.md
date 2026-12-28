# Relatório de desempenho (`?perf=1`)

**Versão 1.4** · 17/12/2026 · Decisão D-219

> **Histórico**
> - **1.4 (17/12/2026)** Mundo 3D padrão e preparação dos efeitos por lotes.
> - **1.3 (17/12/2026)** Preparação do WebGL e nova comparação de travessias com o Chrome recém-aberto.
> - **1.2 (17/12/2026)** Regiões sob demanda, resolução do 3D e medição de travessias.
> - **1.1 (07/12/2026)**: o Mundo: a fase `rede`, as regiões que chegam, a zona nas travadas e a medição que segue entre os lugares.
> - **1.0 (07/12/2026)**: primeira versão.

Guia para descobrir por que o jogo trava numa máquina e onde otimizar.

## 1. Medir

Acrescente `perf=1` ao endereço do jogo, local ou publicado. Por exemplo:

- `https://brun-after.github.io/Dungeons-Arena/?jogo=mundo&perf=1`
- `http://localhost:5173/?jogo=campanha&slot=1&perf=1`
- `http://localhost:5173/?bench=mundo&regiao=<id>&perf=1` (o Mundo local, sem servidor)

Com `&diag=1` junto, o diagnóstico de sempre aparece em cima.

Jogue normalmente até a travada acontecer algumas vezes. O painel, no canto superior esquerdo, mostra a média recente
de cada fase do quadro e quantas travadas houve. Antes de mandar o relatório, escreva no campo o que você fazia quando
travou.

- **Copiar**: copia o JSON (cole numa conversa ou num arquivo).
- **Baixar**: salva `desempenho-<data>.json`.
- **Enviar**: manda ao servidor (`POST /desempenho`), anônimo. Na VM, os relatórios ficam em `/dados/desempenho.jsonl`:

```sh
ssh -i ~/.ssh/dungeons_arena ubuntu@56.126.58.40 "cd /opt/dungeons-arena && docker compose exec -T servidor cat /dados/desempenho.jsonl" > desempenho.jsonl
```

## 2. Ler

```sh
npm run relatorios:desempenho -- desempenho.jsonl
npm run relatorios:desempenho -- desempenho-2026-12-07-22-30-00.json
```

Para cada sessão, o resumo mostra o aparelho, o fps (médio e o 1% mais lento), uma tabela de tempo por fase, as
travadas com o que as causou e os scripts que o navegador culpou.

## 3. As fases

| Fase | O que mede | Onde olhar |
|---|---|---|
| `simulacao` | os ticks do quadro (`simular`; online, também a previsão) | `core/`, `entities/`, `combat/`; `ticksPorQuadro` acima de 1 é atraso acumulado |
| `rede` | online: ler e aplicar as mensagens do servidor (entre os quadros) | `net/cliente.ts`, função `receber`; o tamanho do estado em `rede.kbPorS` e `maiorKb` |
| `interface` | o começo do quadro da cena: câmera, barra, HUD, mochila, quadro do alvo | `ui/`: atualizar o DOM só quando o valor muda |
| `efeitos` | `ap.quadro` (partículas, VFX, som, luz), portas, fluxo, telegrafia, números | `render/vfx/`, `render/particulas.ts`, `render/telegrafia.ts` |
| `cenario` | `mundo.desenhar`, terreno, objetos, sprites | `render/terreno.ts`, `render/objetos.ts`, `render/sprites.ts`, `ui/atlas-na-cena.ts` |
| `gpu` | Tempo gasto em `palco.renderizar()` e, quando ativo, `c3d.quadro()`. Inclui trabalho de CPU para preparar a cena. | resolução de cada camada, montagem dos blocos, filtros e número de desenhos |
| `fora` | o intervalo entre quadros menos o que o jogo mediu | coleta de lixo (veja `coletas`), regiões chegando do trabalhador, outras abas, o vsync |

Como ler:

- **Média alta numa fase, poucas travadas.** É carga constante, e a qualidade automática deve cair sozinha. Se ela já
  está no mínimo, otimize essa fase.
- **Travadas com `fora` alto e `coletaMb` preenchido.** O heap caiu pelo menos 2 MB. Para atribuir uma pausa à coleta de lixo, confira a duração dela no perfil do navegador.
- **Travadas com `fora` alto e sem coleta.** Veja os *scripts*: costuma ser uma mensagem de rede grande, uma região
  chegando do trabalhador ou um salvamento (aparece nas anotações).
- **Travadas com `cenario` ou `gpu` alto e muitas entidades.** É a cena cheia: recorte pela vista ou menos objetos vivos.
- **`fora` alto sem travadas, com o fps no teto.** É só a espera do vsync. Está tudo bem.

## 4. No Mundo

O Mundo é onde o relatório mais ajuda (`?jogo=mundo&perf=1`):

- **A fase `rede`.** Mede o custo das mensagens do servidor. Com muitos jogadores e monstros por perto, o estado de
  cada mensagem cresce. Se a `rede` aparece alta nas travadas, olhe `rede.maiorKb` e quantas entidades a sala manda.
- **As regiões que chegam.** O cliente pede a região atual e as vizinhas que tocam seus limites. A Party pode
  ampliar a área necessária e a consulta do mapa pode pedir uma região distante. O trabalhador gera, valida
  e converte as células. O tempo em `região <id> chegou (N ms)` mede a integração dos dados na página.
  A anotação cobre o quadro e o segundo anterior. A montagem visual continua nos quadros seguintes.
- **A zona.** O lugar de cada travada é a zona da posição (`regiao:<id>`), e a troca de zona também fica anotada.
- **A coluna de jogadores.** Mostra quantos jogadores estavam no estado na hora da travada.
- **A sessão inteira.** Entrar numa masmorra, descer um andar ou sair continua a mesma medição (`entrou em <lugar>`
  nas anotações). Mande o relatório quando quiser, de qualquer lugar.

### Repetir a travessia do Bosque do Sul

Com o jogo servido por `npm run preview` após `npm run build`, use o endereço local com
`?bench=mundo&rota=bosque_do_sul,vila_do_centro&vel=16&perf=1`.
A rota usa a geração e o desenho do jogo, sem servidor. O mundo usa o 3D no computador e no celular com WebGL 2
acelerado. As preferências antigas e o parâmetro `cena` não mudam o renderizador. O editor com tileset e os
aparelhos sem aceleração continuam com o caminho de compatibilidade. Para comparar o custo das sombras no 3D,
use `npm run bench:cena3d`.
Compare o p95, os quadros acima de 100 ms e o pior quadro na fronteira em várias passagens.
Mantenha o mesmo navegador, tamanho da janela, resolução e qualidade nas duas versões.

O relatório registra a resolução do Pixi. Com resolução manual o 3D segue o mesmo valor.
Em resolução automática, o 3D usa até metade da resolução por dimensão no mínimo e no baixo,
75% no médio e 100% no alto. Também respeita o teto de densidade de pixels e a economia do aparelho.

### Medição de 17/12/2026

Na rota acima, em Chrome com Intel UHD, janela de 1366 × 634, DPR 1, qualidade e resolução baixas,
comparei o código da `main` em `bb4d2dbc` com a versão otimizada. As duas primeiras repetições usaram
uma sessão do Chrome com páginas isoladas, na ordem nova, anterior, anterior, nova. A terceira abriu
o Chrome de novo para cada versão. Os tempos abaixo são em milissegundos.

| Medida | Anterior 1 | Nova 1 | Anterior 2 | Nova 2 | Anterior 3 | Nova 3 |
|---|---:|---:|---:|---:|---:|---:|
| Regiões recebidas durante a rota | 30 | 12 | 24 | 12 | 29 | 12 |
| p95 do quadro | 40 | 32 | 48 | 26 | 43 | 38 |
| Pior quadro na fronteira | 51 | 29 | 62 | 40 | 48 | 62 |
| Pior quadro da rota | 401 | 1530 | 649 | 350 | 1559 | 1535 |
| Quadros acima de 100 ms | 4 | 14 | 5 | 5 | 10 | 7 |

O desenho 3D passou de 1366 × 634 para 683 × 317 pixels internos, mantendo o tamanho na tela.
As seis passagens terminaram com 40 blocos de chão texturizados e 388 instâncias do cenário.
A mediana do p95 caiu de 43 para 32 ms. A contagem de quadros acima de 100 ms variou e não houve
uma redução consistente das pausas mais longas.

Em uma passagem separada com instrumentação, duas consultas WebGL `getProgramParameter` durante
o desenho levaram 821 e 274 ms. O contorno do personagem gastou mais 257 ms no mesmo quadro,
incluindo outras duas consultas. Vale medir a preparação dos programas gráficos antes do primeiro uso.
Essa passagem instrumentada ficou fora da comparação.

### Preparação inicial do WebGL em 17/12/2026

A comparação abaixo parte de `70e59cba`, que já incluía o carregamento por proximidade e a resolução baixa no 3D.
Cada passagem abre um novo processo do Chrome com perfil temporário, sem service worker, na mesma Intel UHD
e com a mesma rota e resolução da medição anterior. A hora do ciclo foi fixada perto do meio da fase de dia
ou de noite, usando `?hora=` como deslocamento em minutos. O número de luzes altera os programas compilados.

A medição da rota continua usando `window.__rota`. Como ela exclui o aquecimento inicial, o teste também marcou
o tempo desde a navegação até o retorno do primeiro `quadro` da cena 3D e cronometrou `getProgramParameter`
a partir da entrada nesse quadro. As consultas de até 25 ms ficaram fora do registro.

| Passagem | p95 (ms) | Pior quadro (ms) | Pior na fronteira (ms) | Acima de 100 ms | Maior consulta em jogo (ms) | Primeiro quadro (s) |
|---|---:|---:|---:|---:|---:|---:|
| Noite 1, anterior | 232 | 4.164 | 2.211 | 45 | 1.651 | 18,58 |
| Noite 1, nova | 104 | 1.214 | 108 | 27 | ≤ 25 | 13,29 |
| Dia, nova | 85 | 453 | 84 | 18 | ≤ 25 | 13,81 |
| Dia, anterior | 192 | 1.892 | 183 | 38 | 1.308 | 13,47 |
| Noite 2, anterior | 201 | 1.834 | 1.122 | 46 | 1.348 | 14,55 |
| Noite 2, nova | 120 | 893 | 127 | 31 | ≤ 25 | 15,29 |

A mediana do pior quadro caiu de 1.892 para 893 ms. Cada passagem terminou com o personagem, 40 blocos de
chão texturizados e 388 instâncias do cenário. O personagem apareceu no primeiro quadro nas três passagens novas.
A ordem da tabela segue a execução. A carga da máquina variou, inclusive na versão anterior, e a amostra é pequena.

O carregamento ainda teve pausas. Antes do primeiro quadro, a maior consulta WebGL da versão nova levou
1.649 ms, e o maior intervalo entre chamadas de animação foi de 1.967 ms. Do primeiro quadro em diante,
incluindo o início que a rota descarta, o maior intervalo foi de 1.316 ms. O teste cobre a entrada no
Bosque e a travessia até a Vila, sem combate nem troca de fase do dia durante a partida.

O reflexo estático usa o mesmo formato RGBA16F linear do cálculo original. Para atualizar
`src/render/cena3d/ambiente-pmrem.bin` após mudar a sala, a filtragem ou o Three.js,
execute `npx tsx tools/bench/gerar-ambiente3d.ts` com o Chrome instalado. Quando o arquivo não pode ser
carregado ou descompactado, o renderizador calcula o reflexo localmente.

### Ajustes posteriores à comparação

A cena agora prepara também os materiais dos efeitos que já estavam no mundo e divide o primeiro desenho
em lotes de até quatro objetos de teste. As duas folhas de efeitos são pintadas em canvas 2D com leitura pela CPU.
O mundo 3D não monta outro terreno, luz, escuro ou escadarias no Pixi. O cliente evita o atlas de personagens
que têm modelo em tempo real. As placas de criaturas sem modelo e os elementos de interface continuam disponíveis.

### Antecipação de personagens 3D

Fora da vista, os raios de preparo dos modelos comuns são 12, 16, 21 e 26 células do mínimo ao alto.
Os chefes têm margem maior nos três primeiros níveis (20, 22, 24 e 26 células). No mínimo e no baixo,
a fila inicia no máximo uma compilação por vez. No médio e no alto, pode manter duas em andamento.
As câmeras da party dividem a mesma fila e o mesmo orçamento de tempo por quadro.

O cliente compara os tempos dos quadros com a meta de 30 ou 60 FPS, inclusive na qualidade manual.
Com lentidão sustentada ou um pico de três vezes a duração esperada, suspende a antecipação comum,
preserva chefes até 18 células e espera dois segundos estáveis para retomar. O primeiro degrau da
economia automática usa o perfil mínimo e o segundo mantém a restrição. Corpos em tela continuam
sendo solicitados em todos os níveis.

## 5. Limites

- O heap e os quadros longos com os scripts só existem no Chromium (Chrome, Edge, Opera, o app Android). No Firefox e no
  Safari, o relatório sai sem eles.
- No jogo publicado, os scripts aparecem com o nome do arquivo empacotado (`assets/index-….js`). Em `npm run dev`, aparecem
  com o arquivo de origem.

## Primeiro uso das habilidades

Na montagem da partida, do treino e da galeria, `prepararEfeitos` reserva as partículas até o teto da qualidade e os sprites do pincel até o menor entre esse teto e 400. Renderiza uma amostra fora da tela com os três atlas, marcas, explosão, raio, projétil, círculo de ultimate e frasco do Alquimista. Na partida também passa pelos traços dos movimentos de classe. No mínimo, a preparação é dispensada.

Emissões pontuais a partir de 18 partículas usam dois quadros e a partir de 48 usam três. Cada material com pelo menos seis partículas e vida mínima de 120 ms distribui seus índices entre os quadros. Linhas e emissões direcionadas saem imediatamente. O limite inclui a reserva dos lotes seguintes. Trocar de cena ou limpar os efeitos cancela esses lotes.

Um quadro acima de 20 ms ou 75% do teto ocupado ativa por 500 ms a atualização a cerca de 30 Hz de alguns adornos, como fumaça, brasas e folhas. A posição do corpo, os indicadores, as silhuetas e a idade das partículas continuam no ritmo da partida. O tempo dos golpes e as pausas de impacto permanecem iguais.

Para comparar com uma revisão anterior compatível, rode `node tools/bench/primeiro-efeito.mjs <ref>`. O teste alterna cinco páginas novas por versão, apresenta um quadro comum e mede a mediana do tempo no navegador para preparar e enviar o desenho de oito explosões simultâneas com efeitos de habilidade. Os tempos de preparação não incluem a geração dos atlas. O teste não espera a GPU terminar e não mede os FPS do jogo completo.
