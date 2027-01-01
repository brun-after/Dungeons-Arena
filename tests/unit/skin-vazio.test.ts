import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { movimentosDosBotoes, usarMovimento } from '../../src/combat/movimento-classe';
import { erguer } from '../../src/combat/necromancia';
import { criarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { atras } from '../../src/render/movimento/almas-do-vazio';
import { NuvemDaNevoa } from '../../src/render/movimento/nuvem-nevoa';
import { modeloVivoDe } from '../../src/render/preparar-personagens';
import { BEBEDOR, cinzasDoPasso, noCaixao, VAZIO, type Cinzas } from '../../src/render/skin-vazio';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 5, faseId: ctx.fase.id });
  const classe = ctx.conteudo.classes.get('necromante');
  if (!classe) throw Error('Necromante ausente');
  const dono = criarJogador(classe, 'n', 2, 6, ctx.balance);
  dono.aparencia = { arma: null, secundaria: null, cabeca: null, corpo: null, capa: null, formaArma: null, elementoArma: null, formaMaxima: null, skin: VAZIO };
  estado.entidades.push(dono);
  erguer(estado, ctx, dono, 'servo', null, []);
  const servo = estado.entidades.at(-1);
  if (!servo?.invocacao) throw Error('Servo ausente');
  return { ctx, estado, dono, servo };
}

describe('Vazio', () => {
  it('emite cinzas só ao andar, sem unir teleportes nem deixar resíduos depois da troca', () => {
    const m: { raiz: Container; cinzas?: Cinzas } = { raiz: new Container() };
    m.raiz.addChild(new Container());
    const andar = (x: number, ms: number) => { cinzasDoPasso(m, true, { x, y: 1 }, ms, false); };
    andar(0, 0);
    andar(0, 100);
    andar(160, 150);
    expect(m.cinzas?.flocos).toHaveLength(0);
    andar(165, 210);
    expect(m.cinzas?.flocos.length).toBeGreaterThan(0);
    andar(165, 1200);
    expect(m.cinzas?.flocos).toHaveLength(0);
    cinzasDoPasso(m, false, { x: 165, y: 1 }, 1300, false);
    expect(m.raiz.children).toHaveLength(1);
  });

  it('reutiliza o modelo do Bebedor e conserva o servo para a troca do posto', () => {
    const { estado, ctx, dono, servo } = cena();
    expect(modeloVivoDe(dono, 'necromante', 0)).toBe(ctx.conteudo.presets.get('vampiro')?.modelo);
    expect(modeloVivoDe(dono, 'mago', 0)).not.toBe(BEBEDOR);
    expect(movimentosDosBotoes(ctx, dono).map(m => m.tipo)).toEqual(['troca', 'posto', 'nevoa']);
    expect(noCaixao(servo, estado)).toBe(false);
    const posto = () => { usarMovimento(estado, ctx, dono, [], undefined, undefined, { x: 8, y: 4 }, 1); };
    posto();
    const guarda = estado.entidades.find(e => e.invocacao?.posto);
    if (!guarda) throw Error('Posto ausente');
    expect(guarda.invocacao?.copiaPostoDe).toBe(servo.id);
    expect(noCaixao(servo, estado)).toBe(false);
    expect(noCaixao(guarda, estado)).toBe(true);
    const aparencia = dono.aparencia;
    dono.aparencia = null;
    expect(noCaixao(guarda, estado)).toBe(false);
    dono.aparencia = aparencia;
    posto();
    expect(dono).toMatchObject({ x: 8, y: 4 });
    expect(noCaixao(guarda, estado)).toBe(false);
  });

  it('os braços seguem as curvas do caminho, recuam e somem ao sair da névoa', () => {
    expect(atras([{ x: 80, y: 30 }, { x: 80, y: 0 }, { x: 0, y: 0 }], 70)).toEqual({ x: 40, y: 0 });
    const palco = new Container();
    const nevoa = new NuvemDaNevoa(palco);
    const quadro = (ms: number, vazio: boolean, reduzido = false) => {
      nevoa.quadro([{ id: 'n', membros: [{ x: ms/5, y: 0 }], vazio, cor: 0 }], ms, reduzido);
    };
    const almas = () => palco.children.filter(g => g.label === 'alma');
    quadro(0, false);
    expect(almas()).toHaveLength(0);
    quadro(80, true);
    expect(almas()).toHaveLength(3);
    const x = almas()[0]?.x;
    quadro(160, true);
    expect(almas()[0]?.x).not.toBe(x);
    quadro(240, true, true);
    expect(almas()).toHaveLength(2);
    nevoa.quadro([], 320, false);
    expect(almas()).toHaveLength(0);
    nevoa.destruir();
    expect(palco.children).toHaveLength(0);
  });
});
