import { criarRodaHorda } from './roda-horda';
import type { QuadroCena } from './quadro-cena';
import { paginaDeItens } from './pagina-itens';
import { criarPreviaDeAlcance } from './previa-alcance';
import { barraDaPosse, invocacaoPossuida } from '../combat/posse';
import { custoIra, NOMES } from '../combat/guerreiro/estado';
import { emFrenesi, temFuria } from '../combat/furia';
import { criarCliquesDoMapa } from './cliques-do-mapa';
import { acaoMontaria } from './montaria-druida'; import { teclaDaAcao as nomeDaTecla } from './nome-tecla';
import { acaoTecnomagia, botaoDaObra, botaoDaTecnomagia, ligarAvisosDaTecnomagia } from './tecnomagia';
import { botaoDoMago } from './mago';
import { botaoDaFlecha } from './flechas';
import { criarPainelRetorta } from './painel-retorta';
import { painelTecnicas } from './tecnicas';
import { precarregarDescidas } from '../render/descidas-iso';
import { criarPaineisParty } from './party-paineis';
import { montarCena3dNoJogo } from './cena-3d-no-jogo';
import { agruparParty, enquadrarGrupoParty } from '../render/party-visao';
// Cena da campanha e da arena. Quem chama fornece o estado e recebe os comandos.
import { chaveRecarga, custoDaHabilidade, proximoHostil, recargaRestante } from '../combat/acao';
import type { Habilidade } from '../combat/habilidades';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { habilidadeDoAtor } from '../combat/perfil';
import { cargasProntas } from '../combat/cargas';
import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { SLOTS_BARRA, type Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { ligarPonteiro } from '../input/ponteiro';
import { comandoMover } from '../input/direcao';
import { ligarTeclado, type Teclado } from '../input/teclado';
import { atalhosDaClasse } from '../input/atalhos';
import { criarAlvoDeSuporte } from './alvo-suporte';
import { criarMovimentoToque } from './movimento-toque';
import { consumiveisComAtalho } from '../progression/inventario';
import { curvaDeXp } from '../progression/curva-xp';
import { detectarToque, mostrarDirecional, sinaisDoNavegador } from '../plataforma/dispositivo';
import { lerPreferencias, type Preferencias } from '../plataforma/preferencias';
import { sincronizarSkin as sincronizarSkinLocal } from './sincronizar-skin';
import { prepararSessaoDeTela } from '../plataforma/sessao-tela';
import { FontesOcultas } from '../render/fontes-ocultas';
import { Camera } from '../render/camera';
import { criarProjecao, longeDaVista } from '../render/projecao';
import { relevoDaFase } from '../render/relevo-tela';
import { definirCoresDosElementos } from '../render/adornos';
import { CamadaNumeros } from '../render/numeros';
import { armadilhaDoBestiario } from '../render/bestiario-chao';
import { CamadaFluxo } from '../render/fluxo'; import { donoHostil, modoDoCirculo, trocarAlvoComCirculos } from './escolha-de-circulo'; import { formaDaSkill } from './nome-da-forma';
import { CamadaObjetos } from '../render/objetos';
import { carregarTexturasDeIcones } from '../render/icones-textura';
import { CamadaPortas } from '../render/portas';
import { PreparoJogador } from '../render/vfx/preparo-jogador';
import { ConjuracoesGuia } from '../render/vivos/conjuracao-guia';
import { CamadaEntidades, prepararPersonagens } from '../render/sprites';
import { ArvoresNaCena } from '../render/arvores-iso';
import { FalhaAoCriarWebGL3d } from '../render/cena3d/palco3d';
import { contextoPerdido } from '../render/stage';
import { CamadaTelegrafia } from '../render/telegrafia';
import { descreverAfinidade, dicaDoClima } from './descrever-elemento';
import { temaDaFase } from '../combat/clima';
import { criarTerreno, type SoloDoTerreno } from '../render/terreno';
import { soloDaFase } from '../render/solo/solo-da-fase';
import { criarCenaDoMundo, type CenaDoMundo, type DesenhoDoAtlas } from './cena-mundo';
import { PintorDeDesenhos } from '../render/pintura';
import type { TemasDosPortais } from '../save/destinos';
import type { TexturasTileset } from '../render/tileset-textura';
import { velocidade } from '../world/movimento';
import { faixaSuperior, mostrarAviso, organizarTopoNoToque } from './aviso';
import { imagemAvulsaDoItem } from './icones';
import { carregarAtlasLoot } from './atlas-loot';
import { criarCabecalho } from './cabecalho';
import { criarBarraConsumiveis } from './consumiveis';
import { criarBotaoAutoAtaque } from './botao-auto-ataque';
import { criarBotaoUltimate } from './ultimate';
import { cargaDe, ultimateDe } from '../combat/carga-ultimate';
import { criarControles, type Controles } from './controles';
import { Diagnostico } from './diagnostico';
import { criarPainelDesempenho, type PainelDesempenho } from './painel-desempenho';
import { montarApresentacao } from './apresentacao';
import { fracaoMira } from '../combat/mira';
import { corDoNumeroDoEstado, ligarFeedback } from './feedback';
import { textoDoChefe } from './chefe-da-fase';
import { ligarFeedbackGrimorio } from './feedback-grimorio';
import { ligarCinematicaUltimate } from './cinematica-ultimate';
import { nuvemDoBuild } from '../plataforma/nuvem';
import type { AcaoDaPausa, OpcaoDificuldade } from './pausa';
import { criarLoja } from './loja';
import { mirarPocao } from './pocoes';
import { Mesas2d } from '../render/oficina/mundo2d';
import { criarMochila } from './mochila';
import { DadoD20 } from './dado';
import { criarGuiaDaMira } from './guia-da-mira';
import { botaoDoRetorno, controlesDeSkill, criarBarraHabilidades, seSegura } from './habilidades';
import { teclaRecusa } from '../progression/habilidades-classe';
import { criarSeletorBarra } from './seletor-barra';
import { Hud } from './hud';
import { identidadeDaClasse, invocacoesDoNecromante } from './barra-classe';
import { QuadroAlvo } from './quadro-alvo';
import { montarVisao, type ControleVisao } from './visao';
import { ObjetosPreRenderizados } from '../render/objetos-3d';
import { AtlasDePersonagens } from '../render/personagens-3d';
import { webglAcelerado } from '../render/vivos/acelerado';
import { prepararPalcoDaCena } from './palco-da-cena';
import { criarGolpeNoQuebravel } from './golpe-quebravel';
import { criarBotaoCentralizar } from './botao-centralizar';
import { aplicarInterfaceDeToque } from './interface-toque';
import type { EntradaDaCena } from './entrada-da-cena';
export interface OpcoesCena {
  somente2d?: boolean; // Recuperação local desta sala. Não altera as preferências.
  raiz: HTMLElement;
  entrada?: EntradaDaCena | null;
  ctx: ContextoSimulacao;
  idLocal: string;
  estado: () => EstadoJogo; // Estado atual a desenhar (a arena troca o objeto a cada reconciliação).
  retornoDosPontos?: () => import('../net/cliente').RetornoDosPontos;
  emitir: (cmd: Comando) => void;
  /** Botões extras no cabeçalho (ex.: "Menu" da campanha, que salva antes de sair). */
  acoesExtras?: HTMLElement[];
  /** 07/12/2026: o uso de itens que a tela trata (usosDoItem em ui/mochila.ts). */
  usosDoItem?: Readonly<Partial<Record<string, () => void>>>;
  jornada?: import('./atalhos-jornada').BotoesJornada;
  /** Marco 12: a pausa para a simulação (campanha) ou só abre o menu (arena). */
  pausaOJogo?: boolean;
  /** Ações extras no menu de pausa (ex.: "Salvar e sair"). */
  acoesDaPausa?: AcaoDaPausa[];
  /** Marco 15: quem pode trocar a dificuldade (campanha solo e anfitrião do grupo). */
  dificuldade?: OpcaoDificuldade;
  /** Marco 11A (D-066): o tileset do jogador já carregado (só nas aventuras do editor). */
  tileset?: TexturasTileset | null;
  /** Marco 26 (26/10/2026, D-112): o tema das fases para onde a saída e o retorno levam (null: portal neutro). */
  portais?: TemasDosPortais;
  /** Marco 18: registrar a primeira descoberta do servidor na nuvem (a arena e os testes desligam). */
  nuvemDescobertas?: boolean;
  partyMundo?: boolean;
  referenciasMapa?: import('./referencias-mapa').ReferenciasMapa | undefined;
  destinoMapa?: () => { x: number; y: number } | null;
  partyVisaoForcada?: boolean;
  visoesExternas?: () => readonly import('../mundo/avisos').VisaoExternaParty[];
  chamarCargueiro?: () => void;
  abrirAnuncios?: () => void; // Marco 38 (08/11/2026, D-142): os anúncios dos jogadores no mercado do Mundo.
  troca?: { desvio: { x: number; y: number } | null; teclas: () => readonly string[] } | null; // D-169: a vista e as teclas da cena de antes
  atlas?: DesenhoDoAtlas | null; // Marco 55 (D-208): o Mundo contínuo (o chão e o que fica em pé são de cada região)
  zoomInicial?: number; // 09/12/2026 (D-220): o zoom de partida (o bench compara a cena 2D e a 3D no mesmo zoom)
}
export type { QuadroCena } from './quadro-cena';
export interface Cena {
  bus: Barramento<EventosDaSimulacao>;
  hud: Hud;
  quadro: (q: QuadroCena) => void;
  pausado: () => boolean; // Marco 12: a simulação deve parar (campanha com a pausa aberta).
  quadroPermitido: (agoraMs: number) => boolean; // Marco 20: teto de fps escolhido nas Configurações (para o laço).
  contextoPerdido: () => boolean;
  /** Depois de parar o laço, sob o véu da escada. A entrada continua lendo as teclas. */
  liberar3d: () => void;
  desmontar: () => void; // Marco 15: tira a cena da página (troca de fase no cooperativo, sem recarregar a conexão).
  anotarSalvamento: (ms: number) => void; // Marco 26 (D-122): quanto durou o último salvamento (medidor e qualidade automática).
  mundo: CenaDoMundo; // Marco 41 (D-169): a troca de região (a vista, as teclas, o chão pronto) e a região vizinha além da borda.
  tocarObjeto: (id: string) => void;
  celulaDoCursor: () => Celula | null; // D-218: a célula sob o cursor (o nome do loot ao passar por cima)
  desempenho: PainelDesempenho | null; // 07/12/2026 (D-219): `?perf=1` mede o laço (a simulação) junto com a cena
}
// Entre Pixi, interface, WebGL e ícones o navegador precisa de uma nova tarefa para mostrar o progresso.
const proximaEtapa = () => new Promise<void>(resolve => setTimeout(resolve, 0));
/** Monta a cena. Retorna null se os gráficos não puderem iniciar (a mensagem já fica na tela). */
export async function montarCena(o: OpcoesCena): Promise<Cena | null> {
  const { ctx, ctx: { fase }, idLocal, emitir } = o;
  const sinais = sinaisDoNavegador();
  const toque = detectarToque(sinais);
  const direcional = mostrarDirecional(sinais);
  document.body.classList.toggle('toque', toque);
  const prefs: Preferencias = lerPreferencias();
  aplicarInterfaceDeToque(toque, prefs); // D-259
  const com3d = !o.somente2d && !o.tileset && webglAcelerado();
  let aparencia: Preferencias = prefs;
  let chaveDaBarra = '';
  const jogador = () => o.estado().entidades.find((e) => e.id === idLocal);
  const controlada = (j = jogador()) => j?.posseId ? invocacaoPossuida(o.estado(), j) ?? j : j;
  const sincronizarSkin = (p: Preferencias) => { sincronizarSkinLocal(jogador(), p, emitir); }; // 06/11/2026

  const inicio = await prepararPalcoDaCena(o, com3d);
  if (!inicio) return null;
  const { host, ui, palco, falha, marcaCena, marcarModais } = inicio;
  let entrada = inicio.entrada;
  if (com3d) await proximaEtapa();
  const encerrarSessaoDeTela = prepararSessaoDeTela(toque);
  // Marco 31 (31/10/2026, D-130): o jogo é só isométrico (a vista de cima fica para o editor e a galeria).
  const camera = new Camera(criarProjecao('iso', fase.largura, fase.altura, o.atlas?.alturaPx ?? relevoDaFase(fase)?.alturaPx ?? null), prefs.camera, toque); // Marco 43 (D-177): o relevo na projeção.
  if (o.zoomInicial) camera.zoom = o.zoomInicial; let visao: ControleVisao | null = null;
  const bus = new Barramento<EventosDaSimulacao>();
  let controles: Controles | null = null;
  const interagir = () => {
    cliques.cancelar();
    const eu = jogador();
    emitir((eu && (acaoMontaria(o.estado(), ctx, eu) ?? acaoTecnomagia(o.estado(), ctx, eu))) ?? { t: 'interagir' });
  };
  const ap = montarApresentacao({
    destinoMapa: o.destinoMapa,
    referenciasMapa: o.referenciasMapa,
    observador: o.partyVisaoForcada === true,
    ctx,
    palco,
    camera,
    ui,
    bus,
    estado: o.estado,
    idLocal,
    habilidades: (chave) => resolverHabilidade(ctx, chave),
    toque,
    interagir,
    direcional,
    pausaOJogo: o.pausaOJogo ?? false,
    aoAbrirPausa: () => { cliques.cancelar(); controleSkill.cancelar(); barra.soltar(); }, mundo3d: com3d,
    acoesDaPausa: o.acoesDaPausa ?? [],
    dificuldade: o.dificuldade,
    aviso: (texto) => {
      mostrarAviso(ui, texto);
    },
    aoMudarPreferencias: (p) => {
      camera.modo = p.camera;
      if (p.seguirAlvo !== aparencia.seguirAlvo) emitir({ t: 'seguirAlvo', ligado: p.seguirAlvo });
      sincronizarSkin(p);
      controles?.trocarTipo(p.controle);
      if (p.atalhos !== aparencia.atalhos) chaveDaBarra = '';
      aparencia = p; aplicarInterfaceDeToque(toque, p);
      teclado?.atualizar();
    },
  });
  // Marco 26 (D-113): nos modos com objetos, os enfeites que quebram saem do estado (render/objetos.ts), não do terreno.
  const quebraveis: ReadonlySet<string> = ctx.modo.objetosDeFase ? new Set(ctx.balance.quebraveis.tipos) : new Set();
  // Marco 31 (31/10/2026, D-130): o chão texturizado do tema (render/solo/), na resolução da qualidade de agora.
  // Os enfeites, os pilares e os objetos repintados (render/pintura.ts), com o cache de texturas da cena.
  const pintor = new PintorDeDesenhos(palco.app.renderer);
  // Ajuste de 31/10/2026 (D-130): os objetos pré-renderizados de modelos 3D CC0 (render/objetos-3d.ts).
  const modelos3d = new ObjetosPreRenderizados();
  // Marco 32 (31/10/2026, D-131): os personagens pré-renderizados (cada atlas carrega quando o modelo aparece).
  const personagens = o.tileset ? null : new AtlasDePersonagens();
  if (com3d) await proximaEtapa();
  const fontesOcultas = new FontesOcultas();
  let c3d: ReturnType<typeof montarCena3dNoJogo> | null;
  try {
    c3d = com3d ? montarCena3dNoJogo({ fontesOcultas, host, palco, camera, ctx, bus, atlas: o.atlas ?? null, escalaSolo: ap.qualidade().soloEscala, resolucao: ap.resolucao3d, reduzido: ap.movimentoReduzido, sombras: ap.qualidade().luz }) : null;
  } catch (erro) {
    if (!(erro instanceof FalhaAoCriarWebGL3d)) throw erro;
    pintor.destruir();
    modelos3d.destruir();
    personagens?.destruir();
    ap.encerrar();
    encerrarSessaoDeTela();
    palco.destruir();
    host.remove();
    ui.remove();
    return montarCena({ ...o, entrada: entrada ?? null, somente2d: true });
  }
  const faseDoChao = o.atlas?.faseVazia ?? fase;
  const solo: SoloDoTerreno | null = c3d || o.tileset ? null : soloDaFase(faseDoChao, temaDaFase(ctx), ctx.balance.visual, ap.qualidade().soloEscala, pintor);
  if (solo) await solo.texturas;
  if (personagens) {
    try { await prepararPersonagens(personagens, o.estado(), ctx, idLocal, c3d?.cena.vivos); }
    catch {
      falha('Não foi possível carregar a aparência do mundo. Recarregue para tentar novamente.');
      c3d?.destruir();
      palco.destruir();
      return null;
    }
  }
  const terreno = c3d ? null : criarTerreno(palco.terreno, faseDoChao, o.tileset ?? null, temaDaFase(ctx), quebraveis, solo);
  const projecao = () => camera.projecaoAtual;
  const sprites = new CamadaEntidades(palco.entidades, {
    idLocal, rotulos: palco.rotulos, personagens, guia: new ConjuracoesGuia(bus),
    arvores: new ArvoresNaCena(palco, !!c3d),
    vivos: c3d?.cena.vivos ?? null, placas: c3d?.cena.placas ?? null,
    projecao,
    reduzido: () => ap.movimentoReduzido(),
    runaDaClasse: () => aparencia.runaDaClasse,
    iconeMonstruario: () => aparencia.iconeMonstruario,
    corElemento: (el) => Number.parseInt((ctx.conteudo.elementos.get(el)?.cor ?? '#ffffff').slice(1), 16),
    ajuste: (e, agoraMs) => ap.ajusteVisual(e, agoraMs), desconexoes: ap.desconexoes,
    oculto: (x, y) => longeDaVista(vistaAtual, x, y) || (visao?.oculto(x, y) ?? false) || mundo.oculto(x, y) || !!c3d?.cena.oculto(x, y), // D-202; 12/12/2026: o telhado 3D
    // Marco 25 (D-103): o arco branco do Arqueiro com a mira cheia.
    armaBranca: (e, tick) => fracaoMira(ctx, e, tick) === 1,
  });
  // Marco 31 (D-130): a telegrafia acima do escuro (a área do golpe inimigo se lê mesmo fora da luz).
  const telegrafia = new CamadaTelegrafia(palco.marcas, palco.voo, projecao, () => aparencia.areaExata, ap.particulas, true, !!c3d);
  if (com3d) await proximaEtapa();
  const [atlasLoot] = await Promise.all([
    carregarAtlasLoot(palco.app.renderer),
    carregarTexturasDeIcones([...new Set([...ctx.conteudo.itens.values()].map(i => i.icone)), 'pergaminho'], 'item'),
    o.tileset ? null : modelos3d.carregar(),
    c3d ? null : precarregarDescidas(fase),
  ]);
  const objetos = new CamadaObjetos(
    palco.chao,
    (id) => ctx.conteudo.itens.get(id)?.raridade,
    ticksDe(ctx.balance.economia.bauCongelaMs),
    { camada: palco.entidades, projecao, particulas: ap.particulas, emCamera: (x, y) => camera.emCamera(x, y), portais3d: !!c3d, vivos: c3d?.cena.vivos ?? null, modeloDe: id => ctx.conteudo.presets.get(id)?.modelo },
    (id) => ctx.conteudo.itens.get(id)?.icone,
    temaDaFase(ctx)?.paleta ?? null,
    pintor,
    o.tileset ? null : modelos3d,
    ctx.balance.visual.ouroMontes, personagens,
    ref => [...ctx.conteudo.reinos.values()].flatMap(r => r.regioes).flatMap(r => r.estruturas).find(e => e.id === ref)?.nome,
    idLocal, (id) => { const i = ctx.conteudo.itens.get(id); return i ? imagemAvulsaDoItem(i) : undefined; },
    atlasLoot,
  );
  objetos.fragmentos.cena3d = c3d?.cena.destrocos;
  objetos.curvaXp = curvaDeXp(ctx);
  bus.on('quebrou', ev => { objetos.fragmentos.testemunhar(ev.objetoId, ev.tick, camera.emCamera(ev.x, ev.y)); });
  const fluxo = new CamadaFluxo(palco.chao, () => ap.particulas.limite > 0, () => ticksDe(ctx.balance.armadilhas.desarmeMs), () => ticksDe(ctx.balance.portas.esperaMs), { camada: palco.entidades, projecao }, (chave) => resolverHabilidade(ctx, chave), (dono) => donoHostil(o.estado(), ctx, jogador(), dono));
  bus.on('armadilhaDisparou', (ev) => {
    if (armadilhaDoBestiario(ev.habilidadeId)) return;
    if (ev.x !== undefined && ev.y !== undefined) fluxo.disparou(ev.x, ev.y, ev.tick);
  });
  const temaPorId = (id: string | null | undefined) => (id ? (ctx.conteudo.temas.get(id) ?? null) : null);
  const portas = new CamadaPortas(palco.chao, o.atlas?.faseVazia ?? fase, ticksDe(ctx.balance.portas.janelaPortaBossMs), {
    emPe: { camada: palco.entidades, projecao },
    idLocal, portais3d: c3d?.cena.portais ?? null,
    destinos: { saida: temaPorId(o.portais?.saida), retorno: temaPorId(o.portais?.retorno), aqui: temaDaFase(ctx) },
    particulas: ap.particulas,
    modelos: o.tileset ? null : modelos3d,
  });
  const numeros = new CamadaNumeros(palco.efeitos, ap.movimentoReduzido, projecao);
  visao = montarVisao({ fontesOcultas,
    palco,
    camera,
    fase: o.atlas?.faseVazia ?? fase,
    corParede: o.tileset?.corParede ?? temaDaFase(ctx)?.paleta.paredeTopo ?? null,
    ...(terreno && { terreno }),
    tema: temaDaFase(ctx),
    quebraveis,
    paredeIso: ctx.balance.visual.paredeIso, camuflagem: ctx.balance.mundo.noite.camuflagem,
    pintor: o.tileset ? null : pintor,
    modelos3d: o.tileset ? null : modelos3d,
    ...(solo && { pedraParede: solo.texturas.then((t) => t.get(solo.tema.parede) ?? null) }), mundo3d: !!c3d,
  });
  const isometrico = () => camera.projecaoAtual.visao === 'iso';
  const suporte = criarAlvoDeSuporte({ ctx, toque, estado: o.estado, jogador: controlada, cursor: sobreMapa => ponteiro.celulaDoCursor(sobreMapa), aoEscolher: (nome) => { hud.registrar(nome ? t('log.aliadoEscolhido', { nome }) : t('log.aliadoEsquecido')); } });
  const retorta = criarPainelRetorta(ui,ctx,suporte);
  const segura = (id: string) => seSegura(ctx, controlada(), id);
  const guiaDaMira = criarGuiaDaMira({ ctx, estado: o.estado, jogador, emitir, rumoDoMouse: ev => ponteiro.rumoDoMouse(ev) }); /* D-253 */ const controleSkill = controlesDeSkill(emitir, (id) => suporte.alvoPara(id) ?? golpeQuebravel.escudoSelecionado(), segura, guiaDaMira.fechar);
  const movToque = criarMovimentoToque({ ctx, estado: o.estado, jogador, emitir, teclas: !toque, cursor: sobreMapa => ponteiro.celulaDoCursor(sobreMapa), rumoDoMouse: ev => ponteiro.rumoDoMouse(ev), avisar: (texto) => { mostrarAviso(ui, texto, 1500); } });
  // Toque ou clique num hostil seleciona e trava o alvo (no travado, destrava: D-065); no chão, mira o frasco em preparo ou anda.
  const golpeQuebravel = criarGolpeNoQuebravel({ ctx, estado: o.estado, jogador: controlada, emitir });
  const miraPocao = mirarPocao(ui, jogador, emitir, ctx);
  const bloqueado = () => mochila.aberta() || loja.aberta() || ap.menuAberto() || seletor.aberto() || document.querySelector('dialog.modal[open]') !== null;
  const previaAlcance = criarPreviaDeAlcance(ui, palco.marcas, ctx, projecao, movToque, bloqueado);
  const cliques = criarCliquesDoMapa({
    referenciasMapa: o.referenciasMapa,
    ctx, estado: o.estado, jogador: controlada, emitir, camera, sprites, objetos, suporte, movToque, miraPocao, golpeQuebravel,
    abrir: ficha => { mochila.inspecionar(ficha); }, bloqueado,
  });
  // Ajuste de 15/10/2026 (D-065): Q / botão de alvo trocam para o hostil seguinte (e travam); T / segurar o botão trava ou destrava.
  const trocarAlvo = (sentido: 1 | -1, proximoManual = sentido === 1) => {
    cliques.cancelar();
    const local = controlada();
    if (!local) return;
    suporte.esquecer();
    const proximo = trocarAlvoComCirculos(o.estado(), ctx, local, sentido, ctx.balance.combate.raioTrocaAlvo, emitir) ? null : proximoHostil(o.estado(), ctx, local, local.alvoSelecionado, sentido, ctx.balance.combate.raioTrocaAlvo);
    if (proximo) emitir({ t: 'selecionarAlvo', alvo: proximo.id, ...(proximoManual && { proximo: true as const }) });
  };
  const travarAlvo = () => {
    cliques.cancelar();
    suporte.esquecer();
    const local = controlada();
    const atual = local?.alvoSelecionado ? o.estado().entidades.find((e) => e.id === local.alvoSelecionado && !e.morto) : undefined;
    if (local && atual) emitir({ t: 'selecionarAlvo', alvo: atual.id, travar: !local.alvoTravado });
    else trocarAlvo(1, false);
  };

  const dadosHabilidade = (id: string) => resolverHabilidade(ctx, id) ?? null;
  definirCoresDosElementos((el) => {
    const cor = ctx.conteudo.elementos.get(el as never)?.cor;
    return cor ? Number.parseInt(cor.slice(1), 16) : null;
  });
  const hud = new Hud(ui, (id) => o.estado().entidades.find((e) => e.id === id)?.nome ?? null, dadosHabilidade, { ctx, estado: o.estado });
  const atualizarTecnicas = painelTecnicas(ui, ctx, emitir, hud.estilo);
  const corDoElemento = (h: Habilidade) => (h.elemento ? (ctx.conteudo.elementos.get(h.elemento)?.cor ?? null) : null);
  // D-067: o seletor rápido põe uma habilidade ativa conhecida na tecla do botão (clique direito ou toque longo).
  const seletor = criarSeletorBarra(ui, ctx, (slot, id) => { mochila.equipar(slot,id); });
  const pedirTroca = (slot: number, ancora: HTMLElement) => {
    const j = jogador(); const bolsa = j?.bolsa;
    if (!j || j.posseId || !bolsa || slot < 0) return;
    const opcoes = bolsa.conhecidas
      .filter((c) => teclaRecusa(ctx, bolsa, slot, c.id) === null)
      .map((c) => habilidadeDoAtor(ctx, j, c.id))
      .filter((h): h is Habilidade => !!h && !h.passiva);
    seletor.abrir(slot, j, opcoes, ancora);
  };
  const barra = criarBarraHabilidades(controleSkill.usar, corDoElemento, ctx.modo.comandosDeRede.includes('equiparHabilidade') ? pedirTroca : undefined, segura);
  const atualizarItens = paginaDeItens(barra.elemento, ctx, emitir, () => { controleSkill.cancelar(); barra.soltar(); });
  const dado = new DadoD20();
  ui.append(dado.elemento);
  const quadroAlvo = new QuadroAlvo((alvo) => descreverAfinidade(ctx, alvo), cliques);
  faixaSuperior(ui).append(quadroAlvo.elemento);
  let habilidadesDaBarra: (Habilidade | null)[] = [];
  const preparo = new PreparoJogador(palco.app.renderer, ap.particulas, ctx);
  const sincronizarBarra = (j: Entidade) => {
    const bolsa = j.bolsa;
    // Marco 24 (25/10/2026, D-094): com bolsa, a barra é posicional (a tecla é o espaço, mesmo com vazios antes).
    const dono = j.invocacao && jogador();
    const ids = dono ? barraDaPosse(o.estado(), ctx, j, dono).slice(0, SLOTS_BARRA) : bolsa?.barra ?? j.habilidades;
    const habs = ids.map(id => id && (!bolsa || j.habilidades.includes(id)) ? habilidadeDoAtor(ctx, j, id) ?? null : null);
    const livre = bolsa?.barra.findIndex((id, slot) => id === null && bolsa.conhecidas.some((c) =>
      !bolsa.barra.includes(c.id) && teclaRecusa(ctx, bolsa, slot, c.id) === null)) ?? -1;
    const chave = `${habs.map((h) => h?.chave ?? '-').join('|')}/${livre}`;
    preparo.sincronizar(j, habs, chave, o.estado().tick);
    if (chave === chaveDaBarra) return;
    chaveDaBarra = chave;
    habilidadesDaBarra = habs;
    barra.definir(habs, livre);
  };
  let teclado: Teclado | null = null;
  const cancelarControles = () => { cliques.cancelar(); barra.soltar(); teclado?.soltarTudo(); movToque.cancelarHorda(); movToque.soltarCorda(); };
  const servicos = { ctx, jogador, estado: o.estado, ...(o.chamarCargueiro && { chamarCargueiro: o.chamarCargueiro }) };
  const mesas2d = c3d ? null : new Mesas2d(palco.entidades);
  const mochila = criarMochila({
    ...servicos, ui, toque, bus, emitir: miraPocao.emitir,
    qualidade: ap.qualidade, reduzido: ap.movimentoReduzido, ...(o.jornada && { jornada: o.jornada }),
    ...(o.retornoDosPontos && { retornoDosPontos: o.retornoDosPontos }),
    ...(o.usosDoItem && { usosDoItem: o.usosDoItem }),
    aoAbrir: () => {
      miraPocao.cancelar(); cancelarControles();
      emitir({ t: 'mover', dir: 'parado' });
    },
  });
  const roda = criarRodaHorda(hud.invocacoes, jogador, emitir, mochila.invocacoes, bloqueado);
  const loja = criarLoja({
    ...servicos, abrirForja: mochila.abrirForja,
    emitir, ...(o.abrirAnuncios ? { abrirAnuncios: o.abrirAnuncios } : {}),
    aoAbrir: () => {
      if (mochila.aberta()) mochila.alternar();
      cancelarControles();
    },
  });
  // D-067: poções e pergaminhos à direita, sem abrir a mochila.
  const consumiveis = criarBarraConsumiveis(ctx, miraPocao.emitir, toque);
  ui.append(consumiveis.elemento);
  // Marco 24 (D-094): a ultimate pelo botão (anel de carga) e pela tecla R; o alvo dela é o selecionado.
  const usarUltimate = () => {
    const alvo = jogador()?.alvoSelecionado;
    emitir(alvo ? { t: 'usarUltimate', alvo } : { t: 'usarUltimate' });
  };
  const botaoUltimate = criarBotaoUltimate(usarUltimate);
  const alternarBasico = () => {
    emitir({ t: 'autoAtaque', ligado: !(controlada()?.autoAtaque ?? true) });
  };
  const botaoBasico = toque ? null : criarBotaoAutoAtaque(alternarBasico); // D-205: o botão também no computador
  const usarAtalhoDeConsumivel = (n: number) => {
    const bolsa = jogador()?.bolsa;
    const entrada = bolsa ? consumiveisComAtalho(bolsa, ctx.conteudo.itens)[n] : undefined;
    if (entrada) miraPocao.emitir({ t: 'usarItem', invId: entrada.invId });
  };
  const centralizar = criarBotaoCentralizar({
    jetpack: () => jogador()?.movimentoClasse?.modo?.jetpack,
    alternarAltura: () => { emitir({ t: 'movimentoClasse', botao: 1, alternarAltura: true }); },
    aoCentralizar: () => { camera.recentralizar(); },
    aoDica: (texto) => {
      mostrarAviso(ui, texto, 1500);
    },
  });
  if (toque) {
    controles = criarControles({
      tipo: prefs.controle,
      direcional,
      aoLadoDoDirecional: centralizar.elemento,
      aoMudarDirecao: (rumo) => { cliques.cancelar(); movToque.rumo(rumo); emitir(comandoMover(rumo)); },
      principal: botaoUltimate.elemento,
      movimento: movToque.botoes,
      aoInteragir: interagir,
      aoTrocarAlvo: () => { trocarAlvo(1); }, // D-205: trocar de alvo não religa mais o básico desligado
      aoTravarAlvo: travarAlvo,
      aoPararAtaque: alternarBasico,
      isometrico,
    });
    controles.direita.append(barra.elemento);
    ui.append(controles.elemento);
  } else {
    // A barra se redesenha inteira; a ultimate fica ao lado dela, numa fila própria.
    const fila = document.createElement('div');
    fila.className = 'fila-barra';
    // 05/11/2026: o d20 entra na fila, à esquerda da barra (fixo na tela, a barra crescida o cobria).
    fila.append(dado.elemento, barra.elemento, botaoUltimate.elemento, ...(botaoBasico ? [botaoBasico.elemento] : []), movToque.botoes); // D-173
    ui.append(fila);
    centralizar.elemento.classList.add('flutuante');
    ui.append(centralizar.elemento);
  }
  const cabecalho = criarCabecalho({
    nomeFase: fase.nome,
    status: hud.status,
    acoesExtras: [mochila.botaoAtributos, mochila.botao, hud.botaoLog, ap.botaoPausa, ...(o.acoesExtras ?? [])],
  });
  ui.append(cabecalho);
  const desmontarTopo = toque ? organizarTopoNoToque(ui, cabecalho, consumiveis.elemento, dado.elemento) : null;
  const diag = Diagnostico.ativo() ? new Diagnostico() : null;
  const perf = criarPainelDesempenho(palco); // D-219: as fases de cada quadro (`?perf=1`)
  ui.append(...(diag ? [diag.elemento] : []), ...(perf ? [perf.elemento] : []));
  const inicial = jogador();
  if (inicial) sincronizarBarra(inicial);
  const repertorio = preparo.inicial;
  await Promise.all([preparo.carregar(), c3d?.cena.programasProntos]);
  if (c3d && inicial && repertorio) await c3d.cena.prepararCombate(ctx, inicial, o.estado().tick, repertorio);
  let retrato = innerHeight > innerWidth;
  if (toque && retrato) mostrarAviso(ui, t('aviso.girar'));

  let ultimoControle = idLocal;
  const ajustarVista = () => {
    const vista = { largura: palco.largura(), altura: palco.altura() };
    if (!toque) { camera.definirVista(vista); return; }
    aplicarInterfaceDeToque(toque, aparencia);
    retorta.posicionar(innerWidth > innerHeight ? faixaSuperior(ui) : ui);
    // Lê os mesmos recortes do HUD somente ao montar ou redimensionar. A chegada de um aviso não move a câmera.
    const css = getComputedStyle(document.documentElement);
    const px = (lado: string) => parseFloat(css.getPropertyValue('--seguro-' + lado)) || 0;
    camera.definirVista({ ...vista, seguro: { esq: px('esq'), dir: px('dir'), topo: px('topo'), base: px('base') } });
  };
  const reenquadrar = () => {
    ajustarVista();
    const j = controlada();
    camera.centralizar(j ? { x: j.x, y: j.y } : (fase.spawns[0] ?? { x: 1, y: 1 }));
  };
  reenquadrar();
  palco.aoRedimensionar(() => {
    reenquadrar();
    const agora = innerHeight > innerWidth;
    if (toque && agora && !retrato) mostrarAviso(ui, t('aviso.girar'));
    retrato = agora;
  });

  teclado = ligarTeclado({
    aoCentralizar: () => { centralizar.tocar(performance.now()); },
    aoMudarDirecao: (rumo) => { cliques.cancelar(); movToque.rumo(rumo); emitir(comandoMover(rumo)); },
    // 1–6: habilidades; 7–9 e 0: consumíveis na ordem da mochila (D-050, marco 24).
    aoAtalho: (indice) => {
      if (indice >= SLOTS_BARRA) {
        usarAtalhoDeConsumivel(indice - SLOTS_BARRA);
        return;
      }
      const h = habilidadesDaBarra[indice];
      return h ? controleSkill.usar(h.id) : undefined;
    },
    aoInteragir: interagir, aoAtacar: () => { const alvo = golpeQuebravel.escudoSelecionado(); emitir({ t: 'ataqueBasico', ...(alvo && { alvo }) }); },
    aoDispensar: mochila.invocacoes,
    ...(jogador()?.bolsa?.classeId === 'necromante' ? { aoComandarHorda: roda.teclado, aoOrdemHorda: movToque.ordemDireta } : {}),
    aoTrocarAlvo: trocarAlvo,
    aoTravarAlvo: travarAlvo,
    aoUltimate: usarUltimate,
    aoAlternarBasico: alternarBasico,
    // Marco 40 (D-164): o movimento da classe. D-187: as teclas de cada ação vêm das Configurações.
    aoMovimento: movToque.doTeclado,
    // `Esc` contextual (§2.15): com alvo, cancela a mira; sem alvo, pausa (ou abre o menu, na arena).
    aoCancelar: () => {
      if (movToque.cancelarHorda() || miraPocao.cancelar()) return;
      if (controleSkill.cancelar()) { barra.soltar(); return; }
      if (controlada()?.alvoSelecionado) emitir({ t: 'selecionarAlvo', alvo: null });
      else ap.abrirPausa();
    },
    isometrico,
    iniciais: o.troca?.teclas() ?? [],
    teclas: () => aparencia.teclasMovimento, atalhos: () => atalhosDaClasse(lerPreferencias().atalhos, jogador()?.bolsa?.classeId),
    menus: mochila.menus, aoMochila: mochila.alternar, aoPocoes: mochila.abrirPocoes,
    // Marco 30 (30/10/2026, D-129): qualquer diálogo modal aberto (os do Mundo: quadro, banco, mercado, troca, portal)
    // fica com o teclado; o Esc dele fecha o diálogo, não abre a pausa.
    bloqueado,
  });
  let posicaoVisual: { x: number; y: number } | null = null; let vistaAtual: readonly number[] = [];
  const ponteiro = ligarPonteiro(palco.canvas, {
    camera,
    sensibilidade: () => lerPreferencias().sensibilidadeZoom, cameraNoMouse: () => lerPreferencias().cameraNoMouse, cameraNaBorda: () => lerPreferencias().cameraNaBorda,
    aoIrPara: cliques.tocar, cancelarClique: cliques.cancelar,
    guiar: {
      posicaoNaTela: () => (posicaoVisual ? camera.paraTela(posicaoVisual.x, posicaoVisual.y) : null),
      aoMudarDirecao: (rumo) => {
        cliques.cancelar();
        emitir(comandoMover(rumo));
      },
      isometrico,
    },
  });
  palco.canvas.addEventListener('contextmenu', (ev) => { ev.preventDefault(); });
  const feedback = ligarFeedback({
    preferencias: () => aparencia,
    bus,
    nomeHabilidade: (id) => dadosHabilidade(id)?.nome ?? id,
    estado: o.estado,
    idLocal,
    numeros,
    hud,
    agora: () => performance.now(),
    itens: ctx.conteudo.itens,
    aviso: (texto) => { mostrarAviso(ui, texto); },
    nomeDaHabilidade: (id) => resolverHabilidade(ctx, id)?.nome ?? id,
    dado,
    opostoDe: (el) => ctx.conteudo.afinidades.elementos.get(el)?.oposto,
    corDoEstado: (tipo) => corDoNumeroDoEstado(ctx, tipo), textoDoChefe: () => textoDoChefe(o.estado(), ctx, 'log'),
  });
  // Marco 23 (D-092): o chip do tema e, ao entrar, o aviso do clima.
  const tema = temaDaFase(ctx);
  if (tema) {
    const dica = dicaDoClima(ctx);
    hud.mostrarTema(tema.nome, dica, tema.elemento);
    hud.registrar(dica ? t('log.temaClima', { nome: tema.nome, dica }) : t('log.tema', { nome: tema.nome }));
  }
  // Marco 18 (D-068 a D-070): combos, ressonâncias, missões, origens raras, forja e descobertas.
  ligarCinematicaUltimate(ui, bus, idLocal, (chave) => resolverHabilidade(ctx, chave));
  ligarAvisosDaTecnomagia({ bus, ctx, estado: o.estado, idLocal, registrar: (x) => { hud.registrar(x); }, aviso: (x) => { mostrarAviso(ui, x); }, tecla: () => (toque ? t('prompt.toque') : nomeDaTecla('interagir')) });
  ligarFeedbackGrimorio({
    bus,
    ctx,
    idLocal,
    hud,
    numeros,
    agora: () => performance.now(),
    posicao: (id) => o.estado().entidades.find((x) => x.id === id) ?? null,
    aviso: (texto) => {
      mostrarAviso(ui, texto);
    },
    nuvem: o.nuvemDescobertas === false ? null : nuvemDoBuild(),
  });
  let ultimoQuadroMs = performance.now(); const paineisParty = criarPaineisParty(host,palco,camera);
  let zoomAntesParty: number | null = null;
  let celulaCentralizada = false;
  const quadro = (q: QuadroCena) => {
    let marca = performance.now(); // D-219: começo da fase em curso (interface, depois efeitos, depois cenário)
    marcarModais();
    const estado = o.estado();
    const dtMs = q.agoraMs - ultimoQuadroMs;
    const dtS = Math.min(0.1, dtMs / 1000);
    ultimoQuadroMs = q.agoraMs;
    const corpo = jogador(), j = controlada(corpo);
    if (j && j.id !== ultimoControle) { ultimoControle = j.id; ui.classList.toggle('em-posse', j !== corpo); camera.recentralizar(); }
    retorta.atualizar(estado,j); movToque.atualizar();
    if (j) {
      // Na arena o jogador só existe depois do bemVindo: centraliza na primeira vez.
      if (!celulaCentralizada) {
        if (o.troca?.desvio) camera.centralizarComDesvio({ x: j.x, y: j.y }, o.troca.desvio); else camera.centralizar({ x: j.x, y: j.y });
        celulaCentralizada = true;
        // Marco 26 (D-121): a opção seguir alvo vai ao personagem assim que ele existe.
        if (j.seguirAlvo !== aparencia.seguirAlvo) emitir({ t: 'seguirAlvo', ligado: aparencia.seguirAlvo });
        sincronizarSkin(aparencia);
      }
      camera.seguirCelula({ x: j.x, y: j.y });
      posicaoVisual = q.posicao(j);
      camera.atualizar(dtS, q.focoDaCamera ?? posicaoVisual, velocidade(j.atributos.destreza, ctx.balance.movimento.velocidadeBaseMs, false, ctx.balance.movimento.velocidadeMaxMult), q.focoDaCamera ? null : j.escalada);
      sincronizarBarra(j);
      atualizarItens(j, estado.tick);
      barra.atualizar((h) => {
        const retorno = h.extraordinaria === 'retorno' && botaoDoRetorno(ctx, j, h.id, estado.tick);
        if (retorno) return retorno;
        const custo = custoDaHabilidade(ctx, j, h);
        return {
          recarga: h.recargaMs > 0 ? recargaRestante(estado, j.id, h.id) / ticksDe(h.recargaMs) : 0,
          semMana: j.mana < custo.custoMana, mana: custo.custoMana, economia: custo.desconto, maximo: custo.maximo,
          ...(h.cargas && { cargas: cargasProntas(estado, chaveRecarga(j.id, h.id), h) }),
          ...(retorta.botao(estado,j,h) ?? modoDoCirculo(estado, j, h)),
          ...formaDaSkill(ctx, j, h, estado.tick),
          ...botaoDaFlecha(j, h),
          ...(temFuria(j) && NOMES[h.id] && { dica: (NOMES[h.id]?.[j.guerreiro?.postura??0]??h.nome)+' · '+h.nome, postura:j.guerreiro?.postura??0, ...(emFrenesi(j,estado.tick) && { custoIra:custoIra(j.hp) }) }),
          ...botaoDoMago(estado, j, h), ...botaoDaTecnomagia(estado, ctx, j, h),
        };
      });
    }
    ponteiro.atualizar(q.agoraMs); cliques.atualizar(performance.now()); guiaDaMira.atualizar();
    golpeQuebravel.atualizar(performance.now());
    centralizar.marcar(camera.estaSolta);
    atualizarTecnicas(corpo, estado.tick);
    hud.atualizar(corpo, estado.tick, { ...identidadeDaClasse(ctx, corpo, estado.tick), invocacoes: invocacoesDoNecromante(estado, ctx, corpo) });
    feedback.conferirBasico();
    const alvo = j?.alvoSelecionado ? estado.entidades.find((e) => e.id === j.alvoSelecionado && e.arvore?.modo !== 'dormindo') : undefined;
    quadroAlvo.atualizar(j, alvo, estado.tick);
    controles?.marcarTrava(!!alvo && j?.alvoTravado === true);
    controles?.marcarBasico(j?.autoAtaque ?? true);
    botaoBasico?.marcar(j?.autoAtaque ?? true, aparencia.atalhos.alternarBasico);
    if (j) {
      const u = ultimateDe(ctx, j);
      const habilidade = u ? ctx.conteudo.definicoes.get(u.id)?.base : undefined;
      botaoUltimate.atualizar(cargaDe(j) / ctx.balance.ultimate.max, habilidade?.nome ?? u?.id ?? null, habilidade, botaoDaObra(estado, ctx, j));
    }
    dado.atualizar(q.agoraMs);
    mochila.atualizar();
    loja.atualizar();
    consumiveis.atualizar(corpo);
    if (q.rede) hud.mostrarRede(q.rede);
    marca = perf?.ate('interface', marca) ?? marca;
    ap.quadro(estado, q.agoraMs, dtMs, q.posicao);
    if (c3d) c3d.cena.vivos.perfilPreparo = ap.preparo3d(dtMs);
    const reduzido = ap.movimentoReduzido();
    portas.desenhar(estado, q.agoraMs, reduzido);
    const posicaoDosCorpos = ap.posicaoVisual(q.posicao);
    fluxo.desenhar(estado, idLocal, reduzido, posicaoDosCorpos);
    previaAlcance(j, posicaoVisual, estado.tick);
    telegrafia.desenhar(estado, ctx, j?.id ?? idLocal, q.alpha);
    numeros.atualizar(q.agoraMs);
    marca = perf?.ate('efeitos', marca) ?? marca;
    const aliados = o.partyMundo && (o.partyVisaoForcada || aparencia.visaoParty) && corpo?.grupo && j
      ? estado.entidades.filter(e => e.id === j.id || e.id !== idLocal && e.grupo === corpo.grupo && e.arquetipo === 'jogador') : [];
    o.atlas?.acompanharParty(aliados);
    const grupos = agruparParty(aliados, j?.id ?? idLocal);
    const desenharVista = (grupo?: Entidade[]) => {
      if (grupo) enquadrarGrupoParty(camera, grupo, palco.largura(), palco.altura(), zoomAntesParty ?? camera.zoom, q.posicao);
      ap.aplicarCamera(q.agoraMs);
      const vista = camera.retanguloVisivel(palco.altura()); vistaAtual = vista;
      fontesOcultas.atualizar(estado);
      terreno?.atualizarVisibilidade(...vista);
      mundo.desenhar(vista, j ? posicaoVisual : null, q.agoraMs, dtMs, reduzido);
      terreno?.animar(q.agoraMs, reduzido);
      visao.esmaecer(grupo?.[0] ? q.posicao(grupo[0]) : j ? posicaoVisual : null, grupo ? 10000 : dtMs);
      c3d?.cena.destrocos.iniciar();
      objetos.desenhar(estado, q.agoraMs, reduzido, vista, ctx.modo.vilasFechadas ? ctx.fase.refugios?.filter((r) => ctx.modo.vilasFechadas?.includes(r.regiao ?? '') ?? false) : undefined);
      mesas2d?.quadro(estado, projecao(), q.agoraMs, reduzido);
      sprites.desenhar(estado, ctx, posicaoDosCorpos, q.alpha, q.agoraMs, q.aoRemover);
      ap.combos.desenhar(estado, q.agoraMs, q.alpha, c3d?.cena.destrocos, ctx);
      const g0 = performance.now(); palco.renderizar();
      c3d?.quadro(estado, q.agoraMs, vista, grupo?.[0] ? { id: grupo[0].id, ...q.posicao(grupo[0]) } : j && posicaoVisual ? { id: j.id, ...posicaoVisual } : null, ap.luzes(), ap.escuro(), grupo ? undefined : retorta.mira); // D-221; 12/12/2026: cada painel da party
      perf?.gpu(performance.now() - g0);
    };
    if (grupos.length > 0) {
      zoomAntesParty ??= camera.zoom;
      const externas = o.visoesExternas?.() ?? [];
      paineisParty.ajustar(grupos.length+externas.length, grupos.length);
      paineisParty.externas(externas,grupos.length);
      terreno?.prepararVistas(grupos.map(grupo => {
        enquadrarGrupoParty(camera, grupo, palco.largura(), palco.altura(), zoomAntesParty ?? camera.zoom, q.posicao);
        return camera.retanguloVisivel(palco.altura());
      }));
      // Renderiza a câmera local por último: ponteiro e habilidades continuam referindo-se apenas a ela.
      for (let i = grupos.length-1; i >= 0; i--) {
        const g = grupos[i]; if (!g) continue;
        desenharVista(g); paineisParty.copiar(i,g.map(e=>e.nome).join(' · '), c3d?.cena.palco.canvas);
      }
    } else {
      terreno?.prepararVistas([]);
      paineisParty.limpar();
      if (zoomAntesParty !== null) { camera.zoom = zoomAntesParty; zoomAntesParty = null; }
      if (palco.largura() !== palco.doHost.largura || palco.altura() !== palco.doHost.altura) {
        palco.app.renderer.resize(palco.doHost.largura, palco.doHost.altura);
        palco.canvas.style.width = '100%'; palco.canvas.style.height = '100%';
        ajustarVista();
      }
      desenharVista();
    }
    if (entrada) {
      const classe = corpo?.classeId ?? corpo?.bolsa?.classeId;
      if (entrada.aposDesenho(classe, classe ? ctx.conteudo.classes.get(classe)?.nome : undefined, mundo.chaoPronto)) entrada = null;
    }
    perf?.fim(q.agoraMs, marca, () => ({ entidades: estado.entidades.length, jogadores: estado.entidades.filter((e) => e.arquetipo === 'jogador').length, lugar: `${fase.nome} @${Math.round((j?.x ?? 0) / 25) * 25},${Math.round((j?.y ?? 0) / 25) * 25}` }));
    diag?.quadro(q.agoraMs, () => {
      const p = j ? q.posicao(j) : { x: 0, y: 0 };
      return {
        tick: estado.tick,
        celula: { x: j?.x ?? 0, y: j?.y ?? 0 },
        // Marco 26 (D-104): a célula onde o movimento em curso termina (parado: a própria).
        destino: ((fim) => (fim ? { x: Math.round(fim.x), y: Math.round(fim.y) } : { x: j?.x ?? 0, y: j?.y ?? 0 }))(j?.caminho.at(-1) ?? j?.waypoints.at(-1)),
        tela: camera.paraTela(p.x, p.y),
        pos: { x: j?.px ?? 0, y: j?.py ?? 0 },
        grade: [camera.paraTela(j?.x ?? 0, j?.y ?? 0), camera.paraTela((j?.x ?? 0) + 1, j?.y ?? 0), camera.paraTela(j?.x ?? 0, (j?.y ?? 0) + 1)],
        entidades: estado.entidades.length,
        impactos: feedback.impactos(),
        hp: j?.hp ?? 0,
        nivel: j?.nivel ?? 0,
        equipados: j?.bolsa ? Object.values(j.bolsa.equipamento).filter((i) => i !== null).length : 0,
        dificuldade: estado.dificuldade,
        zoom: camera.zoom,
        ...(q.rede && { rede: q.rede }),
      };
    });
  };
  marcarModais();
  const mundo: CenaDoMundo = criarCenaDoMundo({ fontesOcultas, palco, camera, terreno, atlas: o.atlas ?? null, quebraveis, camuflagem: ctx.balance.mundo.noite.camuflagem, balance: ctx.balance, escalaSolo: () => ap.qualidade().soloEscala, pintor: o.tileset ? null : pintor, modelos3d: o.tileset ? null : modelos3d, jogador, teclas: () => teclado.mantidas(), mundo3d: !!c3d, avisoZoom: { ui, ctx, estado: o.estado, idLocal } });
  if (c3d) { const chao2d = mundo.chaoPronto; mundo.chaoPronto = () => chao2d() && c3d.cena.pronto(); } // D-221: a cena nova aparece com o chão 3D
  return {
    bus, hud, quadro, liberar3d: () => c3d?.destruir(),
    contextoPerdido: () => contextoPerdido(palco.app) || !!c3d?.cena.palco.gl.isContextLost(),
    pausado: ap.pausado, quadroPermitido: ap.quadroPermitido,
    anotarSalvamento: (ms: number) => { ap.anotarSalvamento(ms); perf?.anotar(`salvamento ${Math.round(ms)} ms`); },
    desempenho: perf,
    mundo, tocarObjeto: cliques.tocarObjeto, celulaDoCursor: () => ponteiro.celulaDoCursor(),
    desmontar: () => {
      preparo.destruir();
      ponteiro.desligar(); guiaDaMira.desligar();
      paineisParty.limpar(); perf?.desligar();
      roda.destruir(); mochila.destruir(); teclado.desligar(); barra.soltar(); suporte.destruir(); movToque.desligar();
      encerrarSessaoDeTela();
      desmontarTopo?.();
      hud.destruir(); visao.destruir(); mundo.destruir();
      terreno?.destruir();
      pintor.destruir();
      modelos3d.destruir();
      sprites.destruir();
      personagens?.destruir();
      c3d?.destruir();
      ap.encerrar();
      for (const d of document.querySelectorAll(`dialog.modal[data-cena="${marcaCena}"]`)) d.remove();
      palco.destruir();
      o.raiz.textContent = '';
    },
  };
}
