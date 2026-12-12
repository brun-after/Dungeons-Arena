// A receita de um objeto pré-renderizado (marco 31, 31/10/2026, D-130; saiu de tools/objetos/receitas.ts em
// 09/12/2026, D-220, para a cena 3D montar as receitas do cenário no jogo). Cada receita junta peças, em células:
// x para a direita-baixo da tela, z para a esquerda-baixo, y para cima. A origem é o centro da célula, no chão (a
// âncora dos pés no jogo). `giro` em graus em volta do eixo vertical. Peças `p:` são procedurais (procedurais.ts);
// `q:` e `k:` vêm dos pacotes CC0 (só na ferramenta).

export interface Peca {
  m: string;
  p?: [number, number, number];
  giro?: number;
  escala?: number;
  /** Escala diferente por eixo (x, y, z), por cima de `escala`. */
  estica?: [number, number, number];
  /** Multiplica a cor do material (tingir a pedra, a madeira). */
  cor?: number;
  /** A pose: o nome da animação e o ponto dela (0 a 1). */
  animacao?: { nome: string; t: number };
}

export interface Receita {
  nome: string;
  pecas: Peca[];
  giro?: number;
  exposicao?: number;
  /** Uma luz pontual (vela, brasa) na própria receita. */
  luz?: { cor: number; forca: number; p: [number, number, number] };
}
