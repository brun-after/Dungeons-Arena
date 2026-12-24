// Marco 63 (23/12/2026, D-237): as gravuras do Artífice. A peça e a Obra-prima levam a própria runa no centro, em cima da
// figura do que fazem; os golpes, as técnicas de encaixe e os Núcleos levam a figura inteira, com a runa num selo de
// latão no canto. A runa é sempre a da peça, e a do encaixe, as duas metades na mesma porca.
import { PECAS, type Peca } from '../../combat/artifice/dados';
import { tracosDaTecnomagia } from '../../render/runas-tecnomagia';
import type { Motivo } from './matrizes';

/** A runa da gravura: no centro (a peça ou a Obra-prima) ou no selo do canto (o golpe). */
export interface RunaDaGravura { a: Peca; b?: Peca; selo?: true }

const DA_PECA: Readonly<Record<Peca, Motivo>> = {
  canhao: 'bomba', barreira: 'escudo', bobina: 'bobina', fole: 'nevoa', braco: 'punho', serra: 'chakram', lente: 'prisma',
};
const DA_OBRA: Readonly<Record<string, Motivo>> = {
  canhao_barreira: 'torre', canhao_bobina: 'orbe', canhao_fole: 'vulcao', canhao_braco: 'explosao', canhao_serra: 'teia',
  canhao_lente: ['feixe', 'sigilo'], barreira_bobina: 'prisao', barreira_fole: 'peito', barreira_braco: 'muro',
  barreira_serra: 'flor', barreira_lente: 'espelho', bobina_fole: 'rugido', bobina_braco: 'tempestade', bobina_serra: 'lua',
  bobina_lente: 'mascara', fole_braco: 'inferno', fole_serra: 'vortex', fole_lente: 'orbes', braco_serra: 'maca',
  braco_lente: 'espectro', serra_lente: 'estrelas',
};
/** O que cada golpe faz. Quem não está aqui usa a figura da peça que dá a runa dele. */
const DO_GOLPE: Readonly<Record<string, Motivo>> = {
  tec_canhao: ['bola', 'dardo', 'onda'], tec_fole: ['cura', 'reacao', 'nevoa'], tec_braco: 'punho', tec_braco_chao: ['punho', 'reacao', 'fenda'],
  tec_serra: ['chakram', 'anel'], tec_serra_ida: ['chakram', 'par'], tec_bastiao: ['bomba', 'dardo', 'escudo'], tec_canhao_ruido: ['bobina', 'reacao', 'onda'],
  tec_solda_cura: ['chama', 'reacao', 'cura'], tec_solda: ['chama', 'dardo', 'feixe'], tec_bate_estaca_onda: ['punho', 'dardo', 'fenda'],
  tec_bate_estaca: ['punho', 'dardo', 'explosao'], tec_lanca_serras: ['chakram', 'dardo', 'cortes'], tec_feixe: 'feixe', tec_domo: ['escudo', 'guarda', 'onda'],
  tec_abrigo: ['escudo', 'guarda', 'cura'], tec_ariete: ['punho', 'reacao', 'escudo'], tec_muro: ['muro', 'reacao', 'cortes'], tec_espelho: ['espelho', 'reacao', 'arpao'],
  tec_estabilizador: ['calice', 'reacao', 'onda'], tec_martelo: ['martelo', 'reacao', 'onda'], tec_serra_estatica: ['chakram', 'reacao', 'raio'],
  tec_farol: ['olho', 'reacao', 'sol'], tec_vapor: ['punho', 'reacao', 'nevoa'], tec_vapor_cura: ['nevoa', 'reacao', 'cura'], tec_vapor_cheio: ['punho', 'reacao', 'tornado'],
  tec_lente_vital: ['sol', 'reacao', 'cura'], tec_garra: ['garras', 'reacao', 'punho'], tec_punho_longo: ['punho', 'dardo', 'prisma'],
  tec_caleido_1: ['cacos', 'anel'], tec_caleido_2: ['cacos', 'reacao', 'prisma'], tec_caleido_3: ['chakram', 'reacao', 'cacos'],
  ob_canhao_barreira_a: ['bomba', 'anel'], ob_canhao_barreira_salva: ['bomba', 'anel'], ob_canhao_barreira_b: ['muro', 'reacao', 'onda'], ob_canhao_barreira_basico: ['bola', 'dardo', 'muro'],
  ob_canhao_bobina_a: ['orbe', 'reacao', 'escudo'], ob_canhao_bobina_b: ['rugido', 'reacao', 'onda'], ob_canhao_bobina_basico: ['bomba', 'dardo', 'onda'],
  ob_canhao_fole_a: ['chama', 'leque'], ob_canhao_fole_b: ['vortex', 'reacao', 'chama'], ob_canhao_fole_basico: ['bola', 'reacao', 'chama'],
  ob_canhao_braco_a: ['bomba', 'par'], ob_canhao_braco_tiro: ['bomba', 'par'], ob_canhao_braco_b: ['punho', 'dardo', 'bola'], ob_canhao_braco_basico: 'punho',
  ob_canhao_serra_a: ['chakram', 'sigilo'], ob_canhao_serra_b: ['tornado', 'reacao', 'chakram'], ob_canhao_serra_giro: ['tornado', 'reacao', 'chakram'], ob_canhao_serra_basico: ['chakram', 'dardo', 'fenda'],
  ob_canhao_lente_a: ['feixe', 'reacao', 'fenda'], ob_canhao_lente_b: ['explosao', 'reacao', 'fenda'], ob_canhao_lente_basico: ['feixe', 'dardo', 'prisma'],
  ob_barreira_bobina_a: ['prisao', 'reacao', 'muro'], ob_barreira_bobina_b: ['bobina', 'reacao', 'prisao'], ob_barreira_bobina_cofre: ['bobina', 'reacao', 'prisao'], ob_barreira_bobina_basico: ['escudo', 'dardo', 'onda'],
  ob_barreira_fole_a: ['peito', 'guarda', 'escudo'], ob_barreira_fole_b: ['calice', 'reacao', 'nevoa'], ob_barreira_fole_folego: ['nevoa', 'reacao', 'cura'], ob_barreira_fole_basico: ['nevoa', 'leque'],
  ob_barreira_braco_a: ['torre', 'dardo', 'fenda'], ob_barreira_braco_b: ['muro', 'reacao', 'punho'], ob_barreira_braco_basico: ['punho', 'reacao', 'escudo'],
  ob_barreira_serra_a: ['flor', 'reacao', 'tornado'], ob_barreira_serra_giro: ['flor', 'reacao', 'tornado'], ob_barreira_serra_b: ['flor', 'reacao', 'cortes'], ob_barreira_serra_basico: ['cortes', 'reacao', 'flor'],
  ob_barreira_lente_a: ['espelho', 'anel'], ob_barreira_lente_b: ['arpao', 'reacao', 'espelho'], ob_barreira_lente_roda: ['cadeia', 'reacao', 'espelho'], ob_barreira_lente_basico: ['arpao', 'dardo', 'espelho'],
  ob_bobina_fole_a: ['onda', 'reacao', 'fenda'], ob_bobina_fole_b: ['onda', 'reacao', 'cura'], ob_bobina_fole_basico: ['onda', 'dardo', 'feixe'],
  ob_bobina_braco_a: ['mao', 'reacao', 'onda'], ob_bobina_braco_b: ['mao', 'par'], ob_bobina_braco_basico: ['punho', 'reacao', 'raio'],
  ob_bobina_serra_a: ['lua', 'reacao', 'onda'], ob_bobina_serra_b: ['lua', 'reacao', 'cortes'], ob_bobina_serra_volta: ['lua', 'reacao', 'cortes'], ob_bobina_serra_basico: ['espada', 'anel'],
  ob_bobina_lente_a: ['mao', 'reacao', 'prisao'], ob_bobina_lente_b: ['mao', 'reacao', 'sol'], ob_bobina_lente_basico: ['mao', 'dardo', 'feixe'],
  ob_fole_braco_a: ['inferno', 'reacao', 'nevoa'], ob_fole_braco_b: ['punho', 'leque'], ob_fole_braco_soco: ['punho', 'leque'], ob_fole_braco_basico: ['punho', 'reacao', 'chama'],
  ob_fole_serra_a: ['vortex', 'reacao', 'tornado'], ob_fole_serra_b: ['cacos', 'queda'], ob_fole_serra_basico: ['cortes', 'reacao', 'vortex'],
  ob_fole_lente_a: ['orbe', 'anel'], ob_fole_lente_b: ['cacos', 'reacao', 'explosao'], ob_fole_lente_basico: ['orbe', 'dardo', 'onda'],
  ob_braco_serra_a: ['garras', 'dardo', 'cortes'], ob_braco_serra_arremesso: ['garras', 'dardo', 'cortes'], ob_braco_serra_b: ['cortes', 'reacao', 'onda'], ob_braco_serra_basico: 'cortes',
  ob_braco_lente_a: ['punho', 'par'], ob_braco_lente_b: ['punho', 'reacao', 'espectro'], ob_braco_lente_copia: ['espectro', 'reacao', 'punho'], ob_braco_lente_basico: ['punho', 'reacao', 'espelho'],
  ob_serra_lente_a: ['cacos', 'leque'], ob_serra_lente_volta: ['cacos', 'leque'], ob_serra_lente_b: ['sol', 'reacao', 'cacos'], ob_serra_lente_basico: ['cacos', 'dardo', 'feixe'],
};
const DO_NUCLEO: Readonly<Record<string, Motivo>> = {
  nucleo_cobre: 'orbe', nucleo_ferro_velho: ['orbe', 'reacao', 'cacos'], nucleo_giroscopio: ['orbe', 'reacao', 'orbes'], nucleo_astrolabio: ['orbe', 'reacao', 'estrelas'],
  nucleo_bobinado: ['orbe', 'reacao', 'bobina'], nucleo_quartzo: ['orbe', 'reacao', 'prisma'], nucleo_geodo: ['geodo', 'reacao', 'orbe'],
  nucleo_relicario: ['orbe', 'reacao', 'cura'], nucleo_fulguria: ['orbe', 'reacao', 'raio'],
};
const DO_MOVIMENTO: Readonly<Record<string, Motivo>> = {
  deslize_de_engate: ['ancora', 'dardo', 'feixe'], monorroda: ['chakram', 'reacao', 'fenda'], remanejar: ['mao', 'reacao', 'ancora'],
  // Os três saltos de quem está na máquina: para a frente, de volta e no lugar.
  salto_a_frente: ['salto', 'dardo', 'feixe'], salto_para_tras: ['perna', 'reacao', 'vortex'], salto_da_maquina: ['bota', 'reacao', 'fenda'],
};
const DA_RUNA: Readonly<Record<string, Peca>> = {
  disparo: 'canhao', guarda: 'barreira', ruido: 'bobina', sopro: 'fole', impacto: 'braco', corte: 'serra', foco: 'lente',
};

