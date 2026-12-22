import type { Familia } from '../../combat/fusao/fenomenos';
import type { Buril } from './buril';

/** Centro e escala da joia, no espaço local de cada brasão. */
export type Brasao = (b: Buril) => [number, number, number];

/** A família que doa ocupa as duas bordas. O miolo fica livre para a condutora. */
const ornamentos: Record<Familia, string> = {
  passo: 'M49 80Q13 80 3 35Q8 45 19 45L9 26Q33 37 31 54L20 48Q25 66 49 80Z',
  dardo: 'M48 62L18 26L7 25L5 7L22 13L23 21L54 58Z M29 42L10 35L4 24L19 29Z',
  onda: 'M32 10C-4 30 0 67 36 84Q-9 76 6 36L2 41Q10 17 32 10Z',
  fio: 'M40 92C-18 75 49 36 7 15C64 31-12 70 40 92Z M30 78C9 74 0 50 9 32Q10 63 30 78Z',
  selo: 'M49 8L8 41L14 71L2 48L8 32Z M5 29L16 13L33 10Z M13 73L42 88L28 90Z',
  terreno: 'M49 85L6 76L9 60L3 37L17 51L21 64L17 24L32 43L34 69Z',
  guarda: 'M48 92Q6 77 7 34L3 19L27 28L12 31Q16 49 23 59L13 53Q22 77 48 92Z',
  espirito: 'M37 81C-11 83 1 39 15 34Q8 46 15 54C12 33 36 32 19 9C51 29 6 50 37 81Z',
};

export function ornamento(b: Buril, doacao: Familia) {
  const c = b.c;
  c.save();
  c.globalAlpha = .75;
  const d = ornamentos[doacao];
  b.ambos(() => {
    b.metal(d, b.esmalte, .75);
    b.linha(d, .7, b.luz.claro);
  });
  c.restore();
}

function asa(b: Buril): ReturnType<Brasao> {
  // As penas se sobrepõem a uma única articulação de metal, inclinada em voo.
  b.metal('M41 52Q20 46 13 75Q19 67 28 68L15 88L37 82L55 60Z', b.aco);
  b.metal('M40 62Q65 77 90 48L84 47L92 40Q64 53 45 48Z');
  b.metal('M35 58Q72 56 95 24L85 27L91 19Q57 38 32 36Z');
  b.metal('M29 56C8 40 26 22 48 21L42 25Q70 20 82 6Q69 36 43 39L42 51Z');
  b.tinta('M32 48Q24 31 56 29L44 34L35 49M40 48Q69 43 87 30Q64 53 40 54M50 62L80 54Q61 66 51 65', b.aco);
  b.metal('M19 88Q41 69 24 42Q37 31 51 34L43 45Q60 61 80 64L64 73L54 71L60 77Q35 73 19 88Z', b.aco);
  b.sulco('M26 82L41 66L60 71M28 43L40 38L36 48');
  return [41, 56, 1.07];
}

function ponta(b: Buril): ReturnType<Brasao> {
  b.metal('M46 48L10 90L52 54Z M25 64L12 65L7 83L33 56Z M17 93L35 88L39 69Z');
  b.metal('M15 52L41 28L33 30L89 11L70 67L72 59L48 85L50 54Z');
  b.tinta('M89 11L50 54L48 85L65 62L61 64Z', b.aco);
  b.tinta('M89 11L43 40L22 48L46 29L40 30Z', '#4f302b');
  b.metal('M30 38L60 32L89 11L68 40L62 70L55 52L37 64L45 46Z', b.aco, .86);
  b.sulco('M86 14L60 40M21 79L45 55M46 35L57 38M62 43L65 54');
  b.linha('M89 11L63 38', 1.4, b.luz.claro);
  return [53, 47, 1.04];
}

function remoinho(b: Buril): ReturnType<Brasao> {
  const n = b.sorte() > .5 ? 3 : 4;
  for (let i = 0; i < n; i++) b.girar(i * 360 / n, () => {
    b.metal('M37 51Q36 27 63 23Q51 16 28 23Q57 1 86 28L80 28Q91 37 87 54C76 27 45 36 37 51Z');
    b.tinta('M45 38C65 17 79 28 85 44Q70 28 45 38', b.aco);
    b.linha('M52 15Q71 11 85 22L81 17L92 26M50 10L60 9', 1.2, b.luz.claro);
    b.linha('M48 36Q70 19 84 40', 1.1, b.luz.chama);
  });
  return [50, 50, 1.19];
}

