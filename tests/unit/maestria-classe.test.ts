import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { lancarFormula } from '../../src/combat/alquimista/lancar';
import { aplicarImpacto } from '../../src/combat/golpe';
import { efeitosDeMaestria } from '../../src/combat/maestria-classe';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { TIPOS_EFEITO } from '../../src/combat/registro-efeitos';
import { conferirPersonagem, pedidoDoPersonagem } from '../../src/coop/personagem';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { escolherMaestria } from '../../src/progression/escolher-maestria';
import { bonusMaestria, fatorMaestria, maestriaAtiva, maestrias } from '../../src/progression/maestria-classe';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const r = ctx.balance.maestriaClasse;
function obter<T>(v: T | null | undefined): T {
  if (v == null) throw Error('Dado ausente');
  return v;
}

function montar(id = 'redemoinho', nivel = 100) {
  const classe = obter([...CONTEUDO.classes.values()].find(c => c.exclusivas.includes(id)));
  const e = comKit(criarJogador(classe, 'j', 5, 5, ctx.balance), [id]);
  e.nivel = nivel;
  e.mana = e.manaMax = 1000;
  const c = obter(e.bolsa?.conhecidas.find(c => c.id === id));
  const s = criarEstado({ semente: 7, faseId: ctx.fase.id });
  s.entidades.push(e);
  const out: EventoSimulacao[] = [];
  const usar = () => { simular(s, ctx, [{ tick: s.tick, entidadeId: e.id, cmd: { t: 'usarHabilidade', id } }], out, DT_MS); };
  return { e, s, c, out, usar };
}

