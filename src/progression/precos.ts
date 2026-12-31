import type { Item } from './itens';

// Referências públicas de balcão. Nenhum dado da carteira entra na tabela.
export const referencia = (n:number) => n<=10 ? 200 : n<=30 ? 500 : n<=60 ? 1000 : 1800;

// A venda de uma mochila deixou de financiar quase todo o percurso.
// Ajuste por encontro comum, interpolado entre as amostras do diagnóstico de economia.
const faixas = [[1,15],[10,21],[30,70],[60,111],[100,175]] as const;
export function complementoDeOuro(nivel:number) {
  let anterior:readonly [number,number]=faixas[0];
  for (const atual of faixas) {
    if (nivel<=atual[0]) {
      const t=Math.max(0,nivel-anterior[0])/Math.max(1,atual[0]-anterior[0]);
      return anterior[1]+t*(atual[1]-anterior[1]);
    }
    anterior=atual;
  }
  return anterior[1];
}

export function precoRegional(item: Item) {
  if (item.ensina && item.dropavel) return Math.round(referencia(item.nivelMinimo)*(item.raridade==='raro'?1.2:0.6));
  if (!item.id.startsWith('gi_') && !item.id.startsWith('ib_')) return item.valorBase;
  const base = referencia(item.nivelMinimo)*({comum:0.5,incomum:1,raro:2.5,epico:6,lendario:15,ultima:22})[item.raridade];
  const especial = item.peca ? item.peca.grau + item.peca.efeitos.length : item.ganchos.length;
  return Math.round(base*(1+Math.min(0.20,especial*0.04)));
}

export function revenda(item:Item, teto:number) {
  // O retorno resgatado tem desconto próprio e não pode financiar revenda.
  if(item.id==='pergaminho_retorno') return Math.floor(item.valorBase*0.2);
  const pct = item.tipo==='material'?35:item.tipo==='equipamento'?25:20;
  return Math.floor(Math.min(item.valorBase,precoRegional(item))*Math.min(pct,teto)/100);
}
