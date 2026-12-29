// Transporte WSS real (§3.1, §3.6) sobre o SDK do Colyseus. Implementa a mesma interface do
// loopback, então a ClienteArena não muda. O SDK reconecta sozinho por até 30 s e reenvia o que foi
// mandado durante a queda; a deduplicação por `seq` da sala impede aplicar duas vezes.

import { Client, type Room } from '@colyseus/sdk';
import type { Dificuldade } from '../modos/dificuldade';
import { limiteDeSlotsMundo } from '../mundo/ficha-mundo';
import type { Transporte } from '../net/transporte';
import { lerRefFase, type RefFase } from '../save/esquema';

export type EstadoDaConexao = 'conectado' | 'reconectando' | 'encerrada';

export interface ConexaoArena {
  /** No Mundo LAN a saída também espera a confirmação do último checkpoint. */
  readonly salvamentoPendente?: boolean;
  transporte: Transporte;
  /** Aguarda a confirmação de saída antes de liberar o servidor ou proxy. */
  encerrar: () => Promise<void>;
  /** Código curto da sala, para compartilhar (é o roomId, D-036). */
  codigo: string;
  /** Fase da sala (marco 7B): o cliente monta o contexto com ela. */
  fase: string;
  /** Avisos de queda, volta e encerramento (§4.12: "reconectando, voltou, sala encerrada"). */
  aoMudar: (ouvinte: (estado: EstadoDaConexao) => void) => void;
  /** Só para testes: derruba a conexão como se a rede tivesse caído (`semVolta`: como a página fechada). */
  derrubar: (semVolta?: boolean) => void;
}

/** Marco 17: ao criar, a faixa de nível da sala (sem ela, aberta). */
export type PedidoDeSala = { criar: true; fase?: string; faixa?: string } | { codigo: string };

interface InfoDaSala {
  tipo: string;
  fase: string | null;
  faseRef: RefFase | null;
}

