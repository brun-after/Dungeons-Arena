// O acampamento da party na sala (06/12/2026, D-217): o que precisa ver mais de uma ficha ao mesmo tempo.
// - Acesso: o dono libera o baú ou a gestão a um membro presente da party (pelo nome); o membro ganha barraca.
// - Mescla: um dono convida um membro que tem acampamento próprio; aceito, o do convidado é guardado inteiro (some do
//   mapa) e ele passa a ter barraca e baú aqui.
// - Fim da party (ou do acampamento): `reconciliarParty`, a cada conferência, devolve a cada um o que guardou no baú
//   da party (no baú do próprio acampamento, senão na mochila, senão no chão), tira a barraca e devolve o
//   acampamento mesclado ao lugar dele. Quem não está ao alcance (fora da sala e sem acampamento registrado) espera.
// - Levantar: o acampamento sai do mapa; o que é dos membros volta para eles, o do dono vai para a mochila, e o que
//   não couber fica no chão como loot.

import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import { guardarItem } from '../progression/inventario';
import {
  definirAcesso, garantirBarraca, garantirCompartilhado, membrosDoAcampamento, nivelDe, raioDoAcampamento, separarCota, tirarMembro,
  type NivelDeAcesso,
} from './acampamento-party';
import { acampamentosValidos, acampamentoValido, type AcampamentoDaFicha } from './acampamento-sala';
import type { AvisoDoMundo, MotivoDoMundo, PartyNoTotem } from './avisos';
import { guardarDropNoBanco } from './banco';
import type { FichaDoMundo } from './ficha-mundo';

export interface JogadorNaSala { e: Entidade; ficha: FichaDoMundo; chave: string }

/** O que a sala oferece a estas regras (implementado em `sala-de-acampamentos.ts`). */
export interface SalaDaParty {
  estado: EstadoJogo;
  ctx: ContextoSimulacao;
  agora: number;
  jogadores(): JogadorNaSala[];
  /** A ficha de quem está na sala ou tem acampamento registrado; undefined fora de alcance. */
  fichaDoDono(chave: string): FichaDoMundo | undefined;
  /** O grupo de agora (null: sem grupo; undefined: não se sabe, a pessoa não está ao alcance). */
  grupoAtual(chave: string): string | null | undefined;
  /** Põe no mapa o acampamento da ficha (fogueira, totem, caixa e barracas), se for desta sala. */
  garantir(ficha: FichaDoMundo, chave: string): void;
  /** Tira do mapa os objetos do acampamento de `chave` (para a mescla e o levantar). */
  tirarObjetos(chave: string, regiao: string): void;
  regiaoDe?(p: Celula): string | undefined;
  /** Põe as barracas no mapa de novo (depois de mudar quem tem barraca). */
  arrumarBarracas(chave: string, a: AcampamentoDaFicha): void;
  /** Larga os itens no chão perto do ponto (loot de quem passar). */
  largar(ponto: Celula, itens: readonly ItemNaMochila[]): void;
  avisar(chave: string, aviso: AvisoDoMundo): void;
  avisarAcampamentos(chave: string): void;
  /** D-218: os dois personagens são da mesma conta (o vínculo não acaba com a party). */
  social?(chave: string): string | undefined;
  nomeParty?(chave: string): string | undefined;
  mesmaConta(a: string, b: string): boolean;
}

export interface ConviteDeMescla { regiao: string; host: string; nomeHost: string; expira: number }

const jogadorDe = (sala: SalaDaParty, chave: string) => sala.jogadores().find((j) => j.chave === chave);
const fogueiraDe = (sala: SalaDaParty, chave: string, regiao: string) => sala.estado.objetos.find((o) => o.tipo === 'fogueira' && (!sala.regiaoDe || sala.regiaoDe(o) === regiao) && o.ref === `acampamento:${chave}`);

/** O acampamento de alguém que está no mapa (não mesclado). */
const proprio = (f: FichaDoMundo | undefined, agora: number): AcampamentoDaFicha | null => (f ? acampamentoValido(f, agora) : null);

/** O ponto de renascer na barraca (as coordenadas do acampamento na ficha do dono). */
const pontoDaBarraca = (a: AcampamentoDaFicha, dono: string, grupo: string) => ({ dono, grupo, regiao: a.regiao, x: a.x, y: a.y });

