import { describe, expect, it } from 'vitest';
import { modoPorId } from '../../src/core/conteudo';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import type { Comando } from '../../src/core/comandos';
import { criarJogador } from '../../src/entities/fabrica';
import { montarLugar } from '../../src/mundo/lugares';
import { regiaoPorId } from '../../src/mundo/reino';
import { passavel, tipoEm } from '../../src/world/fase';
import { ALTURA_VOO, alturaDoJetpack, propulsao } from '../../src/render/movimento/voo-artifice';
import { CELULA_PX } from '../../src/render/camera-calculo';
import { CONTEUDO } from '../apoio/fases';

function vila(classe: string) {
  const reino = CONTEUDO.reinos.get('reino_central'), ficha = CONTEUDO.classes.get(classe);
  if (!reino || !ficha) throw Error('Conteúdo ausente');
  const regiao = regiaoPorId(reino, 'vila_do_centro');
  if (!regiao?.vila) throw Error('Vila ausente');
  const { ctx, estado } = montarLugar(CONTEUDO, reino, {tipo:'regiao', regiao}, modoPorId(CONTEUDO, 'mundo'));
  const v = regiao.vila, y = v.y + 4;
  let x = v.x + v.raio + 1;
  while (x > v.x && tipoEm(ctx.fase,x,y) !== 'parede') x--;
  expect(x).toBeGreaterThan(v.x+v.raio*.75);
  expect(passavel(ctx.fase,x-2,y) && passavel(ctx.fase,x+2,y)).toBe(true);
  const j = criarJogador(ficha,'local',x-2,y,ctx.balance);
  estado.entidades = [j];
  const passo = (...cmds: Comando[]) => { simular(estado, ctx, cmds.map(cmd=>({cmd,entidadeId:j.id,tick:estado.tick})), [], DT_MS); };
  const andar = (n:number) => { for (let i=0;i<n;i++) passo(); };
  return {j,x,y,ctx,estado,passo,andar};
}

const altura = {t:'movimentoClasse',botao:1,alternarAltura:true} as const;
const ligar = {t:'movimentoClasse',botao:1} as const;
describe('voo na muralha da Vila do Centro', () => {
  it.each(['mago','tecnoartifice'])('%s passa pelo muro sem entrar pelo portão', classe => {
    const {j,x,y,ctx,passo,andar} = vila(classe);
    if (classe === 'mago') passo({t:'movimentoClasse',botao:0});
    else passo(ligar,altura);
    passo({t:'irPara',x:x+2,y});
    andar(65);
    expect(j.x).toBe(x+2);
    expect(j.y).toBe(y);
    expect(j.movimentoClasse?.modo?.tipo).toBe('voo');
    expect(ALTURA_VOO).toBeGreaterThan(ctx.balance.visual.paredeIso.altura * CELULA_PX);
    passo({t:'mover',dir:'O',dx:-1000,dy:0});
    andar(42);
    expect(j.px).toBeLessThan(x);
  });
  it('voo baixo para na parede, C e V não pousam nela e o fim automático procura chão', () => {
    const {j,x,y,ctx,estado,passo,andar} = vila('tecnoartifice');
    passo(ligar,{t:'mover',dir:'E',dx:1000,dy:0});
    andar(45);
    expect(j.px).toBeLessThan(x-.5);
    passo(altura,{t:'irPara',x,y});
    andar(28);
    expect(j.x).toBe(x);
    passo(altura,ligar);
    const m = j.movimentoClasse?.modo;
    if (!m?.ateTick) throw Error('Pousou sobre o muro');
    expect(m.jetpack).toBe('alto');
    expect(alturaDoJetpack(propulsao(m,estado.tick,0,false))).toBe(ALTURA_VOO);
    andar(m.ateTick-estado.tick+1);
    expect(j.movimentoClasse?.modo).toBeUndefined();
    expect(passavel(ctx.fase,j.x,j.y)).toBe(true);
  });
  it('a mesma muralha fechada ao jogador continua barrando o voo', () => {
    const {j,x,ctx,passo,andar} = vila('tecnoartifice');
    Object.assign(ctx.modo, {vilasFechadas:['vila_do_centro']});
    j.x = j.px = x+2;
    passo(ligar,altura,{t:'mover',dir:'O',dx:-1000,dy:0});
    andar(50);
    expect(j.px).toBeGreaterThan(x);
  });
});
