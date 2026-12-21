import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade, iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { comCombosDoLancamento } from '../../src/combat/combos-assinados';
import { aplicarEfeito, processarEfeitos } from '../../src/combat/efeitos';
import { processarCanais } from '../../src/combat/entrega/canal';
import { lancarEntrega } from '../../src/combat/entrega/lancar';
import { iniciarFenomeno } from '../../src/combat/fusao/pulsar';
import { aplicarImpacto } from '../../src/combat/golpe';
import { moverProjeteis } from '../../src/combat/projeteis';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { processarCampos } from '../../src/combat/tatica';
import { TATICAS } from '../../src/combat/taticas-comuns';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { ensaioDeCadencia } from '../../src/ensaio-cadencias';
import { descreverHabilidade } from '../../src/ui/descrever';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(v: T | undefined | null): T {
  if (v === null || v === undefined) throw new Error('ausente');
  return v;
}
const skill = (id: string) => obter(resolverHabilidade(ctx, id));
function cena(id: string, x = 8) {
  const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
  const ator = comKit(criarJogador(obter(ctx.conteudo.classes.get('mago')), 'j', 2, 5, ctx.balance), [id]);
  ator.mana = ator.manaMax = 2000;
  estado.entidades.push(ator);
  const inimigo = (nome: string, x: number, y = 5) => {
    const e = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), nome, x, y, ctx.balance);
    e.hp = e.hpMax = 5000;
    estado.entidades.push(e);
    return e;
  };
  const alvo = inimigo('a', x);
  const saida: EventoSimulacao[] = [];
  const hab = skill(id);
  const mira = { x, y: 5 };
  const fonte = { ...fonteDaHabilidade(ator, ctx, 0, hab), d20Minimo: 20 };
  const base = { acaoId: 40, fonte, hab, mira };
  const lancar = (h = hab) => lancarEntrega(estado, ctx, ator, h, { ...base, hab: h }, ator, alvo, mira, saida);
  function passar(n: number) {
    for (let i = 0; i < n; i++) {
      processarAcoes(estado, ctx, saida);
      processarCanais(estado, ctx, saida);
      moverProjeteis(estado, ctx, saida, DT_MS);
      processarCampos(estado, ctx, saida);
      estado.tick++;
    }
  }
  const impactos = () => saida.filter(e => e.t === 'impacto').filter(e => e.habilidadeId === id);
  return { estado, ator, alvo, inimigo, hab, base, mira, saida, lancar, passar, impactos };
}

