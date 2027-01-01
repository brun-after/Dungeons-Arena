// Sala do Colyseus para o modo Mundo (marco 29, 30/10/2026, D-128). Cada sala é um lugar (região, masmorra ou
// covil); a região cheia abre outra sala do mesmo lugar (o canal 2, 3...), porque o `joinOrCreate` filtra por
// `lugar` e `instancia`. A conexão é a da base; aqui ficam:
// - a autenticação (o token da conta Google, conferido pela persistência; sem nuvem, o token `local:` dos testes);
// - a entrada: pelo bilhete de uma troca de sala, ou carregando a ficha do slot (só na vila salva, ou criando o
//   personagem novo);
// - as pendências da sala do núcleo: gravar a ficha e trocar a sessão de sala (bilhete de uso único, 60 s).
// Um personagem fica em uma sala por vez (a mesma conta não entra duas vezes no mesmo slot).
// Marco 30 (30/10/2026, D-129): o coordenador guarda também os grupos, o perfil de quem está online (nome, classe,
// nível e lugar, para o grupo e o convite pelo nome) e a loja do mercado; os serviços que passam entre salas ficam em
// server/mundo-servicos.ts. 23/12/2026 (D-231): o coordenador mora em server/coordenador-mundo.ts.

import { randomUUID } from 'node:crypto';
import { matchMaker, ServerError, type AuthContext, type Client } from '@colyseus/core';
import { versaoDoConteudo } from '../../src/arena/protocolo';
import type { Celula } from '../../src/core/comandos';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { DT_MS } from '../../src/core/loop';
import { ehObjeto } from '../../src/core/validar';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import type { EstadoQueViaja } from '../../src/mundo/bagagem';
import type { InvocacaoQueViaja } from '../../src/mundo/comitiva';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { ID_LUGAR_MUNDO, idDoLugar, lerLugar } from '../../src/mundo/lugares';
import { SalaMundoContinuo } from '../../src/mundo/sala-continua';
import { SalaMundo, type PendenciaDoMundo, type ResultadoDoMercado } from '../../src/mundo/sala-mundo';
import { contaSocial } from '../conta-social';
import { separar, type CoordenadorDoMundo } from '../coordenador-mundo';
import { registrarLog } from '../metricas';
import { atenderMercado, atenderSocial } from '../mundo-servicos';
import { slotPermitido, slotValido, type PersistenciaMundo } from '../persistencia-mundo';
import { conferirMetodo, origemDoPedido, SalaColyseusBase, type MetadataDaSala } from './sala-base';

const INTERVALO_PENDENCIAS_MS = 200;

/** 09/11/2026 (D-144): uma falha passageira da nuvem não vira "sessão expirada": tenta mais uma vez. */
async function autenticarComRetentativa(p: PersistenciaMundo, token: string): Promise<string | null> {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const conta = await p.autenticar(token);
      if (conta) return conta;
    } catch {
      // a próxima tentativa decide
    }
    if (tentativa === 0) await new Promise((r) => setTimeout(r, 300));
  }
  return null;
}

export class SalaMundoColyseus extends SalaColyseusBase {
  static lan = false;
  static coordenador: CoordenadorDoMundo | null = null;

  private mundo!: SalaMundo;
  private canal = 1;
  /** A masmorra instanciada (vazio nos lugares compartilhados). Fica na metadata: o `joinOrCreate` filtra por ela. */
  private instancia = '';
  private readonly identidades = new Map<string, string>();

  private get coordenador(): CoordenadorDoMundo {
    const c = SalaMundoColyseus.coordenador;
    if (!c) throw new Error('mundo sem coordenador');
    return c;
  }

