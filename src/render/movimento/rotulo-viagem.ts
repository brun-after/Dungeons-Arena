import { Container, Graphics, Text } from 'pixi.js';

/** Em px do mundo projetado, antes do zoom. O clique alcança o texto e o corpo. */
export const ALTURA_ROTULO_VIAGEM = 72;
export const MEIA_LARGURA_ROTULO_VIAGEM = 32;

function criarRotulo(camada: Container) {
  const raiz = camada.addChild(new Container({ label: 'viagem-aliada' }));
  const placa = raiz.addChild(new Graphics());
  const l = MEIA_LARGURA_ROTULO_VIAGEM;
  placa.roundRect(-l, -11, l * 2, 22, 7).fill({ color: 0x170e24, alpha: .94 })
    .stroke({ color: 0xc9a1fa, width: 1.5 });
  placa.poly([-5, 11, 0, 16, 5, 11]).fill(0xc9a1fa);
  const texto = raiz.addChild(new Text({
    style: { fontFamily: 'system-ui, sans-serif', fontSize: 14, fontWeight: '700', fill: 0xf5eaff },
  }));
  texto.anchor.set(.5);
  return { raiz, texto };
}

/** As placas só são criadas conforme a demanda de aliados na tela. O voo da nuvem só muda a posição. */
export class RotulosDeViagem {
  private readonly placas: ReturnType<typeof criarRotulo>[] = [];
  private usados = 0;

  constructor(private readonly camada: Container) {}

  mostrar(legenda: string, pes: { x: number; y: number }): void {
    const { raiz, texto } = this.placas[this.usados++] ??= criarRotulo(this.camada);
    raiz.visible = true;
    raiz.position.set(pes.x, pes.y - ALTURA_ROTULO_VIAGEM);
    if (texto.text !== legenda) texto.text = legenda;
  }

  fimDoQuadro(): void {
    for (let i = this.usados; i < this.placas.length; i++) {
      const placa = this.placas[i];
      if (placa) placa.raiz.visible = false;
    }
    this.usados = 0;
  }

  destruir(): void {
    for (const { raiz } of this.placas) raiz.destroy({ children: true });
    this.placas.length = 0;
    this.usados = 0;
  }
}
