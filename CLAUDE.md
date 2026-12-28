# Dungeons Dimensions: guia para quem trabalha no código

**Versão:** 0.54 · **Data:** 28/12/2026

A especificação normativa é [`docs/PROMPT-PROJETO-v4.0.md`](docs/PROMPT-PROJETO-v4.0.md). Leia a Parte 1
antes de decisões técnicas. Divergências vão para [`docs/DECISOES.md`](docs/DECISOES.md), com justificativa.
O roteiro e o estado de cada marco ficam no [`README.md`](README.md).

## Comandos

- `npm run dev` abre o portal em `http://localhost:5173` (`?jogar=1` menu, `?jogo=campanha` slots, `&slot=N` joga no slot (`&slot=0&skills=a,b` põe essas skills na barra, marco 49),
  `?jogo=grupo&slot=N&criar=1|&codigo=X` campanha em grupo, `?jogo=mundo` o Mundo (marco 29, guia em docs/MUNDO.md),
  `?bench=carga|padrao|trocas` benchmarks, `?bench=mundo&regiao=<id>&x=&y=&tocha=1` o Mundo local sem servidor (marco 43; `&troca=<id>[,<id>]` mede a troca de região, D-202; `&lugar=masmorra:<id>[:<n>]` abre um interior, D-209; `&rota=<id>,<id>` anda pelo Mundo contínuo cruzando as costuras, D-208; `&cena=2d|3d` força a cena 2D ou o mundo em 3D, `&monstros=N` enche a vista, `&desconexao=1` ensaia a desconexão, D-231; `&chefes=<id>,<id>` põe chefes parados em volta, D-243), `?bench=chefes[&so=<id>&poses=golpe:0.5&giros=0]` mostra os modelos dos chefes; em qualquer tela de jogo, `?cena=2d|3d` força a cena (D-221); no Mundo, `?hora=N` adianta o relógio do dia N minutos e
  `MUNDO_HORA_MIN` faz o mesmo no servidor, marco 42)
- O Playwright usa um cliente separado (`--mode e2e` em `dist-e2e`) para as telas de teste da Arena e do editor (D-230).
- `npm run dev:server` inicia o servidor do jogo (Colyseus) em `ws://localhost:2567`. `npm run carga` mede a carga.
- `npm run carga -- --perfil suportado|degradado --fase arena-02`: carga com rede simulada (proxy em `tools/rede`);
  `--modo grupo` mede a campanha cooperativa (até 6 bots); `--ficha certificada` entra com fichas certificadas (marco 17);
  `--modo mundo` põe até 40 bots na Vila do Centro do Mundo (marco 29)
- Nuvem: `?nuvem=falsa` usa a nuvem em memória (testes); a de verdade (Supabase) vem de `VITE_SUPABASE_URL` e
  `VITE_SUPABASE_ANON_KEY` no build. O certificado do personagem é assinado só pelo servidor (`CHAVE_CERTIFICADO`).
  O personagem do Mundo é gravado só pelo servidor (`SUPABASE_URL` e `SUPABASE_SERVICE_KEY`; sem elas, em memória e só
  com contas `local:`)
- `npm run fonte`: regera a fonte do jogo (`src/assets/fontes/runas-de-filo.otf`) a partir de `tools/fonte` (D-205)
- `npm run balancear`: simulador de balanceamento contra `balance.metas` (`-- --registrar` grava docs/BALANCEAMENTO.md)
- `npm run balancear:hordas -- --classes mago --niveis 30 --tamanhos 5,7 --barra cheia`: a luta contra hordas do Mundo com o robô
  que joga o estilo de cada classe (`src/bench/bot-estilo.ts` e `src/bench/estilos/`, D-237); fora das metas. Movimento,
  ultimate ou skill de classe nova entra no estilo da classe, e a barra da medida é `tools/balanceamento/barras.ts`
- `npm run bench`: benchmarks do cliente no Chromium sem tela (`-- --registrar` grava docs/BENCHMARKS.md)
- `npm run bench:cena3d`: o jogo com a cena 2D contra o jogo com o mundo em 3D, na GPU do aparelho (`-- --capturas`
  grava as imagens em docs/capturas/cena-3d, D-221)
