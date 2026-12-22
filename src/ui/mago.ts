import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Camera } from '../render/camera';
import { CELULA_PX } from '../render/camera-calculo';
import { alvoOfensivoValido } from '../combat/selecao-de-alvos';
import { lancaDoMago } from '../combat/mago';
import type { Habilidade } from '../combat/habilidades';
import type { Entidade } from '../entities/entidade';
import type { EstadoJogo } from '../core/estado';
import { msDe } from '../core/tempo';
import type { EstadoBotao } from './habilidades';

export function botaoDoMago(estado: EstadoJogo, j: Entidade, h: Habilidade): Partial<EstadoBotao> | undefined {
  if (!estado.encantos) return;
  const tick = estado.tick;
  if (h.id === 'lanca_errante') {
    const c = lancaDoMago(estado, j);
    if (!c) return;
    const preparo = tick < c.disparo;
    const guia = c.manual ? 'Mire' : preparo ? 'Guiar' : 'Auto';
    const fim = preparo ? c.disparo : c.ateTick;
    const dica = c.manual ? 'Clique ou toque nos inimigos na ordem de ataque.' :
      preparo ? 'Toque de novo para escolher os alvos.' : 'A lança persegue alvos diferentes.';
    return { ligada: true, semMana: false, mana: 0, economia: 0, maximo: false, recarga: 0, cargas: c.limite - c.visitados.length,
      duracao: (fim - tick) / (fim - (preparo ? c.inicio : c.disparo)), dica,
      guia: guia + ' ' + String(Math.ceil(msDe(fim - tick) / 1000)) + 's' };
  }
  const meus = estado.encantos.filter(x => x.donoId === j.id && x.chave.startsWith(h.id) && x.ateTick > tick);
  const c = meus.find(x => x.tipo === 'forja' || x.tipo === 'olho') ?? meus.at(-1);
  if (!c) return;
  const dica = c.tipo === 'forja' ? 'Lance uma magia comum elemental dentro da Forja ou acerte outro inimigo nela com outro elemento.' :
    c.tipo === 'golem' && c.elemento === 'raio' ? 'Vira corrente entre inimigos, fere quem atravessa e solta relâmpagos que eletrizam os alvos próximos.' :
    c.tipo === 'golem' ? 'Os golens perseguem inimigos e voltam para você quando não há alvos.' :
    c.tipo === 'olho' ? 'Alterne magias de elementos diferentes no círculo. De fora, acerte o mesmo inimigo nele.' :
    c.tipo === 'tornado' ? 'Lance de dentro do tornado ou coloque um campo elemental sobre ele.' :
    c.tipo === 'chuva' ? 'Mude o elemento lançando de dentro da chuva ou acertando alguém nela.' :
    c.tipo === 'elo' ? 'Use outro elemento dentro do círculo ou acerte outro inimigo nele.' : h.nome;
  return { ligada: true, duracao: (c.ateTick - tick) / (c.ateTick - c.inicio), dica };
}

/** Na visão isométrica o peito e a cabeça ficam acima da célula dos pés. */
export function alvoDaLanca(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, camera: Camera, ponto: Celula): string | undefined {
  if (camera.projecaoAtual.visao !== 'iso') return;
  const toque = camera.paraTela(ponto.x, ponto.y);
  const escala = CELULA_PX * camera.zoom;
  let melhor = Infinity;
  let id: string | undefined;
  for (const e of estado.entidades) {
    if (e === j || Math.hypot(e.x - j.x, e.y - j.y) > ctx.balance.mago.busca) continue;
    const pe = camera.paraTela(e.px, e.py);
    const dx = (toque.x - pe.x) / escala;
    const altura = (pe.y - toque.y) / escala;
    if (altura < -0.2 || altura > 1.15 || Math.abs(dx) > 0.42) continue;
    const d = Math.hypot(dx, (altura - 0.48) * 0.55);
    if (d < melhor && alvoOfensivoValido(estado, ctx, j, e)) {
      melhor = d;
      id = e.id;
    }
  }
  return id;
}
