import { ligarResultadosDoBestiario, faseDoBestiario, chegadaDoBestiario, prepararGestoDoBestiario } from './vfx/resultados-bestiario';
import { armadilhaDoBestiario } from './bestiario-chao';
import { sinalDoEstado } from './estados-bestiario';
import { desenharFenomeno } from './vfx/fenomeno-alquimico';
import { vooDeMateria } from './materia-em-voo';
// Efeitos de habilidade (§2.16, §5.3 das sugestões, D-056). Marco 12 (14/10/2026). Só lê eventos e estado:
// - conjuração: do `acaoIniciada` até o `lancamentoTick` (a telegrafia continua sendo a barra);
// - viagem: rastro do projétil em voo;
// - impacto: no evento `impacto`, no alvo; crítico, área e chefe pedem tremor;
// - persistentes: aura dos status ativos, na cor do registro, enquanto durarem;
// - poeira no ar, só na qualidade alta.
// O tempo é o da simulação: o impacto que se vê é o que aconteceu.
// Marco 14 (14/10/2026): a habilidade vem pela chave do evento (geradas e ranks); do rank 4 em diante o impacto
// solta o dobro de partículas.
// Ajuste de 15/10/2026 (D-060): a habilidade de área explode pela área no lançamento — o impacto do visual em
// pontos espalhados pelas células e uma onda saindo do centro —, mesmo sem ninguém atingido. Cancelada, não explode.
// Marco 22 (23/10/2026, D-089): identidade das classes em partículas. As habilidades do Aventureiro saem do falcão
// (penas no lançamento); o Mago encarnado solta a aura do elemento; o Arqueiro com a Mira firme cheia brilha, e o tiro
// carregado deixa um rastro dourado.
// Marco 23 (24/10/2026, D-092): o ar do tema da fase (neve, cinzas, folhas…, da qualidade média para cima) e a aura do
// elemento nos inimigos afins.
// Marco 26 (29/10/2026, D-124): cada skill tem a sua assinatura (render/vfx): a conjuração, o rastro, o acerto e a área
// saem dela, com silhuetas (a corrente que estica, a bola de fogo, o relâmpago) e marcas no chão. A ultimate conjura no
// círculo com a runa da classe, e o puxão, o empurrão e o arremesso deslizam o corpo (evento `deslocado`).

import { emissorDaHabilidade } from '../combat/acao';
import { efeitoDaPostura } from '../combat/posturas-elementais';
import { fecharArmadilhaDeCaca } from './vfx/familias/combate';
import { areaVoa } from '../combat/entrega/tipos';
import { acertoDaComum, areaDaComum, areaPelaSimulacao, ligarResultadosDasComuns, prepararPostura, usaGestoGenerico } from './vfx/comuns-resultados';
import { anunciarCinzas, prepararGerada } from './vfx/geradas';
import { areaArqueira, chegadaDeClasse, impactoDeArqueiro, ligarResultadosDeClasse } from './vfx/resultados-classes';
import { corpoDaEntrega } from './materia-da-entrega';
import { prepararLivro } from './vfx/gestos-dos-livros';
import { ligarGestos } from './vfx/gestos';
import { amparoDaUltimate, impactoDoVeiculo, ligarResultadosDeUltimate } from './vfx/resultados-ultimate';
import { ULTIMATES_VFX } from './vfx/familias/ultimates';
import { celulasDaForma } from '../combat/formas';
import type { BuscaHabilidade } from '../combat/habilidades';
import type { Fase } from '../world/fase';
import { REGISTRO_EFEITOS } from '../combat/registro-efeitos';
import type { EstadoJogo } from '../core/estado';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { Entidade, PontoVisual } from '../entities/entidade';
import { encarnacaoDe, type ElementoEncarnado } from '../combat/encarnacao';
import { pontoEm } from '../combat/entrega/rota';
import type { ControladorImpacto } from './impacto';
import type { SistemaParticulas } from './particulas';
import type { NomePreset } from './presets-particula';
import type { ParticulaClima } from '../world/temas';
import type { Elemento } from '../combat/elementos';
import type { PresetQualidade } from './qualidade';
import { visualDe } from './visual-habilidade';
import { formaEspectralAtiva } from './forma-espectral';
import { AURA_DO_ESTADO, presetDeConjuracao } from './materiais';
import type { AssinaturaVisual } from '../combat/assinaturas-visuais';
import type { Habilidade } from '../combat/habilidades';
import type { DiretorVfx } from './vfx/diretor';
import type { PerfilVisual } from './perfil-visual';
import type { Runa } from './vfx/manifestacao-runa';
import { assinaturaDe } from './vfx/resolver';
import { orbitar } from './vfx/blocos';
import type { NomeTextura } from './vfx/pincel';
import { ligarSolos, tierDaArma } from './solos-visual';
import { ligarLancas } from './lancas-visual';
import { DT_MS } from '../core/loop';
import { viradoNevoa } from './movimento/corpo-movimento';

import { corDaArmadilha, ehArmadilhaDeLivro, materialDaArmadilha } from './armadilhas-visual';
import { particulasDaVeste } from './veste-elemental';

/** 06/11/2026 (D-135): o efeito que cada elemento solta quando o círculo de conjuração dispara. */
const ASSINATURA_DA_ARMADILHA: Readonly<Record<Elemento, AssinaturaVisual>> = {
  fogo: 'bola_de_fogo', gelo: 'nova_glacial', raio: 'relampago', veneno: 'nevoa_venenosa',
  psiquico: 'mente_partida', terra: 'abalo_sismico', trevas: 'golpe_sombrio', sagrado: 'lanca_radiante',
  vento: 'lufada',
};

// Estas chegadas já mostram os servos, garras, mãos de osso ou o gesto da ultimate.
const INVOCACOES_COM_CHEGADA = new Set([
  'levante_profano', 'tempestade_de_penas', 'ult_carcereiros', 'ult_exercito_em_furia',
  'ult_guardioes', 'ult_legiao', 'ult_matilha', 'ult_muralha_viva',
]);

const INTERVALO_CONJURACAO_MS = 120;
const INTERVALO_RASTRO_MS = 30;
const INTERVALO_AURA_MS = 320;
/** Marco 26 (D-122): marca de aura mais velha que isto já não decide nada (os intervalos são de segundos). */
const LIMPEZA_MS = 10_000;
/** Ajuste de 24/10/2026 (D-091): a encarnação do Mago, andando (trilha) e parado (respiro). */
const INTERVALO_TRILHA_MS = 70;
const INTERVALO_RESPIRO_MS = 1400;
const INTERVALO_POEIRA_MS = 220;
const INTERVALO_CLIMA_MS = 140;
const INTERVALO_AFINIDADE_MS = 420;
const INTERVALO_CHAO_MS = 160;


