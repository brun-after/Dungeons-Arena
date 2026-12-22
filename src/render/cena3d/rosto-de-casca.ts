import * as T from 'three';
import type { TipoArvore } from '../../entities/arvore';

// Cada coluna segue uma fibra da raiz à forquilha. Mais amostras na frente
// permitem cavar as pálpebras, a pupila e a boca na mesma superfície.
const FIBRAS = [
  0, .013, .024, .04, .059, .07, .08, .095, .11, .121, .132, .15, .17, .188,
  .202, .215, .226, .237, .252, .263, .272, .26, .21, .13, 0,
];
const SUAVE = T.MathUtils.smoothstep;
const OLHOS = { raivosa: 0xff701b, cacadora: 0x85eadd, pacifica: 0xc1fa64, fujona: 0xffecac };

export function rostoDeCasca(tipo: TipoArvore, casca: T.Color): T.BufferGeometry {
  const pontos: number[] = [], tintas: number[] = [], uv: number[] = [], indices: number[] = [];
  const assustada = tipo === 'fujona', brava = tipo === 'raivosa', feliz = tipo === 'pacifica';
  const iris = new T.Color(OLHOS[tipo]);
  const escuro = new T.Color(0x170b08), breu = new T.Color(0x080406);
  const pupila = brava ? new T.Color(0xfff4b3) : breu;
  const lingua = new T.Color(0xd55332);

  // A seção oval envolve o tronco. A altura acompanha a profundidade
  // para que a câmera isométrica enxergue o fundo das cavidades.
  function fibra(x: number, i: number, lado: number) {
    const fim = i - 20; // As quatro últimas fibras fecham o dorso.
    const z = fim > 0 ? .052 - .25 * Math.sin(fim * Math.PI / 8)
      : .052 + .31 * Math.sqrt(Math.max(0, 1 - (x / .272) ** 2));
    const veio = Math.sin(i * 2.37 + lado * .38) * .011 + Math.cos(i * 1.1) * .008;
    const frente = 1 - SUAVE(i, 16, 20);
    const eixo = lado * i / (FIBRAS.length - 1);

    function ponto(y: number, relevo: number, luz: number, cor = casca, largura = 1, sulco = 1) {
      const r = relevo * frente + veio * (1 + (sulco - 1) * frente);
      const px = lado * x * (largura + r * 1.25);
      const pz = z * largura + r;
      pontos.push(px, .51 + y + .42 * (pz - .31 * largura), pz);
      const madeira = (1 - frente) * 1.14;
      tintas.push(cor.r * luz * frente + casca.r * madeira, cor.g * luz * frente + casca.g * madeira,
        cor.b * luz * frente + casca.b * madeira);
      // Quadrante de casca do atlas da própria árvore, com veios verticais.
      uv.push(.75 + eixo * .235 + Math.sin(13 * y + 27 * eixo) * .004, .517 + (y + .5) * .415);
    }

    const lateral = fim > 0 ? .28 : x;
    const raiz = .5 + .5 * Math.cos(eixo * 32 + 1);
    const u = Math.min(1, lateral / (assustada ? .098 : .155));
    const abertura = 1 - SUAVE(lateral, assustada ? .08 : .126, assustada ? .104 : .165);
    const boca = assustada ? -.17 : feliz ? -.184 + .087 * u * u : -.116 - (brava ? .086 * u * u : 0);
    const raio = .009 + (assustada ? .081 : .026) * Math.sqrt(1 - u * u);
    const canto = Math.min(1, abertura * 1.6);
    const labio = boca - raio;
    ponto(-.48, .015 * raiz, .85, casca, .46 + .24 * raiz, .25);
    ponto(-.39 + veio, .016, 1.22, casca, .71 + .16 * raiz);
    ponto(labio - .075, .023, 1.05, casca, .9 + raiz * .05);
    ponto(labio - .026, .039 * abertura, 1.85, casca, .97);
    ponto(labio, .021 * abertura, 1.1 - .65 * abertura);
    ponto(labio + .005, -.022 * canto, 1, canto ? escuro : casca);
    ponto(boca - raio * .59, -.035 * canto, 1.7, assustada && x < .064 ? lingua : canto ? breu : casca);
    ponto(boca - raio * .23, -.041 * canto, 1, canto ? breu : casca);
    ponto(boca + raio * .83, -.032 * canto, 1, canto ? breu : casca);
    ponto(boca + raio, .013 * abertura, 1 - .74 * abertura);
    ponto(boca + raio + .022, .026 * abertura, 1.28);

    // A dobra sob o olho une o nariz à lateral do tronco.
    const t = T.MathUtils.clamp((lateral - .11) / .092, -1, 1);
    const olho = 1 - SUAVE(Math.abs(lateral - .11), .084, .109);
    const centro = (assustada ? .09 : .066) + (brava ? .051 * t : feliz ? -.067 * t * t : 0);
    const h = .008 + (assustada ? .089 : feliz ? .016 : .041) * Math.sqrt(1 - t * t);
    const baixo = centro - h, alto = centro + h;
    const nariz = 1 - SUAVE(lateral, 0, .052);
    const orbita = -.033 * olho + .035 * nariz;
    const dentro = Math.abs(t) < .98;
    const cor = dentro ? iris : olho ? escuro : casca;
    const distancia = Math.abs(x - .095);
    const fenda = !feliz && distancia < (assustada ? .029 : .018);
    const meiaPupila = h * (fenda ? .61 - .32 * (distancia / (assustada ? .026 : .015)) ** 2 : .52);
    const foco = fenda ? pupila : cor;
    const brilho = dentro ? (brava ? 2.6 : 3.25) : 1;
    ponto(baixo - .039, .021 + .052 * nariz, 1.52);
    ponto(baixo - .021, .023 + .028 * nariz, 1.8);
    ponto(baixo - .007, orbita, 1, olho ? escuro : casca, 1, .3);
    ponto(baixo + .003, orbita + .004, brilho * .7, cor, 1, .1);
    ponto(centro - meiaPupila, orbita + .015, brilho, foco, 1, .1);
    ponto(centro, orbita + .019, brilho * 1.4, foco, 1, .1);
    ponto(centro + meiaPupila, orbita + .014, brilho, foco, 1, .1);
    ponto(alto - .002, orbita, brilho * .52, cor, 1, .1);
    ponto(alto + .009, orbita, 1, olho ? escuro : casca, 1, .3);

    const testa = alto + .044 + (assustada ? -.028 : brava ? .029 : 0) * t;
    ponto(alto + .015, .027, .38);
    ponto(testa + .01, .045 + .042 * olho, 2.56);
    ponto(testa + .029, .031 + .018 * olho, 1.52);
    ponto(testa + .044 + veio * .5, .019, 1.2);
    ponto(.347 + veio, .009, 1.16, casca, .77 + .11 * raiz);
    ponto(.441 + veio * 2, .004, 1.28, casca, .49 + .18 * raiz);
    ponto(.58 + raiz * .10, 0, 1.24, casca, .14, .16);
  }

  for (let i = 1 - FIBRAS.length; i < FIBRAS.length - 1; i++) {
    fibra(FIBRAS[Math.abs(i)] ?? 0, Math.abs(i), Math.sign(i));
  }
  const colunas = 2 * (FIBRAS.length - 1);
  const linhas = pontos.length / (3 * colunas);
  for (let i = 0; i < colunas; i++) {
    for (let j = 0; j < linhas - 1; j++) {
      const a = i * linhas + j, b = (i + 1) % colunas * linhas + j;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pontos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(tintas, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
