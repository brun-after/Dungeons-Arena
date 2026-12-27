import { acordar } from '../progression/descanso';
import { emCombate } from '../progression/buffs';
import { SalaArena, type Sessao, type OpcoesSala } from '../arena/sala';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import { passavel } from '../world/fase';
import { pontoDoPortao, portoesFechados, type Refugio } from '../world/refugio';
import { guardarItem } from '../progression/inventario';
import { chaveDoDono } from './objetos-mundo';
import { depositarNoBanco } from './banco';
import { destinarDropDoSelo, largarDropDoSelo } from './loot-de-selo';
import { bloqueada, CORES } from './barracas';
import { calendarioDaVila, duracaoDoCiclo } from './ciclo';
import { Cargueiros } from './cargueiro';
import { enviarPeloEntregador, enviarRemessa, soltarLobos } from './entregador';
import { aliadoDoEscudo, gastarDoAcampamento, manterDefesa, mexerNaFila, seloAtual } from './selos';
import { ehMagiaDaFogueira, MAGIAS_DA_FOGUEIRA } from './magias-fogueira';
import { fogoAceso } from '../world/fogo-aceso';
import { pode, gastarParaManter, raioDoAcampamento } from './acampamento-party';
import { pararMovimento } from '../world/movimento';
import { pvpEm } from '../modos/regras-por-zona';
import { aceitarMescla, convidarMescla, levantarAcampamento, mudarAcesso, partyNoTotem, reconciliarParty, type ConviteDeMescla, type JogadorNaSala, type SalaDaParty } from './acampamento-party-sala';
import type { MotivoDoMundo } from './avisos';
import { largarItem, largarPerto } from '../world/objetos';
import type { ItemNaMochila } from '../entities/entidade';
import { expirarEspalhados, registrarColetaDoSaque } from './saque-compartilhado';
import { atingirDefesa, defenderAcampamento, simularAusencia } from './saques';
import { acenderAcampamento, montarAcampamento, donoDoAcampamento } from './acampamento';
import { acampamentoValido, acampamentosValidos, type CaixaAberta, avisoDaCaixa, garantirAcampamento, registrarAcampamentos, sincronizarBarracas } from './acampamento-sala';
import type { Reino, RegiaoDoMundo } from './reino';
import { aplicarCalendario } from './calendario-vilas';
import type { Balcao } from './balcao';
import type { AcaoDoMundo } from './acoes';
import type { AvisoDoMundo } from './avisos';
import type { Lugar } from './lugares';
import type { FichaDoMundo } from './ficha-mundo';
import type { AcampamentoDaFicha } from './acampamento-sala';
import { locaisAcessiveis, acampamentosDaConta, gastarFragmentos, idaAoAcampamento, resumoDosAcampamentos } from './painel-acampamentos';
import type { Presenca, OpcoesSalaMundo } from './sala-mundo';
/** D-218: a conta de uma identidade (`conta#slot`; sem o slot, a identidade toda). */
export const contaDe = (identidade: string): string => identidade.split('#')[0] ?? identidade;

export interface RegistroDeAcampamentos {
  identidade: string;
  ficha: FichaDoMundo;
  salas: Map<string, symbol>;
  ultimoCheckpoint?: string;
}

export abstract class SalaDeAcampamentos extends SalaArena {
  protected proximoCheckpoint: number;
  private readonly chaveDaSala = Symbol();
  protected readonly cargueiros: Cargueiros;
  private readonly acampados: Map<string, RegistroDeAcampamentos>;
  private readonly marcadoresEnviados = new WeakMap<Sessao, string>();
  protected readonly caixaSelecionada = new Map<string, { dono: string; objetoId: string; compartilhada: boolean }>();
  protected readonly presencas = new Map<EntidadeId, Presenca>();
  /** D-217: os convites de mescla de acampamento em aberto (do convidado para o anfitrião). */
  private readonly convitesDeMescla = new Map<string, ConviteDeMescla>();
  /** D-217: quem pediu no totem para mudar o acampamento; o próximo « Acampar » (no prazo) leva o acampamento. */
  private readonly mudancas = new Map<string, { a: AcampamentoDaFicha; expira: number }>();

  constructor(ctx: ContextoSimulacao, opcoes: OpcoesSala, estado: EstadoJogo, readonly lugar: Lugar, protected readonly opcoesMundo: OpcoesSalaMundo) {
    super(ctx, opcoes, estado);
    this.proximoCheckpoint = ticksDe(ctx.balance.mundo.checkpointS * 1000);
    this.acampados = opcoesMundo.acampados ?? new Map<string, RegistroDeAcampamentos>();
    this.cargueiros = new Cargueiros(this.acampados, (e, a, dono) => this.permissaoDeCaixa(e, a, dono, false, false), opcoesMundo.gravarAcampamentosAusentes);
  }

  protected restaurarDoJogador(ficha: FichaDoMundo, e: Entidade, identidade: string): void {
    const dono = chaveDoDono(e), anterior = this.acampados.get(dono);
    if (anterior) {
      const ativos = acampamentosValidos(anterior.ficha, this.opcoesMundo.agora());
      delete ficha.acampamento;
      ficha.acampamentos = ativos;
      ficha.resgates = anterior.ficha.resgates ??= [];
    }
    ficha.resgates ??= [];
    const registro = { identidade, ficha, salas: anterior?.salas ?? new Map<string, symbol>() };
    for (const a of acampamentosValidos(ficha, this.opcoesMundo.agora())) {
      if (this.lugar.tipo === 'mundo' || (this.lugar.tipo === 'regiao' && this.lugar.regiao.id === a.regiao)) registro.salas.set(a.regiao, this.chaveDaSala);
    }
    if (ficha.acampamento) this.acampados.set(dono, registro);
    this.garantirAcampamentoDe(ficha, dono); // D-178
  }

  /** D-217: a ficha viva de quem está na sala (a reservada é copiada na entrada). */
  fichaDaIdentidade(identidade: string): FichaDoMundo | undefined {
    for (const p of this.presencas.values()) if (p.identidade === identidade) return p.ficha;
    return undefined;
  }

  nivelAtual(identidade: string): number | undefined {
    const s = this.sessaoDaIdentidade(identidade);
    return s && buscarEntidade(this.estado, s.entidadeId)?.nivel;
  }

