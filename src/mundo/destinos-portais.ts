import type { DestinoDePortal } from './avisos';
import { territorioDoLugar, type Reino, type RegiaoDoMundo } from './reino';

/** Exibe os dois nomes quando a vila não tem o mesmo nome da região. */
export function nomeDaRegiaoComVila(r: RegiaoDoMundo): string {
  return r.vila && r.vila.nome !== r.nome ? r.nome + ' (' + r.vila.nome + ')' : r.nome;
}

export function destinosDosPortais(reino: Reino, atual: string | undefined, descobertas: readonly string[], fechadas: readonly string[], preco: (r: RegiaoDoMundo) => number): DestinoDePortal[] {
  const destinos: DestinoDePortal[] = [];
  for (const r of reino.regioes) {
    const custo = preco(r);
    const nome = territorioDoLugar(reino, r.id).nome + ' · ';
    const fechada = fechadas.includes(r.id);
    if (r.id !== atual) destinos.push({
      regiao: r.id, nome: nome + nomeDaRegiaoComVila(r), custo, vila: !!r.vila, fechada,
      preferida: (!!r.vila && !fechada) || descobertas.includes('regiao:' + r.id),
    });
    for (const porta of r.estruturas) {
      const id = porta.destino.tipo + ':' + porta.destino.id;
      destinos.push({ regiao: id, nome: nome + porta.nome, custo, vila: false, preferida: descobertas.includes(id) });
    }
  }
  destinos.sort((a, b) => Number(!!b.preferida) - Number(!!a.preferida) || Number(!!a.fechada) - Number(!!b.fechada));
  return destinos;
}
