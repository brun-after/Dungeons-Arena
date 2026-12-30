// Cada integrante conserva seu acampamento e baú. A mescla vincula os pontos de descanso.
import { livreParaAcampar } from './acampamento';
import { emCombate } from '../progression/buffs';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import { guardarItem } from '../progression/inventario';
import {
  barracasNoChao, definirAcesso, garantirBarraca, garantirCompartilhado, nivelDe, raioDoAcampamento, tirarMembro, tirarBarraca,
  type NivelDeAcesso,
} from './acampamento-party';
import { acampamentosValidos, acampamentoValido, type AcampamentoDaFicha } from './acampamento-sala';
import type { AvisoDoMundo, MotivoDoMundo, PartyNoTotem } from './avisos';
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
  amigos?(chave: string): { id: string; nome: string }[];
  social?(chave: string): string | undefined;
  nomeParty?(chave: string): string | undefined;
  mesmaConta(a: string, b: string): boolean;
}

export interface ConviteDeMescla { mudanca?: { x: number; y: number; origem: string }; regiao: string; host: string; nomeHost: string; expira: number }

const jogadorDe = (sala: SalaDaParty, chave: string) => sala.jogadores().find((j) => j.chave === chave);
const fogueiraDe = (sala: SalaDaParty, chave: string, regiao: string) => sala.estado.objetos.find((o) => o.tipo === 'fogueira' && (!sala.regiaoDe || sala.regiaoDe(o) === regiao) && o.ref === `acampamento:${chave}`);

/** O acampamento de alguém que está no mapa (não mesclado). */
const proprio = (f: FichaDoMundo | undefined, agora: number): AcampamentoDaFicha | null => (f ? acampamentoValido(f, agora) : null);

/** O ponto de renascer na barraca (as coordenadas do acampamento na ficha do dono). */
const pontoDaBarraca = (a: AcampamentoDaFicha, dono: string, grupo: string) => ({ dono, grupo, regiao: a.regiao, x: a.x, y: a.y });

function desligar(a: AcampamentoDaFicha, host: string, membro: string) {
  const c = a.compartilhado;
  if (!c) return;
  if (nivelDe(a, membro) === 'gestao') {
    c.mesclados = c.mesclados?.filter(k => k !== membro) ?? [];
    tirarBarraca(c, membro);
  } else tirarMembro(c, membro, host);
  if (!c.mesclados?.length) { c.barracas = []; delete c.nomeParty; }
}

