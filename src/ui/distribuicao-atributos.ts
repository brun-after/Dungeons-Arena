import type { ContextoSimulacao } from '../core/contexto';
import type { Atributos, Bolsa } from '../entities/entidade';
import type { RetornoDosPontos } from '../net/cliente';
import { NOMES_ATRIBUTOS, type NomeAtributo } from '../progression/itens';
import { tetoDoAtributo } from '../progression/nivel';

interface Pedido {
  destino: Map<NomeAtributo, number>;
  tick: number;
}

/** A prévia continua reservada enquanto a simulação (ou a bolsa privada) não confirma a mudança. */
export class DistribuicaoAtributos {
  private readonly previa = new Map<NomeAtributo, number>();
  private pedido: Pedido | null = null;
  aviso = '';

  get aguardando(): boolean { return this.pedido !== null; }

  quantidade(nome: NomeAtributo): number { return this.previa.get(nome) ?? 0; }

  editar(nome: NomeAtributo, n: number): void {
    if (this.pedido) return;
    this.aviso = '';
    if (n > 0) this.previa.set(nome, n);
    else this.previa.delete(nome);
  }

  limpar(): void {
    // Fechar a janela descarta apenas a parte que ainda não foi enviada.
    for (const nome of this.previa.keys()) if (!this.pedido?.destino.has(nome)) this.previa.delete(nome);
    this.aviso = '';
  }

  confirmar(bolsa: Bolsa, tick: number, nome?: NomeAtributo): Partial<Atributos> | null {
    if (this.pedido) return null;
    const destino = new Map<NomeAtributo, number>();
    const pontos: Partial<Atributos> = {};
    for (const [atributo, n] of this.previa) {
      if (nome && nome !== atributo) continue;
      pontos[atributo] = n;
      destino.set(atributo, bolsa.atributosBase[atributo] + n);
    }
    if (!destino.size) return null;
    this.aviso = '';
    this.pedido = { destino, tick };
    return pontos;
  }

  atualizar(bolsa: Bolsa, tick: number, retorno?: RetornoDosPontos): boolean {
    const pedido = this.pedido;
    if (!pedido) return false;
    // Subir de nível também muda o saldo. Confira os atributos, sem depender da diferença de saldo.
    if ([...pedido.destino].every(([nome, alvo]) => bolsa.atributosBase[nome] >= alvo)) {
      for (const nome of pedido.destino.keys()) this.previa.delete(nome);
    } else {
      if (retorno === 'aguardando' || (retorno === undefined && tick <= pedido.tick)) return false;
      this.aviso = retorno === 'sem_conexao' || retorno === 'sessao' || retorno === 'nao_entrou'
        ? 'Sem conexão com a sala. Confirme de novo quando a conexão voltar.'
        : retorno === 'taxa' || retorno === 'fila'
          ? 'A sala está ocupada. Aguarde um instante e confirme de novo.'
          : 'A distribuição não foi aplicada. Confira os pontos e os limites e confirme de novo.';
    }
    this.pedido = null;
    return true;
  }

  projetar(bolsa: Bolsa, nivel: number, ctx: ContextoSimulacao) {
    const iniciais = ctx.conteudo.classes.get(bolsa.classeId)?.atributos;
    const tetoDe = (nome: NomeAtributo) => tetoDoAtributo(nivel, ctx.balance, iniciais?.[nome]);
    const atributosBase = { ...bolsa.atributosBase };
    let livres = bolsa.pontosAtributo;
    for (const nome of NOMES_ATRIBUTOS) {
      const n = Math.max(0, Math.min(livres, tetoDe(nome) - atributosBase[nome], this.quantidade(nome)));
      if (n) this.previa.set(nome, n);
      else this.previa.delete(nome);
      livres -= n;
      atributosBase[nome] += n;
    }
    return { iniciais, tetoDe, atributosBase, livres, total: bolsa.pontosAtributo - livres };
  }
}
