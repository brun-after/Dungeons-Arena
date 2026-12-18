import type { Habilidade } from '../../combat/habilidades';
import type { EstadoJogo } from '../../core/estado';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { armadilhaDoBestiario } from '../bestiario-chao';
import { visualDe } from '../visual-habilidade';
import { brotar, feixe, ondaDeChoque, tremido, tween } from './blocos';
import type { CenaVfx, P } from './cena';
import type { DiretorVfx } from './diretor';
import { em } from './emissoes';
import type { NomeTextura } from './pincel';
import { ASSINATURAS } from './assinaturas';
import { assinaturaDe } from './resolver';

/** Gesto curto da mão: o fio se estica, a lasca reflete e o selo de silêncio se contrai. */
export function prepararGestoDoBestiario(c: CenaVfx, id: string, origem: P): boolean {
  if (id !== 'fio_cortante' && id !== 'lasca_de_espelho' && id !== 'toque_silente' && id !== 'agulha_mental') return false;
  c.tocar({ ms: 145, desenhar(t, _ms, pincel) {
    const q = c.tela(origem), x = q.x + 10, y = q.y - 8;
    const alpha = (1 - t) * .9;
    if (id === 'fio_cortante') {
      pincel.esticar('feixe', {x:x-3,y:y+3}, {x:x+5+t*4,y:y-3}, 2.2, {cor:0xb7d8d4,alpha});
    } else if (id === 'lasca_de_espelho') {
      pincel.desenhar('estilhaco', x, y, {sx:.32, sy:.46, rot:.25+t*.7, cor:0xe0c9de, alpha});
    } else if (id === 'agulha_mental') {
      pincel.esticar('feixe', {x:x-4,y:y+5}, {x:x+5,y:y-5}, 2.5, {cor:0xd285cf,alpha});
    } else {
      pincel.desenhar('runa2', x, y, {sx:.39-t*.13, sy:.28, cor:0x9c8bb8, alpha});
    }
  }});
  return true;
}

/** O fungo explode no solo mesmo que ninguém esteja nele. Os cantos seguem o quadrado efetivo. */
export function esporosDoFungo(c: CenaVfx, centro: P, raio: number): void {
  const n = c.reduzido ? 8 : 16;
  for (let i = 0; i < n; i++) {
    const ang = (i + 0.5) * Math.PI * 2 / n;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const r = (raio + 0.42) / Math.max(Math.abs(dx), Math.abs(dy));
    tween(c, { textura: i % 2 ? 'bolha' : 'fumaca3', de: centro, para: { x: centro.x + dx*r, y: centro.y + dy*r },
      cor: i % 2 ? 0xd6be6c : 0xa4a265, s: [0.29, i % 2 ? 0.08 : 0.74], a: [0.93, 0], ms: 310 + (i%3)*44, subir: -6 });
  }
}

const reforcos: Readonly<Record<string, readonly [NomeTextura, number]>> = {
  invocar_lacaios: ['cinza', 0x766456], chamar_pedras: ['rocha', 0xac977c], chamar_enxame: ['asa', 0x7c9252],
  chamar_escultores: ['gelo', 0xc8eef2], erguer_estatua: ['gelo', 0xb5e5ef], leitura_feras_voltam: ['garra', 0xc6d2ab],
};

export function chegadaDoBestiario(id?: string): boolean {
  return id !== undefined && Object.hasOwn(reforcos, id);
}

export function faseDoBestiario(id: string): boolean {
  return id === 'inspirar_fornalha' || id === 'soprar_fornalha' || id === 'salto_do_duende' || id.startsWith('leitura_') ||
    id === 'combo_saraivada_central' || id === 'combo_missil_do_orbe' || id === 'combo_pulso_orbe';
}

