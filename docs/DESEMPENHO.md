# Relatório de desempenho (`?perf=1`)

**Versão:** 1.0 · **Data:** 07/12/2026 · Decisão D-219

> **Histórico**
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
| `interface` | o começo do quadro da cena: câmera, barra, HUD, mochila, quadro do alvo | `ui/`: atualizar o DOM só quando o valor muda |
| `efeitos` | `ap.quadro` (partículas, VFX, som, luz), portas, fluxo, telegrafia, números | `render/vfx/`, `render/particulas.ts`, `render/telegrafia.ts` |
| `cenario` | `mundo.desenhar`, terreno, objetos, sprites | `render/terreno.ts`, `render/objetos.ts`, `render/sprites.ts`, `ui/atlas-na-cena.ts` |
| `gpu` | `palco.renderizar()`: o Pixi monta e envia os desenhos | resolução do palco, escuridão em mapa, filtros, número de desenhos |
| `fora` | o intervalo entre quadros menos o que o jogo mediu | coleta de lixo (veja `coletas`), mensagens de rede, outras abas, o vsync |

Como ler:

- **Média alta numa fase, poucas travadas.** É carga constante, e a qualidade automática deve cair sozinha. Se ela já
  está no mínimo, otimize essa fase.
- **Travadas com `fora` alto e `coletaMb` preenchido.** É lixo de memória: algo aloca objetos a cada quadro.
- **Travadas com `fora` alto e sem coleta.** Veja os *scripts*: costuma ser uma mensagem de rede grande, uma região
  chegando do trabalhador ou um salvamento (aparece nas anotações).
- **Travadas com `cenario` ou `gpu` alto e muitas entidades.** É a cena cheia: recorte pela vista ou menos objetos vivos.
- **`fora` alto sem travadas, com o fps no teto.** É só a espera do vsync. Está tudo bem.

## 4. Limites

- O heap e os quadros longos com os scripts só existem no Chromium (Chrome, Edge, Opera, o app Android). No Firefox e no
  Safari, o relatório sai sem eles.
- No jogo publicado, os scripts aparecem com o nome do arquivo empacotado (`assets/index-….js`). Em `npm run dev`, aparecem
  com o arquivo de origem.
- No Mundo com troca de região (fora do Mundo contínuo), cada região monta uma cena nova, e a medição recomeça nela.
