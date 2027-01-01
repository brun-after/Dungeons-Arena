import { BALANCE_PADRAO } from '../core/contexto';
import { andaresDe, perigoDoAndar } from './andares';
import type { DestinoDePortal } from './avisos';
import { limitesDasCriaturas, territorioDoLugar, type DestinoDeEstrutura, type Reino, type RegiaoDoMundo } from './reino';

/** A viagem entra na estrutura. A faixa vai do primeiro andar ao último. */
export function niveisDoInterior(reino: Reino, destino: DestinoDeEstrutura): readonly [number, number] {
  const catalogo = destino.tipo === 'masmorra' ? reino.masmorras : reino.covis;
  const local = catalogo.find(d => d.id === destino.id);
  if (!local) throw new Error('Destino de portal desconhecido: ' + destino.id);
  const total = destino.tipo === 'masmorra' ? andaresDe(local) : 1;
  const extra = perigoDoAndar(BALANCE_PADRAO.mundo.andares, total).niveis;
  return [local.nivel, Math.min(BALANCE_PADRAO.xp.nivelMax, local.nivel + extra)];
}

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
      regiao: r.id, nome: nome + nomeDaRegiaoComVila(r), niveis: limitesDasCriaturas(reino, r), custo, vila: !!r.vila, fechada,
      preferida: (!!r.vila && !fechada) || descobertas.includes('regiao:' + r.id),
    });
    for (const porta of r.estruturas) {
      const id = porta.destino.tipo + ':' + porta.destino.id;
      destinos.push({ regiao: id, nome: nome + porta.nome, niveis: niveisDoInterior(reino, porta.destino), custo, vila: false, preferida: descobertas.includes(id) });
    }
  }
  destinos.sort((a, b) => Number(!!b.preferida) - Number(!!a.preferida) || Number(!!a.fechada) - Number(!!b.fechada));
  return destinos;
}
