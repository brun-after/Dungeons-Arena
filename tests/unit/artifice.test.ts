import { fatorDeVelocidade, aoSerAtingido } from '../../src/combat/movimento-classe';
// Marco 63 (23/12/2026, D-239): o Artífice. O ciclo do construto (vestir, plantar, desmontar, vestir de novo pisando), os
// encaixes, a integridade e a sucata; o aliado que veste; as 21 máquinas com o Artífice, com um aliado e vazias; a
// preferência do Artífice; os três saltos; e os movimentos da classe.
import { describe, expect, it } from 'vitest';
import { recargaRestante } from '../../src/combat/acao';
import { integridadeDe, montagemDe, portadorDaMaquina, tempoDaPeca } from '../../src/combat/artifice/estado';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { botaoDaTecnomagia } from '../../src/ui/tecnomagia';
import { ticksDe } from '../../src/core/tempo';
import { opcaoDeInteragir } from '../../src/combat/artifice/maquina';
import { tecnicaDoArtifice } from '../../src/combat/artifice/tecnicas';
import { lerComando } from '../../src/arena/protocolo';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import type { Entidade } from '../../src/entities/entidade';
import { comKit, CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const SALA = ['####################', ...Array.from({ length: 14 }, () => '#..................#'), '####################'];
const PECAS = [...CONTEUDO.artifice.pecas.keys()];
const OBRAS = [...CONTEUDO.artifice.obras.values()];

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function cena(barra: string[] = ['construto_canhao', 'construto_barreira'], inimigos: [number, number][] = [[9, 6]], nivel = 30) {
  const ctx = contexto(faseDeTexto(SALA));
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const classe = obter(CONTEUDO.classes.get('tecnoartifice'));
  const j = comKit<Entidade>(criarJogador(classe, 'j', 5, 6, ctx.balance), barra);
  const amigo = comKit<Entidade>(criarJogador(obter(CONTEUDO.classes.get('guerreiro')), 'amigo', 5, 8, ctx.balance), ['golpe_atordoante', 'explosao']);
  for (const e of [j, amigo]) { e.nivel = nivel; e.hpMax = 400; e.hp = 400; e.mana = 400; e.manaMax = 400; e.autoAtaque = false; }
  estado.entidades.push(j, amigo);
  inimigos.forEach(([x, y], i) => {
    const b = criarInimigo(obter(CONTEUDO.presets.get('boneco')), `b${i}`, x, y, ctx.balance);
    b.hpMax = 100000;
    b.hp = 100000;
    estado.entidades.push(b);
  });
  const eventos: EventoSimulacao[] = [];
  const tick = (cmd?: unknown, quem = 'j') => {
    simular(estado, ctx, cmd ? [{ tick: estado.tick, entidadeId: quem, cmd: obter(lerComando(cmd), JSON.stringify(cmd)) }] : [], eventos, DT_MS);
  };
  const esperar = (ms: number) => { for (let i = 0; i < Math.ceil(ms / DT_MS); i++) tick(); };
  const tecla = (id: string, alvo?: unknown) => { tick({ t: 'usarHabilidade', id, ...(alvo !== undefined && { alvo }) }); };
  const fases = () => eventos.flatMap((e) => (e.t === 'tecnomagia' ? [e.fase] : []));
  const plantados = () => estado.entidades.filter((e) => e.invocacao?.tecno === 'peca');
  const ultimate = () => { j.cargaUltimate = 100; tick({ t: 'usarUltimate' }); };
  return { ctx, estado, j, amigo, eventos, tick, esperar, tecla, fases, plantados, ultimate };
}

/** Põe alguém num ponto, sem andar. */
const ir = (e: Entidade, x: number, y: number): void => { e.px = x; e.py = y; e.x = Math.round(x); e.y = Math.round(y); };
const maquinaVazia = (c: ReturnType<typeof cena>) => c.estado.entidades.find((e) => e.invocacao?.tecno === 'maquina');

describe('o ciclo do construto (D-239)', () => {
  it('a tecla veste, planta e desmonta; a recarga só começa no desmonte', () => {
    const c = cena();
    c.tecla('construto_canhao');
    expect(c.j.tecno?.pecas?.map((p) => p.peca)).toEqual(['canhao']);
    expect(recargaRestante(c.estado, 'j', 'construto_canhao')).toBe(0);
    c.tecla('construto_canhao', { x: 8, y: 9 });
    expect(c.j.tecno).toBeNull();
    const [corpo] = c.plantados();
    expect([corpo?.x, corpo?.y]).toEqual([8, 9]);
    expect(recargaRestante(c.estado, 'j', 'construto_canhao')).toBe(0);
    c.tecla('construto_canhao');
    expect(recargaRestante(c.estado, 'j', 'construto_canhao')).toBe(0);
    c.esperar(700);
    expect(c.plantados()).toHaveLength(0);
    expect(c.fases()).toEqual(expect.arrayContaining(['vestiu', 'plantou', 'desmontou']));
    expect(recargaRestante(c.estado, 'j', 'construto_canhao')).toBeGreaterThan(0);
    expect(c.estado.objetos.reduce((s, o) => s + (o.tipo === 'destrocos' ? (o.destrocos ?? 0) : 0), 0)).toBe(5);
  });

  it('pisar no plantado veste de novo com o dano que sofreu e o tempo já usado no chão', () => {
    const c = cena();
    c.tecla('construto_barreira');
    c.tecla('construto_barreira', { x: 5, y: 3 });
    const corpo = obter(c.plantados()[0]);
    corpo.hp -= 7;
    c.esperar(2000);
    c.tick({ t: 'irPara', x: 5, y: 3 });
    c.esperar(2500);
    expect(c.plantados()).toHaveLength(0);
    const p = obter(c.j.tecno?.pecas?.[0]);
    expect(p.peca).toBe('barreira');
    expect(p.integridade).toBe(p.max - 7);
    expect(p.chaoTicks).toBeLessThanOrEqual(p.maxChaoTicks - ticksDe(2000));
  });

  it('as 21 duplas se encaixam no corpo e lado a lado no chão', () => {
    for (const a of PECAS) for (const b of PECAS) {
      if (PECAS.indexOf(a) >= PECAS.indexOf(b)) continue;
      const c = cena([`construto_${a}`, `construto_${b}`]);
      c.tecla(`construto_${a}`);
      c.tecla(`construto_${b}`);
      expect(c.j.tecno?.pecas, `${a}+${b}`).toHaveLength(2);
      expect(c.fases()).toContain('encaixou');
      const vestida = montagemDe(c.ctx, c.j);
      c.tecla(`construto_${a}`, { x: 8, y: 9 });
      c.tecla(`construto_${b}`, { x: 9, y: 9 });
      expect(c.plantados(), `${a}+${b} no chão`).toHaveLength(1);
      expect(c.plantados()[0]?.tecno?.pecas).toHaveLength(2);
      expect(vestida).toBeDefined();
      c.esperar(3000);
    }
  });

  it('esgotar o chão primeiro guarda a peça para vestir e permite desmontá-la no corpo', () => {
    const c = cena(undefined, []);
    const id = 'construto_barreira';
    c.tecla(id);
    c.esperar(5000);
    c.tecla(id, { x: 8, y: 9 });
    c.esperar(25000);
    expect(c.plantados()).toHaveLength(0);
    expect(c.estado.camposTaticos?.some((x) => x.construto)).toBeFalsy();
    expect(c.j.tecno?.guardadas?.[0]?.item).toMatchObject({ chaoTicks: 0, corpoTicks: ticksDe(20000) - 1 });
    expect(recargaRestante(c.estado, 'j', id)).toBe(0);
    c.tecla(id);
    expect(c.j.tecno?.pecas?.[0]?.chaoTicks).toBe(0);
    c.tecla(id);
    expect(recargaRestante(c.estado, 'j', id)).toBe(0);
    c.esperar(500);
    expect(c.fases()).toContain('desmontou');
    expect(c.j.tecno?.pecas).toBeUndefined();
    expect(recargaRestante(c.estado, 'j', id)).toBeGreaterThan(0);
  });

  it('permite usar 25 s no corpo e depois os 25 s no chão sem pagar outra montagem', () => {
    const c = cena(undefined, []);
    const id = 'construto_canhao';
    const botao = () => botaoDaTecnomagia(c.estado, c.ctx, c.j, obter(resolverHabilidade(c.ctx, id)));
    c.tecla(id);
    c.esperar(10000);
    expect(botao()?.duracao).toBeCloseTo(0.6);
    expect(botao()?.dica).toContain('Corpo 15 s · Chão 25 s');
    c.esperar(15000);
    expect(c.j.tecno?.pecas).toBeUndefined();
    expect(montagemDe(c.ctx, c.j)).toBeUndefined();
    expect(c.j.tecno?.guardadas?.[0]?.item).toMatchObject({ corpoTicks: 0, chaoTicks: ticksDe(25000) });
    expect(botao()).toMatchObject({ guia: 'Plantar 2s', mana: 0, recarga: 0 });
    expect(c.estado.objetos.some((o) => o.tipo === 'destrocos')).toBe(false);
    // O último tick antes de completar os 2 s ainda aceita a troca.
    for (let i = 0; i < ticksDe(2000) - 2; i++) c.tick();
    expect(botao()?.guia).toBe('Plantar 1s');
    c.j.mana = 0;
    c.tecla(id, { x: 5, y: 9 });
    const corpo = obter(c.plantados()[0]);
    c.tick({ t: 'interagir', tecno: 'vestir', alvo: corpo.id }, 'amigo');
    ir(c.j, corpo.x, corpo.y);
    c.esperar(24000);
    expect(c.amigo.tecno?.pecas).toBeUndefined();
    expect(c.plantados()).toEqual([corpo]);
    expect(corpo.hp).toBe(corpo.hpMax);
    expect(recargaRestante(c.estado, 'j', id)).toBe(0);
    c.esperar(1000);
    expect(c.plantados()).toHaveLength(0);
    expect(c.fases()).toContain('venceu');
    expect(c.estado.objetos.some((o) => o.tipo === 'destrocos')).toBe(true);
    expect(recargaRestante(c.estado, 'j', id)).toBeGreaterThan(0);
  });

  it.each(['corpo', 'chão'])('após esgotar o tempo no %s, fica inativa por 2 s e começa a recarga cheia', (modo) => {
    const c = cena(undefined, []), id = 'construto_barreira';
    const botao = () => botaoDaTecnomagia(c.estado, c.ctx, c.j, obter(resolverHabilidade(c.ctx, id)));
    c.tecla(id);
    if (modo === 'chão') c.tecla(id, { x: 8, y: 9 });
    c.esperar(25000);
    const parou = obter(c.eventos.find((e) => e.t === 'tecnomagia' && e.fase === 'guardou'));
    expect(botao()?.guia).toBe(modo === 'chão' ? 'Vestir 2s' : 'Plantar 2s');
    ir(c.j, 2, 2);
    while (c.estado.tick < parou.tick + ticksDe(2000)) c.tick();
    expect(c.j.tecno?.pecas).toBeUndefined();
    expect(c.plantados()).toHaveLength(0);
    expect(c.estado.camposTaticos?.some((x) => x.construto)).toBeFalsy();
    expect(c.fases()).not.toContain('venceu');
    expect(recargaRestante(c.estado, 'j', id)).toBe(0);
    expect(botao()?.recarga).toBe(1);
    // No tick exato em que termina a janela, um comando não pode resgatar a peça.
    c.tecla(id, { x: 8, y: 9 });
    const fim = parou.tick + ticksDe(2000);
    expect(c.eventos).toContainEqual(expect.objectContaining({ t: 'acaoRecusada', motivo: 'recarga', tick: fim }));
    expect(c.eventos).toContainEqual(expect.objectContaining({ t: 'tecnomagia', fase: 'venceu', tick: fim }));
    expect(c.estado.recargas['j_construto_barreira']).toBe(fim + ticksDe(8000));
    expect(c.j.tecno?.guardadas).toBeUndefined();
    expect(c.estado.objetos).toContainEqual(expect.objectContaining({ tipo: 'destrocos', destrocos: 3, x: modo === 'chão' ? 8 : 5, y: modo === 'chão' ? 9 : 6 }));
    c.tecla(id);
    expect(c.j.tecno?.pecas).toBeUndefined();
    c.esperar(8000);
    c.tecla(id);
    expect(c.j.tecno?.pecas?.[0]).toMatchObject({ corpoTicks: ticksDe(25000), chaoTicks: ticksDe(25000) });
  });

  it('termina o desmonte se o tempo no chão acabar durante o golpe e só então inicia a recarga', () => {
    const c = cena(undefined, []), id = 'construto_canhao';
    c.tecla(id);
    c.tecla(id, { x: 5, y: 9 });
    c.esperar(24900);
    c.tecla(id);
    c.esperar(100);
    expect(c.plantados()).toHaveLength(0);
    expect(recargaRestante(c.estado, 'j', id)).toBe(0);
    c.esperar(200);
    expect(c.j.tecno?.guardadas).toBeUndefined();
    const desmonte = obter(c.eventos.find((e) => e.t === 'tecnomagia' && e.fase === 'desmontou'));
    expect(desmonte).toMatchObject({ x: 5, y: 9 });
    expect(c.estado.recargas['j_construto_canhao']).toBe(desmonte.tick + ticksDe(8000));
  });

  it('pausa o relógio fora de uso mesmo ao emprestar, buscar e remanejar', () => {
    const c = cena(undefined, []), id = 'construto_canhao';
    c.tecla(id);
    c.esperar(3000);
    c.tecla(id, { x: 5, y: 9 });
    c.esperar(4000);
    const corpo = obter(c.plantados()[0]);
    c.tick({ t: 'interagir', tecno: 'vestir', alvo: corpo.id }, 'amigo');
    c.esperar(2000);
    c.tecla(id);
    const p = obter(c.j.tecno?.pecas?.[0]);
    expect(p.corpoTicks).toBe(ticksDe(20000) - 2);
    expect(p.chaoTicks).toBe(ticksDe(21000) - 1);
    c.tecla(id, { x: 5, y: 9 });
    c.esperar(1000);
    c.tick({ t: 'movimentoClasse', botao: 2, alvo: { x: 10, y: 5 } });
    const q = obter(c.plantados()[0]?.tecno?.pecas?.[0]);
    expect(q.corpoTicks).toBe(ticksDe(20000) - 3);
    expect(tempoDaPeca(q, true, c.estado.tick)).toBe(ticksDe(20000) - 3);
    expect(recargaRestante(c.estado, 'j', id)).toBe(0);
  });

  it('o encaixe guarda só a peça vencida e a quebra da outra inicia apenas a recarga dela', () => {
    const c = cena(undefined, []);
    c.tecla('construto_canhao');
    c.esperar(5000);
    c.tecla('construto_barreira');
    c.esperar(20000);
    expect(c.j.tecno?.guardadas?.map((g) => g.item.peca)).toEqual(['canhao']);
    const p = obter(c.j.tecno?.pecas?.[0]);
    expect(p.peca).toBe('barreira');
    expect(tempoDaPeca(p, false, c.estado.tick)).toBe(ticksDe(5000) - 1);
    p.integridade = 0;
    c.tick();
    expect(c.fases()).toContain('quebrou');
    expect(recargaRestante(c.estado, 'j', 'construto_barreira')).toBeGreaterThan(0);
    expect(recargaRestante(c.estado, 'j', 'construto_canhao')).toBe(0);
  });

  it('a barreira vestida bloqueia o tiro da frente e a peça sente', () => {
    const c = cena(undefined, []);
    c.tecla('construto_barreira');
    c.j.olhando = 'E';
    const atirador = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'tiro', 11, 6, c.ctx.balance);
    c.estado.entidades.push(atirador);
    const antes = c.j.hp;
    c.estado.projeteis.push({ id: 999, acaoId: 1, donoId: 'tiro', equipeDono: atirador.equipe, habilidadeId: 'seta_arcana', chave: 'seta_arcana', x: 10, y: 6, dirX: -1, dirY: 0, velocidade: 12, restante: 12, atravessa: false, atingidos: [], bonusAtributo: 5, carisma: 0, multRolagem: 1, potencia: 1, multDano: 3, multCura: 1 });
    c.esperar(1200);
    expect(c.j.hp).toBe(antes);
    expect(c.fases()).toContain('bloqueou');
    const p = obter(c.j.tecno?.pecas?.[0]);
    expect(p.integridade).toBeLessThan(p.max);
  });

  it('o aliado do grupo veste a plantada com a tecla de interagir e a mesma tecla devolve; a tecla da peça a traz de volta', () => {
    const c = cena();
    c.tecla('construto_canhao');
    c.tecla('construto_canhao', { x: 5, y: 9 });
    const corpo = obter(c.plantados()[0]);
    c.tick({ t: 'interagir', tecno: 'vestir', alvo: corpo.id }, 'amigo');
    expect(c.amigo.tecno?.pecas?.[0]?.donoId).toBe('j');
    c.tick({ t: 'interagir', tecno: 'devolver', alvo: 'j' }, 'amigo');
    expect(c.amigo.tecno).toBeNull();
    const [deVolta] = c.plantados();
    ir(c.amigo, obter(deVolta).px, obter(deVolta).py - 1);
    c.tick({ t: 'interagir', tecno: 'vestir', alvo: obter(deVolta).id }, 'amigo');
    expect(c.amigo.tecno?.pecas).toHaveLength(1);
    c.tecla('construto_canhao');
    expect(c.amigo.tecno).toBeNull();
    expect(c.j.tecno?.pecas).toHaveLength(1);
  });

  it('os construtos vestidos trocam o básico e os plantados atiram sozinhos', () => {
    const c = cena();
    c.tecla('construto_canhao');
    c.tick({ t: 'selecionarAlvo', alvo: 'b0' });
    c.tick({ t: 'ataqueBasico', alvo: 'b0' });
    c.esperar(1500);
    expect(c.eventos.some((e) => e.t === 'impacto' && e.habilidadeId === 'tec_canhao' && e.fonteId === 'j' && e.dano > 0)).toBe(true);
    c.tecla('construto_canhao', { x: 6, y: 9 });
    c.esperar(4000);
    const corpo = obter(c.plantados()[0]);
    expect(c.eventos.some((e) => e.t === 'impacto' && e.habilidadeId === 'tec_canhao' && e.fonteId === corpo.id && e.dano > 0)).toBe(true);
  });

  it('o estado com tecnomagia clona sem partilhar nada', () => {
    const c = cena();
    c.tecla('construto_canhao');
    const copia = clonarEstado(c.estado);
    obter(c.j.tecno?.pecas?.[0]).integridade = 1;
    expect(copia.entidades[0]?.tecno?.pecas?.[0]?.integridade).toBeGreaterThan(1);
  });
});