/**
 * Entrega itens a um membro: no baú do acampamento dele, senão na mochila, senão no chão (perto dele, ou perto do
 * ponto, se ele não está aqui).
 */
export function devolver(sala: SalaDaParty, chave: string, itens: readonly ItemNaMochila[], ponto: Celula): void {
  if (itens.length === 0) return;
  const f = sala.fichaDoDono(chave);
  const j = jogadorDe(sala, chave);
  const a = proprio(f, sala.agora);
  const regras = sala.ctx.balance.inventario;
  const sobra: ItemNaMochila[] = [];
  for (const i of itens) {
    const item = sala.ctx.conteudo.itens.get(i.itemId);
    if (!item) continue;
    if (a && guardarDropNoBanco(a.caixa, item, i.ref, i.qtd, regras.capacidade * 2, regras.pilhaMax)) continue;
    if (j?.e.bolsa && guardarItem(j.e.bolsa, item, i.qtd, regras, i.ref)) continue;
    sobra.push(i);
  }
  if (sobra.length) sala.largar(j ? { x: j.e.x, y: j.e.y } : ponto, sobra);
}

/** O membro sai do acampamento do dono: leva o que é dele, perde a barraca, e o acampamento mesclado volta. */
export function separarMembro(sala: SalaDaParty, host: string, a: AcampamentoDaFicha, membro: string): void {
  const c = a.compartilhado;
  if (!c) return;
  const itens = separarCota(c, membro);
  tirarMembro(c, membro, host);
  const f = sala.fichaDoDono(membro);
  if (f) {
    if (f.barraca?.dono === host && f.barraca.regiao === a.regiao) delete f.barraca;
    for (const x of acampamentosValidos(f, sala.agora)) if (x.mesclado?.dono === host && x.mesclado.regiao === a.regiao) delete x.mesclado;
    sala.garantir(f, membro);
    sala.avisarAcampamentos(membro);
  }
  const fogo = fogueiraDe(sala, host, a.regiao);
  devolver(sala, membro, itens, fogo ? { x: fogo.x, y: fogo.y } : { x: a.x, y: a.y });
  sala.arrumarBarracas(host, a);
}

/**
 * A conferência da party: em cada acampamento ao alcance, quem não é mais da party do dono (ou cujo dono saiu dela)
 * leva o que é seu; e quem tem barraca ou acampamento mesclado num acampamento que acabou volta ao seu.
 */
export function reconciliarParty(sala: SalaDaParty): void {
  const vistos = new Set<string>();
  const fichas = new Map<string, FichaDoMundo>();
  for (const j of sala.jogadores()) fichas.set(j.chave, j.ficha);
  for (const j of sala.jogadores()) {
    for (const chave of [j.ficha.barraca?.dono, ...acampamentosValidos(j.ficha, sala.agora).map((a) => a.mesclado?.dono)]) {
      if (!chave || fichas.has(chave)) continue;
      const f = sala.fichaDoDono(chave);
      if (f) fichas.set(chave, f);
    }
  }
  for (const [host, f] of fichas) for (const a of acampamentosValidos(f, sala.agora)) {
    const c = a.compartilhado;
    if (a.mesclado || !c) continue;
    const grupoDoDono = sala.grupoAtual(host);
    for (const m of membrosDoAcampamento(c, host)) {
      vistos.add(`${host}/${a.regiao}>${m}`);
      // Uma vaga concedida explicitamente independe da party de combate.
      if (c.contas?.[m] && c.acessos?.[m] && !c.mesclados?.includes(m)) continue;
      const grupoDoMembro = sala.grupoAtual(m);
      const acabou = (grupoDoDono !== undefined && grupoDoDono !== c.grupo) || (grupoDoMembro !== undefined && grupoDoMembro !== c.grupo);
      // Quem saiu e está fora de alcance espera a vez de levar o que é seu.
      if (acabou && !sala.mesmaConta(host, m) && (grupoDoMembro !== undefined || sala.fichaDoDono(m))) separarMembro(sala, host, a, m);
    }
  }
  // Quem aponta para um acampamento que não o tem mais (levantado, ou o dono o deixou) volta ao seu.
  for (const j of sala.jogadores()) {
    const ligacoes = [j.ficha.barraca, ...acampamentosValidos(j.ficha, sala.agora).map((a) => a.mesclado)].filter((x) => x !== undefined);
    for (const l of ligacoes) {
      if (vistos.has(`${l.dono}/${l.regiao}>${j.chave}`)) continue;
      const hostF = sala.fichaDoDono(l.dono);
      const grupoDoMembro = j.e.grupo ?? null;
      const acabou = hostF ? !membrosDoAcampamento(acampamentoValido(hostF, sala.agora, l.regiao)?.compartilhado, l.dono).includes(j.chave) : grupoDoMembro !== l.grupo && !sala.mesmaConta(l.dono, j.chave);
      if (!acabou) continue;
      if (j.ficha.barraca?.dono === l.dono && j.ficha.barraca.regiao === l.regiao) delete j.ficha.barraca;
      for (const x of acampamentosValidos(j.ficha, sala.agora)) if (x.mesclado?.dono === l.dono && x.mesclado.regiao === l.regiao) delete x.mesclado;
      sala.garantir(j.ficha, j.chave);
      sala.avisarAcampamentos(j.chave);
    }
  }
}

