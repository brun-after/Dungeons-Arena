// Ícones do jogo (ajuste de 16/10/2026, D-067): nenhum emoji no sistema. Um conjunto desenhado no mesmo estilo —
// caixa 24×24, traço de 2 px com pontas e juntas arredondadas, cor herdada (`currentColor`) e, quando ajuda a leitura,
// um preenchimento suave na mesma cor. Dado puro (sem DOM): o núcleo valida os ids; a interface monta o SVG
// (ui/icones.ts) e o canvas gera texturas a partir dele.

import { hashTexto } from '../core/rng';
import { ehSigilo, mioloDoSigilo, svgDoSigilo } from './sigilos';

/** O miolo de cada ícone (dentro de `<svg viewBox="0 0 24 24">`). `F` marca as partes preenchidas. */
const SIMBOLOS = {
  // Marco 60 (05/12/2026, D-215): o Alquimista: a ombreira, o porta-frascos, o frasco, o círculo de transmutação e o mercúrio.
  ombreira: '<path d="M4 10c1-4 5-6 9-6s6 2 7 5l-2 2-3-1-4 1-4-1Z"/><path d="M6 11v6l3 3h4"/><circle cx="13" cy="8" r="1.6" class="F"/>',
  frascos: '<path d="M3 9h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M7 9V5h2v4M11 9V4h2v5M15 9V5h2v4"/>',
  // 06/12/2026 (D-218): a engrenagem do « Loot » (o filtro de loot, no cabeçalho do Mundo).
  engrenagem: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
  frasco: '<path d="M10 3h4M11 3v4a6 6 0 1 0 2 0V3"/><path d="M7.5 15h9"/>',
  transmutacao: '<circle cx="12" cy="12" r="9"/><path d="M12 4 19 16H5Z"/><circle cx="12" cy="12" r="3"/>',
  mercurio: '<path d="M3 15c3-3 5 3 9 0s6 3 9 0"/><path d="M3 10c3-3 5 3 9 0s6 3 9 0"/><circle cx="12" cy="5" r="1.5" class="F"/>',
  // --- Armas e equipamento
  espada: '<path d="M14.5 3.5 20.5 3.5 20.5 9.5 9 21 3 15Z"/><path d="M6.5 13.5 10.5 17.5"/><path d="M4 20 2.5 21.5"/>',
  machado: '<path d="M7 21 16 6"/><path d="M13 4c3 0 6 2 7 5-2.5 0-5 1-6.5 3.5"/><path d="M13 4 11.5 8"/>',
  adaga: '<path d="M16 3 21 8 11 18 6 13Z"/><path d="M8 15 4 19"/><path d="M3 21 4 19"/>',
  cajado: '<path d="M5 21 15 11"/><circle cx="17.5" cy="6.5" r="3.5"/><path d="M17.5 3v-1M21 6.5h1M14 6.5h-1"/>',
  arco: '<path d="M6 3c8 3 12 7 15 15"/><path d="M6 3 21 18"/><path d="M3 21 12 12"/><path d="M3 21v-4M3 21h4"/>',
  // Marco 27 (29/10/2026, D-126): as armas de classe novas.
  tomo: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3Z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M12 7l1.2 2.3L15.5 10l-2.3 1.2L12 13.5l-1.2-2.3L8.5 10l2.3-.7Z" class="F"/>',
  bumerangue: '<path d="M4 6c5-1 8 1 9 5 1-4 4-6 8-5-4 1-6 4-7 9-1 2-3 2-3 0 0-4-3-7-7-9Z"/>',
  besta: '<path d="M3 7c6-3 12-3 18 0"/><path d="M12 5v15"/><path d="M3 7l9 5 9-5"/><path d="M10 20h4"/>',
  foice: '<path d="M7 21 14 6"/><path d="M14 6c-4-3-9-2-11 1 4-1 8 0 10 3"/>',
  chakram: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  shuriken: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/><circle cx="12" cy="12" r="1.8"/>',
  escudo: '<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z"/><path d="M12 7v10"/>',
  elmo: '<path d="M4 15c0-6 3.5-10 8-10s8 4 8 10"/><path d="M4 15h16v3H4Z"/><path d="M12 5v8"/>',
  peitoral: '<path d="M8 3 4 6v13h16V6l-4-3c-1 2-2.5 3-4 3s-3-1-4-3Z"/><path d="M12 9v10"/>',
  luvas: '<path d="M7 21V11l-2-4 2-1 2 3V5h2v6V4h2v7V5h2v6l2-3 1.5 1-2.5 6v6Z"/>',
  calca: '<path d="M6 3h12l1 18h-4l-3-11-3 11H5Z"/>',
  botas: '<path d="M8 3v11l-4 3v4h14l-1-4-3-2V3Z"/><path d="M4 18h14"/>',
  anel: '<circle cx="12" cy="14" r="6"/><path d="m10 5 2-2 2 2-2 3Z"/>',
  amuleto: '<path d="M5 3c0 5 3 8 7 8s7-3 7-8"/><path d="m12 11 4 4-4 5-4-5Z"/>',
  capa: '<path d="M8 3h8l1 4 3 14H4L7 7Z"/><path d="M9 3c0 2 1.5 3 3 3s3-1 3-3"/>',
  pocao: '<path d="M10 3h4M10 3v5l-4.5 8a3 3 0 0 0 2.6 5h7.8a3 3 0 0 0 2.6-5L14 8V3"/><path d="M7.5 14h9"/>',
  chave: '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12H21v3M17 12v3"/>',
  pergaminho: '<path d="M6 4h11a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H5a2 2 0 0 1 0-4h1Z"/><path d="M9 9h4M9 12h4"/>',
  livro: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4Z"/><path d="M20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6Z"/>',
  aljava: '<path d="M8 21 6 8h8l-2 13Z"/><path d="M8 8 11 2M11 8l3-5M14 8l3-4"/>',
  // Marco 18 (D-069): as bases novas dos itens com forma.
  maca: '<path d="M6 21 14 13"/><circle cx="16.5" cy="10.5" r="4"/><path d="M16.5 4.5v2M22.5 10.5h-2M20.7 6.3l-1.4 1.4"/>',
  lanca: '<path d="M4 20 16 8"/><path d="m14 6 6-3-3 6Z"/><path d="M6 15l3 3"/>',
  manopla: '<path d="M6 21v-8l-1-5 3-1 1 3V5h2v5V4h2v6V5h2v5l2-2 2 1-3 6v6Z"/><path d="M6 17h10"/>',
  grevas: '<path d="M7 3h4v12l1 6H5l1-6Z"/><path d="M13 3h4v12l1 6h-7"/><path d="M7 9h4M13 9h4"/>',
  capuz: '<path d="M5 20c0-9 3-16 7-16s7 7 7 16"/><path d="M8.5 20c0-5 1.5-9 3.5-9s3.5 4 3.5 9"/>',
  manto: '<path d="M7 3h10l3 18H4Z"/><path d="M12 3v18"/><path d="M9 3c0 2.5 1.2 4 3 4s3-1.5 3-4"/>',
  // --- Elementos
  fogo: '<path d="M12 21c4 0 6.5-2.5 6.5-6 0-4-3-6-4.5-10-1 3-3 4-4 6-1-1-1.5-2-1.5-3C6.5 10 5.5 12 5.5 15c0 3.5 2.5 6 6.5 6Z"/>',
  gelo: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9.5 4 2.5 2 2.5-2M9.5 20l2.5-2 2.5 2"/>',
  raio: '<path d="M13 2 5 13h6l-1 9 8-12h-6Z"/>',
  veneno: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11Z"/><circle cx="10" cy="14" r="1"/><circle cx="14" cy="16" r="1"/>',
  olho: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  // --- Habilidades e efeitos
  runa: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/>',
  faisca: '<path d="m12 6 1.5 4.5L18 12l-4.5 1.5L12 18l-1.5-4.5L6 12l4.5-1.5Z"/><path d="M19 3v3M17.5 4.5h3"/>',
  explosao: '<path d="m12 2 2 6 6-3-3 6 5 1-5 3 3 6-6-3-2 6-2-6-6 3 3-6-5-3 5-1-3-6 6 3Z"/>',
  cura: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/>',
  atordoar: '<path d="m7 4 1 2.5L10.5 7 8 8 7 10.5 6 8 3.5 7 6 6.5Z"/><path d="m17 10 1 2.5 2.5.5-2.5 1-1 2.5-1-2.5-2.5-1 2.5-.5Z"/><path d="M4 18c3 2 13 2 16-2"/>',
  flecha: '<path d="M3 21 19 5"/><path d="M13 5h6v6"/><path d="M3 21v-4M3 21h4M5 17l2 2"/>',
  alvo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  teia: '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/><path d="M8.5 8.5h7v7h-7Z"/>',
  gota: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11Z"/>',
  martelo: '<path d="M4 9 11 2l4 4-7 7Z"/><path d="m10 11 10 10"/>',
  sangue: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11Z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>',
  invocar: '<circle cx="12" cy="12" r="9"/><path d="m12 4 6.9 12H5.1Z"/><circle cx="12" cy="12" r="1.5"/>',
  investida: '<path d="M3 7h10M3 12h14M3 17h10"/><path d="m15 5 6 7-6 7"/>',
  redemoinho: '<path d="M12 12a2 2 0 1 1 2-2c0 3-3 5-6 5a6 6 0 0 1 0-12c5 0 9 4 9 9 0 4-3 7-7 7"/>',
  grito: '<path d="M3 10v4h4l6 5V5L7 10Z"/><path d="M16 8c1.5 1 2 2.5 2 4s-.5 3-2 4M19 5c2.5 2 3 4.5 3 7s-.5 5-3 7"/>',
  corrente: '<rect x="2" y="9" width="9" height="6" rx="3"/><rect x="13" y="9" width="9" height="6" rx="3"/><path d="M9 12h6"/>',
  pedra: '<path d="M4 17 7 8l6-3 6 4 2 8-6 3H8Z"/><path d="M7 8l4 5 8-4M11 13l-1 7"/>',
  cometa: '<circle cx="15" cy="9" r="5"/><path d="M11.5 12.5 3 21M9 9 3 15M15 15 9 21"/>',
  barreira: '<path d="m12 2 8.7 5v10L12 22l-8.7-5V7Z"/><path d="m12 7 4.3 2.5v5L12 17l-4.3-2.5v-5Z"/>',
  nova: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
  chuva: '<path d="M6 3v8M12 2v9M18 3v8"/><path d="m4 9 2 2 2-2M10 9l2 2 2-2M16 9l2 2 2-2"/><path d="M3 19c3-2 6-2 9 0s6 2 9 0"/>',
  leque: '<path d="M12 21 4 6M12 21V4M12 21l8-15"/><path d="M2 8l2-2 2 2M10 6l2-2 2 2M18 8l2-2 2 2"/>',
  troca: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  asa: '<path d="M2 12c4-1 7-4 9-8 1 5 0 9-3 12"/><path d="M8 16c3 0 7-1 11-5-1 5-4 8-8 9"/><path d="M11 20c2 0 5-1 7-3"/>',
  caveira: '<path d="M5 11a7 7 0 1 1 14 0c0 2-1 3.5-2.5 4.5V19h-9v-3.5C6 14.5 5 13 5 11Z"/><circle cx="9" cy="11" r="1.5"/><circle cx="15" cy="11" r="1.5"/><path d="M10 19v-2M14 19v-2"/>',
  silencio: '<path d="M3 10v4h4l6 5V5L7 10Z"/><path d="m16 9 5 6M21 9l-5 6"/>',
  mao: '<path d="M7 20c-2-2-3-4-3-7v-3a1.5 1.5 0 0 1 3 0v2V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7V6a1.5 1.5 0 0 1 3 0v8c0 3-1 5-3 6Z"/>',
  seta_cima: '<path d="M12 20V5M5 11l7-7 7 7"/>',
  seta_baixo: '<path d="M12 4v15M5 13l7 7 7-7"/>',
  seta_esquerda: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  seta_direita: '<path d="M4 12h15M13 5l7 7-7 7"/>',
  seta_no: '<path d="M18 18 6 6M6 15V6h9"/>',
  seta_ne: '<path d="M6 18 18 6M9 6h9v9"/>',
  seta_so: '<path d="M18 6 6 18M6 9v9h9"/>',
  seta_se: '<path d="M6 6l12 12M18 9v9H9"/>',
  relogio: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  ampulheta: '<path d="M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9s10 4 10 9"/>',
  longo: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
  multi: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 11 15.5 7M8.5 13l7 4"/>',
  fantasma: '<path d="M5 21V11a7 7 0 0 1 14 0v10l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2Z"/><circle cx="9.5" cy="11" r="1"/><circle cx="14.5" cy="11" r="1"/>',
  empurrar: '<path d="M3 12h11M10 7l5 5-5 5"/><path d="M19 4v16"/>',
  puxar: '<path d="M21 12H10M14 7l-5 5 5 5"/><path d="M5 4v16"/>',
  teleporte: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M12 7v10M7 12h10"/>',
  coroa: '<path d="m3 8 4 4 5-7 5 7 4-4-2 11H5Z"/><path d="M5 19h14"/>',
  aviso: '<path d="M12 3 22 20H2Z"/><path d="M12 9v5M12 17v.5"/>',
  ciclo: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M4 3v5h5M20 21v-5h-5"/>',
  eco: '<circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  circulo: '<circle cx="12" cy="12" r="9"/>',
  estrela: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  // Marco 26 (D-117): centralizar a câmera no personagem (mira com o ponto no meio e os cantos).
  centralizar: '<circle cx="12" cy="12" r="2.5" class="F"/><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/>',
  mapa: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/>',
  grupo: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c0-3.5 2.5-6 6-6s6 2.5 6 6M10 20c0-3.5 2.5-6 6-6s6 2.5 6 6"/>',
  // --- Interface
  mochila: '<path d="M7 7a5 5 0 0 1 10 0"/><path d="M5 9a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v11H5Z"/><path d="M9 13h6v3H9Z"/>',
  ouro: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  registro: '<path d="M6 4h11a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H5a2 2 0 0 1 0-4h1Z"/><path d="M9 9h4M9 12h4M9 15h3"/>',
  pausa: '<path d="M8 5v14M16 5v14"/>',
  tocar: '<path d="M7 4v16l13-8Z"/>',
  tocar_dois: '<path d="M3 5v14l8-7ZM12 5v14l9-7Z"/>',
  interagir: '<path d="M7 20c-2-2-3-4-3-7v-3a1.5 1.5 0 0 1 3 0v2V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7V6a1.5 1.5 0 0 1 3 0v8c0 3-1 5-3 6Z"/>',
  ataque: '<path d="M4 4l10 10M4 4h4v4M14 14l-2 3 2 2 3-2Z"/><path d="M20 4 10 14M20 4h-4v4M10 14l2 3-2 2-3-2Z"/>',
  cadeado: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  ok: '<path d="m4 12 5 5L20 6"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  voltar: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  desfazer: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  refazer: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  ajustar: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  pincel: '<path d="M4 20l4-1L19 8l-3-3L5 16Z"/><path d="m14 7 3 3"/>',
  balde: '<path d="M5 8h14l-2 12H7Z"/><path d="M5 8c0-3 3-5 7-5s7 2 7 5"/><path d="M12 12v4"/>',
  retangulo: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
  quadrado_vazio: '<rect x="5" y="5" width="14" height="14" rx="1"/>',
  quadrado_cheio: '<rect x="5" y="5" width="14" height="14" rx="1" class="F"/>',
  pontilhado: '<rect x="5" y="5" width="14" height="14" rx="1" stroke-dasharray="2 3"/>',
  porta: '<path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M3 21h18M14 12h.5"/>',
  portal: '<ellipse cx="12" cy="12" rx="6" ry="9"/><ellipse cx="12" cy="12" rx="2.5" ry="5"/>',
  inimigo: '<path d="m12 3 9 17H3Z"/><path d="M9 14h.5M14.5 14h.5"/>',
  objeto: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2" class="F"/>',
  peca: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 12h16M12 4v16"/>',
  girar: '<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 3v5h-5"/>',
  espelhar: '<path d="M12 3v18M9 7 4 12l5 5ZM15 7l5 5-5 5Z"/>',
  fases: '<path d="M8 3h9l3 3v13H8Z"/><path d="M4 7v14h11"/>',
  rede: '<path d="M4 20v-4M9 20v-8M14 20V8M19 20V4"/>',
  bau: '<path d="M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v10H3Z"/><path d="M3 12h18M11 11h2v3h-2Z"/>',
  loja: '<path d="M3 9l2-5h14l2 5"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M5 13v8h14v-8M10 21v-5h4v5"/>',
  som: '<path d="M3 10v4h4l6 5V5L7 10Z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  refugio: '<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z"/><path d="m12 8 3 3-3 4-3-4Z" class="F"/>',
  armado: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="m9 2 3 2 3-2"/>',
  girar_tela: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M8 3h8M16 21H8"/><path d="M19 3l2 2-2 2"/>',
  // Marco 61 (12/12/2026, D-222): o Druida: as garras e os sete animais das formas (a silhueta da cabeça ou do corpo).
  garras: '<path d="M5 20c1-6 2-11 5-15"/><path d="M10 21c0-6 1-11 4-16"/><path d="M15 21c0-5 1-9 4-13"/><path d="M4 21h16"/>',
  lobo: '<path d="M4 4l4 5h8l4-5-1 8-3 3-4 5-4-5-3-3Z"/><circle cx="9.5" cy="11" r="1" class="F"/><circle cx="14.5" cy="11" r="1" class="F"/><path d="M11 16h2"/>',
  urso: '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="6.5" r="2.5"/><path d="M5 12a7 7 0 0 1 14 0c0 5-3 8-7 8s-7-3-7-8Z"/><path d="M10 15h4l-2 2Z" class="F"/>',
  falcao: '<path d="M12 4c2 0 4 2 4 4l4 2-4 1-1 5-3 4-3-4-1-5-4-1 4-2c0-2 2-4 4-4Z"/><path d="M12 7l1.5 2h-3Z" class="F"/>',
  sapo: '<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M3 14c1-4 5-6 9-6s8 2 9 6c-2 4-5 6-9 6s-7-2-9-6Z"/><path d="M8 15c2 1.5 6 1.5 8 0"/>',
  tatu: '<path d="M3 16c0-6 4-10 9-10s9 4 9 10Z"/><path d="M8 7v9M12 6v10M16 7v9"/><path d="M21 16l1 3M3 16l-1 2"/>',
  corvo: '<path d="M3 10c3-4 8-5 12-3l6 1-5 2c1 4-1 8-5 10l-2-4-5 1 3-4Z"/><circle cx="14" cy="9" r="1" class="F"/>',
  cervo: '<path d="M8 3v4l-3-2M8 7l2 2M16 3v4l3-2M16 7l-2 2"/><path d="M9 10h6l1 4-4 7-4-7Z"/><circle cx="12" cy="18" r=".8" class="F"/>',
} as const satisfies Record<string, string>;