const cor = (hex: string) => Number.parseInt(hex.slice(1), 16);
/** Marco 24 (D-098): as assinaturas que o golpe de arma substitui pelo rastro dele. Marco 26 (D-124): por assinatura. */
const GENERICOS: ReadonlySet<AssinaturaVisual> = new Set(['golpe']);

/** Marco 22 (D-089): a aura e a cor de cada encarnação do Mago. */
// Marco 24 (24/10/2026, D-095): as encarnações de terra, veneno, trevas e luz.
const ENCARNACAO: Record<ElementoEncarnado, { textura: NomeTextura; cor: number }> = {
  fogo: { textura: 'chama2', cor: 0xff6b3d },
  gelo: { textura: 'gelo', cor: 0x85c1e9 },
  raio: { textura: 'arco', cor: 0xbb8fce },
  terra: { textura: 'rocha', cor: 0xb08d57 },
  veneno: { textura: 'bolha', cor: 0x58d68d },
  trevas: { textura: 'fumaca2', cor: 0x6c3483 },
  sagrado: { textura: 'runa2', cor: 0xf7dc6f },
};
const COR_MIRA = 0xf9e79f;
const COR_PENAS = 0xc8a165;

export interface OpcoesEfeitos {
  /** Ajuste de 15/10/2026: a fase, para as células da área (linha para na parede). */
  fase: Fase;
  particulas: SistemaParticulas;
  impacto: ControladorImpacto;
  habilidades: BuscaHabilidade;
  idLocal: string;
  visivel?: (e: Entidade, local: Entidade | undefined, tick: number) => boolean;
  qualidade: () => PresetQualidade;
  /** Marco 22 (D-089): a Mira firme do Arqueiro está cheia (o brilho na mão)? */
  miraCheia?: (e: Entidade, tick: number) => boolean;
  /** Marco 23 (D-092): as partículas do ar do tema da fase e a cor de cada elemento (a aura dos afins). */
  clima?: ParticulaClima | null;
  corElemento?: (e: Elemento) => number;
  /** Marco 24 (D-098): o golpe de arma desenha o próprio impacto (o genérico sai) e o giro, as lâminas em volta. */
  golpeDeArma?: (fonte: Entidade | undefined, chave: string) => boolean;
  aoGirar?: (centro: PontoVisual, cor: number) => void;
  /** Marco 26 (D-124): as silhuetas, marcas e deslizes; e a classe da ultimate (o círculo com a runa dela). */
  diretor: DiretorVfx;
  classeDaUltimate?: (habilidadeId: string, atorId: string) => string | null;
  /** D-175 (15/11/2026): a skill comum — o núcleo dela e se divide a assinatura com outra (então sai no elemento dela). */
  visivelComum?: (e: Entidade, estado: EstadoJogo) => boolean;
  comum?: (habilidadeId: string) => { nucleo: string; trocar: boolean } | null;
  /** D-174 (14/11/2026): o estilo mais forte e a afinidade dominante de quem lança (render/perfil-visual.ts). */
  perfilVisual?: (atorId: string) => PerfilVisual | null;
}

/** D-194: o intervalo entre dois acertos inteiros da mesma entrega no mesmo alvo. */
const ACERTO_DA_ENTREGA_MS = 900;

export class EfeitosDeHabilidade {
  private readonly conjurando = new Map<number, { atorId: string; chave: string; ateTick: number; ultimoMs: number; cinzasEm?: PontoVisual }>();
  /** Ações de área (e as em si mesmo, D-124) esperando o lançamento: de onde saem e onde caem. */
  private readonly areas = new Map<number, { chave: string; atorId: string; origem: PontoVisual; mira: PontoVisual; raioCombo?: number; ateTick: number; emSi?: boolean; ultimate?: boolean; celulas?: PontoVisual[]; destinoConjurador?: PontoVisual }>();
  /** D-124: a skill de cada ação, para o deslize do puxão esperar a corrente (some com o tempo). */
  private readonly skillDaAcao = new Map<number, string>();
  private readonly ultimoRastro = new Map<number, number>();
  private readonly ultimaAura = new Map<string, number>();
  /** D-194: o tick do último pulso de chão de entrega por chave (os golpes dele não repetem a assinatura). */
  private readonly pulsoDoChao = new Map<string, number>();
  /** D-194: o tick do último acerto inteiro de uma entrega por chave e alvo (grãos, feixe e órbita não estouram). */
  private readonly acertoDaEntrega = new Map<string, number>();
  /** D-194: os projéteis de área que voam, com onde caem; e o tick do último estouro por lançamento. */
  private readonly chegadas = new Map<number, { chave: string; atorId: string; acaoId: number; origem: PontoVisual; mira: PontoVisual }>();
  private readonly estourouAcao = new Map<number, number>();
  private ultimaPoeira = 0;
  private ultimoChao = 0;
  /** Posições em células conhecidas no quadro anterior (para eventos de quem já saiu do mundo). */
  private readonly posicoes = new Map<string, PontoVisual>();
  /** Ajuste de 24/10/2026: onde o Mago encarnado estava no quadro anterior (para saber se anda). */
  private readonly ultimaPosicao = new Map<string, PontoVisual>();
  /** Marco 22: os projéteis do tiro carregado (rastro dourado). */
  private readonly carregados = new Set<number>();
  private carregadoDe: string | null = null;