  private nivelDoAcampamento(identidade: string): number | undefined {
    if (this.opcoesMundo.nivelDoAcampamento) return this.opcoesMundo.nivelDoAcampamento(identidade);
    const sessao = this.sessaoDaIdentidade(identidade);
    const dono = sessao && buscarEntidade(this.estado, sessao.entidadeId);
    if (!dono?.grupo) return dono?.nivel;
    const membros = this.estado.entidades.filter(e => e.controlador !== 'ia' && e.grupo === dono.grupo);
    return membros.reduce((soma, e) => soma + e.nivel, 0) / membros.length;
  }

  protected acaoDeAcampamento(s: Sessao, e: Entidade, p: Presenca, b: Balcao | null, acao: Extract<AcaoDoMundo, { a: 'acampar' | 'manter' | 'fila' | 'acampamento' | 'entregador' | 'remessa' }>): void {
    switch (acao.a) {
      case 'acampar': {
        const mudanca = this.mudancas.get(chaveDoDono(e));
        this.mudancas.delete(chaveDoDono(e));
        if (mudanca && mudanca.expira > this.opcoesMundo.agora()) {
          if (!this.mudarAcampamento(e, p, mudanca.a)) this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' });
          break;
        }
        const eventos: EventoSimulacao[] = [];
        // D-217: com o acampamento guardado numa mescla, monta-se um novo só depois que ela acabar.
        if (!vivo(e) || !this.regiaoDe(e) || this.ocupadoPelaConta(p.identidade, this.regiaoDe(e)?.id) || !montarAcampamento(this.estado, this.ctx, e, chaveDoDono(e), eventos, this.nivelDoAcampamento(p.identidade))) {
          this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' });
          break;
        }
        this.registrarMontagem(eventos);
        const dono = chaveDoDono(e), regiao = this.regiaoDe(e);
        const salas = this.acampados.get(dono)?.salas ?? new Map<string, symbol>();
        if (regiao) salas.set(regiao.id, this.chaveDaSala);
        this.acampados.set(dono, { identidade: p.identidade, ficha: p.ficha, salas });
        this.garantirAcampamentoDe(p.ficha, dono); // D-218: a barraca do dono já nasce com o acampamento
        this.avisarAcampamentos(s, p);
        break;
      }
      case 'manter': {
        const acesso = this.abrirCaixa(e);
        if (typeof acesso === 'string') { this.avisar(s, { tipo: 'recusa', motivo: acesso }); break; }
        // D-217: o membro com a gestão liberada mantém o acampamento do dono; trocar de baú é só do dono.
        const trocaDeBau = acao.recurso === 'pessoal' || acao.recurso === 'party';
        if (!acesso.gere || !b || (trocaDeBau && !acesso.propria)) { this.avisar(s, { tipo: 'recusa', motivo: 'sem_permissao' }); break; }
        if (acesso.totem ? trocaDeBau : !trocaDeBau) { this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' }); break; }
        const a = acesso.a;
        const magia = ehMagiaDaFogueira(acao.recurso) ? acao.recurso : null;
        if (magia || acao.recurso === 'acender' || acao.recurso === 'recolher') {
          const fogo = this.estado.objetos.find(o => o.tipo === 'fogueira' && this.regiaoDe(o)?.id === a.regiao && donoDoAcampamento(o) === acesso.dono);
          if (!fogo) break;
          const eventos: EventoSimulacao[] = [];
          if (magia) {
            if (!fogoAceso(fogo, this.estado.tick) || a.acesoAteMs <= b.agora || a.magiaFogueira === magia || (acao.qtd ?? 1) !== 1) {
              this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' });
            } else if (gastarDoAcampamento(b.bolsa, a, acesso.participante ?? chaveDoDono(e), MAGIAS_DA_FOGUEIRA[magia].madeira, 1, acesso.propria)) {
              a.magiaFogueira = fogo.magiaFogueira = magia;
            } else this.avisar(s, { tipo: 'recusa', motivo: 'sem_item' });
          } else if (acao.recurso === 'acender') {
            if (!acenderAcampamento(this.estado, this.ctx, fogo, eventos, e, (n) => gastarParaManter(b.bolsa, a, acesso.participante ?? chaveDoDono(e), 'lenha', n))) this.avisar(s, { tipo: 'recusa', motivo: 'sem_item' });
          } else if (fogo.valor !== 0 && fogo.valor <= this.estado.tick) {
            fogo.valor = 0;
            delete fogo.magiaFogueira;
            eventos.push({ t: 'fogueiraRecolhida', tick: this.estado.tick, dono: acesso.dono, x: fogo.x, y: fogo.y });
          }
          this.registrarMontagem(eventos);
        } else if (acao.recurso === 'party' && (e.grupo || a.compartilhado)) {
          // D-217: o baú da party guarda os acessos, as cotas e as barracas: muda só o grupo.
          if (e.grupo && acesso.propria) (a.compartilhado ??= { grupo: e.grupo, usuarios: [], bau: { itens: [], ouro: 0 } }).grupo = e.grupo;
          acesso.compartilhada = true;
        } else if (acao.recurso === 'pessoal') acesso.compartilhada = false;
        else if (!manterDefesa(b, a, acao.recurso, acao.qtd, acesso.propria)) this.avisar(s, { tipo: 'recusa', motivo: 'sem_item' });
        const selecao = this.caixaSelecionada.get(e.id);
        if (selecao) selecao.compartilhada = acesso.compartilhada;
        this.avisarCaixa(s, b, acesso);
        break;
      }
      // 04/12/2026: reordenar ou apagar um selo da fila, pelo totem (D-217: o dono ou quem tem a gestão).
      case 'fila': {
        const acesso = this.abrirCaixa(e);
        if (typeof acesso === 'string') { this.avisar(s, { tipo: 'recusa', motivo: acesso }); break; }
        if (!acesso.gere || !b) { this.avisar(s, { tipo: 'recusa', motivo: 'sem_permissao' }); break; }
        if (!acesso.totem) { this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' }); break; }
        if (!mexerNaFila(b, acesso.a, acao.i, acao.tipo, acao.op === 'mover' ? acao.para : 'remover')) this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' });
        this.avisarCaixa(s, b, acesso);
        break;
      }
      case 'acampamento':
        this.acaoDaParty(s, e, p, b, acao);
        break;
      // D-217: o Pergaminho do entregador, do baú aberto (não do totem) ao banco de quem usa.
      case 'remessa':
      case 'entregador': {
        const acesso = this.acessoCaixa(e);
        if (!acesso || acesso.totem || !b) { this.avisar(s, { tipo: 'recusa', motivo: this.motivoDaCaixa(e) }); break; }
        const envio = { ctx: this.ctx, estado: this.estado, e, bolsa: b.bolsa, ficha: b.ficha, a: acesso.a, compartilhada: acesso.compartilhada };
        const motivo = acao.a === 'remessa' ? enviarRemessa(envio, acao.itens, acao.ouroBau, acao.ouroMochila) : enviarPeloEntregador(envio, acao.invIds);
        if (motivo) this.avisar(s, { tipo: 'recusa', motivo });
        else if (acao.a === 'remessa') {
          this.avisar(s, { tipo: 'remessaConcluida' });
          break;
        } else this.avisar(s, { tipo: 'chat', canal: 'sistema', de: '', texto: `O entregador partiu para o banco com ${String(acao.invIds.length)} pilha(s).` });
        this.avisarCaixa(s, b, acesso);
        break;
      }
    }
  }

  // O atlas contínuo resolve a região pela posição.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected regiaoDe(_p: { x: number; y: number }): RegiaoDoMundo | null {
    return this.lugar.tipo === 'regiao' ? this.lugar.regiao : null;
  }

  /** D-178: quem entra encontra a fogueira do acampamento dele, se for aqui. */
  protected garantirAcampamentoDe(ficha: FichaDoMundo, dono: string): void {
    if (this.lugar.tipo === 'regiao') garantirAcampamento(this.estado, this.ctx, ficha, this.lugar.regiao.id, dono, this.opcoesMundo.agora());
  }

  /** D-178: a fogueira acesa neste tique vai para a ficha do dono. */
  restaurarAcampamentosDaSala(): void {
    for (const [dono, registro] of this.acampados) {
      const ativos = acampamentosValidos(registro.ficha, this.opcoesMundo.agora());
      const locais = ativos.filter(a => !registro.salas.has(a.regiao) && (this.lugar.tipo === 'mundo' || (this.lugar.tipo === 'regiao' && this.lugar.regiao.id === a.regiao)));
      for (const a of locais) registro.salas.set(a.regiao, this.chaveDaSala);
      if (locais[0]) this.garantirAcampamentoDe({ ...registro.ficha, acampamento: locais[0], acampamentos: locais.slice(1) }, dono);
    }
  }

  liberarAcampamentosDaSala(): void {
    for (const registro of this.acampados.values()) {
      let mudou = false;
      for (const [regiao, sala] of registro.salas) {
        if (sala !== this.chaveDaSala) continue;
        registro.salas.delete(regiao);
        mudou = true;
      }
      if (mudou) this.opcoesMundo.gravarAcampamentosAusentes?.(registro);
    }
  }

  protected registrarAcampamentosDoTick(): void { this.registrarMontagem(this.eventosDoTick); }

  protected override transmitirEventos(lista: EventoSimulacao[]): void {
    registrarColetaDoSaque(this.estado, lista);
    if (!lista.some(ev => ev.t === 'itemDoSelo')) {
      super.transmitirEventos(lista);
      return;
    }
    const publicos: EventoSimulacao[] = [];
    const agora = this.opcoesMundo.agora();
    for (const ev of lista) {
      if (ev.t !== 'itemDoSelo') { publicos.push(ev); continue; }
      const fogo = this.estado.objetos.find(o => o.objetoId === ev.objetoId && o.tipo === 'fogueira');
      const regiao = fogo && this.regiaoDe(fogo);
      const registro = fogo && this.acampados.get(donoDoAcampamento(fogo));
      const a = registro && regiao && registro.salas.get(regiao.id) === this.chaveDaSala ? acampamentoValido(registro.ficha, agora, regiao.id) : null;
      const sobra = a ? destinarDropDoSelo(a, this.ctx, ev, agora) : { ...ev, ateMs: null };
      if (sobra && !largarDropDoSelo(this.estado, this.ctx, ev, sobra, agora, publicos) && a) (a.dropsNoChao ??= []).push(sobra);
    }
    if (publicos.length) super.transmitirEventos(publicos);
  }

  protected registrarMontagem(eventos: typeof this.eventosDoTick): void {
    if (this.lugar.tipo === 'regiao') registrarAcampamentos(eventos, this.lugar.regiao.id, (d) => this.fichaDoDono(d), this.opcoesMundo.agora(), this.estado.tick, this.ctx);
  }

  protected hospedeiro(ficha: FichaDoMundo, registros = this.acampados, contaAtual?: string) {
    const id = ficha.personagem.bolsa.personagemId;
    const minhaConta = contaAtual ?? this.contaDaChave(id);
    const acessiveis = minhaConta ? acampamentosDaConta(registros, id, minhaConta,
      this.opcoesMundo.contaSocial?.(minhaConta) ?? minhaConta, this.opcoesMundo.agora()) : [];
    const base = { ficha, jogador: ficha.personagem.nome, acessiveis };
    const b = ficha.barraca;
    if (!b) return base;
    const host = this.fichaDoDono(b.dono);
    const conta = this.contaDaChave(b.dono);
    if (!host || !conta) return base;
    const membro = ficha.personagem.bolsa.personagemId;
    if (!this.mesmaConta(membro, b.dono)) {
      const sala = this.salaDaParty();
      if (sala.grupoAtual(membro) !== b.grupo || sala.grupoAtual(b.dono) !== b.grupo) return base;
    }
    return { ficha: host, jogador: host.personagem.nome, acessiveis };
  }

  private tendaDoJogador(e: Entidade, local: ReturnType<typeof locaisAcessiveis>[number]) {
    const { a, donoId, daConta } = local;
    const vaga = daConta ? donoId : this.vagaDaConta(a,e);
    if (!vaga) return;
    const fogo = this.estado.objetos.find(o => o.tipo === 'fogueira' && donoDoAcampamento(o) === donoId && this.regiaoDe(o)?.id === a.regiao);
    const tenda = this.estado.objetos.find(o => o.tipo === 'barraca_acampamento' && o.inquilino === vaga &&
      donoDoAcampamento(o) === donoId && this.regiaoDe(o)?.id === a.regiao);
    if (!fogo || !tenda) return;
    const membro = a.compartilhado?.barracas?.find(b => b.dono === vaga);
    const estilo = daConta ? a.lonaDono : membro?.estilo;
    const espera = Math.max(0, (estilo?.editarEm ?? 0) - this.opcoesMundo.agora());
    const raio = Math.min(32, raioDoAcampamento(a, this.ctx.balance.mundo.acampamento.party));
    const vizinhos = this.estado.objetos.filter(o => Math.abs(o.x-fogo.x) <= raio+2 && Math.abs(o.y-fogo.y) <= raio+2);
    const livre = (dx: number, dy: number) => {
      const ponto = { x: fogo.x+dx, y: fogo.y+dy };
      return Math.hypot(dx,dy) < raio && this.regiaoDe(ponto)?.id === a.regiao && !bloqueada(vizinhos,this.ctx,ponto,tenda.objetoId);
    };
    return { tenda, fogo, membro, espera, raio, livre };
  }

  /** Um único percurso pelos registros da sala para todos os minimapas. O índice só limita a busca,
   * acampamentosDaConta e daParty continuam conferindo as permissões de cada personagem. */
  private atualizarMarcadores(presentes: { conta: string | undefined; social: string | undefined }[]): void {
    const porConta = new Map<string, Map<string, RegistroDeAcampamentos>>();
    const porSocial = new Map<string, Map<string, RegistroDeAcampamentos>>();
    for (const { conta, social } of presentes) {
      if (!conta || !social || porConta.has(conta)) continue;
      const candidatos = new Map<string, RegistroDeAcampamentos>();
      porConta.set(conta, candidatos);
      porSocial.set(social, candidatos);
    }
    if (!porConta.size) return;
    for (const [id, r] of this.acampados) {
      porConta.get(contaDe(r.identidade))?.set(id, r);
      for (const a of [r.ficha.acampamento, ...r.ficha.acampamentos ?? []]) {
        if (!a?.compartilhado?.contas) continue;
        for (const social of Object.values(a.compartilhado.contas)) porSocial.get(social)?.set(id, r);
      }
    }
    for (const s of this.sessoes.values()) {
      const p = this.presencas.get(s.entidadeId);
      if (!p || !s.conectada) continue;
      const candidatos = porConta.get(contaDe(p.identidade));
      if (candidatos) this.avisarAcampamentos(s, p, candidatos);
    }
  }

  protected avisarAcampamentos(s: Sessao, p: Presenca, candidatos?: Map<string, RegistroDeAcampamentos>): void {
    if (!s.conectada) return;
    const agora = this.opcoesMundo.agora();
    const host = this.hospedeiro(p.ficha, candidatos, contaDe(p.identidade));
    const locais = locaisAcessiveis(p.ficha, agora, host);
    const versao = JSON.stringify(locais.map(({ a, info }) => [a.regiao, a.x, a.y, info.destino, info.nomeParty, info.criador, info.barraca, info.cor]));
    // Consulta explícita sempre recebe o painel completo. A conferência periódica só o refaz se o mapa mudou.
    if (candidatos && this.marcadoresEnviados.get(s) === versao) return;
    this.marcadoresEnviados.set(s, versao);
    const resumo = resumoDosAcampamentos(p.ficha, agora, this.ctx, host);
    const e = buscarEntidade(this.estado,s.entidadeId);
    if (e) for (const local of locais) {
      const r = resumo.find(x => x.destino === local.info.destino);
      const dados = this.tendaDoJogador(e,local);
      if (!r || !dados) continue;
      const { tenda, fogo, espera, raio, livre } = dados;
      const ocupadas: Celula[] = [];
      for (let x = 1-Math.ceil(raio); x < raio; x++) for (let y = 1-Math.ceil(raio); y < raio; y++)
        if (Math.hypot(x,y) < raio && !livre(x,y)) ocupadas.push({ x,y });
      r.minhaBarraca = { dx: tenda.x-fogo.x, dy: tenda.y-fogo.y, raio, espera, ocupadas,
        formato: 'arco', cor: CORES[0] ?? 0x396f71, aberta: true, ...tenda.lona };
    }
    const pontos = resumo.map(({ regiao, x, y }) => ({ regiao, x, y }));
    this.avisar(s, { tipo: 'acampamentos', regioes: pontos.map(a => a.regiao), pontos, resumo });
  }

  /** 06/12/2026 (D-218): o painel Acampamentos: ver, ou ir a um deles gastando os fragmentos de portal. */
  protected painelDeAcampamentos(s: Sessao, e: Entidade, p: Presenca, acao: Extract<AcaoDoMundo, { a: 'acampamentos' }>): void {
    if (acao.op === 'ver') { this.avisarAcampamentos(s, p); return; }
    if (acao.op === 'editar') {
      const agora = this.opcoesMundo.agora();
      const local = locaisAcessiveis(p.ficha,agora,this.hospedeiro(p.ficha)).find(l => l.info.destino === acao.destino);
      const dados = local && this.tendaDoJogador(e,local);
      const { dx, dy } = acao.estilo;
      if (!vivo(e) || !local || !dados || dados.espera || !dados.livre(dx,dy) || (!local.daConta && !dados.membro)) {
        this.avisar(s,{ tipo:'recusa', motivo:'destino_invalido' });
        return;
      }
      const estilo = { ...acao.estilo, editarEm: agora + 5 * duracaoDoCiclo(this.ctx.balance.mundo.ciclo) };
      if (local.daConta) local.a.lonaDono = estilo;
      else if (dados.membro) Object.assign(dados.membro, { dx,dy,estilo });
      this.estado.objetos = this.estado.objetos.filter(o => o !== dados.tenda);
      this.salaDaParty().arrumarBarracas(local.donoId,local.a);
      this.avisarAcampamentos(s,p);
      return;
    }
    const fora = this.lugar.tipo === 'regiao' || this.lugar.tipo === 'mundo';
    const ida = vivo(e) ? idaAoAcampamento(p.ficha, e, acao.regiao, this.opcoesMundo.agora(), fora, this.ctx, this.hospedeiro(p.ficha), acao.party, acao.destino) : 'destino_invalido';
    if (typeof ida === 'string') { this.avisar(s, { tipo: 'recusa', motivo: ida }); return; }
    gastarFragmentos(e, this.ctx.balance.mundo.portalTemporario.fragmentosAcampamento);
    this.irAoAcampamento(s, e, p, ida);
  }

  /** Na mesma região, o passo até o acampamento; senão, a troca (no atlas contínuo, a sala só leva ao ponto). */
  protected irAoAcampamento(s: Sessao, e: Entidade, p: Presenca, ponto: { regiao: string; x: number; y: number }): void {
    if (this.lugar.tipo === 'regiao' && this.lugar.regiao.id === ponto.regiao) { colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, { x: ponto.x, y: ponto.y })); return; }
    this.trocar(s, p, `regiao:${ponto.regiao}`, { x: ponto.x, y: ponto.y }, null);
  }

  /** A troca de lugar da sessão (mundo/sala-mundo.ts). */
  /** 14/12/2026 (D-229): o reino (as vilas e o calendário de cada uma). */
  abstract readonly reino: Reino;
  protected abstract trocar(s: Sessao, p: Presenca, destino: string, chegada: Celula | null, instancia: string | null): void;

  protected acessoCaixa(e: Entidade): CaixaAberta | null {
    const r = this.abrirCaixa(e);
    return typeof r === 'string' ? null : r;
  }

  /** D-217: por que a caixa ou o totem não abre (a sala diz isso em vez de sempre « chegue mais perto »). */
  protected motivoDaCaixa(e: Entidade): MotivoDoMundo {
    const r = this.abrirCaixa(e);
    return typeof r === 'string' ? r : 'longe';
  }

  /** A barraca em que esta pessoa pode dormir: a do dono (e da conta dele) ou a da vaga dela. */
  private barracaPermitida(e: Entidade, objetoId: string) {
    const o = this.estado.objetos.find(o => o.objetoId === objetoId && o.tipo === 'barraca_acampamento');
    if (!o || !o.inquilino || !vivo(e) || (!e.sono && (e.acao || e.canal || e.paralelo || e.miraChuva || e.miraPrecisao || emCombate(this.estado, this.ctx, e)))) return;
    const dono = donoDoAcampamento(o);
    const f = this.fichaDoDono(dono), regiao = this.regiaoDe(o);
    const a = f && regiao && acampamentoValido(f, this.opcoesMundo.agora(), regiao.id);
    if (!a) return;
    const eu = chaveDoDono(e);
    const propria = o.inquilino === dono && (eu === dono || this.mesmaConta(dono, eu));
    const convidado = o.inquilino === this.vagaDaConta(a, e) ||
      (o.inquilino === eu && (this.mesmaConta(dono, eu) || (!!e.grupo && e.grupo === a.compartilhado?.grupo && pode(a, eu, false, 'bau'))));
    return propria || convidado ? o : undefined;
  }

  protected descansar(s: Sessao, e: Entidade, objetoId: string) {
    if (e.sono) return;
    const o = this.barracaPermitida(e, objetoId);
    if (!o || Math.max(Math.abs(e.x - o.x), Math.abs(e.y - o.y)) > this.ctx.balance.economia.alcanceInteracao) {
      this.avisar(s, { tipo: 'recusa', motivo: 'sem_permissao' });
      return;
    }
    colocarEm(e, o);
    pararMovimento(e);
    delete e.seguindo;
    e.alvoSelecionado = null;
    e.alvoTravado = false;
    if (e.alquimia) delete e.alquimia.alvoCirculo;
    e.sono = { objetoId, inicio: this.estado.tick };
    this.avisar(s, { tipo: 'chat', canal: 'sistema', de: '', texto: 'Descansando. Use E ou o botão de interação para acordar.' });
  }

  protected conferirSono(e: Entidade) {
    if (!e.sono) return;
    if (e.morto) { acordar(e, this.estado.tick); return; }
    if (this.estado.tick % ticksDe(250)) return;
    const b = this.barracaPermitida(e, e.sono.objetoId);
    if (!b) acordar(e, this.estado.tick);
    else if (b.x !== e.x || b.y !== e.y) colocarEm(e, b);
  }

  protected vagaDaConta(a: AcampamentoDaFicha, e: Entidade) {
    const chave = chaveDoDono(e);
    if (!a.compartilhado?.contas) return;
    const conta = this.contaDaChave(chave);
    const social = conta && (this.opcoesMundo.contaSocial?.(conta) ?? conta);
    const c = a.compartilhado;
    return social ? Object.keys(a.compartilhado.contas).find(k => c.contas?.[k] === social && c.acessos?.[k]) : undefined;
  }

  /**
   * A caixa ou o totem selecionado, se dá para usar. D-217: o membro da party usa o baú da party só com o acesso que o
   * dono liberou, e o totem só com a gestão. 23/12/2026 (D-233): o acesso dado à conta (a vaga) vale até o dono revogar,
   * com ou sem a party, que some quando o servidor reinicia; só o acesso antigo, sem conta, ainda depende dela.
   */
  private abrirCaixa(e: Entidade): CaixaAberta | MotivoDoMundo {
    const sel = this.caixaSelecionada.get(e.id);
    if (!vivo(e) || !sel) return 'longe';
    const caixa = this.estado.objetos.find(o => o.objetoId === sel.objetoId && (o.tipo === 'caixa_acampamento' || o.tipo === 'totem_acampamento'));
    if (!caixa || Math.max(Math.abs(e.x - caixa.x), Math.abs(e.y - caixa.y)) > this.ctx.balance.economia.alcanceInteracao) return 'longe';
    const regiao = this.regiaoDe(caixa);
    if (!regiao) return 'longe';
    const f = this.fichaDoDono(sel.dono);
    const a = f && acampamentoValido(f, this.opcoesMundo.agora(), regiao.id);
    if (!a) return 'longe';
    const registro = this.acampados.get(sel.dono);
    if (registro?.salas.get(regiao.id) !== this.chaveDaSala) return 'longe';
    const acesso = this.permissaoDeCaixa(e, a, sel.dono, sel.compartilhada, caixa.tipo === 'totem_acampamento');
    if (!acesso) return 'sem_permissao';
    sel.compartilhada = acesso.compartilhada;
    if (acesso.compartilhada && a.compartilhado && !a.compartilhado.usuarios.includes(acesso.participante)) a.compartilhado.usuarios.push(acesso.participante);
    return acesso;
  }

  private permissaoDeCaixa(e: Entidade, a: AcampamentoDaFicha, dono: string, compartilhada: boolean, totem: boolean) {
    const quem = chaveDoDono(e);
    const propria = dono === quem || this.mesmaConta(dono, quem);
    const vaga = this.vagaDaConta(a, e);
    if (!propria) {
      const daParty = !!e.grupo && a.compartilhado?.grupo === e.grupo && this.salaDaParty().grupoAtual(dono) === e.grupo;
      if ((!vaga && !daParty) || !pode(a, vaga ?? quem, false, totem ? 'gestao' : 'bau')) return null;
      compartilhada = true;
    }
    if (compartilhada && !a.compartilhado) return null;
    const participante = propria ? dono : vaga ?? quem;
    return { a, propria, compartilhada, totem, dono, participante, gere: pode(a, participante, propria, 'gestao') };
  }

  /** O aviso da caixa ou do totem (D-217: o totem leva a party). */
  protected avisarCaixa(s: Sessao, b: Balcao, acesso: CaixaAberta): void {
    const aviso = avisoDaCaixa(b, acesso);
    if (aviso.tipo === 'banco' && aviso.gestao) {
      const party = partyNoTotem(this.salaDaParty(), acesso.dono, acesso.a, chaveDoDono(b.e), this.convitesDeMescla);
      if (party) aviso.gestao.party = party;
    }
    this.avisar(s, aviso);
  }

  /** D-217: as ações da party pelo totem (acesso, mescla, levantar e mudar de lugar). */
  private acaoDaParty(s: Sessao, e: Entidade, p: Presenca, b: Balcao | null, acao: Extract<AcaoDoMundo, { a: 'acampamento' }>): void {
    const sala = this.salaDaParty();
    const eu = sala.jogadores().find(j => j.e.id === e.id);
    if (!eu || !b) return;
    let motivo: MotivoDoMundo | null = null;
    if (acao.op === 'aceitarMescla') motivo = aceitarMescla(sala, eu, acao.nome, this.convitesDeMescla);
    else if (acao.op === 'recusarMescla') {
      const convite = this.convitesDeMescla.get(eu.chave);
      this.convitesDeMescla.delete(eu.chave);
      if (convite) sala.avisar(convite.host, { tipo: 'chat', canal: 'sistema', de: '', texto: `${e.nome} recusou mesclar os acampamentos.` });
    } else {
      // O resto é do dono, pelo totem do próprio acampamento.
      const acesso = this.acessoCaixa(e);
      if (!acesso?.propria || !acesso.totem) { this.avisar(s, { tipo: 'recusa', motivo: acesso ? 'sem_permissao' : this.motivoDaCaixa(e) }); return; }
      const host = { e, chave: acesso.dono, ficha: this.fichaDoDono(acesso.dono) ?? eu.ficha };
      if (acao.op === 'acesso') motivo = mudarAcesso(sala, host, acesso.a, acao.nome, acao.nivel, acao.chave);
      else if (acao.op === 'mesclar') motivo = convidarMescla(sala, host, acesso.a, acao.nome, this.convitesDeMescla);
      else if (acao.op === 'levantar') {
        levantarAcampamento(sala, host, acesso.a);
        const registro = this.acampados.get(host.chave);
        // A presença pode ter uma ficha mais nova. A conta inteira precisa ver a remoção.
        if (registro) registro.ficha = host.ficha;
        if (registro && host.chave !== eu.chave) this.opcoesMundo.gravarAcampamentosAusentes?.(registro);
        this.avisarAcampamentos(s,p);
        this.caixaSelecionada.delete(e.id);
        return;
      } else {
        // Mudar: o dono vai até o lugar novo e usa « Acampar » (dentro de 10 minutos).
        this.mudancas.set(eu.chave, { a: acesso.a, expira: this.opcoesMundo.agora() + 600_000 });
        this.avisar(s, { tipo: 'chat', canal: 'sistema', de: '', texto: 'Vá até o lugar novo e use Acampar: o acampamento inteiro vai junto.' });
        return;
      }
      if (!motivo) this.avisarCaixa(s, b, acesso);
    }
    if (motivo) this.avisar(s, { tipo: 'recusa', motivo });
  }

  /**
   * D-217: muda o acampamento para onde o dono está (pedido no totem, feito no « Acampar »), sem perder nada: a fogueira (acesa ou não), o baú, os selos, a
   * party e as barracas vão juntos. Recusa (e deixa onde estava) se ali não cabe.
   */
  private mudarAcampamento(e: Entidade, p: Presenca, a: AcampamentoDaFicha): boolean {
    const dono = [...this.acampados].find(([, r]) => contaDe(p.identidade) === contaDe(r.identidade) &&
      acampamentosValidos(r.ficha, this.opcoesMundo.agora()).includes(a))?.[0] ?? chaveDoDono(e);
    const ficha = this.fichaDoDono(dono) ?? p.ficha;
    const ref = `acampamento:${dono}`, regiao = this.regiaoDe(e);
    if (!regiao || !vivo(e)) return false;
    const origem = a.regiao;
    const ativos = acampamentosValidos(ficha, this.opcoesMundo.agora());
    if (!ativos.includes(a) || this.ocupadoPelaConta(p.identidade, regiao.id, a)) return false;
    const antigos = this.estado.objetos.filter(o => o.ref === ref && this.regiaoDe(o)?.id === origem);
    this.estado.objetos = this.estado.objetos.filter(o => !antigos.includes(o));
    const eventos: EventoSimulacao[] = [];
    if (!montarAcampamento(this.estado, this.ctx, e, dono, eventos, a.nivelFogueira ?? e.nivel)) {
      this.estado.objetos.push(...antigos);
      return false;
    }
    this.estado.objetos = this.estado.objetos.filter(o => o.ref !== ref || this.regiaoDe(o)?.id !== regiao.id);
    a.regiao = regiao.id;
    this.registrarMontagem(eventos);
    const registro = this.acampados.get(dono) ?? { identidade: p.identidade, ficha: p.ficha, salas: new Map<string, symbol>() };
    registro.salas.set(regiao.id, this.chaveDaSala);
    this.acampados.set(dono, registro);
    this.garantirAcampamentoDe(ficha, dono);
    // Quem tem barraca ou acampamento mesclado aqui renasce no lugar novo.
    for (const m of [...Object.keys(a.compartilhado?.acessos ?? {}), ...(a.compartilhado?.mesclados ?? [])]) {
      const f = this.fichaDoDono(m);
      for (const ponto of [f?.barraca, ...(f ? acampamentosValidos(f, this.opcoesMundo.agora()).map(x => x.mesclado) : [])]) {
        if (ponto?.dono === dono && ponto.regiao === origem) Object.assign(ponto, { regiao: a.regiao, x: a.x, y: a.y });
      }
    }
    const s = this.sessaoDaIdentidade(p.identidade);
    if (s) this.avisarAcampamentos(s, p);
    return true;
  }

  private ocupadoPelaConta(identidade: string, regiao: string | undefined, exceto?: AcampamentoDaFicha) {
    for (const r of this.acampados.values()) {
      if (contaDe(identidade) !== contaDe(r.identidade)) continue;
      if (acampamentosValidos(r.ficha, this.opcoesMundo.agora()).some(a => a !== exceto && a.regiao === regiao)) return true;
    }
    return false;
  }

  /** D-218: a conta de um personagem (pela presença ou pelo registro do acampamento); undefined se não se sabe. */
  private contaDaChave(chave: string): string | undefined {
    for (const [id, pr] of this.presencas) {
      const e = buscarEntidade(this.estado, id);
      if (e && chaveDoDono(e) === chave) return contaDe(pr.identidade);
    }
    const r = this.acampados.get(chave);
    return r ? contaDe(r.identidade) : undefined;
  }

  /** D-218: dois personagens diferentes da mesma conta (tratados como party, sem precisar de permissão). */
  protected mesmaConta(a: string, b: string): boolean {
    if (a === b) return false;
    const conta = this.contaDaChave(a);
    return conta !== undefined && conta === this.contaDaChave(b);
  }

  protected salaDaParty(): SalaDaParty {
    const jogadores = (): JogadorNaSala[] => [...this.presencas].flatMap(([id, pr]) => {
      const e = buscarEntidade(this.estado, id);
      return e ? [{ e, ficha: pr.ficha, chave: chaveDoDono(e) }] : [];
    });
    const sessaoDe = (chave: string) => {
      const j = jogadores().find(x => x.chave === chave || this.mesmaConta(x.chave, chave));
      const pr = j && this.presencas.get(j.e.id);
      const s = pr && this.sessaoDaIdentidade(pr.identidade);
      return s ? { s, pr } : undefined;
    };
    return {
      estado: this.estado,
      ctx: this.ctx,
      agora: this.opcoesMundo.agora(),
      jogadores,
      fichaDoDono: (chave) => this.fichaDoDono(chave),
      social: chave => {
        const conta = this.contaDaChave(chave);
        return conta && (this.opcoesMundo.contaSocial?.(conta) ?? conta);
      },
      nomeParty: chave => {
        const id = sessaoDe(chave)?.pr.identidade;
        return id ? this.opcoesMundo.nomeDaParty?.(id) : undefined;
      },
      mesmaConta: (x, y) => this.mesmaConta(x, y),
      grupoAtual: (chave) => {
        const j = jogadores().find(x => x.chave === chave || this.mesmaConta(x.chave, chave));
        if (j) return j.e.grupo ?? null;
        const registro = this.acampados.get(chave);
        return registro && this.opcoesMundo.grupoDoAcampado ? this.opcoesMundo.grupoDoAcampado(registro.identidade) : undefined;
      },
      garantir: (ficha, chave) => {
        const pr = sessaoDe(chave)?.pr;
        const registro = this.acampados.get(chave) ?? (pr ? { identidade: pr.identidade, ficha, salas: new Map<string, symbol>() } : undefined);
        if (!registro) return;
        for (const a of acampamentosValidos(ficha, this.opcoesMundo.agora())) {
          if (this.lugar.tipo === 'mundo' || (this.lugar.tipo === 'regiao' && this.lugar.regiao.id === a.regiao)) registro.salas.set(a.regiao, this.chaveDaSala);
        }
        this.acampados.set(chave, registro);
        this.garantirAcampamentoDe(ficha, chave);
      },
      regiaoDe: o => this.regiaoDe(o)?.id,
      tirarObjetos: (chave, regiao) => { this.estado.objetos = this.estado.objetos.filter(o => this.regiaoDe(o)?.id !== regiao || o.ref !== `acampamento:${chave}`); },
      arrumarBarracas: (chave, a) => {
        sincronizarBarracas(this.estado, this.ctx, a, chave, this.fichaDoDono(chave)?.personagem.nome,
          o => this.regiaoDe(o)?.id === a.regiao);
      },
      largar: (ponto, itens) => { this.largarNoChao(ponto, itens); },
      avisar: (chave, aviso) => { const x = sessaoDe(chave); if (x) this.avisar(x.s, aviso); },
      avisarAcampamentos: (chave) => { const x = sessaoDe(chave); if (x) this.avisarAcampamentos(x.s, x.pr); },
    };
  }

  /** D-217: o que sobrou ao levantar ou ao desfazer a party vira loot no chão (o que não achar chão se perde). */
  private largarNoChao(ponto: Celula, itens: readonly ItemNaMochila[]): void {
    const eventos: EventoSimulacao[] = [];
    for (const i of itens) {
      largarPerto(this.ctx, ponto.x, ponto.y, (x, y) => !this.estado.objetos.some(o => o.x === x && o.y === y) && largarItem(this.estado, i.itemId, x, y, eventos, i.qtd, undefined, i.ref));
    }
    if (eventos.length) this.transmitirEventos(eventos);
  }

  /** Quem chega dentro de uma vila de portões fechados vai para o portão sul dela (D-229: cada vila no seu dia). */
  protected chegadaDaCidade(ponto: Celula | null): Celula | null {
    if (!ponto) return ponto;
    const v = this.ctx.fase.refugios?.find(r => r.vila && Math.hypot(r.x - ponto.x, r.y - ponto.y) <= r.raio);
    return v && portoesFechados(this.ctx, v) ? pontoDoPortao(v) : ponto;
  }

  protected protegerChegada(e: Entidade, c: Celula): void {
    delete e.nascimentoNoPortao;
    if (this.ctx.fase.refugios?.some(r => r.vila && portoesFechados(this.ctx, r) && pontoDoPortao(r).x === c.x && pontoDoPortao(r).y === c.y)) e.nascimentoNoPortao = { ...c };
  }

  protected sincronizarCalendario(): void {
    // D-229: cada vila tem o seu dia; quem está dentro da que acabou de fechar sai pelo portão.
    const agora = this.opcoesMundo.agora(), antes = this.ctx.modo.vilasFechadas;
    const modo = { ...this.ctx.modo };
    const c = aplicarCalendario(modo, agora, this.reino, this.ctx.balance);
    this.ctx = { ...this.ctx, modo: { ...modo, amanhecerTick: this.estado.tick + ticksDe(c.amanhecer - agora) } };
    const fechouAgora = (v: Refugio) => v.regiao !== undefined && c.fechadas.includes(v.regiao) && !antes?.includes(v.regiao);
    for (const v of this.ctx.fase.refugios ?? []) {
      if (!v.vila) continue;
      const fechando = fechouAgora(v);
      const portao = pontoDoPortao(v);
      for (const e of this.estado.entidades) {
        if (!vivo(e)) continue;
        if (e.controlador !== 'ia' || e.invocacao) {
          if (fechando && Math.hypot(v.x - e.x, v.y - e.y) <= v.raio) colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, portao));
          continue;
        }
        if (Math.abs(e.x - portao.x) > 8 || Math.hypot(e.px - portao.x, e.py - portao.y) > 8) continue;
        for (let i = 0; i < 32; i++) {
          const ang = i * Math.PI / 16;
          const x = portao.x + Math.round(10 * Math.sin(ang)), y = portao.y + Math.round(10 * Math.cos(ang));
          if (!passavel(this.ctx.fase, x, y) || Math.hypot(x - v.x, y - v.y) <= v.raio) continue;
          colocarEm(e, { x, y });
          break;
        }
      }
    }
  }

  protected pedraDaAbertura(e: Entidade, f: FichaDoMundo): void {
    const c = calendarioDaVila(this.opcoesMundo.agora(), this.ctx.balance.mundo.ciclo);
    if (f.ultimaAbertura === undefined && c.fechada) { f.ultimaAbertura = c.abertura; return; }
    if (f.ultimaAbertura !== undefined && f.ultimaAbertura >= c.abertura) return;
    const item = this.ctx.conteudo.itens.get('pergaminho_retorno');
    if (!item || !e.bolsa) return;
    const quantidade = Math.max(1, c.abertura - (f.ultimaAbertura ?? c.abertura));
    if (!guardarItem(e.bolsa, item, quantidade, this.ctx.balance.inventario)) {
      depositarNoBanco(f.banco, [{ invId: '', itemId: item.id, qtd: quantidade, ref: null }], 0);
    }
    f.ultimaAbertura = c.abertura;
  }

  protected golpearEscudo(objetoId: string, porId: string): void {
    const fogo = this.estado.objetos.find(o => o.objetoId === objetoId && o.tipo === 'fogueira');
    const ator = buscarEntidade(this.estado, porId);
    if (!fogo || !ator || ator.controlador === 'ia' || aliadoDoEscudo(this.estado, fogo, ator)) return;
    // D-218: jogador só ataca o acampamento de outro onde há PvP, e nunca o de um personagem da mesma conta.
    if (!pvpEm(this.ctx.modo, fogo) || this.mesmaConta(donoDoAcampamento(fogo), chaveDoDono(ator))) return;
    const regiao = this.regiaoDe(fogo);
    const registro = this.acampados.get(donoDoAcampamento(fogo));
    if (!regiao || !registro || registro.salas.get(regiao.id) !== this.chaveDaSala) return;
    const agora = this.opcoesMundo.agora();
    const a = acampamentoValido(registro.ficha, agora, regiao.id);
    if (!a || !fogo.protecao) return;
    const selo = seloAtual(a, agora);
    a.circulo ??= fogo.protecao.circulo ? 12 : 0;
    if (!atingirDefesa(a, selo, ator.nivel, true, agora)) return;
    fogo.impactoRunicoTick = this.estado.tick;
    ator.agressaoAcampamento = { objetoId, tick: this.estado.tick };
    const ativo = seloAtual(a, agora);
    fogo.protecao.circulo = a.circulo > 0;
    fogo.protecao.selos = ativo ? [ativo.tipo] : [];
  }

  protected conferirDefesas(): void {
    // D-217: quem saiu da party (ou cujo acampamento acabou) leva o que é seu e volta ao próprio acampamento.
    const sala = this.salaDaParty();
    reconciliarParty(sala);
    const presentes = sala.jogadores().map(j => {
      const pr = this.presencas.get(j.e.id);
      const conta = pr && contaDe(pr.identidade);
      return { chave: j.chave, conta, social: conta && (this.opcoesMundo.contaSocial?.(conta) ?? conta) };
    });
    soltarLobos(this.estado);
    expirarEspalhados(this.estado, this.opcoesMundo.agora());
    const pulsos: typeof this.eventosDoTick = [];
    const agora = this.opcoesMundo.agora();
    for (const fogo of this.estado.objetos.filter(o => o.tipo === 'fogueira' && o.ref?.startsWith('acampamento:'))) {
      const f = this.fichaDoDono(donoDoAcampamento(fogo)), r = this.regiaoDe(fogo);
      if (!r) continue;
      const registro = this.acampados.get(donoDoAcampamento(fogo));
      const a = f && registro?.salas.get(r.id) === this.chaveDaSala && acampamentoValido(f, agora, r.id);
      if (a) {
        const rede = { dono: donoDoAcampamento(fogo), registros: this.acampados, salvar: this.opcoesMundo.gravarAcampamentosAusentes };
        a.nivelFogueira ??= f.personagem.nivel;
        if (a.simuladoAteMs !== undefined && agora - a.simuladoAteMs > 2000) simularAusencia(a, agora, donoDoAcampamento(fogo), r, this.ctx, fogo, registro.ficha.resgates ??= [], rede);
        if (fogo.valor > this.estado.tick && a.acesoAteMs <= agora) fogo.valor = -1;
        a.nivelFogueira = this.nivelDoAcampamento(registro.identidade) ?? a.nivelFogueira;
        const conta = contaDe(registro.identidade);
        const c = a.compartilhado;
        const convites = new Set(Object.entries(c?.contas ?? {}).filter(([k]) => c?.acessos?.[k]).map(([, id]) => id));
        const aliados = presentes.filter(j => j.conta === conta || (j.social && convites.has(j.social))).map(j => j.chave);
        defenderAcampamento(this.estado, this.ctx, fogo, a, agora, pulsos, this.opcoesMundo.grupoDoAcampado?.(registro.identidade), aliados, registro.ficha.resgates ??= [], rede);
        if (this.estado.tick >= this.proximoCheckpoint && !this.sessaoDaIdentidade(registro.identidade)) {
          const versao = JSON.stringify([registro.ficha.acampamento, registro.ficha.acampamentos, registro.ficha.resgates]);
          if (registro.ultimoCheckpoint !== versao) {
            registro.ultimoCheckpoint = versao;
            this.opcoesMundo.gravarAcampamentosAusentes?.(registro);
          }
        }
      }
      else this.estado.objetos = this.estado.objetos.filter(o => o.ref !== fogo.ref || this.regiaoDe(o)?.id !== r.id);
    }
    this.atualizarMarcadores(presentes);
    if (pulsos.length) this.transmitirEventos(pulsos);
  }

  protected fichaDoDono(dono: string): FichaDoMundo | undefined {
    return [...this.presencas].find(([id]) => { const x = buscarEntidade(this.estado, id); return x && chaveDoDono(x) === dono; })?.[1].ficha ?? this.acampados.get(dono)?.ficha;
  }

  protected avisar(s: Sessao, aviso: AvisoDoMundo): void {
    this.enviarPara(s, { t: 'mundo', aviso });
  }


  protected sessaoDaIdentidade(identidade: string): Sessao | undefined {
    for (const s of this.sessoes.values()) if (this.presencas.get(s.entidadeId)?.identidade === identidade) return s;
    return undefined;
  }
}
