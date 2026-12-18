import type { Habilidade } from '../../combat/habilidades';
import { ehPosturaElemental } from '../../combat/posturas-elementais';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { brotar, clarao, ondaDeChoque, tween } from './blocos';
import type { Acerto, AreaVfx, P } from './cena';
import type { DiretorVfx } from './diretor';
import { em } from './emissoes';
import type { TexturaRica } from './texturas';
import { visualDe } from '../visual-habilidade';
import { areaDoLivro, saltoDoLivro } from './gestos-dos-livros';
import { corpoLeveDoLivro } from '../corpos-livros-comuns';
import { areaGerada, contatoGerado } from './geradas';

const COR_VIDA = 0x91ecc3;
const COR_MANA = 0x83caff;
const nucleoDe = (id: string) => id.split('_', 1)[0] ?? '';
const INDICIOS: Readonly<Record<string, readonly [TexturaRica, number]>> = {
  cura_fisico: ['fumaca1', 0xc8d8d1], cura_fogo: ['brasa', 0xff9452], escudo_terra: ['rocha', 0xb3a388],
  circulo_sagrado: ['runa0', 0xe6cf8b], fragmentos_vento: ['pena', 0xc0e4d5], cadeia_psiquico: ['elo', 0xd19ec7],
};

/** A roupa sustentada começa na aplicação. Na preparação ficam só pequenos indícios de matéria. */
export function prepararPostura(d: DiretorVfx, id: string, p: P): boolean {
  const indicio = INDICIOS[id];
  if (indicio) {
    const [textura, cor] = indicio;
    d.cena().particulas.emitirLista([em({ textura, cor, quantidade: 2, alturaInicial: 6, raio: 4,
      direcao: 'cima', velocidade: [5, 11], vidaMs: [170, 255], escala: [.24, .11], alpha: [.68, 0] })], p.x, p.y, cor);
    return true;
  }
  if (!ehPosturaElemental(id)) return false;
  const particula = {
    postura_fogo: { textura: 'brasa', cor: 0xeeb148, altura: 7 },
    postura_terra: { textura: 'rocha', cor: 0xad957b, altura: 1 },
    postura_raio: { textura: 'arco', cor: 0xfad75b, altura: 6 },
    postura_sagrado: { textura: 'pena', cor: 0xe8b765, altura: 8 },
  } as const;
  const { textura, cor, altura } = particula[id];
  d.cena().particulas.emitirLista([em({ textura, cor, quantidade: 1, alturaInicial: altura, raio: 5,
    direcao: 'cima', velocidade: [3, 6], vidaMs: [120, 180], escala: [.09, .04], alpha: [.55, 0] })], p.x, p.y, cor);
  return true;
}

// Estes gestos têm um momento ou destinatário próprio, descrito pelos eventos abaixo.
const GESTOS_DE_RESULTADO = new Set(['muro', 'campo', 'armadilha', 'marca', 'prisao', 'amarra', 'escudo', 'maldicao', 'cura', 'dreno', 'feixe', 'fio', 'recuo', 'investida', 'invocar', 'detonar']);
export function usaGestoGenerico(h: Habilidade, nucleo: string): boolean {
  if (['nova_fisico', 'nova_sagrado', 'nova_terra', 'explosao_fisico', 'chuva_fisico', 'chuva_raio', 'rastro_gelo', 'grito_fisico', 'grito_sagrado', 'lance_terra', 'lance_gelo', 'lance_raio'].includes(h.id)) return false;
  return !GESTOS_DE_RESULTADO.has(nucleo) && nucleo !== 'chuva' && h.id !== 'lance_trevas' && h.id !== 'rastro_fogo' && h.id !== 'postura_trevas' && !ehPosturaElemental(h.id)
    && !(nucleo === 'fragmentos' && h.entrega?.corpo !== 'graos');
}

