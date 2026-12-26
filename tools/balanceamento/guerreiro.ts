// Mesmo personagem e mesma semente em todas as posturas. Sem conhecimento prévio dos inimigos.
import { POSTURAS } from '../../src/combat/guerreiro/estado';
import { CENARIOS, simularDiagnostico } from './diagnostico';

for (const posturaInicial of [0, 1, 2] as const) {
  for (const nivel of [1, 10, 30])
    for (const dificuldade of ['normal', 'pesadelo'] as const) {
      const amostras = CENARIOS.flatMap((cenario) =>
        [1000, 8919, 16838].map((semente) =>
          simularDiagnostico({ classe: 'guerreiro', nivel, dificuldade, cenario, semente, posturaInicial }),
        ),
      );
      const vitorias = amostras.filter((a) => a.resultado === 'vitoria').length;
      const vida = amostras.reduce((n, a) => n + a.hpFinal / a.hpMax, 0) / amostras.length;
      console.log(
        POSTURAS[posturaInicial],
        nivel,
        dificuldade,
        vitorias,
        'de',
        amostras.length,
        Math.round(100 * vida),
        '% de vida final média',
      );
    }
}
