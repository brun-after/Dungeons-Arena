import { lerComando } from '../../src/arena/protocolo';
import { defenderTecnica, impactoTecnica, lancarTecnica, processarTecnicas, usarTecnica } from '../../src/combat/tecnicas';
import { hibrido, TECNICAS } from '../../src/progression/tecnicas';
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
    // Domínio completo para medir a sobretaxa sem o adicional de compreensão.
    bolsa.compreensao = { [h.id]: 100 };
    const anterior = custoDaHabilidade(ctx, j, h).custoMana;
    const pesada = { ...h, custoRecurso: 40 };
    const custoPesada = custoDaHabilidade(ctx, j, pesada).custoMana;
    bolsa.atributosBase.inteligencia = 30;
    j.atributos = { ...bolsa.atributosBase };
    expect(custoDaHabilidade(ctx, j, h).custoMana).toBe(anterior + 10);
    expect(custoDaHabilidade(ctx, j, pesada).custoMana).toBe(custoPesada + 20);
    bolsa.atributosBase.inteligencia = 60;
    j.atributos = { ...bolsa.atributosBase };
    expect(custoDaHabilidade(ctx, j, h).custoMana).toBe(anterior + 10);
    expect(custoDaHabilidade(ctx, j, pesada).custoMana).toBe(custoPesada + 10);
    expect(custoDaHabilidade(ctx, j, { ...h, tags: [...h.tags, 'ultimate'] }).custoMana).toBe(anterior);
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

