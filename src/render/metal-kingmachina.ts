import type { MeshStandardMaterial } from 'three';

// A oficina e as arenas não compartilham um mapa de ambiente. Duas faixas
// largas e um recorte lateral simulam o reflexo de painéis claros no aço.
// A normal já passou pela pele. O reflexo acompanha a pose e a câmera.
export function polir(m: MeshStandardMaterial, construto = false): MeshStandardMaterial {
  const preparar = m.onBeforeCompile.bind(m);
  m.customProgramCacheKey = () => construto ? 'kingmachina-construto' : 'kingmachina-placa';
  m.onBeforeCompile = (programa, renderer) => {
    preparar(programa, renderer);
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
      // Limita o pico dos reflexos das luzes diretas sem achatar o grafite.
      outgoingLight = outgoingLight / (vec3(1.) + .54 * outgoingLight);
      outgoingLight += ambienteKM * diffuseColor.rgb * metalnessFactor * .82;
      #include <opaque_fragment>
    `);
  };
  return m;
}
