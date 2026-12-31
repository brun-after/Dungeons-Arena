import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { magiasDaHorda } from './magias-horda';
import { contarHorda, mestre, premiar, servoReal } from './dominio-mortos';
import { trocarFuncaoDoMorto, type FuncaoDoMorto } from './reserva-necromante';
import { chebyshev } from './geometria';

export const PERFIS_HORDA = ['Defensiva', 'Equilibrada', 'Ofensiva', 'Personalizada'] as const;
export const PADRAO_HORDA = [5, 3, 1, 3] as const;
export function favoritas(d: Entidade): readonly number[] {
  const f = d.favoritasHorda;
  return f?.length === 4 && f.every(v => Number.isInteger(v) && v >= 0 && v <= 6) ? f : PADRAO_HORDA;
}
export function configurarFavorita(d: Entidade, indice: number, fronts: number) {
  if (!mestre(d) || !Number.isInteger(indice) || indice < 0 || indice > 3 ||
      !Number.isInteger(fronts) || fronts < 0 || fronts > 6) return;
  const valores = [...favoritas(d)];
  valores[indice] = fronts;
  d.favoritasHorda = valores;
}
export function escolherComposicao(d: Entidade, indice: number | 'alternar') {
  if (!mestre(d) || !vivo(d)) return;
  const proximo = indice === 'alternar' ? ((d.composicaoHorda ?? -1) + 1) % 3 : indice;
  if (Number.isInteger(proximo) && proximo >= 0 && proximo < 4) d.composicaoHorda = proximo;
}

export function daHorda(e: Entidade, d: Entidade) {
  return mestre(d) && vivo(e) && servoReal(e) && e.invocacao?.donoId === d.id && !e.invocacao.avatar;
}
function iniciarTroca(s: EstadoJogo, e: Entidade, modo: FuncaoDoMorto) {
  const inv = e.invocacao;
  if (!inv || inv.mudandoPara || (inv.trocarApos ?? 0) > s.tick || (inv.modo ?? 'front') === modo) return false;
  inv.mudandoPara = modo;
  inv.trocaEm = s.tick + ticksDe(600);
  inv.trocarApos = s.tick + ticksDe(3000);
  return true;
}

export function ordenarFuncao(s: EstadoJogo, d: Entidade, e: Entidade, modo: FuncaoDoMorto) {
  if (!daHorda(e, d) || !iniciarTroca(s, e, modo)) return;
  // A edição manual passa a valer até a próxima escolha de composição.
  delete d.composicaoHorda;
}
export function fixarMorto(d: Entidade, e: Entidade, fixa: boolean) {
  if (!daHorda(e, d) || !e.invocacao) return;
  const inv = e.invocacao;
  inv.funcaoFixa = fixa;
  if (fixa) {
    delete inv.mudandoPara;
    delete inv.trocaEm;
  }
}

function concluirTroca(s: EstadoJogo, ctx: ContextoSimulacao, d: Entidade, e: Entidade) {
  const inv = e.invocacao;
  if (!inv?.mudandoPara || inv.trocaEm === undefined || s.tick < inv.trocaEm) return;
  if (inv.mudandoPara === 'front' && inv.modo === 'caster' && s.entidades.some(a =>
    vivo(a) && (a.ia?.alvoId === e.id || a.acao?.alvoId === e.id) && chebyshev(a,e) <= 4)) {
    inv.salvoAte = s.tick + ticksDe(1500);
  }
  contarHorda(d,s.tick,'trocas');
  trocarFuncaoDoMorto(ctx, e, inv.mudandoPara);
  delete inv.mudandoPara;
  delete inv.trocaEm;
  delete inv.conjurarAte;
  // Uma magia em preparo ou um projétil já lançado conserva o seu perfil.
  if (inv.modo === 'caster') inv.atingidoEm = s.tick;
}

/** Usa a fração escolhida sobre os mortos realmente disponíveis, inclusive reforços. */
export function organizar(s: EstadoJogo, ctx: ContextoSimulacao, d: Entidade, mortos: Entidade[]) {
  let quantidade = 0, total = 0;
  for (const e of mortos) {
    const inv = e.invocacao;
    if (!inv || !daHorda(e, d)) continue;
    total++;
    const perigo = inv.perigoHorda;
    if (perigo && s.tick >= perigo.ate) {
      if (chebyshev(e,perigo) > perigo.raio && (inv.atingidoEm ?? -1) < perigo.inicio) {
        contarHorda(d,s.tick,'esquivas');
        premiar(d,s.tick,'esquiva',15,6000);
      }
      delete inv.perigoHorda;
    }
    if (inv.mudandoPara) concluirTroca(s,ctx,d,e);
    if (inv.salvoAte !== undefined && s.tick >= inv.salvoAte) {
      if (inv.modo === 'front' && vivo(e)) premiar(d,s.tick,'salvar',10,6000);
      delete inv.salvoAte;
    }
    if ((inv.mudandoPara ?? inv.modo) !== 'caster') quantidade++;
  }
  const perfil = d.composicaoHorda;
  if (perfil === undefined || !total) return;
  const desejado = Math.round(total * (favoritas(d)[perfil] ?? 3) / 6);
  if (quantidade === desejado) return;
  const modo = quantidade < desejado ? 'front' : 'caster';
  const candidatos = mortos.filter(e => {
    const inv = e.invocacao;
    return inv && daHorda(e,d) && !inv.funcaoFixa && !inv.mudandoPara && (inv.trocarApos ?? 0) <= s.tick &&
      (inv.modo ?? 'front') !== modo && !inv.posto && d.posseId !== e.id;
  });
  if (!candidatos.length) return;
  // Poupa conjuradores com repertório raro e prefere a linha de frente saudável.
  const tarefa = candidatos.map(e => {
    const magias = magiasDaHorda(ctx,e,d).filter(id => id !== 'toque_funesto');
    const valor = magias.length + (e.invocacao?.generalOriginal ? 2 : 0)
      + (e.invocacao?.magiasDoEco?.length ? 1 : 0);
    const vida = Math.min(e.hp, e.invocacao?.resistenciaRestante ?? e.hp);
    return {e, nota: vida / Math.max(1,e.hpMax) + Math.min(1, vida / Math.max(1,d.hpMax)) - valor * .45};
  });
  tarefa.sort((a,b) => (modo === 'front' ? b.nota-a.nota : a.nota-b.nota) || (a.e.id < b.e.id ? -1 : 1));
  for (const { e } of tarefa.slice(0,Math.abs(quantidade-desejado))) iniciarTroca(s,e,modo);
}
