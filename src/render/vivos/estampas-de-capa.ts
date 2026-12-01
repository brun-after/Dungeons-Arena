import * as THREE from 'three';

const tecidos = import.meta.glob<string>('../../assets/texturas/capas/*.webp', { eager: true, query: '?url', import: 'default' });
const ilustracoes = import.meta.glob<string>('../../assets/inventario/*.webp', { eager: true, query: '?url', import: 'default' });

export class EstampasDeCapa {
  constructor(private readonly anisotropia: number) {}
  private readonly estampas = new Map<string, { textura: THREE.Texture; pronta: Promise<void> }>();

  carregar(veste: string) {
    const [proposito, estilo, , grau] = veste.split('.');
    const coluna = ['colorida', 'medieval', 'arcana'].indexOf(estilo ?? '');
    if (coluna < 0) return;
    const linha = (proposito === 'batedor' ? 2 : Math.min(2, Math.floor(Number(grau) / 2)));
    const url = tecidos[`../../assets/texturas/capas/${linha * 3 + coluna}.webp`];
    return this.textura(url);
  }

  couraca(estilo: string) {
    return this.ilustracao('peitoral-' + estilo);
  }

  ilustracao(id: string) {
    return this.textura(ilustracoes[`../../assets/inventario/${id.split('~')[0]}.webp`]);
  }

  private textura(url: string | undefined) {
    if (!url) return;
    let entrada = this.estampas.get(url);
    if (!entrada) {
      let terminar!: () => void;
      const pronta = new Promise<void>(resolve => { terminar = resolve; });
      const textura = new THREE.TextureLoader().load(url, terminar, undefined, terminar);
      textura.colorSpace = THREE.SRGBColorSpace;
      textura.anisotropy = this.anisotropia;
      entrada = { textura, pronta };
      this.estampas.set(url, entrada);
    }
    return entrada;
  }

  aplicar(veste: string, pano: THREE.MeshStandardMaterial): void {
    const estampa = pano.userData.couraca ? this.couraca(veste) : this.carregar(veste);
    if (!estampa) return;
    const aplicar = () => {
      if (!estampa.textura.image || !this.estampas.size) return;
      pano.map = estampa.textura;
      pano.color.set(0xffffff);
      pano.needsUpdate = true;
    };
    if (estampa.textura.image) aplicar();
    else void estampa.pronta.then(aplicar);
  }

  destruir(): void {
    for (const { textura } of this.estampas.values()) textura.dispose();
    this.estampas.clear();
  }
}