/** Tipo e fase de uma sala existente, pela rota `/salas/:codigo` (marco 7B; o tipo e a referência, marco 15). */
async function infoDaSala(url: string, codigo: string): Promise<InfoDaSala> {
  const r = await fetch(`${url.replace(/^ws/, 'http')}/salas/${encodeURIComponent(codigo)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status === 404 ? 'nao_encontrada' : `sala ${codigo}: ${r.status}`);
  const corpo = (await r.json()) as { fase?: unknown; tipo?: unknown; faseRef?: unknown };
  return {
    tipo: typeof corpo.tipo === 'string' ? corpo.tipo : 'arena',
    fase: typeof corpo.fase === 'string' ? corpo.fase : null,
    faseRef: lerRefFase(corpo.faseRef),
  };
}

export async function conectarArena(url: string, pedido: PedidoDeSala): Promise<ConexaoArena> {
  const cliente = new Client(url);
  const fase = 'criar' in pedido ? (pedido.fase ?? 'arena-01') : ((await infoDaSala(url, pedido.codigo)).fase ?? 'arena-01');
  const sala: Room = 'criar' in pedido ? await cliente.create('arena', { fase, faixa: pedido.faixa ?? 'aberta' }) : await cliente.joinById(pedido.codigo);
  return { ...embrulhar(sala), fase };
}

/** Marco 15: criar o grupo (na fase e na dificuldade do anfitrião) ou entrar nele pelo código. */
export type PedidoDeGrupo = { criar: { faseRef: RefFase; dificuldade: Dificuldade } } | { codigo: string };

export interface ConexaoCampanha extends Omit<ConexaoArena, 'fase'> {
  /** A fase em que o grupo está agora (depois, `novaFase` avisa as trocas). */
  faseRef: RefFase;
}

export async function conectarCampanha(url: string, pedido: PedidoDeGrupo): Promise<ConexaoCampanha> {
  const cliente = new Client(url);
  if ('criar' in pedido) {
    const sala = await cliente.create('campanha', pedido.criar);
    return { ...embrulhar(sala), faseRef: pedido.criar.faseRef };
  }
  const info = await infoDaSala(url, pedido.codigo);
  if (info.tipo !== 'campanha' || !info.faseRef) throw new Error('nao_e_grupo');
  const sala = await cliente.joinById(pedido.codigo);
  return { ...embrulhar(sala), faseRef: info.faseRef };
}

/**
 * Marco 29 (30/10/2026, D-128): entrar num lugar do Mundo. A primeira entrada é pelo slot (na vila salva, ou criando
 * o personagem); as trocas de sala, pelo bilhete que a sala anterior mandou. O token é o da conta (o servidor confere).
 */
export interface PedidoDoMundo {
  lugar: string;
  slot?: number;
  criar?: { classeId: string; nome: string };
  bilhete?: string;
  instancia?: string | null;
  /** 14/12/2026 (D-229): onde nascer ao entrar (`centro`, `vila`, `party` ou `acampamento:<região>`). */
  nascer?: string;
}

/** Marco 53 (D-203): umas 5 min de tentativas, a reserva do Mundo no servidor (`mundo.reconexaoS`). */
const TENTATIVAS_RECONEXAO_MUNDO = 64;

export async function conectarMundo(url: string, token: string, pedido: PedidoDoMundo): Promise<Omit<ConexaoArena, 'fase'>> {
  const cliente = new Client(url);
  cliente.auth.token = token;
  const sala = await cliente.joinOrCreate('mundo', { ...pedido, instancia: pedido.instancia ?? '' });
  // Marco 53 (22/11/2026, D-203): no Mundo, a reserva do servidor dura minutos (o notebook que dorme, a aba suspensa);
  // o SDK insiste por ela inteira (de 5 em 5 s, no máximo), em vez de desistir em menos de um minuto.
  sala.reconnection.maxRetries = TENTATIVAS_RECONEXAO_MUNDO;
  const rota = `${url.replace(/^ws/, 'http')}/mundo/sair`;
  const conexao = embrulhar(sala, () => avisarSaidaPorFora(rota, sala.reconnectionToken));
  sairAoFecharAPagina(sala, rota);
  return conexao;
}

/**
 * 23/12/2026 (D-231): a página que fecha avisa que saiu. Sem isto, o servidor via só uma queda de rede e guardava o
 * personagem parado no mundo por 5 min. O aviso vai pela conexão do jogo e também por HTTP (`sendBeacon`, que o
 * navegador entrega mesmo com a página já fechada), porque a conexão pode estar caída nesse instante. O segundo a
 * chegar não acha mais a sessão. A chave é a de reconexão: vale para esta sessão, e o token da conta não sai daqui.
 */
function sairAoFecharAPagina(sala: Room, rota: string): void {
  if (typeof window === 'undefined') return; // os testes no Node
  const aoFechar = () => {
    sala.reconnection.enabled = false;
    navigator.sendBeacon(rota, sala.reconnectionToken);
    if (sala.connection.isOpen) void sala.leave(true);
  };
  window.addEventListener('pagehide', aoFechar);
  sala.onLeave(() => { window.removeEventListener('pagehide', aoFechar); });
}

/** O mesmo aviso com a página ainda aberta: resolve quando o servidor respondeu, ou desiste em silêncio. */
async function avisarSaidaPorFora(rota: string, chave: string): Promise<void> {
  // Sem rede nenhuma, o servidor recolhe o corpo sozinho (`mundo.corpoAusenteS`).
  const aviso = fetch(rota, { method: 'POST', body: chave, keepalive: true }).then(() => undefined, () => undefined);
  await Promise.race([aviso, new Promise<void>((r) => { setTimeout(r, PRAZO_SAIDA_MS); })]);
}

export interface PersonagemDoMundo {
  personagemId?: string;
  jogadoEm?: number;
  previa?: Pick<import('../entities/entidade').Entidade, 'aparencia' | 'nivel' | 'hpMax' | 'defesa' | 'habilidades'> & Partial<Pick<import('../entities/entidade').Entidade, 'atributos' | 'manaMax' | 'xp'>>;
  slot: number;
  nome: string;
  classeId: string;
  nivel: number;
  vilaSalva: string;
  /** 14/12/2026: os acampamentos e o estado de cada um (servidores antigos não mandam). */
  diferencaRelogioMs?: number;
  acampamentos?: import('../mundo/resumo-acampamentos').ResumoDoAcampamento[];
}

/** Os personagens do Mundo da conta (a tela de escolha). */
export async function personagensDoMundo(url: string, token: string): Promise<{ personagens: PersonagemDoMundo[]; limiteSlots: number }> {
  const r = await fetch(`${url.replace(/^ws/, 'http')}/mundo/personagens`, { cache: 'no-store', headers: { authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(r.status === 401 ? 'sem_conta' : `mundo: ${String(r.status)}`);
  const corpo = (await r.json()) as { personagens?: unknown; agora?: number; limiteSlots?: unknown };
  const diferencaRelogioMs = typeof corpo.agora === 'number' ? corpo.agora - Date.now() : 0;
  const personagens = Array.isArray(corpo.personagens) ? (corpo.personagens as PersonagemDoMundo[]).map(p => ({ ...p, diferencaRelogioMs })) : [];
  return { personagens, limiteSlots: limiteDeSlotsMundo(corpo.limiteSlots) };
}

export function excluirPersonagemDoMundo(url: string, token: string, slot: number, nome: string): Promise<void> {
  return editarPersonagem(url, token, slot, 'excluir', nome);
}

export function renomearPersonagemDoMundo(url: string, token: string, slot: number, personagemId: string, nome: string): Promise<void> {
  return editarPersonagem(url, token, slot, 'renomear', JSON.stringify({ personagemId, nome }));
}

async function editarPersonagem(url: string, token: string, slot: number, acao: 'excluir' | 'renomear', body: string): Promise<void> {
  const r = await fetch(`${url.replace(/^ws/, 'http')}/mundo/personagens/${slot}/${acao}`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'text/plain' }, body,
  });
  if (!r.ok) {
    const corpo = await r.json() as { motivo?: string };
    throw new Error(corpo.motivo ?? 'indisponivel');
  }
}

/** 09/11/2026 (D-144): quanto a saída espera a confirmação do servidor antes de fechar a conexão à força. */
const PRAZO_SAIDA_MS = 1500;

/** `porFora`: a saída avisada por HTTP, para quando a conexão do jogo não responde (só o Mundo tem). */
function embrulhar(sala: Room, porFora?: () => Promise<void>): Omit<ConexaoArena, 'fase'> {
  // Reconexão automática do SDK mesmo logo depois de entrar (o celular suspende a aba a qualquer hora).
  sala.reconnection.minUptime = 0;

  let ouvinte: ((texto: string) => void) | null = null;
  const pendentes: string[] = [];
  sala.onMessage('m', (texto: unknown) => {
    if (typeof texto !== 'string') return;
    if (ouvinte) ouvinte(texto);
    else pendentes.push(texto);
  });

  const ouvintesEstado: ((e: EstadoDaConexao) => void)[] = [];
  const avisar = (e: EstadoDaConexao) => {
    for (const fn of ouvintesEstado) fn(e);
  };
  sala.onDrop(() => {
    avisar('reconectando');
  });
  sala.onReconnect(() => {
    avisar('conectado');
  });
  sala.onLeave(() => {
    avisar('encerrada');
  });

  // 19/10/2026: saída voluntária não reconecta se a rede cair durante o fechamento.
  // 09/11/2026 (D-144): o `leave` só resolve quando o servidor responde; com a conexão caída no meio (comum na troca
  // de sala), a promessa nunca voltava e a viagem travava até o bilhete expirar. Depois do prazo, fecha à força.
  // 23/12/2026 (D-231): fechar à força parece uma queda para o servidor, e o personagem ficava no mundo. Sem resposta
  // no prazo, ou já sem conexão (a rede caiu e o SDK tentava voltar), a saída vai por HTTP antes.
  const fecharAForca = async () => {
    await porFora?.();
    try { sala.connection.close(); } catch { /* já fechada */ }
  };
  const encerrar = async () => {
    sala.reconnection.enabled = false;
    if (!sala.connection.isOpen) { await fecharAForca(); return; }
    const saiu = await new Promise<boolean>((resolve) => {
      const prazo = setTimeout(() => { resolve(false); }, PRAZO_SAIDA_MS);
      void sala.leave(true).then(() => {
        clearTimeout(prazo);
        resolve(true);
      });
    });
    if (!saiu) await fecharAForca();
  };

  return {
    encerrar,
    codigo: sala.roomId,
    transporte: {
      enviar: (texto) => {
        sala.send('m', texto);
      },
      aoReceber: (fn) => {
        ouvinte = fn;
        for (const texto of pendentes.splice(0)) fn(texto);
      },
      fechar: () => {
        void encerrar();
      },
    },
    aoMudar: (fn) => {
      ouvintesEstado.push(fn);
    },
    // 4010 = "pode tentar reconectar" no protocolo do Colyseus.
    derrubar: (semVolta = false) => {
      if (semVolta) sala.reconnection.enabled = false;
      sala.connection.close(4010, 'teste');
    },
  };
}