- `npm run relatorios -- arquivo.jsonl`: resumo dos relatórios do teste com pessoas (`?pesquisa=1`, docs/TESTES-HUMANOS.md)
- `npm run build:server`: servidor empacotado em `dist-server/main.mjs` (o Dockerfile usa este)
- `npm run build:android`: cliente do app Android (`--mode android`, sem PWA) e `cap sync`; `npm run android:apk`
  compila o APK de depuração (precisa do Android Studio). O CI gera o APK em `.github/workflows/android.yml` (marco 20)
  e, na main, publica a Release `android-vN` assinada com a chave fixa (`tools/android/criar-chave.sh`, marco 21)
- `npm run verificar`: typecheck + lint + testes + build (rode antes de abrir PR)
- `npm test`: unidade e simulação (Vitest); `npm run test:e2e`: smoke (Playwright)

## Regras que não se negociam

- **Núcleo puro**: `src/core` (e, depois, `world`, `entities`, `combat`) não usa DOM, Node nem rede.
  O `tsconfig.nucleo.json` garante isso; não adicione `lib` ou `types` a ele.
- **Comandos**: `simular()` só muda estado a partir de comandos; a interface emite intenções.
- **Tempo de gameplay em ticks**, nunca em relógio de parede.
- **Hostilidade só por `relacao()`**, nunca olhando o `tipo` da entidade (§2.5, aceite 7).
- **Regras de modo em dados**, consultadas por funções pequenas; nada de `if (modo === 'x')` (§2.13).
- **Números em `src/data/balance.json`**, não chutados no código.
- **Dano de quem tem ficha pelo poder base e pelos estilos** (marco 39, D-148): atributo não vira bônus fixo de dano;
  elemento de skill de classe vem da runa (`combat/runas.ts`, D-151).
- **Bônus do nível numa reta por classe** (D-246): o bônus fixo do golpe é `classes.json → bonusDoNivel` (`inicio` e os trechos
  `[desde, razao]`), lido por `poderBase(nivel, ctx, classeId)`; nada de curva única nem `poderPct`. Os mortos do Necromante
  ganham `necromancia.poderDaRetaPct`% dessa reta, e a vida das criaturas acompanha pelas faixas `reto` de
  `inimigos.crescimento`. Mudou uma reta, rode `npm run balancear` e meça os níveis altos.
- **Três classes contra hordas** (D-247): os números do Necromante que crescem com o nível são pares `[no começo, no fim]` em
  `balance.necromancia`, lidos só por `noNivelDoNecromante` (`combat/crescimento-necromante.ts`); a função do morto muda por
  `trocarFuncaoDoMorto`. O tiro da skill de classe do Arqueiro sai e depois `prepararFlecha` deixa a ponta na corda; o
  toque da Chuva é `ehToqueDaChuva`. A rotação do Druida é `quimerasSeguidas` (`druida/rotacao.ts`), lista trocada por inteiro e zerada
  com null. Mudou uma delas, meça com `npm run balancear:hordas`, não só em duelo.
- **Mira de precisão do Arqueiro** (D-251): segurar, mover a linha e soltar é `combat/mira-de-precisao.ts`; o que o tiro faz sai
  de `skills.json → precisao.forma` (`combat/tiros-de-precisao.ts`), nunca do id. Zere `miraPrecisao` com null. "Estoura no
  primeiro atingido" é o campo `estouro`. O X é `combat/linha-do-espelho.ts`: cada projétil se dobra uma vez só.
  D-253: a linha é conduzida pelo alvo, pelo direcional ou pelo mouse (`guiarMira`, `ui/guia-da-mira.ts`), e o direcional em
  uso ganha. O X nasce perto, entre ele e o alvo em combate ou no rumo do mouse fora dele (`lugarDoEspelho`); o véu é
  `cena3d/veu-do-espelho3d.ts`, sobre o arco de `render/arqueiro/espelho.ts` (`&espelho=1&giro=todos`). A recarga espera as
  pontas da corda (`combat/flechas.ts`): quem as tira passa por `largarPontas`, nunca apaga `flechasProntas` direto.
- **Dragões de Filo** (D-256): o corpo é uma pele só sobre um esqueleto (`render/vivos/filo/dragao/`); o que distingue cada um é
  dado em `vestes.ts`, nunca `if` por dragão. A altura que se vê é a de `balance.dragoes`, por `porteDoDragao`; mudou o modelo,
  acerte `alturaAtlas` e regere os atlas (`npx tsx tools/sprites/render.ts --so dragao_…`). Conferir em
  `?bench=mundo&chefes=dragao_fogo,dragao_gelo&nivel=1&vao=3`.