function emblema(motivo: keyof typeof SIMBOLOS, marca: keyof typeof SIMBOLOS): string {
  return `<g transform="translate(-1 -1) scale(.9)">${SIMBOLOS[motivo]}</g><circle cx="18" cy="18" r="5.6" fill="#161722" stroke="#edc680" stroke-width="1.1"/><g transform="translate(13.6 13.6) scale(.37)" stroke="#ffe0a1" stroke-width="2.8">${SIMBOLOS[marca]}</g>`;
}

export const ICONES = {
  ...SIMBOLOS,
  hab_golpe: emblema('ataque', 'espada'),
  // Marco 60 (05/12/2026, D-215): o Alquimista.
  hab_circulo_refracao: emblema('transmutacao', 'leque'),
  hab_circulo_condensacao: emblema('transmutacao', 'gota'),
  hab_circulo_petrificacao: emblema('transmutacao', 'pedra'),
  hab_circulo_inversao: emblema('transmutacao', 'troca'),
  hab_circulo_transposicao: emblema('transmutacao', 'teleporte'),
  hab_circulo_espelho: emblema('transmutacao', 'barreira'),
  hab_circulo_natureza: emblema('transmutacao', 'ciclo'),
  // O botão do círculo já no chão: o próximo aperto libera.
  hab_liberar_circulo: emblema('transmutacao', 'explosao'),
  hab_frasco_essencia: emblema('frasco', 'veneno'),
  hab_frasco_latao: emblema('frasco', 'eco'),
  hab_frasco_cobre: emblema('frasco', 'multi'),
  hab_frasco_prata: emblema('frasco', 'seta_ne'),
  hab_frasco_oricalco: emblema('frasco', 'estrela'),
  hab_frasco_bandoleira: emblema('frascos', 'leque'),
  hab_frasco_cinto: emblema('frasco', 'empurrar'),
  hab_frasco_alforje: emblema('frasco', 'gota'),
  hab_solve_et_coagula: emblema('frasco', 'teleporte'),
  hab_caminho_de_prata: emblema('mercurio', 'investida'),
  hab_vestir_filo: emblema('manto', 'olho'),
  hab_armar_teia: emblema('mao', 'teia'),
  hab_tiro: emblema('alvo', 'flecha'),
  hab_raio_em_cadeia: emblema('corrente', 'raio'),
  hab_flecha_perfurante: emblema('longo', 'flecha'),
  hab_flecha_arcana: emblema('runa', 'flecha'),
  hab_lanca_tempestuosa: emblema('lanca', 'raio'),
  hab_ciclone_flamejante: emblema('fogo', 'redemoinho'),
  hab_cadeia_sombria: emblema('fantasma', 'corrente'),
  hab_chuva_de_estrelas: emblema('chuva', 'estrela'),
  hab_estaca_de_pedra: emblema('lanca', 'pedra'),
  hab_abalo_sismico: emblema('explosao', 'pedra'),
  hab_muralha_de_pedra: emblema('barreira', 'pedra'),
  hab_punhal_das_sombras: emblema('fantasma', 'espada'),
  hab_lanca_radiante: emblema('lanca', 'estrela'),
  hab_circulo_de_amparo: emblema('circulo', 'cura'),
  hab_purificacao: emblema('faisca', 'cura'),
  hab_dardo_toxico: emblema('adaga', 'veneno'),
  hab_nevoa_venenosa: emblema('fantasma', 'veneno'),
  hab_corte_dilacerante: emblema('sangue', 'espada'),
  hab_onda_de_repulsao: emblema('empurrar', 'runa'),
  hab_tenacidade: emblema('escudo', 'runa'),
  hab_disciplina_marcial: emblema('espada', 'runa'),
  hab_fluxo_restaurador: emblema('cura', 'runa'),
  hab_toque_funesto: emblema('mao', 'caveira'),
  hab_dardo_funesto: emblema('caveira', 'runa'),
  hab_dizimo_vital: emblema('gota', 'espada'),
  hab_garras_do_ossuario: emblema('caveira', 'pedra'),
  hab_ceifa_de_almas: emblema('foice', 'espada'),
  hab_mortalha_funebre: emblema('caveira', 'escudo'),
  hab_investida_de_escudo: emblema('investida', 'escudo'),
  hab_brado_onda: emblema('eco', 'grito'),
  hab_brado_onda_frenesi: emblema('fogo', 'grito'),
  hab_desafio: emblema('grito', 'caveira'),
  hab_salto_esmagador: emblema('martelo', 'investida'),
  hab_contragolpe: emblema('espada', 'escudo'),
  hab_contragolpe_arco: emblema('arco', 'espada'),
  hab_contragolpe_giro: emblema('espada', 'redemoinho'),
  hab_sobrecarga_arcana: emblema('runa', 'cometa'),
  hab_piscar: emblema('faisca', 'teleporte'),
  hab_piscar_eco: emblema('teleporte', 'explosao'),
  hab_orbe_instavel: emblema('relogio', 'cometa'),
  hab_flecha_explosiva: emblema('flecha', 'explosao'),
  hab_marca_do_cacador: emblema('olho', 'alvo'),
  hab_explosao_cadaverica: emblema('explosao', 'caveira'),
  hab_levante_profano: emblema('caveira', 'invocar'),
  hab_mergulho: emblema('seta_baixo', 'asa'),
  // Marco 61 (D-222): as formas do Druida (o animal com a marca da transformação) e os golpes delas.
  hab_forma_falcao: emblema('falcao', 'ciclo'),
  hab_forma_lobo: emblema('lobo', 'ciclo'),
  hab_forma_urso: emblema('urso', 'ciclo'),
  hab_forma_sapo: emblema('sapo', 'ciclo'),
  hab_forma_tatu: emblema('tatu', 'ciclo'),
  hab_forma_revoada: emblema('corvo', 'ciclo'),
  hab_forma_cervo: emblema('cervo', 'ciclo'),
  hab_primordial: emblema('ciclo', 'coroa'),
  hab_fera_falcao: emblema('falcao', 'garras'),
  hab_fera_lobo: emblema('lobo', 'garras'),
  hab_fera_urso: emblema('urso', 'garras'),
  hab_fera_sapo: emblema('sapo', 'garras'),
  hab_fera_tatu: emblema('tatu', 'garras'),
  hab_fera_revoada: emblema('corvo', 'garras'),
  hab_fera_cervo: emblema('cervo', 'garras'),
  hab_grito_do_falcao: emblema('asa', 'grito'),
  hab_vigia: emblema('olho', 'aviso'),
  hab_rasante: emblema('asa', 'investida'),
  hab_tempestade_de_penas: emblema('asa', 'invocar'),
  hab_retorno_ao_punho: emblema('manopla', 'cura'),
  hab_presa_dupla: emblema('asa', 'espada'),
  hab_presa_dupla_falcao: emblema('multi', 'asa'),
  hab_dissipar: emblema('silencio', 'runa'),
  hab_runa_amplificadora: emblema('eco', 'runa'),
  hab_impulso: emblema('seta_cima', 'botas'),
  hab_rastro_igneo: emblema('botas', 'fogo'),
  hab_anel_de_chamas: emblema('fogo', 'nova'),
  hab_anel_de_chamas_pulso: emblema('eco', 'nova'),
  hab_incinerar: emblema('explosao', 'fogo'),
  hab_seiva_corrosiva: emblema('gota', 'veneno'),
  hab_pedregulho: emblema('martelo', 'pedra'),
  hab_asas_da_aurora: emblema('estrela', 'asa'),
  hab_agulha_mental: emblema('adaga', 'olho'),
  hab_pressagio: emblema('ampulheta', 'olho'),
  hab_foco_arcano: emblema('olho', 'runa'),
  hab_sangue_quente: emblema('sangue', 'fogo'),
  hab_brasa_interior: emblema('cura', 'fogo'),
  hab_imunidade_adquirida: emblema('escudo', 'veneno'),
  hab_toxinas_potentes: emblema('pocao', 'veneno'),
  hab_peso_da_rocha: emblema('seta_baixo', 'pedra'),
  hab_silhueta_esquiva: emblema('botas', 'fantasma'),
  hab_graca: emblema('cura', 'estrela'),
  hab_zelo: emblema('escudo', 'estrela'),
  hab_mente_blindada: emblema('escudo', 'olho'),
  hab_pressao_mental: emblema('empurrar', 'olho'),
  hab_basico_montante: emblema('martelo', 'espada'),
  hab_basico_espada: emblema('escudo', 'espada'),
  hab_basico_sabre: emblema('redemoinho', 'espada'),
  hab_basico_mangual: emblema('corrente', 'maca'),
  hab_basico_rapieira: emblema('lanca', 'adaga'),
  hab_basico_arcocurto: emblema('botas', 'arco'),
  hab_basico_arco: emblema('flecha', 'arco'),
  hab_basico_elfico: emblema('runa', 'arco'),
  hab_basico_chifre: emblema('caveira', 'arco'),
  hab_basico_arcoguerra: emblema('espada', 'arco'),
  hab_basico_arcocaca: emblema('olho', 'arco'),
  hab_basico_codice: emblema('pergaminho', 'tomo'),
  hab_basico_mares: emblema('gota', 'tomo'),
  hab_basico_estelar: emblema('estrela', 'tomo'),
  hab_basico_prisma: emblema('faisca', 'tomo'),
  hab_basico_espelhos: emblema('espelhar', 'tomo'),
  hab_basico_orbital: emblema('ciclo', 'tomo'),
  hab_basico_vazio: emblema('fantasma', 'tomo'),
  hab_basico_praga: emblema('veneno', 'cajado'),
  hab_basico_cova: emblema('caveira', 'cajado'),
  hab_basico_lamento: emblema('grito', 'cajado'),
  hab_basico_sanguineo: emblema('sangue', 'cajado'),
  hab_basico_espectro: emblema('fantasma', 'cajado'),
  hab_basico_colheita: emblema('gota', 'foice'),
  hab_basico_adaga: emblema('sangue', 'adaga'),
  hab_basico_machadinha: emblema('longo', 'machado'),
  hab_basico_arpeu: emblema('lanca', 'corrente'),
  hab_basico_falcoeiro: emblema('asa', 'bumerangue'),
  hab_basico_serrilhado: emblema('espada', 'bumerangue'),
  hab_solo_amaldicoado: emblema('pedra', 'caveira'),
  hab_bumerangue: emblema('ciclo', 'bumerangue'),
  hab_invocar_ossuario: emblema('foice', 'invocar'),
  hab_pedra_arremessada: emblema('mao', 'pedra'),
  hab_salto_do_duende: emblema('botas', 'investida'),
  hab_runa_do_medroso: emblema('aviso', 'runa'),
  hab_leitura_estouro: emblema('martelo', 'explosao'),
  hab_leitura_golpe_area: emblema('explosao', 'martelo'),
  hab_leitura_hesitacao: emblema('relogio', 'mao'),
  hab_leitura_medo: emblema('olho', 'caveira'),
  hab_leitura_provocar: emblema('alvo', 'grito'),
  hab_leitura_onda_runa: emblema('livro', 'runa'),
  hab_leitura_revelar: emblema('lupa', 'olho'),
  hab_leitura_contagio: emblema('grupo', 'veneno'),
  hab_leitura_detonar: emblema('fogo', 'caveira'),
  hab_leitura_atrair: emblema('corrente', 'puxar'),
  hab_leitura_armadilha: emblema('botas', 'teia'),
  hab_leitura_feras_voltam: emblema('grupo', 'invocar'),
  hab_leitura_sombra: emblema('olho', 'fantasma'),
  hab_leitura_golpe_ceifador: emblema('espada', 'foice'),
  hab_combo_saraivada_central: emblema('multi', 'flecha'),
  hab_combo_missil_do_orbe: emblema('cometa', 'raio'),
  hab_combo_pulso_orbe: emblema('cometa', 'explosao'),
  hab_rajada: emblema('flecha', 'redemoinho'),
  hab_caco_de_vidro: emblema('gelo', 'flecha'),
  hab_inspirar_fornalha: emblema('mao', 'redemoinho'),
  hab_soprar_fornalha: emblema('grito', 'fogo'),
  hab_toque_silente: emblema('silencio', 'gelo'),
  hab_estilhaco_gelido: emblema('espada', 'gelo'),
  hab_erguer_estatua: emblema('invocar', 'gelo'),
  hab_faisca_da_bobina: emblema('faisca', 'raio'),
  hab_sorver_seiva: emblema('gota', 'sangue'),
  hab_cogumelo_bomba: emblema('explosao', 'veneno'),
  hab_cogumelo_bomba_rapido: emblema('relogio', 'veneno'),
  hab_picadas: emblema('flecha', 'veneno'),
  hab_mordida_faminta: emblema('luvas', 'caveira'),
  hab_bocejo: emblema('silencio', 'olho'),
  hab_lasca_de_espelho: emblema('espelhar', 'olho'),
  hab_fio_cortante: emblema('espada', 'olho'),
  hab_olho_do_obelisco: emblema('olho', 'pedra'),
  hab_faisca_de_vela: emblema('fogo', 'estrela'),
  hab_pregacao: emblema('pergaminho', 'estrela'),
  hab_flagelo: emblema('grito', 'espada'),
  hab_sopro_de_pluma: emblema('asa', 'redemoinho'),
  hab_flecha_de_vento: emblema('asa', 'flecha'),
  hab_lufada: emblema('gota', 'redemoinho'),
  hab_toque_glacial: emblema('mao', 'gelo'),
  hab_toque_do_vazio: emblema('fantasma', 'caveira'),
  hab_raio_do_juizo: emblema('raio', 'estrela'),
  hab_garra_de_harpia: emblema('luvas', 'espada'),
  hab_chamar_pedras: emblema('pedra', 'invocar'),
  hab_chamar_enxame: emblema('veneno', 'invocar'),
  hab_chamar_escultores: emblema('martelo', 'invocar'),
  hab_voo_arcano: emblema('asa', 'runa'),
  hab_acelerar: emblema('botas', 'relogio'),
  hab_ancora_runica: emblema('corrente', 'runa'),
  hab_chegada: emblema('flecha', 'corrente'),
  hab_salto_atras: emblema('botas', 'seta_esquerda'),
  hab_camuflagem: emblema('capa', 'olho'),
  hab_salto_de_guerra: emblema('botas', 'martelo'),
  hab_arremetida: emblema('investida', 'manopla'),
  hab_marcha_de_guerra: emblema('botas', 'escudo'),
  hab_forma_de_nevoa: emblema('fantasma', 'gota'),
  hab_troca_de_corpo: emblema('troca', 'caveira'),
  hab_posto_dos_mortos: emblema('caveira', 'refugio'),
  // Marco 61 (D-222): os movimentos do Druida (a Disparada, o Salto e a Esquiva; a forma muda o jeito).
  hab_disparada: emblema('botas', 'redemoinho'),
  hab_salto_druida: emblema('botas', 'garras'),
  hab_esquiva: emblema('botas', 'escudo'),
} as const;

