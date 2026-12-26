# O Druida

**Versão:** 1.3 · **Data:** 26/12/2026

> **Histórico**
> - **1.3 (26/12/2026)**: a skin Mágico também ataca conforme a arma equipada (D-252).
> - **1.2 (26/12/2026)**: a skin Orango (D-248).
> - **1.1 (25/12/2026)**: o dano das formas, o básico da quimera em área, a rotação cheia e a cura em toda troca (D-247).
> - **1.0 (12/12/2026)**: primeira versão, marco 61 (D-223). O Aventureiro vira o Druida.

O Druida é a classe que antes se chamava Aventureiro. Ele não manda em feras: ele **vira** a fera. O id técnico
continua `aventureiro` (saves, banco, certificado e os arquivos de dados), como o `dungeons-arena` ficou no nome do
jogo. A decisão e o motivo estão em [D-223](DECISOES.md).

## As formas

São **sete skills de classe**, uma por animal: **falcão, lobo, urso, sapo gigante, tatu, revoada de corvos e cervo**.
Duas ficam na barra (teclas 1 e 2), e a dupla é a decisão de build. As iniciais são o lobo e o urso; as outras vêm dos
livros da classe.

| Você está | Aperta A | Aperta B |
|---|---|---|
| Humano | vira A, com o golpe de entrada | vira B, com o golpe de entrada |
| A | volta a humano | quimera A+B, com o golpe de entrada |
| B | quimera B+A | volta a humano |
| Quimera A+B | tira A e fica B | tira B e fica A |

- **A recarga começa quando a forma sai.** Enquanto a forma está vestida, a skill dela fica acesa na barra, e a HUD
  mostra o nome da forma ao lado da vida.
- **A ordem importa.** O primeiro animal é o **corpo**: dá a cabeça, a postura, os golpes, os ajustes e a pegada da
  arma. O segundo **doa** uma peça e o golpe dela, a `doadorPct` (60%) do efeito. É a mesma filosofia da fusão e das
  ultimates (D-214): um conduz, o outro doa, nunca a soma. São 42 quimeras.
- **Quimera chama atenção.** Ela recebe `danoRecebidoPct` (15%) a mais de dano; o estilo Sobrevivente tira parte disso.
- **Vestir a fera aumenta o dano** (D-247). A forma de um animal dá `formaDanoPct` (15%) em todo golpe, e a quimera,
  `quimera.danoPct` (30%). O básico dela ganha `quimera.basicoDanoPct` (mais 30%) e pega também quem está encostado no
  primeiro alvo, com `respingo.quimeraPct` (50%) do dano que ele levou (`druida/respingo.ts`).
- **A rotação cheia** (D-247). Vestir as duas quimeras da dupla (A+B e B+A) sem voltar a humano fecha a rotação. Até a
  próxima vez em humano, o Druida anda e bate 30% mais rápido, e o respingo sobe 100 pontos. A HUD mostra "Rotação cheia" ao
  lado da forma. O estado é `quimerasSeguidas` (`druida/rotacao.ts`), que viaja entre regiões e zera na fase nova.
- **Tudo vale em forma.** As skills gerais (teclas 3 a 6), os itens e os consumíveis funcionam em qualquer forma. No
  animal puro, a armadura e a arma somem da tela, mas os atributos e os efeitos continuam.

Os números ficam em `src/data/druida.json` (os animais) e em `balance.ajustesClasses.aventureiro.druida`. O núcleo fica
em `src/combat/druida/`: `formas.ts` (a tabela acima e a recarga), `entrada.ts`, `basico-forma.ts`, `garras.ts` e
`gigante.ts`. As skills saem de `tools/druida/main.mjs` (`node tools/druida/main.mjs .`).

### Os animais

| Animal | Ajustes | Pegada das garras na quimera |
|---|---|---|
| Falcão | +25% velocidade, voa pelo relevo, −20% defesa | esporas nos pés |
| Lobo | +20% velocidade | lâminas na boca |
| Urso | +40% defesa, −20% dano recebido, mais lento | nas mãos (o único que empunha) |
| Sapo gigante | nada sem perder o passo | lâmina na ponta da língua |
| Tatu | +60% defesa | lâminas na carapaça |
| Revoada de corvos | −15% dano recebido | levadas pelos corvos |
| Cervo | +15% velocidade | amarradas na galhada |

### O básico

- **Humano:** bate com as garras.
- **Animal:** alterna os três golpes dele.
- **Quimera:** a arma, pela pegada do corpo; depois o golpe natural do corpo; depois o golpe da peça doada.

## A arma: o apetrecho de garras

A família `garras` tem cura própria. O Druida se cura ao bater (`curaAoBaterPct`, 6%) e ao trocar de forma
(`curaAoTrocarPct`, 30% da vida perdida). Desde a D-247, toda troca cura: entrar, montar a quimera, tirar uma parte e
voltar a humano. O estilo Sobrevivente aumenta essa cura. Quem pega as garras emprestado de outra classe cura
menos.

