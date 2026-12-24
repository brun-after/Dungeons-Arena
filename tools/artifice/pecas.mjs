// Marco 63 (23/12/2026, D-237): os sete construtos e os 21 encaixes (docs/ARTIFICE.md, "Os sete construtos" e "Os 21
// encaixes"). `vestido` e `plantado` dizem os golpes que saem (em ciclo; vestido, no lugar do básico; plantado, sozinhos)
// e a passiva. Sem golpe vestido, o básico continua sendo o Pulso do Núcleo.
import { aliados, cone, contato, E, emVolta, golpe, linha, naMira, tiro } from './base.mjs';

/** O golpe repetido com outra cadência quando a peça está no chão. */
const so = (...ids) => ids;

export const PECAS = {
  canhao: {
    skill: 'construto_canhao', nome: 'Canhão de Pulso', runa: 'disparo',
    vestido: { texto: 'O básico vira um tiro pesado, com alcance de 7 células.', golpes: so(golpe('tec_canhao', 'Tiro de Pulso', 'disparo', tiro(7, '1d12', [], { vel: 15 }), { ritmo: 1700, preparo: 480 })), passiva: {} },
    plantado: { texto: 'Atira sozinho no inimigo mais perto, a até 7 células.', golpes: so('tec_canhao'), passiva: {} },
  },
  barreira: {
    skill: 'construto_barreira', nome: 'Barreira Dobrável', runa: 'guarda',
    vestido: { texto: 'Bloqueia os projéteis que chegam pela frente.', golpes: [], passiva: { bloqueia: 'frente' } },
    plantado: { texto: 'Uma parede de 3 células. Os tiros dos aliados passam.', golpes: [], passiva: { muralha: 3 } },
  },
  bobina: {
    skill: 'construto_bobina', nome: 'Bobina de Ruído', runa: 'ruido',
    vestido: { texto: 'Cada quarto básico interrompe a conjuração do alvo.', golpes: [], passiva: { interrompeACada: 4 } },
    plantado: { texto: 'Em 3 células, os inimigos atacam 20% mais devagar e os tiros deles perdem metade da velocidade.', golpes: [], passiva: { ruido: { raio: 3, ataquePct: 20, tiroPct: 50 } } },
  },
  fole: {
    skill: 'construto_fole', nome: 'Fole Vital', runa: 'sopro',
    vestido: { texto: 'Consertar os construtos também cura você.', golpes: [], passiva: { curaAoConsertarPct: 100 } },
    plantado: { texto: 'Cura os aliados e conserta os construtos a até 3 células.', golpes: so(golpe('tec_fole', 'Sopro Vital', 'sopro', aliados(3, [], '1d4'), { ritmo: 2000, preparo: 0, tec: { conserta: { raio: 3, pct: 3 } } })), passiva: {} },
  },
  braco: {
    skill: 'construto_braco', nome: 'Braço de Colosso', runa: 'impacto',
    vestido: {
      texto: 'O básico vira um soco lento e forte, de 2 células. O terceiro bate no chão e fere em volta.',
      golpes: so(golpe('tec_braco', 'Soco de Colosso', 'impacto', contato(2, '2d8'), { ritmo: 2100, preparo: 520 }), 'tec_braco',
        golpe('tec_braco_chao', 'Pancada no Chão', 'impacto', emVolta(2, '2d8', [E.resfriado(30, 1200)]), { ritmo: 2100, preparo: 600 })),
      passiva: {},
    },
    plantado: { texto: 'Cravado pelo ombro, esmaga quem chega a até 2 células.', golpes: so('tec_braco', 'tec_braco', 'tec_braco_chao'), passiva: {} },
  },
  serra: {
    skill: 'construto_serra', nome: 'Serra Orbital', runa: 'corte',
    vestido: { texto: 'As lâminas giram em volta e ferem quem encosta.', golpes: [], passiva: { pulso: { golpes: so(golpe('tec_serra', 'Lâminas em Órbita', 'corte', emVolta(1, '1d6'), { ritmo: 1200, preparo: 0 })) } } },
    plantado: { texto: 'A serra vai e volta entre o ponto plantado e você.', golpes: [], passiva: { vaiEVolta: { golpe: golpe('tec_serra_ida', 'Serra de Ida e Volta', 'corte', linha(8, '1d10'), { ritmo: 1900, preparo: 0 }) } } },
  },
  lente: {
    skill: 'construto_lente', nome: 'Lente de Foco', runa: 'foco',
    vestido: { texto: 'Mais 2 células de alcance. O alvo do básico fica marcado e recebe 12% a mais dos construtos.', golpes: [], passiva: { alcance: 2, marcaPct: 12 } },
    plantado: { texto: 'Os tiros e os destroços que a atravessam se dividem em três, com 40% da força cada.', golpes: [], passiva: { divide: { partes: 3, pct: 40, raio: 1 } } },
  },
};

