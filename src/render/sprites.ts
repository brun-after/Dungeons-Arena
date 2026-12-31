import { corposEmCena } from './vfx/deslizes'; import { CLASSE_DESCONEXAO } from './movimento/desconexao';
import { CorposDosGolens } from './corpos-golens';
import type { ArvoresNaCena } from './arvores-iso';
import { InspecaoDeCriaturas } from './inspecao-criaturas';
import { posicaoTracao } from '../combat/alquimista/tracao';
import { desenharCorpoElemental, posicaoDaTravessia } from './corpo-elemental';
import { desenhoDaTransformacao, transformacaoDe, type TransformacaoVisual } from './transformacao-elemental';
import { desenharAnelDaSobrecarga } from './anel-sobrecarga';
import { giganteAgora, modeloDaForma } from './vivos/druida/modelo-da-forma';
import { grauDe } from '../progression/graus';
import { tintaDaInvocacao } from './cores-necromancia';
import { cargaDoGoblin } from './npcs-mundo';
import { pintarInvocacao } from './tom-dos-mortos';
import { alfaDoCorpo, sumidoPara, topoDosRotulosEmVoo, type Acompanhante, type AjusteVisual } from './movimento-visual';
export type { Acompanhante, AjusteVisual } from './movimento-visual';
import { FormaEspectral } from './forma-espectral';
import { PosturasElementais } from './posturas-elementais';
import { desenharDestaqueProprio } from './destaque-proprio'; import { desenharPorteDoNivel, escalaDoNivel, grauDoNivel, tintaDoNivel } from './porte-nivel';
import { ehDragao, porteDoDragao } from '../world/porte-dragoes';
import { tipoEm } from '../world/fase';
import type { Elemento } from '../combat/elementos';
import { misturarCor } from './decoracao';
import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { efeitosAtivos } from '../combat/efeitos';
import { escalaDoGigante } from '../combat/druida/gigante';
import type { Arquetipo, Entidade } from '../entities/entidade';
import { relacao } from '../modos/relacao';
import type { Golpe } from './caminhada';
import { acaoDePerto, acaoFisica, elementoDaAcao, golpeDaAcao } from './golpe-visual';
import { ehBasico } from '../combat/basico';
import { cargaDaMira } from '../combat/mira-de-precisao';
import { emFrenesi } from '../combat/furia';
import { anguloDoControle, instanteDaRetorta, tickDoGesto, type InstanteDaRetorta } from './vivos/instante-retorta';
import { buracoNegro } from '../combat/alquimista/ultimates-tipos';
import { COR_FRENESI } from './materiais';
import { desenharArco, faseDoArco } from './arco-do-golpe';
import { msDe } from '../core/tempo';
import { runaDoElemento } from './runas-elementos';
import { CELULA_PX } from './camera-calculo';
import type { PontoVisual } from './interpolacao';
import { MODELO_JOGADOR } from './classes-jogaveis';
import { corDaLaminaTomada, poseGuerreiro, iraVisivel } from './guerreiro-visual';
import { centroDaCelula, type Projecao } from './projecao';
import { equipamento3d } from './adornos';
import { existeArma3d, existeAtlas, type AtlasDePersonagens } from './personagens-3d';
import { Figura3d } from './figura-3d';
import { chaveDaSkin, chaveDoChefe, type PalcoDosVivos } from './vivos/palco-vivo';
import { anteciparCorpo } from './antecipar-corpo';
import { pedidoVivo } from './vivos/pedido-vivo';
import { ArmasEmVoo } from './armas-em-voo';
import { textoIndicador, forcaDoIndicador, faseDe } from './indicador-entidade';
export { forcaDoIndicador } from './indicador-entidade';
import { faseDoSaque } from './vivos/saque-secundario';
import { armaPorBasico } from '../data/basicos-do-arsenal';
import { semAVolta, direcaoDoAngulo, duracaoVisualDoGolpe, estadoDoPersonagem, anguloDaMagia, magiaViva, peloGolpe, perfilDoAtlas, progressoDoGolpe, quadroDoEstado, sustentarGolpe } from './quadros-personagem';
import { anelDeVida, arcoNaElipse } from './anel-invocacao';
import { coresDasRunas, desenharRuna } from './runas';
import { mostrarAgradecimento } from './agradecimento';
import { corDaTocha } from '../mundo/magias-fogueira';
import { atualizarTochaPortada } from './tocha-portada';
import { atualizarMarcaDoChefe } from './marca-de-chefe';
import { temLuzPropria } from '../combat/luz-propria';
import type { PedidoDaPlaca } from './cena3d/placas3d';
import { investidaDoGolpe, recuoDoGolpeado } from './reacao-ao-golpe';
import type { Marcador } from './marcador';
export type { Marcador } from './marcador';
import { naMaquina, poseNaMaquina, TecnomagiaDosCorpos } from './tecnomagia-dos-corpos';

// Marco 31 (31/10/2026, D-130): a marca de equipe no chão fica discreta, em tons sóbrios (dourado para o próprio,
// cinza-azulado para o aliado, vermelho escuro para o hostil) em vez do anel saturado.
const COR_PROPRIO = 0xc9a24a;
const COR_ALIADO = 0x7f93a8;
const COR_HOSTIL = 0x9b2f2a;
const COR_NEUTRO = 0x7a7570;
const RAIO = CELULA_PX * 0.32;
const LARGURA_BARRA = CELULA_PX * 0.84;
const larguraDaBarra = (m: Marcador) => LARGURA_BARRA * (m.escala > 1 ? 1.3 : 1);
/** Marco 26 (D-116): o lado da runa da classe sobre a cabeça, em px de tela. */
const TAMANHO_RUNA = 18;
/** Altura do token: célula × 1,12 (§2.16). */
export const ALTURA_TOKEN = CELULA_PX * 1.12;
/** Andou há menos que isto: ainda conta como andando (absorve quadros sem avanço). */
const ANDANDO_MS = 120;
/** 12/12/2026: o rastro da lâmina sem elemento (o aço), e o vermelho do piscar de quem apanha. */
const COR_ACO = 0xe8ecf2;
const COR_FERIDA = 0xff5a4a;
/** Marco 25 (D-103): o pulso do arco branco do Arqueiro. */
const PULSO_ARMA_MS = 2000;

/** Cor da barra de HP por faixa (§2.15). */
export function corDoHp(fracao: number): number {
  if (fracao > 0.5) return 0x27ae60;
  if (fracao > 0.25) return 0xf39c12;
  return 0xe74c3c;
}

/**
 * Silhueta por arquétipo (§2.6): a ameaça se distingue pela forma, não só pela cor.
 * Perseguidor = triângulo; atirador = losango; controlador = hexágono; boss = círculo com coroa;
 * boneco = quadrado; jogador = círculo.
 */
export function desenharSilhueta(g: Graphics, arquetipo: Arquetipo, cor: number): Graphics {
  const contorno = { width: 2, color: 0x0d0b12 };
  const r = RAIO;
  switch (arquetipo) {
    case 'perseguidor':
      return g.poly([0, -r * 1.1, r, r * 0.8, -r, r * 0.8]).fill(cor).stroke(contorno);
    case 'atirador':
      return g.poly([0, -r * 1.1, r * 0.9, 0, 0, r * 1.1, -r * 0.9, 0]).fill(cor).stroke(contorno);
    case 'controlador': {
      const pontos: number[] = [];
      for (let i = 0; i < 6; i++) pontos.push(Math.cos((Math.PI / 3) * i) * r, Math.sin((Math.PI / 3) * i) * r);
      return g.poly(pontos).fill(cor).stroke(contorno);
    }
    case 'boss':
      g.circle(0, 0, r).fill(cor).stroke(contorno);
      return g.poly([-r * 0.6, -r * 0.7, -r * 0.35, -r * 1.25, 0, -r * 0.8, r * 0.35, -r * 1.25, r * 0.6, -r * 0.7]).fill(0xf1c40f).stroke(contorno);
    case 'boneco':
      return g.roundRect(-r, -r, r * 2, r * 2, 6).fill(cor).stroke(contorno);
    case 'jogador':
      return g.circle(0, 0, r).fill(cor).stroke(contorno);
  }
}

