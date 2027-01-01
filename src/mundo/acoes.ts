// As ações do Mundo (marco 30, 30/10/2026, D-129): o que o cliente pede à sala do Mundo fora dos comandos da
// simulação. Vão na mensagem `{ t: 'acaoMundo', acao }` e a sala responde por avisos (`{ t: 'mundo', aviso }`):
// - missões do quadro (aceitar, entregar, abandonar);
// - o banco (guardar e tirar itens e ouro, perto do banqueiro);
// - o chat (local, região, grupo) e a denúncia;
// - o grupo (convidar pelo nome, aceitar, sair, expulsar);
// - a troca direta (propor, aceitar, oferecer, confirmar, cancelar);
// - o mercado do reino (listar, anunciar, comprar, cancelar, receber as vendas);
// - o Portal temporário (09/11/2026, D-143): abrir daqui até o ponto marcado no mapa.
// Aqui só a forma: as regras ficam em cada módulo. Puro.

import { lerEdicao, type EdicaoBarraca } from './barracas';
import { lerVinculos, type AcaoVinculos } from './vinculos';
import { LUGARES_DE_RENASCER, type LugarDeRenascer } from './renascer';
import { ehObjeto } from '../core/validar';
import { lerDesafio, type AcaoDesafio } from './desafio';
import { NIVEIS_DE_ACESSO, type NivelDeAcesso } from './acampamento-party';

export const CANAIS_DO_CHAT = ['local', 'regiao', 'grupo', 'guilda'] as const;
export type CanalDoChat = typeof CANAIS_DO_CHAT[number];

export interface OfertaDeItem {
  invId: string;
  qtd: number;
}