/** A party vista do totem: os membros presentes da party do dono e os que já têm algo no acampamento. */
export function partyNoTotem(sala: SalaDaParty, host: string, a: AcampamentoDaFicha, quemVe: string, convites: ReadonlyMap<string, ConviteDeMescla>): PartyNoTotem | undefined {
  const dono = jogadorDe(sala, host);
  const grupo = dono ? dono.e.grupo : a.compartilhado?.grupo;
  const membros = sala.jogadores().filter(j => j.chave !== host && grupo && j.e.grupo === grupo);
  const nomeParty = a.compartilhado?.nomeParty ?? sala.nomeParty?.(host);
  const vagas = a.compartilhado?.contas ?? {};
  const chaveDe = (j: JogadorNaSala) => Object.keys(vagas).find(k => vagas[k] === sala.social?.(j.chave)) ?? j.chave;
  const ausentes = (a.compartilhado?.barracas ?? []).filter(b => vagas[b.dono] && !membros.some(j => chaveDe(j) === b.dono));
  if (!grupo && membros.length === 0 && !ausentes.length) return undefined;
  return {
    ...(nomeParty && { nomeParty }),
    dono: dono?.e.nome ?? sala.fichaDoDono(host)?.personagem.nome ?? '',
    meu: quemVe === host,
    raio: raioDoAcampamento(a, sala.ctx.balance.mundo.acampamento.party),
    barracas: a.compartilhado?.barracas?.length ?? 0,
    membros: [...membros.map((j) => ({
      chave: chaveDe(j),
      nome: j.e.nome,
      acesso: nivelDe(a, chaveDe(j)),
      temAcampamento: !!proprio(j.ficha, sala.agora),
      mesclado: a.compartilhado?.mesclados?.includes(j.chave) ?? false,
      convidado: convites.get(j.chave)?.host === host && (convites.get(j.chave)?.expira ?? 0) > sala.agora,
    })), ...ausentes.map(b => ({ nome: b.nome, chave: b.dono, ausente: true, acesso: nivelDe(a, b.dono),
      temAcampamento: false, mesclado: false, convidado: false }))],
  };
}

/** O membro da party do dono pelo nome (presente nesta sala). */
function membroPeloNome(sala: SalaDaParty, host: JogadorNaSala, nome: string): JogadorNaSala | undefined {
  const alvo = nome.toLocaleLowerCase('pt-BR');
  return sala.jogadores().find((j) => j.chave !== host.chave && !!host.e.grupo && j.e.grupo === host.e.grupo && j.e.nome.toLocaleLowerCase('pt-BR') === alvo);
}

