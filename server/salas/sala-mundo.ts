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
// server/mundo-servicos.ts.

import { createHash, randomUUID } from 'node:crypto';
import { matchMaker, ServerError, type AuthContext, type Client } from '@colyseus/core';
import { versaoDoConteudo } from '../../src/arena/protocolo';
import type { Celula } from '../../src/core/comandos';
import { conteudoOficial, type Conteudo } from '../../src/core/conteudo';
import { simularAusencia } from '../../src/mundo/saques';
import { acampamentosDaConta } from '../../src/mundo/painel-acampamentos';
import { acampamentosValidos } from '../../src/mundo/acampamento-sala';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { ehObjeto } from '../../src/core/validar';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { depositarNoBanco } from '../../src/mundo/banco';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { GruposDoMundo } from '../../src/mundo/grupos';
import { ID_LUGAR_MUNDO, idDoLugar, lerLugar, montarLugar, type Lugar, type LugarMontado } from '../../src/mundo/lugares';
import { etapasDoMundoContinuo, montarMundoContinuo, type MundoMontado } from '../../src/mundo/mundo-continuo';
import { SalaMundoContinuo } from '../../src/mundo/sala-continua';
import { modoPorId } from '../../src/core/conteudo';
import { MODO_MUNDO } from '../../src/mundo/sala-mundo';
import { reinoDoConteudo, type Reino } from '../../src/mundo/reino';
import { SalaMundo, type PendenciaDoMundo, type ResultadoDoMercado } from '../../src/mundo/sala-mundo';
import { PortaisTemporarios } from '../../src/mundo/portais-temporarios';
import type { InvocacaoQueViaja } from '../../src/mundo/comitiva';
import type { EstadoQueViaja } from '../../src/mundo/bagagem';
import { DT_MS } from '../../src/core/loop';
import { MercadoEmMemoria, type LojaDoMercado } from '../mercado-mundo';
import { registrarLog } from '../metricas';
import { atenderMercado, atenderSocial, publicarGrupo } from '../mundo-servicos';
import { Comercio } from '../comercio';
import { carregarAcampamentos } from '../acampamentos-conta';
import { contaSocial } from '../conta-social';
import { VinculosMundo } from '../vinculos-mundo';
import { slotPermitido, slotValido, type PersistenciaMundo } from '../persistencia-mundo';
import { SalaColyseusBase, type MetadataDaSala } from './sala-base';

const VALIDADE_BILHETE_MS = 60_000;
const INTERVALO_PENDENCIAS_MS = 200;
/** Marco 41 (D-169): de quanto em quanto tempo o mesmo lugar pode ser aquecido de novo. */
const AQUECER_CADA_MS = 30_000;
/** O tick do servidor em ms (o tempo da viagem vira ticks na chegada). */
const MS_POR_TICK = DT_MS;

interface Bilhete {
  conta: string;
  slot: number;
  ficha: FichaDoMundo;
  lugar: string;
  chegada: Celula | null;
  instancia: string | null;
  /** 09/11/2026 (D-144): as invocações que viajam com o personagem. */
  comitiva?: InvocacaoQueViaja[];
  /** Marco 54 (D-207): no Mundo contínuo, a região do destino (a chegada vem em coordenadas dela). */
  regiao?: string;
  /** Marco 41 (14/11/2026, D-169): o estado que vivia só na entidade e quando o bilhete saiu (o tempo da viagem). */
  viagem?: EstadoQueViaja;
  emitido?: number;
  expira: number;
}

/** O reino do Mundo (marco 29: o Reino Central, o único por enquanto). */
export const reinoDoMundo = (conteudo: Conteudo): Reino => reinoDoConteudo(conteudo);

