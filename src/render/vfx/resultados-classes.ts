import { RESPINGO_DA_FERA } from '../../combat/druida/respingo';
import type { BuscaHabilidade } from '../../combat/habilidades';
import type { EstadoJogo } from '../../core/estado';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import { arcoDeGolpe, brotar, ondaDeChoque, tween } from './blocos';
import type { CenaVfx, P } from './cena';
import type { DiretorVfx } from './diretor';
import { assinaturaDe } from './resolver';

const ESTADOS_DAS_CLASSES = new Set(['comando_sepulcral', 'mortalha_funebre', 'desafio', 'flecha_explosiva', 'marca_do_cacador']);
const FASES_DE_CLASSE = new Set(['brado_onda', 'brado_onda_frenesi', 'contragolpe_arco', 'contragolpe_giro', 'piscar_eco', 'anel_de_chamas_pulso']);
export const chegadaDeClasse = (id: string) => id === 'sobrecarga_arcana' || id === 'chuva_de_flechas';

export const areaArqueira = (id: string) => id === 'flecha_explosiva' || id === 'tiro_em_leque';
export const impactoDeArqueiro = (id: string) => areaArqueira(id) || id === 'chuva_de_flechas' || id === 'flecha_perfurante' || id === 'flecha_herdeira' || id === 'olho_de_aguia';

function flechasDaArea(c: CenaVfx, origem: P, mira: P, celulas: readonly P[], leque: boolean): void {
  let destinos = [mira];
  if (leque) {
    const borda = new Map<number, P>();
    for (const p of celulas) {
      const dx = p.x - origem.x, dy = p.y - origem.y;
      if (!dx && !dy) continue;
      const angulo = Math.round(Math.atan2(dy, dx) * 10);
      const anterior = borda.get(angulo);
      if (!anterior || Math.hypot(dx, dy) > Math.hypot(anterior.x - origem.x, anterior.y - origem.y)) borda.set(angulo, p);
    }
    destinos = [...borda.values()];
  }
  c.tocar({ ms: 230, desenhar(t, _ms, pincel) {
    const de = c.tela(origem);
    for (const p of destinos) {
      const ate = c.tela(p), dx = ate.x - de.x, dy = ate.y - de.y;
      const k = Math.min(1, t * 1.6);
      pincel.desenhar('flecha', de.x + dx * k, de.y + dy * k, { rot: Math.atan2(dy, dx) + Math.PI / 2, sx: .88, cor: leque ? 0xe9d29f : 0xd6e1e4, alpha: Math.min(1, (1 - t) * 4) });
    }
  } });
}

