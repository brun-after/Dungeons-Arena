// O coordenador do Mundo (marco 29, D-128): o que vale para o processo inteiro, fora das salas do Colyseus: o reino, a
// persistência, os bilhetes das trocas de sala, quem está jogando e onde, os grupos, os vínculos, o mercado e o comércio.
// 23/12/2026 (D-231): saiu de salas/sala-mundo.ts, que fica só com a conexão e a entrada. As gravações também mudaram:
// o que a nuvem recusa é tentado de novo, e o servidor espera por elas ao encerrar.

import { createHash, randomUUID } from 'node:crypto';
import { matchMaker } from '@colyseus/core';
import type { Celula } from '../src/core/comandos';
import { conteudoOficial, modoPorId, type Conteudo } from '../src/core/conteudo';
import { BALANCE_PADRAO } from '../src/core/contexto';
import { acampamentosValidos } from '../src/mundo/acampamento-sala';
import type { AvisoDoMundo } from '../src/mundo/avisos';
import type { EstadoQueViaja } from '../src/mundo/bagagem';
import { depositarNoBanco } from '../src/mundo/banco';
import type { InvocacaoQueViaja } from '../src/mundo/comitiva';
import type { FichaDoMundo } from '../src/mundo/ficha-mundo';
import { GruposDoMundo } from '../src/mundo/grupos';
import { ID_LUGAR_MUNDO, idDoLugar, lerLugar, montarLugar, type Lugar, type LugarMontado } from '../src/mundo/lugares';
import { etapasDoMundoContinuo, montarMundoContinuo, type MundoMontado } from '../src/mundo/mundo-continuo';
import { acampamentosDaConta } from '../src/mundo/painel-acampamentos';
import { PortaisTemporarios } from '../src/mundo/portais-temporarios';
import { PedrasParty } from '../src/mundo/pedras-party';
import { reinoDoConteudo, type Reino } from '../src/mundo/reino';
import { MODO_MUNDO, type ResultadoDoMercado } from '../src/mundo/sala-mundo';
import { simularAusencia } from '../src/mundo/saques';
import { carregarAcampamentos } from './acampamentos-conta';
import { Comercio } from './comercio';
import { contaSocial } from './conta-social';
import { MercadoEmMemoria, type LojaDoMercado } from './mercado-mundo';
import { registrarLog } from './metricas';
import { publicarGrupo, avisoDoMercado } from './mundo-servicos';
import { LotesMundo, type Entrega, type Pedido } from './lotes-mundo';
import type { PersistenciaMundo } from './persistencia-mundo';
import { VinculosMundo } from './vinculos-mundo';

const VALIDADE_BILHETE_MS = 60_000;
/** Marco 41 (D-169): de quanto em quanto tempo o mesmo lugar pode ser aquecido de novo. */
const AQUECER_CADA_MS = 30_000;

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
  situacaoParty?(identidade: string, observador: string): import('../src/mundo/avisos').MembroVisto['atual'];
  nivelAtual?(identidade: string): number | undefined;
  visaoParty?(identidade: string): import('../src/mundo/avisos').VisaoExternaParty | null;
  /** null: a sessão está ativa; senão, a ficha que estava pendente (null se a sessão já tinha sido despedida). */
  liberarCaida(identidade: string): { ficha: FichaDoMundo | null } | null;
  entregar(identidade: string, aviso: AvisoDoMundo): boolean;
  definirGrupo(identidade: string, grupo: string | null): boolean;
  concluirMercado(identidade: string, r: ResultadoDoMercado): boolean;
  /** 23/12/2026 (D-231): a saída avisada por fora da conexão, pela chave de reconexão da sessão. */
  encerrarPelaChave?(chave: string): boolean;
  /** 23/12/2026 (D-231): o servidor vai encerrar; a ficha de agora de cada um vai para a gravação. */
  guardarTodos?(): void;
}

interface Perfil {
  personagemId: string;
  nome: string;
  classeId: string;
  nivel: number;
}