/** A mesma escolha para a preparação e o desenho evita baixar a folha 2D do ator 3D. */
export function modeloVivoDe(e: Entidade, modelo: string, tick: number): string {
  if (e.invocacao?.cargueiro) return 'cargueiro';
  if (e.bonecoAte) return modelo;
  const inv = e.invocacao;
  const chefe = inv?.generalOriginal && inv.presetOriginal ? chaveDoChefe(inv.presetOriginal)
    : e.arquetipo === 'boss' || inv?.necromancia === 'servo' || inv?.presetOriginal === 'servo_ossuario' ? chaveDoChefe(e.preset) : null;
  return chefe ?? modeloDaForma(e, tick) ?? chaveDaSkin(e.aparencia?.skin, modelo) ?? modelo;
}

/** Só criaturas que dependem de placas precisam do atlas na entrada. */
export function prepararPersonagens(
  personagens: AtlasDePersonagens, inicial: EstadoJogo, ctx: ContextoSimulacao, idLocal: string,
  vivos?: Pick<import('./cena3d/vivos3d').Vivos3d, 'suporta' | 'preparar'>,
): Promise<void> {
  const modelos: string[] = [], armas: string[] = [];
  for (const e of inicial.entidades) {
    if (e.arvore) continue;
    const modelo = e.invocacao?.modeloOriginal ?? ctx.conteudo.classes.get(e.classeId ?? e.bolsa?.classeId ?? '')?.modelo ?? ctx.conteudo.presets.get(e.preset)?.modelo;
    if (!modelo) continue;
    if (vivos) {
      const vivo = modeloVivoDe(e, modelo, inicial.tick);
      if (vivos.suporta(vivo)) {
        if (e.id === idLocal) vivos.preparar(vivo, e.bolsa?.classeId ?? e.classeId);
        continue;
      }
    }
    modelos.push(modelo);
    const eq = equipamento3d(modelo, e.aparencia, existeArma3d, existeAtlas);
    modelos.push(...(eq?.camadas.map(c => c.nome) ?? []));
    if (eq?.arma) armas.push(eq.arma.modelo);
    if (eq?.secundaria) armas.push(eq.secundaria.modelo);
  }
  return personagens.preparar(modelos, armas);
}

export interface OpcoesEntidades {
  guia?: import('./vivos/conjuracao-guia').ConjuracoesGuia;
  idLocal: string;
  arvores?: ArvoresNaCena;
  /** D-130. Barras, anéis e indicador acima do escuro ou na própria entidade (galeria e testes). */
  rotulos?: Container;
  projecao: () => Projecao;
  reduzido: () => boolean;
  /** Marco 23 (D-092): a cor de cada elemento (o inimigo afim fica tingido dela). */
  corElemento?: (e: Elemento) => number;
  /** Marco 25 (D-103): a arma fica branca (o arco do Arqueiro com a mira cheia)? */
  armaBranca?: (e: Entidade, tick: number) => boolean;
  /** Marco 24 (D-098): o ajuste do voo (o falcão); null para quem anda no chão. */
  ajuste?: (e: Entidade, agoraMs: number) => AjusteVisual | null;
  /** Marco 32 (D-131): os atlas dos personagens pré-renderizados (no isométrico). */
  personagens?: AtlasDePersonagens | null;
  /** Marco 37 (04/11/2026): os personagens 3D em tempo real (os jogadores), no lugar do atlas quando o modelo existe. */
  vivos?: PalcoDosVivos | null;
  /** 12/12/2026: os monstros comuns do atlas em placas na cena 3D (cena3d/placas3d.ts); sem ela, o Pixi os desenha. */
  placas?: { pedir: (id: string, p: PedidoDaPlaca) => boolean } | null;
  /** Marco 31 (D-130): quem está em (x, y) não aparece (dentro de uma casa fechada, para quem está fora). */
  oculto?: (x: number, y: number) => boolean;
  /** Marco 26 (28/10/2026, D-116): a runa da classe sobre a cabeça dos jogadores (preferência). */
  runaDaClasse?: () => boolean;
  iconeMonstruario?: () => boolean; desconexoes?: import('./movimento/desconexao').Desconexoes; // D-231: quem está saindo do Mundo
}

/** O meio da figura do atlas acima da âncora (px do atlas), em volta do qual o `gira` roda: o da cartola que voa. */
const MEIO_DO_GIRO_PX = 15;
/** 12/12/2026: os golpes de perto, que deixam o rastro da lâmina na cena 3D (cena3d/rastro-da-lamina.ts). */
const RASTRO_DE_PERTO: ReadonlySet<Golpe> = new Set(['corte', 'corte_pesado', 'contundente', 'contundente_leve', 'estocada', 'estocada_rapida', 'giro']);

/** O modelo da entidade (o atlas 3D ou o personagem vivo). 06/12/2026: sem o token 2D, quem não tem 3D é a silhueta. */
interface EscolhaDeFonte {
  modelo: string;
}

export class CamadaEntidades {
  private readonly golens = new CorposDosGolens();
  private readonly marcadores = new Map<string, Marcador>();
  private readonly armasEmVoo: ArmasEmVoo;
  private readonly inspecao: InspecaoDeCriaturas;
  private readonly tecnomagia: TecnomagiaDosCorpos; // Marco 63 (D-239)

  constructor(private readonly camada: Container, private readonly o: OpcoesEntidades) {
    this.armasEmVoo = new ArmasEmVoo(camada);
    this.inspecao = new InspecaoDeCriaturas(o.rotulos ?? camada);
    this.tecnomagia = new TecnomagiaDosCorpos(o);
  }

  inspecionar(p: PontoVisual) { return this.inspecao.inspecionar(p); }
  npcEm(p: PontoVisual) { return this.inspecao.npcEm(p); }

