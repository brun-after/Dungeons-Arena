// Marco 56 (27/11/2026, D-209), refeito no marco 57 (28/11/2026, D-210): os andares das masmorras do Mundo. Cada
// andar é um lugar só, contínuo, com relevo, na forma que o tipo da estrutura pede na profundidade (a caverna, a
// construção em terraços); chega-se por uma escadaria e desce-se por outra, andando: quem pisa no fim troca de lugar
// e leva junto quem está perto. O chefe e a recompensa ficam no último andar; mais fundo, mais nível e menos luz.

import { describe, expect, it } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { buscarEntidade } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { imuneADano } from '../../src/combat/efeitos';
import { modoPorId } from '../../src/core/conteudo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { andaresDe, formaDoAndar, luzDoAndar, perigoDoAndar, salasDoAndar } from '../../src/mundo/andares';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { idDoLugar, lerLugar, montarLugar } from '../../src/mundo/lugares';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import type { Reino } from '../../src/mundo/reino';
import { centroDoPasso, escadariaDoPapel, passoDeChegada, type Escadaria } from '../../src/world/escadaria';
import { passavel, type Fase } from '../../src/world/fase';
import { CONTEUDO } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const REINO: Reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');
const TOCA = obter(REINO.masmorras.find((m) => m.id === 'toca_dos_goblins'), 'toca');
const MODO = modoPorId(CONTEUDO, 'mundo');

function sala(lugar: string, instancia?: string): SalaMundo {
  return new SalaMundo(REINO, obter(lerLugar(REINO, lugar), lugar), CONTEUDO, { semente: 9, agora: () => 1_000_000, ...(instancia && { instancia }) });
}

function ficha(): FichaDoMundo {
  return obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', 'Tester', 'pers-0001-teste'), 'ficha');
}

function entrar(s: SalaMundo, identidade: string, reservado = false) {
  if (!reservado) s.reservar(identidade, ficha(), null);
  const recebidas: MensagemServidor[] = [];
  const conexao = s.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), identidade);
  conexao.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = recebidas.find((m) => m.t === 'bemVindo');
  if (bem?.t !== 'bemVindo') throw new Error('não entrou');
  return {
    e: (): Entidade => obter(buscarEntidade(s.estado, bem.entidadeId), 'entidade'),
    avisos: () => recebidas.flatMap((m): AvisoDoMundo[] => (m.t === 'mundo' ? [m.aviso] : [])),
  };
}

const rodar = (s: SalaMundo, n = 1) => {
  for (let i = 0; i < n; i++) s.tick(DT_MS);
};

const fimDa = (e: Escadaria) => centroDoPasso(e, e.comprimento - 1);

/** As células andáveis que se alcançam a pé a partir de `de` (o relevo conta: world/relevo.ts pela navegação). */
function alcance(f: Fase, de: { x: number; y: number }): Set<number> {
  const visto = new Set([de.y * f.largura + de.x]);
  const fila = [de];
  const h = (x: number, y: number) => f.alturas?.[y * f.largura + x] ?? 0;
  for (let i = 0; i < fila.length; i++) {
    const c = fila[i] as { x: number; y: number };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = c.x + dx;
      const y = c.y + dy;
      const k = y * f.largura + x;
      // A pé sobe-se escalando até o muro alto e desce-se qualquer queda curta (D-191).
      if (visto.has(k) || !passavel(f, x, y) || h(x, y) - h(c.x, c.y) > BALANCE_PADRAO.relevo.muroAltoMax) continue;
      visto.add(k);
      fila.push({ x, y });
    }
  }
  return visto;
}