  constructor(private readonly o: OpcoesEfeitos) {}

  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    const pos = (id: string): PontoVisual | null => {
      const st = estado();
      const e = st.entidades.find((x) => x.id === id);
      if (e && this.o.visivel?.(e, st.entidades.find(local => local.id === this.o.idLocal), st.tick) === false) return null;
      return e ? { x: e.x, y: e.y } : (this.posicoes.get(id) ?? null);
    };
    // Marco 22 (D-089): a habilidade do Aventureiro (que não o básico) parte do falcão.
    const quemLanca = (atorId: string, chave: string): string => {
      const st = estado();
      const h = this.o.habilidades(chave);
      const dono = st.entidades.find((e) => e.id === atorId);
      return h && dono ? emissorDaHabilidade(st, dono, h).id : atorId;
    };
    ligarResultadosDoBestiario(bus, this.o.diretor, estado, pos, this.o.habilidades);
    bus.on('pulsoAlquimico', ev => {
      const h = this.o.habilidades(ev.chave);
      if (h) desenharFenomeno(this.o.diretor.cena(), h, ev);
    });
    const posComum = (id: string): PontoVisual | null => {
      const st = estado();
      const e = st.entidades.find(alvo => alvo.id === id);
      return e && (this.o.visivelComum?.(e, st) ?? true) ? pos(id) : null;
    };
    ligarResultadosDasComuns(bus, this.o.diretor, posComum, this.o.habilidades, id => !!this.o.comum?.(id));
    ligarResultadosDeUltimate(bus, this.o.diretor, pos, estado, acaoId => {
      const chave = this.skillDaAcao.get(acaoId);
      return chave ? this.o.habilidades(chave)?.id : undefined;
    });
    bus.on('faseLancada', ev => {
      const h = this.o.habilidades(ev.chave);
      if (h && (h.tags.includes('gerada') || h.id === 'prisao_terra')) {
        this.explodirArea({ chave: ev.chave, atorId: ev.fonteId, origem: ev.origem, mira: ev.mira, celulas: ev.celulas });
        return;
      }
      if (!(ev.habilidadeId in ULTIMATES_VFX)) return;
      if (!h || h.politicaImpacto === 'contato') return;
      const raioCombo = h.id === 'ult_santuario'
        ? Math.max(1, ...ev.celulas.map(p => Math.max(Math.abs(p.x - ev.mira.x), Math.abs(p.y - ev.mira.y))))
        : undefined;
      this.explodirArea({ chave: ev.chave, atorId: ev.fonteId, origem: ev.origem, mira: ev.mira, celulas: ev.celulas, ...(ev.destinoConjurador && { destinoConjurador: ev.destinoConjurador }),
        emSi: h.politicaImpacto === 'proprio', ultimate: true, ...(raioCombo && { raioCombo }) });
    });
    bus.on('acaoIniciada', (ev) => {
      const h = this.o.habilidades(ev.chave);
      const lancador = h?.fenomeno ? ev.atorId : quemLanca(ev.atorId, ev.chave);
      const ator = pos(lancador);
      if (this.skillDaAcao.size > 64) this.skillDaAcao.clear();
      this.skillDaAcao.set(ev.acaoId, ev.chave);
      const classe = this.o.classeDaUltimate?.(ev.habilidadeId, ev.atorId) ?? null;
      // D-194: a área que voa (o céu, a parábola, o chão) estoura quando chega, não no lançamento (projetilFim).
      if (h && !h.fenomeno && !h.tags.includes('ultimate') && !h.tags.includes('gerada') && h.id !== 'prisao_terra' && !faseDoBestiario(h.id) && !areaArqueira(h.id) && h.id !== 'armar_teia' && h.id !== 'nevoa_venenosa' && ator && (h.politicaImpacto === 'area' || h.politicaImpacto === 'proprio') && !(h.entrega && areaVoa(h.entrega))) {
        this.areas.set(ev.acaoId, { chave: ev.chave, atorId: lancador, origem: ator, mira: { x: ev.alvoX, y: ev.alvoY }, ...(ev.raioCombo ? { raioCombo: ev.raioCombo } : {}), ateTick: ev.lancamentoTick, ...(h.politicaImpacto === 'proprio' ? { emSi: true } : {}), ...(classe ? { ultimate: true } : {}) });
      }
      if (!h) return;
      // D-124: a ultimate conjura no círculo com a runa da classe.
      if (classe) this.o.diretor.circuloDaUltimate(ev.atorId, classe, visualDe(h).cor, (ev.lancamentoTick - ev.tick) * DT_MS);
      const chuvaDeCinzas=h.tags.includes('gerada') && h.elemento==='fogo' && h.tipoArea==='quadrado';
      this.conjurando.set(ev.acaoId, { atorId: lancador, chave: ev.chave, ateTick: ev.lancamentoTick, ultimoMs: 0,
        ...(chuvaDeCinzas?{cinzasEm:{x:ev.alvoX,y:ev.alvoY}}:{}) });
    });
    bus.on('impacto', (ev) => {
      const h = this.o.habilidades(ev.chave);
      const alvo = pos(ev.alvoId);
      if (h && amparoDaUltimate(h.id)) return; // Cada beneficiário recebe o gesto do escudo, da cura ou da ressurreição.
      if (h?.id === 'contragolpe' && ev.fonteId === ev.alvoId) return;
      if (h?.id === 'ult_armadilha_viva') return; // A pisada real já fecha a mandíbula na célula.
      if (!h || !alvo || ev.giroDaArma || h.fenomeno || h.id === 'explosao_cadaverica' || h.id === 'leitura_detonar') return;
      if (ev.falha || ev.imune || ev.absorveu || h.id === 'vigia' || h.id === 'levante_profano' || h.id === 'armadilha_de_caca' || h.id === 'fusao_borda' || impactoDoVeiculo(h.id) || impactoDeArqueiro(h.id)) return;
      if (h.entrega && h.entrega.cadencia !== 'feixe' && !ev.saltoDeId && this.repeteEntrega(ev.chave, ev.fonteId, ev.alvoId, ev.tick)) return;
      const v = visualDe(h);
      // 06/11/2026: as skills do falcão (o grito, por exemplo) saem do falcão, onde ele está desenhado (no voo), não do dono
      const emissor = quemLanca(ev.fonteId, ev.chave);
      const visivel = pos(ev.saltoDeId ?? emissor);
      const fonte = !ev.saltoDeId && emissor !== ev.fonteId && visivel ? this.posicoes.get(emissor) ?? visivel : visivel;
      // Marco 26 (D-124): a assinatura desenha o acerto (silhueta, matéria, marca e o toque da variante). O golpe de
      // arma continua desenhando o próprio rastro no lugar do golpe genérico.
      const nome = assinaturaDe(h);
      const quem = estado().entidades.find((e) => e.id === ev.fonteId);
      const daArma = GENERICOS.has(nome) && !!this.o.golpeDeArma?.(quem, ev.chave);
      const comParticulas = ev.dano > 0 || ev.cura > 0 || ev.d20 === 0;
      const acerto = { chave: ev.chave, fonteId: ev.saltoDeId ?? ev.fonteId, alvoId: ev.alvoId, de: fonte, ate: alvo, cor: v.cor, escala: escalaDe(h, h.tags.includes('ultimate')), critico: ev.critico, indice: ev.indice };
      if (!daArma && !acertoDaComum(this.o.diretor, h, this.o.comum?.(h.id)?.nucleo, acerto, ev)) {
        const corEtapa = h.elemento && this.o.corElemento ? { corEtapa: this.o.corElemento(h.elemento) } : {};
        // Marco 27 (D-126): o básico da arma fica mais bonito com a raridade dela.
        const tier = nome.startsWith('arma_') ? { tier: tierDaArma(quem) } : {};
        // D-174: com a runa de outro elemento, a assinatura sai inteira dele.
        this.o.diretor.naRuna(nome, this.runaVisual(h), v.cor, (cor) => { this.o.diretor.acertar(nome, { ...acerto, cor, ...corEtapa, ...tier }, h.visual?.variante, comParticulas); }, h.elementosFusao);
      }
      // Marco 39 (D-151): a runa conta de que a skill é feita agora, na intensidade do vínculo.
      if (h.runa && h.faixaRuna !== undefined) this.o.diretor.runaNoAcerto(quem?.classeId ?? quem?.bolsa?.classeId, h.runa, h.faixaRuna, acerto, comParticulas);
      // Marco 39 (D-156): a forma do estilo conta o que faz com o golpe, mais forte a cada faixa.
      if (h.formas) this.o.diretor.formaNoAcerto(h.formas, acerto);
      // Marco 52 (D-198): o 2º e o 1º nível da fusão, por cima do acerto.
      if (h.raridadeFusao) this.o.diretor.raridadeNoAcerto(h.raridadeFusao, acerto);
      // D-206 (26/11/2026): a fusão mostra a mescla de todos os elementos dela (a matéria, as ligas e a trança).
      this.o.diretor.misturaNoAcerto(h.elementosFusao, acerto);
      if (ev.indice > 0) return;
      // D-175: o gesto do núcleo da skill comum (as de área e em si desenham no lançamento).
      const comum = h.politicaImpacto === 'area' || h.politicaImpacto === 'proprio' ? null : this.o.comum?.(h.id);
      if (comum && usaGestoGenerico(h, comum.nucleo)) this.o.diretor.naRuna(nome, this.runaVisual(h), v.cor, (cor) => { this.o.diretor.nucleo(comum.nucleo, { de: fonte, em: alvo, cor, raio: 0 }); }, h.elementosFusao);
      // D-174: o toque da afinidade dominante do personagem (quando não é a da própria skill).
      const dominante = h.runa ? this.o.perfilVisual?.(ev.fonteId)?.dominante : null;
      if (dominante && dominante.runa !== h.runa) this.o.diretor.toqueNoAcerto(dominante.runa, dominante.faixa, alvo);
      const agoraMs = agora();
      const camera = this.o.diretor.def(nome).camera ?? (v.camera === 'nenhum' ? null : v.camera);
      if (ev.critico || camera === 'forte') this.o.impacto.pedir('forte', agoraMs);
      else if (camera === 'leve') this.o.impacto.pedir('leve', agoraMs);
      // Dano grande em você (≥ 20% da vida máxima): tremor e flash vermelhos.
      const local = estado().entidades.find((e) => e.id === this.o.idLocal);
      if (ev.alvoId === this.o.idLocal && local && ev.dano >= local.hpMax * 0.2) this.o.impacto.pedir('dano', agoraMs);
    });
    bus.on('acaoCancelada', (ev) => {
      this.areas.delete(ev.acaoId);
      this.conjurando.delete(ev.acaoId);
    });
    // 06/11/2026 (D-135): o círculo disparado explode em brasa ou solta o efeito do elemento; o Passo leve o dissipa.
    bus.on('armadilhaDisparou', (ev) => {
      if (armadilhaDoBestiario(ev.habilidadeId)) return;
      const p = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : pos(ev.alvoId);
      if (!p) return;
      if (ev.habilidadeId === 'armadilha_de_caca' && !ev.protegido) {
        fecharArmadilhaDeCaca(this.o.diretor.cena(), p);
        if (ev.alvoId === this.o.idLocal) this.o.impacto.pedir('forte', agora());
        return;
      }
      if (ev.habilidadeId === 'vigia' && !ev.protegido) return;
      if (ev.habilidadeId === 'ult_armadilha_viva' && !ev.protegido) return;
      const material = materialDaArmadilha(ev);
      if (!ev.protegido && ev.habilidadeId && ehArmadilhaDeLivro(ev.habilidadeId) && material) {
        if (ev.habilidadeId === 'armadilha_fisico') {
          // A origem do quadrado pode ficar a uma célula do pé que acionou os dentes.
          const pe = pos(ev.alvoId) ?? p;
          fecharArmadilhaDeCaca(this.o.diretor.cena(), pe);
          this.o.particulas.emitir('sangue', pe.x, pe.y, 0xa83334);
        } else {
          const h = this.o.habilidades(ev.habilidadeId);
          if (h) this.o.diretor.nucleo('armadilha', { de: null, em: p, cor: corDaArmadilha(ev), raio: 0 });
          const preset: NomePreset = material === 'fogo' ? 'brasas' : material === 'gelo' ? 'cristais' : material === 'raio' ? 'faiscas' : 'bolhas';
          this.o.particulas.emitir(preset, p.x, p.y, corDaArmadilha(ev));
        }
        if (ev.alvoId === this.o.idLocal) this.o.impacto.pedir('forte', agora());
        return;
      }
      const nome = ev.protegido ? 'dissipar' : ev.elemento ? ASSINATURA_DA_ARMADILHA[ev.elemento] : 'explosao_de_fogo';
      const raio = ev.protegido ? 0 : 1;
      const celulas = [];
      for (let dy = -raio; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) celulas.push({ x: p.x + dx, y: p.y + dy });
      const area = { chave: '', atorId: ev.donoId, origem: p, mira: p, centro: p, celulas, cor: corDaArmadilha(ev), escala: 1, tipoArea: 'quadrado' as const, raio };
      if (!this.o.diretor.area(nome, area, undefined)) this.o.diretor.rajada(nome, area);
      if (ev.alvoId === this.o.idLocal && !ev.protegido) this.o.impacto.pedir('forte', agora());
    });
    bus.on('explodiu', (ev) => {
      const p = { x: ev.x, y: ev.y };
      this.o.diretor.area(ev.cadaver ? 'explosao_cadaverica' : 'explosao_de_fogo', { chave: '', atorId: ev.id, origem: p, mira: p, centro: p, celulas: [p], cor: ev.cadaver ? 0x9a6ad0 : 0xff8c42, escala: 1, tipoArea: 'quadrado', raio: ev.raio }, undefined);
      this.o.impacto.pedir('forte', agora());
    });
    bus.on('deslocado', (ev) => {
      const chave = ev.acaoId === undefined ? undefined : this.skillDaAcao.get(ev.acaoId);
      const h = chave ? this.o.habilidades(chave) : undefined;
      const causa = ev.habilidadeId === 'recuo_fisico' || ev.habilidadeId === 'recuo_gelo' ? 'recuo' : ev.causa;
      this.o.diretor.deslocado(ev.id, { x: ev.deX, y: ev.deY }, { x: ev.paraX, y: ev.paraY }, causa, h ? assinaturaDe(h) : null, ev.ms);
    });
    // D-173 (14/11/2026): os gestos das reações, das ressonâncias e dos combos de papel e assinados.
    ligarGestos(bus, this.o.diretor, pos);
    ligarResultadosDeClasse(bus, estado, this.o.diretor, this.o.habilidades, pos, this.o.idLocal);
    bus.on('morreu', (ev) => {
      const e = estado().entidades.find((x) => x.id === ev.id);
      const p = pos(ev.id);
      if (p) this.o.particulas.emitir('fumaca', p.x, p.y, 0x777777);
      if (e?.arquetipo === 'boss') this.o.impacto.pedir('forte', agora());
    });
    bus.on('subiuNivel', (ev) => {
      const p = pos(ev.id);
      if (p) this.o.particulas.emitir('estrelas', p.x, p.y, 0xf1c40f);
    });
    bus.on('invocou', (ev) => {
      // Os livros elementais também abrem o próprio selo sob cada servo.
      const id = ev.habilidadeId;
      if (chegadaDoBestiario(id) || (id && (INVOCACOES_COM_CHEGADA.has(id) || this.o.comum?.(id)?.nucleo === 'invocar'))) return;
      const p = pos(ev.id);
      if (p) this.o.particulas.emitir('anel', p.x, p.y, 0x1abc9c);
    });
    bus.on('encarnou', (ev) => {
      const p = pos(ev.id);
      const e = ENCARNACAO[ev.elemento];
      if (!p) return;
      orbitar(this.o.diretor.cena(), () => pos(ev.id), e.textura, e.cor, { n: 2, raio: 0.58, ms: 460, voltas: 0.75, tamanho: 0.42 });
    });
    // Marco 22 (D-090): o morto longe demais some numa fumaça e reaparece ao lado do Necromante.
    bus.on('invocacaoRetornou', (ev) => {
      this.o.particulas.emitir('fumaca', ev.deX, ev.deY, 0x7ee0bb);
      this.o.particulas.emitir('sombra', ev.x, ev.y, 0x7ee0bb);
    });
    bus.on('tiroCarregado', (ev) => {
      // O projétil do tiro carregado vem logo depois, no mesmo tick.
      this.carregadoDe = ev.id;
      const p = pos(ev.id);
      if (p) this.o.particulas.emitir('estrelas', p.x, p.y, COR_MIRA);
    });
    // Marco 27 (D-126): o solo amaldiçoado e a runa.
    ligarSolos(bus, estado, this.o.diretor, (chave) => this.o.habilidades(chave), this.o.fase, (chave, tick) => this.pulsoDoChao.set(chave, tick));
    // 07/11/2026 (D-136): as lanças de osso dos mortos do Necromante.
    ligarLancas(bus, this.o.diretor, (chave) => this.o.habilidades(chave));
    bus.on('projetilLancado', (ev) => {
      if (this.carregadoDe === ev.donoId) {
        this.carregados.add(ev.projetilId);
        this.carregadoDe = null;
      }
      const falcao = estado().entidades.find((x) => !x.morto && x.invocacao?.companheiro === true && x.invocacao.donoId === ev.donoId);
      const p = falcao?.preset === 'falcao_companheiro' && quemLanca(ev.donoId, ev.chave) === falcao.id ? pos(falcao.id) : null;
      if (p) this.o.particulas.emitir('vento', p.x, p.y, COR_PENAS);
      this.guardarChegada(ev.projetilId, ev.chave, ev.donoId, ev.acaoId, estado());
    });
    bus.on('projetilFim', (ev) => {
      const c = this.chegadas.get(ev.projetilId);
      if (!c) return;
      this.chegadas.delete(ev.projetilId);
      // Uma explosão por lançamento a cada ACERTO_DA_ENTREGA_MS (a salva do céu não empilha quatro estouros).
      const ultimo = this.estourouAcao.get(c.acaoId);
      if (ev.motivo === 'parede' || (ultimo !== undefined && (ev.tick - ultimo) * DT_MS < ACERTO_DA_ENTREGA_MS)) return;
      this.estourouAcao.set(c.acaoId, ev.tick);
      this.explodirArea({ chave: c.chave, atorId: c.atorId, origem: c.origem, mira: c.mira });
    });
  }

  /** Por quadro: conjurações em curso, rastros de projétil, auras e poeira. */
  quadro(estado: EstadoJogo, agoraMs: number, posicao: (e: Entidade) => PontoVisual): void {
    const q = this.o.qualidade();
    const p = this.o.particulas;
    this.posicoes.clear();
    const observador = estado.entidades.find(e => e.id === this.o.idLocal);
    for (const e of estado.entidades) {
      if (this.o.visivel?.(e, observador, estado.tick) !== false) this.posicoes.set(e.id, posicao(e));
    }
    this.o.diretor.definirPosicoes((id) => this.posicoes.get(id) ?? null);
    this.o.diretor.quadro(agoraMs);
    // Marco 26 (29/10/2026, D-122): as marcas por id (cada invocação nova tem o seu) não crescem sem fim.
    if (this.ultimaAura.size > 4 * estado.entidades.length + 64) {
      for (const [chave, ms] of this.ultimaAura) if (agoraMs - ms > LIMPEZA_MS) this.ultimaAura.delete(chave);
    }
    if (this.ultimaPosicao.size > 2 * estado.entidades.length + 32) {
      for (const id of this.ultimaPosicao.keys()) if (!this.posicoes.has(id)) this.ultimaPosicao.delete(id);
    }
    for (const [acaoId, c] of this.conjurando) {
      if (estado.tick >= c.ateTick) {
        this.conjurando.delete(acaoId);
        continue;
      }
      if (agoraMs - c.ultimoMs < INTERVALO_CONJURACAO_MS) continue;
      c.ultimoMs = agoraMs;
      const pos = this.posicoes.get(c.atorId);
      const h = this.o.habilidades(c.chave);
      const v = h ? visualDe(h) : null;
      if (!pos || !h || !v) continue;
      if (h.tags.includes('ultimate')) continue; // O selo da classe já revela o preparo na posição do portador.
      if(c.cinzasEm && (c.ateTick-estado.tick)*DT_MS<=265) {
        anunciarCinzas(this.o.diretor.cena(),c.cinzasEm);
        delete c.cinzasEm;
      }
      if (h.tags.includes('gerada') && prepararGerada(this.o.diretor.cena(),h,pos,v.cor)) continue;
      if (prepararLivro(this.o.diretor, h.id, pos) || prepararPostura(this.o.diretor, h.id, pos)) continue;
      if (prepararGestoDoBestiario(this.o.diretor.cena(), h.id, pos)) continue;
      // Marco 39 (D-151): o fio da runa na mão, além da conjuração da assinatura.
      if (h.runa && h.faixaRuna !== undefined) this.o.diretor.runaNaConjuracao(h.runa, h.faixaRuna, pos);
      if (h.formas) this.o.diretor.formaNaConjuracao(h.formas, pos, v.cor);
      if (h.raridadeFusao) this.o.diretor.raridadeNaConjuracao(h.raridadeFusao, pos, v.cor);
      this.o.diretor.misturaNaConjuracao(h.elementosFusao, pos);
      if (h.fenomeno) {
        if (h.elemento) p.emitir(presetDeConjuracao(h.elemento), pos.x, pos.y, v.cor);
        continue;
      }
      // D-124: a conjuração da assinatura (a mão em chamas, a geada, os arcos); sem ela, o preset antigo.
      if (this.o.diretor.naRuna(assinaturaDe(h), this.runaVisual(h), v.cor, (cor) => this.o.diretor.conjurar(assinaturaDe(h), pos, cor), h.elementosFusao)) continue;
      if (v.conjuracao) p.emitir(v.conjuracao, pos.x, pos.y, v.cor);
      // Marco 24 (25/10/2026): a matéria do elemento na mão de quem conjura (chamas, geada, arcos, bolhas…).
      if (h.elemento) p.emitir(presetDeConjuracao(h.elemento), pos.x, pos.y, v.cor);
    }
    for (const [acaoId, a] of this.areas) {
      if (estado.tick < a.ateTick) continue;
      this.areas.delete(acaoId);
      this.explodirArea(a);
    }
    for (const pr of estado.projeteis) {
      if (pr.var?.distanciaDoArco || pr.habilidadeId.startsWith('frasco_')) continue;
      if (ehArmadilhaDeLivro(pr.habilidadeId) || vooDeMateria(pr) || pr.rota && corpoDaEntrega(pr.habilidadeId)) continue;
      // Marco 49 (21/11/2026, D-194): o tiro da salva que ainda espera não deixa rastro; da nuvem de grãos, um em três.
      if ((pr.saiEm ?? 0) > estado.tick || (pr.rota && this.o.habilidades(pr.chave)?.entrega?.corpo === 'graos' && pr.id % 3 !== 0)) continue;
      if (agoraMs - (this.ultimoRastro.get(pr.id) ?? 0) < INTERVALO_RASTRO_MS) continue;
      this.ultimoRastro.set(pr.id, agoraMs);
      const h = this.o.habilidades(pr.chave);
      const v = h ? visualDe(h) : null;
      // D-194: o rastro sai na altura da rota (a parábola sobe, a queda desce).
      const no = pr.rota ? p.elevar(pr.x, pr.y, pontoEm(pr.rota, pr.t ?? 0).z) : pr;
      // D-124: o rastro da assinatura (brasas e fumaça da bola de fogo, névoa do crânio, geada da lança).
      if (h && v && !this.o.diretor.naRuna(assinaturaDe(h), this.runaVisual(h), v.cor, (cor) => this.o.diretor.rastro(assinaturaDe(h), no.x, no.y, cor, { x: pr.dirX, y: pr.dirY }), h.elementosFusao) && v.viagem) p.emitir(v.viagem, no.x, no.y, v.cor, undefined, { x: pr.dirX, y: pr.dirY });
      if (h?.raridadeFusao && v) this.o.diretor.raridadeNoRastro(h.raridadeFusao, no.x, no.y, v.cor);
      if (h) this.o.diretor.misturaNoRastro(h.elementosFusao, no.x, no.y);
      // Ajuste de 24/10/2026 (D-091): o tiro carregado é uma flecha com esteira dourada (não uma bola de brilho).
      if (this.carregados.has(pr.id)) p.emitir('esteira_carregada', no.x, no.y, COR_MIRA, undefined, { x: pr.dirX, y: pr.dirY });
    }
    if (this.ultimoRastro.size > 64) this.ultimoRastro.clear();
    if (this.carregados.size > 0) for (const id of this.carregados) if (!estado.projeteis.some((pr) => pr.id === id)) this.carregados.delete(id);
    if (q.auras) this.auras(estado, agoraMs);
    // Marco 11A: os rastros no chão são partícula na cor do efeito (não quadrados pintados).
    if (agoraMs - this.ultimoChao >= INTERVALO_CHAO_MS) {
      this.ultimoChao = agoraMs;
      for (const r of estado.rastros) {
        if (r.habilidadeId !== 'rastro_gelo') p.emitir('chao', r.x, r.y, cor(REGISTRO_EFEITOS[r.tipo].cor));
      }
    }
    const clima = this.o.clima;
    if (clima ? q.auras : q.poeira) {
      if (agoraMs - this.ultimaPoeira > (clima ? INTERVALO_CLIMA_MS : INTERVALO_POEIRA_MS)) {
        this.ultimaPoeira = agoraMs;
        const eu = this.posicoes.get(this.o.idLocal);
        if (eu && clima) p.emitir(`clima_${clima}`, eu.x, eu.y, 0xffffff, undefined, { x: 1, y: 0.25 });
        else if (eu) p.emitir('poeira', eu.x, eu.y, 0xd8cfb8);
      }
    }
  }

  /** A explosão pela área: o impacto do visual e a onda no centro, e faíscas em até 6 células sorteadas. */
  private explodirArea(a: { chave: string; atorId: string; origem: PontoVisual; mira: PontoVisual; raioCombo?: number; emSi?: boolean; ultimate?: boolean; celulas?: PontoVisual[]; destinoConjurador?: PontoVisual }): void {
    const base = this.o.habilidades(a.chave);
    const h = base && a.raioCombo ? { ...base, raioArea: a.raioCombo } : base;
    if (!h) return;
    const v = visualDe(h);
    const nome = assinaturaDe(h);
    const escala = escalaDe(h, !!a.ultimate);
    const agoraPos = this.posicoes.get(a.atorId) ?? a.origem;
    if (amparoDaUltimate(h.id) || h.id === 'ult_armadilha_viva') {
      const celulas = a.celulas ?? celulasDaForma(h, a.origem, a.mira, this.o.fase);
      this.o.diretor.area(nome, { chave:a.chave, atorId:a.atorId, origem:a.origem, mira:a.mira, centro:a.origem, celulas, cor:v.cor, escala, tipoArea:h.tipoArea, raio:h.raioArea }, undefined);
      return;
    }
    if (a.ultimate) this.o.diretor.lancouUltimate(agoraPos, v.cor);
    // D-174: a assinatura sai no elemento da runa; a ultimate leva a classe, o estilo e a afinidade de quem lança.
    this.o.diretor.naRuna(nome, this.runaVisual(h), v.cor, (cor) => { this.desenharArea(a, h, nome, cor, escala, agoraPos); }, h.elementosFusao);
  }

  /** D-175: o elemento em que a assinatura sai — a runa; na comum que divide a assinatura com outra, o elemento dela. */
  private runaVisual(h: Habilidade): Runa | undefined {
    if (h.runa) return h.runa;
    return this.o.comum?.(h.id)?.trocar ? (h.elemento ?? 'fisico') : undefined;
  }

  /** D-174: a ultimate é de quem a lança — a classe assina, o estilo mais forte e a afinidade dominante aparecem. */
  private ultimateDeQuem(a: { atorId: string }, h: Habilidade, centro: PontoVisual, raio: number, cor: number): void {
    const perfil = this.o.perfilVisual?.(a.atorId) ?? null;
    const classe = this.o.classeDaUltimate?.(h.id, a.atorId) ?? undefined;
    const estilo = perfil?.eixo ? { eixo: perfil.eixo, faixa: perfil.faixaEstilo } : null;
    const dominante = perfil?.dominante && perfil.dominante.runa !== h.runa ? perfil.dominante : null;
    this.o.diretor.ultimateDeQuem(classe, { centro, raio, cor, intensidade: (h.faixaRuna ?? 0) / 10 }, estilo, dominante);
  }

  /**
   * Marco 49 (21/11/2026, D-194): a entrega acerta muitas vezes (grãos, salva, pulsos do feixe, chão e órbita). O
   * acerto inteiro da assinatura sai uma vez por alvo a cada `ACERTO_DA_ENTREGA_MS`; o pulso do chão nunca o repete
   * (o chão desenha a própria matéria em entrega-tela.ts). Sem isso, os acertos se somam num clarão.
   */
  /**
   * D-194: a área que voa guarda onde vai cair, para estourar a assinatura da área quando o projétil chegar. Os grãos
   * não estouram (cada um é pequeno; o acerto deles já aparece), nem o que fica no alvo ou volta.
   */
  private guardarChegada(projetilId: number, chave: string, atorId: string, acaoId: number, estado: EstadoJogo): void {
    const h = this.o.habilidades(chave);
    if (!h?.entrega || chegadaDeClasse(h.id) || h.id === 'vigia' || h.politicaImpacto !== 'area' || !areaVoa(h.entrega) || h.entrega.corpo === 'graos') return;
    const p = estado.projeteis.find((x) => x.id === projetilId);
    if (!p?.rota || p.traz || p.perm || h.tags.includes('gerada') || h.id === 'prisao_terra') return;
    if (this.chegadas.size > 64) this.chegadas.clear();
    if (this.estourouAcao.size > 64) this.estourouAcao.clear();
    this.chegadas.set(projetilId, { chave, atorId, acaoId, origem: { x: p.rota.ox, y: p.rota.oy }, mira: { x: p.rota.dx, y: p.rota.dy } });
  }

  private repeteEntrega(chave: string, fonteId: string, alvoId: string, tick: number): boolean {
    if (this.pulsoDoChao.get(chave) === tick) return true;
    const k = `${fonteId}|${chave}|${alvoId}`;
    const ultimo = this.acertoDaEntrega.get(k);
    if (ultimo !== undefined && (tick - ultimo) * DT_MS < ACERTO_DA_ENTREGA_MS) return true;
    if (this.acertoDaEntrega.size > 256) this.acertoDaEntrega.clear();
    this.acertoDaEntrega.set(k, tick);
    return false;
  }

  private desenharArea(a: { chave: string; atorId: string; origem: PontoVisual; mira: PontoVisual; emSi?: boolean; ultimate?: boolean; celulas?: PontoVisual[]; destinoConjurador?: PontoVisual }, h: Habilidade, nome: AssinaturaVisual, cor: number, escala: number, agoraPos: PontoVisual): void {
    const v = { cor };
    if (areaPelaSimulacao(h, this.o.comum?.(h.id)?.nucleo)) return;
    // D-124: a skill em si mesmo (buff, postura, invocação) desenha no corpo de quem lança.
    if (a.emSi) {
      this.o.diretor.emSi(nome, { chave: a.chave, id: a.atorId, pos: agoraPos, cor: v.cor, escala }, h.visual?.variante);
      this.o.diretor.misturaEmSi(h.elementosFusao, { chave: a.chave, id: a.atorId, pos: agoraPos, cor: v.cor, escala });
      if (a.ultimate) this.ultimateDeQuem(a, h, agoraPos, 1.5, cor);
      const emSi = this.o.comum?.(h.id);
      if (emSi && usaGestoGenerico(h, emSi.nucleo)) this.o.diretor.nucleo(emSi.nucleo, { de: agoraPos, em: agoraPos, cor, raio: 0 });
      return;
    }
    const celulas = a.celulas ?? celulasDaForma(h, { x: Math.round(a.origem.x), y: Math.round(a.origem.y) }, a.mira, this.o.fase);
    if (celulas.length === 0) return;
    const centro = {
      x: celulas.reduce((s, c) => s + c.x, 0) / celulas.length,
      y: celulas.reduce((s, c) => s + c.y, 0) / celulas.length,
    };
    // Marco 24 (25/10/2026, D-098): o giro (Redemoinho) corre as lâminas da arma em volta de quem gira.
    if (a.ultimate) this.ultimateDeQuem(a, h, centro, h.raioArea, cor);
    const comum = this.o.comum?.(h.id);
    if (comum && usaGestoGenerico(h, comum.nucleo)) this.o.diretor.nucleo(comum.nucleo, { de: a.origem, em: centro, cor, raio: h.raioArea });
    if (h.visual?.animacao === 'giro' && nome !== 'redemoinho') this.o.aoGirar?.(a.origem, v.cor);
    // Marco 39 (D-156): o anel pesado da forma de área maior, por cima da área da assinatura.
    if (h.formas) this.o.diretor.formaNaArea(h.formas, { chave: a.chave, atorId: a.atorId, origem: a.origem, mira: a.mira, centro, celulas, cor: v.cor, escala, tipoArea: h.tipoArea, raio: h.raioArea });
    this.o.diretor.misturaNaArea(h.elementosFusao, { chave: a.chave, atorId: a.atorId, origem: a.origem, mira: a.mira, centro, celulas, cor: v.cor, escala, tipoArea: h.tipoArea, raio: h.raioArea });
    if (h.raridadeFusao) this.o.diretor.raridadeNaArea(h.raridadeFusao, { chave: a.chave, atorId: a.atorId, origem: a.origem, mira: a.mira, centro, celulas, cor: v.cor, escala, tipoArea: h.tipoArea, raio: h.raioArea });
    // D-124: a área da assinatura (a bola de fogo voando, o meteoro, a nova, a chuva, o leque…).
    if (areaDaComum(this.o.diretor, h, { chave: a.chave, atorId: a.atorId, origem: a.origem, mira: a.mira, centro, celulas, cor, escala, tipoArea: h.tipoArea, raio: h.raioArea })) return;
    if (this.o.diretor.area(nome, { ...(a.destinoConjurador && { destinoConjurador: a.destinoConjurador }), chave: a.chave, atorId: a.atorId, origem: a.origem, mira: a.mira, centro, celulas, cor: v.cor, escala, tipoArea: h.tipoArea, raio: h.raioArea }, h.visual?.variante)) return;
    if (h.visual?.animacao === 'giro') return;
    // D-124: a assinatura sem desenho de área próprio estoura a matéria dela pela área (nunca a bola genérica).
    this.o.diretor.rajada(nome, { chave: a.chave, atorId: a.atorId, origem: a.origem, mira: a.mira, centro, celulas, cor: v.cor, escala, tipoArea: h.tipoArea, raio: h.raioArea });
  }

  /** Parado: um respiro a cada `INTERVALO_RESPIRO_MS`. Andando: a trilha a cada `INTERVALO_TRILHA_MS`, onde ele passou. */
  private encarnacaoVisual(id: string, pos: PontoVisual, cor: number, agoraMs: number): void {
    const antes = this.ultimaPosicao.get(id);
    this.ultimaPosicao.set(id, { x: pos.x, y: pos.y });
    const rastro = antes && Math.hypot(pos.x - antes.x, pos.y - antes.y) > 0.01 ? antes : null;
    const chave = `encarnacao:${id}`;
    if (agoraMs - (this.ultimaAura.get(chave) ?? 0) < (rastro ? INTERVALO_TRILHA_MS : INTERVALO_RESPIRO_MS)) return;
    this.ultimaAura.set(chave, agoraMs);
    if (rastro) this.o.particulas.emitir('trilha_elemental', rastro.x, rastro.y, cor);
    else this.o.particulas.emitir('aura_sutil', pos.x, pos.y, cor);
  }

  private auras(estado: EstadoJogo, agoraMs: number): void {
    // 02/11/2026: a cor está na energia em volta das escamas negras, sem tingir o corpo.
    const dragoes: Readonly<Record<string, NomePreset>> = { dragao_das_ruinas: 'aura_dragao_fogo', dragao_fogo: 'aura_dragao_fogo', dragao_gelo: 'aura_dragao_gelo', dragao_raio: 'aura_dragao_raio', dragao_veneno: 'aura_dragao_veneno' };
    for (const e of estado.entidades) {
      const aura = dragoes[e.preset];
      if (e.morto || !aura) continue;
      const chave = `dragao:${e.id}`;
      if (agoraMs - (this.ultimaAura.get(chave) ?? -Infinity) < 360) continue;
      this.ultimaAura.set(chave, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir(aura, pos.x, pos.y, 0xffffff);
    }
    for (const e of estado.entidades) {
      // Marco 40 (13/11/2026): quem virou névoa não pisca aura (a nuvem de escuridão é o corpo dele).
      if (e.morto || viradoNevoa(e, estado)) continue;
      const emForma = formaEspectralAtiva(e, estado.tick);
      const primeiro = e.efeitos.find(f => f.ateTick > estado.tick && REGISTRO_EFEITOS[f.tipo].ehStatus
        && !sinalDoEstado(f)
        && !efeitoDaPostura(f.habilidadeId, f.tipo)
        && !(emForma && (f.tipo === 'fantasma' || (f.tipo === 'esquiva' && f.habilidadeId === 'postura_trevas'))));
      if (!primeiro || agoraMs - (this.ultimaAura.get(e.id) ?? 0) < INTERVALO_AURA_MS) continue;
      this.ultimaAura.set(e.id, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir(AURA_DO_ESTADO[primeiro.tipo] ?? 'aura', pos.x, pos.y, cor(REGISTRO_EFEITOS[primeiro.tipo].cor));
    }
    // Marco 22 (D-089): a encarnação do Mago e o brilho do Arqueiro com a Mira firme cheia. Ajuste de 24/10/2026
    // (D-091): a encarnação é sutil com o Mago parado e vira uma trilha elegante quando ele anda.
    for (const e of estado.entidades) {
      if (e.morto) continue;
      const pos = this.posicoes.get(e.id);
      if (!pos) continue;
      const el = encarnacaoDe(e);
      if (el) {
        this.encarnacaoVisual(e.id, pos, ENCARNACAO[el].cor, agoraMs);
        continue;
      }
      // Marco 25 (25/10/2026, D-103): a mira cheia do Arqueiro não solta mais o pulso de brilho; o arco fica branco
      // (render/sprites.ts, `armaBranca`).
    }
    // Marco 23 (D-092): o inimigo afim solta o elemento dele.
    for (const e of estado.entidades) {
      const a = e.afinidade;
      if (e.morto || !a || dragoes[e.preset] || !this.o.corElemento) continue;
      const chave = `afinidade:${e.id}`;
      if (agoraMs - (this.ultimaAura.get(chave) ?? 0) < INTERVALO_AFINIDADE_MS) continue;
      this.ultimaAura.set(chave, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir(a.extrema ? 'aura_afinidade_extrema' : 'aura_afinidade', pos.x, pos.y, this.o.corElemento(a.elemento));
    }
    // Marco 18 (D-069): quem veste Lendária solta fagulhas âmbar; a Última, uma aura carmim (partículas, nunca forma).
    for (const e of estado.entidades) {
      const forma = e.aparencia?.formaMaxima;
      if (e.morto || (forma !== 'lendaria' && forma !== 'ultima')) continue;
      const chave = `forma:${e.id}`;
      if (agoraMs - (this.ultimaAura.get(chave) ?? 0) < (forma === 'ultima' ? INTERVALO_AURA_MS : INTERVALO_AURA_MS * 2)) continue;
      this.ultimaAura.set(chave, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir('aura_forma', pos.x, pos.y, forma === 'ultima' ? COR_ULTIMA : COR_LENDARIA);
    }
    // Marco 46 (16/11/2026, D-189): a camada elemental da armadura (o vínculo e as reações aos estados).
    for (const e of estado.entidades) {
      const pos = this.posicoes.get(e.id);
      if (pos) particulasDaVeste(e, estado.tick, agoraMs, this.ultimaAura, (preset, dx, dy, cor) => { this.o.particulas.emitir(preset, pos.x + dx, pos.y + dy, cor); });
    }
  }
}

/** D-124: o tamanho do desenho (o rank alto cresce; a ultimate, um quarto a mais). */
function escalaDe(h: Habilidade, ultimate: boolean): number {
  return Math.min(1.8, h.escalaVisual * (ultimate ? 1.25 : 1));
}

const COR_LENDARIA = 0xf39c12;
const COR_ULTIMA = 0xff4d6d;
