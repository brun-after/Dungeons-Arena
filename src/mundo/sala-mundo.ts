// A sala do Mundo (marco 29, 30/10/2026, D-128): um lugar (região, masmorra ou covil) numa SalaArena, com a área de
// interesse e a IA com ativação que o modo `mundo` liga. O servidor reserva a ficha de quem vai entrar (pela
// identidade autenticada) e recolhe as pendências da sala: gravar a ficha (save na vila, checkpoint, saída) e trocar
// de sala (a passagem pela borda, a porta da estrutura, a saída do interior, o portal e o renascer na vila salva).
// Na troca, a sessão sai desta sala com a ficha atualizada e o cliente entra na outra com um bilhete.
// Nada aqui decide pelo id do modo: as regras vêm do reino (perigo, recompensas, covis) e do balance (`mundo`).
// Marco 30 (30/10/2026, D-129): as ações do Mundo (quadro de missões, banco, chat, troca; o grupo, o chat do grupo e
// o mercado vão ao servidor como pendências), os materiais que os monstros deixam, o progresso das missões e o grupo
// (a entidade leva o `grupo`; a masmorra de quem está em grupo é a instância do grupo).
// Marco 38 (08/11/2026, D-142): os mercadores errantes andando, as escoltas, os andarilhos que dão missão, a pedra de
// save no centro das regiões sem vila e a Pedra de retorno com conjuração (mundo/retorno.ts).

import { atenderCaixa, avisoDaCaixa, refDoAcampamento, garantirAcampamento, pertoDaCaixa, registrarAcampamentos } from './acampamento-sala';
import { ondeRenascer, type LugarDeRenascer } from './renascer';
import { versaoDoConteudo, type MensagemCliente } from '../arena/protocolo';
import { SalaArena, type EntradaDePersonagem, type OpcoesSala, type Sessao } from '../arena/sala';
import { estadoPublico } from '../arena/estado-publico';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import { retirarComitiva, soltarComitiva, type InvocacaoQueViaja } from './comitiva';
import { conferirPersonagem, previaDoPersonagem } from '../coop/personagem';
import type { Celula, EntidadeId } from '../core/comandos';
import { modoPorId, type Conteudo } from '../core/conteudo';
import { aplicarEfeito } from '../combat/efeitos';
import { construirEfeito } from '../combat/registro-efeitos';
import { buscarEntidade, clonarEstado } from '../core/estado';
import { aleatorio, criarRng, hashTexto } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade, type ItemNaMochila } from '../entities/entidade';
import { equipeDeEntrada } from '../modos/regras';
import { concederXpDeProgressao } from '../progression/nivel';
import { guardarItem } from '../progression/inventario';
import { instanciaDaEntrada, passoDaEscada, quemVaiJunto } from './escadas';
import { novoObjeto } from '../world/objeto-novo';
import { eventoDaRegiao, type EventoAtivo } from './eventos-mundo';
import { conferirFocosENoite, conferirSonoDoCovil } from './noite';
import type { ModoDeJogo } from '../modos/modo';
import { largarItem, largarPerto } from '../world/objetos';
import type { AcaoDoMundo } from './acoes';
import type { AvisoDoMundo, DestinoDePortal, MotivoDoMundo } from './avisos';
import { atenderBanco, atenderMissao, avisoDoBanco, avisoDoQuadro, missoesPorId, type Balcao } from './balcao';
import { LimiteDoChat } from './chat';
import { reservaDoMercado } from './mercado';
import { ErrantesDaRegiao } from './errantes';
import { EscoltasDaRegiao } from './escoltas';
import { RetornosDaSala } from './retorno';
import { celulaDoPortal, destinoDaPonta, gastarPortal, PortaisTemporarios, recusaDoPortal, sincronizarPortais } from './portais-temporarios';
import { celulaDoMercador, chegadaNaPedra, escondidasReveladas, fonteDeMissoesPerto, lugarAoAcaso, pendenciaDeTroca, travessia, vizinhaDaPassagem } from './sala-viagem';
import { aplicarBagagem, type EstadoQueViaja } from './bagagem';
import { naPassagem } from '../world/passagem';
import { progredirMissoes, type FatoDeMissao } from './missoes-mundo';
import type { AcaoSocial, PendenciaDoMundo, ResultadoDoMercado } from './pendencias';
import { atenderChat, atenderTroca, cancelarTrocaDe, limparTrocas, type Participante, type SalaSocial } from './sala-social';
import { TrocasDaSala } from './troca';
import { descobrir, fichaAtualizada, type FichaDoMundo } from './ficha-mundo';
import { idBaseDoLugar, idDoLugar, montarLugar, type Lugar, type LugarMontado } from './lugares';
import { chaveDoDono, REF_ERRANTE } from './objetos-mundo';
import { aplicarEstoqueDaDungeon, semanaDaLoja } from './lojas-mundo';
import { capitalDoAtlas, territorioDoLugar, estruturaDoDestino, type PapelNpc, type Reino, type RegiaoDoMundo } from './reino';
import type { ExteriorGerado } from '../world/gerador-exterior';

export const MODO_MUNDO = 'mundo';
export const PERGAMINHO_RETORNO = 'pergaminho_retorno';

export interface OpcoesSalaMundo {
  semente: number;
  canal?: number;
  /** Relógio de parede do servidor (ms): as recargas das masmorras e do portal valem entre sessões. */
  agora: () => number;
  /**
   * 09/11/2026 (D-144): o lugar já montado (o mapa não depende da semente). Montar uma região custa de 0,4 a 0,9 s de
   * CPU e travava o servidor inteiro (o ping de todos subia) a cada sala nova; com o molde, a sala só clona o estado.
   */
  molde?: LugarMontado;
  versaoConteudo?: string;
  /** 09/11/2026 (D-143): os Portais temporários do processo (o coordenador passa o mesmo a todas as salas). */
  portais?: PortaisTemporarios;
  instancia?: string; // Marco 56 (D-209): a instância da masmorra (as escadas levam o grupo aos outros andares dela).
}

export type { PendenciaDoMundo, ResultadoDoMercado } from './pendencias';

/** De quanto em quanto tempo a sala confere o evento da região (1 s). */
const CONFERIR_EVENTO_TICKS = 60;
const ID_MERCADOR_ERRANTE = 'evento-mercador';

export interface Presenca {
  identidade: string;
  ficha: FichaDoMundo;
  /** Morreu fora de dungeon: ao renascer, volta onde escolheu (marco 53, D-203: `renascerEm`; sem escolha, a vila salva). */
  morreu: boolean; renascerEm?: LugarDeRenascer | undefined;
  /** Marco 30: o grupo do Mundo (o servidor define; null fora de grupo). */
  grupo: string | null;
  /** Marco 41 (D-169): a vizinha cuja sala já foi aquecida nesta ida à passagem. */
  aquecida?: string | undefined;
}