describe('andares das masmorras', () => {
  it('cada andar é contínuo, com relevo, a chegada e a de baixo; o chefe e a loja só onde cabem', () => {
    expect(andaresDe(TOCA)).toBe(3);
    expect(andaresDe({ salas: 5 })).toBe(1);
    expect([1, 2, 3].map((n) => salasDoAndar(20, n, 3))).toEqual([7, 7, 6]);
    expect(lerLugar(REINO, 'masmorra:toca_dos_goblins:4')).toBeNull();
    const regras = BALANCE_PADRAO.mundo.andares;
    expect(formaDoAndar(regras, 'cripta', 1)).toBe('construido');
    expect(formaDoAndar(regras, 'cripta', 5)).toBe('caverna');
    expect(perigoDoAndar(regras, 3).niveis).toBe(2 * regras.nivelPorAndar);
    expect(luzDoAndar(regras, 1)).toBe(1);
    expect(luzDoAndar(regras, 20)).toBe(regras.luzPctMin / 100);
    for (const n of [1, 2, 3]) {
      const lugar = obter(lerLugar(REINO, n === 1 ? 'masmorra:toca_dos_goblins' : `masmorra:toca_dos_goblins:${String(n)}`), 'andar');
      expect(idDoLugar(lugar)).toBe(n === 1 ? 'masmorra:toca_dos_goblins' : `masmorra:toca_dos_goblins:${String(n)}`);
      const f = montarLugar(CONTEUDO, REINO, lugar, MODO).ctx.fase;
      expect(f.andar).toEqual({ numero: n, total: 3 });
      expect(f.subsolo).toBe('caverna');
      expect(f.alturas).toBeDefined();
      expect(f.portaSaida?.tranca === 'boss' && f.inimigos[f.portaSaida.bossIndice ?? -1]?.preset === TOCA.boss).toBe(n === 3);
      expect(f.objetos.some((o) => o.tipo === 'loja')).toBe(n === 1);
      const chegada = obter(escadariaDoPapel(f.escadarias, 'chegada'), 'chegada');
      const baixo = obter(escadariaDoPapel(f.escadarias, n < 3 ? 'descida' : 'saida'), 'de baixo');
      // Chega-se na metade de cima da escadaria de chegada (longe do fim, para não voltar na hora).
      expect(f.spawns[0]).toEqual(passoDeChegada(chegada));
      // Dali se anda a qualquer canto do andar, inclusive ao fim da de baixo.
      const alcancadas = alcance(f, obter(f.spawns[0], 'spawn'));
      const b = fimDa(baixo);
      expect(alcancadas.has(b.y * f.largura + b.x)).toBe(true);
      let andaveis = 0;
      for (let y = 0; y < f.altura; y++) for (let x = 0; x < f.largura; x++) if (passavel(f, x, y)) andaveis++;
      expect(alcancadas.size).toBe(andaveis);
    }
  });

  it('a construção tem terraços em alturas diferentes ligados por escadarias', () => {
    const lugar = obter(lerLugar(REINO, 'masmorra:catacumbas_pedravale'), 'catacumbas');
    const f = montarLugar(CONTEUDO, REINO, lugar, MODO).ctx.fase;
    expect(f.subsolo).toBe('construido');
    expect(f.escadarias?.some((e) => e.papel === 'interna')).toBe(true);
    expect(new Set(f.alturas).size).toBeGreaterThan(3);
  });

  it('o fim da descida leva quem está perto ao próximo andar, na mesma instância; quem está longe fica', () => {
    const s = sala('masmorra:toca_dos_goblins', 'grupo:g1:toca_dos_goblins');
    const a = entrar(s, 'u1');
    const b = entrar(s, 'u2');
    const c = entrar(s, 'u3');
    for (const e of s.estado.entidades) if (e.controlador === 'ia') e.hp = 0;
    rodar(s, 2);
    const descida = obter(escadariaDoPapel(s.ctx.fase.escadarias, 'descida'), 'descida');
    const fim = fimDa(descida);
    const perto = centroDoPasso(descida, descida.comprimento - 3);
    posicionar(c.e(), obter(s.ctx.fase.spawns[0], 'spawn').x, obter(s.ctx.fase.spawns[0], 'spawn').y);
    expect(Math.max(Math.abs(c.e().x - fim.x), Math.abs(c.e().y - fim.y))).toBeGreaterThan(BALANCE_PADRAO.mundo.andares.raioDoGrupo);
    posicionar(b.e(), perto.x, perto.y);
    posicionar(a.e(), fim.x, fim.y);
    rodar(s, 3);
    const trocas = s.retirarPendencias().filter((x) => x.tipo === 'trocar');
    expect(trocas.map((t) => t.identidade).sort()).toEqual(['u1', 'u2']);
    for (const t of trocas) expect(t).toMatchObject({ destino: 'masmorra:toca_dos_goblins:2', instancia: 'grupo:g1:toca_dos_goblins', chegada: null });
  });

  it('o fim da chegada sobe ao andar de cima, na descida dele; no primeiro, sai à escadaria de entrada sem recompensa', () => {
    const s2 = sala('masmorra:toca_dos_goblins:2', 'u1:1');
    const a = entrar(s2, 'u1');
    expect(a.avisos()).toContainEqual(expect.objectContaining({ tipo: 'lugar', lugar: 'masmorra:toca_dos_goblins', andar: { numero: 2, total: 3 } }));
    const subir = fimDa(obter(escadariaDoPapel(s2.ctx.fase.escadarias, 'chegada'), 'chegada'));
    posicionar(a.e(), subir.x, subir.y);
    rodar(s2, 3);
    const volta = s2.retirarPendencias().find((x) => x.tipo === 'trocar');
    expect(volta).toMatchObject({ destino: 'masmorra:toca_dos_goblins', instancia: 'u1:1' });
    expect(volta?.viagem?.saiuDaDungeon).toBeUndefined();
    const acima = sala('masmorra:toca_dos_goblins');
    const descida = obter(escadariaDoPapel(acima.ctx.fase.escadarias, 'descida'), 'descida de cima');
    expect(volta?.chegada).toEqual(passoDeChegada(descida));

    const s1 = sala('masmorra:toca_dos_goblins', 'u1:1');
    const b = entrar(s1, 'u1');
    const sair = fimDa(obter(escadariaDoPapel(s1.ctx.fase.escadarias, 'chegada'), 'chegada'));
    posicionar(b.e(), sair.x, sair.y);
    rodar(s1, 3);
    const fora = s1.retirarPendencias().find((x) => x.tipo === 'trocar');
    expect(fora).toMatchObject({ instancia: null });
    expect(fora?.tipo === 'trocar' ? fora.destino : '').toMatch(/^regiao:/);
    expect(b.avisos().some((x) => x.tipo === 'recompensa')).toBe(false);
    const troca = obter(fora, 'saída');
    const exterior = sala(troca.destino);
    exterior.reservar('u1', troca.ficha, troca.chegada, null, troca.comitiva, troca.viagem, 0);
    const j = entrar(exterior, 'u1', true).e();
    expect(j.saidaDungeonAteTick).toBe(exterior.estado.tick + ticksDe(20000));
    expect(imuneADano(j, exterior.estado.tick)).toBe(false);
    const passante = entrar(exterior, 'u2').e();
    posicionar(passante, j.x, j.y);
    expect(passante.saidaDungeonAteTick).toBeUndefined();
  });
});