describe('decisões por skill', () => {
  it('cada comum tem uso, livro, doação e descrição antes de aprender', () => {
    const comuns = [...ctx.conteudo.definicoes.values()].filter(d => d.nucleo && !d.interna);
    expect([...TATICAS.keys()].sort()).toEqual(comuns.map(d => d.base.id).sort());
    expect(new Set([...TATICAS.values()].map(t => t.uso)).size).toBe(105);
    const livros = new Set([...ctx.conteudo.itens.values()].filter(i => i.tipo === 'livro' && i.dropavel).map(i => i.ensina));
    for (const d of comuns) {
      const id = d.base.id;
      expect(livros.has(id), id).toBe(true);
      const linhas = descreverHabilidade(skill(id));
      expect(linhas).toContain(obter(TATICAS.get(id)).uso);
      expect(linhas.join(' ')).toContain('Quando doa');
    }
    const exclusivas = [...ctx.conteudo.classes.values()].flatMap(c => c.exclusivas);
    expect(exclusivas).toHaveLength(38);
    for (const id of exclusivas) expect(TATICAS.has(id)).toBe(false);
  });

  it('marca um destino fixo desde o comando e permite sair após a primeira das três quedas', () => {
    const c = cena('fragmentos_fogo');
    expect(iniciarAcao(c.estado, ctx, c.ator, c.hab.id, c.mira, c.saida)).toBe(true);
    c.estado.tick = obter(c.ator.acao).lancamentoTick;
    c.passar(31);
    expect(c.impactos()).toHaveLength(1);
    posicionar(c.alvo, 8, 8);
    posicionar(c.ator, 3, 4);
    c.passar(65);
    expect(c.impactos()).toHaveLength(1);
    const d = cena('fragmentos_fogo');
    d.lancar();
    expect(d.estado.projeteis.map(p => p.saiEm ?? 0)).toEqual([0, 24, 48]);
    d.passar(90);
    expect(d.impactos()).toHaveLength(3);
  });

  it('o Muro de Fogo queima na travessia e Chão em Brasa renova a queimadura ao ficar', () => {
    for (const id of ['muro_fogo', 'campo_fogo']) {
      const c = cena(id, 6);
      posicionar(c.alvo, 5, 5);
      expect(iniciarAcao(c.estado, ctx, c.ator, id, c.mira, c.saida), id).toBe(true);
      c.estado.tick = obter(c.ator.acao).lancamentoTick;
      c.passar(65);
      expect(c.estado.camposTaticos, id).toBeDefined();
      const campos = obter(c.estado.camposTaticos);
      const queimou = () => c.alvo.efeitos.find(f => f.tipo === 'queimando')?.ateTick;
      if (id === 'muro_fogo') {
        expect(campos.map(f => [f.x, f.y, f.raio])).toEqual([[6, 5, 0], [6, 4, 0], [6, 6, 0]]);
        expect(queimou()).toBeUndefined();
        posicionar(c.alvo, 6, 6);
        c.passar(1);
        const fim = obter(queimou());
        c.passar(65);
        expect(queimou()).toBe(fim);
        posicionar(c.alvo, 7, 6);
        c.passar(1);
        posicionar(c.alvo, 6, 6);
        c.passar(1);
        expect(queimou()).toBeGreaterThan(fim);
      } else {
        expect(campos.map(f => [f.x, f.y, f.raio])).toEqual([[6, 5, 1]]);
        const fim = obter(queimou());
        c.passar(65);
        expect(queimou()).toBeGreaterThan(fim);
      }
    }
  });

  it('informa a matéria do campo e da barreira em vez do nome técnico', () => {
    for (const id of ['campo_fogo', 'campo_gelo', 'campo_trevas', 'muro_gelo', 'muro_fogo', 'muro_sagrado']) {
      expect(descreverHabilidade(skill(id)).join(' '), id).not.toMatch(/reaplica veneno|segmentos de pedra/i);
    }
    expect(descreverHabilidade(skill('muro_fogo')).join(' ')).toContain('Queima 4');
    expect(descreverHabilidade(skill('muro_gelo')).join(' ')).toContain('segmentos de gelo');
  });

  it('a agulha vira só na primeira metade e o alvo pode sair da reta final', () => {
    const c = cena('fragmentos_gelo');
    c.lancar();
    c.passar(3);
    const p = obter(c.estado.projeteis[0]);
    posicionar(c.alvo, 8, 6);
    c.passar(21);
    expect(p.dirY).toBeGreaterThan(0);
    expect(p.t).toBeGreaterThan(0.5);
    const rumo = p.dirY;
    posicionar(c.alvo, 8, 3);
    c.passar(5);
    expect(p.dirY).toBe(rumo);
    c.passar(125);
    expect(c.impactos().length).toBeGreaterThan(0);
    expect(c.impactos().length).toBeLessThan(6);
    expect(c.saida.filter(e => e.t === 'projetilLancado')).toHaveLength(6);
    // Cinco pulsos adicionais de 12 de mana, incluindo o acréscimo de compreensão.
    expect(c.ator.mana).toBe(1940);
    expect(c.alvo.efeitos.some(f => f.tipo === 'congelado')).toBe(false);
  });

  it('uma muralha bloqueia a agulha mesmo com a presa selecionada', () => {
    const c = cena('fragmentos_gelo');
    c.lancar();
    aplicarEfeito(c.estado, ctx, c.ator, construirEfeito('muralha_pedra'), c.ator, { x: 5, y: 5 }, c.saida);
    c.passar(160);
    expect(c.impactos()).toHaveLength(0);
  });

  it('a rajada começa a partir do comando real, custa por pulso e aquece. Sem mana os tiros já pagos continuam', () => {
    const c = cena('feixe_fogo', 5);
    obter(c.ator.bolsa).compreensao = { feixe_fogo: 100 };
    expect(iniciarAcao(c.estado, ctx, c.ator, c.hab.id, c.alvo.id, c.saida)).toBe(true);
    expect(c.ator.acao?.alvoId).toBe(c.alvo.id);
    c.estado.tick = obter(c.ator.acao).lancamentoTick;
    c.ator.mana = 20;
    c.passar(65);
    const impactos = c.impactos();
    expect(c.saida.filter(e => e.t === 'projetilLancado')).toHaveLength(3);
    expect(impactos).toHaveLength(3);
    expect(c.ator.canal).toBeUndefined();
    expect(c.ator.mana).toBe(0);
    const d = cena('feixe_fogo', 5);
    d.lancar();
    for (const pct of [10, 15, 20, 25, 30, 35]) {
      d.passar(1);
      expect(d.estado.projeteis.at(-1)?.multDano).toBeCloseTo(d.base.fonte.multDano * pct / 100);
      d.passar(14);
    }
  });

  it('o Arco atinge também quem está atrás da mira e perde a exposição se o alvo sair da linha', () => {
    const c = cena('feixe_raio', 4);
    const outro = c.inimigo('b', 6);
    c.lancar();
    c.passar(1);
    expect(c.impactos().map(e => e.alvoId)).toEqual(['a', 'b']);
    posicionar(outro, 6, 6);
    c.passar(15);
    expect(c.ator.canal?.exposicao.b).toBeUndefined();
    expect(c.impactos()).toHaveLength(3);
  });

  it('o Sopro exige quatro pulsos sem deslocamento e não congela duas vezes no mesmo canal', () => {
    const c = cena('feixe_gelo', 5);
    c.lancar();
    c.passar(31);
    posicionar(c.ator, 3, 5);
    c.passar(15);
    expect(c.alvo.efeitos.some(f => f.tipo === 'congelado')).toBe(false);
    c.passar(60);
    expect(c.saida.filter(e => e.t === 'efeitoAplicado' && e.tipo === 'congelado')).toHaveLength(1);
  });

  it('o pântano acumula apenas com contato contínuo e a cópia não altera o original', () => {
    const c = cena('campo_veneno', 6);
    aplicarEfeito(c.estado, ctx, c.ator, obter(c.hab.efeitos[0]), { ...c.ator, habilidadeId: c.hab.id }, c.mira, c.saida);
    c.passar(121);
    const campo = obter(c.estado.camposTaticos?.[0]);
    expect(campo.doses?.a).toBe(3);
    const copia = clonarEstado(c.estado);
    posicionar(c.alvo, 6, 8);
    c.passar(60);
    expect(campo.doses?.a).toBeUndefined();
    expect(copia.camposTaticos?.[0]?.doses?.a).toBe(3);
    posicionar(c.alvo, 6, 5);
    c.passar(60);
    expect(campo.doses?.a).toBe(1);
  });

  it('Praga sorteia espasmos de forma reproduzível e respeita a espera', () => {
    const c = cena('maldicao_veneno');
    const a = c.alvo;
    aplicarEfeito(c.estado, ctx, a, obter(c.hab.efeitos[0]), { ...c.ator, habilidadeId: c.hab.id }, a, c.saida);
    const h = skill('feixe_sagrado');
    lancarEntrega(c.estado, ctx, a, h, { ...c.base, hab: h }, a, c.ator, c.ator, c.saida);
    const copia = clonarEstado(c.estado);
    for (const s of [c.estado, copia]) {
      for (let i = 1; i <= 6; i++) {
        s.tick = ticksDe(i * 1000);
        processarEfeitos(s, ctx, []);
      }
    }
    expect(a.reacoesAte?.espasmo).toBeGreaterThan(0);
    expect(copia.entidades[1]?.reacoesAte?.espasmo).toBe(a.reacoesAte?.espasmo);
  });
});

