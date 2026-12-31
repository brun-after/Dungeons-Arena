import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import type { Slot } from '../modos/modo';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { perfilDoPoder, poderDoEquipamento, type PerfilPoder, type PoderEquipamento } from '../progression/poderes-equipamento';
import { aplicarEfeito, imuneADano } from './efeitos';
import { chebyshev } from './geometria';
import { tiroLivre } from './linha-de-tiro';
import { sinal } from './pulsos-forja';
import { construirEfeito, type EfeitoCanonico, type TipoEfeito } from './registro-efeitos';

type Gatilho = 'basico' | 'critico' | 'ferir' | 'projetil' | 'habilidade' | 'sofrer' | 'controle' | 'partida' | 'chegada';
const gatilhos: Record<PoderEquipamento, Gatilho> = {
  geada: 'basico', onda: 'basico', brasa: 'ferir', trovoada: 'critico', toxina: 'ferir', raiz: 'basico',
  voto: 'ferir', colheita: 'ferir', silencio: 'ferir', cerco: 'basico', retorno: 'basico', garra: 'basico',
  sopro: 'habilidade', impulso: 'basico', foco: 'habilidade',
  amparo: 'sofrer', fonte: 'habilidade', vigilia: 'controle', punho: 'habilidade',
  vinhas: 'chegada', corrida: 'partida', tempo: 'critico', nevoa: 'sofrer', guarda: 'sofrer',
  perfuracao: 'projetil', estudo: 'habilidade',
};
type Cena = { s: EstadoJogo; ctx: ContextoSimulacao; j: Entidade; out: EventoSimulacao[] };
type Momento = { alvo?: Entidade; acaoId?: number; controle?: TipoEfeito };

/** Área fixa ou corrente de vizinhos, sem repetir a vítima e sem saltar obstáculos. */
function hostis({ s, ctx, j }: Cena, centro: Entidade, p: PerfilPoder, corrente: boolean, incluir: boolean): Entidade[] {
  const lista: Entidade[] = [];
  let origem = centro;
  const valido = (e: Entidade) => e !== j && vivo(e) && podeFerir(j, e, ctx.modo) && !imuneADano(e, s.tick);
  if (incluir && valido(centro)) lista.push(centro);
  while (lista.length < p.alvos) {
    let proximo: Entidade | undefined;
    let distancia = p.raio + Number(corrente);
    for (const e of s.entidades) {
      if (e === centro || e === j || lista.includes(e)) continue;
      const d = chebyshev(origem, e);
      if (d > distancia || (d === distancia && proximo && e.id >= proximo.id)) continue;
      if (!valido(e) || !tiroLivre(s, ctx, origem, e, j)) continue;
      distancia = d;
      proximo = e;
    }
    if (!proximo) break;
    lista.push(proximo);
    if (corrente) origem = proximo;
  }
  return lista;
}

function aliados({ s, ctx, j }: Cena, p: PerfilPoder, incluir: boolean, feridos: boolean): Entidade[] {
  const lista = s.entidades.filter(e => e.bolsa && vivo(e) && (!feridos || e.hp < e.hpMax) &&
    (e === j ? incluir : chebyshev(j, e) <= p.raio + 2 && podeAjudar(j, e, ctx.modo) &&
      !podeFerir(j, e, ctx.modo) && tiroLivre(s, ctx, j, e)));
  return lista.sort((a, b) => a.hp * b.hpMax - b.hp * a.hpMax || (a.id < b.id ? -1 : 1));
}

function abreviar({ s, ctx, j }: Cena, p: PerfilPoder): boolean {
  const chaves: string[] = [];
  for (const id of j.bolsa?.barra ?? []) {
    if (!id || id === j.ataqueBasico || id.startsWith('ult_') || ctx.conteudo.definicoes.get(id)?.base.tags.includes('ultimate')) continue;
    const chave = j.id + '_' + id;
    if ((s.recargas[chave] ?? 0) > s.tick && !chaves.includes(chave)) chaves.push(chave);
  }
  chaves.sort((a, b) => (s.recargas[b] ?? 0) - (s.recargas[a] ?? 0));
  const tempo = ticksDe(200 + p.grau * 150);
  for (const k of chaves.slice(0, p.maior && p.poder === 'tempo' ? 2 : 1)) {
    s.recargas[k] = Math.max(s.tick, (s.recargas[k] ?? 0) - tempo);
  }
  return chaves.length > 0;
}

