// Integra o mesmo gás nos modelos vivos e na projeção de reserva do palco Pixi.
export const GAS = `
float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float ruido(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f *= f * (3. - 2. * f);
  vec3 x = vec3(1., 0., 0.), y = x.yxz, z = x.yzx;
  vec2 a = mix(vec2(hash(i), hash(i+z)), vec2(hash(i+x), hash(i+x+z)), f.x);
  vec2 b = mix(vec2(hash(i+y), hash(i+y+z)), vec2(hash(i+x+y), hash(i+x+y+z)), f.x);
  vec2 c = mix(a, b, f.y);
  return mix(c.x, c.y, f.z);
}

vec4 plasma(vec3 inicio, vec3 rumo, float tempo, bool rei) {
  vec3 d = normalize(rumo);
  vec3 face = sign(d) * vec3(.24,.5,.24) - vec3(0.,.5,0.);
  vec3 dist = (face - inicio) / (d + vec3(1e-7));
  dist = mix(vec3(1e4), dist, step(vec3(1e-5), abs(d)));
  vec3 passo = d * (min(dist.x, min(dist.y, dist.z)) / 16.);
  float calor = 0., halo = 0.;
  for (int i = 0; i < 16; ++i) {
    vec3 p = inicio + (float(i) + .5) * passo;
    float h = -p.y;
    vec3 fluxo = vec3(p.xz * 34., 4. * h - tempo * 5.);
    float n = ruido(fluxo) + .42 * ruido(fluxo * 2.35) - .71;
    // Ondas de choque sob o bocal e filamentos que se separam na cauda.
    float onda = cos(39. * h + .7 * sin(tempo * 9.) + 1.8 * n);
    vec2 centro = .028 * h * vec2(sin(6. * h - tempo * 9.), cos(9. * h - tempo * 7.));
    float r = length(p.xz - centro);
    float largura = .072 * (1. - .72*h + .085 * onda + (.32 + .9*h) * n);
    float fim = 1. - smoothstep(.44, 1., h);
    float gas = 1. - smoothstep(.0, max(.005, largura * 1.5), r);
    calor += gas * fim * (1. + .16 * onda + n) * (1. - .6 * h);
    halo += exp(-130. * r * r) * (1. + n) * fim * (1. - h);
  }
  float ds = length(passo);
  calor *= ds * 12.5;
  halo *= ds * 2.7;
  vec3 chama = rei ? vec3(1., .055, .24) : vec3(.035, .46, 1.);
  vec3 quente = rei ? vec3(1., .52, .72) : vec3(.39, .96, 1.);
  vec3 cor = chama * (halo + calor) + quente * calor * calor + vec3(smoothstep(.72, 1.48, calor));
  // Alfa pré-multiplicado para o palco transparente e para o atlas.
  return vec4(cor, min(1., max(cor.r, max(cor.g, cor.b))));
}
`;