Há nove desenhos: ferro, serrilha, ossada, espinheiro, gêmeas, raizame, presa, rochedo e vendaval. O modelo 3D de cada
um está em `render/vivos/armas-garras.ts`.

**As armas e os itens do Aventureiro antigo continuam no jogo.** Os arremessáveis, os pergaminhos e as peças de classe
seguem como itens e drops.

## A ultimate: Forma Primordial

Uma só para a classe (a exceção à ultimate por par, D-214). Ela abre no círculo de conjuração, com o espetáculo mínimo
e o instante sem dano de toda ultimate. Depois, a forma atual fica **humanoide e gigante** por um tempo (escala
`primordial.escala`, 2,4×).

| Forma | Vira | O que ganha |
|---|---|---|
| Lobo | lobisomem | rastro de garras que sangra, uivo que apavora |
| Urso | homem-urso | passo que treme e atordoa |
| Falcão | harpia | batida de asa que empurra |
| Sapo | homem-sapo | lama que atola |
| Tatu | colosso de placas | sulco que fere |
| Revoada | homem-corvo | nuvem que cega |
| Cervo | senhor da galhada | flores que curam |

- **Em quimera:** o efeito do corpo inteiro, e o do doador mais espaçado (`doadorIntervaloMult`).
- **Em humano:** a última forma usada; sem nenhuma, a da tecla 1.
- **O básico do gigante** pega quem está encostado no alvo com o mesmo dano (`respingo.primordialPct`, 100%).
- **O visual:** o roteiro está em `render/vfx/ultimates/roteiros-aventureiro.ts`. A matéria do animal sobe, a coroa de
  espinhos se fecha e a fera desperta com o gesto dela.

## Montaria aliada

Em forma de lobo, urso, cervo, tatu ou sapo, o Druida pode levar um aliado por vez. O aliado se aproxima a até duas células e usa **E** ou o botão de interação para pedir. O Druida tem cinco segundos para aceitar com **E** ou pelo mesmo botão. Os dois precisam continuar próximos até o aceite.

O Druida conduz o movimento. Qualquer um dos dois pode usar **E** para desmontar. O passageiro também desce ao indicar outro destino no mapa ou usar sua habilidade de movimento. A montaria termina se o Druida perder a forma quadrúpede ou se o vínculo de aliança acabar. Quimera, Forma Primordial e disfarces de poção ficam de fora.

Ao aceitar o passageiro, o Druida pausa o tempo restante da forma. A pausa continua depois de desmontar e ao usar Shift, V, X, ataques básicos ou habilidades gerais. A próxima habilidade de classe encerra a pausa. Repetir a forma atual desfaz a transformação e escolher outro animal inicia a quimera com o prazo normal dela.

## O movimento

- **Shift · Corrida astral** — O druida assume a aparência astral do animal da tecla 1 ou da forma atual.
  Pode atravessar inimigos sem ser detectado. O ataque automático e a perseguição automática ficam suspensos.
  Atacar manualmente ou sofrer dano durante a corrida quebra o sigilo.
- **V · Salto duplo** — O primeiro toque inicia o salto. Um novo toque no ar dá um impulso mais alto e permite
  mudar a direção. O animal de 1 aparece sob os pés do druida. Se ele já estiver nessa forma, o de 2 dá o impulso.
  A quimera faz os mesmos dois saltos sozinha. O segundo toque usa a carga do primeiro.
- **X · Travessia selvagem** — Um toque inicia a sequência automática. O primeiro inimigo precisa estar a até
  2 células no chão ou 5 se o druida já saltou com V. A partir daí, cada apoio busca outro inimigo em até 5 células.
  O limite começa em 3 e ganha um a cada 7 níveis, até 10 no nível 50. Cada inimigo só pode servir de apoio uma vez.
  V entre apoios prolonga a trajetória e mantém a contagem. Monstros usados como apoio entram em perseguição,
  exceto nas sequências iniciadas durante a Corrida astral. Nesse caso, o sigilo dura até o pouso, mesmo se
  o tempo original da corrida se esgotar no ar.

A Revoada como corpo é sempre um bando de nove corvos, inclusive na Forma Primordial. Como doadora de outra
forma, mantém o manto. As auras usam uma malha por animal com as poses da corrida pré-calculadas.
Após alterar os modelos, execute `node --import tsx tools/sprites/animais-astrais.ts` para atualizar o pacote
e `npx tsx tools/sprites/render.ts --so forma_revoada --so-corpo` para atualizar o atlas da Revoada.

## A aparência

- **O animal puro** é de geometria, sem equipamento (`render/vivos/druida/animais.ts` e `feras-vivas.ts`). O atlas de
  reserva sem GPU é `forma_<animal>` (`tools/sprites`).
