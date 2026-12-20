import { RenderTexture, type Container, type Renderer } from 'pixi.js';
import type { RastrosDeMovimento } from '../movimento/rastros-movimento';
import type { SistemaParticulas } from '../particulas';
import { bolaDeFogo, relampago } from './blocos';
import type { DiretorVfx } from './diretor';
import { gestoDaPonteDePrata, gestoDaEmboscada, gestoDoSolve } from './gestos-movimento-alquimista';
import { voo } from './grimorio/continuos';
import { RECEITAS } from './grimorio/receitas';
import { TEXTURAS_HD } from './texturas';
import { tocarUltimate } from './ultimates';
import { coresDa } from './ultimates/palco';

/** Uma amostra na montagem, antes de ligar o relógio. Usa os pools e o contexto gráfico
 * da partida, sem enviar eventos à simulação, tocar som ou pedir impacto à câmera. */
export function prepararEfeitos(
  app: { renderer: Renderer; stage: Container },
  particulas: SistemaParticulas,
  diretor: DiretorVfx,
  rastros?: RastrosDeMovimento,
  classe?: string,
): void {
  if (!diretor.ativo) return;
  particulas.preparar(app.renderer);
  diretor.reservar();
  const alvo = RenderTexture.create({ width: 16, height: 16 });
  try {
    const c = { ...diretor.cena(), tremor: () => undefined };
    const de = { x: 0, y: 0 }, ate = { x: 2, y: 1 };
    bolaDeFogo(c, ate);
    relampago(c, () => de, () => ate, 0xaaddff);
    gestoDoSolve(c, de, ate, 350);
    if (classe === 'alquimista') {
      gestoDaPonteDePrata(c, de, ate);
      gestoDaEmboscada(c, ate, 2, null, [de]);
    }
    tocarUltimate('ult_sentenca_runica', {
      c, classe: 'mago', atorId: 'amostra', origem: () => de, mira: ate, dir: { x: 1, y: 0 },
      runa: 'raio', ...coresDa('raio', 0xffffff), raio: 2, rank: 3, n: 0.5, estilo: null, estilos: [],
      conjuraMs: 220, etapas: [], plano: 'chao', onde: 'mira', reduzido: c.reduzido, forma: null,
    });
    particulas.emitir('explosao', 0, 0, 0xff9933);
    particulas.atualizar(16);
    rastros?.preparar(classe);
    diretor.quadro(160, (_, pincel) => {
      for (const nome of TEXTURAS_HD) pincel.desenhar(nome, 8, 8, { aditivo: true });
      const dardo = RECEITAS.dardo_arcano;
      if (dardo) voo(pincel, dardo, [de, { x: 12, y: 8 }], 0.5, c.reduzido);
    });
    app.renderer.render({ container: app.stage, target: alvo, clear: true });
  } finally {
    diretor.limpar();
    diretor.relogio(0);
    particulas.limpar();
    rastros?.limpar();
    alvo.destroy(true);
  }
}