export type IdIcone = keyof typeof ICONES;

export const IDS_ICONE = Object.keys(ICONES) as IdIcone[];

export function ehIcone(v: unknown): v is IdIcone {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(ICONES, v);
}

/** Um ícone calculado leva a identidade da magia e os símbolos que entram no desenho. */
export function idDoIconeDeMagia(id: string, simbolos: readonly string[]): string {
  return `${id}!${simbolos.join('+')}`;
}

function glifo(id: string): string | null {
  if (!ehIcone(id)) return ehSigilo(id) ? mioloDoSigilo(id) : null;
  const corpo = ICONES[id].replace(/class="F"/g, 'fill="currentColor"');
  return `<g transform="scale(2)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${corpo}</g>`;
}

/** Desenha a mesma insígnia no HUD e nas texturas. Somente os desenhos do catálogo entram no SVG. */
export function mioloDaMagia(id: string): string | null {
  const corte = id.indexOf('!');
  if (corte < 0) return null;
  const chave = id.slice(0, corte);
  const gerada = /^g_[0-9a-z]+_[0-9]+$/.test(chave);
  if (!gerada && !/^f__[a-z0-9_]+$/.test(chave)) return null;
  const simbolos = id.slice(corte + 1).split('+');
  if (simbolos.length > (gerada ? 1 : 4)) return null;
  const tinta = hashTexto(chave);
  const cor = `hsl(${tinta % 360} 72% 72%)`;
  const esmalte = `#${(tinta >>> 8).toString(16).padStart(6, '0')}`;
  const aro = gerada ? '<circle cx="24" cy="24" r="22"/>' : '<path d="m24 1 21 11v24L24 47 3 36V12Z"/>';
  let miolo = `<g fill="#171520" stroke="${cor}" stroke-width="2">${aro}</g>`;
  const posicoes = [simbolos.length === 1 ? 'translate(6 6) scale(.75)' : 'translate(2 2) scale(.75)',
    'translate(23 22) scale(.5)', 'translate(0 30) scale(.36)', 'translate(31 0) scale(.35)'];
  for (const [i, simbolo] of simbolos.entries()) {
    const arte = !gerada && simbolo.startsWith('g_') ? mioloDaMagia(simbolo) : glifo(simbolo);
    const posicao = posicoes[i];
    if (!arte || !posicao) return null;
    miolo += `<g transform="${posicao}" color="#fff1d9">${arte}</g>`;
  }
  const marcas = Array.from({ length: 4 }, (_, i) => {
    const x = 13 + i * 7;
    const altura = 2 + ((tinta >>> (i * 4)) & 7);
    return `M${x} 5v${altura}`;
  }).join('');
  return miolo + `<path d="${marcas}" stroke="${esmalte}" stroke-width="2.2" stroke-linecap="round"/>`;
}

/** O SVG completo (texto), para virar imagem ou textura no canvas; id desconhecido usa `circulo`. */
export function svgDoIcone(id: string, cor = '#ffffff', tamanho = 48): string {
  // D-175: o sigilo tem as cores dele (não leva a cor pedida).
  const magia = mioloDaMagia(id);
  if (magia) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${tamanho}" height="${tamanho}">${magia}</svg>`;
  if (ehSigilo(id)) return svgDoSigilo(id, tamanho);
  const miolo = (ehIcone(id) ? ICONES[id] : ICONES.circulo).replace(/class="F"/g, `fill="${cor}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${tamanho}" height="${tamanho}" fill="none" stroke="${cor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${miolo}</svg>`;
}
