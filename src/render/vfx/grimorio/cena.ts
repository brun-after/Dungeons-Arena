import type { BuscaHabilidade, Habilidade } from '../../../combat/habilidades';
import type { EventosDaSimulacao } from '../../../core/eventos-simulacao';
import type { Barramento } from '../../../core/events';
import dados from '../../../data/combos-papel.json';
import { DT_MS } from '../../../core/loop';
import { visualDe } from '../../visual-habilidade';
import { feixe } from '../blocos';
import type { CenaVfx, P } from '../cena';
import type { DiretorVfx } from '../diretor';
import { COR_DA_RUNA } from '../manifestacao-runa';
import { formaDe, materia, type Forma } from './formas';
import { pintar } from './pintar';
import { COMBOS, RECEITAS } from './receitas';

export function corDe(h: Habilidade): number {
  return h.runa ? COR_DA_RUNA[h.runa] : visualDe(h).cor;
}

export function ficha(h: Habilidade): Forma {
  const f = formaDe(h);
  return h.runa ? { ...f, textura: materia(h, f) } : f;
}

const desfechos = new Map(dados.assinados.map(c => [c.id, c.depois]));

type Posicao = (id: string) => P | null;

/** O mesmo gesto no combate e na galeria. A posição viva também decide se o
 * desenho ainda pode ser visto depois de um cancelamento ou de uma camuflagem. */
export function prepararForma(c: CenaVfx, h: Habilidade, ms: number, origem: () => P | null,
  alvo: () => P | null, aoFim?: () => void): void {
  const f = ficha(h);
  if (ms <= 0 || f.origem === 'selo') return;
  const cor = corDe(h);
  c.tocar({
    ms, enfeite: true, ...(aoFim && { aoFim }),
    desenhar(t, _tempo, p) {
      const de = origem();
      const em = alvo();
      if (!de || !em) return false;
      pintar(p, f, { fase: 'preparo', t, de: c.tela(de), em: c.tela(em),
        piso: c.chao(f.origem === 'sob_alvo' || f.sentido === 'invocacao_alvo' ? em : de),
        cor, iso: c.iso, reduzido: c.reduzido });
      return undefined;
    },
  });
}

export function resolver(c: CenaVfx, f: Forma, de: P, em: P, cor: number, raio = 0.7): void {
  c.tocar({
    ms: f.trajetoria === 'radial' || f.permanencia === 'erupcao' ? 365 : 246, enfeite: true,
    desenhar(t, _ms, p) {
      pintar(p, f, { fase: 'resolucao', t, de: c.tela(de), em: c.tela(em), piso: c.chao(em), cor,
        iso: c.iso, reduzido: c.reduzido, raio });
      return undefined;
    },
  });
}

