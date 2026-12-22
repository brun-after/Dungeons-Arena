import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { podeUsarPostoAliado } from '../combat/posto-dos-mortos';
import { podeEntrarNaNevoa } from '../combat/viagem-nevoa';
import { podePedirMontaria } from '../combat/druida/montaria';
import type { Camera } from '../render/camera';
import { ALTURA_ROTULO_VIAGEM, MEIA_LARGURA_ROTULO_VIAGEM } from '../render/movimento/rotulo-viagem';

/** O toque vale tanto no corpo projetado como na placa acima dele. A placa tem prioridade se houver sobreposição. */
export function tocarViagem(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade, camera: Camera, ponto: Celula, emitir: (cmd: Comando) => void): boolean {
  const toque = camera.paraTela(ponto.x, ponto.y);
  let melhor = Infinity;
  let comando: Comando | undefined;
  for (const e of estado.entidades) {
    const posto = e.invocacao?.posto;
    const druida = !!e.formaCorpo;
    if (!druida && !posto && e.movimentoClasse?.modo?.tipo !== 'nevoa') continue;
    const pe = camera.paraTela(e.px, e.py);
    const x = (toque.x - pe.x) / camera.zoom;
    const y = (pe.y - toque.y) / camera.zoom;
    const placa = !druida && Math.abs(x) <= MEIA_LARGURA_ROTULO_VIAGEM && Math.abs(y - ALTURA_ROTULO_VIAGEM) <= 14;
    const corpo = posto ? Math.abs(x) <= 21 && y >= -12 && y <= 58 : (x / 40) ** 2 + ((y - 22) / 32) ** 2 <= 1;
    if (!placa && !corpo) continue;
    const d = placa ? Math.hypot(x, y - ALTURA_ROTULO_VIAGEM) : 40 + Math.hypot(x, y - 22);
    if (d >= melhor) continue;
    if (druida) {
      if (!podePedirMontaria(estado, ctx, eu, e)) continue;
      comando = { t: 'interagir', montaria: 'pedir', alvo: e.id };
    } else {
      if (posto ? !podeUsarPostoAliado(estado, ctx, eu, e) : !podeEntrarNaNevoa(estado, ctx, eu, e)) continue;
      comando = { t: 'viajarNasTrevas', alvo: e.id };
    }
    melhor = d;
  }
  if (!comando) return false;
  emitir(comando);
  return true;
}
