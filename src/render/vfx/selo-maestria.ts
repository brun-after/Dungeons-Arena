// 29/12/2026. O selo acompanha quem lançou e nunca ocupa a área de aviso no chão.
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { maestrias } from '../../progression/maestria-classe';
import type { CenaVfx, P } from './cena';

const brasoes: Record<string, [number, number]> = {
  guerreiro: [0xff8d52, 4], arqueiro: [0x87e7ba, 3], mago: [0x91c4ff, 6],
  necromante: [0xd99aff, 5], aventureiro: [0xceee72, 7], alquimista: [0x6fe8ec, 8], tecnoartifice: [0xffc166, 9],
};

export function seloMaestria(c: CenaVfx, ev: EventosDaSimulacao['seloMaestria'], pos: (id: string) => P | null) {
  const [cor, lados] = brasoes[ev.classe] ?? [0xffdf96, 4];
  const traco = maestrias.get(ev.habilidadeId)?.traco ?? 1;
  const ouro = 0xffdc83;
  const ciclo = Math.PI * 2;
  c.tocar({ ms: ev.lendaria ? 820 : 480, desenhar(t, _ms, p) {
    const centro = c.tela(pos(ev.fonteId) ?? ev);
    const alpha = Math.min(1, t * 9, (1 - t) * 3);
    const raio = (ev.lendaria ? 30 : 22) * (1 - (1 - t) ** 4);
    const ponto = (a: number, r: number) => ({ x: centro.x + Math.cos(a) * r, y: centro.y - 9 + Math.sin(a) * r * (c.iso ? .55 : .8) });
    const giro = traco * .4 + (traco % 2 ? 1 : -1) * t;
    if (ev.lendaria) {
      p.desenhar('circulo_runico', centro.x, centro.y - 9, { rot: -giro, sx: 1.15, sy: c.iso ? .65 : 1, cor: ouro, alpha: alpha * .65 });
      if (!c.reduzido) for (let i = 0; i < lados; i++) {
        const a = giro + ciclo * i / lados;
        const ponta = ponto(a, raio + 3 + traco);
        p.esticar('feixe', ponta, ponto(a + ciclo / lados, raio), 2, { cor, alpha });
        p.desenhar('cintilar', ponta.x, ponta.y, { sx: .25, cor: ouro, alpha });
      }
    }
    ev.opcoes.forEach((opcao, i) => {
      if (!opcao) return;
      const a = giro + ciclo * i / 3;
      const q = ponto(a, raio);
      p.desenhar('lamina', q.x, q.y, { rot: a + Math.PI / 2 + (opcao - 2) * .8, sx: .18 + .07 * opcao, cor, alpha });
    });
  } });
}