export type AcaoDoMundo =
  | { a: 'cargueiro'; op: 'chamar' }
  | { a: 'cargueiro'; op: 'fechar' | 'atualizar'; visita: string }
  | { a: 'cargueiro'; op: 'guardar' | 'tirar'; visita: string; bau: string; invId: string; qtd: number }
  | import('./ultimo-sino').PedidoSino
  | AcaoVinculos
  | AcaoDesafio
  | { a: 'resgatarBau'; destino: 'mochila' | 'acampamento' | 'banco'; invId: string; qtd: number; visita?: string }
  | { a: 'acampar'; mover?: true; convidar?: true }
  | { a: 'gerenciar'; objetoId: string }
  /** 06/12/2026 (D-218): o painel Acampamentos (a saúde e o ataque de cada um) e a ida a um deles por fragmentos. */
  | { a: 'destinosRetorno' }
  | { a: 'chamadoParty'; op: 'listar' }
  | { a: 'chamadoParty'; op: 'chamar'; alvo: string }
  | { a: 'chamadoParty'; op: 'responder'; numero: number; aceitar: boolean }
  | { a: 'acampamentos'; op: 'editar'; destino: string; estilo: EdicaoBarraca }
  | { a: 'acampamentos'; op: 'ver' }
  | { a: 'acampamentos'; op: 'ir'; regiao: string; party?: true; destino?: string }
  /** 14/12/2026: `qtd` inscreve vários selos (ou reforços) de uma vez; o material sai da mochila e depois do baú. */
  | { a: 'manter'; recurso: string; qtd?: number }
  /** 04/12/2026: mexer na fila de selos pelo totem (a posição e o tipo que o jogador via). */
  | { a: 'fila'; op: 'mover'; i: number; para: number; tipo: string }
  | { a: 'fila'; op: 'remover'; i: number; tipo: string }
  /** A gestão é da conta. A liberação de um baú individual dura só durante a mescla. */
  | { a: 'acampamento'; op: 'acesso'; nome: string; chave?: string; nivel: NivelDeAcesso }
  | { a: 'acampamento'; op: 'mesclar' | 'aceitarMescla' | 'recusarMescla'; nome: string }
  | { a: 'acampamento'; op: 'abrirBau' | 'liberarBau' | 'fecharBau'; chave: string }
  | { a: 'acampamento'; op: 'levantar' }
  /** D-217: o Pergaminho do entregador leva estas pilhas do baú do acampamento ao banco. */
  | { a: 'entregador'; invIds: string[] }
  | { a: 'remessa'; itens: ItemDaRemessa[]; ouroBau?: number; ouroMochila?: number }
  | { a: 'missao'; op: 'aceitar' | 'entregar' | 'abandonar'; id: string }
  /** O diário e o resgate dos marcos de classe funcionam de qualquer lugar. */
  | { a: 'missao'; op: 'resgatarKit'; nivel: number }
  | { a: 'missao'; op: 'listar' }
  | { a: 'banco'; op: 'guardar' | 'tirar'; invId: string; qtd: number; caixa?: true }
  | { a: 'bancoOuro'; caixa?: true; op: 'guardar' | 'tirar'; valor: number }
  | { a: 'chat'; canal: CanalDoChat; texto: string }
  | { a: 'denunciar'; nome: string; motivo: string }
  | { a: 'grupo'; op: 'convidar' | 'expulsar'; nome: string; id?: string }
  | { a: 'grupo'; op: 'aceitar'; grupo: string }
  | { a: 'grupo'; op: 'sair' }
  | { a: 'grupo'; op: 'nomear'; nome: string }
  | { a: 'grupo'; op: 'criar_codigo' }
  | { a: 'grupo'; op: 'visoes' }
  | { a: 'grupo'; op: 'consultar' }
  | { a: 'grupo'; op: 'entrar_codigo'; codigo: string }
  | { a: 'troca'; op: 'propor'; alvo: string }
  | { a: 'troca'; op: 'aceitar'; de: string }
  /** D-205: `cobra` é o ouro pedido ao outro lado (a cobrança); manda ouro ou cobra, nunca os dois. */
  | { a: 'troca'; op: 'oferecer'; itens: OfertaDeItem[]; ouro: number; cobra?: number }
  /** D-205: o chat de dentro da troca (só o outro lado recebe). */
  | { a: 'troca'; op: 'falar'; texto: string }
  | { a: 'troca'; op: 'confirmar' | 'cancelar' }
  | { a: 'mercado'; op: 'listar'; pagina: number; busca: string }
  | { a: 'mercado'; op: 'anunciar'; invId: string; qtd: number; preco: number }
  /** Comprar leva o preço que o cliente viu: a sala reserva esse ouro e o servidor recusa se o anúncio mudou. */
  | { a: 'mercado'; op: 'comprar'; id: string; preco: number }
  | { a: 'mercado'; op: 'cancelar'; id: string }
  | { a: 'mercado'; op: 'receber' }
  /** 09/11/2026 (D-143): abrir o Portal temporário daqui até o ponto marcado no mapa. */
  | { a: 'entrarVila'; regiao: string; ouro: number }
  | { a: 'niveisCidades' }
  | { a: 'camerasParty'; ativas: boolean }
  | { a: 'portal'; lugar: string; x: number; y: number }
  /** Marco 53 (22/11/2026, D-203): morto, onde renascer (o acampamento, a vila salva ou a vila central). */
  | { a: 'renascer'; onde: LugarDeRenascer };

export interface ItemDaRemessa {
  origem: 'bau' | 'mochila';
  invId: string;
  itemId: string;
  ref: string | null;
  qtd: number;
}

const MAX_ID = 64;
const MAX_TEXTO = 500;
const MAX_QTD = 9999;
const MAX_OURO = 100_000_000;
const MAX_OFERTA = 32;

const id = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= MAX_ID;
const texto = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_TEXTO;
const inteiro = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function lerOferta(v: unknown): OfertaDeItem[] | null {
  if (!Array.isArray(v) || v.length > MAX_OFERTA) return null;
  const itens: OfertaDeItem[] = [];
  for (const x of v) {
    if (!ehObjeto(x) || !id(x.invId) || !inteiro(x.qtd, 1, MAX_QTD)) return null;
    itens.push({ invId: x.invId, qtd: x.qtd });
  }
  return itens;
}

