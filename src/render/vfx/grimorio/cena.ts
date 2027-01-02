import { numeroDePortais, portal, portaisDaRota } from './origens';
import { figura } from './figuras';
import { acenderMao, jorrarFagulhas } from './fagulheiro';
import { CELULA_PX } from '../../camera-calculo';
import { acabamento } from './acabamento';
import { glifo, polar, TAU, tons } from './tracos';
import { celulasDoFenomeno } from '../../../combat/fusao/figura';
import type { Habilidade } from '../../../combat/habilidades';
import type { EventosDaSimulacao } from '../../../core/eventos-simulacao';
import type { Barramento } from '../../../core/events';
import dados from '../../../data/combos-papel.json';
import { DT_MS } from '../../../core/loop';
import { visualDe } from '../../visual-habilidade';
import type { CenaVfx, P } from '../cena';
import type { DiretorVfx } from '../diretor';
import { assinaturaDe } from '../resolver';
import { COR_DA_RUNA } from '../manifestacao-runa';
import { comMateria, formaDe, type Forma } from './formas';
import { pintar } from './pintar';
import { atira } from '../../voo-no-3d';
import { COMBOS, RECEITAS } from './receitas';

export function corDe(h: Habilidade): number {
  return tons(formaDe(h), h.runa ? COR_DA_RUNA[h.runa] : visualDe(h).cor)[0];
}

export function ficha(h: Habilidade, preset?: string): Forma {
  const forma = formaDe(h);
  // A ficha em cache também serve ao Guerreiro, que conserva o arco da espada.
  return preset === 'goblin' && h.id === 'lamina_em_brasa'
    ? { ...forma, identidade: { fagulhas: true } } : forma;
}

const desfechos = new Map(dados.assinados.map(c => [c.id, c.depois]));

type Posicao = (id: string) => (P & { preset?: string }) | null;

/** O mesmo gesto no combate e na galeria. A posição viva também decide se o
 * desenho ainda pode ser visto depois de um cancelamento ou de uma camuflagem. */
export function prepararForma(c: CenaVfx, h: Habilidade, ms: number, origem: () => P | null,
  alvo: () => P | null, aoFim?: () => void, estilo?: string, preset?: string): void {
  const f = ficha(h, preset);
  const ultimate = h.tags.includes('ultimate');
  const angulo = estilo ? Array.from(estilo).reduce((s, l) => s + l.charCodeAt(0), 0) * 0.13 : 0;
  const cor = corDe(h);
  c.tocar({
    ms: Math.max(125, ms), ...(aoFim && { aoFim }),
    desenhar(t, _tempo, p) {
      const de = origem();
      const em = alvo();
      if (!de || !em) return false;
      if (f.identidade?.fagulhas) {
        acenderMao(p, c.tela(de), c.tela(em), t, c.reduzido || !c.particulas.limite);
        return undefined;
      }
      if (ultimate || h.raridadeFusao) {
        const chao = c.chao(de);
        const luz = tons(f, cor)[1];
        const k = c.iso ? 0.46 : 0.86;
        const giro = angulo + (c.reduzido ? 0 : TAU * t);
        const r = (19 + h.rank * 2 + (h.raridadeFusao ?? 0) * 4) * (0.85 + t * 0.65);
        glifo(p, chao, r, k, cor, luz, giro, 1, false, c.particulas.limite === 0);
        if (estilo) for (let i = 0; i < 3; i++) {
          const no = polar(chao, giro + i * TAU / 3, r, k);
          p.desenhar('prisma', no.x, no.y, { sx: 0.44, cor: luz, aditivo: true, rot: giro });
        }
      }
      const portais = portaisDaRota(c, h, de, em);
      const noAlvo = f.origem === 'selo' || f.origem === 'sob_alvo' || f.origem === 'ceu' || f.sentido === 'invocacao_alvo' ||
        (f.origem === 'chao' && h.politicaAlvo === 'celula' && h.tipoArea !== 'linha' && h.tipoArea !== 'cone');
      pintar(p, f, { fase: 'preparo', portais, de: c.tela(de), em: c.tela(em), t,
        reunirNaMao: !portais && !h.disparoMs && (h.politicaImpacto === 'projetil' || h.entrega?.cadencia === 'rajada'),
        piso: c.chao(noAlvo ? em : de),
        cor, iso: c.iso, minimo: c.particulas.limite === 0, reduzido: c.reduzido });
      return undefined;
    },
  });
}