/** O que o coordenador pede a uma sala: soltar a sessão caída e entregar a quem está nela (false = não está). */
interface SalaDoCoordenador {
  situacaoParty?(identidade: string, observador: string): import('../../src/mundo/avisos').MembroVisto['atual'];
  nivelAtual?(identidade: string): number | undefined;
  visaoParty?(identidade: string): import('../../src/mundo/avisos').VisaoExternaParty | null;
  /** null: a sessão está ativa; senão, a ficha que estava pendente (null se a sessão já tinha sido despedida). */
  liberarCaida(identidade: string): { ficha: FichaDoMundo | null } | null;
  entregar(identidade: string, aviso: AvisoDoMundo): boolean;
  definirGrupo(identidade: string, grupo: string | null): boolean;
  concluirMercado(identidade: string, r: ResultadoDoMercado): boolean;
}

interface Perfil {
  personagemId: string;
  nome: string;
  classeId: string;
  nivel: number;
}

/** O estado do Mundo no processo: o reino, a persistência, os bilhetes e quem está jogando. */
export class CoordenadorDoMundo {
  /** Código público da conta, sem enviar o identificador de login para a party. */
  codigoDoJogador(conta: string): string {
    return createHash('sha256').update('party:' + conta).digest('hex').slice(0, 8).toUpperCase();
  }

  readonly reino: Reino;
  private readonly bilhetes = new Map<string, Bilhete>();
  /** Personagem -> a sala em que está (quem sai de uma sala velha não derruba a entrada na nova). */
  private readonly online = new Map<string, string>();
  private readonly donosDaReserva = new Map<string, string>();
  private readonly salas = new Map<string, SalaDoCoordenador>();
  /** Personagem -> o texto da última ficha gravada (só enquanto está online). */
  private readonly gravadas = new Map<string, string>();
  private readonly gravacoesPendentes = new Map<string, Promise<void>>();
  private readonly operacoes = new Map<string, Promise<unknown>>();
  private readonly operacoesMercado = new Map<string, number>();
  /** 09/11/2026 (D-143): os Portais temporários abertos (as duas pontas podem estar em salas diferentes). */
  private cargaDeAcampamentos?: Promise<void>;
  prepararAcampamentos(): Promise<void> {
    return this.cargaDeAcampamentos ??= (async () => {
      for (const { identidade, ficha } of await carregarAcampamentos(this.persistencia,this.horaDoMundo())) {
        const dono = ficha.personagem.bolsa.personagemId;
        if (!this.acampados.has(dono)) this.acampados.set(dono, { identidade, ficha, salas: new Map() });
      }
    })().catch((erro: unknown) => { delete this.cargaDeAcampamentos; throw erro; });
  }

  readonly horaDoMundo = () => Date.now() + (Number(process.env.MUNDO_HORA_MIN ?? 0) || 0) * 60_000;

  reconciliarAusencia(dono: string, r: import('../../src/mundo/sala-mundo').RegistroDeAcampamentos, agora: number): boolean {
    let mudou = false;
    for (const a of [...(r.ficha.acampamento ? [r.ficha.acampamento] : []), ...(r.ficha.acampamentos ?? [])]) {
      if (a.simuladoAteMs !== undefined && (agora <= a.simuladoAteMs || (r.salas.has(a.regiao) && agora - a.simuladoAteMs < 2000))) continue;
      const regiao = this.reino.regioes.find(reg => reg.id === a.regiao);
      if (!regiao) continue;
      a.nivelFogueira ??= r.ficha.personagem.nivel;
      simularAusencia(a, agora, dono, regiao, { conteudo: this.conteudo, balance: BALANCE_PADRAO,
        contextoDosDrops: () => this.moldeDe({ tipo: 'regiao', regiao }).ctx });
      a.nivelFogueira = this.nivelDoAcampamento(r.identidade) ?? a.nivelFogueira;
      mudou = true;
    }
    if (mudou) acampamentosValidos(r.ficha, agora);
    return mudou;
  }

  async atualizarAcampamentosAusentes(): Promise<void> {
    for (const id of this.online.keys()) this.comercio.registrar(this.socialId(id));
    await this.prepararAcampamentos();
    for (const [dono, registro] of this.acampados) {
      if (this.reconciliarAusencia(dono, registro, this.horaDoMundo())) await this.gravarAcampamentosAusentes(registro);
    }
  }

