// Os shaders do chão tomado por um elemento na cena 3D (14/12/2026, D-226). A mancha fica no chão do mundo (segue o
// relevo, a profundidade recorta quem pisa nela e a noite a escurece); o desenho é feito na placa, por ruído, como a
// fumaça da ira (fumaca-ira.ts), e não mais o desenho 2D do Pixi por cima da cena:
// - fogo: o chão queimado com as rachaduras em brasa que pulsam e as brasas soltas;
// - gelo: a geada em facetas, as pepitas de gelo e o brilho que corre;
// - raio: o chão chamuscado e os raios que mudam de lugar;
// - veneno e pântano: a poça com o reflexo que anda e as bolhas que crescem e estouram;
// - trevas: a mancha roxa que gira devagar; psíquico: as ondas que se abrem; vento: as faixas em espiral;
// - terra: a lama rachada com pedrinhas; sagrado e cura: o brilho dourado e o anel; névoa: a neblina que anda.
// Os tipos do que sobe (as chamas, a fumaça, a neblina e as fagulhas) ficam numa malha só, de frente para a câmera.

/** O número de cada matéria no shader do chão. */
export const TIPO_DO_CHAO = { fogo: 0, gelo: 1, raio: 2, veneno: 3, psiquico: 4, terra: 5, trevas: 6, sagrado: 7, vento: 8, pantano: 9, nevoa: 10, cura: 11 } as const;

export const RUIDO = `
  float hash(vec2 v) {
    vec3 q = fract(v.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float ruido(vec2 v) {
    vec2 i = floor(v), f = fract(v);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), f.x), f.y);
  }
  float fbm(vec2 v) {
    return .55 * ruido(v) + .3 * ruido(v * 2.1 + 3.7) + .15 * ruido(v * 4.3 - 1.3);
  }
`;

