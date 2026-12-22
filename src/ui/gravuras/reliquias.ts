import type { Extraordinaria } from '../../combat/fusao/extraordinarias';
import type { Brasao } from './brasoes';
import type { Buril } from './buril';

function floresta(b: Buril): ReturnType<Brasao> {
  // Galhos secos em forma de garras. As raízes voltam para dentro em torno do fruto.
  b.ambos(() => {
    b.metal('M49 89Q39 72 19 85L25 78L9 79L29 69L32 61L11 56L24 54L12 34L27 48L31 42L29 53L42 54L36 39L18 30L12 15L24 26L31 25L23 8L39 25L42 37L49 42Z');
    b.tinta('M19 79L39 65L43 55L38 72L34 73Z M39 39L24 30L36 34L30 19L39 30Z', b.aco);
    b.linha('M35 25L35 14L41 8M20 25L8 24M22 52L15 48L4 50M23 68L10 68L7 62', 1.7);
    b.metal('M46 85C21 69 56 61 33 36L48 47L42 23L50 7L53 56Z', b.aco);
    b.sulco('M22 81C35 67 55 85 36 43M30 72L40 70L46 53');
    b.linha('M41 58L33 60L21 52M44 73L49 83', 1.5, b.luz.chama);
  });
  b.metal('M50 31L59 53L50 92L41 53Z');
  return [50, 54, 1.18];
}

function supernova(b: Buril): ReturnType<Brasao> {
  b.luzEm(50, 50, 51, '#f33805', .84);
  for (let i = 0; i < 12; i++) {
    b.girar(30 * i, () => {
      b.metal(i % 3 === 0 ? 'M45 32L48 17L50 2L54 17L59 24L53 21L54 33Z'
        : 'M44 32Q48 15 61 12Q50 18 54 31Z', i % 2 ? b.esmalte : b.ouro, .72);
      b.linha('M41 27L42 12L40 9M57 24L63 17', 1, b.luz.claro);
    });
  }
  b.metal('M50 24A26 26 0 1 0 50 76A26 26 0 1 0 50 24Z', b.esmalte);
  b.tinta('M50 28A22 22 0 1 0 50 72A22 22 0 1 0 50 28Z', '#25060b');
  b.linha('M29 50A21 21 0 0 1 68 39M68 41A20 20 0 0 1 34 63', 2.2, '#ff8e15');
  b.linha('M31 62A23 23 0 0 1 54 28M34 66Q52 76 65 65', 1.2, b.luz.claro);
  b.luzEm(35, 35, 21, '#ff6803', 1);
  b.luzEm(67, 64, 22, '#ff4001', .92);
  return [50, 50, 1.55];
}

function retorno(b: Buril): ReturnType<Brasao> {
  b.luzEm(50, 28, 29, b.luz.chama, .66);
  b.linha('M50 14A19 7 0 1 0 50 28A19 7 0 1 0 50 14Z', 2.5, b.ouro);
  b.linha('M32 21Q50 30 68 21', 1.1, b.luz.claro);
  b.ambos(() => {
    b.metal('M43 64Q22 78 11 59L17 60L11 50L34 46Z');
    b.metal('M40 55Q11 56 5 33L19 39L24 34L40 46Z');
    b.metal('M44 59C34 29 12 49 4 11C18 29 38 15 44 59Z');
    b.tinta('M11 24Q33 28 40 45Q34 36 21 35Z M15 43L35 48L22 48Z M19 57L38 56L25 61Z', b.aco);
    b.metal('M51 49L31 35L39 53L21 48L40 63L25 72L43 68L39 79L49 66Z', b.aco);
    b.sulco('M18 29Q29 31 35 37M28 54L41 60M33 68L45 63');
  });
  b.metal('M50 7L55 44L67 54L54 59L50 94L46 59L33 54L45 44Z');
  b.sulco('M50 18V40M50 63V85');
  return [50, 53, 1.03];
}