  /** A seleção e a entrada consultam os mesmos acampamentos, inclusive antes do próximo checkpoint. */
  sincronizarAcampamentos(ficha: FichaDoMundo, conta: string, slot: number, entrada: boolean): void {
    const dono = ficha.personagem.bolsa.personagemId;
    const registro = this.acampados.get(dono);
    if (!registro || registro.identidade !== `${conta}#${String(slot)}`) return;
    const agora = this.horaDoMundo();
    if (entrada) this.reconciliarAusencia(dono, registro, agora);
    const ativos = acampamentosValidos({ ...registro.ficha }, agora);
    delete ficha.acampamento;
    ficha.acampamentos = ativos;
  }

  hostDaBarraca(ficha: FichaDoMundo, conta: string, slot: number) {
    const acessiveis = acampamentosDaConta(this.acampados, ficha.personagem.bolsa.personagemId, conta, contaSocial(conta), this.horaDoMundo());
    const base = { ficha, jogador: ficha.personagem.nome, acessiveis };
    const b = ficha.barraca;
    const host = b && this.acampados.get(b.dono);
    if (!b || !host) return base;
    const proprietario = separar(host.identidade).conta;
    if (proprietario !== conta && (this.grupos.grupoDe(host.identidade)?.id !== b.grupo ||
      this.grupos.grupoDe(conta + '#' + String(slot))?.id !== b.grupo)) return base;
    return { ficha: host.ficha, jogador: host.ficha.personagem.nome, acessiveis };
  }

  readonly acampados = new Map<string, import('../../src/mundo/sala-mundo').RegistroDeAcampamentos>();

  async gravarAcampamentosAusentes(registro: import('../../src/mundo/sala-mundo').RegistroDeAcampamentos): Promise<void> {
    const { conta, slot } = separar(registro.identidade);
    await this.noSlot(conta, slot, async () => {
      if (this.online.has(registro.identidade) || this.emTroca(registro.identidade)) return;
      const ficha = await this.carregar(conta, slot);
      if (this.acampados.get(registro.ficha.personagem.bolsa.personagemId) !== registro || !ficha || ficha.personagem.bolsa.personagemId !== registro.ficha.personagem.bolsa.personagemId) return;
      delete ficha.acampamento;
      if (registro.ficha.acampamento) ficha.acampamento = registro.ficha.acampamento;
      ficha.acampamentos = registro.ficha.acampamentos ?? [];
      this.gravar(conta, slot, ficha);
    });
  }

  readonly portais = new PortaisTemporarios();

  /** Uma compra em trânsito também precisa terminar antes de apagar o personagem. */
  iniciarMercado(identidade: string): () => void {
    this.operacoesMercado.set(identidade, (this.operacoesMercado.get(identidade) ?? 0) + 1);
    return () => {
      const restantes = (this.operacoesMercado.get(identidade) ?? 1) - 1;
      if (restantes > 0) this.operacoesMercado.set(identidade, restantes);
      else this.operacoesMercado.delete(identidade);
    };
  }

  /** Entrada e exclusão do mesmo slot não podem atravessar uma à outra durante I/O. */
  async noSlot<T>(conta: string, slot: number, fazer: () => Promise<T>): Promise<T> {
    const chave = `${conta}#${String(slot)}`;
    const anterior = this.operacoes.get(chave) ?? Promise.resolve();
    const atual = anterior.catch(() => {}).then(fazer);
    this.operacoes.set(chave, atual);
    try { return await atual; }
    finally { if (this.operacoes.get(chave) === atual) this.operacoes.delete(chave); }
  }

  slotDoBilhete(id: string): number | undefined { return this.bilhetes.get(id)?.slot; }

  /**
   * 09/11/2026 (D-144): a conta de um bilhete ainda válido. O bilhete (UUID de uso único, 60 s) já prova quem viaja:
   * a troca de sala não depende do token da conta, que vence em 1 h, nem de a nuvem responder naquele instante.
   */
  contaDoBilhete(id: string): string | null {
    const b = this.bilhetes.get(id);
    return b && b.expira >= Date.now() ? b.conta : null;
  }