export const VERTICE_DO_CHAO = `
  attribute vec2 local;
  varying vec2 vP;
  void main() {
    vP = local;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FRAGMENTO_DO_CHAO = `
  uniform float uT, uSemente, uRaio, uAlfa, uLuz, uTipo, uQuadrada;
  uniform vec3 uFundo, uMeio, uBorda;
  varying vec2 vP;
  ${RUIDO}
  // A célula mais perto (x), a segunda (y) e o sorteio da mais perto (z).
  vec3 voronoi(vec2 x) {
    vec2 n = floor(x), f = fract(x);
    float f1 = 8.0, f2 = 8.0, id = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + vec2(hash(n + g), hash(n + g + 19.19)) - f;
      float d = dot(r, r);
      if (d < f1) { f2 = f1; f1 = d; id = hash(n + g + 5.3); } else if (d < f2) f2 = d;
    }
    return vec3(sqrt(f1), sqrt(f2), id);
  }
  bool eh(float k) { return abs(uTipo - k) < .5; }
  void main() {
    vec2 p = vP;
    float t = uT;
    float R = uRaio + 0.5;
    float ang = atan(p.y, p.x);
    float metr = uQuadrada > .5 ? pow(pow(abs(p.x), 4.0) + pow(abs(p.y), 4.0), .25) : length(p);
    vec2 sp = p + uSemente * 7.13;
    float n = fbm(sp * .9 + vec2(0.0, t * .05));
    float d = metr / R;
    float borda = d + .18 * (n - .5) + .03 * sin(ang * 3.0 + uSemente) + .015 * sin(t * 1.1 + ang * 2.0);
    float forma = 1.0 - smoothstep(.84, 1.0, borda);
    if (forma <= .002) discard;
    float aro = smoothstep(.72, .97, borda) * forma;
    vec3 cor = mix(uFundo, uMeio, n);
    float a = .6;
    vec3 brilho = vec3(0.0);
    if (eh(0.0)) {
      vec3 v = voronoi(sp * 1.6);
      float racha = 1.0 - smoothstep(0.0, .09, v.y - v.x);
      float calor = fbm(sp * 2.0 + vec2(0.0, -t * .6));
      float treme = .6 + .4 * ruido(sp * 3.0 + t * 3.0);
      cor = mix(uFundo, uMeio, n * .8);
      a = .8;
      brilho = vec3(1.0, .36, .05) * racha * (.5 + .9 * calor) * treme * 1.3;
      brilho += vec3(1.0, .5, .12) * pow(calor, 3.0) * .55 * (1.0 - d);
      float brasa = smoothstep(.13, 0.0, v.x) * step(.68, v.z) * (.5 + .5 * sin(t * 4.0 + v.z * 30.0));
      brilho += vec3(1.0, .72, .3) * brasa;
      brilho += uBorda * aro * .3 * treme;
    } else if (eh(1.0)) {
      vec3 v = voronoi(sp * 2.4);
      float aresta = 1.0 - smoothstep(0.0, .05, v.y - v.x);
      cor = mix(uFundo, uMeio, .35 + .65 * v.z);
      cor = mix(cor, vec3(.95, 1.0, 1.0), aresta * .8);
      a = .74 * (1.0 - .3 * d);
      vec3 w = voronoi(sp * 2.6 + 11.0);
      float pepita = smoothstep(.3, .14, w.x) * step(.5, w.z);
      cor = mix(cor, vec3(.86, .96, 1.0), pepita);
      a = max(a, pepita * .95);
      float cintila = pow(hash(floor(sp * 14.0) + floor(t * 3.0)), 60.0);
      brilho = vec3(.9, .97, 1.0) * (cintila * 1.4 + pepita * .2 * (.5 + .5 * sin(t * 3.0 + w.z * 20.0)));
    } else if (eh(2.0)) {
      a = .55;
      float k = floor(t * 8.0);
      vec2 w = sp * 1.2 + vec2(fbm(sp * 2.0 + k) * 1.5);
      float l = abs(fbm(w + k * 1.7) - .5);
      float aceso = step(.3, hash(vec2(k, uSemente)));
      brilho = vec3(.78, .88, 1.0) * (1.0 - smoothstep(0.0, .025, l)) * aceso * 1.6;
      brilho += vec3(.4, .5, 1.0) * (1.0 - smoothstep(0.0, .12, l)) * aceso * .35;
      brilho += uBorda * aro * .25;
    } else if (eh(3.0) || eh(9.0)) {
      cor = mix(uFundo, uMeio, fbm(sp * 1.5 + t * .08));
      cor += uBorda * pow(ruido(sp * 3.0 + vec2(t * .3, -t * .2)), 4.0) * .35;
      a = .8;
      vec2 g = sp * 1.7;
      vec2 id = floor(g);
      float h = hash(id);
      float fase = fract(t * .6 + h * 7.0);
      vec2 o = fract(g) - .5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .4;
      float q = length(o);
      if (h > .35) {
        if (fase < .85) {
          float rb = .06 + .26 * fase / .85;
          float dentro = smoothstep(rb, rb - .03, q);
          cor = mix(cor, uMeio * 1.4, dentro * .75);
          cor += uBorda * (1.0 - smoothstep(0.0, .035, abs(q - rb))) * .8;
          brilho += uBorda * smoothstep(rb * .4, 0.0, length(o - vec2(-rb * .35, rb * .35))) * dentro * .45;
        } else {
          float k = (fase - .85) / .15;
          cor += uBorda * (1.0 - smoothstep(0.0, .03, abs(q - (.32 + .15 * k)))) * (1.0 - k) * .6;
        }
      }
    } else if (eh(4.0)) {
      a = .45;
      float onda = pow(.5 + .5 * sin(d * 18.0 - t * 4.0 + n * 3.0), 8.0);
      brilho = uBorda * onda * .7 * (1.0 - d * .5) + uBorda * aro * .3;
    } else if (eh(5.0)) {
      vec3 v = voronoi(sp * 1.3);
      float racha = 1.0 - smoothstep(0.0, .06, v.y - v.x);
      cor = mix(uFundo, uMeio, .3 + .7 * fbm(sp * 3.0)) * (1.0 - racha * .65);
      vec3 w = voronoi(sp * 4.0);
      cor = mix(cor, vec3(.62, .52, .38), smoothstep(.18, .1, w.x) * step(.75, w.z));
      a = .85;
    } else if (eh(6.0)) {
      // Gira o ponto em volta do centro da mancha (e só então desloca pela semente).
      float giro = t * .12 + d * 1.2;
      vec2 q = mat2(cos(giro), -sin(giro), sin(giro), cos(giro)) * p + uSemente * 7.13;
      float tento = smoothstep(.4, .75, fbm(q * 1.1 + vec2(t * .08)));
      cor = mix(uFundo, uMeio, tento);
      a = .82;
      brilho = uBorda * (pow(tento, 3.0) * .35 + aro * .45 * (.6 + .4 * sin(t * 2.0)));
    } else if (eh(7.0) || eh(11.0)) {
      a = .42;
      float anel = 1.0 - smoothstep(0.0, .025, abs(d - .8));
      float marcas = step(.55, fract(ang * 12.0 / 6.2832 + t * .05));
      float cintila = pow(hash(floor(sp * 9.0) + floor(t * 2.0)), 40.0);
      brilho = uBorda * (anel * (.35 + .35 * marcas) + (1.0 - d) * .22 + cintila * .9);
    } else if (eh(8.0)) {
      float faixa = smoothstep(.82, 1.0, sin(ang * 3.0 + log(metr + .2) * 5.0 - t * 3.0 + n * 2.0));
      a = .25 + faixa * .4;
      brilho = uBorda * faixa * .35;
    } else {
      cor = mix(uFundo, uMeio, fbm(sp * 1.2 + vec2(t * .15, t * .07)));
      a = .25 + .4 * fbm(sp * 2.0 - t * .1);
    }
    gl_FragColor = vec4(cor * uLuz + brilho, clamp(a, 0.0, 1.0) * forma * uAlfa);
    #include <colorspace_fragment>
  }
