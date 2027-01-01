import type { MeshStandardMaterial } from 'three';

// Coordenadas da pose de referência em mm. As bordas são chanfradas no
// próprio acabamento e acompanham a pele até nas regiões que dobram.
const desenho = /* glsl */ `
varying vec3 vMetalKM;

float bordaKM(float d, float largura) {
  return 1. - smoothstep(-largura, largura, d);
}

// Um só metal com cavidades de grafite, face escovada e filete polido.
vec3 esmalteKM(vec3 metal, float d, float a, float escala) {
  float bisel = bordaKM(d + 7.*escala, a);
  float filete = bordaKM(abs(d + 6.*escala) - 1.3*escala, a);
  float risco = bordaKM(abs(d) - 2.1*escala, a);
  vec3 cor = metal * mix(.12, mix(.54, 1., bisel), bordaKM(d, a));
  return mix(cor, vec3(.014,.016,.025), risco) + vec3(.41,.45,.5)*filete;
}

vec3 cabecaKM(vec3 p, vec3 metal, float a) {
  float u = abs(p.x) + .52*(90.-p.z);
  float y = p.y;
  float ouvido = length(vec2(p.z+10., y-1686.));
  float testa = max(1711.+.27*u-y, u-84.+.38*(y-1730.));
  float olho = abs(y-1699.-.16*(u-32.)) + .46*abs(u-37.)-14.;
  float maxilar = 1604. + .32*u + .82*max(0.,u-55.);
  float face = max(max(y-1710.-.16*u, 1618.+.31*u-y), u-84.+.42*(1671.-y));
  float queixo = max(y-maxilar, 1564.+.51*u-y);
  float d = min(testa, min(max(face, -olho), queixo));
  vec3 cor = esmalteKM(metal, d, a, .44);
  cor *= 1. - .84*bordaKM(olho, a);
  if (p.z < 27. && ouvido < 27.) {
    float aro = min(abs(ouvido-20.)-2.6, abs(ouvido-13.)-1.);
    cor = metal * (.09+.72*bordaKM(aro,a));
    cor += vec3(.36,.045,.12)*bordaKM(abs(ouvido-9.)-.7,a);
  }
  return cor;
}

vec3 peitoKM(vec3 p, vec3 metal, float a) {
  float x = abs(p.x);
  float y = p.y;
  float base = 1260. + .57*abs(x-91.);
  float gola = 1464.+min(.54*x,34.)-.27*x;
  float recorte = max(3.+max(0.,y-1380.)*.34-x, x-187.+abs(y-1370.)*.24);
  float peito = max(recorte, max(base-y, y-gola));
  float ombro = max(max(gola+9.-y, y-1530.+.17*x), 45.-x);
  float nucleo = 1.6*x+abs(y-1442.)-42.;
  float d = min(peito, ombro);
  // A dobra diagonal divide as duas faces do peitoral. O reflexo acompanha
  // o relevo mesmo em poses em que a luz vem diretamente de cima.
  float dobra = y - 1346. - .32*x;
  vec3 cor = esmalteKM(metal, d, a, 1.35);
  cor *= mix(1., .65 + .45*smoothstep(-2.*a,2.*a,dobra), bordaKM(peito+8.,a));
  if (p.z < -60. && y > 1210.) {
    float costas = max(abs(y-1384.)-114.+.25*x, max(28.+(y-1384.)*.11-x, x-184.));
    return esmalteKM(metal,min(costas,abs(y-1355.)*.13+x-15.),a,1.2)*.78;
  }
  if (y < base) {
    float vinco = y-.72*x;
    float nervura = abs(mod(vinco-1040.,75.)-37.5)-32.;
    float abdome = max(max(nervura,x-116.+.12*(1210.-y)),y-base+10.);
    float flanco = max(abs(x-142.+.16*(1210.-y))-13., y-base+25.);
    cor = esmalteKM(metal, min(abdome,flanco), a, .84)*.42;
    cor *= mix(.63,1.,smoothstep(0.,95.,x));
  }
  if (p.z > 0. && nucleo < 14.) {
    cor = mix(cor, metal*.07, bordaKM(nucleo-9.,a));
    vec3 cristal = mix(vec3(.52,.034,.135),vec3(1.,.27,.48),step(0.,p.x));
    cristal += .34*bordaKM(abs(nucleo+5.)-1.4,a);
    cor = mix(cor, cristal, bordaKM(nucleo,a));
  }
  return cor;
}

vec3 bracoKM(vec3 p, vec3 metal, float a) {
  float x = -p.x;
  float s = p.y-1455.;
  float ombreira = max(x-298.-.23*s, 200.-x-.06*s);
  float biceps = max(abs(x-361.+.16*s) - 48., abs(s)-84.);
  float ante = max(x-663.+.18*abs(s), 493.-x+.31*s);
  float d = min(ombreira,min(biceps,ante));
  vec3 cor = esmalteKM(metal,d,a,1.);
  if (p.z > -46.) {
    float pivo = length(vec2(x-444.,s));
    cor = mix(cor,metal*(.18+.65*bordaKM(abs(pivo-35.)-4.,a)),bordaKM(pivo-42.,a));
    float janela = max(abs(s-8.)+.12*(x-517.)-22.,abs(x-573.)-52.);
    cor = mix(cor,metal*.09,bordaKM(janela-7.,a));
    cor = mix(cor,vec3(.41,.044,.166),bordaKM(janela,a));
    cor += vec3(.42,.17,.25)*bordaKM(abs(janela+3.)-1.3,a);
  }
  return cor;
}

vec3 pernasKM(vec3 p, vec3 metal, float a) {
  float x = abs(abs(p.x)-91.);
  float y = p.y;
  float coxa = max(609.+.55*abs(x-28.)-y, x-75.);
  float joelho = max(abs(y-548.)+.56*x-60.,x-55.);
  float canela = max(max(176.+.46*x-y, y-454.-.52*x),x-40.-.13*(y-176.));
  float bota = min(max(max(y-93.+.10*p.z,x-75.),22.-y),abs(y-123.)-22.);
  float d = min(min(coxa,joelho),min(canela,bota));
  if (p.z < -85.) d = max(d,76.-abs(y-548.));
  vec3 cor = esmalteKM(metal,d,a,1.);
  float pivo = length(vec2(y-546.,p.z+34.));
  if (x>53.) cor = mix(cor,metal*(.16+.75*bordaKM(abs(pivo-25.)-4.,a)),bordaKM(pivo-34.,a));
  return cor;
}

vec3 acabamentoKM(vec3 p, vec3 metal) {
  float a = clamp(.42*length(fwidth(p)), .55, 7.);
  vec3 cor = metal;
  if (p.y < 940.) cor = pernasKM(p,metal,a);
  else if (p.x < -680.) cor = metal*mix(.09,.67,smoothstep(1.,22.,abs(p.y-1448.)));
  else if (p.x < -183. && p.y > 1290.) {
    cor = bracoKM(p,metal,a);
    if (p.x > -218.) cor = mix(peitoKM(p,metal,a), cor, smoothstep(183.,218.,-p.x));
  }
  else if (p.y > 1602. || (p.y > 1565. && p.z > 47.)) cor = cabecaKM(p,metal,a);
  else if (p.y > 1520. && abs(p.x)<105.) cor = esmalteKM(metal,abs(mod(p.y-.55*abs(p.x),39.)-19.5)-15.,a,.55)*.38;
  else cor = peitoKM(p,metal,a);
  return cor;
}
`;

