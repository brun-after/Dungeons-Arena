# Relatório de desempenho (`?perf=1`)

**Versão:** 1.1 · **Data:** 07/12/2026 · Decisão D-219

> **Histórico**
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
| `gpu` | `palco.renderizar()`: o Pixi monta e envia os desenhos | resolução do palco, escuridão em mapa, filtros, número de desenhos |
| `fora` | o intervalo entre quadros menos o que o jogo mediu | coleta de lixo (veja `coletas`), regiões chegando do trabalhador, outras abas, o vsync |

Como ler:

- **Média alta numa fase, poucas travadas.** É carga constante, e a qualidade automática deve cair sozinha. Se ela já
  está no mínimo, otimize essa fase.
- **Travadas com `fora` alto e `coletaMb` preenchido.** É lixo de memória: algo aloca objetos a cada quadro.
- **Travadas com `fora` alto e sem coleta.** Veja os *scripts*: costuma ser uma mensagem de rede grande, uma região
  chegando do trabalhador ou um salvamento (aparece nas anotações).
- **Travadas com `cenario` ou `gpu` alto e muitas entidades.** É a cena cheia: recorte pela vista ou menos objetos vivos.
- **`fora` alto sem travadas, com o fps no teto.** É só a espera do vsync. Está tudo bem.

## 4. No Mundo

O Mundo é onde o relatório mais ajuda (`?jogo=mundo&perf=1`):

- **A fase `rede`.** Mede o custo das mensagens do servidor. Com muitos jogadores e monstros por perto, o estado de
  cada mensagem cresce. Se a `rede` aparece alta nas travadas, olhe `rede.maiorKb` e quantas entidades a sala manda.
- **As regiões que chegam.** No Mundo contínuo, cada região gerada no trabalhador é carimbada no atlas. Cada uma vira
  uma anotação (`região <id> chegou (N ms)`), e a travada que vem logo depois costuma ser o chão novo sendo assado
  (`cenario`).
- **A zona.** O lugar de cada travada é a zona da posição (`regiao:<id>`), e a troca de zona também fica anotada.
- **A coluna de jogadores.** Mostra quantos jogadores estavam no estado na hora da travada.
- **A sessão inteira.** Entrar numa masmorra, descer um andar ou sair continua a mesma medição (`entrou em <lugar>`
  nas anotações). Mande o relatório quando quiser, de qualquer lugar.

## 5. Limites

- O heap e os quadros longos com os scripts só existem no Chromium (Chrome, Edge, Opera, o app Android). No Firefox e no
  Safari, o relatório sai sem eles.
- No jogo publicado, os scripts aparecem com o nome do arquivo empacotado (`assets/index-….js`). Em `npm run dev`, aparecem
  com o arquivo de origem.