`;

export const TIPO_DO_QUE_SOBE = { pavio: -1, chama: 0, fumaca: 1, neblina: 2, fagulha: 3, trevas: 4 } as const;

export const VERTICE_DO_QUE_SOBE = `
  attribute vec4 sobe;
  attribute vec4 tinta;
  varying vec2 p;
  varying vec4 vSobe;
  varying vec4 vTinta;
  void main() {
    vSobe = sobe;
    vTinta = tinta;
    p = uv * 2.0 - 1.0;
    vec4 centro = modelViewMatrix * instanceMatrix[3];
    if (sobe.y > 3.5) {
      // A base nasce no chão. Esticar a partir dela evita cortar a
      // metade inferior da fumaça na profundidade do terreno.
      centro.xy += vec2(position.x * 1.24, uv.y * (1.08 + .42 * sobe.x)) * sobe.w;
    } else {
      float alto = sobe.y < -.5 ? 1.82 : sobe.y < .5 ? 1.35 : sobe.y > 1.5 && sobe.y < 2.5 ? .45 : 1.0;
      centro.xy += position.xy * vec2(1.0, alto) * sobe.w;
    }
    gl_Position = projectionMatrix * centro;
  }
`;

export const FRAGMENTO_DO_QUE_SOBE = `
  uniform float uT;
  varying vec2 p;
  varying vec4 vSobe;
  varying vec4 vTinta;
  ${RUIDO}
  void main() {
    float fase = vSobe.x, tipo = vSobe.y, semente = vSobe.z;
    float vida = smoothstep(0.0, .15, fase) * (1.0 - smoothstep(.55, 1.0, fase));
    vec3 cor = vTinta.rgb;
    float a = 0.0;
    if (tipo < -.5) {
      // Na silhueta do golem a labareda precisa desaparecer dos dois lados.
      // A corrente quente se estreita, entorta e se rompe em línguas menores.
      float y = p.y * .5 + .5;
      vec2 q = vec2(p.x * 1.85 + semente, y * 3.1 - fase * 1.8 - uT * 1.34);
      float curva = ruido(q * .84) - .5;
      float x = abs(p.x + curva * (.4 + .66 * y));
      float calor = .65 * ruido(q * 1.23 + curva) + .35 * ruido(q * 3.2);
      float f = 1.0 - x * 1.11 - y * .83 + (calor - .48) * 1.22;
      float borda = smoothstep(.0, .25, y) * (1.0 - smoothstep(.7, 1.0, y)) *
        (1.0 - smoothstep(.58, 1.0, abs(p.x)));
      cor = mix(vec3(1.0,.024,.001),vec3(1.0,.32,.018),smoothstep(.25,.63,f));
      cor = mix(cor,vec3(1.0,.93,.48),smoothstep(.63,1.10,f));
      a = smoothstep(.12,.53,f) * borda * vida;
    } else if (tipo < .5) {
      float y = p.y * .5 + .5;
      float x = p.x + .18 * sin(y * 5.0 + uT * 9.0 + semente * 10.0) * y;
      float w = mix(.85, .06, y);
      float n = ruido(vec2(x * 4.0, y * 3.0 - uT * 4.0 + semente * 5.0));
      float corpo = (1.0 - smoothstep(w * .5, w, abs(x))) * smoothstep(0.0, .1, y) * smoothstep(.2, .6, n + (1.0 - y) * .55);
      float miolo = corpo * (1.0 - smoothstep(0.0, .45, y)) * (1.0 - smoothstep(0.0, w * .45, abs(x)));
      cor = mix(vec3(1.0, .32, .05), vec3(1.0, .88, .45), miolo);
      a = corpo * vida;
    } else if (tipo < 2.5) {
      vec2 q = p * vec2(1.1, .95);
      q.x += .15 * sin(q.y * 4.0 + semente + uT * 2.0);
      float n = .65 * ruido(q * 2.3 + vec2(semente, -fase * 2.0)) + .35 * ruido(q * 5.0 + uT);
      a = (1.0 - smoothstep(.15, 1.0, length(q))) * smoothstep(.2, .8, n) * vida * (tipo > 1.5 ? .5 : .6);
    } else if (tipo > 3.5) {
      // Duas escalas de turbulência sobem pela coluna. A fumaça densa
      // absorve a luz, o violeta aparece nas dobras mais finas.
      float y = .5 + .5 * p.y;
      vec2 q = vec2(p.x * 1.65 + semente, y * 3.8 - fase * 2.4);
      float curva = fbm(q + semente) - .5;
      float x = p.x + curva * .8 + sin(y * 6.0 + semente - fase * 4.0) * .15;
      float n = fbm(q * 1.55 + curva * 1.8);
      float densidade = n + .22 - abs(x) * (.8 - y * .35);
      float borda = (1.0 - smoothstep(.52, 1.0, abs(p.x))) * smoothstep(0.0, .28, y) * (1.0 - smoothstep(.42, 1.0, y));
      cor = mix(cor, vec3(.002, .001, .005), smoothstep(.26, .78, densidade + curva * .72));
      a = borda * smoothstep(.04, .72, densidade) * (.62 + .38 * n) * vida;
    } else {
      float r = length(p);
      a = (1.0 - smoothstep(0.0, .5, r)) * vida;
      cor = mix(cor, vec3(1.0), 1.0 - smoothstep(0.0, .2, r));
    }
    gl_FragColor = vec4(cor, a * vTinta.a);
    #include <colorspace_fragment>
  }
`;