  protected criarSala(opcoes: unknown): SalaMundo {
    const o = ehObjeto(opcoes) ? opcoes : {};
    const lugar = lerLugar(this.coordenador.reino, o.lugar);
    if (!lugar) throw new ServerError(400, 'lugar_invalido');
    this.instancia = typeof o.instancia === 'string' ? o.instancia.slice(0, 120) : '';
    const opcoesDaSala = {
      registrarTroca:this.coordenador.lotes?.troca.bind(this.coordenador.lotes),
      ...(this.coordenador.lotes && {donoPresente:(id:string)=>this.coordenador.estaOnline(id) && !this.coordenador.emTroca(id)}),
      sino:this.coordenador.sino,
      convocarSino:this.coordenador.convocarSino.bind(this.coordenador),
      semente: Math.floor(Math.random() * 2 ** 31),
      canal: this.canal,
      // Marco 42 (D-176): MUNDO_HORA_MIN desloca a hora do Mundo (para ver a noite sem esperar).
      agora: this.coordenador.horaDoMundo,
      versaoConteudo: versaoDoConteudo(),
      portais: this.coordenador.portais,
      pedrasParty: this.coordenador.pedrasParty,
      codigoDoJogador: (conta: string) => this.coordenador.codigoDoJogador(conta),
      lote: this.coordenador.comercio.lote,
      acampados: this.coordenador.acampados,
      nivelDoAcampamento: (identidade: string) => this.coordenador.nivelDoAcampamento(identidade),
      contaSocial,
      amigos: (social: string) => this.coordenador.vinculos.amigos(social),
      nomeDaParty: (identidade: string) => this.coordenador.grupos.grupoDe(identidade)?.nome,
      grupoDoAcampado: (identidade: string) => this.coordenador.grupos.grupoDe(identidade)?.id ?? null,
      gravarAcampamentosAusentes: (r: import('../../src/mundo/sala-mundo').RegistroDeAcampamentos) => {
        void this.coordenador.gravarAcampamentosAusentes(r).catch(() => { registrarLog('mundo_gravacao_falhou', { motivo: 'acampamento' }); });
      },
      ...(this.instancia && { instancia: this.instancia }), // Marco 56 (D-209): as escadas levam o grupo na mesma instância.
    };
    // Marco 54 (D-207): o Mundo contínuo só depois de montado (a entrada tenta de novo, mundo-tela.ts).
    if (lugar.tipo === 'mundo') {
      if (!this.coordenador.continuo) throw new ServerError(400, 'lugar_invalido');
      const m = this.coordenador.mundoMontado;
      if (!m) throw new ServerError(503, 'mundo_aquecendo');
      this.mundo = new SalaMundoContinuo(this.coordenador.reino, this.coordenador.conteudo, m, opcoesDaSala);
    } else {
      this.mundo = new SalaMundo(this.coordenador.reino, lugar, this.coordenador.conteudo, { ...opcoesDaSala, molde: this.coordenador.moldeDe(lugar) });
    }
    this.mundo.lan = SalaMundoColyseus.lan;
    this.mundo.restaurarAcampamentosDaSala();
    this.clock.setInterval(() => {
      this.processarPendencias();
    }, INTERVALO_PENDENCIAS_MS);
    return this.mundo;
  }

  /** O canal é a ordem da sala entre as do mesmo lugar (a região cheia abre a próxima). */
  override async onCreate(opcoes: unknown): Promise<void> {
    const o = ehObjeto(opcoes) ? opcoes : {};
    const mesmas = (await matchMaker.query({ name: 'mundo' })).filter((s) => {
      const m = (s.metadata ?? {}) as { lugar?: unknown };
      return m.lugar === o.lugar;
    });
    this.canal = mesmas.length + 1;
    await this.coordenador.atualizarAcampamentosAusentes();
    await super.onCreate(opcoes);
    this.coordenador.registrarSala(this.roomId, this);
  }

  override onDispose(): void {
    // O Colyseus também descarta salas cuja criação foi recusada durante o aquecimento.
    if (this.sala instanceof SalaMundo) this.sala.liberarAcampamentosDaSala();
    SalaMundoColyseus.coordenador?.registrarSala(this.roomId, null);
    super.onDispose();
  }

  entregar(identidade: string, aviso: AvisoDoMundo): boolean {
    return this.mundo.entregar(identidade, aviso);
  }