- **Tudo vira flecha** (D-251): o golpe da arma na mão do Arqueiro é o derivado `arremesso_<golpe>`, criado de
  `armas.json → arremesso`; pergunte por `golpeNasMaosDe`, nunca pela classe. Só armas de perto, cajados (aura, de ponta para o
  alvo, com a arma na mão) e tomos (flecha) mudam. Desenho em `render/arqueiro/`, um só para o 3D e o 2D; conferir em
  `?bench=mundo&classe=arqueiro&tiro=<skill>` (`&segura=1|2`, `&espelho=1`, `&armas=espada,cajado`).
- **Posturas do Guerreiro** (D-254): o efeito da postura tem fim; pergunte por `posturaAcesa(e, tick)`, nunca por
  `guerreiro.postura`, que só escolhe a versão da skill. Duração e recarga em `balance.ajustesClasses.guerreiro.posturas`. O
  visual é todo da cena 3D (`cena3d/guerreiro3d.ts` e `cena3d/guerreiro/`), feito da matéria de `materia.ts`; skill de
  classe nova ganha uma cena em `golpes3d.ts` e entra em `golpeDoGuerreiro`, para o Diretor não a desenhar de novo. Conferir em
  `?bench=mundo&classe=guerreiro&postura=2&aura=fogo&anda=1` (`&ira=1`, `&impulso=8`, `&golpe=redemoinho`, `&alvo=goblin&vida=30`).
- **O que voa tem corpo na cena 3D** (D-255): a skill que atira nasce na mão, verga e crava em `cena3d/voos3d.ts` (pasta `voo/`),
  com a forma tirada do nome, a matéria do elemento e o tamanho da entrega (`voo/feitios.ts`), nunca do id. Quem desenha cada
  fase é `desenhaNo3d` (`render/voo-no-3d.ts`), perguntado pelo Pixi e pelo 3D: estampa do atlas parada na mão ou deslizando não
  volta. Conferir em `?bench=mundo&classe=mago&ensaia=<skill>[,<skill>]` (`&perto=`, `&runa=`, `&alvo=`, `&anda=1`, `&ciclo=`).
- **Sem atributo de classe** (D-155): a classe cresce nos estilos (`estilos.json → melhorias`, `progression/dominio.ts`);
  não volte a pôr `dominio` em `Atributos`.
- **XP numa linha só** (D-235): o custo do nível e o XP da criatura saem de `progression/curva-xp.ts` e `balance.xp.curva`
  (em abates de um comum do nível), sem faixa que mude a regra num nível. O ritmo é do modo (`abatesPorNivel` na
  Campanha, `abatesPorNivelXp` em `modos/mundo.json`): leia a curva por `curvaDeXp(ctx)`. A diferença de
  nível fica só em `xpDeCriatura` (`progression/xp-antifarm.ts`). Mudou a curva, converta o XP guardado (`save/migracao-xp.ts`).
- **Relevo pelo desnível** (marco 42, D-176): quem anda, salta, voa ou atira consulta `world/relevo.ts`; não compare
  alturas soltas no código. Na tela, a altura do chão vem de `render/relevo-tela.ts`, e o `zIndex` usa o `z` da
  projeção, nunca o `y` erguido (marco 43, D-177).
- **Hora em dados** (marco 44, D-178): o que muda com a noite lê `modo.escuro` e `modo.noite` (postos pela sala do
  Mundo); o cliente usa `horaDoMundo(agoraDoMundo())`. Fora do Mundo os dois ficam ausentes e nada muda.
  D-242: a passagem é uma curva só (`hora.noite`); a tela, a visão (`visaoNoEscuro`) e as tochas leem o escuro em graus,
  nunca por um corte. A cena 3D não ganha nem perde luz do three depois de montada (nem por `visible`): isso recompila
  todos os materiais. Luz que apaga fica com intensidade zero (`render/cena3d/luzes-puladas.ts`).
- **Criaturas de Filo** (marco 45, D-182): traço, jeito de caçar e mecânica de chefe vêm de `inimigos.json`
  (`tracos`, `comportamento`, `chefe`) e rodam em `entities/criaturas/`; reação a terreno é `naFenda`, nunca `if` por
  criatura. Modelo novo de inimigo leva receita em `tools/sprites` (o atlas 3D); não há mais desenho 2D (D-216):
  quem não tem atlas vira a silhueta do arquétipo. Chefe novo segue o estilo de `render/vivos/filo/` (D-243): uma cor forte e
  própria, sem marrom nem tom apagado, e a origem do modelo no chão.
