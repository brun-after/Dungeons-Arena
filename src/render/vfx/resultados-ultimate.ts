import type { EstadoJogo } from '../../core/estado';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import { arcoDeGolpe, cair, circuloNoChao, cupula, feixe, ondaDeChoque, tween } from './blocos';
import type { CenaVfx, P } from './cena';
import type { DiretorVfx } from './diretor';

const VEICULOS_COM_GESTO = new Set([
  'etapa_glifos_arcanos', 'etapa_onda_de_laminas', 'etapa_grito_de_guerra',
  'etapa_parede_de_escudos', 'etapa_saraivada', 'etapa_unguento_do_cacador',
  'etapa_cerca_de_armadilhas',
]);

export function impactoDoVeiculo(id: string): boolean {
  return VEICULOS_COM_GESTO.has(id);
}

export function amparoDaUltimate(id: string): boolean {
  return id === 'ult_bastiao' || id === 'ult_renascer';
}

/** O contorno sai das células resolvidas, inclusive quando a sala corta a forma. */
function glifosDaArea(c: CenaVfx, celulas: readonly P[]): void {
  const chave = (x: number, y: number) => `${x},${y}`;
  const area = new Set(celulas.map(p => chave(p.x, p.y)));
  const bordas: { a: P; b: P }[] = [];
  for (const p of celulas) {
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
      if (area.has(chave(p.x + dx, p.y + dy))) continue;
      const meio = { x: p.x + dx / 2, y: p.y + dy / 2 };
      bordas.push({ a: { x: meio.x - dy / 2, y: meio.y + dx / 2 }, b: { x: meio.x + dy / 2, y: meio.y - dx / 2 } });
    }
  }
  c.tocar({ ms: 510, desenhar(t, _ms, pincel) {
    const alpha = (1 - t) * .8;
    for (const { a, b } of bordas) pincel.esticar('feixe', c.chao(a), c.chao(b), 3, { cor: 0xd8b6ff, aditivo: true, alpha });
    for (const cel of celulas) {
      if ((cel.x + cel.y) % 2) continue;
      const q = c.chao(cel);
      pincel.desenhar('runa2', q.x, q.y, { sx: .34, sy: c.iso ? .2 : .34, cor: 0xceadff, alpha, aditivo: true });
    }
  } });
}

function desenharVeiculo(c: CenaVfx, id: string, origem: P, celulas: readonly P[]): void {
  if (id === 'etapa_glifos_arcanos') {
    glifosDaArea(c, celulas);
  } else if (id === 'etapa_saraivada') {
    // Amostras da área vazia desenham a chuva; o acerto marca a flecha que realmente feriu.
    const passo = Math.max(1, Math.ceil(celulas.length / 12));
    celulas.forEach((cel, i) => {
      if (i % passo) return;
      cair(c, cel, 'flecha', 0xe4d1ad, { altura: 47, inclinacao: .27, ms: 140 + i % 4 * 15, tamanho: .69 });
    });
  } else if (id === 'etapa_onda_de_laminas') {
    const destinos = new Map<number, P>();
    for (const cel of celulas) {
      const dx = cel.x - origem.x, dy = cel.y - origem.y;
      if (!dx && !dy) continue;
      const rumo = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      const ant = destinos.get(rumo);
      if (!ant || Math.hypot(dx, dy) > Math.hypot(ant.x - origem.x, ant.y - origem.y)) destinos.set(rumo, cel);
    }
    for (const cel of destinos.values()) {
      const de = c.chao(origem), ate = c.chao(cel);
      const angulo = Math.atan2(ate.y - de.y, ate.x - de.x) + Math.PI / 2;
      tween(c, { textura: 'lamina', de: origem, para: cel, noChao: true, s: [.35, .79], a: [1, .12], rot: [angulo, angulo + .15], cor: 0xe1e8f1, ms: 285 });
    }
  } else if (id === 'etapa_grito_de_guerra') {
    c.tocar({ ms: 390, desenhar(t, _ms, pincel) {
      const q = c.tela(origem);
      for (const lado of [-1, 1]) {
        const raio = .35 + t * 1.3;
        pincel.desenhar('onda_som', q.x + lado * t * 14, q.y - 15, { sx: raio * lado, sy: raio, cor: 0xffbc6b, alpha: 1 - t, aditivo: true });
      }
    } });
  }
}

