import { describe, expect, it } from 'vitest';
import { estadoPublico } from '../../src/arena/estado-publico';
import { recortarPorInteresse } from '../../src/arena/interesse';
import CATALOGO from '../../src/assets/cenario/catalogo.json';
import { ELEMENTOS, resistenciaPct } from '../../src/combat/elementos';
import { chebyshev } from '../../src/combat/geometria';
import { aplicarImpacto } from '../../src/combat/golpe';
import { especieInspecionavel, segredosDaEspecie } from '../../src/combat/segredos-especie';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import CENARIO from '../../src/data/mundo/cenario.json';
import { criarEntidade, type Entidade } from '../../src/entities/entidade';
import { criarInimigo } from '../../src/entities/fabrica';
import { crescimentoDoXp } from '../../src/progression/curva-xp';
import { conferirArvores, type FloraDoLugar } from '../../src/mundo/encontros-de-arvores';
import { Hibernacao } from '../../src/mundo/hibernacao';
import { BIOMAS } from '../../src/mundo/reino';
import { arvoreElixir } from '../../src/progression/arvore-elixir';
import { processarMortes } from '../../src/progression/morte';
import { criarGolpeNoQuebravel } from '../../src/ui/golpe-quebravel';
import { OBSTACULO } from '../../src/world/geografia';
import { arvoreDoTalhao, itensDoCenario } from '../../src/world/itens-do-cenario';
import { contexto, faseDeTexto } from '../apoio/fases';

const lado = 64;
const regras = CENARIO.arvoresVivas;
const janela = ticksDe(regras.intervaloMs);
const floresta: FloraDoLugar = { bioma: 'floresta', nivel: [4, 7] };

function bosque() {
  const obstaculos = new Uint8Array(lado * lado);
  for (let y = 2; y < lado; y += 4) for (let x = 2; x < lado; x += 4) obstaculos[y * lado + x] = OBSTACULO.arvore;
  const fase = { ...faseDeTexto(Array<string>(lado).fill('.'.repeat(lado))), exterior: true, obstaculos };
  const ctx = contexto(fase, undefined, 'mundo');
  const estado = criarEstado({ semente: 9, faseId: fase.id });
  const j = criarEntidade({ id: 'j', tipo: 'jogador', x: 32, y: 32 });
  estado.entidades.push(j);
  const sortear = (n: number, jogadores = [j], f = floresta) => {
    estado.tick = janela * n;
    conferirArvores(estado, ctx, jogadores, 9, () => f);
    return estado.entidades.filter(e => e.arvore);
  };
  function encontro(regiao = floresta) {
    for (let i = 1; i < 500; i++) {
      const e = sortear(i, [j], regiao)[0];
      if (e) return e;
    }
    throw new Error('Não houve encontro');
  }
  return { ctx, estado, j, sortear, encontro, fase };
}