/** Só desenha fatos conhecidos. Um alvo invisível nunca vira âncora por meio da mira. */
export function ligarFormas(bus: Barramento<EventosDaSimulacao>, diretor: DiretorVfx, pos: Posicao, buscar: BuscaHabilidade): void {
  const preparos = new Map<number, number>();
  bus.on('acaoCancelada', ev => { preparos.delete(ev.acaoId); });
  bus.on('acaoIniciada', ev => {
    if (!diretor.ativo) return;
    for (const [id, fim] of preparos) if (fim <= ev.tick) preparos.delete(id);
    const h = buscar(ev.chave);
    if (!h || !pos(ev.atorId)) return;
    const ms = (ev.lancamentoTick - ev.tick) * DT_MS;
    if (ms <= 0 || formaDe(h).origem === 'selo') return;
    const c = diretor.cena();
    const mira = { x: ev.alvoX, y: ev.alvoY };
    preparos.set(ev.acaoId, ev.lancamentoTick);
    prepararForma(c, h, ms, () => preparos.has(ev.acaoId) ? c.ondeEsta(ev.atorId) : null,
      () => ev.alvoId ? c.ondeEsta(ev.alvoId) : mira, () => { preparos.delete(ev.acaoId); });
  });
  function noEvento(id: string | undefined, de: P | null, em: P | null, raio = 0.7): void {
    if (!diretor.ativo || !id || !em) return;
    const h = buscar(id);
    if (!h || h.fenomeno) return;
    resolver(diretor.cena(), ficha(h), de ?? em, em, corDe(h), raio);
  }
  bus.on('invocou', ev => {
    if (ev.habilidadeId?.startsWith('invocar_')) noEvento(ev.habilidadeId, pos(ev.donoId), pos(ev.id));
  });
  bus.on('explodiu', ev => {
    if (ev.cadaver) noEvento('explosao_cadaverica', ev, ev, ev.raio);
  });
  bus.on('deslocado', ev => {
    if (ev.origemId !== ev.id || !pos(ev.id) || !/^(investida|recuo)_/.test(ev.habilidadeId ?? '')) return;
    noEvento(ev.habilidadeId, { x: ev.deX, y: ev.deY }, { x: ev.paraX, y: ev.paraY });
  });
  bus.on('armadilhaDisparou', ev => {
    if (!ev.protegido) noEvento(ev.habilidadeId, null, pos(ev.alvoId));
  });
  bus.on('soloCriado', ev => {
    if (ev.habilidadeId.startsWith('campo_') && ev.atrasoMs === 0) noEvento(ev.chave, pos(ev.donoId), ev, ev.raio);
  });
  bus.on('formaMudou', ev => {
    const em = pos(ev.id);
    if (ev.corpo) noEvento('forma_' + ev.corpo, em, em);
    if (ev.doador) noEvento('peca_' + ev.doador, em, em);
  });
  bus.on('efeitoAplicado', ev => {
    if (ev.origemId === ev.alvoId && ev.habilidadeId?.startsWith('postura_') && ev.ateTick > ev.tick) {
      noEvento(ev.habilidadeId, null, pos(ev.alvoId));
    }
  });
  bus.on('circulo', ev => {
    if (!diretor.ativo || !['inscrito', 'liberado', 'resposta'].includes(ev.fase)) return;
    const h = buscar(ev.habilidadeId);
    const forma = h ? ficha(h) : RECEITAS[ev.habilidadeId];
    if (!forma) return;
    const centro = { x: ev.x, y: ev.y };
    resolver(diretor.cena(), { ...forma, origem: 'selo' }, centro, centro, h ? corDe(h) : 0xffcf81, ev.raio);
  });
  bus.on('faseLancada', ev => {
    if (!diretor.ativo || !pos(ev.fonteId) || !ev.celulas.length) return;
    const h = buscar(ev.chave);
    if (!h || h.fenomeno || h.circulo || h.politicaImpacto === 'projetil') return;
    // As áreas simples já chegam por desenharArea. As etapas têm suas próprias fichas.
    if (h.id === 'prisao_terra') return;
    const centro = ev.celulas.find(v => v.x === ev.mira.x && v.y === ev.mira.y) ?? ev.celulas[0];
    if (centro) resolver(diretor.cena(), ficha(h), ev.origem, centro, corDe(h), h.raioArea);
  });
  bus.on('impacto', ev => {
    if (!diretor.ativo || ev.falha || ev.imune || ev.absorveu || ev.giroDaArma) return;
    const h = buscar(ev.chave);
    const em = pos(ev.alvoId);
    if (!h || !em) return;
    const de = pos(ev.saltoDeId ?? ev.fonteId);
    if (h.fenomeno) {
      if (ev.saltoDeId && de) feixe(diretor.cena(), de, em, corDe(h), 0.4, 220);
      return; // A figura da fusão chega em pulsoAlquimico.
    }
    const porAlvo = /^(cura|escudo|marca|amarra|prisao|feixe|fio)_/.test(h.id);
    if (!porAlvo && (h.politicaImpacto === 'area' || h.politicaImpacto === 'proprio')) return;
    if (h.circulo || (ev.indice > 0 && !ev.saltoDeId)) return;
    const f = ficha(h);
    resolver(diretor.cena(), f, de ?? em, em, corDe(h));
  });
  bus.on('movimentoClasse', ev => {
    if (!diretor.ativo || ev.fase === 'recusado' || ev.fase === 'perdeu') return;
    const de = pos(ev.id);
    const f = RECEITAS[ev.mov];
    if (de && f) resolver(diretor.cena(), f, de, de, ev.elemento ? COR_DA_RUNA[ev.elemento] : 0xffdfac);
  });
  bus.on('comboFeito', ev => {
    if (!diretor.ativo) return;
    const f = COMBOS[ev.combo];
    const de = pos(ev.id);
    if (ev.alvoId && !pos(ev.alvoId)) return;
    const em = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : ev.alvoId ? pos(ev.alvoId) : de;
    const origem = ev.origemX !== undefined && ev.origemY !== undefined ? { x: ev.origemX, y: ev.origemY } : de;
    const id = desfechos.get(ev.combo);
    const h = id ? buscar(id) : undefined;
    if (f && origem && de && em) resolver(diretor.cena(), f, origem, em, h ? corDe(h) : 0xffca73);
  });
}