  async excluir(conta: string, slot: number, nome: string): Promise<string | null> {
    return this.noSlot(conta, slot, async () => {
      const identidade = `${conta}#${String(slot)}`;
      if (this.online.has(identidade) || this.emTroca(identidade)) return 'ja_jogando';
      if (this.operacoesMercado.has(identidade)) return 'mercado_pendente';
      const ficha = await this.carregar(conta, slot);
      if (!ficha) return 'sem_personagem';
      if (ficha.personagem.nome !== nome) return 'nome_diferente';
      // O mercado identifica o vendedor pelo slot. Evita herdar anúncios de um personagem apagado.
      if ((await this.mercado.doVendedor(identidade)).length) return 'mercado_pendente';
      if (this.operacoesMercado.has(identidade)) return 'mercado_pendente';
      await this.vinculos.excluir(ficha.personagem.bolsa.personagemId, conta, slot);
      this.acampados.delete(ficha.personagem.bolsa.personagemId);
      this.gravadas.delete(identidade);
      this.cancelarBilhetesDe(identidade);
      this.saiuDoJogo(identidade);
      return null;
    });
  }
  /** 09/11/2026 (D-144): cada lugar montado uma vez (as salas novas clonam o estado inicial). */
  private readonly moldes = new Map<string, LugarMontado>();

  moldeDe(lugar: Lugar): LugarMontado {
    const id = idDoLugar(lugar);
    let m = this.moldes.get(id);
    if (!m) {
      m = montarLugar(this.conteudo, this.reino, lugar, modoPorId(this.conteudo, MODO_MUNDO));
      this.moldes.set(id, m);
    }
    return m;
  }

  /**
   * 09/11/2026 (D-144): monta as regiões logo que o servidor sobe, uma por vez com folga entre elas, para a primeira
   * entrada em cada região não travar quem já está jogando.
   */
  aquecer(intervaloMs = 250): void {
    if (this.continuo) {
      // Marco 54 (D-207): o atlas inteiro, uma região por vez (cada uma de 0,4 a 0,9 s de CPU).
      const etapas = etapasDoMundoContinuo(this.conteudo, this.reino, modoPorId(this.conteudo, MODO_MUNDO));
      const passo = () => {
        const r = etapas.next();
        if (r.done) {
          this.mundoMontado = r.value;
          registrarLog('mundo_continuo_pronto', { largura: r.value.atlas.largura, altura: r.value.atlas.altura, entidades: r.value.estado.entidades.length });
          return;
        }
        setTimeout(passo, intervaloMs).unref();
      };
      setTimeout(passo, intervaloMs).unref();
      return;
    }
    const ids = this.reino.regioes.map((r) => `regiao:${r.id}`);
    const proxima = () => {
      const id = ids.shift();
      if (id === undefined) return;
      const lugar = lerLugar(this.reino, id);
      if (lugar && !this.moldes.has(id)) this.moldeDe(lugar);
      setTimeout(proxima, intervaloMs).unref();
    };
    setTimeout(proxima, intervaloMs).unref();
  }

  /**
   * Marco 54 (26/11/2026, D-207): o Mundo contínuo (`continuo` no modo, ou MUNDO_CONTINUO=1 no servidor). As regiões
   * viram uma sala só por canal, montada ao subir; até ficar pronta, a entrada espera.
   */
  readonly continuo: boolean;
  mundoMontado: MundoMontado | null = null;

  /** Monta o atlas de uma vez (os testes; o servidor usa o `aquecer`, em etapas). */
  montarMundoAgora(): MundoMontado {
    this.mundoMontado ??= montarMundoContinuo(this.conteudo, this.reino, modoPorId(this.conteudo, MODO_MUNDO));
    return this.mundoMontado;
  }

  /** A sala de um destino: no Mundo contínuo, toda região é o atlas. */
  lugarDaSala(lugar: string): string {
    return this.continuo && lugar.startsWith('regiao:') ? ID_LUGAR_MUNDO : lugar;
  }

