// O ensaio de qualquer skill no Mundo local (26/12/2026, D-255), para ver quadro a quadro como ela nasce, voa e acerta:
//   ?bench=mundo&classe=mago&ensaia=lanca_errante[,g_22_10,projetil_gelo]   solta as skills em sequência em três bonecos
//   `&perto=6` põe os bonecos a tantas células; `&alvo=goblin` troca os bonecos por esse inimigo parado
//   `&runa=fogo` dá essa runa às skills; `&ciclo=180` muda o intervalo entre elas, em tiques; `&anda=1` ele anda de lado
//   `&congela=N` para a simulação N tiques depois do começo (o desenho segue vivo)
// Vale para as skills comuns, as de classe, as de livro gerado (`g_<semente>_<nível>`) e as fusões (`f__…`).

import { definicaoDe } from '../combat/compilar-habilidade';
import type { ComandoDoTick } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { criarInimigo } from '../entities/fabrica';
import { passavel } from '../world/fase';

export interface EnsaioDeSkills {
  comandos: () => ComandoDoTick[];
  /** A simulação está parada neste ponto (só o desenho anda)? */
  parado: () => boolean;
}

export function ensaioDeSkills(estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, jogador: Entidade, params: URLSearchParams): EnsaioDeSkills | null {
  const skills = (params.get('ensaia') ?? '').split(',').filter((id) => id && definicaoDe(ctx, id));
  const boneco = conteudo.presets.get(params.get('alvo') ?? 'boneco');
  if (!skills.length || !boneco) return null;
  const perto = Number(params.get('perto') ?? 4), ciclo = Number(params.get('ciclo') ?? 150), congela = Number(params.get('congela') ?? 0);
  const anda = params.get('anda') === '1', inicio = estado.tick;
  const lugares: { m: Entidade; x: number; y: number }[] = [];
  // De lado na tela (a câmera olha a diagonal): a skill corre da esquerda para a direita.
  for (const [i, [dx, dy]] of ([[perto, -perto], [perto + 2, -perto], [perto, -perto - 2]] as const).entries()) {
    const x = jogador.x + dx, y = jogador.y + dy;
    if (!passavel(ctx.fase, x, y)) continue;
    const m = criarInimigo(boneco, `alvo-${i}`, x, y, ctx.balance, { nivel: 3 });
    m.controlador = 'remoto';
    m.hpMax = m.hp = 1_000_000;
    estado.entidades.push(m);
    lugares.push({ m, x, y });
  }
  for (const id of skills) if (!jogador.habilidades.includes(id)) jogador.habilidades.push(id);
  const runa = params.get('runa');
  // Quem captura a tela sabe em que ponto do ciclo está.
  (globalThis as { tiqueDoEnsaio?: () => number }).tiqueDoEnsaio = () => estado.tick - inicio;
  return {
    parado: () => congela > 0 && estado.tick - inicio >= congela,
    comandos: () => {
      const t = estado.tick - inicio, k = t % ciclo, id = skills[Math.floor(t / ciclo) % skills.length], alvo = lugares[0]?.m;
      for (const { m, x, y } of lugares) Object.assign(m, { x, y, px: x, py: y, hp: m.hpMax });
      Object.assign(jogador, { hpMax: 5000, hp: 5000, mana: jogador.manaMax });
      if (runa && jogador.bolsa) for (const s of jogador.bolsa.conhecidas) Object.assign(s, { runa });
      const saida: ComandoDoTick[] = [];
      const manda = (cmd: ComandoDoTick['cmd']) => saida.push({ tick: estado.tick, entidadeId: jogador.id, cmd });
      if (id && alvo && k === 1) {
        estado.recargas = {};
        manda({ t: 'selecionarAlvo', alvo: alvo.id });
        manda({ t: 'usarHabilidade', id, alvo: alvo.id });
      }
      if (anda) manda({ t: 'mover', dir: 'E', dx: Math.floor(t / 90) % 2 ? -700 : 700, dy: Math.floor(t / 90) % 2 ? -700 : 700 });
      return saida;
    },
  };
}