export function ligarResultadosDeClasse(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, diretor: DiretorVfx, habilidades: BuscaHabilidade, pos: (id: string) => P | null): void {
  const entidade = (id: string) => estado().entidades.find(e => e.id === id);
  const acaoAtual = (id: string, acaoId: number) => entidade(id)?.acao?.acaoId === acaoId;
  bus.on('acaoIniciada', ev => {
    const duracao = (ev.lancamentoTick - ev.tick) * DT_MS;
    if (duracao <= 0 || (!ev.preparaOrbital && ev.habilidadeId !== 'nova_glacial')) return;
    const c = diretor.cena();
    c.tocar({ ms: duracao, desenhar: (t, _ms, pincel) => {
      if (!acaoAtual(ev.atorId, ev.acaoId)) return false;
      if (ev.preparaOrbital) {
        const p = pos(ev.atorId);
        if (!p) return false;
        const q = c.tela(p);
        for (let i = 0; i < 3; i++) {
          const ang = (t + i / 3) * Math.PI * 2;
          pincel.desenhar('cintilar', q.x + 11 * Math.cos(ang), q.y - 12 + 5 * Math.sin(ang), { sx: 0.29, cor: 0xb8ddff });
        }
      } else {
        const q = c.chao({ x: ev.alvoX, y: ev.alvoY });
        pincel.desenhar('circulo_runico', q.x, q.y, { sx: 2, sy: c.iso ? 1 : 2, alpha: 0.4 + 0.5 * t, cor: 0x9accdf });
      }
      return true;
    } });
  });
  bus.on('variacaoDeArma', ev => {
    const c = diretor.cena();
    if (ev.variacao === 'giro') {
      // Só o terceiro uso varre as costas. O gume permanece ligado à empunhadura do portador.
      c.tocar({ ms: 350, desenhar(t, _ms, pincel) {
        const centro = c.tela(pos(ev.fonteId) ?? ev);
        const ponto = (a: number, raio: number) => ({ x: centro.x + Math.cos(a) * raio, y: centro.y + Math.sin(a) * raio * (c.iso ? .51 : 1) });
        const a = -.9 + t * Math.PI * 2;
        const ponta = ponto(a, 35), punho = ponto(a, 7);
        const alpha = Math.min(1, (1-t)*7);
        pincel.esticar('feixe', punho, ponta, 5, { cor: 0xbdc9be, alpha });
        pincel.desenhar('lamina', ponta.x, ponta.y, { rot: Math.atan2(ponta.y-punho.y,ponta.x-punho.x)+Math.PI/2, sx: .57, cor: 0xf4ecda, alpha });
        const cauda = Math.min(t * Math.PI * 2, 2.5);
        for (let i = 0; i < 8; i++) {
          const anterior = ponto(a-cauda*(i+1)/8, 35), atual = ponto(a-cauda*i/8, 35);
          pincel.esticar('feixe', anterior, atual, 4, { cor: 0xbdcec9, alpha: alpha*(1-i/9) });
        }
      } });
    } else {
      tween(c, { textura: 'lamina', de: ev, s: [0.6, 0.95], rot: [0.8, -0.35], cor: 0xebdfbc, ms: 140 });
    }
  });
  bus.on('impacto', ev => {
    if (ev.dano <= 0 || ev.imune || ev.falha) return;
    const ateTick = entidade(ev.alvoId)?.armas?.ripostaAteTick;
    if (!ateTick || ateTick <= ev.tick) return;
    const c = diretor.cena();
    c.tocar({ ms: (ateTick - ev.tick) * DT_MS, desenhar: (t, _ms, pincel) => {
      const a = entidade(ev.alvoId);
      const p = pos(ev.alvoId);
      if (!p || a?.armas?.ripostaAteTick !== ateTick || estado().tick >= ateTick) return false;
      const q = c.tela(p);
      pincel.desenhar('lamina', q.x + 8, q.y - 6, { rot: -0.8 + Math.min(1, t * 7) * 0.5, sx: 0.55, cor: 0xcfc7ab });
      return true;
    } });
  });
  bus.on('faseLancada', ev => {
    if (areaArqueira(ev.habilidadeId)) {
      const c = diretor.cena();
      flechasDaArea(c, ev.origem, ev.mira, ev.celulas, ev.habilidadeId === 'tiro_em_leque');
      if (ev.habilidadeId === 'flecha_explosiva') ondaDeChoque(c, ev.mira, 0x9fb8bf, .82, 260, 'onda_som');
      return;
    }
    if (!chegadaDeClasse(ev.habilidadeId) && !FASES_DE_CLASSE.has(ev.habilidadeId)) return;
    const h = habilidades(ev.chave);
    if (!h || !ev.celulas.length) return;
    const cor = parseInt(h.visual?.cor?.slice(1) ?? 'd8c7ac', 16);
    const centro = h.tipoArea === 'ao_redor' ? ev.origem : ev.mira;
    diretor.area(assinaturaDe(h), { chave: ev.chave, atorId: ev.fonteId, origem: ev.origem, mira: ev.mira, centro, celulas: ev.celulas,
      cor, tipoArea: h.tipoArea, raio: h.raioArea, escala: 1 }, h.visual?.variante);
  });
  bus.on('projetilLancado', ev => {
    if (ev.habilidadeId !== 'salto_esmagador') return;
    const p = pos(ev.donoId);
    if (p) ondaDeChoque(diretor.cena(), p, 0xbaa58d, 0.72, 160, 'choque', false);
  });
  bus.on('projetilFim', ev => {
    if (!ev.interceptadoPor || ev.defesa !== 'mortalha_funebre') return;
    const p = pos(ev.interceptadoPor);
    if (p) tween(diretor.cena(), { textura: 'fumaca2', de: p, s: [1, 0.12], rot: [-0.6, 1], cor: 0x846199, ms: 200 });
  });
  bus.on('efeitoResultado', ev => {
    const p = pos(ev.alvoId);
    // 25/12/2026 (D-247): a garra da quimera segue do primeiro alvo para quem está encostado nele.
    if (p && ev.habilidadeId === RESPINGO_DA_FERA) arcoDeGolpe(diretor.cena(), ev.de ?? pos(ev.origemId), p, 0xc9d9a8, 0.7, 1, 160);
    if (!p || (!ev.executou && ev.habilidadeId !== 'basico_sanguineo')) return;
    const c = diretor.cena();
    if (ev.executou) {
      arcoDeGolpe(c, pos(ev.origemId), p, 0xc43e3e, 1.6, -1, 190);
    } else if (ev.habilidadeId === 'basico_sanguineo' && ev.de && ev.cura > 0) {
      tween(c, { textura: 'gota_viva', de: ev.de, para: p, s: [0.4, 0.2], cor: 0xc04651, ms: 260 });
    }
  });
  bus.on('invocou', ev => {
    const p = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : pos(ev.id);
    if (!p) return;
    if (ev.habilidadeId === 'levante_profano') brotar(diretor.cena(), p, 'mao_ossea', 0xc6bba2, 0.8, 290);
  });
  bus.on('efeitoAplicado', ev => {
    const h = ev.habilidadeId;
    const p = pos(ev.alvoId);
    if (h === 'olho_de_aguia' && p && ev.tipo === 'critico_garantido' && ev.ateTick > ev.tick) {
      const c = diretor.cena();
      c.tocar({ ms: (ev.ateTick - ev.tick) * DT_MS, desenhar: (_t, _ms, pincel) => {
        const lugar = pos(ev.alvoId), e = entidade(ev.alvoId);
        if (!lugar || !e || e.morto || !e.efeitos.some(f => f.tipo === ev.tipo && f.ateTick > estado().tick)) return false;
        const cabeca = c.tela(c.ondeEsta(e.id) ?? lugar);
        pincel.desenhar('olho', cabeca.x, cabeca.y - 27, { sx: .56, sy: .36, cor: 0xffdc81, alpha: .9 });
        return true;
      } });
      return;
    }
    if (!p || !h || !ESTADOS_DAS_CLASSES.has(h)) return;
    const c = diretor.cena();
    if (h === 'comando_sepulcral' && ev.tipo === 'bonus_dano' && entidade(ev.alvoId)?.invocacao) brotar(c, p, 'olho', 0xab95d3, 0.58, 250);
    if (h === 'mortalha_funebre' && ev.tipo === 'envenenado') brotar(c, p, 'gota_viva', 0x9bbe64, 0.53, 240);
    if (h === 'desafio' && ev.tipo === 'desafiado' && (entidade(ev.alvoId)?.hp ?? 0) > 0) brotar(c, p, 'mira_alvo', 0xcb6554, 0.8, 260);
    if (h === 'flecha_explosiva' && ev.tipo === 'silenciar') {
      for (const lado of [-1, 1]) tween(c, { textura: 'onda_som', de: p, para: { x: p.x + lado * 0.28, y: p.y }, rot: [lado * 0.8, lado * 1.25], s: [0.55, 0.2], cor: 0xc2ced0, ms: 180 });
    }
    const textura = h === 'marca_do_cacador' && ev.tipo === 'marca_cacador' ? 'mira_alvo'
      : h === 'flecha_explosiva' && ev.tipo === 'resfriado' ? 'geada' : undefined;
    if (!textura || ev.ateTick <= ev.tick) return;
    c.tocar({ ms: (ev.ateTick - ev.tick) * DT_MS, desenhar: (_t, _ms, pincel) => {
      const e = entidade(ev.alvoId);
      const lugar = pos(ev.alvoId);
      if (!lugar || !e || e.morto || !e.efeitos.some(f => f.tipo === ev.tipo && f.origemId === ev.origemId && f.ateTick === ev.ateTick && f.ateTick > estado().tick)) return false;
      const q = c.tela(c.ondeEsta(e.id) ?? lugar);
      pincel.desenhar(textura, q.x, q.y + (textura === 'geada' ? 6 : -6), { sx: 0.58, alpha: 0.63, cor: h === 'marca_do_cacador' ? 0xd9b864 : 0xabcfc8 });
      return true;
    } });
  });
}
