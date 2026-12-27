// A página de conferência dos chefes em tempo real (24/12/2026, D-243):
//   ?bench=chefes[&so=sino_haldora,rei_goblin][&poses=parado:0,golpe:0.5][&giros=-0.42,2.7][&lado=300][&detalhe=1]
// Mostra no palco vivo de verdade (o mesmo dos menus, com a luz do jogo) cada chefe em linha, uma coluna por pose e
// giro. Sem `so`, os dez de O Último Sino; `so=todos` traz também os governantes das dimensões, para comparar o estilo.
// `detalhe=jogo` usa o nível de detalhe da partida. Só leitura: nada de simulação.

import type { EstadoPersonagem } from '../render/quadros-personagem';
import { CHEFES, CHEFES_DE_GEOMETRIA } from '../render/vivos/chefes-vivos';
import { chaveDoChefe, PalcoVivo } from '../render/vivos/palco-vivo';
import { pedidoVivo } from '../render/vivos/pedido-vivo';

const numeros = (v: string | null, padrao: number[]): number[] => {
  const lidos = (v ?? '').split(',').filter(Boolean).map(Number).filter(Number.isFinite);
  return lidos.length > 0 ? lidos : padrao;
};

/** O segundo e o terceiro golpe são variações do golpe (as criaturas alternam os três a cada ataque). */
const VARIANTES: Readonly<Record<string, number>> = { golpe2: 1, golpe3: 2 };

/** A fração vira o relógio do golpe no jogo: até a metade, a carga; depois, a volta. */
const relogioDoGolpe = (f: number, variacao: number) => ({ preparo: f < 0.5 ? f * 2 : null, desdeMs: f < 0.5 ? null : (f - 0.5) * 1200, comPreparo: true, variacao });

function posesDe(v: string | null): { nome: string; estado: EstadoPersonagem; variacao: number; fracao: number }[] {
  return (v ?? 'parado:0').split(',').filter(Boolean).map((p) => {
    const [nome = 'parado', fracao = '0'] = p.split(':'), variacao = VARIANTES[nome] ?? 0;
    return { nome, estado: variacao ? 'golpe' : nome as EstadoPersonagem, variacao, fracao: Math.min(1, Math.max(0, Number(fracao) || 0)) };
  });
}

export async function iniciarBenchChefes(raiz: HTMLElement, params: URLSearchParams): Promise<void> {
  const todos = [...Object.keys(CHEFES), ...Object.keys(CHEFES_DE_GEOMETRIA)];
  const so = params.get('so');
  const lista = so === 'todos' ? todos : so ? so.split(',').filter(Boolean) : todos.filter((id) => id.startsWith('sino_'));
  const poses = posesDe(params.get('poses'));
  const giros = numeros(params.get('giros'), [-0.42, 2.7]);
  const lado = Math.min(900, Math.max(80, Number(params.get('lado')) || 300));
  raiz.textContent = '';
  raiz.style.cssText = 'background:#2a2830;color:#ddd;font:11px monospace;padding:8px;overflow:auto;height:100vh;box-sizing:border-box';
  const palco = new PalcoVivo(1, params.get('detalhe') === 'jogo' ? undefined : 1);
  for (const id of lista) {
    const fila = document.createElement('div');
    fila.style.cssText = 'display:flex;gap:6px;margin-bottom:6px';
    raiz.append(fila);
    for (const { nome, estado, variacao, fracao } of poses) for (const giro of giros) {
      const celula = document.createElement('figure');
      celula.style.cssText = 'margin:0;text-align:center';
      const rotulo = document.createElement('figcaption');
      rotulo.textContent = `${id} ${nome} ${String(fracao)}`;
      const pedido = pedidoVivo(`b:${id}`, chaveDoChefe(id) ?? id, null, null, estado, fracao * 1000, fracao, Math.PI / 2, variacao ? relogioDoGolpe(fracao, variacao) : undefined);
      const inicio = performance.now();
      const canvas = await palco.retrato(pedido, Math.round(lado * 1.15), lado, giro);
      rotulo.dataset.ms = String(Math.round(performance.now() - inicio));
      if (canvas) celula.append(canvas);
      celula.append(rotulo);
      fila.append(celula);
    }
  }
  palco.destruir();
  document.body.dataset.bench = 'pronto';
}