- **Elementos que ferem** (marco 48, D-193): a natureza da criatura (fraqueza, imunidade, reação) vem de
  `naturezas.json`, e o que cada elemento faz no golpe, de `combat/elementos-ferem.ts` com os números em
  `balance.elementosFerem`. Estado novo de dano por tempo passa por `escalarEstado` e pelo `fatorDoTique`.
- **Formas de lançamento em dados** (marco 49, D-194): a forma de uma skill é o campo `entrega` (`combat/entrega/`),
  nunca `if` por skill; a posição de um projétil com rota vem de `pontoEm`, a mesma no núcleo e na tela.
- **Fusão pela receita** (marco 50, D-196): o id `f__…` é a receita, e `definicaoDe` refaz a fusão por
  `combat/fusao/fundir.ts`; nada de fusão fixa em `skills.json` nem campo novo na bolsa para ela. Pares, assinaturas e
  materiais ficam em `alquimia.json`, o orçamento em `balance.alquimia` (guia em docs/ALQUIMIA.md). O nível de
  raridade (marco 52, D-198) também está no id (`__g2`, `__g1`); o visual dele lê `Habilidade.raridadeFusao`.
- **Mescla da fusão** (D-206): os elementos da fusão estão em `Habilidade.elementosFusao`; o vínculo usa
  `pontasDaSkill`/`registrarUsoDaSkill`, nunca só `h.elemento`. O visual da mistura são as ligas de `render/vfx/ligas.ts`
  (uma por par, feita à mão): a assinatura do núcleo é refeita na matéria e na rampa da liga (`ligas-materia.ts`, pela
  troca de `transmutacao.ts`), e a liga ainda desenha por cima.
- **Engaste no id** (marco 51, D-197): a peça engastada é `en_<materiais>__<peça>`, resolvida pelo `CatalogoDeItens`
  (`progression/engaste.ts`), com a fusão elemental `fu_` por dentro; nada de campo novo no item para engaste. A
  receita da forja é o item `receita_<id>` com o molde em `forja.json → moldes` (`progression/moldes.ts`).
- **Fonte do jogo pelo gerador** (D-205): títulos e números usam `var(--fonte-titulo)` (Runas de Filo); o `.otf` sai
  de `tools/fonte` (`npm run fonte`), nunca editado à mão, e a runa no texto vem de `caractereDaRuna` (`ui/runa-texto.ts`).
  A runa da dimensão é a do id dela (`render/runas-dimensoes.ts`), nunca a do `sotaque`; runa nova se monta com o traço
  de lâmina de `render/tracos-lamina.ts` (classe leva losango, dimensão leva a fenda) e pede `npm run fonte` (D-232).
  O nome do jogo mudou para Dungeons Dimensions, mas chaves de save, `applicationId` e `dungeons-arena` técnicos ficam.
- **Mundo contínuo pela posição** (marco 54, D-207): com `mundo.json → continuo`, o Mundo é uma sala só com o atlas
  (`mundo/atlas.ts`, `mundo/mundo-continuo.ts`); a região de alguém é a zona da posição (`zonaEm`), e PvP e loot leem
  `pvpEm`/`lootPctEm` (`modos/regras-por-zona.ts`), nunca a região da sala. A ficha guarda coordenadas locais da região;
  a sala converte (`paraOAtlas`). O que está longe de todo jogador dorme (`mundo/hibernacao.ts`); busca por perto usa
  `vizinhosDe` (`entities/vizinhanca.ts`), não a lista inteira. No cliente (marco 55, D-208), a fase do atlas nasce
  vazia e as regiões chegam do trabalhador (`plataforma/gerador-remoto.ts`) e são carimbadas por `mundo/atlas-carimbo.ts`
  (o mesmo do servidor, na ordem canônica); a cena desenha cada região no lugar dela (`ui/atlas-na-cena.ts`). Mapa,
  guia, lápide e Portal falam em coordenadas da área da zona (`ui/mundo-continuo-tela.ts` converte).
