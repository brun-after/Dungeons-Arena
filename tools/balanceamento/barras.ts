// A barra cheia de cada classe na medida de hordas (25/12/2026, D-237): as duas skills de classe iniciais e quatro comuns
// que combinam com ela. O jogador típico das metas entra só com a comum inicial, e assim o robô fica parado esperando
// recarga: a medida de verdade pede a barra que uma pessoa monta.

export const COMUNS_DA_BARRA: Readonly<Record<string, readonly string[]>> = {
  guerreiro: ['investida_fisico', 'nova_fisico', 'grito_fisico', 'cura_fisico'],
  mago: ['projetil_fogo', 'chuva_raio', 'detonar_fogo', 'cadeia_raio'],
  arqueiro: ['armadilha_fisico', 'chuva_fisico', 'projetil_fisico', 'fragmentos_fisico'],
  necromante: ['detonar_trevas', 'cadeia_trevas', 'campo_trevas', 'maldicao_trevas'],
  aventureiro: ['cura_sagrado', 'nova_terra', 'explosao_raio', 'chuva_raio'],
  alquimista: ['chuva_veneno', 'explosao', 'detonar_fogo', 'fragmentos_veneno'],
  tecnoartifice: ['telecinese_arremesso', 'explosao_psiquico', 'cadeia_psiquico', 'detonar_psiquico'],
};

export function comunsDaBarra(classe: string): readonly string[] {
  const comuns = COMUNS_DA_BARRA[classe];
  if (!comuns) throw new Error(`A classe "${classe}" ainda não tem a barra cheia (tools/balanceamento/barras.ts).`);
  return comuns;
}
