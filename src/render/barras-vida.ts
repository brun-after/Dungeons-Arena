import type { Entidade } from '../entities/entidade';
import { capacidadeDaPlaca, imuneNaTroca, placasRestantes, protegidoPorObjetivos, totalPlacas, vidaDaPlaca } from '../entities/criaturas/placas-vida';
import type { Marcador } from './marcador';

/** Cor da barra de HP por faixa (§2.15). */
export function corDoHp(fracao: number): number {
  if (fracao > 0.5) return 0x27ae60;
  if (fracao > 0.25) return 0xf39c12;
  return 0xe74c3c;
}

export function desenharBarras(largura: number, m: Marcador, e: Entidade, tickVisual: number, proprio: boolean, mostrarVida: boolean): void {
  const fracaoHp = e.hp / Math.max(1, e.hpMax);
  const placas = totalPlacas(e);
  const restantes = placasRestantes(e, placas);
  const fracaoPlaca = restantes ? vidaDaPlaca(e) / capacidadeDaPlaca(e) : 0;
  const imune = imuneNaTroca(e, tickVisual);
  const vinculo = protegidoPorObjetivos(e) ? 0xd3a0ff : e.criatura?.vinculo ? 0xffcb64 : 0;
  const fracaoMana = proprio ? e.mana / Math.max(1, e.manaMax) : 0;
  // 27/12/2026 (D-257): a altura é do gráfico, não do traço, e o desenho só muda com os números (conjurando, todo quadro).
  m.barras.y = m.topo - 8;
  const chave = e.morto ? 'morto' : e.acao ? '' : `${largura}|${proprio ? 1 : 0}|${mostrarVida ? fracaoHp : '-'}|${fracaoMana}|${placas}|${restantes}|${fracaoPlaca}|${imune ? 1 : 0}|${vinculo}`;
  if (chave && chave === m.barrasDesenhadas) return;
  m.barrasDesenhadas = chave;
  const g = m.barras.clear();
  if (e.morto) return;
  const x = -largura / 2;
  let y = restantes ? -4 : 0;

  // Barra de conjuração: a telegrafia que dá ao oponente a chance de reagir (§1.3, §2.15).
  if (e.acao) {
    const total = Math.max(1, e.acao.lancamentoTick - e.acao.inicioTick);
    const fracao = Math.min(1, Math.max(0, (tickVisual - e.acao.inicioTick) / total));
    g.rect(x - 1, y - 9, largura + 2, 7).fill({ color: 0x000000, alpha: 0.75 });
    g.rect(x, y - 8, largura * fracao, 5).fill(proprio ? 0x5dade2 : 0xff7b54);
  }

  if (!mostrarVida) return;
  // Fileira independente acima da vida. Só o último bloco aceso recebe o golpe.
  if (restantes) {
    const passo = largura / placas;
    g.rect(x - 1, y - 1, largura + 2, 5).fill(0x100e18);
    for (let i = 0; i < placas; i++) {
      const inicio = x + i * passo;
      g.rect(inicio, y, passo - 1, 3).fill(0x383544);
      if (i < restantes) g.rect(inicio, y, (passo - 1) * (i === restantes - 1 ? fracaoPlaca : 1), 3)
        .fill(vinculo || (imune ? 0x65daff : 0xffc454));
    }
    y += 4;
  }
  // Marco 31 (D-130): a moldura escura com borda de metal gasto e um brilho no alto da barra (volume).
  g.rect(x - 1, y - 1, largura + 2, proprio ? 9 : 6).fill({ color: 0x0b0a0d, alpha: 0.85 }).stroke(proprio ? { width: 1.5, color: 0xf5c542, alpha: 0.95 } : { width: 1, color: 0x5a5046, alpha: 0.7 }); // D-203: a sua, dourada
  g.rect(x, y, largura * fracaoHp, 4).fill(vinculo || (imune ? 0x65daff : corDoHp(fracaoHp)));
  if (imune || vinculo) g.rect(x - 1, y - 1, largura + 2, 6).stroke({ width: 1.5, color: vinculo || 0xc4f5ff });
  g.rect(x, y, largura * fracaoHp, 1).fill({ color: 0xffffff, alpha: 0.25 });
  if (proprio) {
    y += 5;
    g.rect(x, y, largura * fracaoMana, 2).fill(0x5dade2);
  }
}
