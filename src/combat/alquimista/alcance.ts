import { contem, type Bomba, type Formula, type Preparo } from './tipos';

// Alcance do arremesso e área da ruptura são coisas distintas. Os dois insumos
// ocupam as mesmas células independentemente de qual botão iniciou a mistura.
const RAIO: Record<Formula,number> = {
  fulminato:2.85, mercurio:2.05, resina:1.85, eter:2.05, oleo:1.85, enxofre:1.65, cristal:1.45,
};

export function raioDeRuptura(p: Pick<Bomba,'a'|'fragmento'|'ajusteRaio'> & {b?:Formula|undefined}) {
  if (p.fragmento) return 1.15;
  const base=p.a==='cristal'||p.b==='cristal' ? RAIO.cristal : p.b ? Math.max(RAIO[p.a],RAIO[p.b]) : RAIO[p.a];
  return Math.min(4,Math.max(1,base+(p.ajusteRaio??0)));
}

/** O eixo do impacto mantém a potência. Na borda ainda vale o efeito da fórmula. */
export function potenciaNaDistancia(d:number, raio:number) {
  return 1-.35*Math.min(1,Math.max(0,(d/raio-.52)/.48));
}

export function raioDoPolo(p: Preparo) {
  return contem(p,'resina') ? 4 : 3.25;
}

export const RAIO_IMPLOSAO = 2.25;
export const RAIO_IMPLOSAO_CACO = 1.55;