  nivelAtual(identidade: string): number | undefined {
    return this.mundo.nivelAtual(identidade);
  }

  situacaoParty(identidade: string, observador: string) { return this.mundo.situacaoParty(identidade, observador); }

  visaoParty(identidade: string): import('../../src/mundo/avisos').VisaoExternaParty | null {
    return this.mundo.visaoParty(identidade);
  }

  definirGrupo(identidade: string, grupo: string | null): boolean {
    return this.mundo.definirGrupo(identidade, grupo);
  }

  concluirMercado(identidade: string, r: ResultadoDoMercado): boolean {
    return this.mundo.concluirMercado(identidade, r);
  }

  guardarTodos(): void {
    this.mundo.guardarTodos();
    this.processarPendencias();
  }

  liberarCaida(identidade: string): { ficha: FichaDoMundo | null } | null {
    for (const [sessionId, id] of this.identidades) {
      if (id !== identidade || !this.caidas.has(sessionId)) continue;
      this.identidades.delete(sessionId);
      super.soltarSessao(sessionId);
      let ficha: FichaDoMundo | null = null;
      for (const p of this.mundo.retirarPendencias()) {
        if (p.identidade === identidade && (p.tipo === 'gravar' || p.tipo === 'trocar')) ficha = p.ficha;
        this.atender(p);
      }
      // 09/11/2026 (D-144): a sessão despedida numa troca (sem pendência) também solta; antes ficava 'ja_jogando'.
      return { ficha };
    }
    return null;
  }

  protected metadataPropria(): MetadataDaSala {
    // `lugar` e `instancia` são os filtros do matchmaking (o setMetadata da base substitui tudo, então vão sempre).
    return { tipo: 'mundo', lugar: this.mundo.idLugar, instancia: this.instancia, canal: this.canal };
  }

  /**
   * 23/12/2026 (D-231): quem é a pessoa, antes de abrir a sala. A conta era conferida só na chegada do WebSocket, então
   * qualquer pedido sem conta abria salas do Mundo à vontade. Só o `joinOrCreate` entra aqui: pelo bilhete de uma troca
   * (que diz o lugar e a instância) ou pela conta, e então só no mundo aberto (os interiores são sempre por bilhete).
   */
  static override async onAuth(token: string, opcoes: unknown, contexto: AuthContext): Promise<{ conta: string }> {
    const c = SalaMundoColyseus.coordenador;
    if (!c) throw new ServerError(503, 'servidor_encerrando');
    conferirMetodo(contexto, ['joinOrCreate']);
    const o = ehObjeto(opcoes) ? opcoes : {};
    // 09/11/2026 (D-144): na troca de sala, o bilhete basta (o token venceu em 1 h e derrubava quem viajava).
    if (typeof o.bilhete === 'string') {
      const conta = c.contaDoBilhete(o.bilhete, o.lugar, o.instancia);
      if (!conta) throw new ServerError(403, 'bilhete_invalido');
      return { conta };
    }
    const lugar = lerLugar(c.reino, o.lugar);
    const id = lugar && idDoLugar(lugar);
    if (!lugar || !id || id==='regiao:vespera' || (lugar.tipo !== 'regiao' && lugar.tipo !== 'mundo') || o.instancia) throw new ServerError(400, 'lugar_invalido');
    // Com o Mundo contínuo de pé, a região é uma zona dele: uma sala à parte seria outro mundo.
    if (c.mundoMontado && c.lugarDaSala(id) !== id) throw new ServerError(400, 'lugar_invalido');
    if (lugar.tipo === 'mundo' && c.continuo && !c.mundoMontado) throw new ServerError(503, 'mundo_aquecendo');
    const limites = SalaColyseusBase.limites, agora = Date.now();
    if (limites && !limites.entradasPorOrigem.permitir(origemDoPedido(contexto), agora)) throw new ServerError(429, 'muitas_tentativas');
    const conta = token ? await autenticarComRetentativa(c.persistencia, token) : null;
    if (!conta) throw new ServerError(401, 'sem_conta');
    if (limites && !limites.entradasPorConta.permitir(conta, agora)) throw new ServerError(429, 'muitas_tentativas');
    return { conta };
  }