export class SalaMundo extends SalaArena {
  readonly lugar: Lugar;
  readonly canal: number;
  private readonly exterior: ExteriorGerado | null;
  private readonly reservas = new Map<string, { ficha: FichaDoMundo; chegada: Celula | null; grupo: string | null; comitiva: readonly InvocacaoQueViaja[]; viagem: EstadoQueViaja | null; decorridoTicks: number }>();
  /** Por entidade: quem é e a ficha que entrou (a progressão vem da entidade na hora de gravar). */
  protected readonly presencas = new Map<EntidadeId, Presenca>();
  /** Marco 30: o evento da região em curso e o modo sem ele (a lua sangrenta troca o modo enquanto dura). */
  protected evento: EventoAtivo | null = null;
  protected readonly modoDaRegiao: ModoDeJogo;
  private readonly despedidos = new Set<string>();
  private pendencias: PendenciaDoMundo[] = [];
  /** Dano no chefe do covil por jogador (a contribuição do loot). */
  private readonly danoNoChefe = new Map<EntidadeId, Map<EntidadeId, number>>();
  private proximoCheckpoint: number;
  private readonly trocas = new TrocasDaSala();
  private readonly limiteDoChat: LimiteDoChat;
  private readonly errantes: ErrantesDaRegiao;
  private readonly escoltas: EscoltasDaRegiao;
  private readonly retornos = new RetornosDaSala();
  private readonly portais: PortaisTemporarios;
  private semanaDaLoja = Number.NaN; // D-144: a semana do estoque aplicado à loja da dungeon
  /** Marco 54 (26/11/2026, D-207): no Mundo contínuo, as estruturas de todas as regiões (em coordenadas do atlas). */
  protected readonly regiaoDoAtlas: RegiaoDoMundo | null;

  constructor(
    readonly reino: Reino,
    lugar: Lugar,
    conteudo: Conteudo,
    protected readonly opcoesMundo: OpcoesSalaMundo,
  ) {
    const molde = opcoesMundo.molde;
    const montado = molde ? { ...molde, estado: clonarEstado(molde.estado) } : montarLugar(conteudo, reino, lugar, modoPorId(conteudo, MODO_MUNDO));
    const opcoes: OpcoesSala = { semente: opcoesMundo.semente, versaoConteudo: opcoesMundo.versaoConteudo ?? versaoDoConteudo(), reservaReconexaoMs: montado.ctx.balance.mundo.reconexaoS * 1000 };
    super(montado.ctx, opcoes, montado.estado);
    this.lugar = lugar;
    this.canal = opcoesMundo.canal ?? 1;
    this.exterior = montado.exterior;
    this.proximoCheckpoint = ticksDe(this.ctx.balance.mundo.checkpointS * 1000);
    const chat = this.ctx.balance.mundo.chat;
    this.limiteDoChat = new LimiteDoChat(chat.porJanela, chat.janelaS * 1000);
    this.modoDaRegiao = this.ctx.modo;
    this.errantes = new ErrantesDaRegiao(this.exterior?.rotas ?? []);
    this.regiaoDoAtlas = montado.regiaoDoAtlas ?? null;
    this.escoltas = new EscoltasDaRegiao(lugar.tipo === 'regiao' ? lugar.regiao : this.regiaoDoAtlas);
    this.portais = opcoesMundo.portais ?? new PortaisTemporarios();
    this.renovarLojaDaDungeon();
  }

  get idLugar(): string {
    return idDoLugar(this.lugar);
  }

  /** O servidor guarda a ficha de quem vai entrar por esta identidade (e onde chega, ou o spawn). */
  // Marco 41 (D-169): com o estado que viaja e o tempo da viagem (as contagens seguem correndo).
  reservar(identidade: string, ficha: FichaDoMundo, chegada: Celula | null = null, grupo: string | null = null, comitiva: readonly InvocacaoQueViaja[] = [], viagem: EstadoQueViaja | null = null, decorridoTicks = 0): void {
    this.reservas.set(identidade, { ficha, chegada, grupo, comitiva, viagem, decorridoTicks });
  }

  /** As pendências desde a última retirada (o servidor grava e troca as sessões de sala). */
  retirarPendencias(): PendenciaDoMundo[] {
    const p = this.pendencias;
    this.pendencias = [];
    return p;
  }

  /** Manda o aviso de troca de sala e tira a sessão daqui (a ficha já seguiu na pendência). */
  despedir(sessaoId: string, aviso: AvisoDoMundo): void {
    const s = this.sessoes.get(sessaoId);
    if (!s) return;
    this.enviarPara(s, { t: 'mundo', aviso });
    this.despedidos.add(sessaoId);
    retirarComitiva(this.estado, s.entidadeId); // D-144: as invocações seguiram com o dono
    this.removerSessao(s);
  }