/** O dono libera ou tira o acesso de um membro (a barraca vem e vai junto). */
export function mudarAcesso(sala: SalaDaParty, host: JogadorNaSala, a: AcampamentoDaFicha, nome: string, nivel: NivelDeAcesso, chave?: string): MotivoDoMundo | null {
  const c = a.compartilhado;
  const alterar = (grupo: string, membro: { chave: string; nome: string }) => {
    const id = c?.contas?.[membro.chave];
    const chaves = id ? Object.keys(c?.contas ?? {}).filter(k => c?.contas?.[k] === id) : [membro.chave];
    for (const k of chaves) definirAcesso(a, grupo, { chave: host.chave, nome: host.e.nome }, { chave: k, nome: membro.nome }, nivel);
  };
  const m = sala.jogadores().find(j => j.chave !== host.chave && !!host.e.grupo && host.e.grupo === j.e.grupo &&
    j.e.nome === nome && (!chave || chave === j.chave || (c?.contas?.[chave] && c.contas[chave] === sala.social?.(j.chave))));
  if (!m || !host.e.grupo) {
    if (nivel !== 'nenhum' || !c || !chave || !c.contas?.[chave] || !c.barracas?.some(b => b.dono === chave && b.nome === nome)) return 'nao_encontrado';
    alterar(c.grupo, { chave, nome });
    sala.arrumarBarracas(host.chave, a);
    return null;
  }
  const conta = sala.social?.(m.chave);
  const vaga = conta && Object.keys(c?.contas ?? {}).find(k => c?.contas?.[k] === conta);
  const membro = { chave: vaga || m.chave, nome: m.e.nome };
  alterar(host.e.grupo, membro);
  const atual = a.compartilhado;
  if (atual && nivel !== 'nenhum') {
    atual.nomeParty = sala.nomeParty?.(host.chave) ?? 'Companhia de ' + host.e.nome;
    if (conta) (atual.contas ??= {})[membro.chave] = conta;
  }
  if (nivel === 'nenhum') {
    if (m.ficha.barraca?.dono === host.chave && m.ficha.barraca.regiao === a.regiao && !a.compartilhado?.mesclados?.includes(m.chave)) delete m.ficha.barraca;
  } else {
    m.ficha.barraca = pontoDaBarraca(a, host.chave, host.e.grupo);
  }
  sala.arrumarBarracas(host.chave, a);
  sala.avisarAcampamentos(m.chave);
  sala.avisar(m.chave, { tipo: 'chat', canal: 'sistema', de: '', texto: nivel === 'nenhum' ? `${host.e.nome} fechou o acampamento para você.` : nivel === 'bau' ? `${host.e.nome} liberou o baú do acampamento para você.` : `${host.e.nome} liberou o baú e a gestão do acampamento para você.` });
  return null;
}

/** O dono convida um membro com acampamento próprio a mesclar (o convite vale `mesclaExpiraS`). */
export function convidarMescla(sala: SalaDaParty, host: JogadorNaSala, a: AcampamentoDaFicha, nome: string, convites: Map<string, ConviteDeMescla>): MotivoDoMundo | null {
  const m = membroPeloNome(sala, host, nome);
  if (!m || a.mesclado) return 'nao_encontrado';
  if (!proprio(m.ficha, sala.agora) || a.compartilhado?.mesclados?.includes(m.chave)) return 'destino_invalido';
  const expira = sala.agora + sala.ctx.balance.mundo.acampamento.party.mesclaExpiraS * 1000;
  convites.set(m.chave, { regiao: a.regiao, host: host.chave, nomeHost: host.e.nome, expira });
  sala.avisar(m.chave, { tipo: 'mesclaAcampamento', de: host.e.nome, expiraEm: expira });
  return null;
}

/** O convidado aceita: o acampamento dele é guardado inteiro e ele ganha barraca e baú no do anfitrião. */
export function aceitarMescla(sala: SalaDaParty, convidado: JogadorNaSala, nome: string, convites: Map<string, ConviteDeMescla>): MotivoDoMundo | null {
  const convite = convites.get(convidado.chave);
  convites.delete(convidado.chave);
  if (!convite || convite.expira <= sala.agora || convite.nomeHost.toLocaleLowerCase('pt-BR') !== nome.toLocaleLowerCase('pt-BR')) return 'convite_expirado';
  const host = jogadorDe(sala, convite.host);
  const grupo = convidado.e.grupo;
  const a = host && acampamentoValido(host.ficha, sala.agora, convite.regiao);
  const meu = proprio(convidado.ficha, sala.agora);
  if (!host || !grupo || host.e.grupo !== grupo || !a || a.mesclado || !meu) return 'destino_invalido';
  meu.mesclado = pontoDaBarraca(a, host.chave, grupo);
  sala.tirarObjetos(convidado.chave, meu.regiao);
  const c = garantirCompartilhado(a, grupo);
  c.nomeParty = sala.nomeParty?.(host.chave) ?? 'Companhia de ' + host.e.nome;
  const conta = sala.social?.(convidado.chave);
  // A mescla pertence ao personagem. A vaga e a permissão são únicas para a conta.
  const vaga = (conta && Object.keys(c.contas ?? {}).find(k => c.contas?.[k] === conta)) || convidado.chave;
  if (conta) (c.contas ??= {})[vaga] = conta;
  c.mesclados = [...new Set([...(c.mesclados ?? []), convidado.chave])];
  if (nivelDe(a, vaga) === 'nenhum') (c.acessos ??= {})[vaga] = 'bau';
  garantirBarraca(c, host.chave, host.e.nome);
  garantirBarraca(c, vaga, convidado.e.nome);
  convidado.ficha.barraca = pontoDaBarraca(a, host.chave, grupo);
  sala.arrumarBarracas(host.chave, a);
  sala.avisarAcampamentos(convidado.chave);
  const texto = `${convidado.e.nome} mesclou o acampamento ao de ${host.e.nome}.`;
  sala.avisar(host.chave, { tipo: 'chat', canal: 'sistema', de: '', texto });
  sala.avisar(convidado.chave, { tipo: 'chat', canal: 'sistema', de: '', texto });
  return null;
}