  protected override identidadeDe(client: Client): string | null {
    return this.identidades.get(client.sessionId) ?? null;
  }

  override async onJoin(client: Client, opcoes?: unknown): Promise<void> {
    const o = ehObjeto(opcoes) ? opcoes : {};
    const auth = client.auth as { conta?: unknown } | undefined;
    const conta = typeof auth?.conta === 'string' ? auth.conta : null;
    if (!conta) throw new ServerError(401, 'sem_conta');
    const slot = typeof o.bilhete === 'string' ? this.coordenador.slotDoBilhete(o.bilhete) : o.slot;
    if (!slotValido(slot)) throw new ServerError(400, typeof o.bilhete === 'string' ? 'bilhete_invalido' : 'slot_invalido');
    await this.coordenador.noSlot(conta, slot, async () => {
      const p = this.coordenador.persistencia;
      if (p.reservar && !await p.reservar(conta, slot)) throw new ServerError(409, 'ja_jogando');
      const entrada = await this.prepararEntrada(conta, o).catch((erro: unknown) => {
        this.coordenador.liberarReserva(conta + '#' + String(slot));
        throw erro;
      });
      const identidade = `${conta}#${String(entrada.slot)}`;
      if (!this.coordenador.entrar(identidade, this.roomId, client.sessionId)) throw new ServerError(409, 'ja_jogando');
      // Uma entrada pelo menu substitui qualquer transferência abandonada.
      if (typeof o.bilhete !== 'string') {
        this.coordenador.cancelarBilhetesDe(identidade);
        // A reserva só vira parte do save quando o personagem entra na simulação.
        entrada.ficha.jogadoEm = Date.now();
      }
      this.mundo.reservar(identidade, entrada.ficha, entrada.chegada, this.coordenador.grupos.grupoDe(identidade)?.id ?? null, entrada.comitiva, entrada.viagem, entrada.decorridoTicks);
      this.coordenador.registrarPerfil(identidade, entrada.ficha, this.mundo.idLugar);
      this.identidades.set(client.sessionId, identidade);
      void super.onJoin(client);
      registrarLog('mundo_entrada', { lugar: this.mundo.idLugar, canal: this.canal });
    });
  }

  protected override soltarSessao(sessionId: string): void {
    super.soltarSessao(sessionId);
    this.processarPendencias();
    const identidade = this.identidades.get(sessionId);
    this.identidades.delete(sessionId);
    // 01/11/2026: bilhete guarda a transferência, não uma sessão fantasma.
    // A sessão antiga nunca libera a reserva da nova, mesmo na mesma sala.
    if (identidade && this.coordenador.sair(identidade, this.roomId, sessionId) && !this.coordenador.emTroca(identidade)) {
      this.coordenador.saiuDoJogo(identidade);
    }
  }