- **Andares no id do lugar** (marco 56, D-209): o andar n > 1 de uma masmorra é `masmorra:<id>:<n>`, uma sala por andar
  na mesma instância; quantos e quantas salas vêm de `mundo/andares.ts`, e as escadas (subir, descer, o grupo junto) de
  `mundo/escadas.ts`. Descoberta e aviso usam `idBaseDoLugar`; nada de campo novo na ficha para o andar.
  Marco 57 (D-210): o andar é contínuo, esboçado em `world/subsolo/` (caverna ou construção, pela profundidade em
  `balance.mundo.andares.tipos`); escadaria é dado (`world/escadaria.ts`) e troca quem pisa no fim, sem tecla; a
  entrada à vista sai de `mundo/entradas.ts`.
- **Formas e elos** (marco 58, D-212): skill de contato, campo próprio ou invocação com forma é levada pelo portador
  (`combat/entrega/portador.ts`); elo de forma lê `saiDe`/`pedeDe` da entrega (`combat/elos-forma.ts`), com os números
  em `balance.entrega.elos`, nunca o id da skill. Combo de ofício tem a ponta `@<núcleo>` (`casaPonta`).
- **Ultimates por par** (marco 59, D-214): a ultimate é da classe e do par de skills de classe (`ultimates.json`,
  `ultimateDoPar`), uma por par, sem família, fusão nem fio; o que toda ultimate de uma classe faz a mais é
  `ultimates.json → classes`. O rank vem do nível e a variação de cada estilo, das leituras dela. Espetáculo de no
  mínimo `balance.ultimate.duracaoMinMs` e `imuneMs` sem dano; o visual é o círculo e o roteiro de
  `render/vfx/ultimates/`. Os dados saem de `tools/ultimates/` (`node tools/ultimates/main.mjs .`).
  A fusão segue a mesma filosofia: uma parte conduz e a outra doa (`combat/fusao/doacoes.ts`), nunca a soma.
  Exceção: a classe sem par (o Druida, D-223) tem uma ultimate só, sem `par`, achada por `unicaDaClasse`.
- **Círculos do Alquimista** (marco 60, D-215): o círculo é dado da skill (`skills.json → circulo`) e roda em
  `combat/circulos/`; alimentar passa por `aoLancarNoCirculo` e pela fila `pendentes`, nunca por `if` de skill no
  golpe. O círculo como alvo vem do comando `selecionarAlvo.circulo`; os números ficam em `balance.circulosAlquimicos`.
- **Loot pelo filtro** (D-218): onde `modo.loot.filtro`, a coleta ao pisar passa por `entraNoFiltro`
  (`progression/filtro-loot.ts`) e o resto sai por `pegarLoot`; o NPC aliado é `ehNpcAliado` (`entities/npc-aliado.ts`),
  nunca o id da entidade, com os números em `balance.npcAliado`. Objeto visto só por alguns leva `soPara`.
- **Mundo em 3D** (D-221): no computador com GPU (preferência `cena3d`), o mundo é desenhado por
  `render/cena3d/cena-jogo3d.ts` embaixo do Pixi transparente: o chão, o cenário, as paredes, as fachadas, os telhados,
  as escadarias com peça, os enfeites com modelo, os personagens vivos (`vivos3d.ts`, pedidos pela camada das
  entidades no lugar do atlas) e a luz (as mesmas fontes de `apresentacao.luzes()`). A câmera 3D segue a do Pixi
  (`centroNoChao`); efeitos, telegrafia, rótulos, objetos e HUD continuam no Pixi. Peça nova que fica em pé no mundo
  entra nas duas cenas (a 2D segue de reserva: celular, sem GPU, editor) e a 2D pula o que a 3D desenha pela flag
  `mundo3d`; modelo 3D novo de cenário vai para `render/procedural/`. D-222: os monstros comuns entram como placas
  (`placas3d.ts`), a tinta e a transparência dos vivos por `Vivos3d.aparencia`, a água em `agua3d.ts`; a visão da party
  desenha o 3D por painel; no celular o 3D é a preferência `cena3dCelular` (desligada, com guarda de quadro).
- **Contorno do jogador coberto** (D-249): `cena3d/contorno3d.ts` marca no estêncil, com os materiais do próprio corpo, o que
  está à vista e pinta uma vez só o que algo cobre. Peça do corpo escreve profundidade; brilho e fumaça, não. O que o
  jogador veste em outro objeto da cena entra por `vestidas` (`artifice/tecnomagia3d.ts`), senão "cobre" o dono.