/**
 * Levanta o acampamento do dono: os membros levam o que é deles (e voltam aos seus), o dono leva o baú pessoal e o
 * resto do da party na mochila, e o que não couber fica no chão como loot. O acampamento sai da ficha.
 */
export function levantarAcampamento(sala: SalaDaParty, host: JogadorNaSala, a: AcampamentoDaFicha): void {
  const fogo = fogueiraDe(sala, host.chave, a.regiao);
  const ponto = fogo ? { x: fogo.x, y: fogo.y } : { x: host.e.x, y: host.e.y };
  for (const m of membrosDoAcampamento(a.compartilhado, host.chave)) separarMembro(sala, host.chave, a, m);
  const itens = [...a.caixa.itens, ...(a.compartilhado?.bau.itens ?? [])];
  if (host.e.bolsa) host.e.bolsa.ouro += a.caixa.ouro + (a.compartilhado?.bau.ouro ?? 0);
  sala.tirarObjetos(host.chave, a.regiao);
  host.ficha.acampamentos = (host.ficha.acampamentos ?? []).filter((x) => x !== a);
  if (host.ficha.acampamento === a) delete host.ficha.acampamento;
  acampamentosValidos(host.ficha, sala.agora);
  const sobra: ItemNaMochila[] = [];
  const regras = sala.ctx.balance.inventario;
  for (const i of itens) {
    const item = sala.ctx.conteudo.itens.get(i.itemId);
    if (item && host.e.bolsa && guardarItem(host.e.bolsa, item, i.qtd, regras, i.ref)) continue;
    if (item) sobra.push(i);
  }
  if (sobra.length) sala.largar(ponto, sobra);
  sala.avisarAcampamentos(host.chave);
}

/**
 * 06/12/2026 (D-218): os personagens da mesma conta mesclam sem convite (o dono pode estar fora do jogo). O acampamento
 * de quem pede é guardado no do outro, como na mescla da party; o « grupo » do baú compartilhado é a conta.
 */
export function mesclarDaConta(sala: SalaDaParty, dono: string, nomeDono: string, conta: string, quem: JogadorNaSala): MotivoDoMundo | null {
  const a = proprio(sala.fichaDoDono(dono), sala.agora);
  const meu = proprio(quem.ficha, sala.agora);
  if (!a || a.mesclado || !meu || dono === quem.chave) return 'destino_invalido';
  const grupo = a.compartilhado?.grupo ?? `conta:${conta}`;
  meu.mesclado = pontoDaBarraca(a, dono, grupo);
  sala.tirarObjetos(quem.chave, meu.regiao);
  const c = garantirCompartilhado(a, grupo);
  c.mesclados = [...new Set([...(c.mesclados ?? []), quem.chave])];
  (c.acessos ??= {})[quem.chave] = 'gestao';
  garantirBarraca(c, dono, nomeDono);
  garantirBarraca(c, quem.chave, quem.e.nome);
  quem.ficha.barraca = pontoDaBarraca(a, dono, grupo);
  sala.arrumarBarracas(dono, a);
  sala.avisarAcampamentos(quem.chave);
  sala.avisar(quem.chave, { tipo: 'chat', canal: 'sistema', de: '', texto: `${quem.e.nome} mesclou o acampamento ao de ${nomeDono}.` });
  return null;
}
