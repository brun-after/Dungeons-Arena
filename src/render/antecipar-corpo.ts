// O corpo de quem ainda não está à vista (24/12/2026, D-244). Quem está por perto, mas fora da tela, atrás de um telhado
// ou no escuro, já entra no fim da fila do preparo (cena3d/fila-de-programas.ts): quando aparece, vem com o corpo, e não
// como um vulto. Dos chefes se prepara o corpo inteiro (ninguém deve lutar contra uma sombra); dos outros, só o modelo,
// que serve a todos da mesma classe.

import type { Entidade } from '../entities/entidade';
import type { PalcoDosVivos } from './vivos/palco-vivo';
import { pedidoVivo } from './vivos/pedido-vivo';
import { PERFIS_PREPARO } from './cena3d/preparo-adaptativo';

/** `modeloDe`: a chave do modelo vivo, só perguntada de quem está perto (é chamada para cada um fora da vista, a cada quadro). */
export function anteciparCorpo(vivos: PalcoDosVivos, e: Entidade, modeloDe: () => string, local: { px: number; py: number } | undefined, escala: number): void {
  if (!vivos.conhecer || e.morto || !local) return;
  const perfil = vivos.perfilPreparo ?? PERFIS_PREPARO.alto;
  const raio = e.arquetipo === 'boss' ? perfil.raioChefe : perfil.raio;
  if (!raio || (e.px - local.px) ** 2 + (e.py - local.py) ** 2 > raio * raio) return;
  const modelo = modeloDe();
  if (!vivos.suporta(modelo) || !vivos.conhecer(modelo, e.px, e.py) || e.arquetipo !== 'boss') return;
  vivos.pedir(pedidoVivo(e.id, modelo, e.aparencia, null, 'parado', 0, 0, 0), { x: e.px, y: e.py, escala, alturaPx: 0, foraDaVista: true });
}