- **A quimera e o gigante**, exceto com corpo de Revoada, usam o rig do Druida humano, montados por `render/vivos/druida/quimera.ts`:
  - a **postura** do corpo vai nos clipes (`ossos.ts`): o lobo inclinado, o urso corcunda e largo, o sapo agachado, o
    cervo alto;
  - a **cabeça inteira** do animal (`cabecas.ts`) e o **corpo** dele (`corpos.ts`): pelo, penas ou placas nos braços e
    nas pernas, mãos em garras, membranas ou cascos, os pés e a cauda;
  - a **peça doada**, grande (`pecas-doadas.ts`): asas inteiras, juba e cauda, um braço de urso enorme, pernas de sapo
    e papo, couraça, manto de corvos, galhada;
  - a **pegada das garras** (`pecas-doadas.ts`).
- **A armadura** fica só no peito e na capa; a cabeça, os braços e as pernas são do animal. A frente do rig sai dos pés
  (`frente.ts`).
- **A chave do modelo** vem de `modelo-da-forma.ts`: `forma:<animal>`, `quimera:<corpo>:<doador>`, e
  `quimera:<corpo>:` para o gigante.
- **A skin Mágico:** o animal e a quimera ganham a cartola (sufixo `:magico`), e a troca de forma estoura em fumaça
  de palco com pombos (`render/troca-do-magico.ts`). Em humano, anda de mãos livres; no golpe surge a bengala, a varinha
  ou o leque de cartas, conforme a arma equipada (`render/vivos/manejo/do-magico.ts`, D-252).
- **A skin Orango** (D-248): todas as formas, quimeras e gigantes são o mesmo orangotango, na aura do animal (sufixo
  `:orango`, em `render/vivos/druida/orango/`):
  - `corpo.ts`, `roupas.ts`, `pelagem.ts` e `fios.ts` (o pelo pintado) são as peças, e `rosto.ts` e
    `rosto-pintura.ts`, o rosto (de perto em `?bench=druida&orango&so=rosto`); `esqueleto.ts` e `poses*.ts`, as formas; `veste.ts` e
    `cajado.ts`, o humano; `../../manejo/do-orango.ts`, o ataque do cajado pela arma equipada; `aura.ts` e `aura-pecas.ts`, a luz e as silhuetas dos golpes;
  - a Revoada pura é só o bando de miniorangos (`bando.ts`); a quimera com corpo de Revoada e a Forma Primordial dela
    são o Homem-corvo, que vira fumaça ao andar (`fumaca.ts`);
  - a cor dos efeitos dos golpes sai de `render/vfx/aura-do-orango.ts`.

Para conferir tudo de uma vez, abra a página de conferência:

```
?bench=druida[&corpo=<animal>][&estado=golpe][&giro=-0.42][&lado=180][&vestir=0..5][&magico]
?bench=druida&orango[&so=humano|forma|gigante|quimera][&poses=parado:0.3,golpe:0.45][&giros=0,0.7]
?bench=mundo&classe=aventureiro[&forma=urso[,lobo]][&gigante=1][&formas=1][&golpes=1]
?bench=mundo&classe=aventureiro&skin=aventureiro-orango&armas=espada,arco,tomo,cajado   (um humano com cada arma, atacando)
```

A última é o jogo de verdade, com o Druida já na forma ou um em cada forma (`src/bench/ensaio-druida.ts`).

Ela mostra o humano, as sete formas, os sete gigantes e as 42 quimeras no retrato do palco vivo (o mesmo dos menus).

## Nomes

| Corpo | Nome | Peça doada | Epíteto |
|---|---|---|---|
| Falcão | Harpia | Falcão | alado |
| Lobo | Lobisomem | Lobo | de crina |
| Urso | Homem-urso | Urso | de braço de urso |
| Sapo | Homem-sapo | Sapo | saltador |
| Tatu | Colosso de placas | Tatu | couraçado |
| Revoada | Homem-corvo | Revoada | de manto negro |
| Cervo | Senhor da galhada | Cervo | de galhada |

O nome da quimera é o do corpo com o epíteto do doador, por exemplo "Lobisomem de braço de urso". Na Forma Primordial
ganha "primordial". Os textos ficam em `src/i18n/pt-BR-movimento.ts`.

## Saves antigos

O save vai para a versão 34 (`save/migracao-61.ts`):

- **Saem** as feras, o pet, a caça marcada e os modos de montaria.
- **As skills e os livros antigos** viram as formas, um para um, mantendo o rank (`classes.json → renomeadas`):

| Antes | Depois |
|---|---|
| mergulho | falcão |
| grito do falcão | lobo |
| garras cegantes | urso |
| vigia | sapo |
| rasante | tatu |
| tempestade de penas | revoada |
| retorno ao punho | cervo |