  /** Personagem -> o lugar onde está (para o grupo) e o perfil (o convite pelo nome). */
  private readonly lugares = new Map<string, string>();
  private readonly perfis = new Map<string, Perfil>();
  readonly grupos: GruposDoMundo;
  readonly vinculos: VinculosMundo;
  readonly comercio: Comercio;

  constructor(
    readonly persistencia: PersistenciaMundo,
    readonly conteudo: Conteudo = conteudoOficial(),
    readonly mercado: LojaDoMercado = new MercadoEmMemoria(),
    dir?: string,
  ) {
    this.comercio = new Comercio(BALANCE_PADRAO.mundo.lojaDungeon,this.horaDoMundo,dir);
    this.reino = reinoDoMundo(conteudo);
    this.continuo = modoPorId(conteudo, MODO_MUNDO).continuo === true || process.env.MUNDO_CONTINUO === '1';
    const g = BALANCE_PADRAO.mundo.grupo;
    this.grupos = new GruposDoMundo(g.max, g.conviteS * 1000, randomUUID);
    this.vinculos = new VinculosMundo(persistencia, (id, aviso) => this.entregarA(id, aviso));
  }

  /** Quem entrou numa sala: o perfil e o lugar (o grupo mostra onde cada um está). */
  registrarPerfil(identidade: string, ficha: FichaDoMundo, lugar: string): void {
    const p = ficha.personagem;
    this.comercio.registrar(this.socialId(identidade));
    this.perfis.set(identidade, { personagemId: p.bolsa.personagemId, nome: p.nome, classeId: p.bolsa.classeId, nivel: p.nivel });
    this.vinculos.entrou(identidade, { id: p.bolsa.personagemId, nome: p.nome }, contaSocial(separar(identidade).conta));
    const anterior = this.grupos.ativar(identidade);
    if (anterior && anterior !== identidade) {
      this.definirGrupoDe(anterior, null);
      if (!this.online.has(anterior)) this.perfis.delete(anterior);
    }
    this.lugares.set(identidade, lugar);
    const grupo = this.grupos.grupoDe(identidade);
    if (grupo) publicarGrupo(this, grupo);
  }

  socialId(identidade: string) { return contaSocial(separar(identidade).conta); }

  perfil(identidade: string): Perfil | undefined {
    return this.perfis.get(identidade);
  }

  situacaoParty(id: string, observador: string): import('../../src/mundo/avisos').MembroVisto['atual'] {
    const atual = this.salaDe(id)?.situacaoParty?.(id, observador);
    if (!atual || this.online.get(id) === this.online.get(observador)) return atual;
    // Cada sala tem seu próprio espaço de ids. Nunca convidar um homônimo de outro canal.
    const remoto = { ...atual };
    delete remoto.id;
    return remoto;
  }

  lugarDe(identidade: string): string | null {
    return this.online.has(identidade) ? (this.lugares.get(identidade) ?? null) : null;
  }

  private salaDe(identidade: string): SalaDoCoordenador | undefined {
    const id = this.online.get(identidade);
    return id === undefined ? undefined : this.salas.get(id);
  }

  nivelDoAcampamento(identidade: string): number | undefined {
    if (!this.online.has(identidade)) return undefined;
    const membros = this.grupos.grupoDe(identidade)?.membros ?? [identidade];
    let soma = 0;
    const presentes = membros.filter(id => this.online.has(id));
    for (const membro of presentes) {
      const nivel = this.salaDe(membro)?.nivelAtual?.(membro) ?? this.perfil(membro)?.nivel;
      if (nivel === undefined) return undefined;
      soma += nivel;
    }
    return presentes.length ? soma / presentes.length : undefined;
  }

  entregarA(identidade: string, aviso: AvisoDoMundo): boolean {
    return this.salaDe(identidade)?.entregar(identidade, aviso) ?? false;
  }

  definirGrupoDe(identidade: string, grupo: string | null): boolean {
    return this.salaDe(identidade)?.definirGrupo(identidade, grupo) ?? false;
  }

