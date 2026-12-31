import { potenciaNaDistancia } from './alcance';
import { veterano } from '../../entities/criaturas/postura';
import { origemTracao, registrarTracao } from './tracao';
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeAtingir, podeFerir } from '../../modos/relacao';
import { efeitosDeSintonia } from '../../progression/sintonia';
import { fonteDaHabilidade } from '../acao';
import { aplicarEfeito } from '../efeitos';
import { empurrar, puxar } from '../efeitos-instantaneos';
import { aplicarImpacto } from '../golpe';
import { tiroLivre } from '../linha-de-tiro';
import { habilidadeDoAtor } from '../perfil';
import { quebrarNaDetonacao } from './cenario';
import { atrairEscombros, espalharEscombros, vagasDeEscombros } from './escombros';
import { construirEfeito } from '../registro-efeitos';
import { caminhoFormula } from './oficio';
import { podeTransportar } from './portadores';
import { contem, idFormula, par, potenciaMistura, type Bomba, type Formula, type Preparo } from './tipos';

export const ponto = (p: Celula): Celula => ({ x: Math.round(p.x), y: Math.round(p.y) });
export const distancia = (a: Celula, b: Celula) => Math.hypot(a.x - b.x, a.y - b.y);
export function proximos(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, c: Celula, raio: number, afeta = podeFerir) {
  const local = ponto(c);
  return vizinhosDe(s, local.x, local.y, Math.ceil(raio + 1))
    .filter(o => o !== e && vivo(o) && afeta(e, o, ctx.modo) && distancia(o, c) <= raio &&
      // Na zona de PvP o servo do mesmo grupo não deve virar vítima da própria carga.
      !(o.invocacao?.necromancia === 'servo' && (afeta === podeFerir || afeta === podeAtingir) && podeTransportar(s, ctx, e, o)) &&
      tiroLivre(s, ctx, local, o))
    .sort((a, b) => distancia(a, c) - distancia(b, c) || (a.id < b.id ? -1 : 1));
}
export function aquecido(s: EstadoJogo, o: Entidade) {
  return o.efeitos.some(ef => ef.tipo === 'queimando' && ef.ateTick > s.tick);
}
export function presa(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, c: Celula, ignorar?: string) {
  const lista = proximos(s, ctx, e, c, 8).filter(x => x.id !== ignorar);
  const escolha = caminhoFormula(e, idFormula('enxofre'), 3);
  if (escolha === 'a') {
    const calor = (o: Entidade) => o.efeitos.reduce((n, f) =>
      f.tipo === 'queimando' && f.ateTick > s.tick ? n + Math.max(1, f.valor) * Math.max(1, f.acumulos) : n, 0);
    lista.sort((a, b) => calor(b) - calor(a));
  }
  return (escolha === 'b' && (lista.find(x => x.id === e.alvoSelecionado) || lista.find(x => x.efeitos.some(ef => ef.tipo === 'marcado' && ef.ateTick > s.tick))))
    || lista.find(x => aquecido(s, x)) || lista[0];
}
export function deslocar(s: EstadoJogo, ctx: ContextoSimulacao, o: Entidade, centro: Celula, quantas: number) {
  if (o.arquetipo === 'boss' || !vivo(o) || o.efeitos.some(f => f.ateTick > s.tick && (f.tipo === 'imune_dano' || f.tipo === 'firme'))) return false;
  if (quantas < 0) {
    const de = origemTracao(o,s.tick);
    if (!puxar(s,ctx,o,ponto(centro),-quantas)) return false;
    registrarTracao(o,s.tick,de,centro);
    return true;
  }
  const moveu = empurrar(s,ctx,o,ponto(centro),quantas);
  if (moveu) delete o.tracao;
  return moveu;
}

/** Na faixa interna o Éter vence duas casas. Recalcula a direção entre elas
 * para não passar do eixo do polo em trajetórias diagonais. */