// A oficina e as arenas não compartilham um mapa de ambiente. Duas faixas
// largas e um recorte lateral simulam o reflexo de painéis claros no aço.
// A normal já passou pela pele. O reflexo acompanha a pose e a câmera.
export function polir(m: MeshStandardMaterial, construto = false): MeshStandardMaterial {
  const preparar = m.onBeforeCompile.bind(m);
  m.customProgramCacheKey = () => construto ? 'kingmachina-construto' : 'kingmachina-placa';
  m.onBeforeCompile = (programa, renderer) => {
    preparar(programa, renderer);
    if (!construto) {
      programa.vertexShader = 'varying vec3 vMetalKM;\n' + programa.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvMetalKM = position;');
      programa.fragmentShader = desenho + '\n' + programa.fragmentShader;
    }
    programa.fragmentShader = programa.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 olhoKM = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      vec3 rKM = reflect(-olhoKM, normal);
      float hKM = dot(rKM, vec3(.36, .93, 0.));
      float faixaKM = 1. - smoothstep(.025, .29, abs(hKM - .39));
      float bordoKM = 1. - smoothstep(.015, .135, abs(rKM.x + .72));
      float ceuKM = smoothstep(-.23, .36, rKM.y);
      float fresnelKM = 1. - max(0., dot(olhoKM, normal));
      vec3 ambienteKM = mix(vec3(.08,.105,.16), vec3(.56,.68,.81), ceuKM);
      ambienteKM += vec3(1.,.99,.98) * (.95*faixaKM + .67*bordoKM + .6*fresnelKM*fresnelKM);
      outgoingLight += ambienteKM * diffuseColor.rgb * metalnessFactor;
      ${construto ? '' : 'outgoingLight = acabamentoKM(vMetalKM * 1000., outgoingLight);'}
      #include <opaque_fragment>
    `);
  };
  return m;
}