  private readonly ultimaVisaoParty = new Map<string, number>();
  visoesParty(quem: string): void {
    const agora = Date.now();
    if (agora - (this.ultimaVisaoParty.get(quem) ?? 0) < 200) return;
    this.ultimaVisaoParty.set(quem, agora);
    const grupo = this.grupos.grupoDe(quem);
    const salas = new Set<string>();
    const visoes: import('../../src/mundo/avisos').VisaoExternaParty[] = [];
    for (const membro of grupo?.membros ?? []) {
      const salaId = this.online.get(membro);
      if (!salaId || salaId === this.online.get(quem) || salas.has(salaId)) continue;
      salas.add(salaId);
      const visao = this.salaDe(membro)?.visaoParty?.(membro);
      if (visao) visoes.push(visao);
    }
    this.entregarA(quem, { tipo: 'visoesParty', visoes });
  }

  /** Entrega o resultado do mercado na sala onde a pessoa está; se saiu do jogo, no banco da ficha guardada. */
  async concluirMercadoDe(identidade: string, r: ResultadoDoMercado): Promise<void> {
    if (this.salaDe(identidade)?.concluirMercado(identidade, r)) return;
    const { conta, slot } = separar(identidade);
    await this.noSlot(conta, slot, async () => {
      if (this.salaDe(identidade)?.concluirMercado(identidade, r)) return;
      const ficha = await this.carregar(conta, slot);
      if (!ficha) {
        registrarLog('mundo_mercado_entrega_perdida', { itens: r.itens.length, ouro: r.ouro + r.ouroNoBanco });
        return;
      }
      depositarNoBanco(ficha.banco, r.itens, r.ouro + r.ouroNoBanco);
      await this.persistencia.gravar(conta, slot, ficha);
      this.gravadas.delete(identidade);
    });
  }

  /** Saiu do jogo de vez (não é troca de sala): mantém a vaga da conta na party. */
  saiuDoJogo(identidade: string): void {
    this.vinculos.saiu(identidade);
    this.grupos.desconectar(identidade);
    this.ultimaVisaoParty.delete(identidade);
    const grupo = this.grupos.grupoDe(identidade);
    if (grupo) publicarGrupo(this, grupo);
    else this.perfis.delete(identidade);
    this.lugares.delete(identidade);
  }

  emitir(b: Omit<Bilhete, 'expira'>): string {
    const agora = Date.now();
    for (const [k, x] of this.bilhetes) if (x.expira < agora) this.bilhetes.delete(k);
    const id = randomUUID();
    this.bilhetes.set(id, { ...b, emitido: agora, expira: agora + VALIDADE_BILHETE_MS });
    return id;
  }

  private readonly aquecendo = new Map<string, number>();

  /**
   * Marco 41 (14/11/2026, D-169): alguém entrou na passagem para `lugar`. Se não há sala aberta de lá, abre uma agora
   * (gerar a região leva tempo): a troca no meio da passagem encontra a sala pronta. Uma vez a cada 30 s por lugar;
   * a sala vazia expira como as outras.
   */
  async aquecerSala(lugar: string): Promise<void> {
    const agora = Date.now();
    if ((this.aquecendo.get(lugar) ?? 0) > agora || !lerLugar(this.reino, lugar)) return;
    this.aquecendo.set(lugar, agora + AQUECER_CADA_MS);
    const abertas = await matchMaker.query({ name: 'mundo' });
    const pronta = abertas.some((s) => {
      const m = (s.metadata ?? {}) as { lugar?: unknown; instancia?: unknown };
      return m.lugar === lugar && !m.instancia && s.clients < s.maxClients && !s.locked;
    });
    if (!pronta) await matchMaker.createRoom('mundo', { lugar, instancia: '' }).catch(() => undefined);
  }

  usar(id: string, conta: string, lugar: string): Bilhete | null {
    const b = this.bilhetes.get(id);
    if (!b || b.conta !== conta || b.lugar !== lugar || b.expira < Date.now()) return null;
    this.bilhetes.delete(id);
    return b;
  }

  /** Há bilhete em aberto para o personagem (está trocando de sala: não conta como saída). */
  emTroca(identidade: string): boolean {
    for (const [id, b] of this.bilhetes) {
      if (b.expira <= Date.now()) { this.bilhetes.delete(id); continue; }
      if (`${b.conta}#${String(b.slot)}` === identidade) return true;
    }
    return false;
  }