  protected override criarPersonagem(_msg: Extract<MensagemCliente, { t: 'entrar' }>, jogadorId: string, entidadeId: EntidadeId, _n: number, identidade: string | null): EntradaDePersonagem {
    const reserva = identidade ? this.reservas.get(identidade) : undefined;
    if (!identidade || !reserva) return { ok: false, motivo: 'personagem_invalido' };
    const r = conferirPersonagem(reserva.ficha.personagem, this.ctx, entidadeId, jogadorId, this.estado.tick);
    if (!r) return { ok: false, motivo: 'personagem_invalido' };
    this.reservas.delete(identidade);
    const e = r.entidade;
    e.controlador = 'remoto';
    if(e.bolsa) e.bolsa.mortesNaDungeon = this.lugar.tipo === 'masmorra' ? reserva.ficha.mortesDungeon?.[this.lugar.masmorra.id] ?? 0 : 0;
    // 08/11/2026 (D-138): o chefe desta masmorra e quantas vezes já caiu para o personagem (o XP dele cai pela metade).
    if (e.bolsa && this.lugar.tipo === 'masmorra') e.bolsa.dungeonChefe = { preset: this.lugar.masmorra.boss, vezes: reserva.ficha.chefesDungeon?.[this.lugar.masmorra.id] ?? 0 };
    else if (e.bolsa) delete e.bolsa.dungeonChefe;
    e.equipe = equipeDeEntrada(this.ctx.modo, jogadorId, this.estado);
    const origem = reserva.chegada ?? chegadaNaPedra(this.exterior) ?? this.ctx.fase.spawns[0] ?? { x: 1, y: 1 };
    colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, origem));
    this.estado.entidades.push(e);
    const novos = soltarComitiva(this.estado, this.ctx, e, reserva.comitiva, this.eventosDoTick, reserva.decorridoTicks); // D-144
    if (reserva.viagem) aplicarBagagem(this.estado, this.ctx, e, reserva.viagem, reserva.decorridoTicks, (id) => novos.get(id) ?? e.id); // D-169
    const ficha = { ...reserva.ficha, descobertas: [...reserva.ficha.descobertas] };
    this.presencas.set(entidadeId, { identidade, ficha, morreu: false, grupo: reserva.grupo });
    this.garantirAcampamentoDe(ficha, e); // D-178
    if (reserva.grupo) e.grupo = reserva.grupo;
    // Marco 30 (30/10/2026, D-129): a proteção na passagem. Quem chega (pela borda, pela porta, pelo portal ou ao
    // entrar no jogo) fica uns segundos sem levar dano: ninguém espera do outro lado para pegar quem ainda carrega.
    // D-169: quem chega numa passagem já está na trégua dela.
    const protecaoMs = naPassagem(this.ctx.fase, e) ? 0 : this.ctx.balance.mundo.passagemProtecaoS * 1000;
    if (protecaoMs > 0) aplicarEfeito(this.estado, this.ctx, e, construirEfeito('imune_dano', { duracaoMs: protecaoMs }), { id: e.id, x: e.x, y: e.y }, null, this.eventosDoTick);
    return { ok: true, previa: previaDoPersonagem(e, r.alteracoes, this.ctx.modo.id, this.ctx.balance.versao) };
  }

  protected override aoEntrar(s: Sessao): void {
    const p = this.presencas.get(s.entidadeId);
    if (!p) return;
    const aqui = this.descreverLugar(buscarEntidade(this.estado, s.entidadeId));
    if (descobrir(p.ficha, aqui.lugar)) this.avisar(s, { tipo: 'descoberta', lugar: aqui.lugar, nome: aqui.nome });
    this.avisar(s, {
      tipo: 'lugar',
      ...aqui,
      canal: this.canal,
      vilaSalva: p.ficha.vilaSalva,
      descobertas: [...p.ficha.descobertas],
    });
    if (this.evento) this.avisar(s, { tipo: 'evento', evento: this.evento.evento, fim: this.evento.fim });
  }

  protected override aoRemoverSessao(s: Sessao): void {
    cancelarTrocaDe(this.social(), s.entidadeId, this.trocas);
    this.retornos.esquecer(this.estado, s.entidadeId);
    const p = this.presencas.get(s.entidadeId);
    if (p) this.limiteDoChat.esquecer(p.identidade);
    this.presencas.delete(s.entidadeId);
    if (this.despedidos.delete(s.sessaoId) || !p) return;
    // Saiu do jogo (sem troca): a progressão fica; a posição volta à vila salva na próxima entrada.
    this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
  }

  protected override depoisDoTick(): void {
    this.lerEventos();
    for (const s of [...this.sessoes.values()]) {
      const e = buscarEntidade(this.estado, s.entidadeId);
      const p = this.presencas.get(s.entidadeId);
      if (!e || !p) continue;
      p.ficha = fichaAtualizada(p.ficha, e);
      if (this.conferirMorte(s, e, p) || this.conferirBorda(s, e, p)) continue;
      this.conferirEscadas(s, e, p);
      this.conferirEscondidas(s, e, p);
    }
    if (this.estado.tick % CONFERIR_EVENTO_TICKS === 0) {
      if (this.trocas.todas().length > 0) limparTrocas(this.social(), this.trocas); // D-144: a troca abandonada
      this.renovarLojaDaDungeon();
      this.conferirEvento();
      this.conferirFocos();
    }
    this.servicosDoTick();
    if (this.estado.tick >= this.proximoCheckpoint) {
      this.proximoCheckpoint = this.estado.tick + ticksDe(this.ctx.balance.mundo.checkpointS * 1000);
      for (const p of this.presencas.values()) this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
    }
  }

  /**
   * Marco 30 (30/10/2026, D-129): o evento da região (mundo/eventos-mundo.ts). A lua sangrenta multiplica o loot do
   * modo; o mercador errante é uma loja que aparece perto da entrada da região. Começo e fim vão a todos da sala.
   */
  protected conferirEvento(): void {
    if (this.lugar.tipo !== 'regiao') return;
    const agora = eventoDaRegiao(this.lugar.regiao.id, this.lugar.regiao.perigo, this.opcoesMundo.agora(), this.ctx.balance.mundo.eventos);
    if (agora?.evento === this.evento?.evento && agora?.fim === this.evento?.fim) return;
    this.estado.objetos = this.estado.objetos.filter((o) => o.objetoId !== ID_MERCADOR_ERRANTE);
    this.ctx = { ...this.ctx, modo: this.modoDaRegiao };
    this.evento = agora;
    if (agora?.evento === 'lua_sangrenta') {
      const lootPct = ((this.modoDaRegiao.lootPct ?? 100) * this.ctx.balance.mundo.eventos.luaLootPct) / 100;
      this.ctx = { ...this.ctx, modo: { ...this.modoDaRegiao, lootPct } };
    } else if (agora?.evento === 'mercador_errante') {
      const c = celulaDoMercador(this.estado, this.ctx);
      if (c) this.estado.objetos.push(novoObjeto(ID_MERCADOR_ERRANTE, 'loja', c.x, c.y, { ref: REF_ERRANTE, itens: [...territorioDoLugar(this.reino,this.regiaoAtual()?.id ?? "").mercadorErrante] }));
    }
    for (const s of this.sessoes.values()) this.avisar(s, { tipo: 'evento', evento: agora?.evento ?? null, fim: agora?.fim ?? 0 });
  }

  /**
   * 08/11/2026 (D-138): os focos elementais acendem e apagam pela janela (mundo/focos.ts), sem aviso. Marco 42
   * (15/11/2026, D-176): e a noite (mundo/noite.ts): o escuro da região vai no modo, e os monstros da noite chegam.
   */
  protected conferirFocos(): void {
    if (this.lugar.tipo === 'regiao') this.ctx = conferirFocosENoite(this.estado, this.ctx, this.lugar.regiao, this.opcoesMundo.agora());
    else if (this.lugar.tipo === 'covil') conferirSonoDoCovil(this.estado, this.ctx, this.opcoesMundo.agora()); // D-178
  }

  /** Marco 38 (D-142): os errantes andam, as escoltas são conferidas e as conjurações da Pedra de retorno acabam. */
  private servicosDoTick(): void {
    this.errantes.andar(this.estado, this.ctx);
    if (this.estado.tick % 30 === 0) sincronizarPortais(this.estado, this.ctx, this.portais, this.idLugar, this.opcoesMundo.agora());
    if (this.estado.tick % 15 === 0) {
      this.escoltas.conferir(this.estado, this.ctx, {
        avisarChegada: (id, missao) => {
          const s = this.sessaoDaEntidade(id);
          const p = this.presencas.get(id);
          if (s && p) this.progredir(s, p, { tipo: 'escolta', missao });
        },
        avisarFalha: (id, missao) => {
          const s = this.sessaoDaEntidade(id);
          const p = this.presencas.get(id);
          if (!s || !p) return;
          p.ficha.missoes.ativas = p.ficha.missoes.ativas.filter((a) => a.id !== missao);
          this.avisar(s, { tipo: 'recusa', motivo: 'escolta_falhou' });
        },
      });
    }
    for (const { entidadeId, fim } of this.retornos.conferir(this.estado, this.ctx)) {
      const s = this.sessaoDaEntidade(entidadeId);
      const p = this.presencas.get(entidadeId);
      const e = buscarEntidade(this.estado, entidadeId);
      if (!s || !p || !e) continue;
      this.avisar(s, { tipo: 'retorno', fim });
      if (fim !== 'concluido') this.dar(e, PERGAMINHO_RETORNO);
      p.ficha = fichaAtualizada(p.ficha, e);
      if (fim === 'concluido') this.trocar(s, p, `regiao:${p.ficha.vilaSalva}`, null, null);
      else if (fim === 'desviado') {
        const destino = lugarAoAcaso(this.reino, this.regiaoAtual(e)?.id ?? p.ficha.vilaSalva, `${p.identidade}:${this.estado.tick}`);
        if (destino) this.trocar(s, p, `regiao:${destino.regiao.id}`, destino.chegada, null);
      }
    }
  }

  /** 09/11/2026 (D-144): a loja da dungeon com o estoque da semana dela (renova na quarta, mundo/lojas-mundo.ts). */
  private renovarLojaDaDungeon(): void {
    if (this.lugar.tipo === 'regiao' || this.lugar.tipo === 'mundo') return;
    const r = this.ctx.balance.mundo.lojaDungeon;
    const semana = semanaDaLoja(this.opcoesMundo.agora(), r);
    if (semana === this.semanaDaLoja) return;
    this.semanaDaLoja = semana;
    const d = this.lugar.tipo === 'masmorra' ? this.lugar.masmorra : this.lugar.covil;
    aplicarEstoqueDaDungeon(this.estado.objetos, this.ctx, territorioDoLugar(this.reino, d.id), d, semana);
  }

  /** Marco 30 (D-129): a estrutura escondida perto de quem passa entra no mapa (mundo/sala-viagem.ts). */
  private conferirEscondidas(s: Sessao, e: Entidade, p: Presenca): void {
    const r = this.lugar.tipo === 'regiao' ? this.lugar.regiao : this.regiaoDoAtlas;
    for (const d of r ? escondidasReveladas(r, e, p.ficha, this.ctx.balance) : []) this.avisar(s, { tipo: 'descoberta', ...d });
  }

  protected override aoViajar(s: Sessao, destino: string, pagamento: 'ouro' | 'pergaminho'): void {
    const motivo = this.viajar(s, destino, pagamento);
    if (motivo) this.avisar(s, { tipo: 'recusa', motivo });
  }

  /** O portal: a vila descoberta, pagando ouro na pedra (com recarga) ou gastando o pergaminho de retorno onde for. */
  private viajar(s: Sessao, destino: string, pagamento: 'ouro' | 'pergaminho'): MotivoDoMundo | null {
    const e = buscarEntidade(this.estado, s.entidadeId);
    const p = this.presencas.get(s.entidadeId);
    const bolsa = e?.bolsa;
    if (!e || !p || !bolsa || !vivo(e)) return null;
    if (this.despedidos.has(s.sessaoId) || this.pendencias.some(x => x.tipo === 'trocar' && x.sessaoId === s.sessaoId)) return null;
    if (pagamento === 'pergaminho' && destino === 'ultima_vila_salva') destino = p.ficha.vilaSalva;
    // Marco 38 (D-142): a pedra de retorno vai à pedra de save de qualquer região; o portal, só às vilas.
    const alvo = this.reino.regioes.find((r) => r.id === destino && (r.vila || pagamento === 'pergaminho'));
    if (!alvo) return 'destino_invalido';
    if (this.regiaoDe(e)?.id === alvo.id && pagamento !== 'pergaminho') return 'mesmo_lugar';
    if (!p.ficha.descobertas.includes(`regiao:${alvo.id}`) && !capitalDoAtlas(this.reino,alvo.id)) return 'nao_descoberto';
    const agora = this.opcoesMundo.agora();
    if (pagamento === 'pergaminho') {
      const i = bolsa.mochila.findIndex((m) => m.itemId === PERGAMINHO_RETORNO);
      const m = bolsa.mochila[i];
      if (!m || m.qtd <= 0) return 'sem_item';
      if (this.retornos.conjurando(e.id)) return null;
      m.qtd--;
      if (m.qtd <= 0) bolsa.mochila.splice(i, 1);
      // Marco 38 (D-142): a viagem sai no fim da conjuração (servicosDoTick), se ele ficar no círculo.
      this.retornos.iniciar(this.estado, this.ctx, e, this.eventosDoTick);
      p.ficha = fichaAtualizada(p.ficha, e);
      this.avisar(s, { tipo: 'retorno', fim: null });
      return null;
    } else {
      if (!this.pertoDe(e, 'pedra_portal')) return 'destino_invalido';
      if (agora < p.ficha.portalLivreEm) return 'portal_em_recarga';
      const custo = this.custoDoPortal(alvo, e);
      if (bolsa.ouro < custo) return 'sem_ouro';
      bolsa.ouro -= custo;
      p.ficha.portalLivreEm = agora + this.ctx.balance.mundo.portal.recargaS * 1000;
    }
    p.ficha = fichaAtualizada(p.ficha, e);
    this.trocar(s, p, `regiao:${alvo.id}`, null, null);
    return null;
  }

  /** 09/11/2026 (D-143): abre o Portal temporário daqui até o ponto marcado (mundo/portais-temporarios.ts). */
  private abrirPortal(s: Sessao, e: Entidade, p: Presenca, destino: Celula & { lugar: string }): void {
    const motivo = vivo(e) ? recusaDoPortal({ reino: this.reino, lugar: this.idLugar, e, ficha: p.ficha, destino }) : 'destino_invalido';
    if (motivo) { this.avisar(s, { tipo: 'recusa', motivo }); return; }
    gastarPortal(e);
    const fim = this.opcoesMundo.agora() + this.ctx.balance.mundo.portalTemporario.duracaoS * 1000;
    this.portais.abrir(p.identidade, p.grupo, [{ lugar: this.idLugar, x: e.x, y: e.y }, destino], fim);
    sincronizarPortais(this.estado, this.ctx, this.portais, this.idLugar, this.opcoesMundo.agora());
    this.avisar(s, { tipo: 'portalAberto', destino: destino.lugar, fim });
  }

  /** Atravessa a ponta do Portal temporário: na mesma região, o passo até a outra ponta; senão, a troca de sala. */
  private atravessar(s: Sessao, e: Entidade, p: Presenca, ref: string): void {
    const alvo = destinoDaPonta(this.portais, ref, p.identidade, p.grupo, this.opcoesMundo.agora());
    if (typeof alvo === 'string') { this.avisar(s, { tipo: 'recusa', motivo: alvo }); return; }
    if (alvo.lugar === this.idLugar) { colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, celulaDoPortal(this.ctx, alvo))); return; }
    p.ficha = fichaAtualizada(p.ficha, e);
    this.trocar(s, p, alvo.lugar, { x: alvo.x, y: alvo.y }, null);
  }

  private nomeDoLugar(): string {
    return this.lugar.tipo === 'regiao' ? this.lugar.regiao.nome : this.lugar.tipo === 'masmorra' ? this.lugar.masmorra.nome : this.lugar.tipo === 'covil' ? this.lugar.covil.nome : this.reino.nome;
  }

  /** O lugar como o aviso o mostra (no Mundo contínuo, a zona onde a entidade está). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected descreverLugar(_e: Entidade | undefined): { lugar: string; nome: string; perigo: RegiaoDoMundo['perigo'] | 'dungeon'; pvp: boolean; andar?: { numero: number; total: number; torre?: boolean } } {
    const andar = this.ctx.fase.andar; // Marco 56 (D-209): o andar vai junto, e o lugar é o da masmorra (sem o andar).
    return { lugar: idBaseDoLugar(this.lugar), nome: this.nomeDoLugar(), perigo: this.lugar.tipo === 'regiao' ? this.lugar.regiao.perigo : 'dungeon', pvp: this.ctx.modo.fogoAmigo, ...(andar && andar.total > 1 && { andar: { ...andar } }) };
  }

  /** A região onde o ponto está (a da sala; no Mundo contínuo, a zona dele). Marco 54 (D-207). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected regiaoDe(_p: { x: number; y: number }): RegiaoDoMundo | null {
    return this.lugar.tipo === 'regiao' ? this.lugar.regiao : null;
  }

  /** D-178: quem entra encontra a fogueira do acampamento dele, se for aqui. */
  protected garantirAcampamentoDe(ficha: FichaDoMundo, e: Entidade): void {
    if (this.lugar.tipo === 'regiao') garantirAcampamento(this.estado, this.ctx, ficha, this.lugar.regiao.id, chaveDoDono(e), this.opcoesMundo.agora());
  }

  /** D-178: a fogueira acesa neste tique vai para a ficha do dono. */
  protected registrarAcampamentosDoTick(): void {
    if (this.lugar.tipo === 'regiao') registrarAcampamentos(this.eventosDoTick, this.lugar.regiao.id, (d) => this.fichaDoDono(d), this.opcoesMundo.agora(), this.estado.tick, this.ctx);
  }

  protected fichaDoDono(dono: string): FichaDoMundo | undefined {
    return [...this.presencas].find(([id]) => { const x = buscarEntidade(this.estado, id); return x && chaveDoDono(x) === dono; })?.[1].ficha;
  }

  protected avisar(s: Sessao, aviso: AvisoDoMundo): void {
    this.enviarPara(s, { t: 'mundo', aviso });
  }

  protected trocar(s: Sessao, p: Presenca, destino: string, chegada: Celula | null, instancia: string | null): void {
    if (this.despedidos.has(s.sessaoId) || this.pendencias.some((x) => x.tipo === 'trocar' && x.sessaoId === s.sessaoId)) return;
    this.pendencias.push(pendenciaDeTroca(this.estado, buscarEntidade(this.estado, s.entidadeId), { identidade: p.identidade, sessaoId: s.sessaoId, ficha: p.ficha, destino, chegada, instancia })); // D-169
  }

  private pertoDe(e: Entidade, tipo: string): boolean {
    const alcance = this.ctx.balance.economia.alcanceInteracao;
    return this.estado.objetos.some((o) => o.tipo === tipo && Math.max(Math.abs(o.x - e.x), Math.abs(o.y - e.y)) <= alcance);
  }

  protected regiaoAtual(e?: { x: number; y: number }): RegiaoDoMundo | null {
    if (this.lugar.tipo === 'regiao') return this.lugar.regiao;
    if (this.lugar.tipo === 'mundo') return e ? this.regiaoDe(e) : null;
    const id = this.lugar.tipo === 'masmorra' ? this.lugar.masmorra.id : this.lugar.covil.id;
    return estruturaDoDestino(this.reino, id)?.regiao ?? null;
  }

  custoDoPortal(alvo: RegiaoDoMundo, e?: { x: number; y: number }): number {
    const aqui = this.regiaoAtual(e);
    const distancia = aqui ? Math.max(Math.abs(aqui.gx - alvo.gx), Math.abs(aqui.gy - alvo.gy)) : 1;
    const regras = this.ctx.balance.mundo.portal;
    return regras.ouroBase + regras.ouroPorRegiao * distancia;
  }

  protected sessaoDaEntidade(id: EntidadeId): Sessao | undefined {
    return [...this.sessoes.values()].find((s) => s.entidadeId === id);
  }

  /** Os pedidos dos objetos (save, portal, porta, quadro), o dano no chefe do covil e a morte dele. */
  private lerEventos(): void {
    for (const ev of this.eventosDoTick) {
      if (ev.t === 'pedidoDoMundo') this.atenderPedido(ev.id, ev.tipo, ev.ref);
      else if (ev.t === 'impacto' && this.lugar.tipo === 'covil') this.anotarDano(ev.fonteId, ev.alvoId, ev.danoEfetivo ?? ev.dano);
      else if (ev.t === 'morreu' && this.danoNoChefe.has(ev.id)) this.lootDoCovil(ev.id);
      if (ev.t === 'morreu') this.aoMorrer(ev.id, ev.porId);
    }
    this.registrarAcampamentosDoTick(); // Marco 44 (15/11/2026, D-178): a fogueira acesa vai para a ficha do dono
  }

  private atenderPedido(entidadeId: EntidadeId, tipo: string, ref: string): void {
    const s = this.sessaoDaEntidade(entidadeId);
    const p = this.presencas.get(entidadeId);
    const e = buscarEntidade(this.estado, entidadeId);
    if (!s || !p || !e) return;
    const regiao = this.regiaoDe(e);
    if (tipo === 'pedra_save' && regiao) {
      p.ficha.vilaSalva = regiao.id;
      this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
      this.avisar(s, { tipo: 'salvo', vila: regiao.id });
    } else if (tipo === 'pedra_portal') {
      const destinos: DestinoDePortal[] = this.reino.regioes
        .filter((r) => r.vila && r.id !== regiao?.id && (p.ficha.descobertas.includes(`regiao:${r.id}`) || capitalDoAtlas(this.reino,r.id)))
        .map((r) => ({ regiao: r.id, nome: `${territorioDoLugar(this.reino,r.id).nome} · ${r.vila?.nome ?? r.nome}`, custo: this.custoDoPortal(r, e) }));
      const temPergaminho = e.bolsa?.mochila.some((m) => m.itemId === PERGAMINHO_RETORNO) ?? false;
      this.avisar(s, { tipo: 'portais', destinos, livreEm: p.ficha.portalLivreEm, temPergaminho });
    } else if (tipo === 'porta_estrutura' && regiao) {
      const estrutura = regiao.estruturas.find((x) => x.id === ref);
      if (!estrutura) return;
      descobrir(p.ficha, `${estrutura.destino.tipo}:${estrutura.destino.id}`);
      // A masmorra é instanciada: a do grupo (todos entram na mesma) ou a de quem está só; o covil é um só.
      this.trocar(s, p, `${estrutura.destino.tipo}:${estrutura.destino.id}`, null, instanciaDaEntrada(estrutura, p, this.estado.tick));
    } else if (tipo === 'caixa_acampamento' && ref === refDoAcampamento(chaveDoDono(e))) {
      const b = this.balcao(s, e, p); if (b) this.avisar(s, avisoDaCaixa(b));
    } else if (tipo === 'portal_temporario') {
      this.atravessar(s, e, p, ref);
    } else if (tipo === 'npc') {
      // Marco 30: o NPC atende pelo papel (o quadro de missões, o banco e o quadro de mercado).
      const b = this.balcao(s, e, p);
      if (!b) return;
      if (ref === 'missoes' || b.falante) {
        this.escoltas.garantir(this.estado, this.ctx, e, p.ficha, missoesPorId(this.reino));
        this.avisar(s, avisoDoQuadro(b));
      } else if (ref === 'banco') this.avisar(s, avisoDoBanco(b));
      else if (ref === 'mercado') this.pedirMercado(p, e, { a: 'mercado', op: 'listar', pagina: 0, busca: '' }, { item: null, ouro: 0 });
    }
  }

  /** Morto fora de dungeon: o túmulo já ficou; ao renascer, a sessão vai para a vila salva (se não for aqui). */
  private conferirMorte(s: Sessao, e: Entidade, p: Presenca): boolean {
    if (!this.ctx.modo.tumuloNaMorte) return false;
    if (e.morto) {
      p.morreu = true;
      return true;
    }
    if (!p.morreu) return false;
    p.morreu = false;
    const aqui = this.lugar.tipo === 'regiao' ? this.lugar.regiao.id : null;
    // Marco 44 (D-178): o acampamento (a fogueira); marco 53 (D-203): ou o que o jogador escolheu na tela da morte.
    const d = ondeRenascer(p.ficha, p.renascerEm, this.reino, this.opcoesMundo.agora());
    p.renascerEm = undefined;
    if (d.regiao === aqui && d.chegada) colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, d.chegada));
    return d.regiao === aqui ? false : (this.trocar(s, p, `regiao:${d.regiao}`, d.chegada, null), true);
  }

  /** D-169: no meio da passagem, vai à vizinha no mesmo ponto; ao entrar nela, pede a sala de lá pronta. */
  private conferirBorda(s: Sessao, e: Entidade, p: Presenca): boolean {
    if (!this.exterior || this.lugar.tipo !== 'regiao') return false;
    const la = vizinhaDaPassagem(this.reino, this.lugar.regiao, this.exterior, e);
    if (la && p.aquecida !== la.id) this.pendencias.push({ tipo: 'aquecer', identidade: p.identidade, lugar: `regiao:${la.id}` });
    p.aquecida = la?.id;
    const t = travessia(this.reino, this.lugar.regiao, this.exterior, e);
    if (t) this.trocar(s, p, `regiao:${t.destino.id}`, t.chegada, null);
    return t !== null;
  }

  /** Marco 57 (28/11/2026, D-210): as escadarias; quem pisa no fim troca de lugar e leva o grupo perto (mundo/escadas.ts). */
  private conferirEscadas(s: Sessao, e: Entidade, p: Presenca): void {
    const passo = passoDaEscada(this.reino, this.lugar, this.estado, this.ctx, e);
    if (!passo) return;
    if (passo.concluir && this.lugar.tipo === 'masmorra') this.recompensar(s, e, p, this.lugar.masmorra.nome, this.lugar.masmorra.id, this.lugar.masmorra.recompensa, this.lugar.masmorra.recargaH);
    const todos = [...this.sessoes.values()].flatMap((s2) => { const e2 = buscarEntidade(this.estado, s2.entidadeId), p2 = this.presencas.get(s2.entidadeId); return e2 && p2 ? [{ s: s2, e: e2, p: p2 }] : []; });
    const instancia = passo.estrutura ? instanciaDaEntrada(passo.estrutura, p, this.estado.tick) : passo.instancia === 'mesma' ? (this.opcoesMundo.instancia ?? null) : null;
    for (const j of quemVaiJunto(todos, e, this.ctx.balance.mundo.andares.raioDoGrupo, passo.estrutura ? p.grupo : undefined)) {
      if (passo.estrutura) descobrir(j.p.ficha, passo.destino);
      j.p.ficha = fichaAtualizada(j.p.ficha, j.e);
      this.trocar(j.s, j.p, passo.destino, passo.chegada, instancia);
    }
  }

  private dar(e: Entidade, itemId: string): void {
    const item = this.ctx.conteudo.itens.get(itemId);
    if (!item || !e.bolsa) return;
    if (!guardarItem(e.bolsa, item, 1, this.ctx.balance.inventario)) largarPerto(this.ctx, e.x, e.y, (x, y) => largarItem(this.estado, itemId, x, y, []));
  }

  private recompensar(s: Sessao, e: Entidade, p: Presenca, nome: string, id: string, itens: readonly string[], recargaH: number): void {
    const agora = this.opcoesMundo.agora();
    if (agora < (p.ficha.recargas[id] ?? 0)) {
      this.avisar(s, { tipo: 'recusa', motivo: 'masmorra_em_recarga' });
      return;
    }
    for (const itemId of itens) this.dar(e, itemId);
    p.ficha.recargas[id] = agora + recargaH * 3_600_000;
    this.progredir(s, p, { tipo: 'masmorra', masmorra: id });
    this.avisar(s, { tipo: 'recompensa', nome, itens: [...itens] });
  }

  private anotarDano(fonteId: EntidadeId, alvoId: EntidadeId, dano: number): void {
    if (this.lugar.tipo !== 'covil' || dano <= 0) return;
    const alvo = buscarEntidade(this.estado, alvoId);
    if (alvo?.preset !== this.lugar.covil.boss) return;
    // A invocação conta para o dono.
    const dono = buscarEntidade(this.estado, fonteId)?.invocacao?.donoId ?? fonteId;
    const mapa = this.danoNoChefe.get(alvoId) ?? new Map<EntidadeId, number>();
    mapa.set(dono, (mapa.get(dono) ?? 0) + dano);
    this.danoNoChefe.set(alvoId, mapa);
  }

  /** O chefe do covil caiu: cada um que causou a parte mínima tem o próprio sorteio; o chefe renasce no ritmo do covil. */
  private lootDoCovil(chefeId: EntidadeId): void {
    if (this.lugar.tipo !== 'covil') return;
    const covil = this.lugar.covil;
    const mapa = this.danoNoChefe.get(chefeId) ?? new Map<EntidadeId, number>();
    this.danoNoChefe.delete(chefeId);
    const total = [...mapa.values()].reduce((a, b) => a + b, 0);
    const minimo = (total * this.ctx.balance.mundo.covil.contribuicaoMinPct) / 100;
    for (const [id, dano] of mapa) {
      const e = buscarEntidade(this.estado, id);
      const s = this.sessaoDaEntidade(id);
      if (!e || !s || dano < minimo) continue;
      const p = this.presencas.get(id);
      if (p) this.progredir(s, p, { tipo: 'covil', covil: covil.id });
      const rng = criarRng(hashTexto(`${covil.id}:${chefeId}:${id}:${this.estado.tick}`));
      if (aleatorio(rng) * 100 >= covil.chanceDropPct) continue;
      this.dar(e, covil.dropExclusivo);
      this.avisar(s, { tipo: 'recompensa', nome: covil.nome, itens: [covil.dropExclusivo] });
    }
    const renascer = this.estado.tick + ticksDe(covil.renascerMin * 60_000);
    for (const r of this.estado.respawns) if (r.id === chefeId) r.noTick = Math.max(r.noTick, renascer);
  }

  // Marco 30 (30/10/2026, D-129): as ações do Mundo e o que o servidor entrega de volta.

  protected override aoAcaoDoMundo(s: Sessao, acao: AcaoDoMundo): void {
    const e = buscarEntidade(this.estado, s.entidadeId);
    const p = this.presencas.get(s.entidadeId);
    if (!e || !p) return;
    const b = this.balcao(s, e, p);
    switch (acao.a) {
      case 'missao':
        if (b) atenderMissao(b, acao);
        // Marco 38 (D-142): aceitar a escolta chama o protegido; abandonar o dispensa.
        if (acao.op === 'aceitar') this.escoltas.garantir(this.estado, this.ctx, e, p.ficha, missoesPorId(this.reino));
        if (acao.op === 'abandonar') this.escoltas.dispensar(this.estado, e.id, acao.id);
        break;
      case 'banco':
      case 'bancoOuro':
        if (b && acao.a === 'banco' && acao.caixa) atenderCaixa(b, acao, pertoDaCaixa(this.estado, this.ctx, e, chaveDoDono(e)));
        else if (b) atenderBanco(b, acao);
        break;
      case 'chat':
        atenderChat(this.social(p, e), this.participante(s, e, p), acao, this.limiteDoChat);
        break;
      case 'troca':
        atenderTroca(this.social(p, e), this.participante(s, e, p), acao, this.trocas, this.limiteDoChat);
        break;
      case 'grupo':
      case 'denunciar':
        this.pedirSocial(p, e, acao);
        break;
      case 'mercado':
        this.acaoDeMercado(s, e, p, acao);
        break;
      case 'portal':
        this.abrirPortal(s, e, p, { lugar: acao.lugar, x: acao.x, y: acao.y });
        break;
      case 'renascer': if (e.morto) p.renascerEm = acao.onde; break; // Marco 53 (D-203): a escolha da tela da morte
    }
    p.ficha = fichaAtualizada(p.ficha, e);
  }

  /** O servidor manda um aviso a quem está nesta sala (o chat do grupo, o convite, o grupo, o mercado). */
  entregar(identidade: string, aviso: AvisoDoMundo): boolean {
    const s = this.sessaoDaIdentidade(identidade);
    if (s) this.avisar(s, aviso);
    return s !== undefined;
  }

  /** O grupo do personagem mudou (o servidor guarda os grupos): a entidade passa a levá-lo. */
  definirGrupo(identidade: string, grupo: string | null): boolean {
    const s = this.sessaoDaIdentidade(identidade);
    const p = s ? this.presencas.get(s.entidadeId) : undefined;
    const e = s ? buscarEntidade(this.estado, s.entidadeId) : undefined;
    if (!p || !e) return false;
    p.grupo = grupo;
    e.grupo = grupo;
    return true;
  }

  /** Aplica o resultado de um pedido do mercado (a devolução, a compra, as vendas recebidas). false = não está aqui. */
  concluirMercado(identidade: string, r: ResultadoDoMercado): boolean {
    const s = this.sessaoDaIdentidade(identidade);
    const e = s ? buscarEntidade(this.estado, s.entidadeId) : undefined;
    const p = s ? this.presencas.get(s.entidadeId) : undefined;
    if (!e?.bolsa || !p) return false;
    e.bolsa.ouro += r.ouro;
    p.ficha.banco.ouro += r.ouroNoBanco;
    for (const m of r.itens) {
      const item = this.ctx.conteudo.itens.get(m.itemId);
      if (item && !guardarItem(e.bolsa, item, m.qtd, this.ctx.balance.inventario, m.ref)) {
        largarPerto(this.ctx, e.x, e.y, (x, y) => largarItem(this.estado, m.itemId, x, y, [], m.qtd, undefined, m.ref));
      }
    }
    p.ficha = fichaAtualizada(p.ficha, e);
    return true;
  }

  /** 02/11/2026: apenas estado público; o coordenador verifica a filiação à party. */
  visaoParty(identidade: string): import('./avisos').VisaoExternaParty | null {
    const s = this.sessaoDaIdentidade(identidade);
    // Recorta antes de clonar: observar uma vila não deve copiar todos os monstros e inventários da região.
    return s ? { lugar: this.idLugar, idLocal: s.entidadeId, estado: estadoPublico(this.visaoDe(s, this.estado)) } : null;
  }

  private sessaoDaIdentidade(identidade: string): Sessao | undefined {
    for (const s of this.sessoes.values()) if (this.presencas.get(s.entidadeId)?.identidade === identidade) return s;
    return undefined;
  }

  private balcao(s: Sessao, e: Entidade, p: Presenca): Balcao | null {
    const bolsa = e.bolsa;
    if (!bolsa) return null;
    const rz = this.regiaoDe(e);
    const vila = rz?.vila ? rz.id : null;
    const fonte = fonteDeMissoesPerto(this.estado, e, this.ctx.balance.economia.alcanceInteracao, vila);
    const andarilho = fonte?.andarilho ? rz?.andarilhos?.find((a) => a.id === fonte.andarilho) : undefined;
    return {
      ctx: this.ctx, reino: this.reino, e, bolsa, ficha: p.ficha, vila, fonte: fonte?.fonte ?? null,
      ...(andarilho ? { falante: { nome: andarilho.nome, fala: andarilho.fala } } : {}),
      agora: this.opcoesMundo.agora(), perto: (papel) => this.pertoDoNpc(e, papel), avisar: (a) => { this.avisar(s, a); }, dar: (itemId) => { this.dar(e, itemId); },
      // Fora do tick: os eventos de nível não vão ao cliente (o estado leva o nível novo).
      darXp: (xp) => { concederXpDeProgressao(e, this.ctx, xp, this.estado.tick, []); },
    };
  }

  private pertoDoNpc(e: Entidade, papel: PapelNpc): boolean {
    const alcance = this.ctx.balance.economia.alcanceInteracao;
    // Marco 38 (D-142): o mercado é uma loja (a do reino e os anúncios no mesmo balcão).
    return this.estado.objetos.some((o) => (o.tipo === 'npc' || o.tipo === 'loja') && o.ref === papel && Math.max(Math.abs(o.x - e.x), Math.abs(o.y - e.y)) <= alcance);
  }

  private participante(s: Sessao, e: Entidade, p: Presenca): Participante {
    return { sessaoId: s.sessaoId, e, identidade: p.identidade, avisar: (a) => { this.avisar(s, a); } };
  }

  private participantes(): Participante[] {
    return [...this.sessoes.values()].flatMap((s) => { const e = buscarEntidade(this.estado, s.entidadeId); const p = this.presencas.get(s.entidadeId); return e && p ? [this.participante(s, e, p)] : []; });
  }

  private social(p: Presenca | null = null, e: Entidade | null = null): SalaSocial {
    // Marco 54 (D-207): o chat da região é de quem está na mesma zona (`mesmaRegiao`).
    return { ctx: this.ctx, agora: this.opcoesMundo.agora(), participantes: () => this.participantes(), mesmaRegiao: (a, b) => this.regiaoDe(a)?.id === this.regiaoDe(b)?.id, pedirAoServidor: (acao) => { if (p && e) this.pedirSocial(p, e, acao); } };
  }

  private pedirSocial(p: Presenca, e: Entidade, acao: AcaoSocial): void {
    this.pendencias.push({ tipo: 'social', identidade: p.identidade, nome: e.nome, lugar: this.idLugar, acao });
  }

  private pedirMercado(p: Presenca, e: Entidade, acao: Extract<AcaoDoMundo, { a: 'mercado' }>, reserva: { item: ItemNaMochila | null; ouro: number }): void {
    this.pendencias.push({ tipo: 'mercado', identidade: p.identidade, nome: e.nome, acao, reserva });
  }

  /** O mercado: a sala confere e reserva (o item e a taxa do anúncio, o ouro da compra); o servidor faz o resto. */
  private acaoDeMercado(s: Sessao, e: Entidade, p: Presenca, acao: Extract<AcaoDoMundo, { a: 'mercado' }>): void {
    const bolsa = e.bolsa;
    if (!bolsa) return;
    if (!this.pertoDoNpc(e, 'mercado')) {
      this.avisar(s, { tipo: 'recusa', motivo: 'longe' });
      return;
    }
    const reserva = reservaDoMercado(bolsa, acao, this.ctx.balance.mundo.mercado);
    if (typeof reserva === 'string') this.avisar(s, { tipo: 'recusa', motivo: reserva });
    else this.pedirMercado(p, e, acao, reserva);
  }

  /** Um monstro caiu: as missões de caça de quem o derrubou (ou do dono da invocação) e do grupo dele por perto. */
  private aoMorrer(id: EntidadeId, porId: EntidadeId | null): void {
    const p = this.presencas.get(id), e = buscarEntidade(this.estado,id);
    if (p && e?.bolsa && this.lugar.tipo === 'masmorra') {
      const dungeon = this.lugar.masmorra.id;
      p.ficha.mortesDungeon ??= {};
      p.ficha.mortesDungeon[dungeon] = (p.ficha.mortesDungeon[dungeon] ?? 0) + 1;
      e.bolsa.mortesNaDungeon = p.ficha.mortesDungeon[dungeon];
      p.ficha = fichaAtualizada(p.ficha,e);
      this.pendencias.push({tipo:'gravar',identidade:p.identidade,ficha:p.ficha});
    }
    this.contarChefeDaDungeon(id);
    const preset = this.estado.respawns.find((r) => r.id === id)?.preset;
    const matador = porId ? buscarEntidade(this.estado, porId) : undefined;
    const dono = matador?.invocacao ? buscarEntidade(this.estado, matador.invocacao.donoId) : matador;
    if (!preset || !dono?.bolsa) return;
    const fato: FatoDeMissao = { tipo: 'abate', preset, regiao: this.regiaoAtual(dono)?.id ?? null };
    const raio = this.ctx.modo.partilhaXp?.raio ?? 0;
    for (const s of this.sessoes.values()) {
      const e = buscarEntidade(this.estado, s.entidadeId);
      const p = this.presencas.get(s.entidadeId);
      if (!e || !p) continue;
      const doGrupo = !!dono.grupo && e.grupo === dono.grupo && Math.max(Math.abs(e.x - dono.x), Math.abs(e.y - dono.y)) <= raio;
      if (e === dono || doGrupo) this.progredir(s, p, fato);
    }
  }

  /** 08/11/2026 (D-138): o chefe da masmorra caiu: conta mais uma vez para cada um na instância (o XP já foi dado). */
  private contarChefeDaDungeon(id: EntidadeId): void {
    if (this.lugar.tipo !== 'masmorra') return;
    const masmorra = this.lugar.masmorra;
    if (buscarEntidade(this.estado, id)?.preset !== masmorra.boss) return;
    for (const s of this.sessoes.values()) {
      const e = buscarEntidade(this.estado, s.entidadeId);
      const p = this.presencas.get(s.entidadeId);
      if (!e?.bolsa || !p) continue;
      p.ficha.chefesDungeon ??= {};
      const vezes = (p.ficha.chefesDungeon[masmorra.id] ?? 0) + 1;
      p.ficha.chefesDungeon[masmorra.id] = vezes;
      e.bolsa.dungeonChefe = { preset: masmorra.boss, vezes };
      p.ficha = fichaAtualizada(p.ficha, e);
      this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
    }
  }

  private progredir(s: Sessao, p: Presenca, fato: FatoDeMissao): void {
    for (const { ativa, meta } of progredirMissoes(p.ficha, missoesPorId(this.reino), fato)) {
      this.avisar(s, { tipo: 'missao', id: ativa.id, progresso: ativa.progresso, meta });
    }
  }
}