const OPS_MISSAO = ['aceitar', 'entregar', 'abandonar'] as const;
const OPS_GUARDAR = ['guardar', 'tirar'] as const;
const MAX_ENTREGA = 500;
const umDe = <T extends string>(lista: readonly T[], v: unknown): v is T => typeof v === 'string' && (lista as readonly string[]).includes(v);

/** A ação bem formada, ou null (a sala responde `malformada`, como os outros pedidos). */
export function lerAcaoDoMundo(v: unknown): AcaoDoMundo | null {
  if (!ehObjeto(v)) return null;
  switch (v.a) {
    case 'sino': {
      if(v.op==='entrar' && v.convite!==undefined)return typeof v.convite==='string' && v.convite.length>0 && v.convite.length<=80 ? {a:'sino',op:'entrar',convite:v.convite}:null;
      if (v.op==='auxiliar') return typeof v.indice==='number' && Number.isInteger(v.indice) && v.indice>=0 && v.indice<7 ? {a:'sino',op:v.op,indice:v.indice} : null;
      return umDe(['entrar','sair','convocar','render','avancar','forjar','portal'] as const,v.op) ? {a:'sino',op:v.op} : null;
    }
    case 'vinculos': return lerVinculos(v);
    case 'desafio': return lerDesafio(v);
    case 'destinosRetorno': return { a: 'destinosRetorno' };
    case 'chamadoParty':
      if (v.op === 'listar') return { a: v.a, op: v.op };
      if (v.op === 'chamar' && id(v.alvo)) return { a: v.a, op: v.op, alvo: v.alvo };
      if (v.op === 'responder' && inteiro(v.numero, 1, Number.MAX_SAFE_INTEGER) && typeof v.aceitar === 'boolean') {
        return { a: v.a, op: v.op, numero: v.numero, aceitar: v.aceitar };
      }
      return null;
    case 'cargueiro':
      if (v.op === 'chamar') return { a: 'cargueiro', op: v.op };
      if (!id(v.visita)) return null;
      if (v.op === 'fechar' || v.op === 'atualizar') return { a: 'cargueiro', op: v.op, visita: v.visita };
      return umDe(OPS_GUARDAR, v.op) && id(v.bau) && id(v.invId) && inteiro(v.qtd, 1, MAX_QTD)
        ? { a: 'cargueiro', op: v.op, visita: v.visita, bau: v.bau, invId: v.invId, qtd: v.qtd } : null;
    case 'resgatarBau':
      return umDe(['mochila', 'banco', 'acampamento'] as const, v.destino) && id(v.invId) && inteiro(v.qtd, 1, v.invId === 'ouro' ? MAX_OURO : MAX_QTD) && (v.visita === undefined || id(v.visita))
        ? { a: 'resgatarBau', destino: v.destino, invId: v.invId, qtd: v.qtd, ...(v.visita && { visita: v.visita }) } : null;
    case 'acampar': return v.mover === true ? { a: 'acampar', mover: true, ...(v.convidar === true && { convidar: true as const }) } : { a: 'acampar' };
    case 'gerenciar': return texto(v.objetoId) && v.objetoId.length <= 256 ? { a: 'gerenciar', objetoId: v.objetoId } : null;
    case 'acampamentos':
      if (v.op === 'editar') {
        const estilo = lerEdicao(v.estilo);
        return estilo && texto(v.destino) ? { a: 'acampamentos', op: 'editar', estilo, destino: v.destino } : null;
      }
      if (v.op === 'ver') return { a: 'acampamentos', op: 'ver' };
      return v.op === 'ir' && id(v.regiao) ? { a: 'acampamentos', op: 'ir', regiao: v.regiao, ...(typeof v.destino === 'string' && v.destino.length <= 128 && { destino: v.destino }), ...(v.party === true && { party: true as const }) } : null;
    case 'manter':
      if (!id(v.recurso)) return null;
      if (v.qtd === undefined) return { a: 'manter', recurso: v.recurso };
      return inteiro(v.qtd, 1, MAX_QTD) ? { a: 'manter', recurso: v.recurso, qtd: v.qtd } : null;
    case 'remessa': {
      if (!Array.isArray(v.itens) || v.itens.length > MAX_ENTREGA) return null;
      const { ouroBau = 0, ouroMochila = 0 } = v;
      if (!inteiro(ouroBau, 0, MAX_OURO) || !inteiro(ouroMochila, 0, MAX_OURO)) return null;
      if (!v.itens.length && !ouroBau && !ouroMochila) return null;
      const itens: ItemDaRemessa[] = [];
      for (const i of v.itens) {
        if (!ehObjeto(i) || (i.origem !== 'bau' && i.origem !== 'mochila') || !id(i.invId) || !id(i.itemId) || !(i.ref === null || texto(i.ref)) || !inteiro(i.qtd, 1, MAX_QTD)) return null;
        itens.push({ origem: i.origem, invId: i.invId, itemId: i.itemId, ref: i.ref, qtd: i.qtd });
      }
      return { a: 'remessa', itens, ouroBau, ouroMochila };
    }
    case 'entregador':
      return Array.isArray(v.invIds) && v.invIds.length > 0 && v.invIds.length <= MAX_ENTREGA && v.invIds.every(id) ? { a: 'entregador', invIds: v.invIds } : null;
    case 'acampamento':
      if (v.op === 'abrirBau' || v.op === 'liberarBau' || v.op === 'fecharBau') return id(v.chave) ? { a:'acampamento', op:v.op, chave:v.chave } : null;
      if (v.op === 'levantar') return { a: 'acampamento', op: v.op };
      if (!texto(v.nome) || typeof v.nome !== 'string' || v.nome.length === 0 || v.nome.length > 40) return null;
      if (v.op === 'acesso') return umDe(NIVEIS_DE_ACESSO, v.nivel) ? { a: 'acampamento', op: 'acesso', nome: v.nome, ...(id(v.chave) && { chave: v.chave }), nivel: v.nivel } : null;
      return v.op === 'mesclar' || v.op === 'aceitarMescla' || v.op === 'recusarMescla' ? { a: 'acampamento', op: v.op, nome: v.nome } : null;
    case 'fila':
      if (!inteiro(v.i, 0, 999) || !id(v.tipo)) return null;
      if (v.op === 'remover') return { a: 'fila', op: 'remover', i: v.i, tipo: v.tipo };
      return v.op === 'mover' && inteiro(v.para, 0, 999) ? { a: 'fila', op: 'mover', i: v.i, para: v.para, tipo: v.tipo } : null;
    case 'missao':
      if (v.op === 'resgatarKit' && inteiro(v.nivel, 1, 999)) return { a: 'missao', op: 'resgatarKit', nivel: v.nivel };
      if (v.op === 'listar') return { a: 'missao', op: 'listar' };
      return umDe(OPS_MISSAO, v.op) && id(v.id) ? { a: 'missao', op: v.op, id: v.id } : null;
    case 'banco':
      return umDe(OPS_GUARDAR, v.op) && id(v.invId) && inteiro(v.qtd, 1, MAX_QTD) ? { a: 'banco', op: v.op, invId: v.invId, qtd: v.qtd, ...(v.caixa === true && { caixa: true as const }) } : null;
    case 'bancoOuro':
      return umDe(OPS_GUARDAR, v.op) && inteiro(v.valor, 1, MAX_OURO) ? { a: 'bancoOuro', op: v.op, valor: v.valor, ...(v.caixa === true && { caixa: true as const }) } : null;
    case 'chat':
      return umDe(CANAIS_DO_CHAT, v.canal) && texto(v.texto) ? { a: 'chat', canal: v.canal, texto: v.texto } : null;
    case 'denunciar':
      return id(v.nome) && texto(v.motivo) ? { a: 'denunciar', nome: v.nome, motivo: v.motivo } : null;
    case 'grupo':
      if (v.op === 'consultar') return { a: 'grupo', op: 'consultar' };
      if (v.op === 'visoes') return { a: 'grupo', op: 'visoes' };
      if (v.op === 'nomear' && typeof v.nome === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} -]{2,27}$/u.test(v.nome.trim())) return { a: 'grupo', op: 'nomear', nome: v.nome.trim() };
      if (v.op === 'criar_codigo') return { a: 'grupo', op: 'criar_codigo' };
      if (v.op === 'entrar_codigo' && typeof v.codigo === 'string' && /^[A-Z0-9]{12}$/.test(v.codigo)) return { a: 'grupo', op: 'entrar_codigo', codigo: v.codigo };
      if ((v.op === 'convidar' || v.op === 'expulsar') && id(v.nome) && (v.id === undefined || id(v.id)))
        return { a: 'grupo', op: v.op, nome: v.nome, ...(v.id && { id: v.id }) };
      if (v.op === 'aceitar' && id(v.grupo)) return { a: 'grupo', op: 'aceitar', grupo: v.grupo };
      return v.op === 'sair' ? { a: 'grupo', op: 'sair' } : null;
    case 'troca': {
      if (v.op === 'propor' && id(v.alvo)) return { a: 'troca', op: 'propor', alvo: v.alvo };
      if (v.op === 'aceitar' && id(v.de)) return { a: 'troca', op: 'aceitar', de: v.de };
      if (v.op === 'oferecer') {
        const itens = lerOferta(v.itens);
        const cobra = v.cobra ?? 0;
        return itens && inteiro(v.ouro, 0, MAX_OURO) && inteiro(cobra, 0, MAX_OURO) ? { a: 'troca', op: 'oferecer', itens, ouro: v.ouro, ...(cobra > 0 && { cobra }) } : null;
      }
      if (v.op === 'falar' && texto(v.texto)) return { a: 'troca', op: 'falar', texto: v.texto };
      return v.op === 'confirmar' || v.op === 'cancelar' ? { a: 'troca', op: v.op } : null;
    }
    case 'mercado':
      if (v.op === 'listar' && inteiro(v.pagina, 0, 1000) && typeof v.busca === 'string' && v.busca.length <= MAX_ID) return { a: 'mercado', op: 'listar', pagina: v.pagina, busca: v.busca };
      if (v.op === 'anunciar' && id(v.invId) && inteiro(v.qtd, 1, MAX_QTD) && inteiro(v.preco, 1, MAX_OURO)) return { a: 'mercado', op: 'anunciar', invId: v.invId, qtd: v.qtd, preco: v.preco };
      if (v.op === 'comprar' && id(v.id) && inteiro(v.preco, 1, MAX_OURO)) return { a: 'mercado', op: 'comprar', id: v.id, preco: v.preco };
      if (v.op === 'cancelar' && id(v.id)) return { a: 'mercado', op: 'cancelar', id: v.id };
      return v.op === 'receber' ? { a: 'mercado', op: 'receber' } : null;
    case 'renascer':
      if (typeof v.onde === 'string' && v.onde.startsWith('barraca:') && v.onde.length <= 128) return { a: 'renascer', onde: v.onde as LugarDeRenascer };
      if (id(v.onde) && v.onde.startsWith('acampamento:') && v.onde.length > 12) return { a: 'renascer', onde: `acampamento:${v.onde.slice(12)}` };
      return umDe(LUGARES_DE_RENASCER, v.onde) ? { a: 'renascer', onde: v.onde } : null;
    case 'entrarVila': return id(v.regiao) && inteiro(v.ouro, 1, 1_000_000) ? { a: 'entrarVila', regiao: v.regiao, ouro: v.ouro } : null;
    case 'niveisCidades': return { a:'niveisCidades' };
    case 'camerasParty': return typeof v.ativas === 'boolean' ? { a: 'camerasParty', ativas: v.ativas } : null;
    case 'portal':
      return id(v.lugar) && inteiro(v.x, 0, 1000) && inteiro(v.y, 0, 1000) ? { a: 'portal', lugar: v.lugar, x: v.x, y: v.y } : null;
    default:
      return null;
  }
}