function ativar(c: Cena, p: PerfilPoder, m: Momento): Entidade[] {
  const { s, ctx, j, out } = c;
  const { poder, grau, maior, duracao, controle, valor, pct } = p;
  const aplicar = (e: Entidade, tipo: TipoEfeito, dados: Partial<EfeitoCanonico>) => {
    aplicarEfeito(s, ctx, e, construirEfeito(tipo, dados), j, null, out);
  };
  const acelerar = () => { aplicar(j, 'acelerado', { pct: 10 + grau * 4, duracaoMs: duracao }); };
  const alcance = () => { aplicar(j, 'ab_alcance', { valor: grau >= 3 ? 2 : 1, duracaoMs: duracao }); };
  const firme = (e: Entidade) => { aplicar(e, 'firme', { pct: 10 + grau * 8, duracaoMs: duracao }); };
  const escudo = (e: Entidade) => { aplicar(e, 'escudo', { valor, duracaoMs: duracao }); };
  const enfraquecer = (e: Entidade) => { aplicar(e, 'modificar_dano', { pct: 8 + grau * 3, duracaoMs: duracao }); };
  const lento = (e: Entidade) => { aplicar(e, 'atolado', { pct: 12 + grau * 4, duracaoMs: duracao }); };
  const acertar = (e: Entidade) => { aplicar(e, 'dano_direto', { valor }); };
  const alvo = m.alvo ?? j;
  switch (poder) {
    case 'vigilia': {
      const efeito = j.efeitos.find(f => f.tipo === m.controle && f.ateTick > s.tick);
      if (!efeito) return [];
      efeito.ateTick -= Math.round((efeito.ateTick - s.tick) * (10 + grau * 8) / 100);
      if (maior) firme(j);
      return [j];
    }
    case 'amparo': {
      if (j.hp > j.hpMax * 0.6) return [];
      const protegidos = maior ? [j, ...aliados(c, p, false, false).slice(0, 1)] : [j];
      for (const e of protegidos) aplicar(e, 'escudo', { valor: Math.max(1, Math.round(e.hpMax * (pct + 2) / 100)), duracaoMs: duracao + 1000 });
      return protegidos;
    }
    case 'guarda':
      if (!vivo(alvo) || !podeFerir(j, alvo, ctx.modo)) return [];
      enfraquecer(alvo);
      if (maior) escudo(j);
      return [alvo];
    case 'fonte': case 'sopro': {
      const cura = aliados(c, p, true, true).slice(0, poder === 'sopro' ? p.alvos : maior ? 2 : 1);
      for (const e of cura) {
        aplicar(e, 'cura', { valor: poder === 'sopro' ? valor : Math.max(1, Math.round(e.hpMax * pct / 100)) });
        if (poder === 'sopro' && maior) firme(e);
      }
      return cura;
    }
    case 'corrida':
      acelerar();
      if (maior) aplicar(j, 'fantasma', { duracaoMs: duracao });
      return [j];
    case 'impulso': case 'punho':
      alcance();
      if (maior && poder === 'impulso') acelerar();
      if (maior && poder === 'punho') aplicar(j, 'ab_recarga', { pct: 5 + grau, duracaoMs: duracao });
      return [j];
    case 'foco': case 'tempo':
      if (!abreviar(c, p)) return [];
      if (maior && poder === 'foco') alcance();
      return [j];
    case 'estudo':
      escudo(j);
      if (maior) firme(j);
      return [j];
    case 'perfuracao':
      aplicar(j, 'atravessar', { duracaoMs: duracao });
      if (maior) alcance();
      return [j];
    case 'cerco':
      if (!vivo(alvo) || chebyshev(j, alvo) < 3) return [];
      aplicar(alvo, 'enraizado', { duracaoMs: controle });
      if (maior) aplicar(j, 'atravessar', { duracaoMs: duracao });
      return [alvo];
    case 'colheita': {
      if (alvo.hp > alvo.hpMax / 2) return [];
      const cura = maior ? [j, ...aliados(c, p, false, true).slice(0, 1)] : [j];
      if (j.hp === j.hpMax && cura.length === 1) return [];
      for (const e of cura) aplicar(e, 'cura', { valor });
      return cura;
    }
    case 'garra':
      if (!vivo(alvo)) return [];
      aplicar(alvo, 'sangrando', { valor, duracaoMs: 3000 });
      if (maior) acelerar();
      return [alvo];
    default: break;
  }
  if (poder === 'nevoa' && j.hp > j.hpMax * 0.4) return [];
  if (poder === 'toxina' && alvo.hp >= alvo.hpMax * 0.7) return [];
  const centro = poder === 'vinhas' || poder === 'nevoa' ? j : alvo;
  const corrente = poder === 'geada' || poder === 'trovoada' || poder === 'retorno';
  const lista = hostis(c, centro, p, corrente, poder !== 'onda' && poder !== 'retorno');
  for (const e of lista) {
    switch (poder) {
      case 'geada':
        aplicar(e, 'congelado', { duracaoMs: controle + 150 });
        if (maior) lento(e);
        break;
      case 'onda': case 'retorno':
        acertar(e);
        if (maior && poder === 'onda') aplicar(e, 'sem_ataque', { duracaoMs: controle });
        if (maior && poder === 'retorno') lento(e);
        break;
      case 'nevoa':
        enfraquecer(e);
        if (maior) aplicar(e, 'sem_ataque', { duracaoMs: controle });
        break;
      case 'vinhas': case 'raiz':
        aplicar(e, 'enraizado', { duracaoMs: controle });
        if (maior && poder === 'vinhas') lento(e);
        if (maior && poder === 'raiz') enfraquecer(e);
        break;
      case 'brasa':
        aplicar(e, 'queimando', { valor, duracaoMs: 3000 });
        if (maior) enfraquecer(e);
        break;
      case 'trovoada':
        aplicar(e, 'eletrizado', { duracaoMs: duracao });
        if (e !== alvo) acertar(e);
        if (maior) aplicar(e, 'atordoar', { duracaoMs: controle });
        break;
      case 'toxina':
        aplicar(e, 'envenenado', { valor, pct: 15 + grau * 5, duracaoMs: 3000 });
        if (maior) aplicar(e, 'enraizado', { duracaoMs: controle });
        break;
      case 'silencio':
        aplicar(e, 'silenciar', { duracaoMs: controle });
        if (maior) enfraquecer(e);
        break;
      case 'voto':
        aplicar(e, 'consagrado', { valor: Math.ceil(valor / 2), duracaoMs: duracao });
        break;
    }
  }
  if (poder === 'voto' && maior && lista.length) escudo(j);
  return lista;
}

