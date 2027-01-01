import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { clonarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { vigiaZona } from '../../src/entities/criaturas/zona-formas';
import { conduzirZona, removerZonasEncerradas } from '../../src/entities/criaturas/zonas-controle';
import { criarJogador } from '../../src/entities/fabrica';
import { criarEstadoIa } from '../../src/entities/ia';
import { conferirNoite } from '../../src/mundo/noite';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { processarMortes } from '../../src/progression/morte';
import { estadoInicialDaFase } from '../../src/save/fases-campanha';
import { processarEnxame } from '../../src/world/enxame';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const comum = (x: number, y = 5, preset = 'fornalheiro', nivel = 50) => ({ x, y, preset, nivel });
function povoar(inimigos: ReturnType<typeof comum>[], ordem = 1) {
  const fase = faseDeTexto(Array.from({ length: 32 }, () => '.'.repeat(96)));
  const ctx = contexto({ ...fase, inimigos, ordem }, undefined, 'mundo');
  return { ctx, estado: estadoInicialDaFase(ctx) };
}

function jogador() {
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw Error('classe ausente');
  return criarJogador(classe, 'j1', 10, 5, BALANCE_PADRAO);
}

describe('Dispersão dos conjuradores de Zona de Controle', () => {
  it('mantém a horda e separa os conjuradores de dimensões diferentes pela distância euclidiana', () => {
    const grupo = [comum(5), comum(21, 21, 'marionetista'), comum(29), comum(52), comum(53)];
    const { estado } = povoar(grupo);
    expect(estado.entidades.map(({ x, y, preset, nivel }) => ({ x, y, preset, nivel }))).toEqual(grupo);
    expect(estado.entidades.filter(vigiaZona).map(e => e.x)).toEqual([5, 29, 53]);
  });

  it('reserva primeiro o lugar dos chefes e ignora os que ainda não têm zona', () => {
    const { estado } = povoar([comum(5), comum(8, 5, 'rei_goblin', 15), comum(40, 5, 'rei_goblin', 14), comum(42)]);
    expect(estado.entidades.filter(vigiaZona).map(e => e.x)).toEqual([8, 42]);
  });

  it('o segundo inimigo não assume a zona logo após o abate e mantém seu papel ao renascer', () => {
    const { estado, ctx } = povoar([comum(5), comum(8)]);
    const [primeiro, segundo] = estado.entidades;
    if (!primeiro || !segundo) throw Error('grupo incompleto');
    const alvo = jogador();
    estado.entidades.push(alvo);
    primeiro.ia = criarEstadoIa(estado, primeiro, ctx.balance.ia);
    segundo.ia = criarEstadoIa(estado, segundo, ctx.balance.ia);
    estado.tick = ticksDe(3000);
    expect(conduzirZona(estado, ctx, primeiro, alvo, false, [])).toBe(true);
    primeiro.hp = 0;
    processarMortes(estado, ctx, []);
    removerZonasEncerradas(estado, ctx);
    estado.tick += ticksDe(1000);
    expect(estado.zonasControle).toBeUndefined();
    expect(conduzirZona(estado, ctx, segundo, alvo, false, [])).toBe(false);
    expect(estado.zonasControle).toBeUndefined();
    segundo.hp = 0;
    processarMortes(estado, ctx, []);
    const copia = clonarEstado(estado);
    copia.tick += ticksDe(ctx.balance.respawn.inimigoS * 1000);
    processarMortes(copia, ctx, []);
    expect(copia.entidades).toHaveLength(3);
    expect(copia.entidades.filter(vigiaZona).map(e => e.id)).toEqual([primeiro.id]);
  });

  it('os reforços ao lado do original não multiplicam as zonas', () => {
    const { estado } = povoar([comum(15, 15)], 10);
    expect(estado.entidades.length).toBeGreaterThan(1);
    expect(estado.entidades.filter(vigiaZona)).toHaveLength(1);
  });

  it('as levas de enxame não colocam dois conjuradores juntos', () => {
    const { estado, ctx } = povoar([comum(17), comum(20)]);
    estado.entidades = [jogador()];
    estado.reservaEnxame = [0, 1];
    processarEnxame(estado, ctx);
    expect(estado.entidades).toHaveLength(3);
    expect(estado.entidades.filter(vigiaZona)).toHaveLength(1);
  });

  it('dispersa também as criaturas que chegam pela mata', () => {
    const { estado, ctx } = povoar([comum(28)]);
    const regiao = reinoDoConteudo(ctx.conteudo).regioes.find(r => r.nivel[0] >= 30);
    if (!regiao) throw Error('região ausente');
    estado.entidades.push(jogador());
    const local = { ...ctx, fase: { ...ctx.fase, matas: [{ x: 26, y: 6, raio: 3 }] } };
    expect(conferirNoite(estado, local, { ...regiao, inimigos: ['fornalheiro'] }, 0)).toBeGreaterThan(0);
    expect(estado.entidades.filter(vigiaZona)).toHaveLength(1);
  });
});