export function areaPelaSimulacao(h: Habilidade, nucleo?: string): boolean {
  if (ehPosturaElemental(h.id)) return true;
  return h.id !== 'prisao_terra' && !!nucleo && ['muro', 'campo', 'armadilha', 'recuo', 'investida', 'invocar', 'feixe', 'fio', 'prisao', 'marca', 'amarra', 'escudo', 'cura'].includes(nucleo);
}

/** Sinal breve em cada célula da área confirmada. O ponto de impacto não deixa um terreno jogável fictício. */
export function areaDaComum(d: DiretorVfx, h: Habilidade, area: AreaVfx): boolean {
  if (areaDoLivro(d, h.id, area)) return true;
  if (h.tags.includes('gerada')) {
    areaGerada(d.cena(),h,area);
    return true;
  }
  if (h.id === 'explosao_sagrado') {
    brotar(d.cena(), area.mira, 'feixe', area.cor, 1.3, 370, true);
    ondaDeChoque(d.cena(), area.mira, area.cor, area.raio + .3, 330);
    return true;
  }
  if (h.id === 'chuva_raio') {
    const c = d.cena();
    const celulas = area.celulas.length ? area.celulas : [area.mira];
    const passo = Math.max(1, Math.ceil(celulas.length / (c.reduzido ? 3 : 7)));
    for (let i = 0; i < celulas.length; i += passo) {
      const p = celulas[i];
      if (p) tween(c, { textura: 'arco', de: p, cor: area.cor, s: [0.42,0.12], a: [0.95,0], ms: 135, atrasoMs: (i % 3)*30, noChao: true });
    }
    return true;
  }
  if (h.id === 'chuva_veneno' || h.id === 'grito_trevas' || h.id === 'nova_sagrado') return true;
  if (nucleoDe(h.id) === 'detonar') {
    const textura = h.elemento === 'fogo' ? 'chama0' : h.elemento === 'trevas' ? 'fumaca2' : 'estilhaco';
    brotar(d.cena(), area.mira, textura, area.cor, 1, 370, h.elemento === 'fogo');
    return true;
  }
  return false;
}

