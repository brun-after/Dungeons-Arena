import * as THREE from 'three';
import contornos from '../../data/contornos-inventario.json';
const perfis: Readonly<Record<string, number[][]>> = contornos;
export const temDesenho = (id: string | undefined): id is string => !!id && Object.hasOwn(perfis, id);
export class AcervoEquipado {
  private readonly armas = new Map<string, THREE.Group>();
  private readonly borda = new THREE.MeshStandardMaterial({ color: 0x413931, metalness: 0.08, roughness: 0.87 });
  private readonly geometrias = new Map<string, THREE.BufferGeometry>();
  private readonly materiais = new Map<string, THREE.MeshStandardMaterial>();
  constructor(private readonly textura: (id: string) => THREE.Texture | undefined) { }
  instanciar(chave: string, construir: () => THREE.Group): THREE.Group {
    let original = this.armas.get(chave);
    if (!original) {
      original = construir();
      this.armas.set(chave, original);
    }
    return original.clone();
  }
  material(id: string): THREE.MeshStandardMaterial {
    let mat = this.materiais.get(id);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ map: this.textura(id) ?? null, color: 0xcccccc, roughness: 0.78, metalness: 0.06, side: THREE.DoubleSide, alphaTest: 0.25 });
      this.materiais.set(id, mat);
    }
    return mat;
  }
  /** 14/12/2026: o forro da capa, a mesma arte num tom mais escuro, com o vento do ator (forro-da-capa.ts). */
  forro(id: string): THREE.MeshStandardMaterial {
    const chave = 'forro:' + id;
    let mat = this.materiais.get(chave);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ map: this.textura(id) ?? null, color: 0x6e6862, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
      mat.userData.vento = true;
      this.materiais.set(chave, mat);
    }
    return mat;
  }
  superficieDeCabeca(id: string): THREE.MeshStandardMaterial {
    const chave = 'painel:' + id;
    let material = this.materiais.get(chave);
    if (!material) {
      material = new THREE.MeshStandardMaterial({
        map: this.textura(id) ?? null, side: THREE.DoubleSide,
        color: id.includes('capuz') ? 0xc5bcb1 : 0x969297,
        metalness: id.includes('capuz') ? 0.02 : 0.24,
        roughness: id.includes('capuz') ? 0.90 : 0.66,
      });
      this.materiais.set(chave, material);
    }
    return material;
  }
  // Frente, verso e bisel compartilham o recorte, inclusive vãos de aros e correntes.
  relevo(id: string, espessura: number): THREE.Mesh {
    const chave = id + '/' + String(espessura);
    let geo = this.geometrias.get(chave);
    if (!geo) {
      const caminho = new THREE.ShapePath();
      for (const anel of perfis[id] ?? []) {
        for (let i = 0; i < anel.length; i += 2) {
          const x = (anel[i] ?? 0) / 96 - 0.5, y = 0.5 - (anel[i + 1] ?? 0) / 96;
          if (i === 0)
            caminho.moveTo(x, y);
          else
            caminho.lineTo(x, y);
        }
        caminho.currentPath?.closePath();
      }
      geo = new THREE.ExtrudeGeometry(caminho.toShapes(), { depth: espessura, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.005, bevelSegments: 1 });
      geo.translate(0, 0, -espessura * 0.5);
      const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
      for (let i = 0; i < pos.count; i++)
        uv.setXY(i, 0.5 + pos.getX(i), 0.5 + pos.getY(i));
      this.geometrias.set(chave, geo);
    }
    return new THREE.Mesh(geo, [this.material(id), this.borda]);
  }
  destruir(): void {
    const usados = new Set<THREE.Material | THREE.BufferGeometry>([...this.materiais.values(), ...this.geometrias.values(), this.borda]);
    for (const arma of this.armas.values())
      arma.traverse(obj => {
        if (!(obj instanceof THREE.Mesh))
          return;
        const material = obj.material as THREE.Material | THREE.Material[];
        const materiais = Array.isArray(material) ? material : [material];
        for (const recurso of [obj.geometry as THREE.BufferGeometry, ...materiais])
          if (!usados.has(recurso)) {
            recurso.dispose();
            usados.add(recurso);
          }
      });
    this.armas.clear();
    this.borda.dispose();
    for (const g of this.geometrias.values())
      g.dispose();
    for (const m of this.materiais.values())
      m.dispose();
  }
}
