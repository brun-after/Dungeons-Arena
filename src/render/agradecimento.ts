import { Container, Graphics, Text } from 'pixi.js';
import type { Marcador } from './marcador';

/** Usa a mesma camada das barras, inclusive quando o corpo é desenhado em 3D. */
export function mostrarAgradecimento(m: Marcador, visivel: boolean): void {
  if (!visivel) {
    if (m.agradecimento) m.agradecimento.visible = false;
    return;
  }
  if (!m.agradecimento) {
    const balao = new Container({ label: 'agradecimento' });
    const texto = new Text({ text: 'Obrigado!', style: { fontFamily: 'system-ui, sans-serif', fontSize: 15, fontWeight: '700', fill: 0x392710 } });
    texto.anchor.set(0.5);
    texto.y = -20;
    const largura = Math.ceil(texto.width) + 20;
    const fundo = new Graphics().roundRect(-largura / 2, -33, largura, 26, 8)
      .fill(0xfff4d6).stroke({ width: 2, color: 0x765120 })
      .poly([-7, -8, 0, 0, 7, -8]).fill(0xfff4d6)
      .moveTo(-7, -7).lineTo(0, 0).lineTo(7, -7).stroke({ width: 2, color: 0x765120 });
    balao.addChild(fundo, texto);
    m.agradecimento = m.sobre.addChild(balao);
  }
  m.agradecimento.visible = true;
  m.agradecimento.y = m.topo - 19;
  m.indicador.alpha = 0;
}