export function acertoDaComum(d: DiretorVfx, h: Habilidade, nucleo: string | undefined, a: Acerto, ev: EventosDaSimulacao['impacto']): boolean {
  if (h.tags.includes('gerada')) return ev.falha || ev.imune || ev.absorveu || contatoGerado(d.cena(),h,a);
  if (!nucleo) return false;
  if (h.id === 'lance_gelo' || h.id === 'lance_raio' || h.id === 'lance_terra') {
    if (ev.dano > 0 && !ev.imune && !ev.falha) {
      const textura = h.id === 'lance_gelo' ? 'estilhaco' : h.id === 'lance_raio' ? 'arco' : 'rocha';
      for (const dx of [-0.42,0.42]) tween(d.cena(), { textura, de: a.ate, para: { x: a.ate.x + dx, y: a.ate.y - 0.17 }, cor: a.cor, s: [0.44,0.12], ms: 200 });
    }
    return true;
  }
  if (h.id === 'nova_fisico' || h.id === 'explosao_fisico' || h.id === 'chuva_fisico') return true;
  if (ehPosturaElemental(h.id)) return true;
  if (ev.falha || ev.imune || ev.absorveu) return true;
  const c = d.cena();
  if (h.id === 'amarra_vento') {
    if (ev.dano > 0) tween(c, { textura: 'corte', de: a.ate, cor: a.cor, s: [.46, .24], a: [.76, 0], rot: [.5, 1.6], ms: 210 });
    return true;
  }
  if (corpoLeveDoLivro(h.id)) {
    if (ev.saltoDeId && a.de) saltoDoLivro(c, h.elemento, a.de, a.ate, a.cor);
    const textura = h.id === 'fragmentos_vento' ? 'pena' : h.id === 'circulo_sagrado' ? 'runa0' : 'elo';
    for (const lado of [-1, 1]) tween(c, { textura, de: a.ate, para: { x: a.ate.x + lado * .18, y: a.ate.y }, s: [.37, .17], a: [.75, 0], rot: [lado * .4, lado * .9], cor: a.cor, ms: 180 });
    return true;
  }
  if (h.id === 'fragmentos_gelo' || h.id === 'chuva_raio' || h.id === 'feixe_raio') {
    if (ev.dano > 0) tween(c, { textura: h.id === 'fragmentos_gelo' ? 'estilhaco' : 'arco', de: a.ate, cor: a.cor, s: [0.48, 0.12], a: [0.9, 0], ms: 130 });
    return true;
  }
  if (ev.saltoDeId && a.de) {
    saltoDoLivro(c, h.elemento, a.de, a.ate, a.cor);
    return true;
  }
  if (h.id === 'cura_trevas') return false; // A assinatura conserva as quatro gotas que voltam.
  if (h.id === 'grito_trevas' || areaPelaSimulacao(h, nucleo) || nucleo === 'prisao' || nucleo === 'maldicao' || nucleo === 'dreno' || h.id === 'chuva_veneno' || h.id === 'nova_sagrado' || h.id === 'explosao_sagrado') {
    if (ev.dano > 0) {
      if (nucleo === 'dreno' || nucleo === 'maldicao') {
        const textura = h.elemento === 'veneno' ? 'bolha' : h.elemento === 'psiquico' ? 'olho' : h.elemento === 'trevas' ? 'alma' : 'runa2';
        brotar(c, a.ate, textura, a.cor, .52, 230);
      } else clarao(c, a.ate, a.cor, .75, 170);
    }
    if (ev.cura > 0) {
      if (h.id === 'cura_fogo') {
        c.tocar({ ms: 560, desenhar(t, _ms, pincel) {
          const q = c.tela(c.ondeEsta(a.alvoId) ?? a.ate);
          for (const lado of [-1, 1]) {
            const x = q.x + lado * (7 - t * 3);
            pincel.desenhar('chama0', x, q.y - 5 - 3*t, { sx: .24, sy: .42, cor: 0xff8a40, alpha: 1-t });
            pincel.esticar('feixe', { x, y: q.y - 5 }, { x: q.x + lado * 2, y: q.y - 7 }, 2.6, { cor: 0xffae65, alpha: 1-t });
          }
        } });
      }
      d.nucleo('cura', { de: null, em: a.ate, cor: COR_VIDA, raio: 0 });
    }
    return true;
  }
  return false;
}