  private criar(e: Entidade, cor: number): Marcador {
    const raiz = new Container({ label: e.id });
    const escala = e.arquetipo === 'boss' ? 1.35 : 1;
    const chao = new Graphics();
    const aneis = new Graphics();
    const silhueta = desenharSilhueta(new Graphics(), e.arquetipo, cor);
    const seta = new Graphics().poly([RAIO * 0.35, -RAIO * 0.45, RAIO * 1.05, 0, RAIO * 0.35, RAIO * 0.45]).fill(0xece8f4);
    const barras = new Graphics();
    const indicador = new Text({
      text: '',
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 20, fontWeight: '800', fill: 0xf1c40f, stroke: { color: 0x000000, width: 4 } },
    });
    indicador.anchor.set(0.5, 1);
    silhueta.scale.set(escala);
    seta.scale.set(escala);
    const corpo = new Container({ label: `${e.id}:corpo` });
    corpo.addChild(silhueta, seta);
    raiz.addChild(chao, corpo);
    const sobre = new Container({ label: `${e.id}:rotulos` });
    sobre.addChild(aneis, barras, indicador);
    if (this.o.rotulos) this.o.rotulos.addChild(sobre);
    else raiz.addChild(sobre);
    const runa = e.arquetipo === 'jogador' && !e.invocacao ? new Graphics() : null;
    if (runa) raiz.addChild(runa);
    this.camada.addChild(raiz);
    return {
      raiz, corpo, formaEspectral: new FormaEspectral(corpo), posturas: new PosturasElementais(corpo, raiz), sobre, chao, silhueta, seta, figura3d: null, acomp3d: null, vivo: null, dono3d: null, morteDesdeMs: -1, barras, aneis, indicador, runa, runaDesenhada: '', barrasDesenhadas: '', aneisDesenhados: '', cor,
      angulo: 0, sentido: 1, ultimoX: e.px, ultimoY: e.py, visualX: Number.NaN, visualY: Number.NaN,
      andandoAteMs: 0, acaoId: null, ataqueDesdeMs: -Infinity, lancada: null, anguloAcao: 0, golpe: null, chaveGolpe: '', golpes: 0, conjuraMs: 0, fisico: false, preparoAcao: null, puxada: 0, brilho: 0, corRastro: COR_ACO, dePerto: false, arco: null, runaGolpe: null, escala, escalaAtlas: escala, topo: -RAIO * escala, achatamento: 1, chaoDesenhado: '',
    };
  }

  private fonteDe(e: Entidade, ctx: ContextoSimulacao, trocado?: string): EscolhaDeFonte | null {
    if (e.bonecoAte) return { modelo:ctx.conteudo.presets.get('boneco')?.modelo ?? 'generico' };
    const astral = e.movimentoClasse?.modo?.astral;
    if (astral && !this.o.vivos?.aparencia && this.o.personagens?.existe('forma_' + astral)) return { modelo: 'forma_' + astral };
    if (e.formaPocao && this.o.personagens?.existe('forma_' + e.formaPocao.animal)) return { modelo: 'forma_' + e.formaPocao.animal };
    const classe = ctx.conteudo.classes.get(e.classeId ?? e.bolsa?.classeId ?? '')?.modelo;
    const modeloDaInvocacao = e.invocacao?.materiaDoLivro === 'terra' ? 'colosso_de_geodo' : e.invocacao?.modeloOriginal;
    const nome = trocado ?? (e.id.startsWith('encontro-') ? classe : undefined) ?? modeloDaInvocacao ?? ctx.conteudo.presets.get(e.preset)?.modelo ?? (e.arquetipo === 'jogador' ? (classe ?? MODELO_JOGADOR) : '');
    // Marco 61 (12/12/2026, D-223): o Druida em forma animal tem o atlas da forma (a reserva sem o 3D); a quimera
    // e o gigante ficam no atlas humano quando não há o 3D.
    if (nome === 'aventureiro' && e.formaCorpo && (!e.formaDoador || e.formaCorpo === 'revoada') && this.o.personagens?.existe(`forma_${e.formaCorpo}`)) return { modelo: `forma_${e.formaCorpo}` };
    return nome ? { modelo: nome } : null;
  }

  /** A posição interpola os ticks da campanha e dos remotos. Na arena o jogador local usa predição. */
  desenhar(
    estado: EstadoJogo,
    ctx: ContextoSimulacao,
    posicao: (e: Entidade) => PontoVisual,
    alpha: number,
    agoraMs: number,
    aoRemover?: (id: string) => void,
  ): void {
    this.o.personagens?.passar(agoraMs);
    const local = estado.entidades.find((e) => e.id === this.o.idLocal);
    const controle = local?.posseId ? estado.entidades.find(e => e.id === local.posseId) : local;
    const vistos = new Set<string>(), arvores = new Set<string>();
    const tickVisual = estado.tick + alpha;
    const travessias = estado.fases?.filter(f => f.pulso && f.pulso.chegada > tickVisual);
    const proj = this.o.projecao();
    const iso = proj.visao === 'iso';
    const reduzido = this.o.reduzido();
    const runas = this.o.runaDaClasse?.() ?? true;
    const coresRunas = runas ? coresDasRunas(estado.entidades) : null;
    this.inspecao.iniciar(this.o.iconeMonstruario?.() ?? false);
    for (const original of corposEmCena(estado, this.marcadores, this.o.desconexoes, agoraMs)) {
      if (original.invocacao?.golem) continue; // O encanto já desenha o corpo e a aura.
      const e: Entidade = original.bonecoAte ? { ...original, arquetipo:'boneco', preset:'boneco', aparencia:null } : original;
      if (e.arvore && !e.bonecoAte) {
        arvores.add(e.id);
        this.o.arvores?.desenhar(e, e.arvore, ctx, { local, posicao, proj, agoraMs, tickVisual, reduzido, oculto: this.o.oculto, inspecao: this.inspecao });
        continue;
      }
      vistos.add(e.id);
      let m = this.marcadores.get(e.id);
      if (!m) {
        const r = local ? relacao(local, e, ctx.modo) : 'neutro';
        const cor = r === 'proprio' ? COR_PROPRIO : r === 'aliado' ? COR_ALIADO : r === 'hostil' ? COR_HOSTIL : COR_NEUTRO;
        m = this.criar(e, cor);
        this.marcadores.set(e.id, m);
      }
      if (m.anterior && m.anterior.arquetipo !== e.arquetipo) desenharSilhueta(m.silhueta.clear(),e.arquetipo,m.cor);
      m.anterior = e;
      const inv = e.bonecoAte ? null : e.invocacao;
      const preset = inv?.presetOriginal ?? e.preset;
      const nivel = inv?.nivelOriginal ?? e.nivel;
      const porte = ehDragao(preset) ? porteDoDragao(nivel, ctx.balance) : null;
      const chefe = e.arquetipo === 'boss' || inv?.generalOriginal;
      const general = chefe && ctx.conteudo.presets.get(preset)?.general;
      const porteBase = general ? (preset === 'slime' ? 2.6 : 1.85) : chefe ? 1.35 : 1;
      const escala = porte ? porte.anel : porteBase * escalaDoNivel(inv?.presetOriginal ? { tipo: 'inimigo', preset, nivel, invocacao: null } : e);
      m.escalaAtlas=(porte?.escala??escala)*(giganteAgora(e, estado.tick) ? escalaDoGigante(ctx, e) : 1); // 13/12/2026: pelo nível
      if(m.escala!==escala){m.escala=escala;m.chaoDesenhado='';m.silhueta.scale.set(escala);m.seta.scale.set(escala);}
      const dx = e.px - m.ultimoX;
      const dy = e.py - m.ultimoY;
      if (dx * dx + dy * dy > 1e-6) m.angulo = Math.atan2(dy, dx);
      if (e.acao && (e.acao.alvoX !== e.px || e.acao.alvoY !== e.py)) {
        m.anguloAcao = m.angulo = Math.atan2(e.acao.alvoY - e.py, e.acao.alvoX - e.px);
      }
      // 26/12/2026 (D-251): segurando a mira, o Arqueiro olha pela linha e puxa a corda, mesmo andando para outro lado.
      const mira = e.acao || e.morto ? null : e.miraPrecisao ?? null;
      if (mira) m.anguloAcao = m.angulo = Math.atan2(mira.rumoY, mira.rumoX);
      m.ultimoX = e.px;
      m.ultimoY = e.py;

      // O ataque sai no lançamento: a ação em curso some (ou troca) e o empurrão começa.
      const acaoAtual = e.acao?.acaoId ?? null;
      if (m.acaoId !== null && acaoAtual !== m.acaoId) [m.ataqueDesdeMs, m.lancada] = [agoraMs, { acaoId: m.acaoId, emMs: agoraMs, angulo: m.anguloAcao, secundaria: !!m.maoSecundaria }];
      if (acaoAtual !== null && acaoAtual !== m.acaoId) m.golpes++;
      m.acaoId = acaoAtual;
      // 21/11/2026 (D-194): a mão segue estendida, virada para o alvo (mesmo andando para outro lado), enquanto a magia
      // lançada vive (quadros-personagem.ts).
      const viva = acaoAtual === null && !!m.lancada && !e.morto && !m.fisico && magiaViva(e, estado, m.lancada.acaoId, agoraMs - m.lancada.emMs);
      if (m.lancada) [m.lancada.viva, m.ataqueDesdeMs, m.angulo] = [viva, sustentarGolpe(m.ataqueDesdeMs, agoraMs, m.conjuraMs >= 150, viva), viva ? anguloDaMagia(e, estado, m.lancada.angulo) : m.angulo];

      const voo = !e.morto ? travessias?.find(f => f.atorId === e.id) : undefined;
      const ajuste = this.o.ajuste?.(e, agoraMs) ?? null;
      if (ajuste?.sela && !e.acao) m.angulo = ajuste.sela.angulo;
      const p = voo ? posicaoDaTravessia(voo, tickVisual) : ajuste?.sela?.posicao ?? ajuste?.travessia ?? posicaoTracao(e,tickVisual) ?? posicao(e);
      // Marco 26 (25/10/2026, D-108): o primeiro quadro só guarda a posição (com NaN, nunca contava como andando).
      if (Number.isNaN(m.visualX) || Math.abs(p.x - m.visualX) > 0.001 || Math.abs(p.y - m.visualY) > 0.001) {
        if (!Number.isNaN(m.visualX)) m.andandoAteMs = ajuste?.deslize ? 0 : agoraMs + ANDANDO_MS;
        m.visualX = p.x;
        m.visualY = p.y;
      }
      // 12/12/2026: só no desenho, o recuo de quem apanhou e a investida de quem golpeia de perto (reacao-ao-golpe.ts).
      const recuo = ajuste?.golpeado ? recuoDoGolpeado(ajuste.golpeado, agoraMs) : null;
      const avanco = e.morto ? 0 : investidaDoGolpe(m.golpe, e.acao ? m.preparoAcao : null, e.acao ? null : agoraMs - m.ataqueDesdeMs, m.conjuraMs);
      const [ox, oy] = [(recuo?.x ?? 0) + Math.cos(m.anguloAcao) * avanco, (recuo?.y ?? 0) + Math.sin(m.anguloAcao) * avanco];
      m.brilho = recuo?.brilho ?? 0;
      const c = centroDaCelula(p.x + ox, p.y + oy);
      const pt = proj.projetar(c.x, c.y);
      m.raiz.position.set(pt.x, pt.y);
      m.raiz.zIndex = pt.z + (ajuste?.zMais ?? 0);
      const frente = proj.projetar(c.x + Math.cos(m.angulo), c.y + Math.sin(m.angulo)); // o olhar na tela
      const [dtx, dty] = [frente.x - pt.x, frente.y - pt.y];
      const norma = Math.hypot(dtx, dty) || 1;
      if (Math.abs(dtx) > 0.01) m.sentido = dtx > 0 ? 1 : -1;
      m.raiz.alpha = (e.quedaPortal ? Math.max(0,Math.min(1,(e.quedaPortal.fim-estado.tick)/140)) : 1) * alfaDoCorpo(e, estado.tick) * (ajuste?.alfa ?? 1) * (ajuste?.travessia?.alfa ?? 1);
      m.raiz.visible = e.id === this.o.idLocal || (!sumidoPara(e, local, estado.tick, ctx.modo) && !(this.o.oculto?.(p.x, p.y) ?? false));
      if (this.o.rotulos) {
        m.sobre.position.set(pt.x, pt.y);
        m.sobre.alpha = m.raiz.alpha;
        m.sobre.visible = m.raiz.visible;
      }

      const andando = agoraMs < m.andandoAteMs && !e.morto && !ajuste?.deslize && !ajuste?.sela && !naMaquina(e);
      const escolha = this.fonteDe(e, ctx, ajuste?.modelo);
      if (!m.raiz.visible && escolha && this.o.vivos) anteciparCorpo(this.o.vivos, e, () => modeloVivoDe(e, escolha.modelo, estado.tick), local, m.escalaAtlas); // D-244
      // Marco 24 (D-098): o golpe da arma (ou o giro) da ação em curso, e quanto da conjuração já passou.
      if (e.acao) m.maoSecundaria = e.acao.maoSecundaria ?? (!!e.aparencia?.secundaria && e.aparencia.secundaria !== e.aparencia.arma && armaPorBasico.get(e.acao.habilidadeId)?.id === e.aparencia.secundaria);
      const chave = e.acao?.chave ?? mira?.habilidadeId;
      if (chave && escolha && m.chaveGolpe !== chave) {
        m.habilidadeGolpe = e.acao?.habilidadeId ?? chave;
        m.golpe = golpeDaAcao(ctx, e, chave, escolha.modelo);
        m.chaveGolpe = chave;
        m.fisico = acaoFisica(ctx, chave);
        const el = elementoDaAcao(ctx, e, chave);
        m.runaGolpe = runaDoElemento(el, el && this.o.corElemento ? this.o.corElemento(el) : null);
        // Guarda a cor natural. O Frenesi pode começar ou acabar entre dois golpes de mesma chave.
        m.corRastro = el && this.o.corElemento ? this.o.corElemento(el) : COR_ACO;
        m.dePerto = acaoDePerto(ctx, chave);
      }
      const conjura = e.acao ? e.acao.lancamentoTick - e.acao.inicioTick : 0;
      // A corda fica puxada enquanto ele mira, e o tiro parte de onde ela estava.
      if (mira) m.puxada = 0.3 + 0.65 * cargaDaMira(mira, tickVisual);
      else if (!e.acao?.tiro) m.puxada = 0;
      const daAcao = e.acao ? (conjura > 0 ? Math.min(1, Math.max(0, (tickVisual - e.acao.inicioTick) / conjura)) : 1) : null;
      const preparoAcao = mira ? m.puxada : daAcao === null ? null : m.puxada + (1 - m.puxada) * daAcao;
      const preparo = m.golpe ? preparoAcao : null;
      const ritual = e.ritualAcampamentoTick === undefined ? Infinity : msDe(tickVisual - e.ritualAcampamentoTick);
      m.preparoAcao = preparoAcao ?? (ritual >= 0 && ritual < 850 ? ritual / 850 : null);
      if (mira) m.conjuraMs = msDe(mira.cargaTicks);
      else if (e.acao && !m.puxada) m.conjuraMs = msDe(conjura);
      const corpoVisivel = m.raiz.visible && this.desenharCorpo(m, e, escolha, ctx, { // D-202: escondido (longe ou dentro de casa), sem corpo
        iso, reduzido, agoraMs, andando, preparo, ajuste, tick: estado.tick,
        instanteRetorta: this.o.vivos?.aparencia || (e.retorta?.gesto && !e.acao)
          ? instanteDaRetorta(ctx, e, estado, agoraMs, reduzido, preparoAcao, tickDoGesto(m,e,tickVisual)) : undefined,
        angulo: Math.atan2(dty, dtx), x: p.x + ox, y: p.y + oy,
      });
      this.tecnomagia.desenhar(m, e, ctx, { x: p.x + ox, y: p.y + oy }, ajuste?.alturaPx ?? 0, tickVisual, agoraMs);
      m.formaEspectral.atualizar(e, tickVisual, pt, agoraMs, reduzido);
      m.posturas.atualizar(e.morto ? [] : e.efeitos, tickVisual, m.topo, andando, reduzido, agoraMs);
      if (ajuste?.travessia?.classe === CLASSE_DESCONEXAO && m.raiz.visible) this.o.vivos?.desfazer?.(ajuste.travessia, m.escalaAtlas);
      desenharCorpoElemental(m, voo, ctx, proj, c, pt);
      this.acompanhar(m, voo ? null : ajuste?.acompanhante ?? null, pt, proj, iso, agoraMs);
      atualizarTochaPortada(m.raiz, !e.morto && temLuzPropria(e), { x: dtx / norma, y: dty / norma }, m.topo, agoraMs, reduzido, corDaTocha(e)); // Marco 43 (D-177)
      // 15/11/2026 (D-179): os mortos do Necromante jogador ficam todos no mesmo vermelho (render/tom-dos-mortos.ts).
      const tintaInv = tintaDaInvocacao(e, estado, ctx.conteudo.presets.get(e.preset)?.tinta);
      if (e.invocacao?.cargueiro) cargaDoGoblin(m, iso, m.angulo, !!m.vivo?.visible);
      pintarInvocacao([m.figura3d?.raiz, m.vivo, m.silhueta], tintaInv, e.preset === 'esqueleto_do_ossuario', ajuste?.pedra === true);
      // 12/12/2026: na cena 3D o sprite do vivo é vazio; a tinta (a dos mortos, a da pedra, a da afinidade) e a
      // transparência (o furtivo, o escuro) vão para o ator (cena3d/vivos3d.ts).
      if (m.vivo?.visible && this.o.vivos?.aparencia) {
        const af = e.afinidade && this.o.corElemento && !e.preset.startsWith('dragao_') ? misturarCor(0xffffff, this.o.corElemento(e.afinidade.elemento), e.afinidade.extrema ? 0.6 : 0.42) : 0xffffff;
        this.o.vivos.aparencia(e.id, { tinta: ajuste?.pedra ? 0x9a9a9a : tintaInv ?? af, alfa: m.raiz.alpha, transformacao: desenhoDaTransformacao(ctx, e, tickVisual) }); // D-225
      }
      this.desenharChao(m, iso);

      const indicador = textoIndicador(e, estado.tick);
      if (m.indicador.text !== indicador) m.indicador.text = indicador;
      m.indicador.alpha = forcaDoIndicador(e, estado.tick);
      m.indicador.position.set(0, m.topo - 16);
      if (e.obrigadoAteTick || m.agradecimento) mostrarAgradecimento(m, !e.morto && (e.obrigadoAteTick ?? 0) > estado.tick);
      const anelVida = anelDeVida(e, estado);
      // 27/12/2026 (D-257): quem não aparece (o escuro, dentro de casa) não refaz os anéis nem as barras.
      const aVista = m.raiz.visible && m.raiz.alpha > 0;
      if (aVista) this.desenharAneis(m, e, estado, !!local?.movimentoClasse?.marcasTravessia?.some(a => a.alvoId === e.id && a.ateTick > estado.tick), controle === e, controle?.alvoSelecionado === e.id ? (controle.alvoTravado ? 'travado' : 'auto') : null, anelVida, transformacaoDe(ctx, e, tickVisual)); // D-225: o anel da sobrecarga
      // 01/11/2026: ondulações identificam o nado; a sombra de chão desaparece.
      const nadando = !e.morto && !ajuste?.alturaPx && tipoEm(ctx.fase, e.x, e.y) === 'agua'; // no ar, sem ondas
      m.chao.visible = !nadando;
      if (nadando && aVista) {
        m.aneisDesenhados = '';
        const pulso = reduzido ? 0.5 : (agoraMs % 1200) / 1200;
        const r = RAIO * m.escala * (1 + pulso);
        m.aneis.ellipse(0, 0, r, r * m.achatamento).stroke({ width: 2, color: 0xb7ebf4, alpha: 0.7 * (1 - pulso) });
      }
      if (aVista) this.desenharBarras(m, e, tickVisual, e.id === this.o.idLocal, anelVida === null);
      if (corpoVisivel) this.inspecao.registrar(estado, ctx, local, m, e, larguraDaBarra(m), RAIO * m.escala);
      if (m.runa) this.desenharRunaDe(m, e, coresRunas?.get(e.id) ?? null); atualizarMarcaDoChefe(m.sobre, m.topo, m.achatamento, m.escala, e, ctx, agoraMs, reduzido); // D-211 o destaque do chefe
    }

    this.o.guia?.fimDoQuadro(vistos);
    this.inspecao.terminar();
    for (const [id, m] of this.marcadores) {
      if (vistos.has(id)) continue;
      this.o.desconexoes?.lembrar(id, m, agoraMs);
      m.formaEspectral.destruir();
      m.posturas.destruir();
      m.sobre.destroy({ children: true });
      m.raiz.destroy({ children: true });
      this.marcadores.delete(id);
      aoRemover?.(id);
    }
    this.o.arvores?.removerAusentes(arvores, aoRemover);
    this.golens.desenhar(estado,this.camada,proj,reduzido,this.o.vivos,this.o.personagens,this.o.oculto);
    this.o.vivos?.desenhar(estado, agoraMs);
    this.armasEmVoo.desenhar(estado, ctx, alpha, agoraMs, proj, this.o.personagens ?? null, id => this.marcadores.get(id)?.dono3d ?? null, !!this.o.vivos);
  }

  private desenharCorpo(
    m: Marcador,
    e: Entidade,
    escolha: EscolhaDeFonte | null,
    ctx: ContextoSimulacao,
    q: PontoVisual & {
      instanteRetorta: InstanteDaRetorta | undefined;
      iso: boolean;
      reduzido: boolean;
      agoraMs: number;
      andando: boolean;
      angulo: number;
      preparo: number | null;
      ajuste: AjusteVisual | null;
      tick: number;
    },
  ): boolean {
    // A silhueta cobre modelos ausentes. Durante o carregamento do atlas ainda não há corpo clicável.
    const desenhado = !!escolha && this.corpo3d(m, e, escolha, ctx, q);
    const carregando = !desenhado && !!escolha && q.iso && !!this.o.personagens?.carregando(escolha.modelo);
    m.silhueta.visible = !desenhado && !carregando;
    m.seta.visible = m.silhueta.visible && e.arquetipo !== 'boneco';
    m.seta.rotation = q.angulo;
    if (!desenhado) m.topo = -RAIO * m.escala;
    return !carregando;
  }

  /** No isométrico monta a pose equipada do modelo vivo ou do atlas (false: não há o que mostrar). */
  private corpo3d(
    m: Marcador,
    e: Entidade,
    escolha: EscolhaDeFonte,
    ctx: ContextoSimulacao,
    q: { instanteRetorta: InstanteDaRetorta | undefined; iso: boolean; agoraMs: number; andando: boolean; reduzido: boolean; preparo: number | null; ajuste: AjusteVisual | null; tick: number; x: number; y: number; angulo: number },
  ): boolean {
    const atlas = this.o.personagens;
    if (e.morto) {
      if (m.morteDesdeMs < 0) m.morteDesdeMs = q.agoraMs;
    } else m.morteDesdeMs = -1;
    const esconder = () => {
      if (m.figura3d) m.figura3d.raiz.visible = false;
      if (m.vivo) m.vivo.visible = false;
      return false;
    };
    // A arma na mão vale também de cima (o projétil das armas de arremesso tem a forma dela).
    const equipamento = equipamento3d(escolha.modelo, e.aparencia, existeArma3d, existeAtlas);
    m.dono3d = { modelo: escolha.modelo, arma: equipamento?.arma ?? null, secundaria:equipamento?.secundaria ?? null, acaoSecundaria:m.lancada?.secundaria ? m.lancada.acaoId : undefined };
    if (!q.iso) return esconder();
    const ataqueMs = q.agoraMs - m.ataqueDesdeMs;
    const comPreparo = m.conjuraMs >= 150;
    const canal = e.criatura?.canal;
    const preparando = !!canal || (m.preparoAcao !== null && m.preparoAcao < 1) || !!m.lancada?.viva; // D-194: a magia viva conjura
    const estadoBase = estadoDoPersonagem({ morto: e.morto, golpeando: false, conjurando: preparando && !q.instanteRetorta?.ultimate?.arremesso, andando: q.andando, golpe: m.golpe, fisico: m.fisico, movimento: q.ajuste?.estado ?? poseNaMaquina(e) });
    const modeloVivo = modeloVivoDe(e, escolha.modelo, q.tick);
    const emVivo = !!this.o.vivos?.suporta(modeloVivo);
    // 12/12/2026: o corpo vivo tem a volta do autor depois do golpe; o atlas só o clipe do golpe (volta mais curta).
    const doAtlas = perfilDoAtlas(peloGolpe(estadoBase) ? estadoBase : estadoDoPersonagem({ morto: false, golpeando: true, conjurando: false, andando: false, golpe: m.golpe }), escolha.modelo);
    const perfil = emVivo ? doAtlas : semAVolta(doAtlas);
    // No arremesso de Éter o corpo já completou o gesto antes de o vidro quebrar.
    const golpeando = !preparando && ataqueMs < duracaoVisualDoGolpe(perfil, comPreparo)
      && !(m.habilidadeGolpe && buracoNegro(m.habilidadeGolpe));
    const estado = golpeando ? estadoDoPersonagem({ morto: e.morto, golpeando: true, conjurando: false, andando: q.andando, golpe: m.golpe, movimento: q.ajuste?.estado ?? poseNaMaquina(e) }) : estadoBase;
    const ciclo = q.reduzido && estado !== 'morte' && !peloGolpe(estado) ? 0 : q.agoraMs + faseDe(e.id) * 1000;
    const tempo = estado === 'morte' ? q.agoraMs - m.morteDesdeMs : estado === 'voar' ? (q.ajuste?.desdeMs ?? 0) : ciclo;
    const fracao = peloGolpe(estado)
      ? progressoDoGolpe(perfil, m.preparoAcao, golpeando ? ataqueMs : null, comPreparo, m.conjuraMs)
      : canal ? Math.max(0, Math.min(1, (q.tick - canal.inicio) / (canal.fim - canal.inicio)))
      : estado === 'conjurar' || estado === 'andarConjurar' ? (m.preparoAcao ?? 0) : 0;
    const habilidade = m.habilidadeGolpe;
    const esquerda = !!m.maoSecundaria;
    const golpe = { preparo: golpeando ? null : m.preparoAcao, desdeMs: golpeando ? ataqueMs : null, comPreparo, variacao: m.golpes, habilidade, esquerda, conjuraMs: m.conjuraMs };
    const golpeado = q.ajuste?.golpeado ? { desdeMs: q.agoraMs - q.ajuste.golpeado.desdeMs, forte: q.ajuste.golpeado.forte, variacao: q.ajuste.golpeado.variacao } : undefined;
    const ira = !e.morto && m.raiz.visible && (emFrenesi(e, q.tick) || iraVisivel(e,q.tick));
    const movimento = e.morto ? undefined : e.movimentoClasse?.modo;
    const orientacao = anguloDoControle(m.angulo,q.instanteRetorta);
    const vivo = emVivo && this.o.vivos
      ? this.o.vivos.pedir({ ...pedidoVivo(e.id, modeloVivo, e.aparencia, equipamento, estado, tempo, fracao, orientacao, golpe), golpeado, retorta: e.retorta,
        ...(modeloVivo === 'skin:mago-guia' && { guia: this.o.guia?.quadro(e, ctx, q.tick), movimentoGuia: { x: m.visualX, y: m.visualY } }),
        ...(poseGuerreiro(e,q.tick) && { posturaGuerreiro: e.guerreiro?.postura ?? 0 }),
        instanteRetorta: q.instanteRetorta, deslize: q.ajuste?.deslize, quique: q.ajuste?.quique,
      }, { x: q.x, y: q.y, escala: m.escalaAtlas * (q.ajuste?.escala ?? 1), alturaPx: e.quedaPortal ? -80*Math.max(0,1-(e.quedaPortal.fim-q.tick)/180) : q.ajuste?.alturaPx ?? 0, brilho: m.brilho,
        travessia: q.ajuste?.travessia, jogador: e.arquetipo === 'jogador', druida: (e.bolsa?.classeId ?? e.classeId) === 'aventureiro',
        ...(e.sono && { deitarMs: msDe(q.tick-e.sono.inicio) }), ...(e.invocacao?.necromancia && { almaMs: msDe(q.tick - e.invocacao.criadoTick) }),
        astral: movimento?.astral, impulso: movimento?.impulso, impulsoMs: q.ajuste?.desdeMs ?? 0,
        marcial: poseGuerreiro(e, q.tick),
        ira: ira ? { basico: !!habilidade && ehBasico(e, habilidade), reduzido: q.reduzido } : undefined,
        rastro: m.golpe && RASTRO_DE_PERTO.has(m.golpe) ? (ira ? COR_FRENESI : corDaLaminaTomada(e, q.tick, this.o.corElemento) ?? m.corRastro) : null }) // D-221: a cena 3D põe no lugar
      : null;
    if (vivo) {
      if (!m.vivo) {
        m.vivo = new Sprite();
        m.corpo.addChildAt(m.vivo, m.corpo.getChildIndex(m.silhueta));
      }
      m.vivo.texture = vivo.textura;
      m.vivo.anchor.set(vivo.ancoraX, vivo.ancoraY);
      m.vivo.scale.set(vivo.escala * m.escalaAtlas * (q.ajuste?.escala ?? 1));
      m.vivo.position.y = -(q.ajuste?.alturaPx ?? 0);
      m.vivo.visible = true;
      if (m.figura3d) m.figura3d.raiz.visible = false;
      m.topo = topoDosRotulosEmVoo(e, -vivo.topo * m.escalaAtlas * 1.02, -m.vivo.position.y, !!q.ajuste?.travessia);
      // Na cena 3D (textura vazia) a lâmina deixa o rastro dela; no atlas do palco vivo, o arco.
      if (vivo.textura !== Texture.EMPTY) this.arcoDoGolpe(m, e, q, golpeando ? ataqueMs : null);
      else m.arco?.clear();
      return true;
    }
    if (m.vivo) m.vivo.visible = false;
    // Não iniciar a transferência de uma folha inteira enquanto o GLB chega.
    // O jogador já tem corpo provisório na cena 3D. Um GLB que falhou ainda pode usar o atlas.
    if (emVivo && this.o.vivos?.carregando?.(modeloVivo)) return esconder();
    if (!atlas || !atlas.existe(escolha.modelo)) return esconder();
    const gesto = !q.ajuste?.estado && q.instanteRetorta?.controle;
    const pose = gesto ? (q.andando ? 'andarConjurar' : 'conjurar') : estado;
    const n = atlas.quadrosDe(escolha.modelo, pose);
    const indice = gesto && !q.reduzido && !q.andando
      ? Math.floor((n-1)*(gesto.tipo === 'atrair' ? 1-gesto.progresso : gesto.progresso))
      : quadroDoEstado(pose, n, tempo, fracao, modeloVivo);
    if (!m.figura3d) {
      m.figura3d = new Figura3d();
      m.corpo.addChildAt(m.figura3d.raiz, m.corpo.getChildIndex(m.silhueta));
    }
    const medidas = atlas.medidas(escolha.modelo);
    // Marco 23 (D-092): o inimigo afim leva a cor do elemento, como no personagem vivo.
    // Dragões mantêm as escamas negras mesmo quando o tema atribui afinidade.
    const af = e.preset.startsWith('dragao_') ? undefined : e.afinidade;
    const tintaBase = tintaDoNivel(e, q.ajuste?.tinta != null ? misturarCor(0xffffff, q.ajuste.tinta, 0.75) : af && this.o.corElemento ? misturarCor(0xffffff, this.o.corElemento(af.elemento), af.extrema ? 0.6 : 0.42) : 0xffffff);
    const tinta = m.brilho > 0 ? misturarCor(tintaBase, COR_FERIDA, 0.7 * m.brilho) : tintaBase; // 12/12/2026: o piscar de quem apanha
    const branca = !e.morto && (this.o.armaBranca?.(e, q.tick) ?? false);
    const pulso = q.reduzido ? 0.5 : 0.5 + 0.5 * Math.sin((2 * Math.PI * q.agoraMs) / PULSO_ARMA_MS);
    const pronto =
      !!medidas &&
      m.figura3d.atualizar(atlas, {
        modelo: escolha.modelo,
        estado: pose,
        direcao: direcaoDoAngulo(orientacao),
        indice,
        escala: medidas.escala * m.escalaAtlas * (q.ajuste?.escala ?? 1),
        alturaPx: q.ajuste?.alturaPx ?? 0,
        tinta,
        equipamento,
        saque: faseDoSaque(golpe, golpeando || preparando),
        acessorio: e.aparencia?.desenhos?.arma_secundaria,
        joias: e.aparencia?.desenhos,
        grauDoApoio: grauDe(e.aparencia?.raridadeSecundaria),
        branca: branca ? 0.45 + 0.3 * pulso : 0,
        pulso,
        morto: e.morto,
        runa: m.runaGolpe,
        agoraMs: q.agoraMs,
      });
    // 24/12/2026 (D-244): os reanimados e os ecos também mostram primeiro a alma, como o servo, até a folha deles chegar.
    if (e.invocacao?.necromancia && !e.morto && m.raiz.visible && this.o.vivos?.alma?.(e.id, q.x, q.y, orientacao, m.escalaAtlas, msDe(q.tick - e.invocacao.criadoTick), pronto)) {
      esconder();
      m.topo = -1.1 * CELULA_PX * m.escalaAtlas;
      return true;
    }
    if (!pronto) return esconder();
    // 06/11/2026: o giro em volta do meio da figura (não dos pés).
    const gira = q.ajuste?.gira ?? 0;
    m.figura3d.raiz.rotation = gira;
    m.figura3d.raiz.pivot.y = gira ? -MEIO_DO_GIRO_PX : 0;
    if (gira) m.figura3d.raiz.position.y -= MEIO_DO_GIRO_PX * m.figura3d.raiz.scale.y;
    // 12/12/2026: a figura que é só o corpo (o monstro comum) vai para a placa da cena 3D, atrás das paredes.
    const corpo = this.o.placas && !gira ? m.figura3d.soCorpo() : null;
    m.figura3d.raiz.visible = !(corpo && this.o.placas?.pedir(e.id, { ...corpo, escala: m.figura3d.raiz.scale.x, x: q.x, y: q.y, alturaPx: q.ajuste?.alturaPx ?? 0, alfa: m.raiz.alpha }));
    m.topo = topoDosRotulosEmVoo(e, -medidas.topo * m.escalaAtlas * 1.02, q.ajuste?.alturaPx ?? 0, !!q.ajuste?.travessia);
    this.arcoDoGolpe(m, e, q, golpeando ? ataqueMs : null);
    return true;
  }

  /** 12/12/2026: o arco do golpe de perto riscado no ar (arco-do-golpe.ts), onde não há a lâmina 3D com rastro. */
  private arcoDoGolpe(m: Marcador, e: Entidade, q: { reduzido: boolean; ajuste: AjusteVisual | null; angulo: number; tick: number }, desdeMs: number | null): void {
    const fase = m.dePerto && !e.morto && !q.reduzido ? faseDoArco(desdeMs === null ? m.preparoAcao : null, desdeMs, m.conjuraMs) : null;
    if (!fase) {
      m.arco?.clear();
      return;
    }
    if (!m.arco) {
      m.arco = new Graphics();
      m.arco.blendMode = 'add';
      m.raiz.addChild(m.arco);
    }
    m.arco.position.y = -(q.ajuste?.alturaPx ?? 0);
    desenharArco(m.arco, q.angulo, CELULA_PX * 0.72 * m.escalaAtlas, -m.topo * 0.42, m.golpes % 2 ? 1 : -1, m.golpe === 'estocada' || m.golpe === 'estocada_rapida', emFrenesi(e, q.tick) ? COR_FRENESI : m.corRastro, fase);
  }

  /** 06/11/2026: a segunda figura do ajuste (o pombo do Mágico), na posição dela, dentro do marcador de quem a leva. */
  private acompanhar(m: Marcador, a: Acompanhante | null, pt: { x: number; y: number }, proj: Projecao, iso: boolean, agoraMs: number): void {
    const atlas = this.o.personagens;
    const medidas = a && iso && atlas?.existe(a.modelo) ? atlas.medidas(a.modelo) : null;
    if (!a || !atlas || !medidas) {
      if (m.acomp3d) m.acomp3d.raiz.visible = false;
      return;
    }
    if (!m.acomp3d) {
      m.acomp3d = new Figura3d();
      m.raiz.addChildAt(m.acomp3d.raiz, 1); // atrás do corpo: a montaria fica embaixo de quem monta
    }
    const c = centroDaCelula(a.x, a.y);
    const onde = proj.projetar(c.x, c.y);
    const frente = proj.projetar(c.x + Math.cos(a.angulo), c.y + Math.sin(a.angulo));
    const estado = a.parado ? 'parado' : 'andar';
    const pronto = m.acomp3d.atualizar(atlas, {
      modelo: a.modelo, estado, direcao: direcaoDoAngulo(Math.atan2(frente.y - onde.y, frente.x - onde.x)),
      indice: quadroDoEstado(estado, atlas.quadrosDe(a.modelo, estado), agoraMs, 0),
      escala: medidas.escala * m.escalaAtlas, alturaPx: a.alturaPx, tinta: a.tinta != null ? misturarCor(0xffffff, a.tinta, 0.75) : 0xffffff,
      equipamento: null, branca: 0, pulso: 0, morto: false, runa: null, agoraMs,
    });
    m.acomp3d.raiz.visible = pronto;
    m.acomp3d.raiz.position.x = onde.x - pt.x;
    m.acomp3d.raiz.position.y += onde.y - pt.y;
  }

  /**
   * Sombra e marca de equipe sob os pés; elipse no isométrico (o chão está achatado pela projeção). Marco 31 (D-130):
   * a sombra macia (camadas de alfa decrescente) e a marca fina e translúcida, como um decalque no chão.
   */
  private desenharChao(m: Marcador, iso: boolean): void {
    const chave = iso ? 'iso' : 'cima';
    if (m.chaoDesenhado === chave) return;
    m.chaoDesenhado = chave;
    m.achatamento = iso ? 0.5 : 1;
    const r = RAIO * 1.15 * m.escala;
    const k = m.achatamento;
    const g = m.chao.clear();
    const sy = iso ? 0 : RAIO * 0.9;
    const sk = 0.42 * (iso ? 1 : 0.8);
    for (const [f, a] of [[1.15, 0.12], [0.9, 0.16], [0.65, 0.2]] as const) g.ellipse(0, sy, r * f, r * sk * f).fill({ color: 0x000000, alpha: a });
    g.ellipse(0, 0, r, r * k).fill({ color: m.cor, alpha: 0.08 }).stroke({ width: 1.5, color: m.cor, alpha: 0.6 });
  }

  private desenharAneis(m: Marcador, e: Entidade, estado: EstadoJogo, travessia: boolean, proprio: boolean, selecao: 'auto' | 'travado' | null, anelVida: ReturnType<typeof anelDeVida>, t: TransformacaoVisual | null): void {
    const k = m.achatamento;
    // Marco 8A: marcador do status mais importante (negativo antes de positivo), na cor do registro.
    const status = e.morto ? [] : efeitosAtivos(e, estado.tick).filter((d) => d.ehStatus);
    const principal = status.find((d) => !d.positivo) ?? status[0];
    const golpes = e.invocacao?.avatar ? e.invocacao.golpesRestantes : 0;
    // 27/12/2026 (D-257): só o que anima (as brasas e a coroa dos graus altos, a aura do jogador, a sobrecarga) se refaz a
    // cada quadro. O arco da vida muda de fio em fio de cabelo: passos de 1/512 da volta.
    const anima = !e.morto && (proprio || grauDoNivel(e) >= 3) || !!t;
    const chave = anima ? '' : [k, m.escala, travessia, selecao, anelVida && `${Math.round(anelVida.fracao * 512)}:${anelVida.cor}:${anelVida.alpha.toFixed(2)}`,
      e.invocacao ? (e.invocacao.dominado ? 2 : 1) : 0, golpes, e.morto ? 0 : grauDoNivel(e), principal ? `${principal.cor}:${m.topo}` : ''].join('|');
    if (chave && chave === m.aneisDesenhados) return;
    m.aneisDesenhados = chave;
    const g = m.aneis.clear();
    desenharPorteDoNivel(g, e, m.escala, k, m.topo, this.o.reduzido() ? 0 : performance.now()); if (proprio && !e.morto) desenharDestaqueProprio(g, RAIO * 1.15 * m.escala, k, this.o.reduzido() ? 0 : performance.now()); // D-135 o grau do nível; D-203 a aura do jogador.
    const anel = (r: number) => g.ellipse(0, 0, r, r * k);
    if (travessia && !e.morto) anel(RAIO * m.escala + 6).stroke({ width: 2.5, color: 0x78ffbf, alpha: 0.95 });
    if (t && this.o.corElemento) desenharAnelDaSobrecarga(g, e, RAIO * 1.15 * m.escala + 11, k, { estagiosPct: t.estagiosPct, cor: this.o.corElemento, segundo: t.b, agoraMs: performance.now(), reduzido: this.o.reduzido() });
    // Ajuste de 15/10/2026 (D-065): automático, o anel amarelo fino; travado, laranja-avermelhado e grosso, com as
    // quatro marcas da mira.
    const raioSel = RAIO * 1.15 * m.escala + 6;
    if (selecao === 'auto') anel(raioSel).stroke({ width: 2, color: 0xf1c40f, alpha: 0.9 });
    else if (selecao === 'travado') {
      anel(raioSel).stroke({ width: 3, color: 0xff7043, alpha: 0.95 });
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = dx * raioSel;
        const y = dy * raioSel * k;
        g.moveTo(x + dx * 3, y + dy * 3).lineTo(x + dx * 9, y + dy * 9).stroke({ width: 3, color: 0xff7043, alpha: 0.95 });
      }
    }
    if (anelVida) {
      const r = RAIO * 1.15 * m.escala + 3;
      const { fracao, cor, alpha } = anelVida;
      if (fracao >= 1) anel(r).stroke({ width: 2, color: cor, alpha });
      else if (fracao > 0) arcoNaElipse(g, r, k, fracao).stroke({ width: 2, color: cor, alpha });
    }
    else if (e.invocacao?.dominado) anel(RAIO * 1.15 * m.escala + 3).stroke({ width: 2, color: 0x8e44ad, alpha: 0.95 });
    // Marco 10A-3: invocação com anel verde-azulado; avatar mostra os golpes que ainda aguenta.
    else if (e.invocacao) anel(RAIO * 1.15 * m.escala + 3).stroke({ width: 1.5, color: 0x1abc9c, alpha: 0.9 });
    for (let i = 0; i < golpes; i++) g.rect(-golpes * 4 + i * 8 + 1, RAIO * k * m.escala + 6, 6, 6).fill(0xf1c40f).stroke({ width: 1, color: 0x000000 });
    if (principal) {
      const largura = larguraDaBarra(m);
      g.circle(largura / 2 + 7, m.topo - 6, 5).fill(Number.parseInt(principal.cor.slice(1), 16)).stroke({ width: 1, color: 0x000000 });
    }
  }

  private desenharBarras(m: Marcador, e: Entidade, tickVisual: number, proprio: boolean, mostrarVida: boolean): void {
    const largura = larguraDaBarra(m);
    const fracaoHp = e.hp / Math.max(1, e.hpMax);
    const fracaoMana = proprio ? e.mana / Math.max(1, e.manaMax) : 0;
    // 27/12/2026 (D-257): a altura é do gráfico, não do traço, e o desenho só muda com os números (conjurando, todo quadro).
    m.barras.y = m.topo - 8;
    const chave = e.morto ? 'morto' : e.acao ? '' : `${largura}|${proprio ? 1 : 0}|${mostrarVida ? fracaoHp : '-'}|${fracaoMana}`;
    if (chave && chave === m.barrasDesenhadas) return;
    m.barrasDesenhadas = chave;
    const g = m.barras.clear();
    if (e.morto) return;
    const x = -largura / 2;
    let y = 0;

    // Barra de conjuração: a telegrafia que dá ao oponente a chance de reagir (§1.3, §2.15).
    if (e.acao) {
      const total = Math.max(1, e.acao.lancamentoTick - e.acao.inicioTick);
      const fracao = Math.min(1, Math.max(0, (tickVisual - e.acao.inicioTick) / total));
      g.rect(x - 1, y - 9, largura + 2, 7).fill({ color: 0x000000, alpha: 0.75 });
      g.rect(x, y - 8, largura * fracao, 5).fill(proprio ? 0x5dade2 : 0xff7b54);
    }

    if (!mostrarVida) return;
    // Marco 31 (D-130): a moldura escura com borda de metal gasto e um brilho no alto da barra (volume).
    g.rect(x - 1, y - 1, largura + 2, proprio ? 9 : 6).fill({ color: 0x0b0a0d, alpha: 0.85 }).stroke(proprio ? { width: 1.5, color: 0xf5c542, alpha: 0.95 } : { width: 1, color: 0x5a5046, alpha: 0.7 }); // D-203: a sua, dourada
    g.rect(x, y, largura * fracaoHp, 4).fill(corDoHp(fracaoHp));
    g.rect(x, y, largura * fracaoHp, 1).fill({ color: 0xffffff, alpha: 0.25 });
    if (proprio) {
      y += 5;
      g.rect(x, y, largura * fracaoMana, 2).fill(0x5dade2);
    }
  }

  /** A runa acima das barras é maior no jogador local e usa a cor de cada jogador. */
  private desenharRunaDe(m: Marcador, e: Entidade, cor: number | null): void {
    const g = m.runa;
    if (!g) return;
    g.visible = cor !== null && !e.morto && !!e.classeId;
    if (!g.visible || cor === null || !e.classeId) return;
    const proprio = e.id === this.o.idLocal;
    const tamanho = TAMANHO_RUNA * (proprio ? 1.25 : 1);
    const chave = `${e.classeId}:${cor}:${proprio ? 1 : 0}`;
    if (m.runaDesenhada !== chave) {
      g.clear();
      if (proprio) g.circle(0, 0, tamanho * 0.72).fill({ color: cor, alpha: 0.22 });
      desenharRuna(g, e.classeId, cor, tamanho);
      m.runaDesenhada = chave;
    }
    g.position.set(0, m.topo - 22 - tamanho / 2);
  }

  destruir(): void {
    this.golens.destruir();
    this.inspecao.destruir();
    this.o.arvores?.removerAusentes();
    this.armasEmVoo.destruir();
    for (const m of this.marcadores.values()) {
      m.formaEspectral.destruir();
      m.posturas.destruir();
      m.sobre.destroy({ children: true });
      m.raiz.destroy({ children: true });
    }
    this.marcadores.clear();
  }
}
