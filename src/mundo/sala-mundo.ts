import { consultarDeposito } from '../progression/caderno-oficios';
import { soltarResgates } from './resgate-saque';
import { conferirBancas, andarMercadoresDeSaida, partirMercador } from './partida-mercador';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { donoDoAcampamento } from './acampamento';
import { atenderCaixa } from './acampamento-sala';
import { ondeRenascer, type LugarDeRenascer } from './renascer';
import { versaoDoConteudo, type MensagemCliente } from '../arena/protocolo';
import type { RegistroDeAcampamentos } from './sala-de-acampamentos';
import { PERGAMINHO_RETORNO } from './sala-de-portais';
import { SalaDeSaidas } from './sala-de-saidas';
import { type EntradaDePersonagem, type OpcoesSala, type Sessao } from '../arena/sala';
import { estadoPublico } from '../arena/estado-publico';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import { definirGrupoDaComitiva, soltarComitiva } from './comitiva';
import { conferirPersonagem, previaDoPersonagem } from '../coop/personagem';
import type { Celula, EntidadeId } from '../core/comandos';
import { modoPorId, type Conteudo } from '../core/conteudo';
import { buscarEntidade, clonarEstado } from '../core/estado';
import { aleatorio, criarRng, hashTexto } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { equipeDeEntrada } from '../modos/regras';
import { concederXpDeProgressao } from '../progression/nivel';
import { guardarItem } from '../progression/inventario';
import { instanciaDaEntrada, passoDaEscada, quemVaiJunto } from './escadas';
import { novoObjeto } from '../world/objeto-novo';
import { eventoDaRegiao, type EventoAtivo } from './eventos-mundo';
import { conferirFocosENoite, conferirSonoDoCovil, PREFIXO_SAQUE_NOTURNO } from './noite';
import type { ModoDeJogo } from '../modos/modo';
import { largarItem, largarPerto } from '../world/objetos';
import type { AcaoDoMundo } from './acoes';
import type { AvisoDoMundo, MotivoDoMundo } from './avisos';
import { guardarExcedente } from './banco';
import { idDoInimigo } from '../world/populacao';
import { interlocutorDoBalcao, atenderBanco, atenderMissao, avisoDoBanco, avisoDoQuadro, missoesPorId, type Balcao } from './balcao';
import { LimiteDoChat } from './chat';
import { reservaDoMercado } from './mercado';
import { EncontrosDeMissao } from './encontros-de-missao';
import { conferirArvores, type FloraDoLugar } from './encontros-de-arvores';
import { ErrantesDaRegiao } from './errantes';
import { EscoltasDaRegiao } from './escoltas';
import type { PortaisTemporarios } from './portais-temporarios';
import { destinosDosPortais } from './destinos-portais';
import { celulaDoMercador, chegadaNaPedra, escondidasReveladas, lugarAoAcaso, pendenciaDeTroca, travessia, vizinhaDaPassagem } from './sala-viagem';
import { aplicarBagagem } from './bagagem';
import { abateDeMissao, progredirMissoes, type FatoDeMissao } from './missoes-mundo';
import type { AcaoSocial } from './pendencias';
import { atenderChat, atenderTroca, cancelarTrocaDe, limparTrocas, type Participante, type SalaSocial } from './sala-social';
import { TrocasDaSala } from './troca';
import { descobrir, fichaAposMorteNaDungeon, fichaAposChefeDaDungeon, fichaAtualizada, progressoMasmorras, type FichaDoMundo } from './ficha-mundo';
import { ID_LUGAR_MUNDO, idBaseDoLugar, montarLugar, type Lugar, type LugarMontado } from './lugares';
import { acenderTocha, REF_ERRANTE } from './objetos-mundo';
import { aplicarEstoqueDaDungeon, rodadaDaLoja } from './lojas-mundo';
import { territorioDoLugar, estruturaDoDestino, type PapelNpc, type Reino, type RegiaoDoMundo } from './reino';
import type { ExteriorGerado } from '../world/gerador-exterior';
export const MODO_MUNDO = 'mundo';
export { PERGAMINHO_RETORNO };
export type { RegistroDeAcampamentos } from './sala-de-acampamentos';
import type { Aventureiro } from './expedicao-sino';
import { SinosDaSala, ExpedicoesReino } from './expedicoes-reino';
import { ID_VESPERA, REF_SINO, type PedidoSino } from './ultimo-sino';
import { recalcularFicha as recalcularTempera } from '../progression/derivados';
export interface OpcoesSalaMundo {
  donoPresente?: (id:string)=>boolean;
  registrarTroca?: import('./sala-social').SalaSocial['registrarTroca'];
  sino?:ExpedicoesReino;
  convocarSino?:(j:Aventureiro)=>void;
  lote?: import('../progression/estoques').ObterLote;
  nivelDoAcampamento?: (identidade: string) => number | undefined;
  amigos?: (social: string) => { id: string; nome: string }[];
  contaSocial?: (conta: string) => string;
  nomeDaParty?: (identidade: string) => string | undefined;
  grupoDoAcampado?: (identidade: string) => string | null;
  codigoDoJogador?: (conta: string) => string;
  acampados?: Map<string, RegistroDeAcampamentos>;
  gravarAcampamentosAusentes?: (registro: RegistroDeAcampamentos) => void;
  semente: number;
  canal?: number;
  /** Relógio de parede do servidor (ms): as recargas das masmorras e do portal valem entre sessões. */
  agora: () => number;
  /** O molde pronto evita gerar a região inteira a cada sala nova. */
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
  visita?: string;
  passes?: Record<string, number> | undefined;
  proximoVencimento?: number;
  interlocutor?: string;
  identidade: string;
  ficha: FichaDoMundo;
  /** Morreu fora de dungeon: ao renascer, volta onde escolheu (marco 53, D-203: `renascerEm`; sem escolha, a vila salva). */
  morreu: boolean; renascerEm?: LugarDeRenascer | undefined;
  /** Marco 30: o grupo do Mundo (o servidor define; null fora de grupo). */
  grupo: string | null;
  /** Marco 41 (D-169): a vizinha cuja sala já foi aquecida nesta ida à passagem. */
  aquecida?: string | undefined;
}
export class SalaMundo extends SalaDeSaidas {
  readonly canal: number;
  private readonly exterior: ExteriorGerado | null;
  /** Marco 30: o evento da região em curso e o modo sem ele (a lua sangrenta troca o modo enquanto dura). */
  protected evento: EventoAtivo | null = null;
  protected readonly modoDaRegiao: ModoDeJogo;
  /** Dano no chefe do covil por jogador (a contribuição do loot). */
  private readonly falhasCovil = new Set<EntidadeId>();
  private readonly danoNoChefe = new Map<EntidadeId, Map<EntidadeId, number>>();
  private readonly trocas = new TrocasDaSala();
  private readonly limiteDoChat: LimiteDoChat;
  private readonly limiteDoMercado: LimiteDoChat;
  private readonly errantes: ErrantesDaRegiao;
  private readonly encontros = new EncontrosDeMissao();
  private readonly frente:SinosDaSala;
  private readonly aventureiros=new Map<string,Aventureiro>();
  private readonly zonasCentrais=new Set<string>();
  protected pontoSino(p:{regiao:string;x:number;y:number}):Celula|null {
    return this.idLugar==='regiao:'+p.regiao ? {x:p.x,y:p.y}:null;
  }
  private cenaSino(){
    return {estado:this.estado,ctx:this.ctx,vespera:this.idLugar===ID_VESPERA,ponto:this.pontoSino.bind(this)};
  }
  private acaoSino(s:Sessao,p:Presenca,a:PedidoSino) {
    this.frente.agir(this.cenaSino(),p.identidade,a,j=>this.opcoesMundo.convocarSino?.(j),(destino,local)=>{
      const e=buscarEntidade(this.estado,s.entidadeId);
      if(!e||e.morto||this.ocupadoParaPartida(e.id))return;
      Object.assign(p.ficha,fichaAtualizada(p.ficha,e));
      this.trocar(s,p,destino,local,destino===ID_VESPERA?p.ficha.sino?.expedicao??null:null);
    });
  }
  private readonly escoltas: EscoltasDaRegiao;
  private rodadaDaLoja = Number.NaN; // D-144: a rodada do estoque aplicado à loja da dungeon
  /** Marco 54 (26/11/2026, D-207): no Mundo contínuo, as estruturas de todas as regiões (em coordenadas do atlas). */
  protected readonly regiaoDoAtlas: RegiaoDoMundo | null;
  constructor(
    readonly reino: Reino,
    lugar: Lugar,
    conteudo: Conteudo,
    opcoesMundo: OpcoesSalaMundo,
  ) {
    const molde = opcoesMundo.molde;
    const montado = molde ? { ...molde, estado: clonarEstado(molde.estado) } : montarLugar(conteudo, reino, lugar, modoPorId(conteudo, MODO_MUNDO));
    const opcoes: OpcoesSala = { semente: opcoesMundo.semente, versaoConteudo: opcoesMundo.versaoConteudo ?? versaoDoConteudo(), reservaReconexaoMs: montado.ctx.balance.mundo.reconexaoS * 1000 };
    super(montado.ctx, opcoes, montado.estado, lugar, opcoesMundo);
    this.sincronizarCalendario();
    this.frente=new SinosDaSala(opcoesMundo.sino??new ExpedicoesReino(undefined,opcoesMundo.agora));
    for(const r of reino.regioes)if(territorioDoLugar(reino,r.id).id==='reino_central')this.zonasCentrais.add(r.id);
    this.canal = opcoesMundo.canal ?? 1;
    this.exterior = montado.exterior;
    const chat = this.ctx.balance.mundo.chat;
    this.limiteDoChat = new LimiteDoChat(chat.porJanela, chat.janelaS * 1000);
    const pedidos = this.ctx.balance.mundo.mercado.pedidos;
    this.limiteDoMercado = new LimiteDoChat(pedidos.porJanela, pedidos.janelaS * 1000); // D-231
    this.modoDaRegiao = this.ctx.modo;
    this.errantes = new ErrantesDaRegiao(this.exterior?.rotas ?? []);
    this.regiaoDoAtlas = montado.regiaoDoAtlas ?? null;
    this.escoltas = new EscoltasDaRegiao(lugar.tipo === 'regiao' ? lugar.regiao : this.regiaoDoAtlas);
    this.renovarLojaDaDungeon();
    conferirBancas(this.estado,this.ctx,opcoesMundo.agora(),opcoesMundo.lote);
  }
  /** A sala vazia expira antes do saque. Aguarde a coleta ou o prazo, de dia e à noite. */
  override manterSalaVazia(): boolean {
    return this.estado.objetos.some(o => o.tipo === 'tumulo' ? o.itens.length > 0 : o.tipo === 'item' && o.objetoId.startsWith(PREFIXO_SAQUE_NOTURNO));
  }
  protected override criarPersonagem(_msg: Extract<MensagemCliente, { t: 'entrar' }>, jogadorId: string, entidadeId: EntidadeId, _n: number, identidade: string | null): EntradaDePersonagem {
    const reserva = identidade ? this.reservas.get(identidade) : undefined;
    if (!identidade || !reserva) return { ok: false, motivo: 'personagem_invalido' };
    guardarExcedente(reserva.ficha.banco, reserva.ficha.personagem.bolsa, this.ctx.balance.economia.ouroMax); // D-231
    const r = conferirPersonagem(reserva.ficha.personagem, this.ctx, entidadeId, jogadorId, this.estado.tick);
    if (!r) return { ok: false, motivo: 'personagem_invalido' };
    this.reservas.delete(identidade);
    const e = r.entidade;
    e.controlador = 'remoto';
    const saldo = reserva.ficha.personagem.bolsa.ouro;
    if (e.bolsa && Number.isSafeInteger(saldo) && saldo < 0) e.bolsa.ouro = saldo;
    if(e.bolsa) e.bolsa.mortesNaDungeon = this.lugar.tipo === 'masmorra' ? reserva.ficha.mortesDungeon?.[this.lugar.masmorra.id] ?? 0 : 0;
    // 08/11/2026 (D-138): o chefe desta masmorra e quantas vezes já caiu para o personagem (o XP dele cai pela metade).
    if (e.bolsa && this.lugar.tipo === 'masmorra') e.bolsa.dungeonChefe = { preset: this.lugar.masmorra.boss, vezes: reserva.ficha.chefesDungeon?.[this.lugar.masmorra.id] ?? 0 };
    else if (e.bolsa) delete e.bolsa.dungeonChefe;
    e.equipe = equipeDeEntrada(this.ctx.modo, jogadorId, this.estado);
    if (reserva.grupo) e.grupo = reserva.grupo;
    const origem = this.chegadaDaCidade(reserva.chegada ?? chegadaNaPedra(this.exterior), reserva.ficha) ?? this.ctx.fase.spawns[0] ?? { x: 1, y: 1 };
    this.protegerChegada(e, origem);
    colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, origem));
    this.estado.entidades.push(e);
    const novos = soltarComitiva(this.estado, this.ctx, e, reserva.comitiva, this.eventosDoTick, reserva.decorridoTicks); // D-144
    if (reserva.viagem) aplicarBagagem(this.estado, this.ctx, e, reserva.viagem, reserva.decorridoTicks, (id) => novos.get(id) ?? e.id); // D-169
    const ficha = { ...reserva.ficha, descobertas: [...reserva.ficha.descobertas] };
    this.presencas.set(entidadeId, { identidade, ficha, morreu: false, grupo: reserva.grupo });
    this.restaurarDoJogador(ficha, e, identidade);
    if(ficha.sino?.arma){e.temperaSino=ficha.sino.arma;recalcularTempera(e,this.ctx);}
    this.protegerViajante(e, reserva.viagem);
    return { ok: true, previa: previaDoPersonagem(e, r.alteracoes, this.ctx.modo.id, this.ctx.balance.versao) };
  }
  protected override aoEntrar(s: Sessao): void {
    const p = this.presencas.get(s.entidadeId);
    if (!p) return;
    const e=buscarEntidade(this.estado,s.entidadeId);
    if(e){
      const j:Aventureiro={p,e,central:()=>{
        const r=this.regiaoAtual(e);
        return !!r && !s.partida && (this.idLugar===ID_VESPERA||this.zonasCentrais.has(r.id));
      },naTaverna:()=>p.interlocutor==='missoes' && !!this.regiaoAtual(e)?.vila && this.pertoDoNpc(e,'missoes'),avisar:a=> { this.avisar(s,a); }};
      this.frente.registrar(j,this.cenaSino());
      this.aventureiros.set(s.entidadeId,j);
      if(j.central()) this.frente.informar(this.cenaSino(),j);
    }
    this.informarVilas(s, p);
    this.avisar(s, { tipo: 'calendario', agora: this.opcoesMundo.agora() });
    this.avisarAcampamentos(s, p);
    const aqui = this.descreverLugar(buscarEntidade(this.estado, s.entidadeId));
    if (this.lugar.tipo === 'masmorra' && !p.ficha.masmorrasVisitadas.includes(this.lugar.masmorra.id)) {
      p.ficha.masmorrasVisitadas = [...p.ficha.masmorrasVisitadas, this.lugar.masmorra.id];
    }
    this.avisar(s, { tipo: 'progressoMasmorras', masmorras: progressoMasmorras(p.ficha) });
    if (descobrir(p.ficha, aqui.lugar)) this.avisar(s, { tipo: 'descoberta', lugar: aqui.lugar, nome: aqui.nome });
    this.avisar(s, { tipo: 'lugar', ...aqui, canal: this.canal,
      vilaSalva: p.ficha.vilaSalva, descobertas: [...p.ficha.descobertas] });
    if (this.evento) this.avisar(s, { tipo: 'evento', ...this.evento });
  }
  protected override aoRemoverSessao(s: Sessao): void {
    this.interromperDesafio(s.entidadeId);
    cancelarTrocaDe(this.social(), s.entidadeId, this.trocas);
    this.retornos.esquecer(this.estado, s.entidadeId);
    const p = this.presencas.get(s.entidadeId);
    if (p) for (const l of [this.limiteDoChat, this.limiteDoMercado]) l.esquecer(p.identidade);
    if(p)this.frente.remover(p.identidade,this.aventureiros.get(s.entidadeId)?.e);
    this.aventureiros.delete(s.entidadeId);
    this.cargueiros.dispensar(this.estado, s.entidadeId);
    this.caixaSelecionada.delete(s.entidadeId);
    this.portoesPorJogador.delete(s.entidadeId);
    this.presencas.delete(s.entidadeId);
    if (this.despedidos.delete(s.sessaoId) || !p) return;
    // Saiu do jogo (sem troca): a progressão fica; a posição volta à vila salva na próxima entrada.
    this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
  }
  protected override depoisDoTick(): void {
    this.cargueiros.conferir(this.estado, this.eventosDoTick, this.ctx.balance.mundo.cargueiro.taxa, (id, aviso) => {
      const s = this.sessaoDaEntidade(id);
      if (s) this.avisar(s, aviso);
    });
    this.lerEventos();
    if(this.estado.tick%ticksDe(1000)===0) {
      this.frente.atualizar(this.cenaSino(),[...this.aventureiros.values()]);
    }
    this.recolherAusentes(); // D-231: o corpo de quem caiu sai do mundo antes da sessão
    if (this.estado.tick % CONFERIR_EVENTO_TICKS === 0) {
      this.sincronizarCalendario();
      this.conferirDefesas();
    }
    for (const s of [...this.sessoes.values()]) {
      if (s.partida) continue;
      const e = buscarEntidade(this.estado, s.entidadeId);
      const p = this.presencas.get(s.entidadeId);
      if (!e || !p) continue;
      this.conferirVilas(s, e, p);
      if (e.bolsa?.projetosOficio?.meta && this.estado.tick%ticksDe(1000)===0) consultarDeposito(this.ctx,e.bolsa,p.ficha.banco.itens);
      this.conferirSono(e);
      if (e.nascimentoNoPortao && (Math.hypot(e.px - e.nascimentoNoPortao.x, e.py - e.nascimentoNoPortao.y) > 10 || this.eventosDoTick.some(ev => (ev.t === 'impacto' && ev.fonteId === e.id && ev.alvoId !== e.id) || (ev.t === 'acaoIniciada' && ev.atorId === e.id && ev.alvoId !== null && ev.alvoId !== e.id && resolverHabilidade(this.ctx, ev.chave)?.politicaAlvo === 'hostil')))) delete e.nascimentoNoPortao;
      if (this.estado.tick % CONFERIR_EVENTO_TICKS === 0 && !e.morto) this.pedraDaAbertura(e, p.ficha);
      if (e.bolsa && guardarExcedente(p.ficha.banco, e.bolsa, this.ctx.balance.economia.ouroMax)) this.avisar(s, { tipo: 'recusa', motivo: 'ouro_no_banco' });
      Object.assign(p.ficha, fichaAtualizada(p.ficha, e));
      if (e.sono || e.quedaPortal || e.bonecoAte) continue;
      if (this.conferirMorte(s, e, p) || this.conferirBorda(s, e, p)) continue;
      this.conferirEscadas(s, e, p);
      this.conferirEscondidas(s, e, p);
    }
    if (this.estado.tick % CONFERIR_EVENTO_TICKS === 0) {
      if (this.trocas.todas().length > 0) limparTrocas(this.social(), this.trocas); // D-144: a troca abandonada
      this.renovarLojaDaDungeon();
      this.conferirEvento();
      conferirBancas(this.estado,this.ctx,this.opcoesMundo.agora(),this.opcoesMundo.lote);
      this.conferirFocos();
    }
    andarMercadoresDeSaida(this.estado);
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
    partirMercador(this.estado, this.ctx, ID_MERCADOR_ERRANTE);
    this.ctx = { ...this.ctx, modo: { ...this.ctx.modo, lootPct: this.modoDaRegiao.lootPct ?? 100 } };
    const antes = this.evento;
    this.evento = agora;
    if (agora?.evento === 'lua_sangrenta') {
      const lootPct = ((this.modoDaRegiao.lootPct ?? 100) * this.ctx.balance.mundo.eventos.luaLootPct) / 100;
      this.ctx = { ...this.ctx, modo: { ...this.ctx.modo, lootPct } };
    } else if (agora?.evento === 'mercador_errante') {
      const c = celulaDoMercador(this.estado, this.ctx);
      if (c) {
        agora.mercador = c;
        this.estado.objetos.push(novoObjeto(ID_MERCADOR_ERRANTE, 'loja', c.x, c.y, { ref: REF_ERRANTE, fimVisita: agora.fim, itens: [...territorioDoLugar(this.reino, this.lugar.regiao.id).mercadorErrante] }));
      } else this.evento = null;
    }
    if (antes || this.evento) for (const s of this.sessoes.values()) this.avisar(s, { tipo: 'evento', ...(this.evento ?? { evento: null, fim: 0 }) });
  }
  /**
   * 08/11/2026 (D-138): os focos elementais acendem e apagam pela janela (mundo/focos.ts), sem aviso. Marco 42
   * (15/11/2026, D-176): e a noite (mundo/noite.ts): o escuro da região vai no modo, e os monstros da noite chegam.
   */
  protected conferirFocos(): void {
    if (this.lugar.tipo === 'regiao') this.ctx = conferirFocosENoite(this.estado, this.ctx, this.lugar.regiao, this.opcoesMundo.agora());
    else if (this.lugar.tipo === 'covil') conferirSonoDoCovil(this.estado, this.ctx, this.opcoesMundo.agora()); // D-178
  }
  protected floraEm(p: Celula): FloraDoLugar | null { return this.regiaoDe(p); }
  /** Marco 38 (D-142): os errantes andam, as escoltas são conferidas e as conjurações da Pedra de retorno acabam. */
  private servicosDoTick(): void {
    this.errantes.andar(this.estado, this.ctx);
    if (this.estado.tick % 30 === 0) this.sincronizarPortais();
    if (this.estado.tick % 15 === 0) {
      const jogadores = [...this.presencas.keys()].flatMap(id => {
        const e = buscarEntidade(this.estado, id);
        return e && vivo(e) ? [e] : [];
      });
      conferirArvores(this.estado, this.ctx, jogadores, this.opcoesMundo.semente, p => this.floraEm(p));
      this.encontros.atualizar(this.estado, this.ctx, this.lugar, this.idLugar + '/' + String(this.opcoesMundo.instancia ?? this.canal),
        this.opcoesMundo.agora(), jogadores, e => this.lugar.tipo === 'masmorra' ? this.regiaoAtual() : this.regiaoDe(e), (aviso) => {
          for (const s of this.sessoes.values()) this.avisar(s, aviso);
        });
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
    for (const { entidadeId, fim: resultado, destino } of this.retornos.conferir(this.estado, this.ctx)) {
      const s = this.sessaoDaEntidade(entidadeId);
      const p = this.presencas.get(entidadeId);
      const e = buscarEntidade(this.estado, entidadeId);
      if (!s || !p || !e) continue;
      // A barraca pode expirar ou deixar de ser compartilhada durante a conjuração.
      const acampando = resultado === 'concluido' && (destino?.startsWith('acampamento:') || destino?.startsWith('barraca:'));
      const ponto = acampando ? this.acampamentosDeRetorno(p).find(a => a.destino === destino) : undefined;
      const fim = acampando && !ponto ? 'cancelado' : resultado;
      this.avisar(s, { tipo: 'retorno', fim });
      if (fim !== 'concluido') this.dar(e, PERGAMINHO_RETORNO);
      Object.assign(p.ficha, fichaAtualizada(p.ficha, e));
      if (ponto) this.irAoAcampamento(s, e, p, ponto);
      else if (fim === 'concluido') this.chegarPeloPortal(s, p, destino ?? p.ficha.vilaSalva);
      else if (fim === 'desviado') {
        const destino = lugarAoAcaso(this.reino, this.regiaoAtual(e)?.id ?? p.ficha.vilaSalva, `${p.identidade}:${this.estado.tick}`);
        if (destino) this.trocar(s, p, `regiao:${destino.regiao.id}`, destino.chegada, null);
      }
    }
  }
  private renovarLojaDaDungeon(): void {
    if (this.lugar.tipo === 'regiao' || this.lugar.tipo === 'mundo') return;
    const rodada = rodadaDaLoja(this.opcoesMundo.agora(), this.ctx.balance.mundo);
    if (rodada === this.rodadaDaLoja) return;
    this.rodadaDaLoja = rodada;
    const d = this.lugar.tipo === 'masmorra' ? this.lugar.masmorra : this.lugar.covil;
    aplicarEstoqueDaDungeon(this.estado.objetos, this.ctx, territorioDoLugar(this.reino, d.id), d, rodada, this.opcoesMundo.lote);
  }
  /** Marco 30 (D-129): a estrutura escondida perto de quem passa entra no mapa (mundo/sala-viagem.ts). */
  private conferirEscondidas(s: Sessao, e: Entidade, p: Presenca): void {
    const r = this.lugar.tipo === 'regiao' ? this.lugar.regiao : this.regiaoDoAtlas;
    for (const d of r ? escondidasReveladas(r, e, p.ficha, this.ctx.balance) : []) this.avisar(s, { tipo: 'descoberta', ...d });
  }
  protected override aoViajar(s: Sessao, destino: string, pagamento: 'ouro' | 'pergaminho'): void {
    const eu = buscarEntidade(this.estado,s.entidadeId);
    if (s.partida || eu?.sono || eu?.quedaPortal || eu?.bonecoAte) return;
    const motivo = this.viajar(s, destino, pagamento);
    if (motivo) this.avisar(s, { tipo: 'recusa', motivo });
  }
  private viajar(s: Sessao, destino: string, pagamento: 'ouro' | 'pergaminho'): MotivoDoMundo | null {
    const e = buscarEntidade(this.estado, s.entidadeId);
    const p = this.presencas.get(s.entidadeId);
    const bolsa = e?.bolsa;
    if (!e || !p || !bolsa || !vivo(e)) return null;
    if (this.despedidos.has(s.sessaoId) || this.pendencias.some(x => x.tipo === 'trocar' && x.sessaoId === s.sessaoId)) return null;
    if (pagamento === 'pergaminho' && destino === 'ultima_vila_salva') destino = p.ficha.vilaSalva;
    if (pagamento === 'pergaminho') {
      if (!this.cidadeDeRetorno(p, destino) && !this.acampamentosDeRetorno(p).some(a => a.destino === destino)) return 'destino_invalido';
      const i = bolsa.mochila.findIndex((m) => m.itemId === PERGAMINHO_RETORNO);
      const m = bolsa.mochila[i];
      if (!m || m.qtd <= 0) return 'sem_item';
      if (this.retornos.conjurando(e.id)) return null;
      m.qtd--;
      if (m.qtd <= 0) bolsa.mochila.splice(i, 1);
      this.retornos.iniciar(this.estado, this.ctx, e, this.eventosDoTick, destino);
      Object.assign(p.ficha, fichaAtualizada(p.ficha, e));
      this.avisar(s, { tipo: 'retorno', fim: null });
      return null;
    } else {
      const interior = this.entradaDoDestino(destino);
      const alvo = interior?.regiao ?? this.reino.regioes.find(r => r.id === destino);
      if (!alvo) return 'destino_invalido';
      if (!interior && this.regiaoDe(e)?.id === alvo.id) return 'mesmo_lugar';
      const agora = this.opcoesMundo.agora();
      if (!this.pertoDe(e, 'pedra_portal')) return 'destino_invalido';
      if (agora < p.ficha.portalLivreEm) return 'portal_em_recarga';
      const custo = this.custoDoPortal(alvo, e);
      if (bolsa.ouro < custo) return 'sem_ouro';
      bolsa.ouro -= custo;
      p.ficha.portalLivreEm = agora + this.ctx.balance.mundo.portal.recargaS * 1000;
    }
    p.ficha = fichaAtualizada(p.ficha, e);
    this.chegarPeloPortal(s, p, destino);
    return null;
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
  protected override trocar(s: Sessao, p: Presenca, destino: string, chegada: Celula | null, instancia: string | null): void {
    if (this.despedidos.has(s.sessaoId) || this.pendencias.some((x) => x.tipo === 'trocar' && x.sessaoId === s.sessaoId)) return;
    const troca = pendenciaDeTroca(this.estado, buscarEntidade(this.estado, s.entidadeId), { identidade: p.identidade, sessaoId: s.sessaoId, ficha: p.ficha, destino, chegada, instancia });
    if (troca.viagem && (this.lugar.tipo === 'masmorra' || this.lugar.tipo === 'covil') && (destino.startsWith('regiao:') || destino === ID_LUGAR_MUNDO)) troca.viagem.saiuDaDungeon = true;
    this.pendencias.push(troca);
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
      this.conferirAjudaNpc(ev);
      if(this.lugar.tipo==='covil' && this.danoNoChefe.size>0){
        const chefe = this.lugar.covil.boss;
        if(chefe==='bruxa_do_pantano'){
          if(ev.t==='usouItem' && (ev.itemId.startsWith('pocao_') || ev.itemId.startsWith('elixir_'))) this.falhasCovil.add(ev.id);
        } else if(chefe==='dragao_das_ruinas'){
          if(ev.t==='impacto' && this.chefeDoCovil(ev.fonteId) && ev.habilidadeId==='chamar_pedras' && ev.dano>0) this.falhasCovil.add(ev.alvoId);
        } else if(ev.t==='morreu') this.falhasCovil.add(ev.id);
      }
      if (ev.t === 'pedidoDoMundo') this.atenderPedido(ev.id, ev.tipo, ev.ref, ev.objetoId);
      else if (ev.t === 'golpeNoEscudo') this.golpearEscudo(ev.objetoId, ev.porId);
      else if (ev.t === 'impacto' && this.lugar.tipo === 'covil') this.anotarDano(ev.fonteId, ev.alvoId, ev.danoEfetivo ?? ev.dano);
      else if (ev.t === 'efeitoResultado' && this.lugar.tipo === 'covil') this.anotarDano(ev.origemId, ev.alvoId, ev.dano);
      else if (ev.t === 'morreu' && this.chefeDoCovil(ev.id)) this.lootDoCovil(ev.id);
      if (ev.t === 'impacto' && ev.dano > 0) this.encontros.interromperPacto(this.estado, ev.alvoId);
      this.frente.evento(this.estado,ev);
      if (ev.t === 'morreu' && ev.id.startsWith('sino-')) this.frente.morte(ev.id);
      if (ev.t === 'morreu' && ev.npc) this.registrarMorteNpc(ev.npc);
      else if (ev.t === 'morreu') this.aoMorrer(ev.id, ev.porId, ev.preset, ev.x, ev.y);
    }
    this.registrarAcampamentosDoTick(); // Marco 44 (15/11/2026, D-178): a fogueira acesa vai para a ficha do dono
  }
  private atenderPedido(entidadeId: EntidadeId, tipo: string, ref: string, objetoId?: string): void {
    const s = this.sessaoDaEntidade(entidadeId);
    const p = this.presencas.get(entidadeId);
    const e = buscarEntidade(this.estado, entidadeId);
    if (!s || !p || !e) return;
    const regiao = this.regiaoDe(e);
    if (tipo === 'pedra_save' && regiao?.vila && !this.portoesPorJogador.get(e.id)?.includes(regiao.id)) {
      p.ficha.vilaSalva = regiao.id;
      this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
      this.avisar(s, { tipo: 'salvo', vila: regiao.id });
    } else if (tipo === 'pedra_portal') {
      const destinos = destinosDosPortais(this.reino, regiao?.id, p.ficha.descobertas, this.portoesPorJogador.get(e.id) ?? [], r => this.custoDoPortal(r, e));
      for (const d of destinos) if (this.cidadeDeRetorno(p, d.regiao)) d.aceitaPedra = true;
      const temPergaminho = e.bolsa?.mochila.some((m) => m.itemId === PERGAMINHO_RETORNO) ?? false;
      this.avisar(s, { tipo: 'portais', destinos, livreEm: p.ficha.portalLivreEm, temPergaminho });
    } else if (tipo === 'porta_estrutura' && regiao) {
      const estrutura = regiao.estruturas.find((x) => x.id === ref);
      if (!estrutura) return;
      descobrir(p.ficha, `${estrutura.destino.tipo}:${estrutura.destino.id}`);
      // A masmorra é instanciada: a do grupo (todos entram na mesma) ou a de quem está só; o covil é um só.
      this.trocar(s, p, `${estrutura.destino.tipo}:${estrutura.destino.id}`, null, instanciaDaEntrada(estrutura, p, this.estado.tick));
    } else if (tipo === 'barraca_acampamento' && objetoId) {
      if (!this.retornos.conjurando(e.id)) this.descansar(s, e, objetoId);
    } else if ((tipo === 'caixa_acampamento' || tipo === 'fogueira' || tipo === 'gerenciar') && objetoId) {
      const dono = donoDoAcampamento({ ref });
      this.caixaSelecionada.set(e.id, { dono, objetoId });
      const b = this.balcao(s, e, p), acesso = this.acessoCaixa(e);
      if (b && acesso && (tipo !== 'fogueira' || acesso.gere)) this.avisarCaixa(s, b, acesso, tipo === 'fogueira' ? 'magias' : 'fila');
      else {
        const fogo = tipo === 'fogueira' && this.estado.objetos.find(o => o.objetoId === objetoId && o.valor > this.estado.tick);
        if (fogo) {
          if (acenderTocha(this.estado, this.ctx, e, fogo, this.eventosDoTick, { ficha: p.ficha, agora: this.opcoesMundo.agora() }) === 'tocha_dia') this.avisar(s, { tipo: 'recusa', motivo: 'tocha_dia' });
        } else this.avisar(s, { tipo: 'recusa', motivo: this.motivoDaCaixa(e) });
      }
    } else if (tipo === 'portal_temporario') {
      if(ref===REF_SINO)this.acaoSino(s,p,{a:'sino',op:'portal'});
      else if (ref !== 'saida_mercador') this.atravessar(s, e, p, ref);
    } else if (tipo === 'npc') {
      if (ref === 'guarda' && regiao?.vila) { this.falarComGuarda(s, e, p, regiao.id); return; }
      p.interlocutor = ref;
      const b = this.balcao(s, e, p);
      if (!b) return;
      if (ref === 'missoes' || ref.startsWith('andarilho:')) {
        this.escoltas.garantir(this.estado, this.ctx, e, p.ficha, missoesPorId(this.reino));
        this.avisar(s, avisoDoQuadro(b));
      } else if (ref === 'banco') this.avisar(s, avisoDoBanco(b));
      else if (ref === 'mercado') this.acaoDeMercado(s, e, p, { a: 'mercado', op: 'listar', pagina: 0, busca: '' });
    }
  }
  /** Morto fora de dungeon: o túmulo já ficou; ao renascer, a sessão vai para a vila salva (se não for aqui). */
  private conferirMorte(s: Sessao, e: Entidade, p: Presenca): boolean {
    if (e.morto) {
      if (!p.morreu) this.avisarAcampamentos(s, p);
      if (!p.renascerEm) e.reviverEmTick = Math.max(e.reviverEmTick, this.estado.tick + 2);
      p.morreu = true;
      return true;
    }
    if (!p.morreu) return false;
    p.morreu = false;
    // 13/12/2026: morto na masmorra, pode renascer no começo do andar dela e continuar tentando.
    const naDungeon = p.renascerEm === 'dungeon' && this.lugar.tipo === 'masmorra', entrada = naDungeon ? this.ctx.fase.spawns[0] : undefined;
    const aqui = this.lugar.tipo === 'regiao' ? this.lugar.regiao.id : null;
    const d = naDungeon ? { regiao: aqui, chegada: entrada ?? null } :
      ondeRenascer(p.ficha, p.renascerEm, this.opcoesMundo.agora(), this.hospedeiro(p.ficha));
    p.renascerEm = undefined;
    if (d.regiao === aqui) {
      const alvo = this.chegadaDaCidade(d.chegada ?? chegadaNaPedra(this.exterior), p.ficha);
      if (alvo) { colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, alvo)); this.protegerChegada(e, alvo); }
    }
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
    if (this.despedidos.has(s.sessaoId)) return;
    const passo = passoDaEscada(this.reino, this.lugar, this.estado, this.ctx, e);
    if (!passo) return;
    const todos = [...this.sessoes.values()].flatMap((s2) => { const e2 = buscarEntidade(this.estado, s2.entidadeId), p2 = this.presencas.get(s2.entidadeId); return e2 && p2 ? [{ s: s2, e: e2, p: p2 }] : []; });
    const instancia = passo.estrutura ? instanciaDaEntrada(passo.estrutura, p, this.estado.tick) : passo.instancia === 'mesma' ? (this.opcoesMundo.instancia ?? null) : null;
    for (const j of quemVaiJunto(todos, e, this.ctx.balance.mundo.andares.raioDoGrupo, passo.estrutura ? p.grupo : undefined)) {
      if (!this.encontros.pactuado && passo.concluir && this.lugar.tipo === 'masmorra') this.recompensar(j.s, j.e, j.p, this.lugar.masmorra.nome, this.lugar.masmorra.id, this.lugar.masmorra.recompensa, this.lugar.masmorra.recargaH);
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
    this.progredir(s, p, { tipo: 'masmorra', masmorra: id });
    if (agora < (p.ficha.recargas[id] ?? 0)) {
      this.avisar(s, { tipo: 'recusa', motivo: 'masmorra_em_recarga' });
      return;
    }
    for (const itemId of itens) this.dar(e, itemId);
    p.ficha.recargas[id] = agora + recargaH * 3_600_000;
    this.avisar(s, { tipo: 'recompensa', nome, itens: [...itens] });
  }
  /** No tique do golpe fatal o chefe já saiu do estado. A saída identifica o
   * guardião mesmo nesse caso e o prazo de retorno independe de quem o matou. */
  private chefeDoCovil(id: EntidadeId): boolean {
    const indice = this.ctx.fase.portaSaida?.bossIndice;
    return this.lugar.tipo === 'covil' && indice !== undefined && id === idDoInimigo(indice);
  }
  private anotarDano(fonteId: EntidadeId, alvoId: EntidadeId, dano: number): void {
    if (dano <= 0 || !this.chefeDoCovil(alvoId)) return;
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
    const falhas = new Set(this.falhasCovil);
    this.falhasCovil.clear();
    const total = [...mapa.values()].reduce((a, b) => a + b, 0);
    const minimo = (total * this.ctx.balance.mundo.covil.contribuicaoMinPct) / 100;
    for (const [id, dano] of mapa) {
      const e = buscarEntidade(this.estado, id);
      const s = this.sessaoDaEntidade(id);
      if (!e || !s || dano < minimo) continue;
      const p = this.presencas.get(id);
      if (p) this.progredir(s, p, { tipo: 'covil', covil: covil.id });
      const rng = criarRng(hashTexto(`${covil.id}:${chefeId}:${id}:${this.estado.tick}`));
      const desafio = e.bolsa && !e.bolsa.desafiosCovil?.includes(covil.id) &&
        (covil.boss==='rei_goblin' ? ![...mapa.keys()].some(k=>falhas.has(k)) : !falhas.has(id));
      if(desafio && e.bolsa){
        (e.bolsa.desafiosCovil ??= []).push(covil.id);
        this.avisar(s,{tipo:'recompensa',nome:'Desafio de '+covil.nome+' · +1 troféu se o exclusivo não cair',itens:[]});
      }
      const trofeus = e.bolsa && (e.bolsa.trofeus ??= {});
      if (aleatorio(rng) * 100 >= covil.chanceDropPct) {
        if (trofeus) trofeus[covil.dropExclusivo] = Math.min(6,(trofeus[covil.dropExclusivo] ?? 0)+(desafio?2:1));
        continue;
      }
      if(trofeus) delete trofeus[covil.dropExclusivo];
      this.dar(e, covil.dropExclusivo);
      this.avisar(s, { tipo: 'recompensa', nome: covil.nome, itens: [covil.dropExclusivo] });
    }
    const renascer = this.estado.tick + ticksDe(covil.renascerMin * 60_000);
    for (const r of this.estado.respawns) if (r.id === chefeId) r.noTick = Math.max(r.noTick, renascer);
  }
  protected override ocupadoParaPartida(id: string): boolean { return !!this.trocas.de(id) || this.retornos.conjurando(id); }
  protected override aoAcaoDoMundo(s: Sessao, acao: AcaoDoMundo): void {
    if (acao.a === 'camerasParty') { s.camerasParty = acao.ativas; return; }
    if (acao.a === 'niveisCidades') { this.informarNiveis(s); return; }
    const jogador = buscarEntidade(this.estado,s.entidadeId);
    if ((jogador?.sono || jogador?.bonecoAte || jogador?.quedaPortal) && !['chat', 'grupo', 'vinculos'].includes(acao.a)) return;
    if (acao.a === 'desafio') { this.acaoDesafio(s, acao); return; }
    if (s.partida && acao.a !== 'grupo' && acao.a !== 'chat' && acao.a !== 'vinculos') return;
    const e = buscarEntidade(this.estado, s.entidadeId);
    const p = this.presencas.get(s.entidadeId);
    if (!e || !p) return;
    const b = this.balcao(s, e, p);
    if (this.opcoesMundo.registrarTroca && (['sino','acampar','acampamento','manter','fila','remessa','entregador','cargueiro','resgatarBau'].includes(acao.a) || 'caixa' in acao)) this.guardarTodos();
    switch (acao.a) {
      case 'sino':this.acaoSino(s,p,acao);break;
      case 'entrarVila': this.pagarEntrada(s, e, p, acao.regiao, acao.ouro); break;
      case 'resgatarBau': if (b) this.cargueiros.resgatar(this.estado, b, acao); break;
      case 'cargueiro': if (b) this.cargueiros.atender(this.estado, b, acao); break;
      case 'gerenciar': {
        const fogo = this.estado.objetos.find(o => o.objetoId === acao.objetoId && o.tipo === 'fogueira' && o.protecao);
        if (fogo?.ref) this.atenderPedido(e.id, 'gerenciar', fogo.ref, fogo.objetoId);
        break;
      }
      case 'acampar':
      case 'manter':
      case 'fila': case 'acampamento': case 'remessa': case 'entregador': this.acaoDeAcampamento(s, e, p, b, acao); break;
      case 'destinosRetorno': this.informarRetornos(s, e, p); break;
      case 'acampamentos': this.painelDeAcampamentos(s, e, p, acao); break; // D-218
      case 'missao':
        if (b && atenderMissao(b, acao)) {
          const ator = b.encontro?.protegido;
          this.escoltas.garantir(this.estado, this.ctx, e, p.ficha, missoesPorId(this.reino), ator && acao.op === 'aceitar' ? { missao: acao.id, ator } : undefined);
        }
        if (acao.op === 'entregar') this.informarVilas(s, p);
        if (acao.op === 'abandonar') this.escoltas.dispensar(this.estado, e.id, acao.id);
        break;
      case 'banco':
      case 'bancoOuro':
        if (b && acao.caixa) {
          const acesso = this.acessoCaixa(e);
          if (acesso) atenderCaixa(b, acao, acesso);
          else this.avisar(s, { tipo: 'recusa', motivo: this.motivoDaCaixa(e) });
        }
        else if (b) atenderBanco(b, acao);
        break;
      case 'chat':
        atenderChat(this.social(p, e), this.participante(s, e, p), acao, this.limiteDoChat);
        break;
      case 'troca':
        atenderTroca(this.social(p, e), this.participante(s, e, p), acao, this.trocas, this.limiteDoChat);
        break;
      case 'grupo': case 'vinculos':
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
    const e = s ? this.corpoDe(s.entidadeId) : undefined;
    if (!p || !e) return false;
    if (p.grupo !== grupo) this.interromperDesafio(e.id);
    p.grupo = grupo;
    definirGrupoDaComitiva(this.estado, e, grupo);
    return true;
  }
  visaoParty(identidade: string): import('./avisos').VisaoExternaParty | null {
    const s = this.sessaoDaIdentidade(identidade);
    // Recorta antes de clonar. A câmera externa pertence ao observador, independente da preferência local.
    return s && !s.partida ? { lugar: this.idLugar, idLocal: s.entidadeId, estado: estadoPublico(this.visaoDe({ ...s, camerasParty: true }, this.estado)) } : null;
  }
  private balcao(s: Sessao, e: Entidade, p: Presenca): Balcao | null {
    const bolsa = e.bolsa;
    if (!bolsa) return null;
    const agora = this.opcoesMundo.agora();
    return {
      ctx: this.ctx, reino: this.reino, e, bolsa, ficha: p.ficha,
      ...interlocutorDoBalcao(this.estado, e, this.ctx.balance.economia.alcanceInteracao, this.regiaoDe(e), this.regiaoAtual(e), this.encontros, p.identidade, agora, p.interlocutor),
      agora, perto: (papel) => this.pertoDoNpc(e, papel), avisar: (a) => { this.avisar(s, a); }, dar: (itemId) => { this.dar(e, itemId); },
      // Fora do tick: os eventos de nível não vão ao cliente (o estado leva o nível novo).
      darXp: (xp) => { concederXpDeProgressao(e, this.ctx, xp, this.estado.tick, []); },
    };
  }
  private pertoDoNpc(e: Entidade, papel: PapelNpc): boolean {
    const alcance = this.ctx.balance.economia.alcanceInteracao;
    return this.estado.objetos.some((o) => (o.tipo === 'npc' || o.tipo === 'loja') && o.ref === papel && Math.max(Math.abs(o.x - e.x), Math.abs(o.y - e.y)) <= alcance);
  }
  private participante(s: Sessao, e: Entidade, p: Presenca): Participante {
    return { sessaoId: s.sessaoId, e, identidade: p.identidade, avisar: (a) => { this.avisar(s, a); } };
  }
  private participantes(): Participante[] {
    return [...this.sessoes.values()].flatMap((s) => { const e = buscarEntidade(this.estado, s.entidadeId); const p = this.presencas.get(s.entidadeId); return e && p ? [this.participante(s, e, p)] : []; });
  }
  private social(p: Presenca | null = null, e: Entidade | null = null): SalaSocial {
    return { ctx: this.ctx, registrarTroca:this.opcoesMundo.registrarTroca, agora: this.opcoesMundo.agora(), participantes: () => this.participantes(), mesmaRegiao: (a, b) => this.regiaoDe(a)?.id === this.regiaoDe(b)?.id, pedirAoServidor: (acao) => { if (p && e) this.pedirSocial(p, e, acao); } };
  }
  private pedirSocial(p: Presenca, e: Entidade, acao: AcaoSocial): void { this.pendencias.push({ tipo: 'social', identidade: p.identidade, nome: e.nome, lugar: this.idLugar, acao }); }
  /** O mercado: a sala confere e reserva (o item e a taxa do anúncio, o ouro da compra); o servidor faz o resto. */
  private acaoDeMercado(s: Sessao, e: Entidade, p: Presenca, acao: Extract<AcaoDoMundo, { a: 'mercado' }>): void {
    const bolsa = e.bolsa;
    if (!bolsa) return;
    if (!this.pertoDoNpc(e, 'mercado')) {
      this.avisar(s, { tipo: 'recusa', motivo: 'longe' });
      return;
    }
    if (!this.limiteDoMercado.permitir(p.identidade, this.opcoesMundo.agora())) {
      this.avisar(s, { tipo: 'recusa', motivo: 'mercado_rapido' });
      return;
    }
    const foto = () => ({ mochila:bolsa.mochila.map(item=>({...item})), ouro:bolsa.ouro });
    const antes = this.lan && acao.op !== 'listar' ? foto() : null;
    const reserva = reservaDoMercado(bolsa, acao, this.ctx.balance.mundo.mercado);
    if (typeof reserva === 'string') this.avisar(s, { tipo: 'recusa', motivo: reserva });
    else this.pendencias.push({ tipo:'mercado', identidade:p.identidade, nome:e.nome, acao, reserva, ...(antes && { debito:{antes,depois:foto()} }) });
  }
  private aoMorrer(id: EntidadeId, porId: EntidadeId | null, presetDoAbate?: string, x?: number, y?: number): void {
    const p = this.presencas.get(id), e = buscarEntidade(this.estado,id);
    if (p && e?.bolsa && this.lugar.tipo === 'masmorra') {
      p.ficha = fichaAposMorteNaDungeon(p.ficha, e, this.lugar.masmorra.id);
      this.pendencias.push({tipo:'gravar',identidade:p.identidade,ficha:p.ficha});
    }
    this.contarChefeDaDungeon(id, x, y);
    if (p) for (const a of p.ficha.missoes.ativas) if (a.contrato && !a.concluidaEm) a.quedas = (a.quedas ?? 0) + 1;
    const abate = abateDeMissao(this.estado, this.ctx, id, porId, presetDoAbate, dono => this.regiaoAtual(dono)?.id ?? null);
    if (!abate) return;
    const { fato, dono } = abate;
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
  private contarChefeDaDungeon(id: EntidadeId, x?: number, y?: number): void {
    if (this.lugar.tipo !== 'masmorra') return;
    const masmorra = this.lugar.masmorra;
    const indice = this.ctx.fase.portaSaida?.bossIndice;
    if (indice === undefined || id !== idDoInimigo(indice)) return;
    for (const s of this.sessoes.values()) {
      const e = buscarEntidade(this.estado, s.entidadeId);
      const p = this.presencas.get(s.entidadeId);
      if (!e?.bolsa || !p) continue;
      if (x !== undefined && y !== undefined && p.ficha.resgates?.length) {
        const eventos: import('../core/eventos-simulacao').EventoSimulacao[] = [];
        soltarResgates(p.ficha.resgates, this.opcoesMundo.agora(), masmorra.id, masmorra.boss, this.estado, x, y, eventos);
        if (eventos.length) this.transmitirEventos(eventos);
      }
      p.ficha = fichaAposChefeDaDungeon(p.ficha, e, masmorra.id, masmorra.boss);
      this.avisar(s, { tipo: 'progressoMasmorras', masmorras: progressoMasmorras(p.ficha) });
      this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
    }
  }
  private progredir(s: Sessao, p: Presenca, fato: FatoDeMissao): void {
    for (const { ativa, meta } of progredirMissoes(p.ficha, missoesPorId(this.reino), fato)) {
      if (ativa.contrato && !ativa.contrato.amostra && ativa.progresso >= meta) ativa.concluidaEm = this.opcoesMundo.agora();
      this.avisar(s, { tipo: 'missao', id: ativa.id, ...(ativa.contrato && { nome: ativa.contrato.nome }), progresso: ativa.progresso, meta });
    }
  }
}