export function puxarPeloEter(s: EstadoJogo, ctx: ContextoSimulacao, o: Entidade, centro: Celula, raio: number) {
  const perto = distancia(o,centro) <= raio*.76;
  if (!deslocar(s,ctx,o,centro,-1)) return false;
  if (perto) deslocar(s,ctx,o,centro,-1);
  return true;
}

type Credito = Pick<Bomba, 'aliadoXp' | 'b'>;

/** Uma colisão usa a mesma rolagem, defesas, runa, XP e autoria dos demais golpes. */
export function ferir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: Entidade, a: Formula, mult: number, out: EventoSimulacao[], origem?: Bomba | Credito, i = 0, id?: number) {
  if (!vivo(o) || !podeAtingir(e, o, ctx.modo)) return;
  const h = habilidadeDoAtor(ctx, e, idFormula(a), s.tick);
  if (!h) return;
  const b = origem && 'fonte' in origem ? origem : undefined;
  const base = b?.fonte ?? fonteDaHabilidade(e, ctx, s.tick, h);
  // Só o crédito muda. A fonte, o dano e os efeitos da fórmula continuam sendo do Alquimista.
  const aliado = origem?.aliadoXp && buscarEntidade(s, origem.aliadoXp);
  const creditoId = aliado && aliado.bolsa && podeAjudar(e, aliado, ctx.modo) && podeAtingir(aliado, o, ctx.modo) ? aliado.id : undefined;
  const hab = { ...h, formulaDano: h.formulaDano ?? '1d6', formulaCura: null, efeitos: [], tags: [...h.tags, 'reacao_retorta'] };
  const instavel = (b?.instabilidade ?? 0) > 0;
  const preparoDefesa = origem?.b && instavel ? 'completo' : origem?.b || instavel ? 'parcial' : undefined;
  aplicarImpacto(s, ctx, o, { acaoId: id ?? b?.id ?? novoId(s), fonte: { ...base, ...(preparoDefesa && { preparoDefesa, perfuraPlaca: true }), multDano: base.multDano * mult * (origem ? potenciaMistura(origem) : 1) }, hab, indice: i,
    secundario: !!i, mira: ponto(b ?? o), ...(creditoId && { creditoId }) }, out);
}
export function propriedade(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: Entidade, p: Preparo & Credito, centro: Celula, out: EventoSimulacao[]) {
  if (!vivo(o)) return;
  const origem = { id: e.id, ...ponto(centro), perfuraPlaca: !!p.b };
  if (contem(p, 'resina')) {
    const cola = caminhoFormula(e, idFormula('resina'), 3) === 'a' && !o.rumoX && !o.rumoY && !o.caminho.length || par(p, 'resina', 'oleo');
    aplicarEfeito(s, ctx, o, construirEfeito(cola ? 'sem_movimento' : 'resfriado', { duracaoMs: cola ? 750 : 2200, pct: 45 }), origem, null, out);
  }
  if (contem(p, 'fulminato') && (contem(p, 'resina') || contem(p, 'oleo'))) aplicarEfeito(s, ctx, o, construirEfeito('queimando', { duracaoMs: 2600, valor: 3 }), origem, null, out);
  const direcional = contem(p, 'fulminato') && caminhoFormula(e, idFormula('fulminato'), 3) === 'a';
  const de = direcional || distancia(centro, o) < 0.7 ? e : centro;
  if (par(p,'resina','oleo')) return;
  if (contem(p, 'oleo') || contem(p, 'mercurio')) {
    const bateu = !deslocar(s, ctx, o, de, contem(p, 'oleo') ? 3 : 2);
    if (bateu && contem(p, 'mercurio')) ferir(s, ctx, e, o, 'mercurio', 0.35, out, { ...(p.aliadoXp && { aliadoXp: p.aliadoXp }), ...(p.b && { b: p.b }) });
  } else if (contem(p, 'fulminato') && !contem(p, 'eter')) deslocar(s, ctx, o, de, 1);
}

