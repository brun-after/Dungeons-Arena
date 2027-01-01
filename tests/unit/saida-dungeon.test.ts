import { expect, it } from 'vitest';
import { iniciarAcao, processarAutoAtaque } from '../../src/combat/acao';
import { causarDano } from '../../src/combat/efeitos-fluxo';
import { processarServosNecromantes } from '../../src/combat/necromancia';
import { trocarPosse } from '../../src/combat/posse';
import { processarSeguirAlvo } from '../../src/combat/seguir-alvo';
import { modoPorId } from '../../src/core/conteudo';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { alertarNinhos, processarIa } from '../../src/entities/ia';
import { alvoDaIa } from '../../src/entities/ia-estranhamento';
import { novoObjeto } from '../../src/world/objeto-novo';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena() {
  const ctx = { ...contexto(faseDeTexto(SALA_ABERTA)), modo: modoPorId(CONTEUDO, 'mundo') };
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const classe = CONTEUDO.classes.get('necromante'), preset = CONTEUDO.presets.get('goblin');
  if (!classe || !preset) throw Error('conteúdo ausente');
  const j = criarJogador(classe, 'j', 4, 5, ctx.balance);
  const inimigo = criarInimigo(preset, 'g', 5, 5, ctx.balance);
  estado.entidades.push(j, inimigo);
  processarServosNecromantes(estado, ctx, []);
  const servo = estado.entidades.find(e => e.invocacao?.donoId === j.id);
  if (!servo) throw Error('faltou servo');
  posicionar(servo, 5, 4);
  j.autoAtaque = j.seguirAlvo = true;
  j.alvoSelecionado = inimigo.id;
  return { estado, ctx, j, inimigo, servo, classe };
}

it('só o viajante e o servo passam despercebidos, por 20 s, sem imunidade nem iniciativa', () => {
  const { estado, ctx, j, servo, inimigo, classe } = cena();
  j.saidaDungeonAteTick = ticksDe(20000);
  const outro = criarJogador(classe, 'outro', j.x, j.y, ctx.balance);
  estado.entidades.push(outro);
  processarIa(estado, ctx, []);
  expect(inimigo.ia?.alvoId).toBe(outro.id);
  expect(servo.ia?.alvoId).toBeNull();
  processarAutoAtaque(estado, ctx, []);
  processarSeguirAlvo(estado, ctx, []);
  expect(j.acao).toBeNull();
  expect(j.seguindo).toBeUndefined();
  const hp = j.hp;
  causarDano(estado, ctx, j, 10, inimigo.id, 'armadilha', []);
  expect(j.hp).toBeLessThan(hp);
  estado.tick = ticksDe(20000) - 1;
  for (const e of [j, servo]) expect(alvoDaIa(estado, ctx, inimigo, e)).toBe(false);
  estado.tick++;
  expect(alvoDaIa(estado, ctx, inimigo, j)).toBe(true);
  expect(alvoDaIa(estado, ctx, inimigo, servo)).toBe(false);
  processarAutoAtaque(estado, ctx, []);
  processarIa(estado, ctx, []);
  expect(j.acao).toBeTruthy();
  expect(servo.ia?.alvoId).toBe(inimigo.id);
  expect(alvoDaIa(estado, ctx, inimigo, servo)).toBe(true);
});

it('um ataque manual revela o necromante e o servo se revela ao entrar em combate', () => {
  const { estado, ctx, j, servo, inimigo } = cena();
  j.saidaDungeonAteTick = ticksDe(20000);
  expect(iniciarAcao(estado, ctx, j, j.ataqueBasico, inimigo.id, [])).toBe(true);
  expect(alvoDaIa(estado, ctx, inimigo, j)).toBe(true);
  expect(alvoDaIa(estado, ctx, inimigo, servo)).toBe(false);
  processarIa(estado, ctx, []);
  expect(servo.ia?.alvoId).toBe(inimigo.id);
  expect(alvoDaIa(estado, ctx, inimigo, servo)).toBe(true);
});

it('dano indireto do servo também permite revide durante os 20 s', () => {
  const { estado, ctx, j, servo, inimigo } = cena();
  j.saidaDungeonAteTick = ticksDe(20000);
  const eventos: EventoSimulacao[] = [];
  causarDano(estado, ctx, inimigo, 5, servo.id, 'rastro_dano', eventos);
  alertarNinhos(estado, ctx, eventos, 0);
  processarIa(estado, ctx, []);
  expect(inimigo.ia).toMatchObject({ modo: 'perseguindo', alvoId: servo.id });
  expect(j.saidaDungeonAteTick).toBeUndefined();
});

it.each(['dono', 'servo', 'posse'])('o acampamento pausa a iniciativa com %s dentro do raio', quem => {
  const { estado, ctx, j, servo, inimigo } = cena();
  const dentro = quem === 'dono' ? j : servo;
  estado.objetos.push(novoObjeto('f', 'fogueira', dentro.x, dentro.y, { protecao: { circulo: false, selos: [], raio: 1 } }));
  if (quem === 'posse') {
    posicionar(j, servo.x, servo.y);
    trocarPosse(estado, j, servo.id);
    servo.alvoSelecionado = inimigo.id;
    expect(j.posseId).toBe(servo.id);
  }
  processarIa(estado, ctx, []);
  processarAutoAtaque(estado, ctx, []);
  expect(servo.ia?.alvoId).toBeNull();
  expect(servo.acao).toBeNull();
  if (quem !== 'servo') expect(j.acao).toBeNull();
  expect(j.autoAtaque).toBe(true);
  estado.objetos = [];
  estado.tick += ticksDe(1000);
  processarIa(estado, ctx, []);
  processarAutoAtaque(estado, ctx, []);
  expect(servo.acao).toBeTruthy();
});