describe('doações e sequências', () => {
  it('cada uma das 105 comuns transmite seu dom ao ocupar a terceira posição de uma reação comum', () => {
    for (const [id, tatica] of TATICAS) {
      const partes = ['feixe_raio', 'fragmentos_gelo', 'projetil_fogo'].filter(p => p !== id).slice(0, 2);
      const h = skill('f__' + [...partes, id].join('__'));
      expect(h.fenomeno?.dom, id).toBe(tatica.dom);
    }
  });

  it('a forma do doador muda o destino dos pulsos e o total é repartido', () => {
    for (const ingrediente of ['fragmentos_gelo', 'fragmentos_fogo']) {
      const c = cena('f__feixe_raio__' + ingrediente, 5);
      expect(c.hab.fenomeno?.dom).toBe(ingrediente === 'fragmentos_gelo' ? 'perseguir' : 'salva');
      iniciarFenomeno(c.estado, ctx, c.ator, c.hab, c.base, null, c.mira, 6, c.saida);
      posicionar(c.alvo, 5, 6);
      c.passar(90);
      const pulsos = c.saida.filter(e => e.t === 'pulsoAlquimico');
      expect(pulsos).toHaveLength(3);
      expect(pulsos.map(p => p.y)).toEqual(ingrediente === 'fragmentos_gelo' ? [5, 6, 6] : [5, 5, 5]);
    }
    expect(skill('f__feixe_raio__fragmentos_gelo__cura_sagrado').fenomeno?.dom).toBe('limpar');
  });

  it('o dano em fileira requer duas vítimas distintas e dá tempo para reposicionar', () => {
    const c = cena('fragmentos_gelo');
    const u = c.ator.ultimaDePapel = { id: 'feixe_raio', papel: 'dano' as const, tick: 0, alvoId: 'a', atingidos: 1, abateu: false, alvos: ['a'], miraX: 5, miraY: 5 };
    const combo = () => comCombosDoLancamento(c.estado, ctx, c.ator, c.hab, c.alvo, c.mira, c.saida);
    combo();
    expect(c.ator.efeitos.some(f => f.tipo === 'acelerado')).toBe(false);
    u.atingidos = 2;
    u.alvos.push('b');
    combo();
    expect(c.ator.efeitos.some(f => f.tipo === 'acelerado')).toBe(true);
  });

  it('a sequência chega com o projétil e sobrevive a um snapshot em voo', () => {
    const c = cena('fragmentos_gelo', 6);
    c.ator.ultimaDePapel = { id: 'recuo_gelo', papel: 'mobilidade', tick: 0, alvoId: null, atingidos: 0, abateu: false, alvos: [], miraX: 2, miraY: 5 };
    const h = comCombosDoLancamento(c.estado, ctx, c.ator, c.hab, c.alvo, c.mira, c.saida);
    c.lancar(h);
    c.passar(1);
    const copia = clonarEstado(c.estado);
    const p = obter(copia.projeteis[0]);
    expect(p.efeitosDoCombo?.some(e => e.tipo === 'empurrao')).toBe(true);
    expect(p.efeitosDoCombo).not.toBe(c.estado.projeteis[0]?.efeitosDoCombo);
    c.passar(50);
    expect(c.alvo.x).toBeGreaterThan(6);
  });

  it('Resgate exige um aliado a duas células e não acelera quem cura a si próprio', () => {
    const c = cena('cura_sagrado');
    const amigo = criarJogador(obter(ctx.conteudo.classes.get('mago')), 'aliado', 5, 5, ctx.balance);
    c.estado.entidades.push(amigo);
    c.ator.ultimaDePapel = { id: 'recuo_gelo', papel: 'mobilidade', tick: 0, alvoId: null, atingidos: 0, abateu: false, alvos: [], miraX: 2, miraY: 5 };
    const resgatar = (quem: typeof amigo) => comCombosDoLancamento(c.estado, ctx, c.ator, c.hab, quem, quem, c.saida).efeitos.some(e => e.tipo === 'acelerado');
    expect(resgatar(c.ator)).toBe(false);
    expect(resgatar(amigo)).toBe(false);
    posicionar(amigo, 4, 5);
    expect(resgatar(amigo)).toBe(true);
  });

  it('Retirada coberta só firma o passo se o escudo ainda existir', () => {
    const c = cena('recuo_gelo');
    c.ator.ultimaDePapel = { id: 'escudo_terra', papel: 'defesa', tick: 0, alvoId: null, atingidos: 0, abateu: false, alvos: [], miraX: 2, miraY: 5 };
    const recuar = () => comCombosDoLancamento(c.estado, ctx, c.ator, c.hab, null, c.mira, c.saida);
    recuar();
    expect(c.ator.efeitos.some(f => f.tipo === 'firme')).toBe(false);
    aplicarEfeito(c.estado, ctx, c.ator, construirEfeito('escudo', { valor: 10, duracaoMs: 1000 }), { id: c.ator.id, x: 2, y: 5 }, null, c.saida);
    recuar();
    expect(c.ator.efeitos.some(f => f.tipo === 'firme')).toBe(true);
  });

  it('a prévia conta os contatos reais de cada trajetória, inclusive as quedas que erram', () => {
    for (const id of ['fragmentos_fogo', 'fragmentos_gelo', 'feixe_fogo']) {
      const testar = (percurso: string) => obter(ensaioDeCadencia(skill(id), { x: 3, y: 5 }, percurso)).avancar(2500);
      expect(testar('parado').acertos, id).toBe(testar('parado').total);
      const saiu = testar('sair');
      if (id === 'fragmentos_fogo') {
        expect(saiu.impactos).toHaveLength(3);
        expect(saiu.acertos).toBeLessThan(3);
      }
      const voltou = testar('voltar');
      expect([saiu.acertos, voltou.acertos], id).toEqual(id === 'fragmentos_fogo' ? [0, 2] : id === 'fragmentos_gelo' ? [4, 1] : [3, 0]);
      expect(testar('voltar')).toEqual(voltou);
    }
  });

  it('o sustento sagrado só desperta com cura efetiva e respeita recarga', () => {
    const c = cena('cura_sagrado');
    const j = c.ator;
    const b = obter(j.bolsa);
    b.barra = b.barra.map(() => 'cura_sagrado');
    const h = { ...c.hab, formas: [{ mod: 'sustento' as const, faixa: 10 }] };
    const curar = () => { aplicarImpacto(c.estado, ctx, j, { ...c.base, hab: h, indice: 0 }, c.saida); };
    const eventos = () => c.saida.filter(e => e.t === 'ressonancia');
    curar();
    expect(eventos()).toHaveLength(0);
    j.hp = 1;
    curar();
    curar();
    expect(eventos().map(e => e.ressonancia)).toEqual(['sustento_sagrado']);
  });
});
