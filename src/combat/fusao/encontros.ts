// Encontros cujo ingrediente muda a natureza da reação (02/12/2026).
// A receita escolhe a narrativa. A simulação recebe apenas a regra já resolvida.
import type { DefinicaoHabilidade } from '../habilidades';
import type { Fenomeno } from './fenomenos';

export type Operacao = 'prisma' | 'enxerto' | 'moinho' | 'sutura' | 'bastiao' | 'quarentena';

const especiais: Record<Operacao, Fenomeno> = {
  prisma: {
    nome: 'Prisma de Guerra', texto: 'A luz entra pelo centro da parede de gelo e corre para os lados. As pontas do prisma atingem a fileira transversal à sua mira.',
    ancora: 'mira', figuras: ['barra'], efeito: 'resfriado', sustento: false, operacao: 'prisma',
  },
  enxerto: {
    nome: 'Raiz Vampira', texto: 'A raiz finca a presa e devolve parte da vida drenada a cada batida. Sair do alcance corta o vínculo e interrompe o dreno.',
    ancora: 'presa', figuras: ['miolo', 'miolo', 'miolo'], efeito: 'enraizado', sustento: false, operacao: 'enxerto',
  },
  moinho: {
    nome: 'Moinho Glacial', texto: 'O granizo se acumula nas lâminas que giram com você. Cada volta corta uma borda mais distante e deixa o interior livre.',
    ancora: 'corpo', figuras: ['aro', 'aro', 'aro'], efeito: 'resfriado', sustento: false, operacao: 'moinho',
  },
  sutura: {
    nome: 'Lâmina Votiva', texto: 'A lâmina atravessa o primeiro inimigo da linha. A vida arrancada vira um fio de cura que procura o primeiro aliado ferido atrás dele.',
    ancora: 'mira', figuras: ['trilho'], efeito: null, sustento: false, operacao: 'sutura',
  },
  bastiao: {
    nome: 'Bastião em Marcha', texto: 'Uma muralha de ombros de pedra marcha para a mira. Ao encontrar a primeira fileira, empurra os inimigos e finca uma barreira nas células livres.',
    ancora: 'mira', figuras: ['barra'], efeito: 'empurrao', sustento: false, operacao: 'bastiao',
  },
  quarentena: {
    nome: 'Névoa Depuradora', texto: 'Os esporos retiram o veneno dos aliados no canteiro. Cada aliado purificado se torna o centro de uma nuvem que envenena os inimigos à sua volta.',
    ancora: 'mira', figuras: ['disco'], efeito: 'envenenado', sustento: true, operacao: 'quarentena',
  },
};

const porIngredientes: Readonly<Record<string, Operacao>> = {
  'feixe_sagrado+muro_gelo': 'prisma',
  'dreno_trevas+prisao_terra': 'enxerto',
  'chuva_gelo+nova_fisico': 'moinho',
  'cura_sagrado+projetil_fisico': 'sutura',
  'invocar_terra+muro_terra': 'bastiao',
  'cura_veneno+fragmentos_veneno': 'quarentena',
};

export function encontroDosIngredientes(a: DefinicaoHabilidade, b: DefinicaoHabilidade): Fenomeno | undefined {
  const regra = porIngredientes[[a.base.id, b.base.id].sort().join('+')];
  return regra && especiais[regra];
}
