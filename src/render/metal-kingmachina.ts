import type { MeshStandardMaterial } from 'three';

// Gravação rasa na própria superfície, na pose original. A largura mínima
// filtrada preserva o traço com o personagem pequeno na arena.
const gravacao = `
  vec3 km = vMetalKM;
  float xKM = abs(km.x);
  float dKM = 1.;
  if (km.z > .045 && km.y > 1.05 && km.y < 1.52) {
    float eixo = abs(km.y - 1.396 - .52*xKM);
    float ponta = abs(km.y - 1.255 - .48*xKM);
    dKM = min(max(eixo, xKM-.159),max(ponta,xKM-.167));
    float nucleo = xKM + .68*abs(km.y-1.399);
    dKM = min(dKM,abs(nucleo-.026));
    if (nucleo < .015) outgoingLight = vec3(.82,.27,.46);
  } else if (km.x < -.29 && km.y > 1.31) {
    float pulso = abs(km.x + .625 + (km.y-1.455)*.38);
    dKM = min(pulso, abs(km.x + .517 - (km.y-1.455)*.48));
  } else if (km.y < .51 && km.z > -.015) {
    dKM = max(abs(abs(xKM-.091) - .136*(km.y-.16)),max(.19-km.y,km.y-.46));
  }
  float larguraKM = max(.001, fwidth(dKM));
  outgoingLight *= 1. - .72*(1. - smoothstep(.002, .004+larguraKM, dKM))*min(1., .01/larguraKM);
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
      programa.fragmentShader = 'varying vec3 vMetalKM;\n' + programa.fragmentShader;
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
      ${construto ? '' : gravacao}
      #include <opaque_fragment>
    `);
  };
  return m;
}