export function resolver(c: CenaVfx, f: Forma, de: P, em: P, cor: number, raio = 0.7, celulas: readonly P[] = [], tier = 0, viajou = false, atorId?: string): void {
  if (f.visual?.tinta === 'terra') {
    c.tocar({ ms: 850, desenhar(t, _ms, p) {
      const piso = c.chao(em);
      if (!viajou && t < 0.36 && f.visual?.figura === 'linha') {
        for (let i = 0; i < numeroDePortais(f); i++) {
          const origem = portal(f, c.tela(de), c.tela(em), i);
          p.esticar('feixe', origem, piso, 8, { cor, alpha: 1 - t / 0.36 });
        }
      }
      const escala = Math.max(1, raio * 1.4) * Math.min(1, 0.4 + 3 * t);
      p.desenhar('rachadura', piso.x, piso.y, { sx: escala, sy: escala * (c.iso ? 0.5 : 1), cor: 0x533a28, alpha: 1 - t * t });
    } });
    if (!c.reduzido) c.tremor('leve');
    return;
  }
  // Só a invocação tem uma segunda tentativa de sair. Os pulsos da cova
  // e os sinais de dano em área conservam a duração normal.
  const erguer = !c.reduzido && f.textura === 'mao_ossea' && f.visual?.figura === 'bicho';
  c.tocar({
    ms: erguer ? 780 : f.giro ? 620 : f.trajetoria === 'radial' || f.permanencia === 'erupcao' ? 540 : 390,
    desenhar(t, _ms, p) {
      const centro = f.giro && atorId ? c.ondeEsta(atorId) : em;
      if (!centro) return false;
      const frente = erguer ? t * 2 : t;
      if (frente <= 1 && f.visual && !c.reduzido && c.particulas.limite && p.espaco.frentes.length < 16) {
        const muralha = f.visual.figura === 'parede';
        const locais = muralha && celulas.length ? celulas.slice(0, 7) : [centro];
        for (const no of locais) {
          if (p.espaco.frentes.length >= 16) break;
          p.espaco.frentes.push({ x: no.x, y: no.y, t: frente, raio, tinta: f.visual.tinta, giro: !!f.giro,
            muralha, tumulo: !!f.tumulo, fincado: f.permanencia === 'erupcao' || f.visual.figura === 'pilar' });
        }
      }
      const inicio = c.tela(de), fim = c.tela(centro), piso = c.chao(centro);
      if (f.identidade?.fagulhas) {
        jorrarFagulhas(p, c, inicio, fim, t, celulas);
        return undefined;
      }
      pintar(p, f, { fase: 'resolucao', t, de: inicio, em: fim, piso, cor,
        iso: c.iso, minimo: c.particulas.limite === 0, reduzido: c.reduzido, raio });
      if (f.giro) return undefined;
      const simples = c.reduzido || c.particulas.limite === 0;
      if (tier > 0 && !simples) {
        const luz = tons(f, cor)[1];
        for (let i = 0; i < tier; i++) {
          const b = polar(fim, TAU * (i / tier + t), 17 + 19 * t);
          p.desenhar('estrela', b.x, b.y, { sx: 0.66, rot: i * 2 + t * TAU, cor: luz, alpha: 1 - t });
        }
      }
      const pontos = celulas.map(no => c.chao(no));
      figura(p, f, inicio, fim, piso, t, pontos, simples, c.iso, viajou);
      acabamento(p, f, inicio, fim, piso, t, cor, pontos, simples, c.iso);
      return undefined;
    },
  });
}