describe('Maestria de Classe', () => {
  it('cobre todas as exclusivas, com nove caminhos distintos e uma dupla lendária própria', () => {
    const ids = [...CONTEUDO.classes.values()].flatMap(c => c.exclusivas);
    expect([...maestrias.keys()].sort()).toEqual(ids.sort());
    const duplas = new Set<string>();
    for (const [id, m] of maestrias) {
      expect(m.escolhas.map(a => a.length)).toEqual([3, 3, 3]);
      expect(m.lendaria).toHaveLength(2);
      duplas.add([...m.lendaria].sort().join());
      const opcoes = [...m.escolhas.flat(), ...m.lendaria];
      expect(new Set(opcoes).size, id).toBe(11);
      for (const k of opcoes) {
        if (k === 'integridade' || k === 'duracao') expect(id).toMatch(/^construto_/);
        else expect(TIPOS_EFEITO).toContain(r.efeitos[k].tipo);
      }
      const { e, c } = montar(id);
      expect(maestriaAtiva(ctx, e, id)?.efeitos).toEqual(m.lendaria);
      const resultados = new Set<string>();
      for (let n = 0; n < 27; n++) {
        c.maestria = [1 + n % 3, 1 + Math.floor(n / 3) % 3, 1 + Math.floor(n / 9)];
        resultados.add(maestriaAtiva(ctx, e, id)?.efeitos.join() ?? '');
      }
      expect(resultados.size).toBe(27);
    }
    expect(duplas.size).toBe(ids.length);
  });

  it('cresce a cada nível sem esperar escolhas ou rank, sem alterar ultimate e comuns', () => {
    expect([29, 30, 50, 70, 90, 100, 110].map(n => bonusMaestria(r, n))).toEqual([0, 20, 40, 65, 90, 100, 100]);
    for (let n = 30; n < 100; n++) expect(bonusMaestria(r, n + 1)).toBeGreaterThan(bonusMaestria(r, n));
    const { e } = montar();
    expect(fatorMaestria(ctx, e, 'redemoinho')).toBe(2);
    for (const id of ['seta_arcana', 'f__onda__chuva', 'forma_urso', ...CONTEUDO.ultimates.keys()]) expect(fatorMaestria(ctx, e, id)).toBe(1);
    e.nivel = 29;
    expect(fatorMaestria(ctx, e, 'redemoinho')).toBe(1);
  });

  it('confere nível, custo, combate, classe, protocolo e reentrada em grupo', () => {
    const { e, c, s, out } = montar('redemoinho', 60);
    const cmd = { t: 'escolherMaestria', id: c.id, marco: 60, opcao: 2 };
    expect(lerComando({ ...cmd, opcao: 4 })).toBeNull();
    expect(lerComando({ ...cmd, opcao: 1.5 })).toBeNull();
    const antes = [e.bolsa?.ouro, e.bolsa?.pontosHabilidade, c.rank];
    simular(s, ctx, [{ tick: s.tick, entidadeId: e.id, cmd: obter(lerComando(cmd)) }], out, DT_MS);
    expect(c.maestria).toEqual([0, 2, 0]);
    const escolher = (n: number, op: number, id = c.id) => escolherMaestria(s, ctx, e, id, n, op, out);
    expect(escolher(80, 1)).toBe(false);
    expect(escolher(40, 1, 'forma_lobo')).toBe(false);
    expect(escolher(60, 3)).toBe(true);
    expect([e.bolsa?.ouro, e.bolsa?.pontosHabilidade, c.rank]).toEqual(antes);
    const pedido = obter(pedidoDoPersonagem(e));
    const copia = obter(pedido.bolsa.conhecidas.find(x => x.id === c.id));
    obter(copia.maestria)[0] = 9;
    obter(copia.maestria)[2] = 1;
    expect(c.maestria).toEqual([0, 3, 0]);
    const volta = obter(conferirPersonagem(pedido, ctx, 'j', 'j'));
    expect(volta.entidade.bolsa?.conhecidas.find(x => x.id === c.id)?.maestria).toEqual([0, 3, 0]);
    e.participacao.push({ id: 'outra', tick: s.tick });
    expect(escolher(60, 1)).toBe(false);
  });

  it('Redemoinho lendário concede a guarda uma vez e afeta só o inimigo atingido', () => {
    const { s, e, c, out } = montar();
    const alvo = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 4, 5, ctx.balance);
    alvo.hp = alvo.hpMax = 100000;
    s.entidades.push(alvo);
    c.maestria = [1, 1, 1];
    const hab = obter(habilidadeDoAtor(ctx, e, c.id, s.tick));
    const fonte = { ...fonteDaHabilidade(e, ctx, s.tick, hab), d20Minimo: 20 };
    efeitosDeMaestria(s, ctx, e, c.id, out);
    for (let i = 0; i < 2; i++) aplicarImpacto(s, ctx, alvo, { fonte, hab, acaoId: 1, indice: i }, out);
    expect(out.filter(ev => ev.t === 'seloMaestria')).toHaveLength(1);
    expect(e.efeitos.map(f => f.tipo)).toContain('escudo');
    expect(alvo.efeitos.map(f => f.tipo)).toEqual(expect.arrayContaining(['sangrando', 'consagrado']));
    // O crítico físico também sangra por conta própria. Consagração vem apenas da lendária.
    expect(out.filter(ev => ev.t === 'efeitoAplicado' && ev.tipo === 'consagrado')).toHaveLength(1);
    alvo.efeitos = [];
    efeitosDeMaestria(s, ctx, e, c.id, out, alvo);
    expect(alvo.efeitos.find(f => f.tipo === 'sangrando')?.valor).toBe(12);
  });

  it.each(['brado', 'prisma_de_eco', 'comando_sepulcral', 'mortalha_funebre', 'explosao_cadaverica', 'levante_profano'])('%s já oferece apoio no 30 sem dano', id => {
    const { s, e, out } = montar(id, 30);
    e.hp = 1;
    efeitosDeMaestria(s, ctx, e, id, out);
    expect(e.hp > 1 || e.efeitos.some(f => f.tipo === 'escudo_acumulado')).toBe(true);
    expect(out.some(ev => ev.t === 'seloMaestria')).toBe(false);
  });

  it('a proteção de Erguer mortos alcança os servos que acabaram de nascer', () => {
    const { e, s, out, usar } = montar('levante_profano');
    usar();
    for (let i = 0; i < 110; i++) simular(s, ctx, [], out, DT_MS);
    const servos = s.entidades.filter(a => a.invocacao?.donoId === e.id);
    expect(servos.length).toBeGreaterThan(0);
    for (const a of servos) expect(a.efeitos.map(f => f.tipo)).toContain('escudo_acumulado');
    expect(out.filter(ev => ev.t === 'seloMaestria')).toHaveLength(1);
  });

  it('o Artífice recebe a maestria ao criar a peça e não ao plantá-la', () => {
    const { e, c, out, usar } = montar('construto_canhao');
    c.maestria = [1, 0, 0];
    usar();
    const p = obter(e.tecno?.pecas?.[0]);
    const antes = out.filter(ev => ev.t === 'seloMaestria').length;
    expect(antes).toBe(1);
    expect(p.max).toBeGreaterThan(0);
    out.length = 0;
    usar();
    expect(out.some(ev => ev.t === 'seloMaestria')).toBe(false);
  });

  it('conta as duas fórmulas da bebida mista uma vez cada', () => {
    const { s, e, c, out } = montar('circulo_refracao');
    comKit(e, [c.id, 'circulo_espelho']);
    const h = obter(habilidadeDoAtor(ctx, e, c.id, s.tick));
    lancarFormula(s, ctx, e, h, fonteDaHabilidade(e, ctx, s.tick, h), e, out, { a: 'eter', b: 'mercurio', beber: true }, null);
    expect(out.filter(ev => ev.t === 'seloMaestria').map(ev => ev.habilidadeId)).toEqual([c.id, 'circulo_espelho']);
  });
});