function pacto(b: Buril): ReturnType<Brasao> {
  // O cálice é formado por duas mãos ossudas. A gota rubra fica suspensa entre elas.
  b.ambos(() => {
    b.metal('M49 92L39 81L37 73L19 63L8 36L12 18L20 13L16 33L23 47L27 47L24 36L29 24L34 20L31 35L45 52L51 76Z');
    b.tinta('M11 31L20 54L28 55L26 50L45 63L43 78L37 68L22 62Z', b.aco);
    b.metal('M11 44L20 35L27 38L37 54L31 51L23 43L22 53L38 65L44 81L24 63L19 56Z', b.aco, .8);
    b.sulco('M16 26L12 36L18 44M27 57L40 70M33 64L39 63M25 59L29 54');
    b.linha('M18 56L24 63L32 65M39 77L47 84', 2, '#ff4b43');
  });
  b.metal('M50 7C47 23 31 39 33 51C35 75 65 75 67 51C69 39 53 23 50 7Z', b.esmalte);
  b.tinta('M50 14Q49 30 37 44Q37 50 41 52L53 41Z', '#f64a36');
  b.linha('M48 25L39 43M38 56Q43 67 54 64', 1.5, '#ffae8f');
  b.metal('M38 73L50 78L62 73L50 93Z', b.aco);
  return [50, 49, 1.07];
}

function fortaleza(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M8 26L16 29L19 37L22 36L22 27L31 30L29 51L37 74L7 83L17 67L15 46Z');
    b.metal('M14 43L29 48L33 70L18 74Z', b.aco);
    b.sulco('M16 50L30 55M17 59L31 62M22 45L23 53M27 54L28 61M22 61V70');
  });
  b.metal('M26 31L26 15L34 17L35 23L42 21L50 4L58 21L65 23L66 17L74 15L74 31L68 36L69 61L82 74L50 91L18 74L31 61L32 36Z');
  b.metal('M34 40L50 32L66 40L66 63L76 73L50 85L24 73L34 63Z', b.aco);
  b.ambos(() => {
    b.metal('M23 82L38 72L41 54L36 44L35 61L25 69L34 68Z');
    b.sulco('M31 29L37 32L48 24M32 35L47 28M37 80L45 70V54M47 75V62');
    b.linha('M35 51V59M42 67V73', 1.6, b.luz.chama);
  });
  return [50, 48, 1.1];
}

function coroa(b: Buril): ReturnType<Brasao> {
  b.ambos(() => {
    b.metal('M33 64L18 46L20 22L37 40L42 62Z', b.esmalte);
    b.tinta('M20 23L32 52L21 44Z', b.luz.claro);
    b.metal('M48 76L25 82L16 55L6 28L23 42L26 51L31 34L43 55L48 47Z');
    b.tinta('M10 36L26 57L32 44L41 61L23 65Z', b.aco);
    b.metal('M24 68L29 90L35 66L39 84L47 64Z', b.esmalte);
    b.linha('M13 40L22 61M29 72L29 86', 1.2, b.luz.claro);
  });
  b.metal('M50 5L62 34L55 64L45 64L38 34Z', b.esmalte);
  b.tinta('M50 7L40 34L49 43Z', '#dcf8ff');
  b.linha('M39 34L50 42L61 34M50 42V18', 1.1, '#e5f8ff');
  b.metal('M18 60L43 54L50 41L57 54L82 60L77 78L50 71L23 78Z');
  b.ambos(() => {
    b.metal('M22 63L45 57L44 67L24 73Z', b.aco, .75);
    b.linha('M25 68L30 63L34 67L38 62', 1.9, b.luz.claro);
  });
  b.luzEm(50, 27, 17, b.luz.chama, .57);
  return [50, 61, 1];
}

export const RELIQUIAS: Record<Extraordinaria, Brasao> = {
  floresta, supernova, retorno, pacto, fortaleza, coroa,
};