describe('Árvores nos caminhos do Mundo', () => {
  it('o disfarce é a mesma peça da flora, com o hash local da região mesmo no atlas', () => {
    const { fase } = bosque();
    const nomes = new Set<string>();
    const origem = { x: 7, y: 11 };
    for (const bioma of BIOMAS) {
      for (const item of itensDoCenario({ ...fase, bioma })) {
        const x = Math.round(item.x), y = Math.round(item.y);
        expect(arvoreDoTalhao(fase, x + origem.x, y + origem.y, bioma, origem)).toEqual(item);
        if (!item.nome.startsWith('cacto_')) nomes.add(item.nome);
      }
    }
    const series = new Set(Object.values(CENARIO.arvores).flat().filter(s => s !== 'cacto'));
    expect(nomes).toEqual(new Set(Object.keys(CATALOGO).filter(n => series.has(n.replace(/_\d+$/, '')))));
    expect(nomes.size).toBe(23);
  });

  it.each([1, 15, 50, 100])('tem a vida de um dragão elemental e a resistência da casca no nível %i', nivel => {
    const { ctx, estado, j, encontro } = bosque();
    const e = encontro({ ...floresta, nivel: [nivel, nivel] });
    const dragao = ctx.conteudo.presets.get('dragao_fogo');
    const especie = ctx.conteudo.presets.get(e.preset);
    if (!dragao || !especie) throw new Error('Faltou a espécie de referência');
    const hp = criarInimigo(dragao, 'dragao', 0, 0, ctx.balance, { nivel }).hpMax;
    const conferir = (alvo: Entidade) => {
      expect(alvo.hpMax).toBe(hp);
      expect(alvo.hp).toBe(hp);
      expect(resistenciaPct(ctx, alvo, null, estado.tick)).toBe(30);
      for (const el of ELEMENTOS) expect(resistenciaPct(ctx, alvo, el, estado.tick), el).toBe(50);
    };
    conferir(e);
    const ficha = segredosDaEspecie(ctx, especie, el => el);
    expect(ficha.resistencias).toContainEqual({ nome: 'fisico', pct: 30 });
    for (const el of ELEMENTOS) expect(ficha.resistencias).toContainEqual({ nome: el, pct: 50 });

    j.nivel = nivel;
    expect(arvoreElixir(estado, ctx, j, e, false)).toBe(true);
    const guardia = estado.entidades.find(a => a.arvore && a.invocacao?.donoId === j.id);
    if (!guardia) throw new Error('Sem guardiã');
    expect(guardia.nivel).toBe(nivel);
    expect(guardia.hpMax).toBe(85 + 7 * (nivel - 1));
    expect(guardia.hp).toBe(guardia.hpMax);
  });

  it('deixa passar 70% do golpe físico e 50% de cada golpe elemental sem modificadores', () => {
    const { ctx, encontro } = bosque();
    const arvore = encontro();
    const golpe = ctx.conteudo.habilidades.get('golpe');
    if (!golpe) throw new Error('Sem golpe de referência');
    const fonte = { id: 'fonte', equipe: 'jogadores', bonusAtributo: 0, multRolagem: 1, potencia: 1,
      d20Minimo: 20, carisma: 0, multDano: 1, multCura: 1 };
    for (const elemento of [null, ...ELEMENTOS]) {
      const hab = { ...golpe, elemento, formulaDano: '500', efeitos: [] };
      const dano = (preset: string) => {
        const estado = criarEstado({ faseId: 'teste', semente: 11 });
        const alvo = { ...arvore, preset, efeitos: [], participacao: [] };
        estado.entidades.push(alvo);
        aplicarImpacto(estado, ctx, alvo, { acaoId: 1, hab, fonte, indice: 0 }, []);
        return alvo.hpMax - alvo.hp;
      };
      const base = dano('');
      expect(base).toBeGreaterThan(0);
      expect(Math.abs(dano(arvore.preset) - base * (elemento ? .5 : .7))).toBeLessThanOrEqual(1);
    }
  });

  it('encontros raros, temporários e sem lugar fixo, às vezes em dupla ou trio misto', () => {
    const { j, estado, ctx, fase, sortear } = bosque();
    const inicial = { ...estado.rng };
    const obstaculos = fase.obstaculos.slice();
    const pontos = new Set<string>();
    const tipos = new Set<string>();
    const tamanhos = [0, 0, 0, 0];
    for (let i = 1; i <= 5000; i++) {
      estado.entidades = [j];
      const grupo = sortear(i);
      tamanhos[grupo.length] = (tamanhos[grupo.length] ?? 0) + 1;
      expect(grupo.length).toBeLessThanOrEqual(3);
      expect(new Set(grupo.map(e => e.arvore?.tipo)).size).toBe(grupo.length);
      for (const e of grupo) {
        const a = e.arvore;
        if (!a) throw new Error('Sem árvore');
        tipos.add(a.tipo);
        if (grupo.length > 1) expect(a.tipo).not.toBe('fujona');
        pontos.add(`${e.x},${e.y}`);
        expect(a.modo).toBe('dormindo');
        expect(chebyshev(j, e)).toBeGreaterThanOrEqual(regras.distanciaMin);
        expect(obstaculos[e.y * lado + e.x]).toBe(0);
        expect(a.visual).toEqual(arvoreDoTalhao(ctx.fase, e.x, e.y, floresta.bioma));
      }
    }
    expect(tamanhos[0]).toBeGreaterThan(4400);
    expect(tamanhos[1]).toBeGreaterThan(250);
    expect(tamanhos[2]).toBeGreaterThan(0);
    expect(tamanhos[3]).toBeGreaterThan(0);
    expect((tamanhos[2] ?? 0) + (tamanhos[3] ?? 0)).toBeLessThan(80);
    expect(pontos.size).toBeGreaterThan(100);
    expect(tipos.size).toBe(4);
    expect(estado.rng).toEqual(inicial);
    expect(fase.obstaculos).toEqual(obstaculos);
  });

  it('não sorteia em interiores, fora de hora, sem mata nem dentro de refúgios', () => {
    const { j, estado, ctx, fase } = bosque();
    const rng = () => { throw new Error('Não deveria consultar a região'); };
    estado.tick = 15;
    conferirArvores(estado, ctx, [j], 9, rng);
    for (let i = 1; i <= 150; i++) {
      estado.tick = i * janela;
      conferirArvores(estado, { ...ctx, fase: { ...fase, exterior: false } }, [j], 9, rng);
      conferirArvores(estado, { ...ctx, fase: { ...fase, refugios: [{ x: j.x, y: j.y, raio: 4 }] } }, [j], 9, rng);
      conferirArvores(estado, { ...ctx, fase: { ...fase, obstaculos: new Uint8Array(lado ** 2) } }, [j], 9, rng);
    }
    expect(estado.entidades).toEqual([j]);
  });

  it('compartilha a árvore na rede sem vazar mutações nem empilhar grupos nas mesmas coordenadas', () => {
    const { estado, j, encontro, sortear } = bosque();
    const e = encontro();
    const publico = recortarPorInteresse(estadoPublico(estado), j.id, 24);
    const copia = publico.entidades.find(p => p.id === e.id)?.arvore;
    expect(copia).toEqual(e.arvore);
    expect(copia).not.toBe(e.arvore);
    expect(copia?.visual).not.toBe(e.arvore?.visual);
    const ids = estado.entidades.map(p => p.id);
    for (let n = 1; n <= 100; n++) sortear(estado.tick / janela + 1);
    expect(estado.entidades.map(p => p.id)).toEqual(ids);
  });

  it('sai de cena fora da vista sem hibernar, deixar cadáver nem gerar respawn', () => {
    const { estado, j, ctx, encontro } = bosque();
    const e = encontro();
    expect(e.preset).toBe('arvore_viva');
    expect(especieInspecionavel(ctx, e)).toBe(true);
    expect(e.hpMax).toBeGreaterThan(3600);
    // 23/12/2026 (D-235): a árvore rende pelo nível dela, como toda criatura.
    expect(e.xpBase).toBe(Math.round(regras.xpBase * crescimentoDoXp(e.nivel, ctx.balance.xp.curva)));
    estado.entidades = [e];
    const h = new Hibernacao(ctx.balance.mundo.hibernacao);
    h.conferir(estado, true);
    expect(h.dormindo().entidades).toBe(0);
    estado.tick += ticksDe(regras.duracaoMs);
    conferirArvores(estado, ctx, [], 9, () => floresta);
    expect(estado.entidades).toHaveLength(0);
    expect(estado.objetos).toHaveLength(0);
    estado.entidades.push(j, e);
    e.hp = 0;
    processarMortes(estado, ctx, []);
    expect(estado.entidades).not.toContain(e);
    expect(estado.objetos.some(o => o.itemId === 'runa_de_fusao')).toBe(true);
    expect(estado.respawns).toHaveLength(0);
  });

  it('um toque no tronco disfarçado emite o mesmo ataque por célula que a lenha', () => {
    const { ctx, estado, j, encontro } = bosque();
    const e: Entidade = encontro();
    const emitidos: Comando[] = [];
    const clique = criarGolpeNoQuebravel({ ctx, estado: () => estado, jogador: () => j, emitir: c => emitidos.push(c) });
    expect(clique.tocar(e, 0)).toBe(true);
    expect(emitidos[0]?.t).toBe('irPara');
    j.x = j.px = e.x - 1;
    j.y = j.py = e.y;
    clique.atualizar(20);
    expect(emitidos[1]).toEqual({ t: 'ataqueBasico', alvo: { x: e.x, y: e.y } });
  });
});
