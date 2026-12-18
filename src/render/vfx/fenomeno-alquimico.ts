import { MATERIA } from './grimorio/formas';
import { ficha, resolver } from './grimorio/cena';
// Uma silhueta por reação, construída sobre a figura que acabou de atingir o chão.
import type { Habilidade } from '../../combat/habilidades';
import { celulasDoFenomeno } from '../../combat/fusao/figura';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { brotar, cair, clarao, clarear, feixe, ondaDeChoque, orbitar, tween } from './blocos';
import type { CenaVfx, P } from './cena';
import { COR_DA_RUNA } from './manifestacao-runa';
import { raridadeNaArea } from './manifestacao-raridade';
import { ligaDe } from './ligas';
import { desenharDoacao } from './doacoes-na-tela';


export function corDoFenomeno(h: Habilidade): number {
  const el = h.elemento ?? 'fisico';
  const outra = h.elementosFusao?.find(e => e !== el && e !== 'fisico');
  return (outra && ligaDe(el, outra, el)?.cor) || COR_DA_RUNA[el];
}

export function desenharFenomeno(c: CenaVfx, h: Habilidade, ev: EventosDaSimulacao['pulsoAlquimico']): void {
  const f = h.fenomeno;
  if (!f) return;
  const centro: P = { x: ev.x, y: ev.y };
  const de = { x: ev.deX, y: ev.deY };
  const cor = corDoFenomeno(h);
  const forma = ficha(h);
  const doador = h.elementosFusao?.find(e => e !== h.elemento);
  resolver(c, doador ? { ...forma, textura: MATERIA[doador] } : forma, de, centro, doador ? COR_DA_RUNA[doador] : cor, ev.raio);
  const el = h.elemento ?? 'fisico';
  const materia = MATERIA[el];
  const raio = ev.raio + 0.45;
  const pontos = celulasDoFenomeno({ ...h, raioArea: ev.raio }, ev.figura, de, centro);
  if (h.raridadeFusao) raridadeNaArea(c, h.raridadeFusao, {
    chave: ev.chave, atorId: ev.fonteId, origem: de, mira: centro, centro, celulas: pontos, cor, escala: 1, tipoArea: ev.figura, raio: ev.raio,
  });
  switch (f.operacao) {
    case 'prisma': brotar(c, centro, 'gelo', 0xaeedff, 1.6, 420, true); break;
    case 'enxerto':
      brotar(c, centro, 'espinho', cor, 1.1, 300);
      tween(c, { textura: 'gota_viva', de: centro, para: de, s: [0.6, 0.24], cor, ms: 280 });
      break;
    case 'moinho': orbitar(c, () => centro, 'gelo', cor, { n: c.reduzido ? 2 : 5, raio, ms: 320, voltas: 0.6, tangente: true }); break;
    case 'sutura':
      tween(c, { textura: ev.raio === 0 ? 'alma' : 'lamina', de, para: centro, s: [0.7, 0.35], cor: ev.raio === 0 ? 0xffdf8a : cor, ms: 180 });
      break;
    case 'bastiao': brotar(c, centro, 'rocha', cor, 1.3, 260); break;
    case 'quarentena': brotar(c, centro, 'fumaca1', cor, 1.6, 350); break;
  }
  // Marco 59 (06/12/2026, D-214): o que o doador deu (a peça vestida, o caminho, o que volta).
  desenharDoacao(c, f, de, centro, cor, materia, ev.figura === f.figuras[0]);
  if (f.traco === 'queda') cair(c, centro, materia, cor, { altura: 48, ms: 140 });
  if (h.entrega?.origem === 'circulos_atras') {
    for (const lado of [-1, 1]) feixe(c, { x: de.x + lado * 0.5, y: de.y - 0.5 }, centro, cor, 0.5, 190);
  }
  switch (ev.figura) {
    case 'trilho': feixe(c, de, centro, cor, 0.85, 220); break;
    case 'aro': orbitar(c, () => centro, materia, cor, { n: c.reduzido ? 4 : 8, raio, ms: 290, voltas: 0.45, tangente: true }); break;
    case 'disco': ondaDeChoque(c, centro, cor, raio, 280); break;
    case 'miolo': brotar(c, centro, f.ancora === 'caça' ? 'garra' : materia, cor, 1.2, 240, true); break;
    default: {
      const pontas = pontos.filter(p => Math.max(Math.abs(p.x - centro.x), Math.abs(p.y - centro.y)) === ev.raio);
      for (const ponta of pontas) feixe(c, centro, ponta, cor, 0.6, 200);
    }
  }
  if (f.ancora === 'travessia') clarao(c, centro, clarear(cor, 0.3), 1.4, 170);
  if (c.reduzido) return;
  // A matéria sai de dentro da figura. Um segundo ingrediente tinge as lascas, inclusive no trio.
  const elementos = h.elementosFusao ?? [el];
  const passo = Math.max(1, Math.ceil(pontos.length / 8));
  for (let i = 0; i < pontos.length; i += passo) {
    const p = pontos[i];
    if (!p) continue;
    const ingrediente = elementos[Math.floor(i / passo) % elementos.length] ?? el;
    tween(c, { textura: MATERIA[ingrediente], de: p, subir: -9, s: [0.4, 0.1], a: [0.85, 0], cor: COR_DA_RUNA[ingrediente], aditivo: true, ms: 210 });
  }
}
