import type { EstadoJogo } from '../../core/estado';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import { arcoDeGolpe, cair, circuloNoChao, cupula, feixe, ondaDeChoque, tween } from './blocos';
import type { P } from './cena';
import type { DiretorVfx } from './diretor';

/** As etapas usam as células da simulação. Os sinais de cura, prisão e retorno dependem do destinatário do evento. */
export function ligarResultadosDeUltimate(bus: Barramento<EventosDaSimulacao>, diretor: DiretorVfx, pos: (id: string) => P | null,
  estado: () => EstadoJogo, habilidadeDaAcao: (id: number) => string | undefined): void {
  const amparar = (p: P) => { diretor.gesto((c) => {
    tween(c, { textura: 'runa1', de: p, para: { x: p.x, y: p.y - 0.45 }, s: [0.3, 0.72], a: [1, 0], cor: 0x83ecc2, aditivo: true, ms: 350 });
  }, { de: null, em: p, cor: 0x83ecc2 }); };
  bus.on('efeitoResultado', ev => {
    if (ev.cura <= 0 || !['ult_sangria', 'ult_santuario', 'ult_peregrino'].includes(ev.habilidadeId ?? '')) return;
    const p = pos(ev.alvoId);
    if (p) amparar(p);
  });
  bus.on('impacto', ev => {
    const p = pos(ev.alvoId);
    if (!p) return;
    if (ev.cura > 0 && ['ult_santuario', 'ult_renascer', 'ult_guardioes', 'ult_peregrino'].includes(ev.habilidadeId)) amparar(p);
    if ((ev.absorvidoEscudo ?? 0) > 0 && estado().entidades.find(e => e.id === ev.alvoId)?.efeitos.some(f => f.tipo === 'guardar_absorvido' && f.ateTick > ev.tick)) {
      diretor.gesto(c => { cupula(c, () => pos(ev.alvoId), 0xe1dbad, 190, 0.6); }, { de: null, em: p, cor: 0xe1dbad });
    }
    if (!ev.falha && !ev.imune && ev.habilidadeId === 'ult_tempestade_de_passos_1') {
      diretor.gesto(c => { arcoDeGolpe(c, pos(ev.fonteId), p, 0xe4edff, 1); }, { de: null, em: p, cor: 0xe4edff });
    }
  });
  bus.on('efeitoAplicado', ev => {
    if (ev.ateTick <= ev.tick || !ev.habilidadeId) return;
    if (!ev.habilidadeId.startsWith('ult_') && ev.habilidadeId !== 'fusao_borda') return;
    const p = pos(ev.alvoId);
    if (!p) return;
    const ms = (ev.ateTick - ev.tick) * DT_MS;
    if (ev.habilidadeId === 'fusao_borda' && ev.tipo === 'enraizado') {
      diretor.gesto(c => {
        for (const lado of [-1, 1]) tween(c, { textura: 'elo', de: { x: p.x + lado * 0.5, y: p.y }, para: p, s: [0.62, 0.3], a: [1, 0.75], cor: 0xddb966, ms: 140 });
        circuloNoChao(c, () => pos(ev.alvoId), 'algema', 0xddb966, 0.8, ms, 0);
      }, { de: null, em: p, cor: 0xddb966 });
    } else if ((ev.tipo === 'enraizado' || ev.tipo === 'sem_movimento') && ['ult_carcere', 'ult_carcere_1', 'ult_carcereiros', 'ult_santuario', 'ult_execucao_presa'].includes(ev.habilidadeId)) {
      diretor.gesto(c => { circuloNoChao(c, () => pos(ev.alvoId), 'algema', 0xf0d8ac, 0.94, ms, 0); }, { de: null, em: p, cor: 0xf0d8ac });
    } else if (ev.tipo === 'escudo' && ['ult_avanco_blindado', 'ult_bastiao_1', 'ult_muralha_viva'].includes(ev.habilidadeId)) {
      diretor.gesto(c => { cupula(c, () => pos(ev.alvoId), 0xf7deb0, 450, 0.84); }, { de: null, em: p, cor: 0xf7deb0 });
    } else if (ev.habilidadeId === 'ult_exercito_em_furia' && ev.tipo === 'bonus_dano') {
      diretor.gesto(c => { tween(c, { textura: 'olho', de: { x: p.x, y: p.y - 0.5 }, s: [0.25, 0.65], a: [1, 0], cor: 0xff7759, aditivo: true, ms: 400 }); }, { de: null, em: p, cor: 0xff7759 });
    } else if (ev.habilidadeId === 'ult_inabalavel' && (ev.tipo === 'desafiado' || ev.tipo === 'imune_dano')) {
      const textura = ev.tipo === 'desafiado' ? 'olho' : 'hexagono';
      diretor.gesto(c => { circuloNoChao(c, () => pos(ev.alvoId), textura, 0xf0bd82, 0.8, ms, 0); }, { de: null, em: p, cor: 0xf0bd82 });
    }
  });
  bus.on('reviveu', ev => {
    if (ev.habilidadeId !== 'ult_renascer') return;
    const p = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : pos(ev.id);
    if (p) diretor.gesto(c => { feixe(c, { x: p.x, y: p.y - 3 }, p, 0xfff4bd, 1.6, 620); }, { de: null, em: p, cor: 0xfff4bd });
  });
  bus.on('armadilhaDisparou', ev => {
    if (ev.habilidadeId !== 'ult_armadilha_viva' || ev.protegido) return;
    const p = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : pos(ev.alvoId);
    if (p) diretor.gesto(c => {
      for (const lado of [-1, 1]) tween(c, { textura: 'espinho', de: { x: p.x + lado * 0.45, y: p.y }, para: p, s: [0.7, 0.55], a: [1, 0], cor: 0xe5bd78, ms: 160 });
    }, { de: null, em: p, cor: 0xe5bd78 });
  });
  bus.on('deslocado', ev => {
    if (ev.causa !== 'puxao' || ev.acaoId === undefined || habilidadeDaAcao(ev.acaoId) !== 'ult_carcereiros') return;
    const de = { x: ev.deX, y: ev.deY };
    const fonte = pos(ev.origemId);
    if (fonte) diretor.gesto(c => {
      feixe(c, de, fonte, 0xbfcbd6, 0.45, 240);
      tween(c, { textura: 'gancho', de, para: { x: ev.paraX, y: ev.paraY }, s: [0.75, 0.42], a: [1, 0], cor: 0xd6dfdf, ms: 240 });
    }, { de: null, em: de, cor: 0xbfcbd6 });
  });
  bus.on('faseLancada', ev => {
    const p = ev.origem;
    if (ev.habilidadeId === 'fusao_borda') {
      diretor.gesto(c => {
        for (const cel of ev.celulas) {
          tween(c, { textura: 'elo', de: cel, noChao: true, s: [0.12, 0.43], a: [0.65, 0], cor: 0xc9a24a, ms: 230 });
        }
      }, { de: null, em: ev.mira, cor: 0xc9a24a });
    } else if (ev.habilidadeId === 'ult_execucao_presa_1') {
      diretor.gesto(c => { cair(c, ev.mira, 'lamina', 0xf1e3c5, { altura: 2, ms: 130, tamanho: 1.6 }); }, { de: null, em: ev.mira, cor: 0xf1e3c5 });
    } else if (ev.habilidadeId === 'ult_contragolpe_1' && estado().entidades.find(e => e.id === ev.fonteId)?.efeitos.some(f => f.tipo === 'guardar_absorvido' && f.valor > 0 && f.ateTick > ev.tick)) {
      diretor.gesto(c => { ondaDeChoque(c, p, 0xe6d1aa, 2, 330); }, { de: null, em: p, cor: 0xe6d1aa });
    } else if (ev.habilidadeId === 'ult_aniquilacao_1') {
      diretor.gesto(c => { ondaDeChoque(c, ev.mira, 0xc695e4, 2, 380); }, { de: null, em: ev.mira, cor: 0xc695e4 });
    } else if (ev.habilidadeId.startsWith('etapa_')) {
      // O veículo da classe dispara neste ponto; o impacto de cada habilidade já mostra os destinatários.
      diretor.gesto(c => { circuloNoChao(c, () => p, 'circulo_runico', 0xe7cb91, 0.85, 230, 0.4); }, { de: null, em: p, cor: 0xe7cb91 });
    }
  });
}
