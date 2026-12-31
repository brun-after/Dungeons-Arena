import { describe, expect, it } from 'vitest';
import { BotDeEstilo, CLASSES_COM_ESTILO } from '../../src/bench/bot-estilo';
import { Visao } from '../../src/bench/estilos/visao';
import { usarConstruto } from '../../src/combat/artifice/construtos';
import { equipadas } from '../../src/combat/alquimista/controles';
import { formulaDe } from '../../src/combat/alquimista/tipos';
import { estenderEspelho } from '../../src/combat/linha-do-espelho';
import { movimentosDosBotoes } from '../../src/combat/movimento-classe';
import { trocarPostura } from '../../src/combat/guerreiro/estado';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

function cena(classe: string, distancia = 3) {
  const ctx = contextoDoCenario('mundo');
  const j = jogadorTipico(ctx, classe, 60, 'j', 5, 9);
  const e = inimigo(ctx, 'orc', 75, 'alvo', 5 + distancia, 9);
  const { estado, eventos } = mundo(ctx, 7, [j, e]);
  const bot = new BotDeEstilo(j.id);
  const agir = () => bot.agir(estado, ctx);
  const botao = (id: string) => movimentosDosBotoes(ctx, j).findIndex(m => m.id === id);
  const mover = () => agir().find(c => c.t === 'movimentoClasse');
  return { ctx, j, e, estado, eventos, agir, botao, mover };
}