describe('as 21 Obras-primas (D-239)', () => {
  for (const obra of OBRAS) {
    it(`${obra.nome}: o Artífice, o aliado e ela sozinha`, () => {
      const [a, b] = obra.pecas;
      const teclas = [`construto_${a}`, `construto_${b}`];
      const c = cena(teclas, [[9, 6], [9, 7], [10, 6]]);
      c.tecla(obter(teclas[0]));
      c.ultimate();
      c.esperar(1500);
      const m = obter(c.j.tecno?.maquina, `máquina de ${obra.id}`);
      expect(m.obra).toBe(obra.id);
      expect(c.j.tecno?.pecas).toBeUndefined();
      const dano = (quem: string) => c.eventos.reduce((s, e) => s + (e.t === 'impacto' && e.fonteId === quem ? e.dano + e.cura : 0), 0);
      c.tick({ t: 'selecionarAlvo', alvo: 'b0' });
      c.j.hp = 200;
      const b0 = obter(c.estado.entidades.find((e) => e.id === 'b0'));
      for (const id of teclas) { ir(c.j, b0.px - 1, b0.py); c.tecla(id, 'b0'); c.esperar(1500); }
      expect(c.eventos.filter((e) => e.t === 'acaoRecusada')).toEqual([]);
      const meu = dano('j');
      expect(meu, 'os golpes do Artífice').toBeGreaterThan(0);
      // R: sai, e a máquina fica lutando sozinha.
      c.tick({ t: 'usarUltimate' });
      expect(c.j.tecno?.maquina).toBeUndefined();
      const corpo = obter(maquinaVazia(c), 'a máquina vazia');
      c.esperar(3500);
      expect(dano(corpo.id), 'a máquina sozinha').toBeGreaterThan(0);
      // O aliado entra com E.
      ir(c.amigo, corpo.px + 1, corpo.py);
      expect(opcaoDeInteragir(c.estado, c.ctx, c.amigo)).toEqual({ tecno: 'entrar', alvo: corpo.id });
      c.tick({ t: 'interagir', tecno: 'entrar', alvo: corpo.id }, 'amigo');
      expect(c.amigo.tecno?.maquina?.obra).toBe(obra.id);
      expect(maquinaVazia(c)).toBeUndefined();
      // R do Artífice a chama de volta: aviso de meio segundo, o aliado desce e ela vem.
      c.tick({ t: 'usarUltimate' });
      expect(c.amigo.tecno?.maquina).toBeDefined();
      c.esperar(600);
      expect(c.amigo.tecno?.maquina).toBeUndefined();
      // No fim desaba, devolve as peças inteiras e deixa sucata.
      c.esperar(12000);
      expect(portadorDaMaquina(c.estado, 'j')).toBeUndefined();
      expect(c.fases()).toContain('desabou');
      expect(teclas.map((id) => recargaRestante(c.estado, 'j', id))).toEqual([0, 0]);
    });
  }

  it('quem veste leva 10% do dano; o resto sai da vida dela', () => {
    const c = cena();
    c.ultimate();
    c.esperar(1500);
    const m = obter(c.j.tecno?.maquina);
    const vida = m.vida;
    const golpe = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'g', 6, 6, c.ctx.balance);
    c.estado.entidades.push(golpe);
    c.j.hp = c.j.hpMax;
    c.j.efeitos.push({ tipo: 'queimando', valor: 40, pct: 0, ateTick: c.estado.tick + 90, inicioTick: c.estado.tick, origemId: 'g', proximoTick: c.estado.tick + 1 } as never);
    c.esperar(1500);
    const naMaquina = vida - m.vida, nele = c.j.hpMax - c.j.hp;
    expect(naMaquina).toBeGreaterThan(0);
    expect(nele).toBeLessThan(naMaquina / 4);
  });

  it('os três movimentos viram saltos: frente, trás e parado, que empurra', () => {
    const c = cena(undefined, [[7, 6]]);
    c.ultimate();
    c.esperar(1500);
    const { x } = c.j;
    c.tick({ t: 'movimentoClasse', botao: 1, dx: 1, dy: 0 });
    expect(c.j.x).toBeLessThan(x);
    c.esperar(1000);
    c.tick({ t: 'movimentoClasse', botao: 0, dx: 1, dy: 0 });
    c.esperar(1000);
    const alvo = obter(c.estado.entidades.find((e) => e.id === 'b0'));
    const antes = alvo.px;
    ir(c.j, alvo.x - 1, alvo.y);
    c.tick({ t: 'movimentoClasse', botao: 2 });
    c.esperar(900);
    expect(c.fases().filter((f) => f === 'saltou').length).toBe(3);
    expect(alvo.px).not.toBe(antes);
  });

  it('o aliado pede a vez ao Artífice que está dentro, e só entra se ele aceitar', () => {
    const c = cena();
    c.ultimate();
    c.esperar(1500);
    ir(c.amigo, c.j.px + 1, c.j.py);
    expect(opcaoDeInteragir(c.estado, c.ctx, c.amigo)?.tecno).toBe('pedir');
    c.tick({ t: 'interagir', tecno: 'pedir', alvo: 'j' }, 'amigo');
    expect(c.amigo.tecno?.maquina).toBeUndefined();
    expect(opcaoDeInteragir(c.estado, c.ctx, c.j)).toEqual({ tecno: 'aceitar', alvo: 'amigo' });
    c.tick({ t: 'interagir', tecno: 'aceitar', alvo: 'amigo' });
    expect(c.amigo.tecno?.maquina).toBeDefined();
    expect(c.j.tecno?.maquina).toBeUndefined();
  });

  it('o Artífice cai e a máquina continua; ele sai do jogo e ela desaba', () => {
    const c = cena();
    c.ultimate();
    c.esperar(1500);
    c.tick({ t: 'usarUltimate' });
    c.j.hp = 0;
    c.esperar(1000);
    expect(maquinaVazia(c)).toBeDefined();
    c.estado.entidades = c.estado.entidades.filter((e) => e !== c.j);
    c.esperar(200);
    expect(maquinaVazia(c)).toBeUndefined();
  });
});

