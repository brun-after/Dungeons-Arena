import * as THREE from 'three';

/** A casca acompanha os ossos. Só o avesso expandido que passa na profundidade aparece. */
export function materialDasTrevas() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessDepth,
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying float borda;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        // BackSide já inverteu a normal. A câmera ortográfica mede o mundo em células.
        vec3 n = normalize(transformedNormal);
        gl_Position.xy -= n.xy * 0.053 * vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        borda = 1.0 - smoothstep(0.0, 0.48, abs(n.z));
      }`,
    fragmentShader: `
      varying float borda;
      void main() {
        gl_FragColor = vec4(mix(vec3(0.004,0.001,0.012), vec3(0.14,0.036,0.28), borda), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
