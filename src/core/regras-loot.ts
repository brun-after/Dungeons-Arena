// As regras da coleta de loot e do NPC aliado (06/12/2026, D-218), em `balance.json`. Ficam aqui para o contexto.ts
// não passar do limite de linhas. Só tipos.

/**
 * A coleta escolhida pelo jogador (progression/filtro-loot.ts): `raioLista` é até onde a lista de loots próximos olha
 * e `raioPegar` até onde o pedido de pegar um da lista alcança (células, Chebyshev). `limite` é o acúmulo padrão do
 * mesmo item que a coleta automática respeita (o fragmento de portal tem `limiteFragmento`), e `niveisAbaixo` e
 * `niveisAcima` a faixa padrão dos equipamentos e armas em volta do nível do personagem.
 */
export interface RegrasDaColetaDeLoot {
  raioLista: number;
  raioPegar: number;
  limite: number;
  limiteFragmento: number;
  niveisAbaixo: number;
  niveisAcima: number;
  /** 14/12/2026 (D-228): os pesos da pontuação que decide se a peça pega é melhor que a vestida (progression/equipar-auto.ts). */
  equiparAuto: RegrasDoEquiparAuto;
}

/**
 * A pontuação de uma peça (D-228): cada ponto de atributo absoluto vale `porPontoDeAtributo`, cada ponto percentual
 * `porPctDeAtributo`, cada ponto de defesa `porDefesa`, cada nível mínimo `porNivel` (as armas crescem no dano pelo
 * nível) e cada degrau de raridade acima de comum `porRaridade`.
 */
export interface RegrasDoEquiparAuto {
  porPontoDeAtributo: number;
  porPctDeAtributo: number;
  porDefesa: number;
  porNivel: number;
  porRaridade: number;
}

/**
 * O NPC que luta do lado dos jogadores (entities/npc-aliado.ts): recebe e causa só essa % do dano contra os
 * inimigos, nunca é perseguido por mais que `perseguidoresMax` deles, e o abate dele solta loot com essa % da chance.
 */
export interface RegrasDoNpcAliado {
  danoRecebidoPct: number;
  danoCausadoPct: number;
  perseguidoresMax: number;
  lootChancePct: number;
}
