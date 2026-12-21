import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { semanaDaLoja } from '../src/mundo/lojas-mundo';
import type { Lote, ObterLote } from '../src/progression/estoques';
import type { Balance } from '../src/core/contexto';

interface Dados {
  contas: [number,string[]][];
  lojas: [string,Lote][];
}

// O coordenador é único no processo. Salas e instâncias usam o mesmo saldo por loja e rodada.
export class Comercio {
  private contas = new Map<number,Set<string>>();
  private lojas = new Map<string,Lote>();
  private ultimo = '';
  private fila = Promise.resolve();
  constructor(private regras: Balance['mundo']['lojaDungeon'], private agora: () => number, private dir?: string) {}

  async carregar() {
    if (!this.dir) return;
    await mkdir(this.dir,{recursive:true});
    try {
      const dados = JSON.parse(await readFile(join(this.dir,'comercio.json'),'utf8')) as Dados;
      this.lojas = new Map(dados.lojas);
      this.contas = new Map(dados.contas.map(([s,ids]) => [s,new Set(ids)]));
    } catch (e) {
      if (!(e instanceof Error && 'code' in e && e.code === 'ENOENT')) throw e;
    }
  }

  registrar(conta: string) {
    const semana = semanaDaLoja(this.agora(),this.regras);
    const ativas = this.contas.get(semana) ?? new Set<string>();
    ativas.add(conta);
    this.contas.set(semana,ativas);
    for (const s of this.contas.keys()) if (s < semana-1) this.contas.delete(s);
  }

  lote: ObterLote = (id,rodada) => {
    const atual = this.lojas.get(id);
    if (atual?.rodada === rodada) return atual;
    const semana = semanaDaLoja(this.agora(),this.regras);
    const lote = { ativos:this.contas.get(semana-1)?.size ?? 0, vendidos:{}, rodada };
    this.lojas.set(id,lote);
    return lote;
  };

  salvar() {
    const dir = this.dir;
    if (!dir) return Promise.resolve();
    const texto = JSON.stringify({ lojas:[...this.lojas], contas:[...this.contas].map(([s,ids]) => [s,[...ids]]) });
    const escrever = async () => {
      if (texto === this.ultimo) return;
      const destino = join(dir,'comercio.json');
      await writeFile(destino+'.tmp',texto);
      await rename(destino+'.tmp',destino);
      this.ultimo = texto;
    };
    this.fila = this.fila.then(escrever,escrever);
    return this.fila;
  }
}
