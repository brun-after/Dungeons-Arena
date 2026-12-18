import { construirEfeito, type EfeitoCanonico, type TipoEfeito } from '../registro-efeitos';

interface Dom {
  texto: string;
  efeito?: EfeitoCanonico;
  pulsos?: number;
  intervaloMs?: number;
}

const efeito = (tipo: TipoEfeito, duracaoMs: number, pct?: number, valor?: number) =>
  construirEfeito(tipo, { duracaoMs, ...(pct !== undefined && { pct }), ...(valor !== undefined && { valor }) });
const pessoal = (tipo: TipoEfeito, ms: number, pct?: number, valor?: number): EfeitoCanonico =>
  ({ ...efeito(tipo, ms, pct, valor), em: 'conjurador' });

// Um único dom por reação comum. Nos trios o terceiro ingrediente escolhe
// o dom. As assinaturas e os encontros autorais preservam a operação própria.
export const DONS = {
  sulco: { texto: 'O último pulso grava a figura no chão para quem cruzar depois.' },
  linha: { texto: 'A figura também percorre a linha de origem até o centro.' },
  salto: { texto: 'Um arco salta para fora da figura.' },
  salva: { texto: 'Divide o efeito em pelo menos três pulsos separados por 0,4 s.', pulsos: 3, intervaloMs: 400 },
  perseguir: { texto: 'Os pulsos posteriores buscam a presa mais próxima do centro original.', pulsos: 3, intervaloMs: 300 },
  pulso: { texto: 'Repete a figura após 0,6 s, dividindo a força entre as etapas.', pulsos: 2, intervaloMs: 600 },
  dreno: { texto: 'Parte da vida retirada volta para você.' },
  calor: { texto: 'O calor abre a defesa do primeiro ferido no final.', efeito: efeito('exposto', 1800, 10) },
  trava: { texto: 'Prende os pés do primeiro ferido no final.', efeito: efeito('sem_movimento', 500) },
  silencio: { texto: 'Interrompe a magia do primeiro ferido no final.', efeito: efeito('silenciar', 550) },
  ofuscar: { texto: 'Ofusca a visão do primeiro ferido no final.', efeito: efeito('cego', 1600, 30) },
  empurrar: { texto: 'Repele o primeiro ferido no final.', efeito: efeito('empurrao', 0, 0, 1) },
  consagrar: { texto: 'Consagra o primeiro ferido no final para curar quem o atingir.', efeito: efeito('consagrado', 2600, 0, 2) },
  fraqueza: { texto: 'Enfraquece o ataque e a cura do primeiro ferido no final.', efeito: efeito('definhando', 2200, 15) },
  veneno: { texto: 'Inocula uma dose no primeiro ferido no final.', efeito: efeito('envenenado', 2500, 25, 1) },
  frio: { texto: 'O primeiro ferido no final recebe uma camada de frio.', efeito: efeito('resfriado', 1600, 20) },
  atolar: { texto: 'Afunda o primeiro ferido no final em lama.', efeito: efeito('atolado', 1400, 30) },
  desarme: { texto: 'Impede a resposta física do primeiro ferido no final.', efeito: efeito('sem_ataque', 600) },
  provocar: { texto: 'Provoca o primeiro ferido no final.', efeito: efeito('desafiado', 1600, 10) },
  puxar: { texto: 'Aproxima o primeiro ferido no final.', efeito: efeito('puxao', 0, 0, 1) },
  corte: { texto: 'Abre um corte no primeiro ferido no final.', efeito: efeito('sangrando', 2500, 0, 2) },
  panico: { texto: 'Afugenta o primeiro ferido no final.', efeito: efeito('aterrorizado', 600) },
  limpar: { texto: 'O último pulso purifica uma condição sua.', efeito: pessoal('purificar', 0) },
  amparo: { texto: 'Você começa a se recuperar no fim.', efeito: pessoal('cura_periodica', 3200, 0, 2) },
  passagem: { texto: 'Ao fim você pode passar entre corpos.', efeito: pessoal('fantasma', 1300) },
  esquiva: { texto: 'O fim da reação abre uma janela de esquiva.', efeito: pessoal('esquiva', 950, 25) },
  casca: { texto: 'O último pulso devolve uma pequena proteção.', efeito: pessoal('escudo', 2500, 0, 5) },
  firmeza: { texto: 'Depois do último pulso você resiste a controle.', efeito: pessoal('firme', 1500, 35) },
  recurso: { texto: 'O último pulso recupera um ponto de recurso.', efeito: pessoal('recuperar_recurso', 0, 0, 1) },
  impeto: { texto: 'O último pulso acelera seus passos.', efeito: pessoal('acelerado', 1600, 20) },
} satisfies Record<string, Dom>;
export type TipoDom = keyof typeof DONS;
export function domDe(tipo?: TipoDom): Dom | undefined {
  return tipo && DONS[tipo];
}