- **Montagem em fatias** (D-241): o corpo que chega se monta entre os quadros (`render/vivos/montagem-em-fatias.ts`). Veste
  nova e cara é gerador (`Etapas`), com um `yield` entre pintar uma tela e tecer cada superfície; o GLB vem de
  `modelos-glb.ts`, compartilhado, então material se troca por cópia, nunca no lugar.
- **Skin leve no jogo** (D-250): o detalhe do jogo é `paraOJogo()` (o retrato dos menus é o cheio). A veste de skin se monta dentro de
  `naDensidadeDoJogo` (`skin-pano.ts`), e o cabelo do jogo é folha contínua com os fios pintados (`render/vivos/cabeleira.ts`), nunca um tubo
  por mecha; rosto é uma superfície só, com os olhos e a boca pintados. `tests/unit/skins-no-jogo.test.ts` segura o peso.
- **Fila do preparo** (D-244): programa de vídeo de personagem se pede só a `cena3d/fila-de-programas.ts` (`pedir`,
  `aquecer`), nunca a `compile`/`compileAsync` direto com o jogo andando. Poucos por vez, em três pacotes (corpo, roupa,
  detalhes), o mais perto primeiro, e nada anda no meio de um travamento (`ritmo-do-quadro.ts`). Quem não tem corpo é um
  vulto (`vultos3d.ts`: viajante, alma do servo, sombra do chefe e da criatura), só na tela: regra e alvo não mudam. Fora da vista,
  `render/antecipar-corpo.ts`. Conferir em `?bench=mundo&chega=necromante,chefe,mago`.
- **Golpe de perto** (D-222): o tempo é de `render/quadros-personagem.ts` (`GOLPE_MIN_MS`, a pausa do acerto, a volta
  `volta` do perfil); a volta e a reação de quem apanha são clipes da biblioteca CC0 no `golpes-extras.glb`
  (`node tools/sprites/golpes-extras.mjs`, nunca regravar os modelos com eles); o rastro da lâmina é
  `cena3d/rastro-da-lamina.ts` e o arco no atlas, `render/arco-do-golpe.ts`. Alcance de regra que a tela mostra como
  anel mede pela posição do corpo (`px`/`py`), não pela célula; o que se desenha no chão usa `centroNoChao`.
- **Formas do Druida** (marco 61, D-223): o Aventureiro é o Druida (o id `aventureiro` fica). A forma é o estado
  `formaCorpo`/`formaDoador` da entidade, mudada só por `combat/druida/formas.ts`; o animal de uma skill, os golpes, os
  ajustes, o movimento por forma e o gigante vêm de `druida.json` (`conteudo.druida`), nunca `if` por animal. A ordem
  importa: o corpo conduz e o doador doa (`balance.ajustesClasses.aventureiro.druida`). Na tela, a chave do modelo é de
  `render/vivos/druida/modelo-da-forma.ts`, e a quimera se monta em `render/vivos/druida/` (conferir em `?bench=druida`).
  Guia em docs/DRUIDA.md. A skin Orango (D-248) é só tela: modelos `:orango` em `render/vivos/druida/orango/` e a cor dos
  golpes em `render/vfx/aura-do-orango.ts`. Conferir em `?bench=druida&orango` e `?bench=mundo&classe=aventureiro&formas=1`.
- **Manejo das skins** (D-252): a skin esconde a arma equipada, e o gesto do golpe conta qual ela é. A escolha é de
  `render/vivos/manejo/manejo.ts` (`PedidoVivo.manejo`, pela família da arma), quem dobra o corpo é `golpe-com-a-arma.ts`, e
  cada skin é só dados num arquivo dela, em `SKINS_VIVAS.<skin>.manejo`, nunca `if` por skin. Skin nova traz os oito manejos.
  Conferir em `?bench=mundo&classe=<classe>&skin=<skin>&armas=espada,arco,tomo,cajado`.
- **Sobrecarga do Mago** (marco 62, D-225): enche, toca e descarrega em `combat/sobrecarga.ts`, com os números em
  `balance.ajustesClasses.mago.encarnacao.sobrecarga`; a descarga é a skill interna `descarga_<elemento>`. O corpo
  tomado pelo elemento é o shader de `render/cena3d/transformacao3d.ts` (um padrão por elemento, a dupla divide o
  corpo), lido de `render/transformacao-elemental.ts`; zere `sobrecarga` com 0 e null, nunca apagando a chave.