  cancelarBilhetesDe(identidade: string): void {
    for (const [id, b] of this.bilhetes) if (`${b.conta}#${String(b.slot)}` === identidade) this.bilhetes.delete(id);
  }

  entrar(identidade: string, sala: string, sessao = sala): boolean {
    if (this.online.has(identidade)) return false;
    this.online.set(identidade, sala);
    this.donosDaReserva.set(identidade, sessao);
    return true;
  }

  sair(identidade: string, sala: string | null = null, sessao?: string): boolean {
    if (sala !== null && this.online.get(identidade) !== sala) return false;
    if (sessao !== undefined && this.donosDaReserva.get(identidade) !== sessao) return false;
    this.donosDaReserva.delete(identidade);
    this.online.delete(identidade);
    // Sem guardar a última gravada de quem saiu (a troca de sala também passa aqui: custa uma gravação a mais).
    this.gravadas.delete(identidade);
    return true;
  }

  registrarSala(id: string, sala: SalaDoCoordenador | null): void {
    if (sala) this.salas.set(id, sala);
    else {
      this.salas.delete(id);
      for (const [identidade, salaId] of this.online) if (salaId === id) {
        this.sair(identidade, id);
        this.saiuDoJogo(identidade);
      }
    }
  }

  /**
   * Marco 29 (30/10/2026): o personagem que está online por uma sessão caída (a página recarregada fica 30 s na
   * reserva de reconexão) é solto, com a ficha atual, para a entrada nova. null quando a sessão está ativa.
   */
  liberarCaida(identidade: string): { ficha: FichaDoMundo | null } | null {
    const sala = this.online.get(identidade);
    const solta = sala === undefined ? null : (this.salas.get(sala)?.liberarCaida(identidade) ?? null);
    if (solta) this.sair(identidade);
    return solta;
  }

  /**
   * Marco 30 (30/10/2026, D-129): grava só quando a ficha mudou desde a última gravação deste processo (o checkpoint
   * de 60 s de quem está parado na vila não vai ao banco). A falha esquece a última, para a próxima tentar de novo.
   */
  gravar(conta: string, slot: number, ficha: FichaDoMundo): void {
    const chave = `${conta}#${String(slot)}`;
    const texto = JSON.stringify(ficha);
    if (this.gravadas.get(chave) === texto) return;
    this.gravadas.set(chave, texto);
    // 01/11/2026: saída e checkpoints gravam em ordem; reentrada aguarda o último save.
    const copia = structuredClone(ficha);
    const pendente = (this.gravacoesPendentes.get(chave) ?? Promise.resolve()).then(() => this.persistencia.gravar(conta, slot, copia)).catch((e: unknown) => {
      if (this.gravadas.get(chave) === texto) this.gravadas.delete(chave);
      registrarLog('mundo_gravacao_falhou', { motivo: e instanceof Error ? e.message : String(e) });
    }).finally(() => {
      if (this.gravacoesPendentes.get(chave) === pendente) this.gravacoesPendentes.delete(chave);
    });
    this.gravacoesPendentes.set(chave, pendente);
  }

  async carregar(conta: string, slot: number): Promise<FichaDoMundo | null> {
    await this.gravacoesPendentes.get(`${conta}#${String(slot)}`);
    return this.persistencia.carregar(conta, slot);
  }
}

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

const separar = (identidade: string): { conta: string; slot: number } => {
  const i = identidade.lastIndexOf('#');
  return { conta: identidade.slice(0, i), slot: Number(identidade.slice(i + 1)) };
};

export class SalaMundoColyseus extends SalaColyseusBase {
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
      semente: Math.floor(Math.random() * 2 ** 31),
      canal: this.canal,
      // Marco 42 (D-176): MUNDO_HORA_MIN desloca a hora do Mundo (para ver a noite sem esperar).
      agora: this.coordenador.horaDoMundo,
      versaoConteudo: versaoDoConteudo(),
      portais: this.coordenador.portais,
      codigoDoJogador: (conta: string) => this.coordenador.codigoDoJogador(conta),
      lote: this.coordenador.comercio.lote,
      acampados: this.coordenador.acampados,
      nivelDoAcampamento: (identidade: string) => this.coordenador.nivelDoAcampamento(identidade),
      contaSocial,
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

