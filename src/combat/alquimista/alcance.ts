import { contem, type Bomba, type Formula, type Preparo } from './tipos';

// Alcance do arremesso e área da ruptura são coisas distintas. Os dois insumos
// ocupam as mesmas células independentemente de qual botão iniciou a mistura.
const RAIO: Record<Formula,number> = {
  fulminato:2.85, mercurio:2.05, resina:1.85, eter:2.05, oleo:1.85, enxofre:1.65, cristal:1.45,
};

export const fatorInstabilidade = (b: Pick<Bomba, 'instabilidade'>) => 1 + Math.min(3, b.instabilidade ?? 0) / 10;

export function raioDeRuptura(p: Pick<Bomba,'a'|'fragmento'|'ajusteRaio'|'instabilidade'> & {b?:Formula|undefined}) {
  // A área circular aumenta linearmente com as cargas.
  const fatorRaio = Math.sqrt(fatorInstabilidade(p));
  if (p.fragmento) return 1.15 * fatorRaio;
  const base=p.a==='cristal'||p.b==='cristal' ? RAIO.cristal : p.b ? Math.max(RAIO[p.a],RAIO[p.b]) : RAIO[p.a];
  return fatorRaio * Math.min(4,Math.max(1,base+(p.ajusteRaio??0)));
}

/** O eixo do impacto mantém a potência. Na borda ainda vale o efeito da fórmula. */
export function potenciaNaDistancia(d:number, raio:number) {
  return 1-.35*Math.min(1,Math.max(0,(d/raio-.52)/.48));
}

export const RAIO_ETER = 4.225;
export function raioDoPolo(p: Preparo) {
  return contem(p,'resina') ? 5.2 : RAIO_ETER;
}

/** O raio anterior no nível 30 já incluía o primeiro marco de área (6 + 1). */
export function singularidadeNoNivel(nivel:number) {
  const n = Math.min(100, Math.max(1, nivel));
  const depois = Math.max(0, n-30)/70;
  const raio = n < 30 ? RAIO_ETER + (7-RAIO_ETER)*(n-1)/29 : 7 + 1.75*depois;
  return { raio, raioDano: n < 30 ? raio : 7 + depois, atracaoPct: 100 + 3*Math.floor(n/10) };
}

export const RAIO_IMPLOSAO = 2.25;
export const RAIO_IMPLOSAO_CACO = 1.55;
