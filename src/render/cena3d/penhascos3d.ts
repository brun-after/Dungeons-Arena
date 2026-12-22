// 22/12/2026. Um lote de rocha por bloco. Só o miolo da face ganha volume. As quatro bordas encostam
// nos dois pisos e nas faces vizinhas exatamente nas coordenadas do relevo.
import * as THREE from 'three';
import type { Fase } from '../../world/fase';
import { estiloDoPenhasco, type FaceDoPenhasco } from '../penhascos';
import { hash2 } from '../solo/ruido';

export function materialDosPenhascos() {
  return new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
}

export function penhascosDoBloco(fase: Fase, unidades: number) {
  const estilo = estiloDoPenhasco(fase);
  const rocha = new THREE.Color(estilo.rocha);
  const cume = rocha.clone().lerp(new THREE.Color(estilo.borda), fase.subsolo ? 0.2 : 0.45);
  const pos: number[] = [];
  const cores: number[] = [];
  const indices: number[] = [];

  const incluir = (f: FaceDoPenhasco) => {
    const { x, y, sul, inicio, fim, altoA, altoB, peA, peB } = f;
    const altura = Math.max(altoA - peA, altoB - peB);
    // Alvenaria e pequenas emendas ficam planas. Na divisa a face fica rente ao corte para
    // não invadir a região vizinha, que pode estar no mesmo nível.
    const talhar = !f.limite && altura > 0.8 && fim - inicio > 0.25 && fase.subsolo !== 'construido';
    const colunas = talhar ? 3 : 1;
    const linhas = talhar ? Math.min(7, 1 + Math.ceil(altura * 0.65)) : 1;
    const base = pos.length / 3;
    const sal = sul ? 0 : 1000;
    const frente = f.frente ? 1 : -1;
    for (let i = 0; i <= colunas; i++) {
      const lateral = i === 0 || i === colunas;
      const u = lateral ? i / colunas : (i + (hash2(x, y, sal + i) - 0.5) * 0.58) / colunas;
      const t = inicio + (fim - inicio) * u;
      const topo = altoA + u * (altoB - altoA);
      const pe = peA + u * (peB - peA);
      for (let j = 0; j <= linhas; j++) {
        const s = sal + i * 40 + j * 4;
        const miolo = !lateral && j !== 0 && j !== linhas;
        const v = miolo ? (j + (hash2(x, y, s) - 0.5) * 0.56) / linhas : j / linhas;
        const h = (topo + (pe - topo) * v) * unidades;
        const avanco = miolo ? frente * Math.min(0.19, (topo - pe) * unidades * 0.26) * (0.25 + hash2(x, y, s + 1) * 0.75) : 0;
        pos.push(x + (sul ? t : avanco), h, y + (sul ? avanco : t));
        const cor = j === 0 ? cume : rocha;
        // A luz recorta as lascas. O pé e as juntas de cada estrato são mais escuros.
        const luz = (2.15 - v * 1.3) * (0.83 + hash2(x, y, s + 2) * 0.37);
        cores.push(cor.r * luz, cor.g * luz, cor.b * luz);
      }
    }
    for (let i = 0; i < colunas; i++) for (let j = 0; j < linhas; j++) {
      const a = base + i * (linhas + 1) + j;
      const b = a + linhas + 1;
      // Em uma ponta de altura zero o último quadrilátero já é um triângulo.
      if (i !== 0 || altoA !== peA) indices.push(a, a + 1, b);
      if (i !== colunas - 1 || altoB !== peB) indices.push(b, a + 1, b + 1);
    }
  };

  const malha = () => {
    if (!indices.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };
  return { incluir, malha };
}