function chegada(c: CenaVfx, id: string, emPos: P): void {
  const material = reforcos[id];
  if (!material) return;
  const [textura, cor] = material;
  if (id === 'erguer_estatua') {
    for (const dx of [-0.19,0,0.19]) brotar(c, { x: emPos.x + dx, y: emPos.y }, 'gelo', cor, dx === 0 ? 1.3 : 0.86, 470);
  } else if (id === 'leitura_feras_voltam') {
    for (const dx of [-0.14,0.14]) tween(c, { textura, de: { x: emPos.x+dx, y: emPos.y }, noChao: true, rot: [-0.4,-0.4], cor, s: [0.6,0.3], ms: 310 });
  } else if (id === 'chamar_enxame') {
    for (let i=0; i<4; i++) tween(c, { textura, de: { x: emPos.x + Math.cos(i*1.57)*0.5, y: emPos.y + Math.sin(i*1.57)*0.5 }, para: emPos, rot: [i,i+1.6], s: [0.33,0.18], cor, ms: 310 });
  } else {
    c.particulas.emitirLista([em({ textura, cor, quantidade: c.reduzido ? 4 : 8, vidaMs: [260,480], velocidade: [28,80], direcao: 'cima', gravidade: 150, giro: [-3,3], escala: [0.33,0.1], raio: 7 })], emPos.x, emPos.y, cor);
  }
}