const TRACOS: Readonly<Record<string, TexturaRica>> = {
  congelado: 'gelo', enraizado: 'espinho', sem_movimento: 'algema', atordoar: 'cintilar', resfriado: 'estilhaco',
  marcado: 'mira_alvo', exposto: 'olho', eletrizado: 'estilhaco', envenenado: 'gota_viva', cego: 'olho',
  aterrorizado: 'alma', bonus_dano: 'runa0', acelerado: 'estilhaco', fantasma: 'alma', purificar: 'cintilar',
};
export function ligarResultadosDasComuns(bus: Barramento<EventosDaSimulacao>, d: DiretorVfx, pos: (id: string) => P | null,
  buscar: (id: string) => Habilidade | undefined, comum: (id: string) => boolean): void {
  bus.on('armadilhaDisparou', ev => {
    if (ev.protegido || ev.habilidadeId !== 'armadilha_fogo') return;
    const p = pos(ev.alvoId);
    if (p) ondaDeChoque(d.cena(), p, 0xe5964a, 1.5, 320);
  });
  bus.on('efeitoAplicado', ev => {
    const id = ev.habilidadeId;
    if (!id || !comum(id) || ehPosturaElemental(id)) return;
    if (id === 'postura_trevas' && ev.tipo === 'fantasma') return;
    const h = buscar(id), p = pos(ev.alvoId);
    if (!h || !p) return;
    const n = nucleoDe(id), cor = visualDe(h).cor;
    if (id === 'amarra_vento' && ev.tipo === 'sem_movimento') return; // Os anéis já acompanham os pés da presa.
    if (ev.tipo === 'escudo') { d.nucleo('escudo', { de: null, em: p, cor, raio: 0 }); return; }
    if (id === 'armadilha_raio' && ev.tipo === 'eletrizado') {
      const de = ev.saltoDeId && pos(ev.saltoDeId);
      if (de) saltoDoLivro(d.cena(), 'raio', de, p, 0xf5d973);
      else brotar(d.cena(), p, 'arco', 0xf5d973, .6, 190);
      return;
    }
    if (id === 'campo_fogo' && ev.tipo === 'exposto') brotar(d.cena(), p, 'brasa', 0xe79151, .48, 260);
    const textura = TRACOS[ev.tipo];
    if (!textura || !['amarra', 'prisao', 'maldicao', 'marca', 'grito', 'postura', 'escudo', 'cura'].includes(n)) return;
    if (n === 'marca' && id === 'marca_raio' && ev.tipo === 'exposto') return;
    if (n === 'marca') d.nucleo('marca', { de: null, em: p, cor, raio: 0 });
    brotar(d.cena(), p, textura, cor, .55, 290, true);
  });
  bus.on('efeitoResultado', ev => {
    const id = ev.habilidadeId, p = pos(ev.alvoId);
    if (!id || !p || !comum(id)) return;
    if (ev.cura > 0) d.nucleo('cura', { de: null, em: p, cor: COR_VIDA, raio: 0 });
    if (ev.mana > 0) brotar(d.cena(), p, 'runa2', COR_MANA, .65, 320, true);
    if (ev.dano > 0 && id === 'marca_fogo') clarao(d.cena(), p, 0xff993f, 1.2, 220);
  });
  bus.on('deslocado', ev => {
    const id = ev.habilidadeId;
    if (!id || !comum(id) || ev.id !== ev.origemId) return;
    const n = nucleoDe(id), h = buscar(id);
    if (!h || (n !== 'recuo' && n !== 'investida')) return;
    const de = { x: ev.deX, y: ev.deY }, em = { x: ev.paraX, y: ev.paraY }, cor = visualDe(h).cor;
    if (n === 'recuo') {
      const textura = id === 'recuo_fisico' ? 'fumaca1' : id === 'recuo_gelo' ? 'geada' : 'alma';
      tween(d.cena(), { textura, de, s: [.75, 1], a: [.8, 0], noChao: id === 'recuo_gelo', cor, ms: 400 });
      if (id === 'recuo_gelo') {
        for (const t of [.25, .55, .8]) tween(d.cena(), { textura: 'geada', de: { x: de.x+(em.x-de.x)*t, y: de.y+(em.y-de.y)*t }, s: [.3,.13], a:[.72,0], cor, noChao:true, ms:240 });
      }
    } else {
      d.nucleo(n, { de, em, cor, raio: 0 });
      if (id === 'investida_fogo' || id === 'investida_terra') {
        const passos = Math.max(Math.abs(em.x-de.x), Math.abs(em.y-de.y));
        for (let i = 1; i <= passos; i++) {
          const p = { x: de.x + (em.x-de.x)*i/passos, y: de.y + (em.y-de.y)*i/passos };
          tween(d.cena(), { textura: id === 'investida_fogo' ? 'chama0' : 'rachadura', de: p, s: [.55, .2], a: [.75, 0], cor, ms: 260, noChao: true });
        }
      }
    }
  });
  bus.on('invocou', ev => {
    const id = ev.habilidadeId;
    if (!id?.startsWith('invocar_') || !comum(id)) return;
    const h = buscar(id), p = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : pos(ev.id);
    if (h && p) d.nucleo('invocar', { de: null, em: p, cor: visualDe(h).cor, raio: 0 });
  });
  bus.on('eloDeForma', ev => {
    const h = ev.habilidadeId && buscar(ev.habilidadeId);
    if (!h || !ev.consumidas) return;
    const vistos = new Set<string>();
    for (const p of ev.consumidas) {
      const k = `${p.x},${p.y}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      const textura = h.elemento === 'fogo' ? 'brasa' : h.elemento === 'trevas' ? 'alma' : 'estilhaco';
      brotar(d.cena(), p, textura, visualDe(h).cor, .7, 280);
    }
  });
}