function tear(b: Buril): ReturnType<Brasao> {
  // Duas fitas tecidas de forma alternada na agulha.
  b.metal('M50 4L58 19L50 95L42 19Z');
  b.tinta('M50 5L50 90L57 19Z', b.aco);
  const volta = () => {
    b.metal('M17 18C22 46 78 26 79 66Q76 80 56 81Q69 72 65 64C57 46 13 54 17 18Z');
    b.sulco('M21 29C29 43 80 39 71 69');
    b.metal('M20 39Q25 11 55 21Q37 21 32 32Z', b.aco);
    b.linha('M24 37C-2 66 80 58 72 86', 1.3, b.luz.claro);
  };
  volta();
  b.girar(180, volta);
  b.sulco('M50 12V34M50 65V84');
  return [50, 50, 1.02];
}

function olho(b: Buril): ReturnType<Brasao> {
  b.metal('M50 7L86 50L50 93L14 50Z', b.aco);
  b.ambos(() => {
    b.metal('M50 9L45 30L24 43L36 29L27 14L40 24Z');
    b.metal('M50 92L30 64L44 71Z');
    b.linha('M29 69L41 83M32 42L18 23L19 36', 1.6);
  });
  b.metal('M6 46Q18 46 29 37Q50 20 76 39Q86 47 94 46Q81 66 52 71Q23 70 6 46Z');
  b.tinta('M14 49Q49 18 85 49Q51 84 14 49Z', '#100d15');
  b.ambos(() => {
    b.linha('M18 49Q28 41 41 40M22 52Q32 60 39 60', 1.5, b.luz.claro);
    b.sulco('M11 46L27 62L47 69');
  });
  return [50, 49, 1.22];
}

function picaretas(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M15 33L34 42L45 77L22 68L22 59Z', b.aco);
    b.metal('M23 14L40 32L51 78L34 69L25 43L29 47Z');
    b.tinta('M23 14L40 32L51 78L36 55Z', b.aco);
    b.metal('M8 69L19 60L45 72L49 89L28 84Z', b.aco);
    b.sulco('M15 69L35 75L45 84M22 77L33 79');
  });
  b.metal('M50 4L64 33L58 47L62 45L50 84L37 41L40 41L36 32Z');
  b.tinta('M50 5L50 78L60 47L56 49L63 33Z', b.aco);
  b.sulco('M50 13V43M44 34L50 39L56 34');
  return [50, 58, 1.06];
}

function escudo(b: Buril): ReturnType<Brasao> {
  b.metal('M50 8Q72 26 87 19L81 54L76 52Q74 75 50 92Q26 75 24 52L19 54L13 19Q28 26 50 8Z');
  b.metal('M50 16Q68 29 79 26Q74 66 50 85Q26 66 21 26Q32 29 50 16Z', b.aco);
  b.ambos(() => {
    b.metal('M50 13L43 37L26 31L32 44L25 46L37 52L33 56L45 58L50 83Z');
    b.tinta('M29 34L47 43L46 54L38 44Z', b.aco);
    b.sulco('M24 29L30 51Q32 62 46 75L43 66L47 70');
    b.linha('M20 26L27 29M39 23L45 19', 1.6);
  });
  return [50, 46, 1.15];
}

function mascara(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M37 48C10 49 5 18 31 8Q9 42 41 31Z');
    b.sulco('M21 17Q10 40 36 41M15 25L21 26M16 33L24 31M22 42L28 34');
    b.metal('M20 36L29 66L35 68L30 82L47 65L36 42Z', b.aco);
  });
  b.metal('M50 17L69 29L67 44L78 48L68 62L62 65L58 80L50 91L42 80L38 65L32 62L22 48L33 44L31 29Z');
  b.ambos(() => {
    b.tinta('M26 47L45 53L46 62L33 58Z M50 58L39 70L44 80Z M50 66L47 77L50 86Z', '#110a15');
    b.linha('M31 51L41 55L43 59', 2.3, b.luz.chama);
    b.linha('M32 51L40 55', 1.1, b.luz.claro);
    b.sulco('M36 39L36 31L45 24M29 46L44 51M33 62L42 63L39 67');
  });
  return [50, 35, .93];
}

export const BRASOES: Record<Familia, Brasao> = {
  passo: asa, dardo: ponta, onda: remoinho, fio: tear,
  selo: olho, terreno: picaretas, guarda: escudo, espirito: mascara,
};
