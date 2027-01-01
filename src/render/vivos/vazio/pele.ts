import * as THREE from 'three';

/** Suaviza só a pele, na própria passada do corpo. A distância entre a
 * silhueta e o centro mais denso acompanha a escala do modelo e a pose dos ossos. */
export class PeleDoEspetro extends THREE.MeshStandardMaterial {
  constructor(color = 0x080714, side: THREE.Side = THREE.FrontSide) {
    super({ color, side, roughness: .98, metalness: .9, transparent: true, opacity: .94, alphaTest: .012 });
  }

  override onBeforeCompile(shader: Parameters<THREE.Material['onBeforeCompile']>[0]): void {
    // A normal já inclui a deformação do esqueleto. Estender apenas a borda
    // deixa os dedos e os detalhes internos no lugar.
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 nPele = normalize(transformedNormal);
      float escalaPele = length(modelViewMatrix[1].xyz);
      float borda = 1.0 - smoothstep(0.0, 0.73, abs(nPele.z));
      gl_Position.xy += (projectionMatrix * vec4(nPele.xy * (0.014 * escalaPele * borda), 0., 0.)).xy;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
      float incidencia = abs(normalize(vNormal).z);
      diffuseColor.a *= mix(0.08, 1.0, smoothstep(0.0, 0.76, incidencia));
      #include <alphatest_fragment>
    `).replace('#include <opaque_fragment>', `
      // Comprime os reflexos nas juntas sem clarear o centro da silhueta.
      outgoingLight = vec3(0.001, 0.0008, 0.003) + 0.48 * outgoingLight / (1.0 + 9.0 * outgoingLight);
      #include <opaque_fragment>
    `);
  }
}