  /** Pelo bilhete (troca de sala) ou pelo slot (entrar no jogo, sempre na vila salva; ou criar o personagem). */
  private async prepararEntrada(conta: string, o: Record<string, unknown>): Promise<{ slot: number; ficha: FichaDoMundo; chegada: Celula | null; comitiva: InvocacaoQueViaja[]; viagem: EstadoQueViaja | null; decorridoTicks: number }> {
    if (typeof o.bilhete === 'string') {
      const b = this.coordenador.usar(o.bilhete, conta, this.mundo.idLugar);
      if (!b) throw new ServerError(403, 'bilhete_invalido');
      this.coordenador.sair(`${conta}#${String(b.slot)}`);
      // D-169: as contagens seguem durante a viagem (o tempo entre o bilhete e a entrada, em ticks).
      const decorridoTicks = b.emitido ? Math.max(0, Math.round((Date.now() - b.emitido) / DT_MS)) : 0;
      const chegada = this.mundo instanceof SalaMundoContinuo && b.regiao ? this.mundo.chegadaNoAtlas(b.regiao, b.chegada, b.ficha) : b.chegada;
      return { slot: b.slot, ficha: b.ficha, chegada, comitiva: b.comitiva ?? [], viagem: b.viagem ?? null, decorridoTicks };
    }
    if (!slotValido(o.slot) || !await slotPermitido(this.coordenador.persistencia, conta, o.slot)) throw new ServerError(400, 'slot_invalido');
    const slot = o.slot;
    const identidade = `${conta}#${String(slot)}`;
    // A página recarregada: a sessão velha caiu e ainda está na reserva. 23/12/2026 (D-231): ela sai antes de ler a
    // ficha, e a entrada nova fica com a dela. Antes, a ficha da nuvem (até 60 s atrasada) entrava no lugar: o que foi
    // vendido ou largado nesse meio-tempo voltava para a mochila, e o que foi ganho sumia.
    const solta = this.coordenador.liberarCaida(identidade);
    if (!solta && this.coordenador.estaOnline(identidade)) throw new ServerError(409, 'ja_jogando');
    await this.coordenador.prepararAcampamentos();
    let ficha = solta?.ficha ? structuredClone(solta.ficha) : await this.coordenador.carregar(conta, slot);
    if (!SalaMundoColyseus.lan && !ficha && ehObjeto(o.criar) && typeof o.criar.classeId === 'string') {
      const nome = typeof o.criar.nome === 'string' ? o.criar.nome : '';
      ficha = fichaNova({ conteudo: this.coordenador.conteudo, balance: BALANCE_PADRAO }, this.coordenador.reino, o.criar.classeId, nome, randomUUID());
      if (ficha) await this.coordenador.persistencia.gravar(conta, slot, ficha);
    }
    if (!ficha) throw new ServerError(404, 'sem_personagem');
    this.coordenador.sincronizarAcampamentos(ficha, conta, slot, true);
    // Marco 54 (D-207): no Mundo contínuo, entra-se na sala do atlas, ao lado da pedra da vila salva.
    if (this.mundo instanceof SalaMundoContinuo) return { slot, ficha, chegada: this.mundo.chegadaInicial(ficha, o.nascer, this.coordenador.hostDaBarraca(ficha, conta, slot)), comitiva: [], viagem: null, decorridoTicks: 0 };
    if (this.mundo.idLugar !== `regiao:${ficha.vilaSalva}`) throw new ServerError(409, 'fora_da_vila_salva');
    return { slot, ficha, chegada: null, comitiva: [], viagem: null, decorridoTicks: 0 };
  }

  private processarPendencias(): void {
    for (const p of this.mundo.retirarPendencias()) this.atender(p);
  }

  private atender(p: PendenciaDoMundo): void {
    if (p.tipo === 'social') {
      atenderSocial(this.coordenador, p);
      return;
    }
    if (p.tipo === 'mercado') {
      void atenderMercado(this.coordenador, p);
      return;
    }
    if (p.tipo === 'aquecer') {
      void this.coordenador.aquecerSala(p.lugar);
      return;
    }
    const { conta, slot } = separar(p.identidade);
    this.coordenador.gravar(conta, slot, p.ficha);
    if (p.tipo === 'gravar') return;
    const destino = lerLugar(this.coordenador.reino, p.destino);
    if (!destino) return;
    const lugar = this.coordenador.lugarDaSala(idDoLugar(destino));
    const regiao = destino.tipo === 'regiao' && lugar === ID_LUGAR_MUNDO ? destino.regiao.id : undefined;
    const bilhete = this.coordenador.emitir({ conta, slot, ficha: p.ficha, lugar, chegada: p.chegada, instancia: p.instancia, comitiva: p.comitiva, ...(p.viagem && { viagem: p.viagem }), ...(regiao && { regiao }) });
    this.mundo.despedir(p.sessaoId, { tipo: 'trocarSala', lugar, bilhete, instancia: p.instancia });
    registrarLog('mundo_troca', { de: this.mundo.idLugar, para: lugar });
  }
}
