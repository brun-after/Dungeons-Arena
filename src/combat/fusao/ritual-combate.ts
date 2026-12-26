// O sinal marca o espaço ao lançar. Só depois do aviso o servidor consulta quem ainda está lá.
// Sem nova rolagem, custo, crédito de compreensão ou reentrada no despachante de golpes.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { refugioProtege } from '../../world/refugio';
import type { FonteDeDano } from '../dano';
import { faixaDaFormula } from '../dados';
import { aplicarEfeito, imuneADano, lentidaoPct } from '../efeitos';
import { entreJogadores } from '../estado-do-golpe';
import { bresenham } from '../formas';
import { celulaOcupada, chebyshev } from '../geometria';
import type { Habilidade } from '../habilidades';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito, type TipoEfeito } from '../registro-efeitos';
import { aplicarDanoDerivado } from './dano-derivado';
import { ampara, parametrosDoRitual, sinalRitual, type RitualVisual } from './rituais';

export interface RitualAtivo extends Celula {
  atorId: string;
  geracao: number;
  acaoId: number;
  origemX: number;
  origemY: number;
  tick: number;
  potencia: number;
  amparo: boolean;
  ritual: RitualVisual;
}

const d2 = (a: Celula, b: Celula) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const origem = (p: RitualAtivo) => ({ x: p.origemX, y: p.origemY });

export function iniciarRitual(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, h: Habilidade, fonte: FonteDeDano,
  acaoId: number, de: Celula, mira: Celula, alcance: number, saida: EventoSimulacao[]): void {
  const ritual = h.ritual;
  if (!ritual || ritual.raiz || !vivo(ator)) return;
  const r = ctx.balance.alquimia.rituais;
  const amparo = ampara(h);
  const { raio, avisoMs, aliados } = parametrosDoRitual(r, ritual, amparo);
  const corpo = ritual.familia === 'passo' || ritual.familia === 'guarda' || h.politicaAlvo === 'proprio'
    || h.fenomeno?.ancora === 'travessia' || h.fenomeno?.eco === 'passo';
  const destino = corpo ? celulaOcupada(ator) : mira;
  if (!corpo && chebyshev(de, destino) > Math.ceil(alcance)) return;
  const f = faixaDaFormula(h.formulaDano ?? h.formulaCura ?? ctx.balance.alquimia.fenomeno.danoBase);
  const escala = h.formulaDano ? fonte.multDano : fonte.multCura;
  const cadencia = Math.max(r.recargaMinPct / 100, Math.min(1, h.recargaMs / r.recargaPlenaMs));
  const potencia = ((f.min + f.max) / 2 * fonte.multRolagem + fonte.bonusAtributo) * escala * cadencia;
  const p: RitualAtivo = { atorId: ator.id, geracao: ator.geracao, acaoId, origemX: de.x, origemY: de.y,
    x: destino.x, y: destino.y, tick: st.tick + ticksDe(avisoMs), potencia, amparo, ritual };
  (st.rituaisAtivos ??= []).push(p);
  sinalRitual(saida, st.tick, ator, ritual, 'inicio', de, p, avisoMs, raio, acaoId, aliados);
}

/** O alvo escolhe sair da figura durante o aviso. Um arco só parte de alguém atingido.
 * A seleção usa uma ordem estável até no empate, sem percorrer o mapa inteiro. */
function escolher(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, p: RitualAtivo) {
  const r = ctx.balance.alquimia.rituais;
  const { raio, alvos, aliados, arco, linha } = parametrosDoRitual(r, p.ritual, p.amparo);
  const de = origem(p);
  const trilha = linha ? [de, ...bresenham(de, p)] : undefined;
  const cabe = (e: Entidade) => trilha ? trilha.some(c => d2(c, e) <= (raio - 1) ** 2) : d2(p, e) <= raio ** 2;
  const permitido = (e: Entidade) => vivo(e) && (aliados ? podeAjudar(ator, e, ctx.modo)
    : podeFerir(ator, e, ctx.modo) && !refugioProtege(st, ctx, ator, e) && !imuneADano(e, st.tick));
  const ordenar = (centro: Celula) => (a: Entidade, b: Entidade) => {
    const ferido = aliados || p.ritual.familia === 'espirito' || p.ritual.doacao === 'selo';
    return (ferido ? a.hp / a.hpMax - b.hp / b.hpMax : 0) || d2(centro, a) - d2(centro, b) || (a.id < b.id ? -1 : 1);
  };
  const candidatos = vizinhosDe(st, p.x, p.y, raio + (linha ? chebyshev(de, p) : 0))
    .filter(e => cabe(e) && permitido(e) && tiroLivre(st, ctx, de, e) && (linha || tiroLivre(st, ctx, p, e)))
    .sort(ordenar(p));
  const selecionados = candidatos.slice(0, arco ? 1 : alvos);
  // Se a marca de auxílio cair em solo vazio, o benefício regressa ao lançador.
  if (aliados && !selecionados.length) selecionados.push(ator);
  if (arco) {
    while (selecionados.length < alvos) {
      const ponta = selecionados.at(-1);
      if (!ponta) break;
      const salto = vizinhosDe(st, ponta.x, ponta.y, r.salto)
        .filter(e => !selecionados.includes(e) && d2(e, ponta) <= r.salto ** 2 && permitido(e) && tiroLivre(st, ctx, ponta, e))
        .sort(ordenar(ponta))[0];
      if (!salto) break;
      selecionados.push(salto);
    }
  }
  return selecionados;
}