/** Só desenha fatos conhecidos. Um alvo invisível nunca vira âncora por meio da mira. */
export function ligarFormas(bus: Barramento<EventosDaSimulacao>, diretor: DiretorVfx, pos: Posicao, buscar: (chave: string, autorId?: string) => Habilidade | undefined,
  ator?: { estilo: (id: string) => string | undefined; tier: (id: string) => number }): void {
  const preparos = new Map<number, number>();
  // 27/12/2026 (D-255): o golpe que teve corpo no ar da cena 3D não ganha por cima a linha chapada da mão ao alvo.
  const voou = (h: Habilidade | undefined): boolean => !!h && atira(h) && diretor.no3d(h, 'voo');
  const ultimoGolpe = new Map<string, Habilidade>();
  bus.on('projetilLancado', ev => { preparos.delete(ev.acaoId); });
  bus.on('acaoCancelada', ev => { preparos.delete(ev.acaoId); });
  bus.on('acaoIniciada', ev => {
    for (const [id, fim] of preparos) if (fim <= ev.tick) preparos.delete(id);
    const h = buscar(ev.chave, ev.atorId);
    if (!h || h.passiva) return;
    if (ultimoGolpe.size > 200) ultimoGolpe.clear();
    ultimoGolpe.set(ev.atorId, h);
    if (diretor.no3d(h, 'preparo')) return;
    const fonte = pos(ev.atorId);
    if (!fonte) return;
    const ms = (ev.lancamentoTick - ev.tick) * DT_MS;
    const c = diretor.cena(assinaturaDe(h), ev.atorId);
    const mira = { x: ev.alvoX, y: ev.alvoY };
    preparos.set(ev.acaoId, Math.max(ev.tick + 10, ev.lancamentoTick + 1));
    prepararForma(c, h, ms, () => preparos.has(ev.acaoId) ? c.ondeEsta(ev.atorId) : null,
      () => {
        // A área imediata conserva a célula mirada. O projétil e o canal
        // consultam o alvo vivo no instante em que a simulação os libera.
        if (h.tipoArea === 'ao_redor') return c.ondeEsta(ev.atorId);
        if (!ev.alvoId) return mira;
        const alvo = c.ondeEsta(ev.alvoId);
        if (!alvo) return null;
        const canal = h.entrega?.cadencia === 'feixe' || h.entrega?.cadencia === 'rajada';
        return h.politicaImpacto === 'area' && !canal && !h.fenomeno ? mira : alvo;
      }, () => { preparos.delete(ev.acaoId); },
      h.tags.includes('ultimate') ? ator?.estilo(ev.atorId) : undefined, fonte.preset);
  });
  function noEvento(id: string | undefined, de: P | null, em: P | null, raio = 0.7, autorId?: string): void {
    if (!id || !em) return;
    const h = buscar(id);
    if (!h || h.fenomeno) return;
    resolver(diretor.cena(assinaturaDe(h), autorId), ficha(h), de ?? em, em, corDe(h), raio);
  }
  bus.on('invocou', ev => {
    noEvento(ev.habilidadeId, pos(ev.donoId), pos(ev.id));
  });
  bus.on('explodiu', ev => {
    noEvento(ev.cadaver ? 'explosao_cadaverica' : 'explosao', ev, ev, ev.raio);
  });
  bus.on('deslocado', ev => {
    if (ev.origemId !== ev.id || !pos(ev.id) || !/^(investida|recuo)_/.test(ev.habilidadeId ?? '')) return;
    noEvento(ev.habilidadeId, { x: ev.deX, y: ev.deY }, { x: ev.paraX, y: ev.paraY });
  });
  bus.on('armadilhaDisparou', ev => {
    if (!ev.protegido) noEvento(ev.habilidadeId, null, pos(ev.alvoId));
  });
  bus.on('soloPulsou', ev => {
    if (!ev.habilidadeId) return;
    const h = buscar(ev.habilidadeId);
    if (!h || h.fenomeno || h.circulo || h.entrega?.marca === 'trilha') return;
    const f = ficha(h);
    const c = diretor.cena();
    const [cor, luz] = tons(f, corDe(h));
    c.tocar({ ms: 375, desenhar(t, _ms, p) {
      const no = c.chao(ev);
      glifo(p, no, (0.45 + ev.raio) * CELULA_PX * (f.contrair ? 1 - t : t), c.iso ? 0.46 : 0.83, cor, luz, t * TAU, 1 - t, false, true);
      return undefined;
    } });
  });
  bus.on('soloCriado', ev => {
    if (ev.habilidadeId.startsWith('campo_') && ev.atrasoMs === 0) noEvento(ev.chave, pos(ev.donoId), ev, ev.raio);
  });
  bus.on('formaMudou', ev => {
    const em = pos(ev.id);
    if (ev.corpo) noEvento('forma_' + ev.corpo, em, em, undefined, ev.id);
    if (ev.doador) noEvento('peca_' + ev.doador, em, em, undefined, ev.id);
  });
  const posturas = new Map<string, number>();
  bus.on('efeitoAplicado', ev => {
    if (ev.origemId === ev.alvoId && ev.habilidadeId?.startsWith('postura_') && ev.ateTick > ev.tick) {
      const chave = ev.alvoId + '/' + ev.habilidadeId;
      if (posturas.get(chave) === ev.tick) return;
      for (const [k, tick] of posturas) if (tick !== ev.tick) posturas.delete(k);
      posturas.set(chave, ev.tick);
      noEvento(ev.habilidadeId, null, pos(ev.alvoId));
    }
  });
  bus.on('circulo', ev => {
    if (ev.fase === 'sumiu' || ev.fase === 'trocou') return;
    const h = buscar(ev.habilidadeId);
    const forma = h ? ficha(h) : RECEITAS[ev.habilidadeId];
    if (!forma) return;
    const centro = { x: ev.x, y: ev.y };
    resolver(diretor.cena(), { ...forma, origem: 'selo' }, centro, centro, h ? corDe(h) : 0xffcf81, ev.raio);
  });
  bus.on('pulsoAlquimico', ev => {
    const h = buscar(ev.chave);
    if (!h?.fenomeno) return;
    const centro = { x: ev.x, y: ev.y };
    const de = { x: ev.deX, y: ev.deY };
    const pontos = celulasDoFenomeno({ ...h, raioArea: ev.raio }, ev.figura, de, centro);
    resolver(diretor.cena(), ficha(h), de, centro, corDe(h), ev.raio, pontos);
  });
  bus.on('faseLancada', ev => {
    preparos.delete(ev.acaoId);
    const fonte = pos(ev.fonteId);
    if (!fonte || !ev.celulas.length) return;
    const h = buscar(ev.chave, ev.fonteId);
    if (!h || h.fenomeno || h.circulo || h.politicaImpacto === 'projetil') return;
    // A etapa tem ficha própria e precede a reconstrução local da área.
    const centro = h.tipoArea === 'ao_redor' ? ev.origem : h.tipoArea === 'cone' ? ev.mira :
      ev.celulas.find(v => v.x === ev.mira.x && v.y === ev.mira.y) ?? ev.celulas.at(-1);
    if (centro) resolver(diretor.cena(assinaturaDe(h), ev.fonteId), ficha(h, fonte.preset), ev.origemVisual ?? ev.origem, centro, corDe(h), h.raioArea, ev.celulas, 0, voou(h), ev.fonteId);
  });
  bus.on('impacto', ev => {
    if (ev.falha || ev.imune || ev.absorveu || ev.giroDaArma) return;
    const h = buscar(ev.chave, ev.fonteId);
    const em = pos(ev.alvoId);
    if (!h || !em) return;
    const de = pos(ev.saltoDeId ?? ev.fonteId);

    if (h.fenomeno) {
      return; // A figura da fusão chega em pulsoAlquimico.
    }
    const porAlvo = /^(cura|escudo|marca|amarra|prisao|feixe|fio)_/.test(h.id);
    if (!porAlvo && (h.politicaImpacto === 'area' || h.politicaImpacto === 'proprio')) return;
    if (h.circulo || (ev.indice > 0 && !ev.saltoDeId)) return;
    if (diretor.no3d(h, 'impacto')) return; // 27/12/2026 (D-255)
    const base = ficha(h);
    const f = ev.saltoDeId && base.visual ? { ...base, visual: { ...base.visual, figura: 'rede' as const } } : base;
    resolver(diretor.cena(assinaturaDe(h), ev.fonteId), f, de ?? em, em, corDe(h), 0.7, [], (h.arremesso?.de ?? h.id).startsWith('basico_') ? ator?.tier(ev.fonteId) : 0,
      !ev.saltoDeId && (h.politicaImpacto === 'projetil' || h.entrega?.cadencia === 'feixe' || voou(h)));
  });
  bus.on('movimentoClasse', ev => {
    // A própria cena se dobra durante o teleporte, sem o clarão da receita genérica.
    if (ev.mov === 'vortice_espacial') return;
    if (ev.fase === 'recusado' || ev.fase === 'perdeu') return;
    const de = pos(ev.id);
    const f = RECEITAS[ev.mov];
    const el = ev.elemento ?? ev.ponta;
    if (de && f) resolver(diretor.cena(), el ? comMateria(f, el) : f, de, de, el ? COR_DA_RUNA[el] : 0xffdfac);
  });
  bus.on('comboFeito', ev => {
    const f = COMBOS[ev.combo];
    const de = pos(ev.id);
    if (ev.alvoId && !pos(ev.alvoId)) return;
    const em = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : ev.alvoId ? pos(ev.alvoId) : de;
    const origem = ev.origemX !== undefined && ev.origemY !== undefined ? { x: ev.origemX, y: ev.origemY } : de;
    const id = desfechos.get(ev.combo);
    const h = id ? buscar(id) : undefined;
    if (f && origem && de && em) resolver(diretor.cena(), f, origem, em, h ? corDe(h) : 0xffca73, 0.7, [], 0, f.visual?.figura === 'linha' && voou(ultimoGolpe.get(ev.id)));
  });
}