function tentar(c: Cena, slot: Slot, momentos: readonly Gatilho[], m: Momento) {
  const { j, s, ctx, out } = c;
  const entrada = j.bolsa?.equipamento[slot];
  if (!entrada || !vivo(j)) return;
  const anterior = j.armas?.poderes?.[slot];
  if (anterior && anterior.ate > s.tick) return;
  const item = ctx.conteudo.itens.get(entrada.itemId);
  const poder = item && poderDoEquipamento(item);
  if (!item || !poder || !momentos.includes(gatilhos[poder])) return;
  const p = perfilDoPoder(item, poder);
  // A recarga pertence ao slot, para que trocar a peça não a reinicie.
  const armas = j.armas ??= { contador: 0, golpes: 0 };
  const poderes = armas.poderes ??= {};
  let carga = anterior;
  if (carga?.invId !== entrada.invId) carga = poderes[slot] = { invId: entrada.invId, ate: 0, acertos: 0, acoes: [] };
  if (poder === 'geada') {
    if (m.acaoId === undefined || carga.acoes.includes(m.acaoId)) return;
    carga.acoes.push(m.acaoId);
    if (carga.acoes.length > 12) carga.acoes.shift();
    if (++carga.acertos < 3) return;
    carga.acertos = 0;
  }
  const pontos = ativar(c, p, m);
  if (!pontos.length) return;
  carga.ate = s.tick + ticksDe(p.espera);
  sinal(s, out, j, p.familia, pontos);
}

export function acertoDoEquipamento(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, alvo: Entidade, golpe: string, acaoId: number, out: EventoSimulacao[],
  basico = true, critico = false, projetil = false, secundaria = golpe !== j.ataqueBasico && golpe === j.armas?.secundario) {
  if (!j.bolsa || !podeFerir(j, alvo, ctx.modo)) return;
  const c = { s, ctx, j, out };
  const m = { alvo, acaoId };
  const momentos: Gatilho[] = ['ferir'];
  if (basico) momentos.push('basico');
  if (critico) momentos.push('critico');
  if (projetil) momentos.push('projetil');
  tentar(c, secundaria ? 'arma_secundaria' : 'arma_principal', momentos, m);
  if (!secundaria && projetil && !j.armas?.secundario) tentar(c, 'arma_secundaria', ['projetil'], m);
  if (critico) tentar(c, 'anel', ['critico'], m);
}

export function aoConjurarComEquipamento(c: Cena) {
  for (const slot of ['arma_principal', 'arma_secundaria', 'maos', 'amuleto'] as const) tentar(c, slot, ['habilidade'], {});
}

export function aoSofrerComEquipamento(c: Cena, alvo: Entidade) {
  for (const slot of ['arma_secundaria', 'corpo', 'capa'] as const) tentar(c, slot, ['sofrer'], { alvo });
}

export function aoMoverComEquipamento(c: Cena, inicio: boolean, chegada: boolean) {
  if (inicio) tentar(c, 'pes', ['partida'], {});
  if (chegada) tentar(c, 'pernas', ['chegada'], {});
}

export function aoControleComEquipamento(c: Cena, controle: TipoEfeito) {
  tentar(c, 'cabeca', ['controle'], { controle });
}