export function aplicarFormula(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: Entidade, a: Formula, b: Formula | undefined, out: EventoSimulacao[]) {
  const uso = { a, ...(b && { b }) };
  const foco = ponto(o);
  if (contem(uso,'eter')) atrairEscombros(s,ctx,e,{},foco,4,vagasDeEscombros(s,e),out);
  const vizinhos = proximos(s, ctx, e, foco, contem(uso, 'eter') ? 4 : 2.5).slice(0, 6);
  for (const [i, alvo] of vizinhos.entries()) {
    if (contem(uso, 'eter')) deslocar(s, ctx, alvo, foco, -2);
    if (alvo !== o && (contem(uso, 'fulminato') || contem(uso, 'cristal') || contem(uso, 'mercurio'))) ferir(s, ctx, e, alvo, a, 0.34, out, uso, i + 1);
    if (contem(uso, 'resina') && alvo !== o) deslocar(s, ctx, alvo, foco, -1);
    if (alvo === o || contem(uso, 'resina')) propriedade(s, ctx, e, alvo, uso, foco, out);
  }
  if (contem(uso, 'enxofre')) {
    const outro = presa(s, ctx, e, foco, o.id);
    if (outro) ferir(s, ctx, e, outro, 'enxofre', 0.4, out, uso);
  }
}
export function explosao(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, c: Celula, p: Preparo & Credito, r: number, mult: number, out: EventoSimulacao[], b?: Bomba) {
  const local = ponto(c);
  const id = b?.id ?? novoId(s);
  const sintonia = b ? efeitosDeSintonia(ctx, e, 'circuloAplica', s.tick) : [];
  // O frasco misto espalha uma fração do impacto além da ruptura. Não
  // propaga a propriedade da mistura nem amplia o alcance contra jogadores.
  const ajuste = ctx.balance.veteranos.classes;
  const borda = b?.b && !b.fragmento && e.bolsa && !e.invocacao ? ajuste.alquimista.borda * Math.max(0,Math.min(1,(e.nivel-20)/ajuste.rampaNiveis)) : 0;
  for (const [i, o] of proximos(s, ctx, e, c, r + borda, podeAtingir).entries()) {
    const periferia = distancia(o,c) > r;
    if (periferia && (!veterano(ctx,o) || o.arquetipo === 'boss')) continue;
    if (b?.fila !== undefined) {
      const visitados = b.alvos ??= [];
      if (visitados.includes(o.id)) continue;
      visitados.push(o.id);
    }
    // Um leque pode atingir muitos inimigos. Concentrado, satura no terceiro caco.
    let anteriores=0;
    if (b?.fragmento && b.origem!==undefined) {
      const historico=b.impactosIrmaos??=[];
      for (const alvo of historico) if (alvo===o.id) anteriores++;
      if (anteriores>=3) continue;
      historico.push(o.id);
    }
    const queda=b ? potenciaNaDistancia(distancia(o,c),r) : 1;
    ferir(s, ctx, e, o, p.a, mult*queda*(1-.25*anteriores)*(periferia ? ajuste.alquimista.fracaoBorda : 1), out, b ?? p, i, id);
    if (anteriores || periferia) continue;
    // O Verniz dá um passo de deslize e endurece onde a vítima ainda pode pisar.
    if (par(p,'resina','oleo')) deslocar(s,ctx,o,distancia(c,o)<.7?e:c,1);
    else propriedade(s,ctx,e,o,p,c,out);
    for (const ef of sintonia) if (ef.efeito && vivo(o)) {
      aplicarEfeito(s, ctx, o, ef.efeito, { id: e.id, ...local, habilidadeId: idFormula(p.a), perfuraPlaca: !!p.b || !!b?.instabilidade }, null, out);
    }
  }
  // A fratura central do Cristal usa apenas o dano do cristal, mas a bomba conserva a mistura.
  quebrarNaDetonacao(s, ctx, e, b ?? p, c, r, out);
  if (!b?.fragmento && !contem(b ?? p,'eter') && (contem(p,'fulminato') || contem(p,'cristal'))) {
    espalharEscombros(s,ctx,e,c,r,out,idFormula(p.a));
  }
}