  liberarCaida(identidade: string): { ficha: FichaDoMundo | null } | null {
    for (const [sessionId, id] of this.identidades) {
      if (id !== identidade || !this.caidas.has(sessionId)) continue;
      this.identidades.delete(sessionId);
      this.encerrarCaida(sessionId);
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

  override async onAuth(_client: Client, opcoes: unknown, contexto: AuthContext): Promise<{ conta: string }> {
    // 09/11/2026 (D-144): na troca de sala, o bilhete basta (o token venceu em 1 h e derrubava quem viajava).
    const o = ehObjeto(opcoes) ? opcoes : {};
    const doBilhete = typeof o.bilhete === 'string' ? this.coordenador.contaDoBilhete(o.bilhete) : null;
    if (doBilhete) return { conta: doBilhete };
    const conta = contexto.token ? await autenticarComRetentativa(this.coordenador.persistencia, contexto.token) : null;
    if (!conta) throw new ServerError(401, 'sem_conta');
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
      const entrada = await this.prepararEntrada(conta, o);
      const identidade = `${conta}#${String(entrada.slot)}`;
      if (!this.coordenador.entrar(identidade, this.roomId, client.sessionId)) {
        // A página recarregada: a sessão velha caiu e ainda está na reserva; a entrada nova fica com a ficha dela.
        const solta = this.coordenador.liberarCaida(identidade);
        if (!solta || !this.coordenador.entrar(identidade, this.roomId, client.sessionId)) throw new ServerError(409, 'ja_jogando');
        if (entrada.chegada === null && solta.ficha) entrada.ficha = solta.ficha;
      }
      // Uma entrada pelo menu substitui qualquer transferência abandonada.
      if (typeof o.bilhete !== 'string') this.coordenador.cancelarBilhetesDe(identidade);
      this.mundo.reservar(identidade, entrada.ficha, entrada.chegada, this.coordenador.grupos.grupoDe(identidade)?.id ?? null, entrada.comitiva, entrada.viagem, entrada.decorridoTicks);
      this.coordenador.registrarPerfil(identidade, entrada.ficha, this.mundo.idLugar);
      this.identidades.set(client.sessionId, identidade);
      void super.onJoin(client);
      registrarLog('mundo_entrada', { lugar: this.mundo.idLugar, canal: this.canal });
    });
  }

  override onLeave(client: Client): void {
    void super.onLeave(client);
    this.processarPendencias();
    const identidade = this.identidades.get(client.sessionId);
    this.identidades.delete(client.sessionId);
    // 01/11/2026: bilhete guarda a transferência, não uma sessão fantasma.
    // A sessão antiga nunca libera a reserva da nova, mesmo na mesma sala.
    if (identidade && this.coordenador.sair(identidade, this.roomId, client.sessionId) && !this.coordenador.emTroca(identidade)) {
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
      const decorridoTicks = b.emitido ? Math.max(0, Math.round((Date.now() - b.emitido) / MS_POR_TICK)) : 0;
      const chegada = this.mundo instanceof SalaMundoContinuo && b.regiao ? this.mundo.chegadaNoAtlas(b.regiao, b.chegada) : b.chegada;
      return { slot: b.slot, ficha: b.ficha, chegada, comitiva: b.comitiva ?? [], viagem: b.viagem ?? null, decorridoTicks };
    }
    if (!slotValido(o.slot) || !await slotPermitido(this.coordenador.persistencia, conta, o.slot)) throw new ServerError(400, 'slot_invalido');
    const slot = o.slot;
    await this.coordenador.prepararAcampamentos();
    let ficha = await this.coordenador.carregar(conta, slot);
    if (!ficha && ehObjeto(o.criar) && typeof o.criar.classeId === 'string') {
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
