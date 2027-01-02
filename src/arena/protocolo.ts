import { ehFormacao } from '../combat/dominio-mortos';
import oficios from '../data/profissoes.json';
// Protocolo da arena (§3.3, §3.6): mensagens tipadas entre cliente e sala, e a validação de tudo
// o que chega do cliente. Estado recebido de cliente nunca é confiado: o servidor deriva o jogador
// da sessão e rejeita, com motivo, mensagens grandes, malformadas ou com números não finitos.

import { acaoTecnica } from '../progression/tecnicas';
import { lerAcaoDoMundo, type AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import type { Celula, Comando, ComandoEmpacotado, Dir8 } from '../core/comandos';
import { lerIdDaFusao, MAX_MATERIAIS_FUSAO } from '../combat/fusao/receita';
import { lerFiltroDeLoot } from '../progression/filtro-loot';
import { ehPonta } from '../combat/runas';
import { FONTES_OFICIAIS } from '../core/conteudo';
import { hash53, serializarCanonico } from '../core/digest';
import type { Armadilha, EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Bolsa } from '../entities/entidade';
import type { Certificado } from '../integridade/certificado';
import { ehDificuldade } from '../modos/dificuldade';
import type { RefFase } from '../save/esquema';
import { ehObjeto, type Objeto } from '../core/validar';
import { SLOTS_DE_EQUIPAMENTO, type Slot } from '../modos/modo';
import { NOMES_ATRIBUTOS, type NomeAtributo } from '../progression/itens';
import type { PreviaDeFicha } from './ficha-sessao';
import type { PatchDeEstado } from './patches';

/** Teto de uma mensagem de comando (§3.6). Medido em unidades de texto, o que é conservador. */
export const MAX_BYTES_MENSAGEM = 16 * 1024;
/** Limite comum da agenda do servidor e da predição: não reaplicar segundos de movimento sem confirmação. */
export const MAX_ADIANTAMENTO_TICKS = 30;
const MAX_ID = 64;
const MAX_COORDENADA = 10_000;

export type MensagemCliente =
  | { t: 'entrar'; nome: string; pedidoFicha: unknown; versaoConteudo: string }
  | { t: 'cmd'; pacote: ComandoEmpacotado }
  | { t: 'ping'; id: number; enviadoMs: number }
  /** O cliente perdeu a sequência de patches: pede o estado completo. */
  | { t: 'ressincronizar' }
  /** Marco 17: pede o personagem atual, certificado (só para quem entrou com a ficha inteira). */
  | { t: 'pedirCertificado' }
  /** Marco 29 (D-128): no Mundo, viajar pelo portal até a vila descoberta (`ouro` ou `pergaminho`). */
  | { t: 'viajar'; destino: string; pagamento: 'ouro' | 'pergaminho' }
  /** Marco 30 (D-129): no Mundo, o banco, as missões, o chat, o grupo, a troca e o mercado (src/mundo/acoes.ts). */
  | { t: 'acaoMundo'; acao: AcaoDoMundo };

/** A prévia da remessa mede a mensagem inteira, incluindo os campos que envolvem a ação. */
/** Marco 63 (23/12/2026, D-239): o que a tecla de interagir faz com a tecnomagia do Artífice. */
const ACOES_DA_TECNOMAGIA = ['vestir', 'devolver', 'entrar', 'sair', 'pedir', 'aceitar'] as const;

export function mensagemDaAcaoDoMundo(acao: AcaoDoMundo): string {
  return JSON.stringify({ t: 'acaoMundo', acao } satisfies MensagemCliente);
}

export function ocupacaoDaRemessa(acao: Extract<AcaoDoMundo, { a: 'remessa' }>): number {
  return mensagemDaAcaoDoMundo(acao).length / MAX_BYTES_MENSAGEM;
}

export type MotivoRejeicao =
  | 'grande_demais'
  | 'json_invalido'
  | 'malformada'
  | 'sessao'
  | 'epoca'
  | 'taxa'
  | 'fila'
  | 'nao_entrou'
  /** Marco 15: o modo não aceita este comando pela rede (ou só o anfitrião pode). */
  | 'nao_permitido';

export type MotivoErro = 'sala_cheia' | 'versao_conteudo' | 'ja_entrou' | 'personagem_invalido' | 'fora_da_faixa';

export type MensagemServidor =
  | {
      t: 'bemVindo';
      sessaoId: string;
      entidadeId: string;
      epocaSala: number;
      tick: number;
      faseId: string;
      modoId: string;
      previa: PreviaDeFicha;
      estado: EstadoJogo;
    }
  | { t: 'estado'; tick: number; epocaSala: number; ackSeq: number; estado: EstadoJogo }
  | { t: 'patch'; tick: number; epocaSala: number; ackSeq: number; patch: PatchDeEstado }
  | { t: 'eventos'; tick: number; eventos: EventoSimulacao[] }
  | { t: 'pong'; id: number; enviadoMs: number; tickServidor: number }
  | { t: 'rejeitado'; seq: number | null; motivo: MotivoRejeicao }
  /** Marco 15 (cooperativo): só para a própria sessão — a bolsa (mochila, equipamento, ouro, pontos, habilidades). */
  | { t: 'privado'; bolsa: Bolsa | null; anfitriao: boolean; anfitriaoId: string | null; armadilhas?: Armadilha[] }
  /** Marco 15 (cooperativo): o grupo chegou à saída; a sala montou a fase seguinte (época nova). */
  | { t: 'novaFase'; faseRef: RefFase; nome: string; epocaSala: number; tick: number; ackSeq: number; estado: EstadoJogo }
  /** Marco 15 (cooperativo): a saída da última fase não leva a lugar nenhum (só depois de uma aventura). */
  | { t: 'fimDaCampanha' }
  /** Marco 17: o personagem como está na sala, certificado pelo servidor (null: a sessão entrou com ficha de treino). */
  | { t: 'certificado'; certificado: Certificado | null }
  /** Marco 29 (D-128): avisos do Mundo, só para a própria sessão. */
  | { t: 'mundo'; aviso: AvisoDoMundo }
  | { t: 'erro'; motivo: MotivoErro };

/** Versão do conteúdo oficial: cliente e sala precisam concordar (§3.6, "versão/hash"). */
export function versaoDoConteudo(): string {
  return hash53(serializarCanonico(FONTES_OFICIAIS));
}

const DIRECOES: readonly (Dir8 | 'parado')[] = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO', 'parado'];

const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const inteiro = (v: unknown): v is number => finito(v) && Number.isInteger(v);
/** Marco 26 (D-104): o componente do vetor do `mover` e a coordenada com fração do `irPara`. */
const rumo = (v: unknown): v is number => inteiro(v) && Math.abs(v) <= 1000;
const ponto = (v: unknown): v is number => finito(v) && Math.abs(v) <= MAX_COORDENADA;
const coordenada = (v: unknown): v is number => inteiro(v) && Math.abs(v) <= MAX_COORDENADA;
const idDeSkill = (v: unknown): v is string => id(v) || (typeof v === 'string' && v.length <= 320 && lerIdDaFusao(v) !== null);
const id = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= MAX_ID;

const ehSlot = (v: unknown): v is Slot => typeof v === 'string' && (SLOTS_DE_EQUIPAMENTO as readonly string[]).includes(v);
const ehAtributo = (v: unknown): v is NomeAtributo => typeof v === 'string' && (NOMES_ATRIBUTOS as readonly string[]).includes(v);

function lerCelula(v: unknown): Celula | null {
  if (!ehObjeto(v) || !coordenada(v.x) || !coordenada(v.y)) return null;
  return { x: v.x, y: v.y };
}

/** Valida um comando campo a campo e devolve uma cópia limpa, sem campos extras. */
export function lerComando(v: unknown): Comando | null {
  if (!ehObjeto(v) || typeof v.t !== 'string') return null;
  switch (v.t) {
    case 'mover': {
      if (typeof v.dir !== 'string' || !(DIRECOES as readonly string[]).includes(v.dir)) return null;
      const dir = v.dir as Dir8 | 'parado';
      // Marco 26 (D-104): o vetor exato é opcional; vindo, os dois inteiros em ±1000.
      if (v.dx === undefined && v.dy === undefined) return { t: 'mover', dir };
      return rumo(v.dx) && rumo(v.dy) ? { t: 'mover', dir, dx: v.dx, dy: v.dy } : null;
    }
    case 'irPara':
      return ponto(v.x) && ponto(v.y) ? { t: 'irPara', x: v.x, y: v.y } : null;
    case 'usarHabilidade': {
      if (!idDeSkill(v.id)) return null;
      if (v.pressao !== undefined) {
        // 26/12/2026 (D-251): as skills com a mira de precisão também se seguram; o núcleo recusa a pressão das outras.
        if (v.pressao !== 'iniciar' && v.pressao !== 'soltar' && v.pressao !== 'cancelar') return null;
        return { t: 'usarHabilidade', id: v.id, pressao: v.pressao };
      }
      if (v.alvo === undefined) return { t: 'usarHabilidade', id: v.id };
      const alvo = id(v.alvo) ? v.alvo : lerCelula(v.alvo);
      return alvo ? { t: 'usarHabilidade', id: v.id, alvo } : null;
    }
    case 'ataqueBasico': {
      if (v.alvo === undefined) return { t: 'ataqueBasico' };
      const alvo = id(v.alvo) ? v.alvo : lerCelula(v.alvo);
      return alvo ? { t: 'ataqueBasico', alvo } : null;
    }
    case 'selecionarAlvo':
      if (v.alvo !== null && !id(v.alvo)) return null;
      if (v.circulo !== undefined) return inteiro(v.circulo) ? { t: 'selecionarAlvo', alvo: null, circulo: v.circulo } : null; // Marco 60 (D-215)
      if (v.proximo !== undefined) return v.proximo === true && v.alvo !== null && v.travar === undefined
        ? { t: 'selecionarAlvo', alvo: v.alvo, proximo: true } : null;
      if (v.travar === undefined) return { t: 'selecionarAlvo', alvo: v.alvo };
      return typeof v.travar === 'boolean' ? { t: 'selecionarAlvo', alvo: v.alvo, travar: v.travar } : null;
    case 'usarItem': {
      if (v.estudar !== undefined) return v.estudar === true && id(v.invId) && v.alvo === undefined ? { t: 'usarItem', invId: v.invId, estudar: true } : null;
      const alvo = id(v.alvo) ? v.alvo : lerCelula(v.alvo);
      return id(v.invId) && (v.alvo === undefined || alvo) ? { t:'usarItem',invId:v.invId,...(alvo && { alvo }) } : null;
    }
    case 'criarPortais':
      return inteiro(v.qtd) && v.qtd > 0 && v.qtd <= 1000 ? { t: 'criarPortais', qtd: v.qtd } : null;
    case 'prepararPocao':
      if (v.mistura !== undefined) {
        if (v.itemId !== 'experimento' || v.qtd !== undefined || !Array.isArray(v.mistura) || !v.mistura.length || v.mistura.length > 16 || !v.mistura.every(id)) return null;
        return { t: 'prepararPocao', itemId: 'experimento', mistura: [...v.mistura] as string[] };
      }
      if (!id(v.itemId)) return null;
      if (v.qtd === undefined) return { t: 'prepararPocao', itemId: v.itemId };
      return inteiro(v.qtd) && v.qtd > 0 && v.qtd <= oficios.loteMax ? { t: 'prepararPocao', itemId: v.itemId, qtd: v.qtd } : null;
    case 'soltarItem':
      return id(v.invId) && inteiro(v.qtd) && v.qtd > 0 && v.qtd <= 1000 ? { t: 'soltarItem', invId: v.invId, qtd: v.qtd } : null;
    case 'filtroLoot': { // D-218
      const filtro = lerFiltroDeLoot(v.filtro);
      return filtro ? { t: 'filtroLoot', filtro } : null;
    }
    case 'pegarLoot':
      return typeof v.objetoId === 'string' && v.objetoId.length > 0 && v.objetoId.length <= 250 ? { t: 'pegarLoot', objetoId: v.objetoId } : null;
    case 'equipar':
      return id(v.invId) && ehSlot(v.slot) ? { t: 'equipar', invId: v.invId, slot: v.slot } : null;
    case 'desequipar':
      return ehSlot(v.slot) ? { t: 'desequipar', slot: v.slot } : null;
    case 'distribuirPonto':
      return ehAtributo(v.atributo) ? { t: 'distribuirPonto', atributo: v.atributo } : null;
    case 'escolherFormas':
      return typeof v.primeira === 'string' && typeof v.segunda === 'string'
        && v.primeira.length <= 64 && v.segunda.length <= 64 && v.primeira !== v.segunda
        ? { t: 'escolherFormas', primeira: v.primeira, segunda: v.segunda } : null;
    // Marco 39 (D-149): só atributos conhecidos, inteiros e não negativos (a simulação confere o orçamento e o teto).
    case 'distribuirPontos':
    case 'atualizarSistema': {
      if (typeof v.pontos !== 'object' || v.pontos === null || Array.isArray(v.pontos)) return null;
      const pontos: Partial<Record<NomeAtributo, number>> = {};
      for (const [k, n] of Object.entries(v.pontos as Record<string, unknown>)) {
        if (!ehAtributo(k) || !inteiro(n) || n < 0 || n > 1000) return null;
        pontos[k] = n;
      }
      if (v.t === 'distribuirPontos') {
        if (!Object.keys(pontos).length || Object.values(pontos).some(n => !n)) return null;
        return { t: 'distribuirPontos', pontos };
      }
      return { t: 'atualizarSistema', pontos };
    }
    case 'interagir':
      if (v.montaria !== undefined) {
        if (v.objetoId !== undefined || !id(v.alvo) || (v.montaria !== 'pedir' && v.montaria !== 'aceitar' && v.montaria !== 'sair')) return null;
        return { t: 'interagir', montaria: v.montaria, alvo: v.alvo };
      }
      // Marco 63 (23/12/2026, D-239): os construtos e a máquina do Artífice.
      if (v.tecno !== undefined) {
        const tecno = ACOES_DA_TECNOMAGIA.find((a) => a === v.tecno);
        return tecno && v.objetoId === undefined && id(v.alvo) ? { t: 'interagir', tecno, alvo: v.alvo } : null;
      }
      return v.objetoId === undefined ? { t: 'interagir' } : typeof v.objetoId === 'string' && v.objetoId.length <= 250 ? { t: 'interagir', objetoId: v.objetoId } : null;
    case 'apagarTocha': return v.soMagia === true ? { t: 'apagarTocha', soMagia: true } : { t: 'apagarTocha' };
    case 'abrirMenu':
      return { t: 'abrirMenu' };
    case 'bancada':
      return v.oficio === null || v.oficio === 'Magias' || v.oficio === 'Forja' || v.oficio === 'Poções' ? { t: 'bancada', oficio: v.oficio } : null;
    case 'fecharMochila':
      return { t: 'fecharMochila' };
    // Marco 9A: a arena não tem economia (sem bolsa), mas o protocolo aceita a forma e a simulação recusa.
    case 'servicoLoja': {
      if(!id(v.alvo) || (v.servico!=='encomenda' && v.servico!=='escriba' && v.servico!=='desmontar' && v.servico!=='trofeu')) return null;
      if(v.insumos!==undefined && (!Array.isArray(v.insumos)||v.insumos.length>3||!v.insumos.every(x=>id(x)))) return null;
      return {t:'servicoLoja',servico:v.servico,alvo:v.alvo,...(Array.isArray(v.insumos)&&{insumos:v.insumos})};
    }
    case 'comprar':
      return id(v.itemId) ? { t: 'comprar', itemId: v.itemId } : null;
    case 'vender':
      // Marco 53 (D-203): a quantidade da pilha a vender (sem ela, uma).
      if (!id(v.invId)) return null;
      if (v.qtd === undefined) return { t: 'vender', invId: v.invId };
      return inteiro(v.qtd) && v.qtd > 0 && v.qtd <= 1000 ? { t: 'vender', invId: v.invId, qtd: v.qtd } : null;
    case 'desfazerVenda':
      return inteiro(v.indice) && v.indice >= 0 && v.indice < 1000 ? { t: 'desfazerVenda', indice: v.indice } : null;
    case 'fecharLoja':
      if (v.janela === undefined) return { t: 'fecharLoja' };
      return inteiro(v.janela) && v.janela >= 0 ? { t: 'fecharLoja', janela: v.janela } : null;
    case 'dispensar':
      if (v.alvo === undefined) return { t: 'dispensar' };
      return id(v.alvo) ? { t: 'dispensar', alvo: v.alvo } : null;
    case 'possuir':
      return v.alvo === null || id(v.alvo) ? { t: 'possuir', alvo: v.alvo } : null;
    case 'viajarNasTrevas':
      return id(v.alvo) ? { t: 'viajarNasTrevas', alvo: v.alvo } : null;
    case 'composicaoHorda':
      return v.indice === 'alternar' || (inteiro(v.indice) && v.indice >= 0 && v.indice < 4)
        ? { t: 'composicaoHorda', indice: v.indice } : null;
    case 'favoritaHorda':
      return inteiro(v.indice) && v.indice >= 0 && v.indice < 4 && inteiro(v.fronts) && v.fronts >= 0 && v.fronts <= 6
        ? { t: 'favoritaHorda', indice: v.indice, fronts: v.fronts } : null;
    case 'fixarMorto':
      return id(v.alvo) && typeof v.fixa === 'boolean' ? { t: 'fixarMorto', alvo: v.alvo, fixa: v.fixa } : null;
    case 'formacaoHorda':
      return v.modo === 'alternar' || ehFormacao(v.modo) ? { t: 'formacaoHorda', modo: v.modo } : null;
    case 'modoInvocacao':
      return id(v.alvo) && (v.modo === 'front' || v.modo === 'caster')
        ? { t: 'modoInvocacao', alvo: v.alvo, modo: v.modo } : null;
    case 'moverItem':
      return id(v.invId) && inteiro(v.posicao) && v.posicao >= 0 && v.posicao < 1000 ? { t: 'moverItem', invId: v.invId, posicao: v.posicao } : null;
    // Marco 15: os comandos de personagem; quem decide se valem é o modo da sala (`comandosDeRede`).
    case 'escolherMaestria':
      return id(v.id) && inteiro(v.marco) && inteiro(v.opcao) && v.opcao >= 1 && v.opcao <= 3
        ? { t: 'escolherMaestria', id: v.id, marco: v.marco, opcao: v.opcao } : null;
    case 'subirRank':
      if (!idDeSkill(v.id)) return null;
      if (v.caminho !== undefined && !id(v.caminho)) return null;
      if (v.invId !== undefined && !id(v.invId)) return null;
      if (v.rankEsperado !== undefined && (typeof v.rankEsperado !== 'number' || !Number.isInteger(v.rankEsperado) || v.rankEsperado < 1 || v.rankEsperado > 5)) return null;
      return { t: 'subirRank', id: v.id, ...(typeof v.caminho === 'string' ? { caminho: v.caminho } : {}), ...(typeof v.invId === 'string' ? { invId: v.invId } : {}), ...(typeof v.rankEsperado === 'number' ? { rankEsperado: v.rankEsperado } : {}) };
    case 'acelerarEstudo':
      return { t: 'acelerarEstudo' };
    case 'forjar':
      if (!id(v.receita)) return null;
      if (v.invId === undefined) return { t: 'forjar', receita: v.receita };
      return id(v.invId) ? { t: 'forjar', receita: v.receita, invId: v.invId } : null;
    case 'equiparHabilidade':
      return (v.id === null || idDeSkill(v.id)) && inteiro(v.slot) && v.slot >= 0 && v.slot < 16 ? { t: 'equiparHabilidade', id: v.id, slot: v.slot } : null;
    case 'definirDificuldade':
      return ehDificuldade(v.nivel) ? { t: 'definirDificuldade', nivel: v.nivel } : null;
    // Marco 24 (D-097): o Parar ataque.
    case 'usarUltimate': {
      if (v.alvo === undefined) return { t: 'usarUltimate' };
      const alvo = id(v.alvo) ? v.alvo : lerCelula(v.alvo);
      return alvo ? { t: 'usarUltimate', alvo } : null;
    }
    case 'ativarPassiva':
    case 'desativarPassiva':
      return id(v.id) ? { t: v.t, id: v.id } : null;
    case 'autoAtaque':
      return typeof v.ligado === 'boolean' ? { t: 'autoAtaque', ligado: v.ligado } : null;
    // Marco 40 (D-164): o rumo do movimento é opcional (±1000). D-168: o ponto mirado também (a célula).
    case 'movimentoClasse': {
      if (v.alternarAltura !== undefined) return v.alternarAltura === true && v.botao === 1 && v.postura === undefined
        ? { t: 'movimentoClasse', botao: 1, alternarAltura: true } : null;
      const alvo = v.alvo === undefined ? undefined : lerCelula(v.alvo);
      if (v.alvo !== undefined && !alvo) return null;
      // D-172: o botão (0 a 2) é opcional.
      if (v.botao !== undefined && !(inteiro(v.botao) && v.botao >= 0 && v.botao <= 2)) return null;
      if (v.postura !== undefined && (v.botao !== 0 || !inteiro(v.postura) || v.postura < 0 || v.postura > 2)) return null;
      const comAlvo = { ...(typeof v.postura === 'number' && { postura: v.postura }), ...(alvo ? { alvo } : {}), ...(typeof v.botao === 'number' ? { botao: v.botao } : {}) };
      if (v.dx === undefined && v.dy === undefined) return { t: 'movimentoClasse', ...comAlvo };
      return inteiro(v.dx) && inteiro(v.dy) && Math.abs(v.dx) <= 1000 && Math.abs(v.dy) <= 1000 ? { t: 'movimentoClasse', dx: v.dx, dy: v.dy, ...comAlvo } : null;
    }
    case 'guiarDeslize':
    case 'guiarMira':
      return rumo(v.dx) && rumo(v.dy) && (v.dx !== 0 || v.dy !== 0) ? { t: v.t, dx: v.dx, dy: v.dy } : null;
    case 'controlarCorda':
      if (typeof v.manter !== 'boolean') return null;
      if (v.dx === undefined && v.dy === undefined) return { t: 'controlarCorda', manter: v.manter };
      return v.manter && rumo(v.dx) && rumo(v.dy) ? { t: 'controlarCorda', manter: true, dx: v.dx, dy: v.dy } : null;
    case 'trocarMovimento':
      return { t: 'trocarMovimento' };
    case 'seguirAlvo':
      return typeof v.ligado === 'boolean' ? { t: 'seguirAlvo', ligado: v.ligado } : null;
    case 'skin':
      return v.id === null || (typeof v.id === 'string' && v.id.length <= 64) ? { t: 'skin', id: v.id } : null;
    // Marco 39 (D-151): a simulação confere se a skill tem encaixe e se há vínculo com a runa.
    case 'tecnicaEstilo': {
      const acao = v.acao;
      if (!acaoTecnica(acao)) return null;
      if (acao === 'variante' || acao === 'original' || acao === 'gravar') {
        return idDeSkill(v.habilidade) ? { t: 'tecnicaEstilo', acao, habilidade: v.habilidade } : null;
      }
      return { t: 'tecnicaEstilo', acao };
    }
    case 'escolherRuna':
      return id(v.habilidade) && (v.runa === null || ehPonta(v.runa)) ? { t: 'escolherRuna', habilidade: v.habilidade, runa: v.runa } : null;
    // Marco 50 (D-196): a simulação confere as partes, a compreensão, as runas e o material.
    case 'publicar':
      return idDeSkill(v.id) && lerIdDaFusao(v.id) && (v.edicao === 'livro' || v.edicao === 'receita') ? { t: 'publicar', id: v.id, edicao: v.edicao } : null;
    case 'fundir': {
      const ids = (l: unknown, max: number, valido = id): l is string[] => Array.isArray(l) && l.length <= max && l.every(valido);
      if (!ids(v.partes, 3, idDeSkill) || !ids(v.runas, 2) || !(v.material === null || id(v.material))) return null;
      if (v.materiais !== undefined && (!ids(v.materiais, MAX_MATERIAIS_FUSAO) || (v.materiais[0] ?? null) !== v.material)) return null;
      if (v.runaTransmutacao !== undefined && v.runaTransmutacao !== null && !id(v.runaTransmutacao)) return null;
      return {
        t: 'fundir', partes: [...v.partes], runas: [...v.runas], material: v.material,
        ...(v.materiais !== undefined && { materiais: [...v.materiais] }),
        ...(v.runaTransmutacao !== undefined && { runaTransmutacao: v.runaTransmutacao }),
      };
    }
    // Marco 51 (D-197): a forja confere a receita, as peças, os materiais, o ouro e a loja do ferreiro.
    case 'exibirFerraria':
      return typeof v.exibir === 'boolean' ? { t: 'exibirFerraria', exibir: v.exibir } : null;
    case 'caderno':
      if (!id(v.id)) return null;
      if (v.op==='seguir' || v.op==='favorita') return {t:'caderno',op:v.op,id:v.id};
      return (v.op==='registrar' || v.op==='desmontar') && id(v.antes) ? {t:'caderno',op:v.op,id:v.id,antes:v.antes} : null;
    case 'priorizarItem':
      return id(v.poder) && /^poder_[0-9]{1,3}$/.test(v.poder) ? { t:'priorizarItem', poder:v.poder } : null;
    case 'ativarItem':
      return id(v.poder) && /^poder_[0-9]{1,3}$/.test(v.poder) ? { t: 'ativarItem', poder: v.poder } : null;
    case 'trabalharMetal': {
      if (!id(v.obra) || (v.tecnica !== undefined && !id(v.tecnica)) || (v.base !== null && !id(v.base))) return null;
      const a = v.troca;
      let troca;
      if (a !== undefined) {
        if (!ehObjeto(a) || !inteiro(a.sai) || a.sai < 0 || a.sai > 15 || typeof a.antes !== 'string' || !a.antes.length || a.antes.length > 640) return null;
        troca = { sai: a.sai, antes: a.antes };
      }
      return { t: 'trabalharMetal', obra: v.obra, base: v.base,
        ...(v.tecnica !== undefined && { tecnica: v.tecnica }), ...(v.manual === true && { manual: true as const }),
        ...(troca && { troca }) };
    }
    case 'forjarMolde':
      return id(v.receita) && id(v.base) && (v.segunda === null || id(v.segunda)) ? { t: 'forjarMolde', receita: v.receita, base: v.base, segunda: v.segunda } : null;
    case 'engastar':
      return id(v.peca) && id(v.material) ? { t: 'engastar', peca: v.peca, material: v.material } : null;
    case 'extrair':
      return id(v.peca) && inteiro(v.indice) && v.indice >= 0 && v.indice < 3 ? { t: 'extrair', peca: v.peca, indice: v.indice } : null;
    default:
      return null;
  }
}

function lerPacote(o: Objeto): ComandoEmpacotado | null {
  const cmd = lerComando(o.cmd);
  if (!cmd || !id(o.sessaoId) || !inteiro(o.epocaSala) || !inteiro(o.seq) || o.seq < 1 || !inteiro(o.tickCliente) || o.tickCliente < 0) {
    return null;
  }
  return { sessaoId: o.sessaoId, epocaSala: o.epocaSala, seq: o.seq, tickCliente: o.tickCliente, cmd };
}

export type LeituraCliente = { ok: true; msg: MensagemCliente } | { ok: false; motivo: MotivoRejeicao; seq: number | null };

export function lerMensagemCliente(texto: string): LeituraCliente {
  if (texto.length > MAX_BYTES_MENSAGEM) return { ok: false, motivo: 'grande_demais', seq: null };
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: 'json_invalido', seq: null };
  }
  const malformada = (seq: number | null = null): LeituraCliente => ({ ok: false, motivo: 'malformada', seq });
  if (!ehObjeto(bruto)) return malformada();
  switch (bruto.t) {
    case 'entrar':
      if (typeof bruto.nome !== 'string' || typeof bruto.versaoConteudo !== 'string') return malformada();
      return {
        ok: true,
        msg: { t: 'entrar', nome: bruto.nome.slice(0, 24), pedidoFicha: bruto.pedidoFicha, versaoConteudo: bruto.versaoConteudo },
      };
    case 'cmd': {
      const pacote = ehObjeto(bruto.pacote) ? lerPacote(bruto.pacote) : null;
      if (!pacote) {
        const seq = ehObjeto(bruto.pacote) && inteiro(bruto.pacote.seq) ? bruto.pacote.seq : null;
        return malformada(seq);
      }
      return { ok: true, msg: { t: 'cmd', pacote } };
    }
    case 'ping':
      return inteiro(bruto.id) && finito(bruto.enviadoMs) ? { ok: true, msg: { t: 'ping', id: bruto.id, enviadoMs: bruto.enviadoMs } } : malformada();
    case 'ressincronizar':
      return { ok: true, msg: { t: 'ressincronizar' } };
    case 'pedirCertificado':
      return { ok: true, msg: { t: 'pedirCertificado' } };
    case 'viajar':
      if (typeof bruto.destino !== 'string' || !bruto.destino || (bruto.pagamento !== 'ouro' && bruto.pagamento !== 'pergaminho')) return malformada();
      if (bruto.destino.length > (bruto.destino.startsWith('barraca:') ? 128 : bruto.destino.startsWith('aliado:') ? MAX_ID + 7 : MAX_ID)) return malformada();
      return { ok: true, msg: { t: 'viajar', destino: bruto.destino, pagamento: bruto.pagamento } };
    case 'acaoMundo': {
      const acao = lerAcaoDoMundo(bruto.acao);
      return acao ? { ok: true, msg: { t: 'acaoMundo', acao } } : malformada();
    }
    default:
      return malformada();
  }
}