/** O estado do Mundo no processo: o reino, a persistência, os bilhetes e quem está jogando. */
import { ID_VESPERA } from '../src/mundo/ultimo-sino';
import type { Aventureiro } from '../src/mundo/expedicao-sino';
import { ExpedicoesReino } from '../src/mundo/expedicoes-reino';

export class CoordenadorDoMundo {
  readonly lotes?: LotesMundo;
  private aplicarEntrega(e:Entrega, pendente?:FichaDoMundo) {
    const id=e.identidade;
    if (!this.salaDe(id)?.concluirMercado(id,e)) {
      const ficha = this.bilheteDe(id)?.ficha ?? pendente;
      if (ficha) depositarNoBanco(ficha.banco,e.itens,e.ouro+e.ouroNoBanco);
    }
    if (e.motivo) this.entregarA(id,{tipo:'recusa',motivo:e.motivo});
    void this.atualizarQuadro(id);
  }
  async atualizarQuadro(identidade:string, pedido?:Pedido) {
    const p:Pedido=pedido??{tipo:'mercado',identidade,nome:'',acao:{a:'mercado',op:'listar',pagina:0,busca:''},reserva:{item:null,ouro:0}};
    try {
      const canal=this.lotes?.canal;
      const a=p.acao;
      if (a.op!=='listar') return;
      const aviso=canal?.quadro ? await canal.quadro(p) : await avisoDoMercado(this,identidade,a.pagina,a.busca);
      this.entregarA(identidade,aviso);
    } catch { this.entregarA(identidade,{tipo:'recusa',motivo:'mercado_indisponivel'}); }
  }
  private readonly livrosPendentes=new Map<string,import('../src/mundo/conselho-sino').LivroSino>();
  readonly sino = new ExpedicoesReino(randomUUID,()=>this.horaDoMundo(),(id,livro)=>{
    if (this.lotes) { this.lotes.sino(id,livro); return; }
    this.livrosPendentes.set(id,livro);
    this.gravarSino(id);
  });
  private gravarSino(id:string){
    const chave='sino:'+id, livro=this.livrosPendentes.get(id);
    if(!livro||this.gravacoesPendentes.has(chave))return;
    const escrita=Promise.resolve().then(()=>this.persistencia.gravarSino?.(id,livro)).then(()=>{
      if(this.livrosPendentes.get(id)===livro)this.livrosPendentes.delete(id);
    }).catch((e:unknown)=>{
      registrarLog('mundo_gravacao_falhou',{motivo:String(e)});
    }).finally(()=>{
      this.gravacoesPendentes.delete(chave);
      if(this.livrosPendentes.get(id)!==livro)this.gravarSino(id);
    });
    this.gravacoesPendentes.set(chave,escrita);
  }
  convocarSino(j:Aventureiro) {
    const id=j.p.identidade;
    this.sino.convidar(j,this.grupos.grupoDe(id)?.membros??[]);
    void this.vinculos.aliados(id,ids=> { this.sino.convidar(j,ids); });
  }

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
  /** 23/12/2026 (D-231): a última ficha que a nuvem recusou, de cada personagem: tenta de novo e vale na reentrada. */
  private readonly naoGravadas = new Map<string, { conta: string; slot: number; ficha: FichaDoMundo }>();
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

  private readonly mescladosAlterados = new Set<import('../src/mundo/sala-mundo').RegistroDeAcampamentos>();

