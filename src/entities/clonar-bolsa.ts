import type { Bolsa, ItemNaMochila } from './entidade';

const copiarItem = (i: ItemNaMochila | null): ItemNaMochila | null => (i ? { ...i } : null);
export function clonarBolsa(b: Bolsa): Bolsa {
  return {
    ...b,
    ...(b.desafiosCovil && { desafiosCovil:[...b.desafiosCovil] }),
    ...(b.trofeus && { trofeus: {...b.trofeus} }),
    ...(b.desafiosForja && {desafiosForja:{...b.desafiosForja}}),
    ...(b.projetosOficio && {projetosOficio:{...b.projetosOficio,...(b.projetosOficio.favoritas && {favoritas:[...b.projetosOficio.favoritas]}),...(b.projetosOficio.moldes && {moldes:[...b.projetosOficio.moldes]}),...(b.projetosOficio.deposito && {deposito:{...b.projetosOficio.deposito}})}}),
    ...(b.prioridadeItens && { prioridadeItens: [...b.prioridadeItens] }),
    ...(b.caderno && { caderno: Object.fromEntries(Object.entries(b.caderno).map(([id, r]) => [id, { ...r }])) }),
    atributosBase: { ...b.atributosBase },
    ...(b.xpPorFase ? { xpPorFase: Object.fromEntries(Object.entries(b.xpPorFase).map(([id, r]) => [id, { ...r }])) } : {}),
    equipamento: Object.fromEntries(Object.entries(b.equipamento).map(([slot, i]) => [slot, copiarItem(i)])) as Bolsa['equipamento'],
    mochila: b.mochila.map((i) => ({ ...i })),
    conhecidas: b.conhecidas.map((c) => ({
      ...c, ...(c.maestria && { maestria: [...c.maestria] }), caminhos: [...c.caminhos], ...(c.essencias && { essencias: c.essencias.map(e => ({ ...e })) }),
    })),
    barra: [...b.barra],
    estudo: b.estudo ? { ...b.estudo } : null,
    missoes: { ...b.missoes },
    missoesConcluidas: [...b.missoesConcluidas],
    diario: [...b.diario],
    ...(b.encontros ? { encontros: Object.fromEntries(Object.entries(b.encontros).map(([id, r]) => [id, { ...r }])) } : {}),
    ...(b.vitorias ? { vitorias: { ...b.vitorias } } : {}),
    ...(b.azarDePeca ? { azarDePeca: { ...b.azarDePeca } } : {}),
    ...(b.variantes && { variantes: { ...b.variantes } }),
    ...(b.paginas && { paginas: [...b.paginas] }),
    ...(b.runas ? { runas: { ...b.runas } } : {}),
    ...(b.vinculoUso ? { vinculoUso: Object.fromEntries(Object.entries(b.vinculoUso).map(([k, r]) => [k, { ...r }])) } : {}),
    ...(b.compreensao ? { compreensao: { ...b.compreensao } } : {}),
    ...(b.compreensaoAcelerada ? { compreensaoAcelerada: [...b.compreensaoAcelerada] } : {}),
    ...(b.feridas && { feridas: { ...b.feridas } }),
    ...(b.creditoMana && { creditoMana: { ...b.creditoMana } }),
    ...(b.consumidas ? { consumidas: { ...b.consumidas } } : {}),
    ...(b.receitasPocao && { receitasPocao: [...b.receitasPocao] }),
    ...(b.profissoes && { profissoes: Object.fromEntries(Object.entries(b.profissoes).map(([p, a]) => [p, { pontos: a.pontos, trabalhos: { ...a.trabalhos } }])) }),
    ...(b.tentativasFusao ? { tentativasFusao: { ...b.tentativasFusao } } : {}),
  };
}