export function separarMembro(sala: SalaDaParty, host: string, a: AcampamentoDaFicha, membro: string): void {
  desligar(a, host, membro);
  const f = sala.fichaDoDono(membro);
  if (f) {
    if (f.barraca?.dono === host) delete f.barraca;
    for (const x of acampamentosValidos(f, sala.agora)) if (x.mesclado?.dono === host) {
      delete x.mesclado;
      x.ateMs = Math.max(x.ateMs, sala.agora + sala.ctx.balance.mundo.acampamento.duraMin * 60000);
    }
    sala.garantir(f, membro);
    sala.avisarAcampamentos(membro);
  }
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
    for (const m of c.mesclados ?? []) {
      vistos.add(`${host}/${a.regiao}>${m}`);
      // Uma vaga concedida explicitamente independe da party de combate; só a mescla acaba com ela.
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
      const acabou = hostF ? !acampamentoValido(hostF, sala.agora, l.regiao)?.compartilhado?.mesclados?.includes(j.chave) : grupoDoMembro !== l.grupo && !sala.mesmaConta(l.dono, j.chave);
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
  const dono = jogadorDe(sala, host) ?? sala.jogadores().find(j => sala.mesmaConta(host, j.chave));
  const grupo = dono ? dono.e.grupo : a.compartilhado?.grupo;
  const membros = sala.jogadores().filter((j,i,todos) => j.chave !== host && !sala.mesmaConta(host,j.chave) &&
    grupo && j.e.grupo === grupo && !todos.slice(0,i).some(k => k.e.grupo === grupo && sala.mesmaConta(j.chave,k.chave)));
  const nomeParty = a.compartilhado?.nomeParty ?? sala.nomeParty?.(host);
  const vagas = a.compartilhado?.contas ?? {};
  const chaveDe = (j: JogadorNaSala) => Object.keys(vagas).find(k => vagas[k] === sala.social?.(j.chave)) ?? j.chave;
  const meu = quemVe === host || sala.mesmaConta(host, quemVe);
  const amigos = meu ? sala.amigos?.(host) ?? [] : [];
  const outros = new Map(amigos.map(p => [p.id, p.nome]));
  for (const [chave, social] of Object.entries(vagas)) if (nivelDe(a, chave) === 'gestao' && !outros.has(social)) outros.set(social, sala.fichaDoDono(chave)?.personagem.nome ?? 'Gestor');
  for (const j of membros) outros.delete(sala.social?.(j.chave) ?? '');
  const ausentes = [...outros].map(([id, nome]) => ({ nome, dono: Object.keys(vagas).find(k => vagas[k] === id) ?? id }));
  if (!grupo && !membros.length && !ausentes.length && quemVe === host) return undefined;
  return {
    ...(nomeParty && { nomeParty }),
    dono: dono?.e.nome ?? sala.fichaDoDono(host)?.personagem.nome ?? '',
    meu,
    raio: raioDoAcampamento(a, sala.ctx.balance.mundo.acampamento.party),
    barracas: barracasNoChao(a, host, '').length,
    membros: !meu ? [] : [...membros.map((j) => ({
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
  return sala.jogadores().find((j) => j.chave !== host.chave && !sala.mesmaConta(host.chave, j.chave) && !!host.e.grupo && j.e.grupo === host.e.grupo && j.e.nome.toLocaleLowerCase('pt-BR') === alvo);
}

// Amigos são validados pelo id público da conta, inclusive quando estão desconectados.
export function mudarAcesso(sala: SalaDaParty, host: JogadorNaSala, a: AcampamentoDaFicha, nome: string, nivel: NivelDeAcesso, chave?: string): MotivoDoMundo | null {
  const c = a.compartilhado;
  const m = membroPeloNome(sala, host, nome);
  const contaMembro = m && sala.social?.(m.chave);
  const vinculo = chave && c?.contas?.[chave];
  const amigo = sala.amigos?.(host.chave).find(p => chave ? p.id === (vinculo || chave) : p.nome === nome);
  if (nivel === 'bau') return 'sem_permissao';
  if (!amigo && !m && !(vinculo && nivel === 'nenhum')) return 'nao_encontrado';
  if (m && chave && !amigo && chave !== m.chave && vinculo !== contaMembro) return 'nao_encontrado';
  const social = amigo?.id ?? contaMembro ?? vinculo;
  const id = Object.keys(c?.contas ?? {}).find(k => c?.contas?.[k] === social) ?? amigo?.id ?? m?.chave;
  if (!id) return 'nao_encontrado';
  const grupo = c?.grupo ?? host.e.grupo ?? '';
  const autor = { chave: host.chave, nome: host.e.nome };
  const chaves = nivel === 'nenhum' && social ? Object.keys(c?.contas ?? {}).filter(k => c?.contas?.[k] === social) : [id];
  for (const k of chaves) {
    const mesclado = c?.mesclados?.includes(k);
    definirAcesso(a, grupo, autor, { chave: k, nome }, mesclado && nivel === 'nenhum' ? 'bau' : nivel);
    if (social && a.compartilhado && (nivel === 'gestao' || mesclado)) (a.compartilhado.contas ??= {})[k] = social;
  }
  if (m) sala.avisar(m.chave, { tipo: 'chat', canal: 'sistema', de: '', texto: host.e.nome + (nivel === 'nenhum' ? ' revogou a gestão.' : ' liberou a gestão do acampamento. Use seus próprios materiais.') });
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
  const presente = jogadorDe(sala, convite.host) ?? sala.jogadores().find(j => sala.mesmaConta(convite.host, j.chave));
  const host = presente && { ...presente, chave: convite.host, ficha: sala.fichaDoDono(convite.host) ?? presente.ficha };
  const grupo = convidado.e.grupo;
  const a = host && acampamentoValido(host.ficha, sala.agora, convite.regiao);
  const meu = acampamentosValidos(convidado.ficha, sala.agora)[0];
  if (!host || !grupo || host.e.grupo !== grupo || !a || a.mesclado || !meu || a === meu) return 'destino_invalido';
  const regiaoAnterior = meu.regiao;
  if (convite.mudanca) {
    if (emCombate(sala.estado, sala.ctx, convidado.e)) return 'acampamento_combate';
    const destino = convite.mudanca;
    const atual = meu.mesclado?.dono ?? convidado.chave;
    const base = sala.fichaDoDono(atual)?.acampamento;
    if (!base || chaveDoLocal(base) !== destino.origem || a.x !== destino.x || a.y !== destino.y) return 'convite_expirado';
    const ponto = pontoDeSeparacao(sala, a, host.chave);
    if (!ponto || !retirarDaMescla(sala, convidado.chave, meu)) return 'destino_invalido';
    Object.assign(meu, ponto);
  } else if (meu.mesclado || meu.compartilhado?.mesclados?.length) return 'destino_invalido';
  sala.tirarObjetos(convidado.chave, regiaoAnterior);
  vincular(sala, a, host.chave, convidado.chave, grupo);
  sala.arrumarBarracas(host.chave, a);
  sala.avisarAcampamentos(host.chave);
  sala.avisarAcampamentos(convidado.chave);
  const texto = `${convidado.e.nome} mesclou o acampamento ao de ${host.e.nome}.`;
  sala.avisar(host.chave, { tipo: 'chat', canal: 'sistema', de: '', texto });
  sala.avisar(convidado.chave, { tipo: 'chat', canal: 'sistema', de: '', texto });
  return null;
}

// Ao levantar, o dono recolhe o próprio baú. O excesso fica no chão.
export function levantarAcampamento(sala: SalaDaParty, host: JogadorNaSala, a: AcampamentoDaFicha): void {
  const fogo = fogueiraDe(sala, host.chave, a.regiao);
  const ponto = fogo ? { x: fogo.x, y: fogo.y } : { x: host.e.x, y: host.e.y };
  for (const m of a.compartilhado?.mesclados ?? []) separarMembro(sala, host.chave, a, m);
  const itens = a.caixa.itens;
  if (host.e.bolsa) host.e.bolsa.ouro += a.caixa.ouro;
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

function vincular(sala: SalaDaParty, a: AcampamentoDaFicha, host: string, membro: string, grupo: string) {
  const f = sala.fichaDoDono(membro);
  if (!f?.acampamento) return;
  f.barraca = pontoDaBarraca(a, host, grupo);
  f.acampamento.mesclado = { ...f.barraca };
  const c = garantirCompartilhado(a, grupo);
  const nome = sala.fichaDoDono(host)?.personagem.nome ?? '';
  c.nomeParty = sala.nomeParty?.(host) ?? 'Companhia de ' + nome;
  const conta = sala.social?.(membro);
  const antiga = conta && Object.keys(c.contas ?? {}).find(k => c.contas?.[k] === conta);
  const gestor = antiga && nivelDe(a, antiga) === 'gestao';
  if (antiga && antiga !== membro) tirarMembro(c, antiga, host);
  if (conta) (c.contas ??= {})[membro] = conta;
  c.mesclados = [...new Set([...(c.mesclados ?? []), membro])];
  (c.acessos ??= {})[membro] = gestor ? 'gestao' : 'bau';
  garantirBarraca(c, host, nome);
  garantirBarraca(c, membro, f.personagem.nome);
}

const chaveDoLocal = (a: AcampamentoDaFicha) => [a.regiao, a.x, a.y].join('/');

/** Só quem decidiu sair muda de lugar. Se o anfitrião sair, a próxima barraca assume a fogueira antiga. */
export function retirarDaMescla(sala: SalaDaParty, dono: string, a: AcampamentoDaFicha) {
  const host = a.mesclado?.dono ?? dono;
  const base = sala.fichaDoDono(host)?.acampamento;
  if (!base) return;
  const membros = base.compartilhado?.mesclados ?? [];
  const grupo = base.compartilhado?.grupo ?? '';
  const outros = [host, ...membros].filter(k => k !== dono);
  const origem = chaveDoLocal(base);
  if (a.mesclado) {
    desligar(base, host, dono);
    const f = sala.fichaDoDono(dono);
    if (f) delete f.barraca;
    delete a.mesclado;
    sala.arrumarBarracas(host, base);
  } else if (outros[0]) {
    const novo = outros[0];
    const f = sala.fichaDoDono(novo);
    if (!f?.acampamento || outros.some(k => sala.fichaDoDono(k)?.acampamento?.mesclado?.dono !== host)) return;
    sala.tirarObjetos(host, base.regiao);
    for (const k of outros) desligar(base, host, k);
    const proximo = f.acampamento;
    delete f.barraca;
    delete proximo.mesclado;
    Object.assign(proximo, { x: base.x, y: base.y, regiao: base.regiao, ateMs: Math.max(proximo.ateMs, sala.agora + sala.ctx.balance.mundo.acampamento.duraMin * 60000) });
    if (base.posicaoCaixa) proximo.posicaoCaixa = { ...base.posicaoCaixa };
    for (const k of outros.slice(1)) vincular(sala, proximo, novo, k, grupo);
    sala.garantir(f, novo);
  }
  for (const k of outros) sala.avisarAcampamentos(k);
  return { origem, outros };
}

export function convidarMudanca(sala: SalaDaParty, host: string, nomeHost: string, a: AcampamentoDaFicha,
  antes: { origem: string; outros: string[] }, convites: Map<string, ConviteDeMescla>) {
  const expira = sala.agora + sala.ctx.balance.mundo.acampamento.party.mesclaExpiraS * 1000;
  for (const k of antes.outros) {
    convites.set(k, { regiao: a.regiao, host, nomeHost, expira, mudanca: { origem: antes.origem, x: a.x, y: a.y } });
    sala.avisar(k, { tipo: 'mesclaAcampamento', de: nomeHost, expiraEm: expira, mudanca: a.regiao.replaceAll('_', ' ') + ' (' + String(a.x) + ', ' + String(a.y) + ')' });
  }
}

/** Ao aceitar uma mudança, reserve um ponto perto da nova fogueira para quando a mescla terminar. */
function pontoDeSeparacao(sala: SalaDaParty, a: AcampamentoDaFicha, dono: string) {
  const fogo = fogueiraDe(sala, dono, a.regiao);
  if (!fogo) return;
  const reservados = (a.compartilhado?.mesclados ?? []).map(k => sala.fichaDoDono(k)?.acampamento);
  const livre = (p: Celula) => (!sala.regiaoDe || sala.regiaoDe(p) === a.regiao) && livreParaAcampar(sala.estado, sala.ctx, p);
  for (let r = 3; r <= 12; r++) for (let i = -r; i < r; i++) {
    for (const [dx,dy] of [[r,i],[-r,-i],[i,-r],[-i,r]] as const) {
      const x = a.x + dx, y = a.y + dy;
      if (reservados.some(p => p?.regiao === a.regiao && Math.hypot(x-p.x,y-p.y) < 3)) continue;
      const ponto = { x:fogo.x+dx, y:fogo.y+dy };
      if (!livre(ponto)) continue;
      const posicaoCaixa = [{ x:1,y:0 },{ x:-1,y:0 },{ x:0,y:1 },{ x:0,y:-1 }].find(d => livre({ x:ponto.x+d.x, y:ponto.y+d.y }));
      if (posicaoCaixa) return { x, y, regiao:a.regiao, posicaoCaixa };
    }
  }
  return undefined;
}
