import { describe, expect, it } from 'vitest';
import { custoDaHabilidade, iniciarAcao, chaveRecarga, processarAcoes } from '../../src/combat/acao';
import { moverProjeteis } from '../../src/combat/projeteis';
import { DT_MS } from '../../src/core/loop';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { tempoDePreparo } from '../../src/combat/preparo';
import { defenderEstilo, impactoEstilo, lancarEstilo } from '../../src/combat/subclasses';
import { criarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { clonarEntidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { reducaoConjuracaoPct } from '../../src/progression/efeitos-atributo';
import { CAMINHOS, cargasAtivas, disparo, especializacao, subclasseDe } from '../../src/progression/subclasses';
import { radarDe } from '../../src/progression/estilos';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const neutro = { vontade: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, carisma: 10 };
function exigir<T>(v: T | null | undefined): T {
  if (!v) throw Error('Ausente');
  return v;
}
function arena(classe = 'mago') {
  const estado = criarEstado({ semente: 2, faseId: 'teste' });
  const j = comKit(criarJogador(exigir(CONTEUDO.classes.get(classe)), 'j', 3, 5, ctx.balance), ['seta_arcana', 'bola_de_fogo']);
  const alvo = criarInimigo(exigir(CONTEUDO.presets.get('boneco')), 'b', 5, 5, ctx.balance);
  estado.entidades.push(j, alvo);
  const bolsa = exigir(j.bolsa);
  bolsa.atributosBase = { ...neutro };
  j.atributos = { ...neutro };
  const h = exigir(habilidadeDoAtor(ctx, j, 'seta_arcana'));
  return { estado, j, alvo, bolsa, h };
}

describe('preparo por Inteligência', () => {
  it('desconta 0,4% por ponto acima de dez até 40%, metade nas ultimates', () => {
    const { j, h } = arena();
    for (const [inteligencia, pct] of [[5, 0], [10, 0], [25, 6], [50, 16], [75, 26], [100, 36], [150, 40]] as const) {
      j.atributos.inteligencia = inteligencia;
      expect(reducaoConjuracaoPct(j.atributos)).toBeCloseTo(pct);
      expect(tempoDePreparo(ctx, j, h, 1, true)).toBeCloseTo(h.conjuracaoMs * (1 - pct / 200));
      expect(tempoDePreparo(ctx, j, { ...h, id: j.ataqueBasico })).toBe(h.conjuracaoMs);
      expect(tempoDePreparo(ctx, j, { ...h, conjuracaoMs: 0 })).toBe(0);
    }
    expect(tempoDePreparo(ctx, j, h, 2)).toBeCloseTo(h.conjuracaoMs * 0.4);
  });
  it('antecipa o lançamento efetivo sem mexer na recarga', () => {
    const { estado, j, alvo, h } = arena('aventureiro');
    j.atributos.inteligencia = 50;
    expect(iniciarAcao(estado, ctx, j, h.id, alvo.id, [])).toBe(true);
    expect(j.acao?.lancamentoTick).toBe(ticksDe(600 * 0.84));
    expect(estado.recargas[chaveRecarga(j.id, h.id)]).toBe(ticksDe(2500));
    estado.tick = ticksDe(600 * 0.84);
    processarAcoes(estado, ctx, []);
    expect(j.acao).toBeNull();
  });
});

describe('vias do pentagrama', () => {
  it('cobre as seis classes e os 30 estilos com descargas distintas', () => {
    const perfis = new Set<string>();
    expect(CONTEUDO.estilos.size).toBe(6);
    for (const [classe, estilos] of CONTEUDO.estilos) {
      for (const [i, estilo] of estilos.entries()) {
        const { bolsa, j, estado, h } = arena(classe);
        const radar = exigir(radarDe(ctx, bolsa, j.atributos, 100));
        const caminho = exigir(CAMINHOS[estilo.id]);
        perfis.add(caminho.descarga + '/' + caminho.dominio);
        const r = { ...radar, lider: i, inclinacao: 0 };
        for (const grau of [24, 25, 45, 65, 85, 100]) {
          r.base[i] = grau / 100;
          expect(especializacao(r)?.grau ?? 0).toBe(grau < 25 ? 0 : grau === 100 ? 115 : grau);
        }
        // Exercita o lançamento em cada classe com atributos reais.
        for (const a of Object.keys(estilo.pesos) as (keyof typeof neutro)[]) bolsa.atributosBase[a] = 100;
        j.atributos = { ...bolsa.atributosBase };
        const s = exigir(subclasseDe(ctx, j));
        expect(s.estilo.id).toBe(estilo.id);
        expect(s.grau).toBe(115);
        j.recursoEstilo = { id: estilo.id, ate: 100, proximo: 100, cargas: 3 };
        lancarEstilo(estado, ctx, j, { ...h, tags: ['ultimate'] }, 1, []);
        expect(j.recursoEstilo.cargas).toBe(3);
        const modo = disparo(estilo.id);
        const ataque = modo === 'basico' ? { ...h, id: j.ataqueBasico } :
          modo === 'apoio' ? { ...h, politicaAlvo: 'aliado' as const } : h;
        lancarEstilo(estado, ctx, j, ataque, 2, []);
        expect(j.recursoEstilo.cargas).toBe(0);
      }
    }
    expect(perfis.size).toBe(30);
  });

  it('acumula uma única vez por ação, guarda no clone e leva a queimadura até o impacto', () => {
    const { estado, j, alvo, bolsa, h } = arena();
    bolsa.atributosBase.inteligencia = 100;
    j.atributos = { ...bolsa.atributosBase };
    const s = exigir(subclasseDe(ctx, j));
    for (let i = 1; i <= 3; i++) {
      estado.tick += ticksDe(1100);
      lancarEstilo(estado, ctx, j, h, i, []);
    }
    const copia = clonarEntidade(j);
    expect(cargasAtivas(copia, s, estado.tick)).toBe(3);
    expect(cargasAtivas(copia, s, estado.tick + ticksDe(12000))).toBe(0);
    const poderes = lancarEstilo(estado, ctx, j, h, 4, []);
    expect(poderes).toContain('fogo');
    expect(cargasAtivas(j, s, estado.tick)).toBe(0);
    expect(copia.recursoEstilo?.cargas).toBe(3);
    impactoEstilo(estado, ctx, j, alvo, h, 4, false, false, 10, poderes, []);
    expect(alvo.efeitos.some(f => f.tipo === 'queimando')).toBe(true);
  });

  it('só reduz para duas cargas quando os atributos sustentam o marco e os itens completam 115%', () => {
    const { j, bolsa } = arena();
    j.nivel = 100;
    bolsa.atributosBase.inteligencia = 89;
    bolsa.atributosBase.destreza = 80;
    j.atributos = { ...bolsa.atributosBase, inteligencia: 100, destreza: 100 };
    expect(exigir(subclasseDe(ctx, j)).grau).toBeLessThan(100);
    bolsa.atributosBase.inteligencia = 90;
    expect(exigir(subclasseDe(ctx, j))).toMatchObject({ grau: 115, max: 2 });
    bolsa.atributosBase.inteligencia++;
    expect(exigir(subclasseDe(ctx, j))).toMatchObject({ grau: 115, max: 2 });
    j.atributos = { ...bolsa.atributosBase };
    expect(exigir(subclasseDe(ctx, j))).toMatchObject({ grau: 100, max: 3 });
  });

  it('leva a descarga da Seta Arcana até o alvo mesmo após a troca de estilo', () => {
    const { estado, j, alvo, bolsa, h } = arena();
    bolsa.atributosBase.inteligencia = 100;
    j.atributos = { ...bolsa.atributosBase };
    j.recursoEstilo = { id: 'artilheiro', cargas: 3, ate: 1000, proximo: 1000 };
    expect(iniciarAcao(estado, ctx, j, h.id, alvo.id, [])).toBe(true);
    estado.tick = exigir(j.acao).lancamentoTick;
    processarAcoes(estado, ctx, []);
    expect(estado.projeteis[0]?.poderesEstilo).toContain('fogo');
    bolsa.atributosBase = { ...neutro };
    for (let n = 0; n < 60 && estado.projeteis.length; n++) {
      estado.tick++;
      moverProjeteis(estado, ctx, [], DT_MS);
    }
    expect(alvo.efeitos.some(f => f.tipo === 'queimando')).toBe(true);
  });

  it('só cobra Sobrecarga nas magias ofensivas pagas do Artilheiro', () => {
    const { j, bolsa, h } = arena();
    const anterior = custoDaHabilidade(ctx, j, h).custoMana;
    const pesada = { ...h, custoRecurso: 4 };
    const custoPesada = custoDaHabilidade(ctx, j, pesada).custoMana;
    bolsa.atributosBase.inteligencia = 30;
    j.atributos = { ...bolsa.atributosBase };
    expect(custoDaHabilidade(ctx, j, h).custoMana).toBe(anterior + 1);
    expect(custoDaHabilidade(ctx, j, pesada).custoMana).toBe(custoPesada + 2);
    bolsa.atributosBase.inteligencia = 60;
    j.atributos = { ...bolsa.atributosBase };
    expect(custoDaHabilidade(ctx, j, h).custoMana).toBe(anterior + 1);
    expect(custoDaHabilidade(ctx, j, pesada).custoMana).toBe(custoPesada + 1);
    expect(custoDaHabilidade(ctx, j, { ...h, tags: ['ultimate'] }).custoMana).toBe(anterior);
    expect(custoDaHabilidade(ctx, j, { ...h, custoRecurso: 0 }).custoMana).toBe(0);
    expect(custoDaHabilidade(ctx, j, { ...h, formulaDano: null }).custoMana).toBe(anterior);
  });

  it('a Sede do Carniceiro exige menos da metade da vida', () => {
    const { j, bolsa, estado, alvo } = arena('guerreiro');
    bolsa.atributosBase.vontade = 90;
    j.atributos = { ...bolsa.atributosBase };
    j.hpMax = 100;
    j.hp = 50;
    defenderEstilo(estado, ctx, j, alvo, 1, false, true, []);
    expect(j.hp).toBe(50);
    j.hp = 49;
    defenderEstilo(estado, ctx, j, alvo, 2, false, true, []);
    expect(j.hp).toBe(51);
  });

  it('o guardião carrega ao defender e empresta a segunda via ao atingir 65/45', () => {
    const { j, alvo, estado, bolsa } = arena();
    bolsa.atributosBase.constituicao = 100;
    bolsa.atributosBase.sabedoria = 76;
    j.atributos = { ...bolsa.atributosBase };
    const s = exigir(subclasseDe(ctx, j));
    expect(s.estilo.id).toBe('guardiao');
    expect(s.parceiro?.id).toBe('ocultista');
    expect(s.extra).toBe('praga');
    defenderEstilo(estado, ctx, j, alvo, 2, false, true, []);
    estado.tick += ticksDe(1200);
    defenderEstilo(estado, ctx, j, alvo, 2, false, true, []);
    expect(cargasAtivas(j, s, estado.tick)).toBe(1);
    expect(j.efeitos.some(f => f.tipo === 'escudo')).toBe(true);
    bolsa.atributosBase = { ...neutro };
    expect(subclasseDe(ctx, j)).toBeNull();
  });
});