describe('técnicas de subclasse', () => {
  it('todas as 30 vias permitem personalizar uma skill conhecida e desfazer a escolha', () => {
    const nomes = new Set<string>();
    for (const [classe, estilos] of CONTEUDO.estilos) {
      for (const estilo of estilos) {
        const { estado, bolsa, j, h, alvo } = arena(classe);
        for (const a of Object.keys(estilo.pesos) as (keyof typeof neutro)[]) bolsa.atributosBase[a] = 100;
        j.atributos = { ...bolsa.atributosBase };
        nomes.add(exigir(TECNICAS[estilo.id]).variante);
        usarTecnica(estado, ctx, j, [], 'variante', h.id);
        const u = { estado, ctx, e: j, acaoId: 1, saida: [] };
        const r = lancarTecnica(u, h, [], alvo);
        expect(r.variante, estilo.id).toBe(estilo.id);
        usarTecnica(estado, ctx, j, [], 'principal');
        impactoTecnica(u, alvo, h, 8, false, r.variante);
        processarTecnicas(estado, ctx, [], () => false);
        const copia = clonarEntidade(j);
        usarTecnica(estado, ctx, j, [], 'original', h.id);
        expect(copia.bolsa?.variantes?.[h.id]).toBe(estilo.id);
        expect(lancarTecnica(u, h, [], alvo).variante).toBeUndefined();
        expect(copia.tecnica).not.toBe(j.tecnica);
      }
    }
    expect(nomes.size).toBe(30);
  });

  it('os 60 pares têm identidade única e independem da ordem', () => {
    const nomes = new Set<string>();
    for (const [classe, estilos] of CONTEUDO.estilos) {
      const { bolsa, j } = arena(classe);
      const radar = exigir(radarDe(ctx, bolsa, j.atributos, 100));
      for (let i = 0; i < 5; i++) for (let k = i + 1; k < 5; k++) {
        const base = estilos.map((_, n) => n === i || n === k ? 0.65 : 0);
        const par = (lider: number) => exigir(hibrido(exigir(especializacao({ ...radar, lider, base }))));
        expect(par(i)).toBe(par(k));
        nomes.add(par(i).nome);
      }
    }
    expect(nomes.size).toBe(60);
  });

  it('alcança e ativa os 60 híbridos com 144 pontos distribuídos entre os dois atributos principais', () => {
    const vistas = new Set<string>();
    for (const [classe, estilos] of CONTEUDO.estilos) {
      for (const [i, a] of estilos.entries()) for (const b of estilos.slice(i + 1)) {
        const { j, bolsa, estado, alvo, h } = arena(classe);
        for (const via of [a, b]) {
          const principal = exigir(Object.entries(via.pesos).find(([, peso]) => peso > 0.5));
          bolsa.atributosBase[principal[0] as keyof typeof neutro] = 82;
        }
        j.atributos = { ...bolsa.atributosBase };
        const s = exigir(subclasseDe(ctx, j));
        expect([s.estilo.id, s.parceiro?.id].sort()).toEqual([a.id, b.id].sort());
        usarTecnica(estado, ctx, j, [], 'hibrido');
        const par = exigir(hibrido(s));
        expect(j.tecnica?.par).toBe(par.nome);
        expect(j.tecnica?.dupla).toBe(ticksDe(20000));
        vistas.add(par.especial);
        const u = { e: j, estado, ctx, acaoId: 1, saida: [] };
        impactoTecnica(u, alvo, h, 5, false);
        defenderTecnica(u, alvo, 3, 2, true);
      }
    }
    expect(vistas.size).toBe(60);
  });

  it('executa o básico da arma em paralelo sem substituir a conjuração', () => {
    const { estado, j, alvo, bolsa } = arena();
    bolsa.atributosBase.destreza = 100;
    bolsa.atributosBase.vontade = 100;
    j.atributos = { ...bolsa.atributosBase };
    alvo.x = j.x + 1;
    expect(subclasseDe(ctx, j)?.estilo.id).toBe('lamina_runica');
    usarTecnica(estado, ctx, j, [], 'principal');
    expect(iniciarAcao(estado, ctx, j, 'bola_de_fogo', { x: alvo.x, y: alvo.y }, [])).toBe(true);
    const magia = exigir(j.acao);
    expect(iniciarAcao(estado, ctx, j, j.ataqueBasico, alvo.id, [])).toBe(true);
    expect(j.acao).toBe(magia);
    expect(j.paralelo?.habilidadeId).toBe(j.ataqueBasico);
    expect(iniciarAcao(estado, ctx, j, j.ataqueBasico, alvo.id, [])).toBe(false);
    estado.tick = Math.max(magia.lancamentoTick, exigir(j.paralelo).lancamentoTick);
    processarAcoes(estado, ctx, []);
    expect(j.paralelo).toBeUndefined();
    expect(j.acao).toBeNull();
  });

  it('transforma Bola de Fogo em proteção mesmo sem inimigos no alcance', () => {
    const { estado, j, alvo, bolsa } = arena();
    bolsa.atributosBase.constituicao = 100;
    bolsa.atributosBase.sabedoria = 100;
    j.atributos = { ...bolsa.atributosBase };
    estado.entidades = [j];
    usarTecnica(estado, ctx, j, [], 'variante', 'bola_de_fogo');
    expect(iniciarAcao(estado, ctx, j, 'bola_de_fogo', undefined, [])).toBe(true);
    estado.tick = exigir(j.acao).lancamentoTick;
    processarAcoes(estado, ctx, []);
    expect(j.tecnica?.escudo).toBeGreaterThan(estado.tick);
    expect(estado.projeteis).toHaveLength(0);
    estado.entidades.push(alvo);
    defenderTecnica({ e: j, estado, ctx, acaoId: 1, saida: [] }, alvo, 0, 2, false);
    expect(j.tecnica?.escudo).toBeUndefined();
  });

  it('o Eclipse consome as marcas e leva as condições existentes aos vizinhos', () => {
    const { j, bolsa, estado, alvo, h } = arena();
    bolsa.atributosBase.sabedoria = 100;
    bolsa.atributosBase.inteligencia = 100;
    j.atributos = { ...bolsa.atributosBase };
    const vizinho = criarInimigo(exigir(CONTEUDO.presets.get('boneco')), 'c', 6, 5, ctx.balance);
    usarTecnica(estado, ctx, j, [], 'principal');
    impactoEstilo(estado, ctx, j, alvo, h, 1, false, false, 5, ['fogo'], []);
    estado.entidades.push(vizinho);
    const hp = vizinho.hp;
    usarTecnica(estado, ctx, j, [], 'principal');
    expect(vizinho.hp).toBeLessThan(hp);
    expect(vizinho.efeitos.some(f => f.tipo === 'queimando')).toBe(true);
    expect(vizinho.marcasEstilo?.[0]?.dono).toBe(j.id);
    expect(alvo.marcasEstilo?.[0]?.ate).toBe(0);
  });

  it('a variante do artilheiro pulsa no terreno duas vezes e não compartilha estado entre cópias', () => {
    const { j, bolsa, estado, alvo, h } = arena();
    bolsa.atributosBase.inteligencia = 100;
    j.atributos = { ...bolsa.atributosBase };
    usarTecnica(estado, ctx, j, [], 'variante', h.id);
    const u = { e: j, estado, ctx, acaoId: 1, saida: [] };
    const variante = lancarTecnica(u, h, [], alvo).variante;
    impactoTecnica(u, alvo, h, 10, false, variante);
    const copia = clonarEntidade(j);
    const inicial = alvo.hp;
    const pulsar = (ms: number) => {
      estado.tick = ticksDe(ms);
      processarTecnicas(estado, ctx, [], () => false);
    };
    pulsar(500);
    expect(alvo.hp).toBe(inicial);
    pulsar(750);
    const depois = alvo.hp;
    expect(depois).toBeLessThan(inicial);
    expect(copia.tecnica?.zonas?.[0]?.pulso).toBe(ticksDe(700));
    pulsar(1800);
    expect(alvo.hp).toBeLessThan(depois);
    pulsar(2500);
    expect(j.tecnica?.zonas).toHaveLength(0);
  });

  it('o servidor rejeita comandos inválidos, acesso precoce e skills desconhecidas', () => {
    const { estado, j, h, bolsa } = arena();
    expect(lerComando({ t: 'tecnicaEstilo', acao: 'falsa' })).toBeNull();
    expect(lerComando({ t: 'tecnicaEstilo', acao: 'gravar' })).toBeNull();
    const cmd = { t: 'tecnicaEstilo', acao: 'variante', habilidade: h.id } as const;
    expect(lerComando(cmd)).toEqual(cmd);
    usarTecnica(estado, ctx, j, [], 'variante', h.id);
    expect(bolsa.variantes).toBeUndefined();
    bolsa.atributosBase.inteligencia = 100;
    j.atributos = { ...bolsa.atributosBase };
    usarTecnica(estado, ctx, j, [], 'variante', 'inexistente');
    expect(bolsa.variantes).toBeUndefined();
  });

  it('retém uma magia depois do preparo, libera por comando e preserva a variante no projétil', () => {
    const { estado, j, alvo, h, bolsa } = arena();
    bolsa.atributosBase.inteligencia = 100;
    j.atributos = { ...bolsa.atributosBase };
    usarTecnica(estado, ctx, j, [], 'principal');
    usarTecnica(estado, ctx, j, [], 'variante', h.id);
    expect(iniciarAcao(estado, ctx, j, h.id, alvo.id, [])).toBe(true);
    estado.tick = exigir(j.acao).lancamentoTick;
    processarAcoes(estado, ctx, []);
    expect(j.tecnica?.carga).toBe(1);
    usarTecnica(estado, ctx, j, [], 'principal');
    estado.tick++;
    processarAcoes(estado, ctx, []);
    expect(j.acao).toBeNull();
    expect(estado.projeteis[0]?.varianteEstilo).toBe('artilheiro');
    usarTecnica(estado, ctx, j, [], 'original', h.id);
    expect(estado.projeteis[0]?.varianteEstilo).toBe('artilheiro');
  });

  it('a barreira armazena dano pago com mana e impede só uma morte na janela', () => {
    const { estado, j, alvo, bolsa } = arena();
    bolsa.atributosBase.constituicao = 100;
    bolsa.atributosBase.sabedoria = 76;
    j.atributos = { ...bolsa.atributosBase };
    expect(subclasseDe(ctx, j)?.estilo.id).toBe('guardiao');
    j.mana = 200;
    j.hp = 5;
    const u = { estado, ctx, e: j, acaoId: 1, saida: [] };
    usarTecnica(estado, ctx, j, [], 'principal');
    expect(defenderTecnica(u, alvo, 10, 0, false)).toBe(4);
    expect(j.mana).toBe(0);
    expect(j.tecnica?.valor).toBe(4);
    j.mana = 200;
    expect(defenderTecnica(u, alvo, 10, 0, false)).toBe(6);
  });
});