- **Saída do Mundo** (D-231): a página que fecha avisa por `transporte-colyseus.ts` (a conexão e `POST /mundo/sair`);
  quem cai sai do mundo em `balance.mundo.corpoAusenteS` (`mundo/sala-de-saidas.ts`), com a sessão ainda reservada, e
  toda entrada encerra antes a sessão caída e só então lê a ficha. Os outros veem pelos eventos `desconectou` e
  `reconectou` (`render/movimento/desconexao.ts`). Ouro que entra na mochila respeita o teto por `guardarExcedente`.
- **Tecnomagia do Artífice** (marco 63, D-239): a classe é `tecnoartifice` (o id `artifice` é o estilo Provedor do
  Alquimista). O que cada construto, encaixe e máquina faz vem de `artifice.json` (`node tools/artifice/main.mjs .`, nunca
  à mão), nunca `if` por peça; os números, de `balance.ajustesClasses.tecnoartifice`. A peça e a máquina têm dono e
  portador (`combat/artifice/estado.ts`): dano e destroços leem o dono, mira e teclas o portador, e quem pode vestir é
  `relacao()` mais o grupo. Encaixe se deduz da posição, não se guarda. Zere `tecno` com null, nunca apagando a chave. Na
  tela, modelo novo passa pelo forno em passos (`render/cena3d/artifice/forno.ts`), nunca montado no quadro em que
  aparece, e a runa vem de `render/runas-tecnomagia.ts`. Guia em docs/ARTIFICE.md; conferir em `?bench=artifice` e
  `?bench=mundo&classe=tecnoartifice&par=canhao,braco` (`&artifices=N` põe outros lutando em volta).
- **Memória do cálculo** (D-257): os fogos perto vêm de `haFogoPerto` (`entities/luzes-do-lugar.ts`), a escadaria sob alguém de
  `escadariaSob`, e quem procura entidade por id usa `buscarEntidade`. Peça 3D que não anda entra por `parar`/`pararTudo`
  (`cena3d/parados.ts`; mudou de lugar, chame de novo). Barra e anel novos entram na chave de `sprites.ts`, senão não se
  redesenham. No meio do quadro, não leia `clientWidth` nem troque `ctx.font` à toa.
- **Modelos e atlas divididos** (D-258): exportou um GLB de personagem, rode `node tools/sprites/clipes-comuns.mjs` (os clipes ficam em
  `clipes-comuns.glb`, e clipe não se altera no lugar além de `noLugar`). O atlas que ninguém pede por 60 s é fechado: quem mostra um
  corpo do atlas pede o quadro (`AtlasDePersonagens.quadro`) a cada desenho, nunca guarda a `Texture`. Material translúcido
  de dois lados leva `forceSinglePass` ou vira dois materiais, senão o three confere o programa dele a cada quadro.
- **Duas interfaces de toque** (D-259): a em arco é a classe `toque-arco` no `body` mais `ui/hud-toque-arco.css`, trocada na hora
  por `aplicarInterfaceDeToque` (`ui/interface-toque.ts`). Os botões são os mesmos da clássica: nada se remonta, e nenhum seletor de lá
  pode alcançar a clássica. Botão novo do HUD no toque entra nas duas; menu no alto ganha a gravura por `medalhaoNoArco`. Conferir em
  `tests/e2e/celular.spec.ts`.
- **Skin esculpida** (D-260): o Herdeiro Carmesim sai de `tools/skins/herdeiro` (`npm run herdeiro`, com `-- --so <peça>` e `--medidas
  cheia|leve`); os `.bin` de `assets/modelos` nunca se editam à mão, e mudou uma peça, regere as duas medidas. O jogo só lê, veste e
  pinta (`render/vivos/herdeiro/`). Skin que precisa de arquivo pede por `preparar` em `SKINS_VIVAS`, antes da montagem.
- **Clone explícito** do estado (sem ida e volta por JSON); estado só com dados.
- TypeScript estrito, sem `any`, até 800 linhas por arquivo, sem globais, HTML sempre escapado.
- Textos de interface no dicionário `src/i18n/`.

## Convenções (§6.3)

- Código, commits e documentação em pt-BR.
- Documentos levam versão e data; cada alteração registra a versão.
- Alterações significativas no código levam comentário com a data.
- Um marco por branch (`marco-N-nome`) e por Pull Request; o CI precisa passar antes do merge.