export function ligarResultadosDoBestiario(bus: Barramento<EventosDaSimulacao>, diretor: DiretorVfx, estado: () => EstadoJogo,
  pos: (id: string) => P | null, habilidade: (chave: string) => Habilidade | undefined): void {
  bus.on('faseLancada', ev => {
    if (!faseDoBestiario(ev.habilidadeId)) return;
    const h = habilidade(ev.chave);
    if (!h || h.politicaImpacto !== 'area') return;
    const centro = h.tipoArea === 'ao_redor' ? ev.origem : ev.mira;
    const raio = h.tipoArea === 'ao_redor' || h.tipoArea === 'quadrado'
      ? ev.celulas.reduce((r, q) => Math.max(r, Math.abs(q.x-centro.x), Math.abs(q.y-centro.y)), 0) : h.raioArea;
    if (h.id === 'soprar_fornalha') {
      const c = diretor.cena();
      const borda = ev.celulas.filter(q => Math.max(Math.abs(q.x-centro.x), Math.abs(q.y-centro.y)) === raio);
      const passo = Math.max(1, Math.ceil(borda.length / (c.reduzido ? 4 : 8)));
      for (let i = 0; i < borda.length; i += passo) {
        const ponta = borda[i];
        if (ponta) tween(c, { textura: 'cinza', de: centro, para: ponta, cor: 0xcdc2ac, s: [0.17, 0.49], a: [1, 0.18], ms: 240 });
      }
    }
    const nome = assinaturaDe(h);
    diretor.naRuna(nome, h.runa, visualDe(h).cor, cor => {
      const area = { chave: ev.chave, atorId: ev.fonteId, origem: ev.origem, mira: ev.mira, centro, celulas: ev.celulas, cor, raio, escala: 1, tipoArea: h.tipoArea };
      if (diretor.ativo) diretor.area(nome, area, h.visual?.variante);
      else if (h.id === 'inspirar_fornalha' || h.id === 'salto_do_duende') ASSINATURAS[nome].naArea?.({ ...diretor.cena(), reduzido: true }, area);
    });
  });
  bus.on('obraSurgiu', ev => {
    if (ev.preset === 'estatua_de_gelo') chegada(diretor.cena(), 'erguer_estatua', ev);
    else brotar(diretor.cena(), ev, 'rocha', 0x9b8264, 1, 300);
  });
  bus.on('invocou', ev => {
    const id = ev.habilidadeId;
    if (!id || !chegadaDoBestiario(id)) return;
    const emPos = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : pos(ev.id);
    if (emPos) chegada(diretor.cena(), id, emPos);
  });
  bus.on('vidroRefletiu', ev => {
    const c = diretor.cena();
    const ponta = { x: ev.x + ev.dirX*0.32, y: ev.y + ev.dirY*0.32 };
    feixe(c, ev, ponta, 0xf2fff5, 0.45, 120);
    tween(c, { textura: 'estilhaco', de: ev, para: ponta, cor: 0xc8efdd, s: [0.55,0.09], ms: 110 });
  });
  bus.on('efeitoResultado', ev => {
    if (ev.tipo === 'consumir' && ev.habilidadeId === 'incinerar' && ev.dano > 0) {
      const alvo = pos(ev.alvoId);
      if (alvo) for (const lado of [-1, 1]) {
        const ponta = { x: alvo.x + lado * 0.32, y: alvo.y - 0.16 };
        tween(diretor.cena(), { textura: 'chama2', de: ponta, para: alvo, s: [0.62, 0.13], sy: [0.9, 0.35], cor: 0xff9938, a: [0.9, 0], ms: 360, subir: -14 });
      }
    }
    if (ev.cura > 0 && ev.presaDoDreno && (ev.habilidadeId === 'raio_vampirico' || ev.habilidadeId === 'cura_trevas')) {
      const presa = pos(ev.presaDoDreno), portador = pos(ev.alvoId);
      if (presa && portador) {
        for (let i = 0; i < 4; i++) tween(diretor.cena(), { textura: 'gota_viva', de: tremido(presa), para: portador, s: [0.4, 0.3], a: [1, 0.6], cor: 0xd83040, ms: 360, atrasoMs: 80 + i * 50, curva: t => t * t, subir: -24 });
      }
    }
    if (ev.cura <= 0 || !ev.presaDaSeiva) return;
    const de = pos(ev.presaDaSeiva), ate = pos(ev.alvoId);
    if (de && ate) for (const atrasoMs of [0,65,130])
      tween(diretor.cena(), { textura: 'gota_viva', de, para: ate, s: [0.43,0.17], cor: 0xb4d961, a: [1,0.3], ms: 225, atrasoMs });
  });
  bus.on('armadilhaArmada', ev => {
    if (ev.habilidadeId !== 'runa_do_medroso') return;
    const c = diretor.cena();
    tween(c, { textura: 'runa0', de: ev, noChao: true, cor: 0xe4dbc4, s: [0.18,0.7], a: [0.9,0], ms: 190 });
  });
  bus.on('armadilhaDisparou', ev => {
    if (!armadilhaDoBestiario(ev.habilidadeId) || ev.x === undefined || ev.y === undefined) return;
    const emPos = { x: ev.x, y: ev.y };
    const textura = ev.habilidadeId === 'armar_teia' ? 'teia' : 'circulo_runico';
    tween(diretor.cena(), { textura, de: emPos, s: ev.protegido ? [0.8,1.3] : [1.1,0.2], noChao: true, a: [0.85,0], cor: 0xe2d6ba, ms: 240 });
  });
  bus.on('anelDeGizFechado', ev => {
    const ate = pos(ev.alvoId);
    if (!ate) return;
    const c = diretor.cena();
    for (const de of ev.celulas) tween(c, { textura: 'runa0', de, para: ate, s: [0.35,0.15], cor: 0xe8debd, noChao: true, ms: 240 });
    ondaDeChoque(c, ate, 0xe8debd, 0.6, 200, 'circulo_runico');
  });
  bus.on('projetilLancado', ev => {
    if (ev.habilidadeId !== 'olho_do_obelisco') return;
    const atual = estado().projeteis.find(p => p.id === ev.projetilId);
    const de = atual ? pos(ev.donoId) ?? atual : pos(ev.donoId);
    if (de) tween(diretor.cena(), { textura: 'olho', de, cor: 0xe6d199, s: [0.8,0.75], sy: [0.8,0.06], ms: 185 });
  });
  bus.on('deslocado', ev => {
    const de = { x: ev.deX, y: ev.deY }, ate = { x: ev.paraX, y: ev.paraY };
    if (ev.habilidadeId === 'leitura_atrair' && ev.causa === 'puxao') {
      const c = diretor.cena();
      for (let i = 0; i < 5; i++) {
        const t = i / 5, elo = { x: de.x + (ate.x - de.x)*t, y: de.y + (ate.y - de.y)*t };
        tween(c, { textura: 'elo', de: elo, para: ate, cor: 0xe5c5a4, ms: 250, s: [0.44,0.18] });
      }
    }
    if ((ev.habilidadeId === 'salto_do_duende' || ev.habilidadeId === 'runa_do_medroso') && ev.causa === 'avanco') {
      const c = diretor.cena();
      const atrasoMs = diretor.deslizes.duracao('avanco', de, ate, ev.ms);
      c.tocar({ ms: atrasoMs + 240, desenhar(_t, ms, pincel) {
        if (ms < atrasoMs) return;
        const t = (ms-atrasoMs)/240, q = c.chao(ate), raio = 4 + 14*t;
        for (let i = 0; i < 8; i++) {
          const a = i*Math.PI/4, b = a+.55;
          const ponto = (ang: number) => ({x:q.x+raio*Math.cos(ang), y:q.y+raio*Math.sin(ang)*(c.iso?.52:1)});
          pincel.esticar('feixe', ponto(a), ponto(b), 3, { cor: 0xe39a62, alpha: 1-t });
        }
      } });
    }
  });
}
