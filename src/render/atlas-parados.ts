// 28/12/2026 (D-258): os atlas que ninguém mostra. Cada espécie tem uma imagem de 10 a 53 MB aberta na memória, e uma vez
// carregada ela ficava até a página fechar: quem viajava pelo Mundo juntava as de todas as regiões. Agora a cena larga o
// atlas que não usa há um tempo (personagens-3d.ts) e ele espera aqui. Os últimos largados ficam prontos para voltar na
// hora; passando do limite, o largado há mais tempo é fechado, e a próxima vez dele é como a primeira.

/** O que se guarda: quem carrega e quem fecha vem de fora (o Pixi, no jogo). */
export interface Guarda<T> {
  carregar: (url: string) => Promise<T>;
  fechar: (url: string, atlas: T) => Promise<void>;
  /** Quanto ocupa aberto (MiB). */
  mb: (atlas: T) => number;
}

export class AtlasParados<T> {
  /** Quantas cenas usam cada atlas agora. */
  private readonly donos = new Map<string, number>();
  /** Do largado há mais tempo ao mais recente. */
  private readonly parados = new Map<string, { atlas: T; mb: number }>();
  private readonly fechando = new Map<string, Promise<void>>();

  constructor(private readonly guarda: Guarda<T>, private readonly limiteMb: number) {}

  async pegar(url: string): Promise<T> {
    this.donos.set(url, (this.donos.get(url) ?? 0) + 1);
    this.parados.delete(url);
    try {
      // Pedido no meio do fechamento: espera acabar, senão receberia a imagem que está sendo fechada.
      await this.fechando.get(url);
      return await this.guarda.carregar(url);
    } catch (erro) {
      this.sair(url);
      throw erro;
    }
  }

  largar(url: string, atlas: T): void {
    if (this.sair(url) > 0) return;
    this.parados.set(url, { atlas, mb: this.guarda.mb(atlas) });
    let total = this.mbParados();
    for (const [u, p] of this.parados) {
      if (total <= this.limiteMb) return;
      total -= p.mb;
      this.parados.delete(u);
      const fim = this.guarda.fechar(u, p.atlas).catch(() => undefined).then(() => { this.fechando.delete(u); });
      this.fechando.set(u, fim);
    }
  }

  mbParados(): number {
    let n = 0;
    for (const p of this.parados.values()) n += p.mb;
    return n;
  }

  private sair(url: string): number {
    const n = (this.donos.get(url) ?? 1) - 1;
    if (n > 0) this.donos.set(url, n);
    else this.donos.delete(url);
    return n;
  }
}