function manifestar(st: EstadoJogo, ctx: ContextoSimulacao, p: RitualAtivo, ator: Entidade, saida: EventoSimulacao[]): void {
  const r = ctx.balance.alquimia.rituais;
  const { runa, doacao } = p.ritual;
  const { aliados, raio, arco } = parametrosDoRitual(r, p.ritual, p.amparo);
  const alvos = escolher(st, ctx, ator, p);
  sinalRitual(saida, st.tick, ator, p.ritual, 'impacto', origem(p), p, r.impactoMs, raio, p.acaoId, aliados);
  if (!alvos.length) return;
  const teto = (e: Entidade) => Math.max(1, Math.floor(e.hpMax * (!aliados && e !== ator && entreJogadores(st, ator, e) ? r.maxPvPPct : r.maxVidaPct) / 100));
  const parcela = (e: Entidade, pct: number) => Math.min(teto(e), Math.max(1, Math.round(p.potencia * pct / 100)));
  const aplicar = (e: Entidade, tipo: TipoEfeito, valor: number, pct = 0, duracaoMs = 0) => {
    aplicarEfeito(st, ctx, e, construirEfeito(tipo, { valor, pct, duracaoMs }), ator, null, saida);
  };
  const escudar = (e: Entidade, pct: number) => { aplicar(e, 'escudo_acumulado', parcela(e, pct), teto(e), r.terraMs); };
  let drenado = 0;
  for (const [i, alvo] of alvos.entries()) {
    const anterior = alvos[i - 1];
    if (arco && anterior) sinalRitual(saida, st.tick, ator, p.ritual, 'impacto', anterior, alvo, r.impactoMs, 0, p.acaoId, aliados);
    const tem = (tipo: TipoEfeito) => alvo.efeitos.some(f => f.tipo === tipo && f.ateTick > st.tick);
    const foco = doacao === 'dardo' && !i ? 1 + r.doacao.focoPct / 100 : 1;
    const tempo = (ms: number) => Math.round(ms * (doacao === 'selo' ? 1 + r.doacao.duracaoPct / 100 : 1));
    const ferir = (pct: number) => aplicarDanoDerivado(st, ctx, ator, alvo, parcela(alvo, pct * foco), saida, teto(alvo));
    const curar = (pct: number) => { aplicar(alvo, 'cura', parcela(alvo, pct * foco)); };
    switch (runa) {
      case 'fogo':
        if (aliados) aplicar(alvo, 'ab_dano', parcela(alvo, r.venenoPct * foco), 0, tempo(r.amparoMs));
        else ferir(tem('queimando') ? r.brasaPct : r.fogoPct);
        break;
      case 'raio':
        if (aliados) aplicar(alvo, 'ab_recarga', 0, r.pressaPct, tempo(r.amparoMs));
        else ferir(i ? r.arcoPct : r.raioPct);
        break;
      case 'veneno':
        if (aliados) curar(tem('envenenado') || tem('sangrando') ? r.toxinaPct : r.venenoPct);
        else ferir(tem('envenenado') || tem('sangrando') ? r.toxinaPct : r.venenoPct);
        break;
      case 'trevas':
        if (aliados) aplicar(alvo, 'bonus_dano', 0, r.vigorPct, tempo(r.amparoMs));
        else drenado += ferir(r.trevasPct);
        break;
      case 'gelo':
        if (aliados) escudar(alvo, r.terraPct * foco);
        else if (lentidaoPct(alvo, st.tick) >= r.geloPct) ferir(r.trevasPct);
        else aplicar(alvo, 'resfriado', 0, r.geloPct, tempo(r.geloMs));
        break;
      case 'psiquico':
        if (aliados) aplicar(alvo, 'ab_alcance', r.miraExtra, 0, tempo(r.amparoMs));
        else if (tem('marcado')) ferir(r.raioPct);
        else aplicar(alvo, 'marcado', 0, r.psiquicoPct, tempo(r.psiquicoMs));
        break;
      case 'sagrado':
        if (alvo.hp < alvo.hpMax) curar(r.sagradoPct);
        else escudar(alvo, r.sagradoPct * foco);
        break;
      case 'terra': escudar(alvo, r.terraPct * foco); break;
      case 'vento': aplicar(alvo, 'acelerado', 0, r.ventoPct, tempo(r.ventoMs)); break;
    }
  }
  if (drenado > 0) aplicar(ator, 'cura', Math.min(teto(ator), Math.round(drenado * r.drenoPct / 100)));
  if (doacao === 'guarda') escudar(ator, r.doacao.escudoPct);
  if (doacao === 'espirito') aplicar(ator, 'cura', parcela(ator, r.doacao.curaPct));
}

export function resolverRituais(st: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (!st.rituaisAtivos) return;
  let n = 0;
  for (const p of st.rituaisAtivos) {
    const ator = buscarEntidade(st, p.atorId);
    if (!ator || p.geracao !== ator.geracao || !vivo(ator)) {
      sinalRitual(saida, st.tick, { id: p.atorId }, p.ritual, 'fim', origem(p), p, 0, 0, p.acaoId);
    } else if (st.tick >= p.tick) manifestar(st, ctx, p, ator, saida);
    else st.rituaisAtivos[n++] = p;
  }
  if (n) st.rituaisAtivos.length = n;
  else delete st.rituaisAtivos;
}