describe('os movimentos do Artífice (D-239)', () => {
  const principal = { t: 'movimentoClasse', botao: 0 };
  const ligar = { t: 'movimentoClasse', botao: 1 };
  it.each([[1,10], [49,10], [50,13], [99,13], [100,15]] as const)('limita a mira do vórtice no nível %i a %i células', (nivel, alcance) => {
    const c = cena(undefined, [], nivel);
    c.j.x = c.j.px = 2;
    c.tick({ ...principal, alvo: {x:18,y:6} });
    c.esperar(1500);
    expect(c.j.x).toBe(2 + alcance);
  });

  it('alterna a altura mesmo com o teleporte em recarga, sem gastar carga', () => {
    const c = cena(undefined, [], 1);
    c.tick({ ...principal, alvo: {x:8,y:6} });
    c.esperar(1600);
    const cargas = c.j.movimentoClasse?.cargas.vortice_espacial?.slice();
    expect(cargas).toHaveLength(1);
    c.tick(ligar);
    c.tick(principal);
    expect(c.j.movimentoClasse?.modo?.jetpack).toBe('alto');
    c.tick(principal);
    expect(c.j.movimentoClasse?.modo?.jetpack).toBe('baixo');
    expect(c.j.movimentoClasse?.cargas.vortice_espacial).toEqual(cargas);
  });

  it('o vórtice dura 1500 ms e não veste peças pelo caminho', () => {
    const c = cena(undefined, []);
    c.tecla('construto_canhao');
    c.tecla('construto_canhao', { x: 7, y: 6 });
    c.tick({ t: 'movimentoClasse', botao: 0, alvo: { x: 9, y: 6 } });
    const modo = obter(c.j.movimentoClasse?.modo);
    expect(obter(modo.ateTick) - modo.desdeTick).toBe(ticksDe(1500));
    c.tick({ t: 'mover', dir: 'N' });
    c.esperar(650);
    expect([c.j.px, c.j.py]).toEqual([5,6]);
    c.tick(ligar);
    c.esperar(150);
    expect([c.j.px, c.j.py]).toEqual([9,6]);
    expect(c.j.movimentoClasse?.modo?.tipo).toBe('vortice');
    c.esperar(700);
    expect(c.j.movimentoClasse?.modo).toBeUndefined();
    expect(c.plantados()).toHaveLength(1);
    expect(c.eventos.filter(e=>e.t==='deslocado' && e.causa==='teleporte')).toHaveLength(1);
  });

  it('o jetpack mantém a velocidade em combate e permite remanejar no alto sem vestir', () => {
    const c = cena(undefined, []);
    c.tick(ligar);
    const fim = c.j.movimentoClasse?.modo?.ateTick;
    const rapido = fatorDeVelocidade(c.ctx,c.j);
    expect(rapido).toBeGreaterThan(1);
    c.tecla('construto_canhao');
    c.tecla('construto_canhao', {x:7,y:6});
    c.tick(principal);
    aoSerAtingido(c.estado,c.j,c.eventos);
    expect(fatorDeVelocidade(c.ctx,c.j)).toBeGreaterThan(1);
    expect(fatorDeVelocidade(c.ctx,c.j)).toBeLessThan(rapido);
    c.tick({t:'movimentoClasse',botao:2,alvo:{x:9,y:6}});
    expect(c.plantados()[0]?.x).toBe(9);
    c.tick({t:'irPara',x:9,y:6});
    c.esperar(1600);
    expect(c.j.x).toBe(9);
    expect(c.j.movimentoClasse?.modo).toMatchObject({jetpack:'alto',ateTick:fim});
    expect(c.plantados()).toHaveLength(1);
    c.tick(principal);
    expect(fatorDeVelocidade(c.ctx,c.j)).toBe(rapido);
    expect(c.j.tecno?.pecas).toHaveLength(1);
    c.tick(ligar);
    expect(c.j.movimentoClasse?.modo).toBeUndefined();
  });

  it.each(['baixo','alto'])('o Canhão acerta sem cancelar o voo %s', nivel => {
    const c = cena();
    c.tecla('construto_canhao');
    c.tick(ligar);
    if (nivel === 'alto') c.tick(principal);
    const velocidade = fatorDeVelocidade(c.ctx,c.j);
    c.tick({ t: 'selecionarAlvo', alvo: 'b0' });
    c.tick({ t: 'ataqueBasico', alvo: 'b0' });
    c.esperar(1500);
    expect(c.eventos.some(e => e.t === 'impacto' && e.habilidadeId === 'tec_canhao' && e.fonteId === 'j' && e.dano > 0)).toBe(true);
    expect(c.j.movimentoClasse?.modo?.jetpack).toBe(nivel);
    expect(fatorDeVelocidade(c.ctx,c.j)).toBe(velocidade);
  });

  it('Remanejar junta os plantados na mira e eles se encaixam', () => {
    const c = cena(undefined, []);
    c.tecla('construto_canhao');
    c.tecla('construto_barreira');
    c.tecla('construto_canhao', { x: 3, y: 4 });
    c.tecla('construto_barreira', { x: 8, y: 9 });
    expect(c.plantados()).toHaveLength(2);
    c.tick({ t: 'movimentoClasse', botao: 2, alvo: { x: 10, y: 5 } });
    expect(c.plantados()).toHaveLength(1);
    expect([c.plantados()[0]?.x, c.plantados()[0]?.y]).toEqual([10, 5]);
    expect(integridadeDe(c.plantados()[0]?.tecno?.pecas)).toBeGreaterThan(0);
  });
});