  reconciliarAusencia(dono: string, r: import('../src/mundo/sala-mundo').RegistroDeAcampamentos, agora: number): boolean {
    let mudou = false;
    for (const a of [...(r.ficha.acampamento ? [r.ficha.acampamento] : []), ...(r.ficha.acampamentos ?? [])]) {
      if (a.simuladoAteMs !== undefined && (agora <= a.simuladoAteMs || (r.salas.has(a.regiao) && agora - a.simuladoAteMs < 2000))) continue;
      const regiao = this.reino.regioes.find(reg => reg.id === a.regiao);
      if (!regiao) continue;
      a.nivelFogueira ??= r.ficha.personagem.nivel;
      simularAusencia(a, agora, dono, regiao, { conteudo: this.conteudo, balance: BALANCE_PADRAO,
        contextoDosDrops: () => this.moldeDe({ tipo: 'regiao', regiao }).ctx }, undefined, r.ficha.resgates ??= [],
        { dono, registros: this.acampados, salvar: registro => { this.mescladosAlterados.add(registro); } });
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
    for (const registro of this.mescladosAlterados) {
      this.mescladosAlterados.delete(registro);
      await this.gravarAcampamentosAusentes(registro);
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
    ficha.resgates = registro.ficha.resgates ??= [];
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

  readonly acampados = new Map<string, import('../src/mundo/sala-mundo').RegistroDeAcampamentos>();

  async gravarAcampamentosAusentes(registro: import('../src/mundo/sala-mundo').RegistroDeAcampamentos): Promise<void> {
    const { conta, slot } = separar(registro.identidade);
    await this.noSlot(conta, slot, async () => {
      if (this.online.has(registro.identidade) || this.emTroca(registro.identidade)) return;
      const ficha = await this.carregar(conta, slot);
      if (this.acampados.get(registro.ficha.personagem.bolsa.personagemId) !== registro || !ficha || ficha.personagem.bolsa.personagemId !== registro.ficha.personagem.bolsa.personagemId) return;
      delete ficha.acampamento;
      if (registro.ficha.acampamento) ficha.acampamento = registro.ficha.acampamento;
      ficha.acampamentos = registro.ficha.acampamentos ?? [];
      ficha.resgates = registro.ficha.resgates ?? [];
      if (this.lotes && !this.lotes.canal.reservado(registro.identidade)) {
        // Um conflito com a LAN invalida a cópia offline. Nunca reaplicar como save de uma sessão posterior.
        await this.persistencia.gravar(conta,slot,ficha);
        return;
      }
      this.gravar(conta, slot, ficha);
    });
  }

  readonly portais = new PortaisTemporarios();
  readonly pedrasParty = new PedrasParty();

  /** Uma compra em trânsito também precisa terminar antes de apagar o personagem. */
  iniciarMercado(identidade: string): () => void {
    this.operacoesMercado.set(identidade, (this.operacoesMercado.get(identidade) ?? 0) + 1);
    return () => {
      const restantes = (this.operacoesMercado.get(identidade) ?? 1) - 1;
      if (restantes > 0) this.operacoesMercado.set(identidade, restantes);
      else this.operacoesMercado.delete(identidade);
    };
  }

  /** Serializa entrada, renomeação, exclusão e demais operações do mesmo slot durante I/O. */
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
  // 23/12/2026 (D-231): o bilhete só abre o lugar e a instância para onde foi emitido.
  contaDoBilhete(id: string, lugar: unknown, instancia: unknown): string | null {
    const b = this.bilhetes.get(id);
    return b && b.expira >= Date.now() && b.lugar === lugar && (b.instancia ?? '') === (instancia ?? '') ? b.conta : null;
  }

  async renomear(conta: string, slot: number, personagemId: string, nome: string): Promise<string | null> {
    return this.noSlot(conta, slot, async () => {
      const identidade = `${conta}#${String(slot)}`;
      if (this.online.has(identidade) || this.emTroca(identidade)) return 'ja_jogando';
      const ficha = await this.carregar(conta, slot);
      // A tela pode ter ficado aberta enquanto outro aparelho recriava o slot.
      if (!ficha || ficha.personagem.bolsa.personagemId !== personagemId) return 'sem_personagem';
      if (this.naoGravadas.has(identidade)) return 'indisponivel';
      ficha.personagem.nome = nome;
      await this.persistencia.gravar(conta, slot, ficha);
      this.gravadas.delete(identidade);
      const acampado = this.acampados.get(personagemId);
      if (acampado) acampado.ficha.personagem.nome = nome;
      const perfil = this.perfis.get(identidade);
      if (perfil) perfil.nome = nome;
      const grupo = this.grupos.grupoDe(identidade);
      if (grupo) publicarGrupo(this, grupo);
      return null;
    });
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
      this.naoGravadas.delete(identidade);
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
    return this.continuo && lugar !== ID_VESPERA && lugar.startsWith('regiao:') ? ID_LUGAR_MUNDO : lugar;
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
    if (persistencia.integracao) this.lotes=new LotesMundo(persistencia.integracao,
      ()=>{this.guardarTodos();},(e,f)=>{this.aplicarEntrega(e,f);},
      id=>{this.entregarA(id,{tipo:'recusa',motivo:'sincronizacao_pendente'});});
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

  situacaoParty(id: string, observador: string): import('../src/mundo/avisos').MembroVisto['atual'] {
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
    const visoes: import('../src/mundo/avisos').VisaoExternaParty[] = [];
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
      // 23/12/2026 (D-231): no meio de uma troca de sala, a ficha que vale é a do bilhete (a chegada grava por cima).
      const bilhete = this.bilheteDe(identidade);
      const ficha = bilhete?.ficha ?? await this.carregar(conta, slot);
      if (!ficha) {
        registrarLog('mundo_mercado_entrega_perdida', { itens: r.itens.length, ouro: r.ouro + r.ouroNoBanco });
        return;
      }
      depositarNoBanco(ficha.banco, r.itens, r.ouro + r.ouroNoBanco);
      this.gravar(conta, slot, ficha);
      await this.gravacoesPendentes.get(identidade);
      if (!this.online.has(identidade)) this.gravadas.delete(identidade);
    });
  }

  /** Saiu do jogo de vez (não é troca de sala): mantém a vaga da conta na party. */
  liberarReserva(identidade: string): void {
    const { conta, slot } = separar(identidade);
    if (!this.persistencia.liberar) return;
    void this.noSlot(conta, slot, async () => {
      await this.gravacoesPendentes.get(identidade);
      if (this.online.has(identidade) || this.emTroca(identidade) || this.naoGravadas.has(identidade)) return;
      if (this.lotes && !await this.lotes.esperar(identidade)) {
        setTimeout(()=>{this.liberarReserva(identidade);},10000).unref();
        return;
      }
      await this.persistencia.liberar?.(conta, slot);
    }).catch(() => { registrarLog('mundo_falha_reserva', {}); });
  }

  saiuDoJogo(identidade: string): void {
    this.liberarReserva(identidade);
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
    this.vencerBilhetes();
    const id = randomUUID();
    this.bilhetes.set(id, { ...b, emitido: agora, expira: agora + VALIDADE_BILHETE_MS });
    setTimeout(() => { this.vencerBilhetes(); }, VALIDADE_BILHETE_MS + 50).unref();
    return id;
  }

  /**
   * 23/12/2026 (D-231): o bilhete vencido some, e quem não chegou a usá-lo saiu do jogo. Antes, fechar o navegador no
   * meio de uma troca de sala deixava a pessoa online na lista de amigos e na party até a entrada seguinte.
   */
  private vencerBilhetes(): void {
    const agora = Date.now(), vencidos = new Set<string>();
    for (const [id, b] of this.bilhetes) if (b.expira <= agora) {
      this.bilhetes.delete(id);
      vencidos.add(`${b.conta}#${String(b.slot)}`);
    }
    for (const identidade of vencidos) if (!this.online.has(identidade) && !this.bilheteDe(identidade)) this.saiuDoJogo(identidade);
  }

  private bilheteDe(identidade: string): Bilhete | undefined {
    for (const b of this.bilhetes.values()) if (b.expira > Date.now() && `${b.conta}#${String(b.slot)}` === identidade) return b;
    return undefined;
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
    return this.bilheteDe(identidade) !== undefined;
  }

  estaOnline(identidade: string): boolean { return this.online.has(identidade); }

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
    if (this.lotes?.ficha(chave,ficha)) return;
    const texto = JSON.stringify(ficha);
    if (this.gravadas.get(chave) === texto) return;
    this.gravadas.set(chave, texto);
    // 01/11/2026: saída e checkpoints gravam em ordem; reentrada aguarda o último save.
    const copia = structuredClone(ficha);
    const pendente = (this.gravacoesPendentes.get(chave) ?? Promise.resolve()).then(() => this.persistencia.gravar(conta, slot, copia)).then(() => {
      if (this.naoGravadas.delete(chave) && !this.online.has(chave)) this.liberarReserva(chave);
    }).catch((e: unknown) => {
      if (this.gravadas.get(chave) === texto) this.gravadas.delete(chave);
      this.naoGravadas.set(chave, { conta, slot, ficha: copia });
      registrarLog('mundo_gravacao_falhou', { motivo: e instanceof Error ? e.message : String(e) });
    }).finally(() => {
      if (this.gravacoesPendentes.get(chave) === pendente) this.gravacoesPendentes.delete(chave);
    });
    this.gravacoesPendentes.set(chave, pendente);
  }

  async carregar(conta: string, slot: number): Promise<FichaDoMundo | null> {
    const chave = `${conta}#${String(slot)}`;
    await this.gravacoesPendentes.get(chave);
    if (this.lotes && !await this.lotes.esperar(chave)) throw new Error('gravacao_pendente');
    // A nuvem recusou a última gravação: a ficha boa é a que ficou aqui, não a antiga de lá.
    const retida = this.naoGravadas.get(chave);
    const ficha=retida ? structuredClone(retida.ficha) : await this.persistencia.carregar(conta, slot);
    const r=ficha?.sino;
    if (r?.expedicao && this.lotes && !this.lotes.pendente()) this.sino.esquecer(r.expedicao);
    if(r?.expedicao&&this.persistencia.lerSino)
      await this.sino.carregar(r.expedicao,async id=>{
        const livro=await this.persistencia.lerSino?.(id)??null;
        this.lotes?.lido(id,livro);
        return livro;
      });
    return ficha;
  }

  /** 23/12/2026 (D-231): tenta de novo o que a nuvem recusou (o servidor chama a cada poucos segundos e ao encerrar). */
  async aguardarGravacao(id: string): Promise<boolean> {
    await this.gravacoesPendentes.get(id);
    if (this.lotes && !await this.lotes.esperar(id)) return false;
    if (this.naoGravadas.has(id) || this.estaOnline(id) || this.emTroca(id)) return false;
    for (const [dono,r] of this.acampados) if (r.identidade===id) this.acampados.delete(dono);
    return true;
  }

  regravarFalhas(): void {
    this.lotes?.agendar();
    for(const id of this.livrosPendentes.keys())this.gravarSino(id);
    for (const [chave, f] of this.naoGravadas) if (!this.gravacoesPendentes.has(chave)) this.gravar(f.conta, f.slot, f.ficha);
  }

  /** Quem fechou a página avisou por HTTP: a chave é a de reconexão da própria sessão, que só o cliente e a sala têm. */
  sairPelaChave(sala: string, chave: string): boolean {
    return this.salas.get(sala)?.encerrarPelaChave?.(chave) ?? false;
  }

  guardarTodos(): void {
    for (const sala of this.salas.values()) sala.guardarTodos?.();
  }

  /**
   * 23/12/2026 (D-231): o servidor só termina depois de gravar. O encerramento saía em milissegundos, com as fichas da
   * saída ainda a caminho da nuvem. Devolve quantas ficaram para trás no prazo (0: tudo gravado).
   */
  async esvaziarGravacoes(prazoMs: number): Promise<number> {
    const fim = Date.now() + prazoMs;
    for (;;) {
      this.regravarFalhas();
      if (!this.lotes?.pendente() && !this.gravacoesPendentes.size && !this.operacoes.size && !this.operacoesMercado.size) return 0;
      const resta = fim - Date.now();
      if (resta <= 0) return Math.max(1, new Set([...this.gravacoesPendentes.keys(), ...this.naoGravadas.keys()]).size);
      await new Promise((r) => setTimeout(r, Math.min(100, resta)));
    }
  }
}

/** A conta e o slot de uma identidade (`conta#slot`). */
export const separar = (identidade: string): { conta: string; slot: number } => {
  const i = identidade.lastIndexOf('#');
  return { conta: identidade.slice(0, i), slot: Number(identidade.slice(i + 1)) };
};