function noBeneficiario(c: CenaVfx, id: string, onde: () => P | null, ms: number): void {
  c.tocar({ ms, desenhar(t, decorrido, pincel) {
    const p = onde();
    if (!p) return;
    const q = c.chao(p);
    const alpha = Math.min(1, (1 - t) * 9);
    for (const lado of [-1, 1]) {
      if (id === 'etapa_parede_de_escudos') {
        const x = q.x + lado * 10, y = q.y - 10;
        const placa = { sx: .31, sy: .57, rot: lado * .2, alpha };
        pincel.desenhar('cristal', x, y, { ...placa, cor: 0x637687 });
        pincel.desenhar('hexagono', x, y, { ...placa, cor: 0xe4c483 });
        pincel.esticar('feixe', { x: x - lado * 2, y: y - 6 }, { x: x + lado * 2, y: y + 5 }, 2, { cor: 0xffedb4, alpha });
      } else if (id === 'etapa_cerca_de_armadilhas') {
        pincel.desenhar('gancho', q.x + lado * 8, q.y - 7, { sx: lado * .53, sy: .55, rot: lado * .3, cor: 0xe9d5a6, alpha });
        pincel.desenhar('espinho', q.x + lado * 7, q.y - 10, { sx: .21, sy: .35, rot: -lado * .28, cor: 0xffedc3, alpha });
        pincel.desenhar('elo', q.x + lado * 3, q.y - 2, { sx: .26, sy: .23, cor: 0xe4d4b6, alpha });
      } else {
        const passo = (decorrido % 520) / 520;
        const erva = id === 'etapa_unguento_do_cacador';
        pincel.desenhar(erva ? 'folha' : 'faisca', q.x + lado * (5 + passo * 4), q.y - 3 - passo * 5,
          { sx: (erva ? .27 : .13) * lado, sy: .25, rot: lado * .6, cor: erva ? 0x90d77d : 0xfaca76, alpha: alpha * (1 - passo) });
      }
    }
  } });
}