describe('as técnicas de estilo que mexem nas peças e na sucata', () => {
  const uso = (c: ReturnType<typeof cena>) => ({ estado: c.estado, ctx: c.ctx, e: c.j, acaoId: 1, saida: [] });
  it('o Canteiro só tem o que fazer com uma peça, e recupera a que está no corpo', () => {
    const c = cena(undefined, []);
    expect(tecnicaDoArtifice(uso(c), 'engenheiro_de_campo')).toBe(false);
    c.tecla('construto_canhao');
    const p = obter(c.j.tecno?.pecas?.[0]);
    p.integridade = Math.round(p.max / 2);
    const antes = p.integridade;
    expect(tecnicaDoArtifice(uso(c), 'engenheiro_de_campo')).toBe(true);
    expect(p.integridade).toBe(antes + Math.round(p.max * 0.15));
  });
  it('o Ímã de Sucata arranca uma peça quando não há nenhuma solta', () => {
    const c = cena(undefined, []);
    expect(c.estado.objetos.some((o) => (o.destrocos ?? 0) > 0)).toBe(false);
    expect(tecnicaDoArtifice(uso(c), 'sucateiro')).toBe(true);
    expect(c.estado.objetos.reduce((s, o) => s + (o.destrocos ?? 0), 0)).toBe(1);
  });
});