/** Um encaixe: o mesmo golpe vestido (com o básico) e plantado (sozinho), com a passiva de cada jeito. */
const enc = (id, a, b, nome, texto, golpes, passiva = {}, o = {}) => ({
  id, pecas: [a, b], nome, texto,
  vestido: { golpes, passiva: { ...passiva, ...o.vestido } },
  plantado: { golpes: o.golpesPlantado ?? golpes, passiva: { ...passiva, ...o.plantado } },
});

export const ENCAIXES = [
  enc('bastiao_de_cerco', 'canhao', 'barreira', 'Bastião de Cerco', 'Cada tiro bloqueado carrega o próximo disparo, até +60%.',
    so(golpe('tec_bastiao', 'Disparo Carregado', 'disparo', tiro(7, '1d12', [], { vel: 15 }), { ritmo: 1700, preparo: 480, tec: { usa: { carga: 'bloqueio', pct: 20 } } })),
    { carrega: { carga: 'bloqueio', max: 3 } }, { vestido: { bloqueia: 'frente' }, plantado: { muralha: 3 } }),
  enc('canhao_de_ruido', 'canhao', 'bobina', 'Canhão de Ruído', 'O tiro interrompe e deixa 2 s de ruído no chão.',
    so(golpe('tec_canhao_ruido', 'Tiro de Ruído', 'ruido', tiro(7, '1d10', [E.silenciar(500)], { vel: 13 }), { ritmo: 1900, preparo: 480, tec: { zona: { tipo: 'ruido', raio: 1, ms: 2000 } } })), {},
    { plantado: { ruido: { raio: 3, ataquePct: 20, tiroPct: 50 } } }),
  enc('canhao_de_solda', 'canhao', 'fole', 'Canhão de Solda', 'Fere os inimigos. Em aliados e construtos, cura e conserta.',
    so(golpe('tec_solda', 'Jato de Solda', 'disparo', tiro(7, '1d10', [], { vel: 14 }), { ritmo: 1700, preparo: 450, tec: { solda: { golpe: golpe('tec_solda_cura', 'Solda Amiga', 'sopro', { ...contato(7, null), politicaAlvo: 'aliado', formulaCura: '1d10' }, { ritmo: 1700, preparo: 0 }), abaixoPct: 75, consertaPct: 6 } } })),
    { curaAoConsertarPct: 100 }, { plantado: { curaAoConsertarPct: 0 } }),
  enc('bate_estaca', 'canhao', 'braco', 'Bate-Estaca', 'O cano dispara o próprio punho no contato, e o golpe atravessa mais 3 células atrás do alvo.',
    so(golpe('tec_bate_estaca', 'Punho Disparado', 'impacto', contato(2, '2d8', [E.empurrao(1)]), { ritmo: 2000, preparo: 500, tec: { serie: { golpe: golpe('tec_bate_estaca_onda', 'Estaca que Atravessa', 'impacto', linha(5, '1d8'), { ritmo: 0, preparo: 0 }), vezes: 1, intervaloMs: 80, naMira: true } } }))),
  enc('lanca_serras', 'canhao', 'serra', 'Lança-Serras', 'A serra ricocheteia entre três inimigos.',
    so(golpe('tec_lanca_serras', 'Serra Lançada', 'corte', tiro(7, '1d10', [], { vel: 13, variacao: { ricochetes: 2, ricochetePct: 80 } }), { ritmo: 1700, preparo: 460 }))),
  enc('canhao_de_feixe', 'canhao', 'lente', 'Canhão de Feixe', 'Um feixe contínuo, que cresce enquanto fica no mesmo alvo.',
    so(golpe('tec_feixe', 'Feixe de Pulso', 'foco', contato(8, '1d6'), { ritmo: 800, preparo: 200, tec: { cresce: { pct: 12, max: 5 } } })), {},
    { vestido: { alcance: 1, marcaPct: 12 }, plantado: { divide: { partes: 3, pct: 40, raio: 1 } } }),
  enc('domo_de_ruido', 'barreira', 'bobina', 'Domo de Ruído', 'O tiro inimigo que entra para no ar e cai como destroço, até 6.',
    so(golpe('tec_domo', 'Pulso do Domo', 'ruido', emVolta(2, '1d6', [E.silenciar(400)]), { ritmo: 2400, preparo: 350 })), { domo: { raio: 2, max: 6, renovaMs: 9000 } }),
  enc('abrigo', 'barreira', 'fole', 'Abrigo', 'Os aliados dentro ganham um escudo que se refaz.',
    so(golpe('tec_abrigo', 'Fôlego do Abrigo', 'guarda', aliados(2, [E.escudo(8, 4500)]), { ritmo: 4000, preparo: 0, papel: 'defesa' })), {}, { vestido: { bloqueia: 'frente' } }),
  enc('ariete', 'barreira', 'braco', 'Aríete', 'O punho leva a barreira na frente, corre e empurra 3 células.',
    so(golpe('tec_ariete', 'Investida do Aríete', 'guarda', contato(3, '2d6', [E.empurrao(3)]), { ritmo: 2300, preparo: 480, tec: { avanca: { celulas: 2 } } })), {}, { vestido: { bloqueia: 'frente' }, plantado: { muralha: 3 } }),
  enc('muro_dentado', 'barreira', 'serra', 'Muro Dentado', 'Quem encosta sangra e é repelido.', [],
    { pulso: { golpes: so(golpe('tec_muro', 'Dentes do Muro', 'corte', emVolta(1, '1d6', [{ tipo: 'sangrando', valor: 2, duracaoMs: 3000 }, E.empurrao(1)]), { ritmo: 1500, preparo: 0 })) } }, { vestido: { bloqueia: 'frente' }, plantado: { muralha: 3 } }),
  enc('espelho_tatico', 'barreira', 'lente', 'Espelho Tático', 'Devolve o tiro bloqueado dividido em três.',
    [], { devolve: { golpe: golpe('tec_espelho', 'Tiro Devolvido', 'foco', tiro(7, '1d8', [], { vel: 14, variacao: { multiplos: { quantidade: 3, aberturaGraus: 40, recuo: 0, pctExtras: 60 } } }), { ritmo: 0, preparo: 0 }) } }, { vestido: { bloqueia: 'frente', alcance: 2 }, plantado: { muralha: 3 } }),
  enc('estabilizador', 'bobina', 'fole', 'Estabilizador', 'Tira um estado ruim dos aliados a cada 3 s.',
    so(golpe('tec_estabilizador', 'Nota Limpa', 'sopro', aliados(3, [], '1d4'), { ritmo: 3000, preparo: 0, tec: { purifica: { raio: 3 }, conserta: { raio: 3, pct: 3 } } })), {}, { vestido: { curaAoConsertarPct: 100 }, plantado: { ruido: { raio: 3, ataquePct: 20, tiroPct: 50 } } }),
  enc('martelo_de_ruido', 'bobina', 'braco', 'Martelo de Ruído', 'A pancada no chão interrompe quem está em volta.',
    so(golpe('tec_martelo', 'Martelada', 'ruido', emVolta(2, '1d12', [E.silenciar(700)]), { ritmo: 2100, preparo: 560 }))),
  enc('serra_estatica', 'bobina', 'serra', 'Serra Estática', 'Cada corte atrasa o próximo ataque da vítima.',
    [], { pulso: { golpes: so(golpe('tec_serra_estatica', 'Corte Estático', 'corte', emVolta(1, '1d6'), { ritmo: 1100, preparo: 0, tec: { atrasaMs: 350 } })) } }, { vestido: { interrompeACada: 4 } }),
  enc('farol_de_ruido', 'bobina', 'lente', 'Farol de Ruído', 'Um cone que gira e confunde o primeiro que toca em cada volta.',
    so(golpe('tec_farol', 'Varredura do Farol', 'ruido', cone(4, '1d6'), { ritmo: 2400, preparo: 400, tec: { noPrimeiro: { tipo: 'confuso', duracaoMs: 1200 } } })), {}, { vestido: { alcance: 1 } }),
  enc('punho_a_vapor', 'fole', 'braco', 'Punho a Vapor', 'Cada soco enche o fole. O terceiro solta vapor que cura.',
    so(golpe('tec_vapor', 'Soco a Vapor', 'impacto', contato(2, '1d12'), { ritmo: 1800, preparo: 480 }), 'tec_vapor',
      golpe('tec_vapor_cheio', 'Soco com Vapor', 'impacto', contato(2, '1d12', [E.empurrao(1)]), { ritmo: 1800, preparo: 480, tec: { serie: { golpe: golpe('tec_vapor_cura', 'Vapor Quente', 'sopro', aliados(2, [], '1d8'), { ritmo: 0, preparo: 0 }), vezes: 1, intervaloMs: 60 } } }))),
  enc('reciclador', 'fole', 'serra', 'Reciclador', 'Tritura os destroços próximos em cura e conserto.',
    [], { tritura: { raio: 3, cadaMs: 700, curaPct: 1.5, reparoPct: 4 }, pulso: { golpes: so('tec_serra') } }),
  enc('lente_vital', 'fole', 'lente', 'Lente Vital', 'Cura um aliado só, em dobro abaixo de 30% de vida.',
    so(golpe('tec_lente_vital', 'Luz Focada', 'sopro', { ...contato(6, null), politicaAlvo: 'aliado', formulaCura: '1d10' }, { ritmo: 1700, preparo: 300, tec: { dobraAbaixoPct: 30 } })), {}, { vestido: { alcance: 2 } }),
  enc('garra_dentada', 'braco', 'serra', 'Garra Dentada', 'Agarra um inimigo e o segura contra a serra.',
    so(golpe('tec_garra', 'Agarrão Dentado', 'corte', contato(3, '1d10', [E.puxao(2), E.preso(900), { tipo: 'sangrando', valor: 3, duracaoMs: 3000 }]), { ritmo: 2200, preparo: 480 }))),
  enc('punho_longo', 'braco', 'lente', 'Punho Longo', 'O soco sai do outro lado da lente, maior e mais longe.',
    so(golpe('tec_punho_longo', 'Soco pela Lente', 'impacto', { ...naMira(1, '2d6', [], { alcance: 5 }), politicaAlvo: 'hostil' }, { ritmo: 2000, preparo: 520 })), {}, { vestido: { marcaPct: 12 } }),
  enc('caleidoscopio', 'serra', 'lente', 'Caleidoscópio', 'Três serras menores, em anéis diferentes.',
    [], { pulso: { golpes: so(golpe('tec_caleido_1', 'Anel de Dentro', 'corte', emVolta(1, '1d6'), { ritmo: 700, preparo: 0 }), golpe('tec_caleido_2', 'Anel do Meio', 'corte', emVolta(2, '1d6'), { ritmo: 700, preparo: 0 }), golpe('tec_caleido_3', 'Anel de Fora', 'corte', emVolta(3, '1d4'), { ritmo: 700, preparo: 0 })) } }, { vestido: { alcance: 1 } }),
];