/** As etapas usam as células da simulação. Os sinais de cura, prisão e retorno dependem do destinatário do evento. */
export function ligarResultadosDeUltimate(bus: Barramento<EventosDaSimulacao>, diretor: DiretorVfx, pos: (id: string) => P | null,
  estado: () => EstadoJogo, habilidadeDaAcao: (id: number) => string | undefined): void {
  const amparar = (p: P) => { diretor.gesto((c) => {
    tween(c, { textura: 'runa1', de: p, para: { x: p.x, y: p.y - 0.45 }, s: [0.3, 0.72], a: [1, 0], cor: 0x83ecc2, aditivo: true, ms: 350 });
  }, { de: null, em: p, cor: 0x83ecc2 }); };
  bus.on('efeitoResultado', ev => {
    if (ev.cura <= 0 || !['ult_sangria', 'ult_santuario', 'ult_peregrino'].includes(ev.habilidadeId ?? '')) return;
    const p = pos(ev.alvoId);
    if (!p) return;
    if (ev.habilidadeId === 'ult_sangria' && ev.presaDoDreno) {
      const presa = pos(ev.presaDoDreno);
      if (presa) diretor.gesto(c => {
        for (const atrasoMs of [0, 72, 144]) tween(c, { textura: 'gota_viva', de: presa, para: p, s: [.42, .23], a: [1, .8], subir: -16, cor: 0xe75462, ms: 330, atrasoMs });
      }, { de: presa, em: p, cor: 0xe75462 });
    } else amparar(p);
  });
  bus.on('impacto', ev => {
    const p = pos(ev.alvoId);
    if (!p) return;
    if (impactoDoVeiculo(ev.habilidadeId) && !ev.falha && !ev.imune) {
      const id = ev.habilidadeId;
      if (id === 'etapa_saraivada' && ev.dano > 0) {
        diretor.gesto(c => { cair(c, p, 'flecha', 0xf2ddaf, { altura: 19, inclinacao: .27, ms: 98, tamanho: .87 }); }, { de: null, em: p, cor: 0xf2ddaf });
      } else if (ev.cura > 0 && (id === 'etapa_grito_de_guerra' || id === 'etapa_unguento_do_cacador')) {
        const erva = id === 'etapa_unguento_do_cacador';
        diretor.gesto(c => {
          for (const lado of [-1, 1]) tween(c, { textura: erva ? 'gota_viva' : 'cintilar', de: { x: p.x + lado * .22, y: p.y }, subir: -16, s: [.41, .25], a: [1, 0], cor: erva ? 0x93df86 : 0xffca77, ms: 330 });
        }, { de: null, em: p, cor: erva ? 0x93df86 : 0xffca77 });
      }
      return;
    }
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
    const id = ev.habilidadeId;
    if (impactoDoVeiculo(id)) {
      const aplica = (id === 'etapa_parede_de_escudos' && ev.tipo === 'escudo')
        || (id === 'etapa_cerca_de_armadilhas' && ev.tipo === 'enraizado')
        || (['etapa_grito_de_guerra', 'etapa_unguento_do_cacador'].includes(id) && ev.tipo === 'acelerado');
      const p = pos(ev.alvoId);
      if (aplica && p) diretor.gesto(c => { noBeneficiario(c, id, () => {
        const st = estado();
        const ativo = st.entidades.find(e => e.id === ev.alvoId)?.efeitos.some(f => f.tipo === ev.tipo && f.ateTick > st.tick);
        return ativo ? pos(ev.alvoId) : null;
      }, (ev.ateTick - ev.tick) * DT_MS); }, { de: null, em: p, cor: 0xe2c998 });
      return;
    }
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
    } else if (ev.tipo === 'escudo' && (id === 'ult_bastiao' || id === 'ult_bastiao_1')) {
      diretor.gesto(c => {
        for (const lado of [-1, 1]) tween(c, { textura: 'hexagono', de: {x:p.x + lado*.32,y:p.y}, s:[.38,.58], a:[.85,0], subir:-12, cor:0xa7bdca, ms:420 });
      }, {de:null, em:p, cor:0xa7bdca});
    } else if (ev.tipo === 'escudo' && ['ult_avanco_blindado', 'ult_muralha_viva'].includes(ev.habilidadeId)) {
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
    if (p) diretor.gesto(c => {
      c.tocar({ms: 560, desenhar(t, _ms, pincel) {
        const base = c.tela(p);
        const alpha = Math.sin(Math.PI * t) * .8;
        const ponta = {x:base.x, y:base.y-65};
        pincel.esticar('feixe', ponta, {x:base.x,y:base.y-5}, 4, { cor:0xe7c885, alpha });
        pincel.desenhar('pena', ponta.x, ponta.y + t * 38, { sx:.47, cor:0xffdfa2, alpha });
      }});
    }, { de: null, em: p, cor: 0xfff4bd });
  });
  bus.on('armadilhaDisparou', ev => {
    if (ev.habilidadeId !== 'ult_armadilha_viva' || ev.protegido) return;
    const p = ev.x !== undefined && ev.y !== undefined ? { x: ev.x, y: ev.y } : pos(ev.alvoId);
    if (p) diretor.gesto(c => {
      c.tocar({ ms: 440, desenhar(t, _ms, pincel) {
        const q = c.chao(p);
        const fechar = Math.min(1, t * 4);
        const alpha = Math.min(1, (1 - t) * 5);
        for (const lado of [-1, 1]) {
          const x = q.x + lado * (14 - fechar * 7);
          const y = q.y - 3 - fechar * 3;
          pincel.desenhar('gancho', x, y, { sx: lado * .60, sy: .56, rot: lado * (.55 - fechar * .45), cor: 0xb79a68, alpha });
          pincel.desenhar('espinho', x - lado * 2, y - 5, { sx: .23, sy: .37, rot: -lado * .27, cor: 0xf0d49a, alpha });
          pincel.desenhar('elo', q.x + lado * 6, q.y - 1, { sx: .30, sy: .20, cor: 0xc2a56c, alpha });
        }
      } });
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
    if (impactoDoVeiculo(ev.habilidadeId)) {
      diretor.gesto(c => { desenharVeiculo(c, ev.habilidadeId, p, ev.celulas); }, { de: null, em: p, cor: 0xf0dfa4 });
    } else if (ev.habilidadeId === 'fusao_borda') {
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
