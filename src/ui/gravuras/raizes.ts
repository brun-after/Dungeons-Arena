import type { Elemento } from '../../combat/elementos';
import type { Brasao } from './brasoes';
import type { Buril } from './buril';
import { RELIQUIAS } from './reliquias';

/** Os encaixes do enxerto viram raízes. Cada variante tem sua própria silhueta acima da terra. */
function lenha(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M14 83L19 69L76 42L86 52L80 61L27 85Z');
    b.sulco('M17 80L38 70M23 72L40 64M49 68L66 60');
    b.metal('M47 67C29 74 13 53 24 27Q24 45 33 45Q29 35 37 19L42 35L50 27Z', b.esmalte);
    b.linha('M21 49Q24 60 36 63M29 45L37 50', 1.5, b.luz.claro);
  });
  b.metal('M30 51Q56 42 45 5Q60 12 60 31Q68 26 65 17Q85 38 59 64L50 75Z');
  b.tinta('M38 47L51 33L52 17L58 38L69 33L61 56L48 69Z', b.esmalte);
  b.luzEm(51, 37, 24, b.luz.chama, .55);
  return [49, 51, 1.04];
}

function seiva(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M50 31L33 22L17 8L23 26L8 23L20 35L40 37L49 53Z');
    b.metal('M23 30L35 39L28 67L19 47Z M35 36L46 44L43 83L32 57Z', b.esmalte);
    b.tinta('M22 32L27 42L28 62L20 47Z M35 38L40 42L42 75L33 55Z', '#b0edff');
    b.sulco('M18 29L29 32L40 30L31 18L41 20L48 31');
    b.linha('M20 47L29 41L34 45M35 53L42 48', 1, b.luz.claro);
  });
  b.metal('M50 9L58 25L55 35L64 48L50 93L36 48L45 35L42 25Z', b.aco);
  b.tinta('M50 55L60 49L50 84L43 58Z M50 15L53 25L50 34Z', b.esmalte);
  return [50, 48, .99];
}

function sinapse(b: Buril): ReturnType<Brasao> {
  b.luzEm(50, 50, 42, b.luz.chama, .44);
  for (let i = 0; i < 6; i++) b.girar(i * 60, () => {
    b.metal('M45 41L39 27L48 22L43 9L58 24L49 29L56 41Z');
    b.metal('M40 6L46 5L48 10L42 14L37 11Z', b.esmalte, .77);
    b.sulco('M44 12L52 22L44 28L50 38');
    b.linha('M39 10L29 20L32 18L28 26M57 24L67 20L70 23', 1.3, b.luz.claro);
    b.luzEm(42, 10, 8, b.luz.chama, .83);
  });
  return [50, 50, 1.32];
}

function parasita(b: Buril): ReturnType<Brasao> {
  // O bulbo tem duas mandíbulas com dentes virados para dentro.
  b.ambos(() => {
    b.metal('M49 80Q34 79 23 56L8 51L16 46L10 31L20 32Q26 11 45 9L34 22L43 27L31 32L39 40L28 41L36 52L31 51Q36 61 50 64Z');
    b.tinta('M21 47Q14 27 39 14L26 34L31 57L42 71Z', b.esmalte);
    b.sulco('M19 29L24 36L21 45L29 55M33 26L27 28L30 21');
    b.metal('M45 79Q16 87 9 67Q19 73 28 70L16 61L34 67L45 79Z', b.aco);
    b.linha('M24 46L33 62M20 71L34 74', 1.6, b.luz.claro);
  });
  b.metal('M50 93L38 68L50 59L62 68Z', b.aco);
  return [50, 43, 1.03];
}

function subterraneo(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M49 87L41 79L43 69L34 78L26 86L29 70L20 74L10 67L26 65L22 61L42 56L50 58Z', b.aco);
    b.metal('M13 40L22 23L21 10L31 23L35 12L43 24L50 16L50 42Z');
    b.sulco('M19 38L26 28L34 32L42 24M36 64L33 72L28 77');
  });
  b.metal('M7 42Q15 31 35 31L50 26L65 31Q85 31 93 42L82 46Q49 88 18 46Z');
  b.metal('M14 41Q48 23 86 41Q50 80 14 41Z', b.aco);
  b.linha('M20 41Q50 29 80 41Q50 71 20 41Z', 1.6, b.luz.chama);
  b.tinta('M23 42Q50 32 77 42Q50 65 23 42Z', '#200b19');
  return [50, 45, 1.15];
}

function sepultamento(b: Buril): ReturnType<Brasao> {
  b.metal('M29 72L25 34Q25 15 50 7Q75 15 75 34L71 72L81 80L19 80Z');
  b.metal('M34 73L31 33Q31 22 50 14Q69 22 69 33L66 73Z', b.aco);
  b.metal('M45 22H55V31H65V39H55L51 70H49L45 39H35V31H45Z');
  b.ambos(() => {
    b.metal('M48 86L23 82L9 87L18 76L10 69L23 70L16 55L41 72L36 76Z', b.aco);
    b.sulco('M17 82L27 75L31 78L40 75M22 64L32 72M29 27L37 22');
    b.linha('M17 71L23 78L41 82', 1.4, b.luz.chama);
  });
  return [50, 42, .94];
}

function vida(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M50 88L41 80L16 84L32 73L45 67L42 53L22 45L38 45L32 33L50 53Z');
    b.metal('M39 35Q14 40 22 10Q44 14 39 35Z M31 52Q11 58 8 32Q25 32 31 52Z M40 58Q28 72 13 61Q24 45 40 58Z', b.esmalte);
    b.sulco('M25 16L36 31L42 37M11 37L27 49M19 60L35 57M24 81L42 74L49 55');
  });
  b.metal('M50 4Q69 20 50 38Q31 20 50 4Z', b.esmalte);
  b.linha('M50 11V41', 1.9, b.luz.claro);
  b.luzEm(50, 30, 28, b.luz.chama, .44);
  return [50, 44, 1.12];
}

function peregrina(b: Buril): ReturnType<Brasao> {
  b.metal('M21 59C24 36 56 25 87 12L75 33L63 36L78 35L68 45L45 47L58 52L32 55Z');
  b.tinta('M31 48L80 19L62 34L49 36L59 40Z', b.aco);
  b.metal('M10 79Q30 51 42 42Q54 78 88 48Q76 73 56 71L66 76L80 70L77 80L56 82L36 63Z', b.aco);
  b.metal('M33 54L30 76L15 88L35 81L42 71L51 85L62 90L54 77L56 65L50 52Z');
  b.sulco('M23 81L36 59M40 52L70 28M50 62L66 67L78 59M45 63L52 79');
  b.linha('M8 52Q10 29 46 29L33 25Q44 12 58 16M58 54L85 43L79 51', 1.8, b.luz.claro);
  return [42, 53, 1.07];
}

export const RAIZES: Record<Elemento, Brasao> = {
  fogo: lenha, gelo: seiva, raio: sinapse, veneno: parasita, psiquico: subterraneo,
  terra: sepultamento, trevas: RELIQUIAS.floresta, sagrado: vida, vento: peregrina,
};