const ehPeca = (p: string | undefined): p is Peca => (PECAS as readonly (string | undefined)[]).includes(p);

/** A figura e a runa de uma habilidade do Artífice, ou null para as das outras classes. */
export function motivoDaTecnomagia(id: string, icone: string): { motivo: Motivo; runa?: RunaDaGravura } | null {
  const solto = DO_NUCLEO[id] ?? DO_MOVIMENTO[id];
  if (solto) return { motivo: solto };
  const [prefixo, a, b, c] = id.split('_');
  if (prefixo === 'construto' && ehPeca(a)) return { motivo: DA_PECA[a], runa: { a } };
  if (prefixo === 'ult' && a === 'ob' && ehPeca(b) && ehPeca(c)) return { motivo: DA_OBRA[`${b}_${c}`] ?? DA_PECA[b], runa: { a: b, b: c } };
  const golpe = DO_GOLPE[id];
  if (!golpe) return null;
  if (prefixo === 'ob' && ehPeca(a) && ehPeca(b)) return { motivo: golpe, runa: { a, b, selo: true } };
  const peca = DA_RUNA[icone.replace(/^(hab_)?tec_/, '')];
  return { motivo: golpe, ...(peca && { runa: { a: peca, selo: true as const } }) };
}

/** Grava a runa: vidro aceso na cor do elemento, com a borda de latão. */
export function pintarRunaDaTecnomagia(c: CanvasRenderingContext2D, runa: RunaDaGravura, cor: string): void {
  const [x, y, lado] = runa.selo ? [79, 21, 30] : [50, 50, 66];
  c.save();
  c.translate(x, y);
  const fundo = c.createRadialGradient(0, 0, 0, 0, 0, runa.selo ? 20 : 46);
  fundo.addColorStop(0, '#0b0709ee');
  fundo.addColorStop(runa.selo ? 0.9 : 0.62, runa.selo ? '#0b0709f2' : '#0b0709b0');
  fundo.addColorStop(1, '#0b070900');
  c.fillStyle = fundo;
  c.beginPath();
  c.arc(0, 0, runa.selo ? 20 : 46, 0, Math.PI * 2);
  c.fill();
  if (runa.selo) {
    c.strokeStyle = '#c79a52';
    c.lineWidth = 1.8;
    c.beginPath();
    for (let i = 0; i <= 6; i++) c.lineTo(Math.sin((i * Math.PI) / 3) * 18.5, -Math.cos((i * Math.PI) / 3) * 18.5);
    c.stroke();
  }
  c.scale(lado / 100, lado / 100);
  c.translate(-50, -50);
  c.beginPath();
  for (const { p } of tracosDaTecnomagia(runa.a, runa.b)) {
    c.moveTo(p[0] ?? 0, p[1] ?? 0);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i] ?? 0, p[i + 1] ?? 0);
    c.closePath();
  }
  c.lineJoin = 'round';
  c.strokeStyle = '#3a2408';
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = '#d9ac62';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = cor;
  c.fill('nonzero');
  c.restore();
}