describe('O robô usa comandos do jogador para perfurar placas', () => {
  it.each(CLASSES_COM_ESTILO)('%s segura a ofensiva na imunidade e volta a mirar assim que acaba', classe => {
    const { ctx, j, e, estado, agir } = cena(classe);
    j.autoAtaque = true;
    e.criatura = { imunePlacaAte: 60, placasQuebradas: 1 };
    const comandos = agir();
    expect(comandos).toContainEqual({ t: 'autoAtaque', ligado: false });
    expect(comandos.some(c => ['usarHabilidade', 'usarUltimate', 'movimentoClasse'].includes(c.t))).toBe(false);
    expect(new Visao(estado, ctx, j).hostis).toContain(e);
    estado.tick = 60;
    expect(agir()).toContainEqual({ t: 'selecionarAlvo', alvo: e.id });
  });

  it('desvia a mira para outro alvo vulnerável, sem gastar a janela no alvo imune', () => {
    const { ctx, j, e, estado, agir } = cena('guerreiro', 1);
    e.criatura = { imunePlacaAte: 60 };
    j.alvoSelecionado = e.id;
    const outro = inimigo(ctx, 'orc', 75, 'livre', 5, 10);
    estado.entidades.push(outro);
    expect(agir()).toContainEqual({ t: 'selecionarAlvo', alvo: outro.id });
  });

  it('Guerreiro intercala a Marcha de perto e as posturas sem sobrepor as duas janelas', () => {
    const { ctx, j, mover, botao, estado } = cena('guerreiro', 1);
    expect(mover()?.botao).toBe(botao('marcha_de_guerra'));
    j.perfuracao = { janelaAte: 180 };
    expect(mover()?.postura).toBeUndefined();
    estado.tick = 180;
    expect(trocarPostura(ctx, j, 0, estado.tick)).toBe(true);
    expect(mover()?.botao).not.toBe(botao('marcha_de_guerra'));
  });

  it('Mago solta a Sobrecarga no ar contra um só alvo, preservando a Mana Zone', () => {
    const { j, mover, botao } = cena('mago', 1);
    j.sobrecarga = 100;
    j.movimentoClasse = { ativo: 'voo_arcano', cargas: {}, modo: { tipo: 'voo', id: 'voo_arcano', desdeTick: 0 } };
    expect(mover()?.botao).toBe(botao('voo_arcano'));
  });

  it('Arqueiro escolhe a trajetória que cruza o espelho em vez de renovar a linha', () => {
    const { ctx, j, e, estado, agir, botao } = cena('arqueiro', 4);
    const perto = inimigo(ctx, 'orc', 75, 'perto', 5, 7);
    estado.entidades.push(perto);
    j.alvoSelecionado = perto.id;
    j.movimentoClasse = { ativo: '', cargas: {}, linha: estenderEspelho(ctx, j, { dx: 1, dy: 0 }, 2, 0, 3000) };
    const cmds = agir();
    expect(cmds).toContainEqual({ t: 'selecionarAlvo', alvo: e.id });
    expect(cmds.find(c => c.t === 'movimentoClasse')?.botao).not.toBe(botao('linha_do_espelho'));
    const tiro = cmds.find(c => c.t === 'usarHabilidade');
    if (tiro) {
      expect(tiro.alvo).toBe(e.id);
      expect(ctx.conteudo.habilidades.get(tiro.id)?.politicaImpacto).toBe('projetil');
    } else expect(cmds).not.toContainEqual({ t: 'autoAtaque', ligado: false });
  });

  it('Druida marca também um adversário isolado antes de entrar na forma', () => {
    const { mover, botao } = cena('aventureiro', 1);
    expect(mover()?.botao).toBe(botao('esquiva'));
  });

  it('Druida saudável guarda os ataques da quimera durante a troca de placa do chefe', () => {
    const { ctx, j, estado, e, agir } = cena('aventureiro', 1);
    const chefe = inimigo(ctx, 'rei_goblin', 60, 'rei', 7, 9);
    chefe.criatura = { imunePlacaAte: 60, placasQuebradas: 1 };
    e.criatura = { reforcoDoChefe: true };
    estado.entidades.push(chefe);
    j.autoAtaque = true;
    j.formaCorpo = 'lobo';
    j.formaDoador = 'urso';
    j.perfuracao = { quimera: 2 };
    const comandos = agir();
    expect(comandos).toContainEqual({ t: 'autoAtaque', ligado: false });
    expect(comandos.some(c => c.t === 'usarHabilidade')).toBe(false);
    estado.tick = 60;
    expect(agir()).toContainEqual({ t: 'selecionarAlvo', alvo: chefe.id });
  });

  it('Alquimista mistura diante de um único alvo com placas', () => {
    const { j, agir } = cena('alquimista');
    const [um, dois] = equipadas(j);
    const a = um && formulaDe(um);
    if (!a || !dois) throw Error('Faltam fórmulas');
    j.retorta = { pressao: 0, preparo: { a } };
    expect(agir()).toContainEqual(expect.objectContaining({ t: 'usarHabilidade', id: dois }));
  });

  it('Artífice remaneja para o outro lado do alvo quando os dois segundos terminam', () => {
    const { estado, ctx, j, eventos, mover, botao } = cena('tecnoartifice');
    expect(usarConstruto(estado, ctx, j, 'construto_canhao', undefined, eventos, 0)).toBe(true);
    expect(usarConstruto(estado, ctx, j, 'construto_canhao', { x: 7, y: 9 }, eventos, 0)).toBe(true);
    estado.tick = 120;
    expect(mover()).toMatchObject({ botao: botao('remanejar'), alvo: { x: 9, y: 9 } });
  });

  it('Necromante ocupa o servo que ainda tem o primeiro ataque, exceto com domínio acima de 95', () => {
    const { estado, ctx, j, agir } = cena('necromante');
    for (const id of j.habilidades) estado.recargas[j.id + '_' + id] = 600;
    j.movimentoClasse = { ativo: '', cargas: { posto_dos_mortos: [600, 600] } };
    for (const id of ['antigo', 'novo']) {
      const s = inimigo(ctx, 'servo_ossuario', 60, id, 7, 9);
      s.equipe = j.equipe;
      s.invocacao = { donoId: j.id, expiraTick: 9999, dominado: false, comportamento: 'agressivo', avatar: false,
        golpesRestantes: 1, abates: 0, criadoTick: 0, nivelDominacao: 0 };
      if (id === 'antigo') s.perfuracao = { posse: 1 };
      estado.entidades.push(s);
    }
    j.dominioMortos = { pontos: 96, ativoAte: 0, participou: 0, revisao: 0, limites: {} };
    expect(agir().some(c => c.t === 'possuir')).toBe(false);
    j.dominioMortos.pontos = 95;
    expect(agir()).toEqual([{ t: 'possuir', alvo: 'novo' }]);
  });
});
