import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AreaNoChao3d } from '../../src/render/cena3d/chao-elemental3d';
import { Encantos3d } from '../../src/render/cena3d/encantos3d';
import { alturaDoGolem } from '../../src/render/altura-golem';
import { montarCiclone } from '../../src/render/ciclone';
import { gravarSelo, ouro } from '../../src/render/selos-mago';
import { GeradorDePatches, aplicarPatch } from '../../src/arena/patches';
import { fonteDaHabilidade, iniciarAcao, usarUltimate } from '../../src/combat/acao';
import { aplicarImpacto } from '../../src/combat/golpe';
import { erguerGolem } from '../../src/combat/golens';
import { percentualDoGolem } from '../../src/combat/escala-golem';
import { acaoBloqueada, aplicarEfeito, movimentoBloqueado, sofrerDano } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { posicionar } from '../../src/entities/entidade';
import { recolherComitiva, retirarComitiva } from '../../src/mundo/comitiva';
import { lancaDoMago, limiteDaLanca, processarEncantos, lancamentoDoMago } from '../../src/combat/mago';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { clonarEstado, criarEstado, novoId } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { ehDeAlgumaClasse, teclaRecusa } from '../../src/progression/habilidades-classe';
import { prepararMagos, SUCESSORAS } from '../../src/save/migracao-mago';
import { conferirPersonagem } from '../../src/coop/personagem';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | null | undefined): T {
  if (v == null) throw Error('ausente');
  return v;
}
const ctx = contexto(faseDeTexto(SALA_ABERTA));
const r = ctx.balance.mago;
const classe = obter(CONTEUDO.classes.get('mago'));

function cena(ids: readonly string[] = classe.iniciais) {
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const j = comKit(criarJogador(classe, 'j', 3, 5, ctx.balance), [...ids,'projetil_fogo','projetil_gelo','raio_em_cadeia','nova_glacial']);
  j.autoAtaque = false;
  j.mana = j.manaMax = 500;
  estado.entidades.push(j);
  const boneco = (x: number,y: number) => {
    const e = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b'+String(estado.entidades.length), x,y,ctx.balance);
    e.hp = e.hpMax = 2000;
    estado.entidades.push(e);
    return e;
  };
  const a = boneco(5,5), b = boneco(6,5), fora = boneco(10,5);
  const eventos: EventoSimulacao[] = [];
  const hab = (id: string) => obter(habilidadeDoAtor(ctx,j,id,estado.tick));
  const fonte = (id: string) => ({ ...fonteDaHabilidade(j,ctx,estado.tick,hab(id)), d20Minimo: 15 });
  const hit = (id: string, alvo = a, acaoId = novoId(estado)) => { aplicarImpacto(estado,ctx,alvo,{ acaoId, fonte: fonte(id), hab: hab(id), indice: 0 },eventos); };
  const soltar = (id: string, mira = a) => {
    const acaoId = novoId(estado);
    lancamentoDoMago(estado,ctx,j,hab(id),acaoId,fonte(id),mira,eventos);
    return acaoId;
  };
  const rodar = (n: number) => { for (let i=0;i<n;i++) { processarEncantos(estado,ctx,eventos); estado.tick++; } };
  const sim = (n: number) => { for (let i=0;i<n;i++) simular(estado,ctx,[],eventos,DT_MS); };
  return { estado,j,a,b,fora,eventos,hit,soltar,rodar,sim,boneco };
}

describe('Encantamentos do Mago', () => {
  it('o Mago de nível 1 cria um tornado e um golem com a barra e a mana iniciais', () => {
    const estado = criarEstado({ semente: 13, faseId: 'teste' });
    const j = criarJogador(classe, 'j', 3, 5, ctx.balance);
    j.autoAtaque = false;
    const alvo = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 5, 5, ctx.balance);
    alvo.hp = alvo.hpMax = 2000;
    estado.entidades.push(j, alvo);
    const eventos: EventoSimulacao[] = [];
    for (const id of ['olho_do_ciclone','forja_de_auras','projetil_fogo']) {
      expect(iniciarAcao(estado,ctx,j,id,alvo.id,eventos),id).toBe(true);
      for (let i=0; i<ticksDe(1600); i++) simular(estado,ctx,[],eventos,DT_MS);
    }
    expect(estado.encantos?.map(c => c.tipo)).toEqual(expect.arrayContaining(['tornado','golem']));
  });

  it('a Forja de fora do Olho não marca o terreno, mesmo acertando o alvo', () => {
    const c = cena();
    c.hit('olho_do_ciclone');
    posicionar(c.j,10,5);
    c.soltar('forja_de_auras');
    c.hit('forja_de_auras');
    c.hit('projetil_fogo');
    expect(c.estado.encantos?.some(e => e.tipo === 'tornado')).toBe(false);
  });

  it('o kit e a mana iniciais bastam para manter dois golens com uma Forja e duas Bolas de fogo', () => {
    const estado = criarEstado({ semente: 1, faseId: 'teste' });
    const j = criarJogador(classe, 'j', 3, 5, ctx.balance);
    j.autoAtaque = false;
    const alvo = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 5, 5, ctx.balance);
    alvo.hp = alvo.hpMax = 2000;
    estado.entidades.push(j, alvo);
    const eventos: EventoSimulacao[] = [];
    const manaInicial = j.mana;
    let gasto = 0;
    const usar = (id: string, esperarMs: number) => {
      const antes = j.mana;
      expect(iniciarAcao(estado, ctx, j, id, alvo.id, eventos)).toBe(true);
      gasto += antes - j.mana;
      for (let i = 0; i < ticksDe(esperarMs); i++) simular(estado, ctx, [], eventos, DT_MS);
    };
    const golens = () => estado.entidades.filter(e => e.hp > 0 && e.invocacao?.donoId === j.id && e.invocacao.golem === 'fogo');
    usar('forja_de_auras', 1300);
    expect(estado.encantos?.some(c => c.tipo === 'forja')).toBe(true);
    usar('projetil_fogo', 4100);
    expect(golens()).toHaveLength(1);
    usar('projetil_fogo', 1000);
    expect(gasto).toBeLessThanOrEqual(manaInicial);
    expect(golens()).toHaveLength(2);
    expect(estado.encantos?.filter(c => c.tipo === 'golem')).toHaveLength(2);
  });

  it('acende a gravação ao entrar, usa o relevo 3D e limpa os lotes ao sair da câmera', () => {
    const c = cena();
    c.hit('forja_de_auras');
    const f = obter(c.estado.encantos?.[0]);
    const cores = () => {
      const tintas: number[] = [];
      gravarSelo(c.estado,f,false,(_x,_y,_X,_Y,_l,cor)=>tintas.push(cor));
      return tintas;
    };
    expect(cores()).toContain(ouro);
    c.j.x = 1;
    expect(cores()).not.toContain(ouro);
    c.hit('projetil_fogo',c.b);
    const mundo = new THREE.Scene();
    const visual = new Encantos3d(mundo,x => x/10);
    visual.amostrar(()=>{ expect(mundo.children.some(o=>o.visible)).toBe(true); });
    expect(mundo.children.every(o=>!o.visible)).toBe(true);
    const areas: AreaNoChao3d[] = [];
    const vista = [0,0,12,12];
    visual.quadro(c.estado,vista,true,areas);
    expect(areas).toMatchObject([{materia:'gelo',raio:f.raio-.5,estatico:true}]);
    const selo = obter(mundo.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)));
    const pos = selo.geometry.getAttribute('position');
    expect(pos.getY(0)).toBeCloseTo((f.x+f.raio)/10+.045);
    const rochas = obter(mundo.children.find((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && o.count > 0));
    const antes = rochas.count;
    const matriz = rochas.instanceMatrix.array.slice();
    c.estado.tick += 60;
    visual.quadro(c.estado,vista,true);
    expect(rochas.count).toBe(antes);
    expect(rochas.instanceMatrix.array).toEqual(matriz);
    visual.quadro(c.estado,[50,50,60,60]);
    expect(mundo.children.every(o=>!o.visible)).toBe(true);
    visual.destruir();
    expect(mundo.children).toHaveLength(0);
  });

  it('na borda da Forja, o lançamento basta e vários impactos da mesma magia não criam cópias', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.j.x = c.a.x - r.raioTerreno - 1;
    c.soltar('projetil_fogo',c.fora);
    expect(c.estado.encantos).toHaveLength(1);
    c.j.x++;
    const id = c.soltar('projetil_fogo',c.fora);
    const g = obter(c.estado.encantos?.find(e=>e.tipo==='golem'));
    expect(g.elemento).toBe('fogo');
    expect(g.proximo-g.inicio).toBe(ticksDe(r.pulsoMs));
    expect(Math.hypot(g.x-c.a.x,g.y-c.a.y)).toBeLessThanOrEqual(r.raioTerreno);
    expect(Math.hypot(g.x-c.j.x,g.y-c.j.y)).toBeGreaterThan(0);
    c.hit('projetil_fogo',c.b,id);
    c.hit('projetil_fogo',c.a,id);
    expect(c.estado.encantos?.filter(e=>e.tipo==='golem')).toHaveLength(1);
    c.rodar(ticksDe(r.terrenoMs)+1);
    c.soltar('projetil_fogo');
    expect(c.estado.encantos).toEqual([g]);
    c.rodar(ticksDe(r.forja.duracaoMs-r.terrenoMs));
    expect(c.estado.encantos).toBeUndefined();
  });

  it('grava o nível de cada invocação e aumenta a altura linearmente só entre os níveis 1 e 80', () => {
    const c = cena();
    c.hit('forja_de_auras');
    for (const nivel of [1, 40, 80, 100]) {
      c.j.nivel = nivel;
      c.soltar('projetil_fogo');
    }
    const golens = clonarEstado(c.estado).encantos?.filter(e => e.tipo === 'golem') ?? [];
    expect(golens.map(g => g.nivelDono)).toEqual([1, 40, 80, 100]);
    expect(golens.map(g => percentualDoGolem(g,r))).toEqual([9, 10, 13, 13]);
    const alturas = golens.map(alturaDoGolem);
    expect(alturas[0]).toBeCloseTo(1.68);
    expect(alturas[1]).toBeCloseTo(1.12 * (1.5 + 39 / 79), 6);
    expect(alturas[2]).toBeCloseTo(2.8);
    expect(alturas[3]).toBe(alturas[2]);
    expect(alturaDoGolem({ ...obter(golens[0]), nivelDono: 0 })).toBe(alturas[0]);
  });

  it('escolta em flancos separados, respeita a party e deixa a sala sem corpos ou círculos órfãos', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.soltar('projetil_fogo');
    c.soltar('projetil_gelo');
    for (const e of [c.a,c.b,c.fora]) e.invisivelAteTick = 9999;
    c.j.grupo = 'party';
    posicionar(c.j,4,7);
    c.sim(ticksDe(2000));
    const [um,dois] = c.estado.entidades.filter(e => e.invocacao?.golem);
    expect(obter(um).grupo).toBe('party');
    expect(Math.abs(obter(um).py-obter(dois).py)).toBeGreaterThan(2);
    expect(recolherComitiva(c.estado,c.j.id)).toEqual([]);
    retirarComitiva(c.estado,c.j.id);
    expect(c.estado.entidades.some(e=>e.invocacao?.golem)).toBe(false);
    expect(c.estado.encantos?.length ?? 0).toBe(0);
  });

  it('o limite de dez é por dono, inclusive entre Forjas, e um abate libera a vaga', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.soltar('projetil_fogo');
    const bola = obter(habilidadeDoAtor(ctx,c.j,'projetil_fogo',0));
    c.rodar(ticksDe(bola.recargaMs + bola.conjuracaoMs));
    c.soltar('projetil_fogo');
    const golens = () => c.estado.encantos?.filter(e => e.tipo === 'golem') ?? [];
    expect(golens()).toHaveLength(2);
    c.hit('forja_de_auras');
    for (let i=0;i<12;i++) c.soltar('projetil_fogo');
    expect(golens()).toHaveLength(10);
    const id = obter(golens()[0]).corpoId;
    obter(c.estado.entidades.find(e => e.id === id)).hp = 0;
    c.rodar(1);
    expect(golens()).toHaveLength(9);
    c.soltar('projetil_gelo');
    expect(golens()).toHaveLength(10);
    expect(golens().at(-1)?.elemento).toBe('gelo');
  });

  it('começa a andar mesmo quando a mira de origem cai entre duas células', () => {
    const c = cena();
    const h = obter(habilidadeDoAtor(ctx,c.j,'forja_de_auras',0));
    const fonte = fonteDaHabilidade(c.j,ctx,0,h);
    erguerGolem(c.estado,ctx,c.j,{ donoId:c.j.id, acaoId:novoId(c.estado), chave:h.chave, fonte },
      { x:2.23, y:8.81 },'fogo',c.eventos);
    const corpo = obter(c.estado.entidades.find(e=>e.invocacao?.golem));
    expect(corpo).toMatchObject({ x:2, y:9, px:2.23, py:8.81 });
    c.sim(ticksDe(800));
    expect(Math.hypot(corpo.px-c.a.x,corpo.py-c.a.y)).toBeLessThan(2);
  });

  it('persegue, queima em área, segue o Mago sem alvos e volta ao combate', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.soltar('projetil_fogo');
    const g = obter(c.estado.encantos?.find(e => e.tipo === 'golem'));
    const longe = Math.hypot(g.x-c.a.x,g.y-c.a.y);
    c.sim(ticksDe(2100));
    expect(Math.hypot(g.x-c.a.x,g.y-c.a.y)).toBeLessThan(longe);
    expect(c.a.efeitos.some(e => e.tipo === 'queimando')).toBe(true);
    expect(g.ataque).toBeDefined();
    for (const e of [c.a,c.b,c.fora]) e.invisivelAteTick = 9999;
    posicionar(c.j,2,9);
    c.sim(ticksDe(2000));
    expect(Math.hypot(g.x-c.j.x,g.y-c.j.y)).toBeLessThanOrEqual(r.forja.distanciaDono);
    const perto = c.boneco(6,9);
    c.sim(ticksDe(2100));
    expect(perto.hp).toBeLessThan(perto.hpMax);
    c.j.hp = 0;
    c.sim(2);
    expect(c.estado.encantos).toBeUndefined();
    expect(c.estado.entidades.some(e => e.id === g.corpoId && e.hp>0)).toBe(false);
  });

  it('a terra enraíza em área e seu corpo resiste mais tempo e a mais dano', () => {
    const c = cena(['forja_de_auras','nova_terra']);
    c.hit('forja_de_auras');
    c.hit('nova_terra',c.b);
    c.soltar('projetil_fogo');
    const terra = obter(c.estado.entidades.find(e => e.invocacao?.golem === 'terra'));
    const fogo = obter(c.estado.entidades.find(e => e.invocacao?.golem === 'fogo'));
    expect(obter(terra.invocacao).expiraTick).toBeGreaterThan(obter(fogo.invocacao).expiraTick);
    expect(sofrerDano(terra,10,0)).toBeLessThan(sofrerDano(fogo,10,0));
    c.rodar(1);
    expect(c.a.efeitos.some(e => e.tipo === 'enraizado')).toBe(true);
    expect(c.b.efeitos.some(e => e.tipo === 'enraizado')).toBe(true);
    expect(c.j.efeitos.some(e => e.tipo === 'enraizado')).toBe(false);
  });

  it('o gelo da própria Forja resfria antes de congelar por tempo limitado', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.soltar('projetil_gelo');
    const corpo = obter(c.estado.entidades.find(e => e.invocacao?.golem === 'gelo'));
    posicionar(corpo,5,6);
    c.rodar(ticksDe(r.pulsoMs)+1);
    expect(c.b.efeitos.some(e => e.tipo === 'resfriado')).toBe(true);
    expect(movimentoBloqueado(c.b,c.estado.tick)).toBe(false);
    c.rodar(ticksDe(2*r.pulsoMs));
    const gelo = obter(c.b.efeitos.find(e => e.tipo === 'congelado'));
    expect(movimentoBloqueado(c.b,c.estado.tick)).toBe(true);
    expect(movimentoBloqueado(c.b,gelo.ateTick)).toBe(false);
  });

  it('raio avança e salta entre vítimas distintas além do raio inicial, inclusive na réplica', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.soltar('raio_em_cadeia');
    const g = obter(c.estado.encantos?.find(e => e.tipo === 'golem'));
    posicionar(obter(c.estado.entidades.find(e => e.id === g.corpoId)),1,5);
    posicionar(c.b,7,5);
    c.rodar(ticksDe(r.pulsoMs)+1);
    expect(g.dash).toMatchObject({x:1,y:5});
    expect(g.x).toBeGreaterThan(c.a.x);
    expect(g.diretos).toBe(2);
    expect(g.cadeia).toEqual([{x:5,y:5},{x:7,y:5},{x:10,y:5}]);
    expect([c.a,c.b].every(e=>e.efeitos.some(f=>f.tipo==='eletrizado'))).toBe(true);
    expect(c.fora.hp).toBeLessThan(c.fora.hpMax);
    const copia = clonarEstado(c.estado).encantos?.find(e => e.tipo === 'golem');
    expect(copia).toEqual(g);
    expect(copia?.cadeia).not.toBe(g.cadeia);
    expect(copia?.dash?.atingidos).not.toBe(g.dash?.atingidos);
    expect(copia?.visitados).not.toBe(g.visitados);
    c.rodar(ticksDe(r.forja.dashMs));
    expect(g.dash?.alvoId).toBe(c.b.id);
    c.rodar(ticksDe(r.forja.dashMs));
    expect(g.dash?.alvoId).toBe(c.fora.id);
    c.rodar(ticksDe(r.forja.dashMs));
    expect(g.dash?.alvoId).toBe(c.a.id);
  });

  it('a corrente atravessa e fere cada inimigo uma vez, poupando aliados e quem está fora da linha', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.soltar('raio_em_cadeia');
    const g = obter(c.estado.encantos?.find(e => e.tipo === 'golem'));
    posicionar(obter(c.estado.entidades.find(e => e.id === g.corpoId)),1,5);
    posicionar(c.a,8,5);
    posicionar(c.b,9,1);
    const amigo = c.boneco(3,5);
    amigo.equipe = c.j.equipe;
    c.rodar(1);
    expect(g.x).toBeGreaterThan(1);
    expect(g.x).toBeLessThan(3);
    const cruza = c.boneco(5,5);
    const distante = c.boneco(6,6);
    c.rodar(ticksDe(r.forja.travessiaMs));
    expect(g.dash?.atingidos).toEqual([cruza.id,c.a.id]);
    expect(cruza.hp).toBeLessThan(cruza.hpMax);
    expect(cruza.ultimoGolpe?.fonteId).toBe(c.j.id);
    expect(c.eventos.filter(e=>e.t==='impacto' && e.fonteId===g.corpoId)).toHaveLength(2);
    expect(amigo.hp).toBe(amigo.hpMax);
    expect(distante.hp).toBe(distante.hpMax);
    expect(g.cadeia).toBeUndefined();
  });

  it('raio mantém as descargas em alvo único e perde a travessia se for silenciado', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.soltar('raio_em_cadeia');
    const g = obter(c.estado.encantos?.find(e => e.tipo === 'golem'));
    const corpo = obter(c.estado.entidades.find(e => e.id === g.corpoId));
    posicionar(corpo,1,5);
    c.fora.hp = c.b.hp = 0;
    c.rodar(2);
    const x = g.x;
    aplicarEfeito(c.estado,ctx,corpo,construirEfeito('silenciar',{duracaoMs:600}),c.a,null,c.eventos);
    c.rodar(ticksDe(400));
    expect(g.x).toBe(x);
    expect(g.dash?.atingidos).toEqual([]);
    posicionar(corpo,4,5);
    c.rodar(ticksDe(3000));
    expect(g.dash?.tick).toBe(0);
    expect(c.a.efeitos.some(f=>f.tipo==='eletrizado' && f.ateTick>c.estado.tick)).toBe(true);
    expect(c.eventos.filter(e=>e.t==='impacto' && e.fonteId===g.corpoId)).toHaveLength(3);
  });

  it('trevas assusta uma única vez e silencia quem permanece ou entra, permitindo sair a pé', () => {
    const c = cena(['forja_de_auras','projetil_trevas']);
    c.hit('forja_de_auras');
    c.hit('projetil_trevas',c.b);
    const medo = obter(c.a.efeitos.find(e => e.tipo === 'aterrorizado'));
    const fim = medo.ateTick;
    c.rodar(ticksDe(r.forja.panicoMs)+1);
    expect(medo.ateTick).toBe(fim);
    expect(acaoBloqueada(c.a,c.estado.tick,'fisico')).toBe(true);
    expect(acaoBloqueada(c.a,c.estado.tick,'magico')).toBe(true);
    expect(movimentoBloqueado(c.a,c.estado.tick)).toBe(false);
    posicionar(c.fora,7,5);
    posicionar(c.a,1,1);
    c.rodar(ticksDe(r.forja.silencioMs)+1);
    expect(acaoBloqueada(c.a,c.estado.tick,'fisico')).toBe(false);
    expect(acaoBloqueada(c.fora,c.estado.tick,'fisico')).toBe(true);
    expect(c.fora.efeitos.some(e => e.tipo === 'aterrorizado')).toBe(false);
  });

  it('sagrado cura e acelera só os estados negativos dos aliados, enquanto corta inimigos', () => {
    const c = cena(['forja_de_auras','cura_sagrado']);
    c.hit('forja_de_auras');
    c.soltar('cura_sagrado');
    const g = obter(c.estado.encantos?.find(e => e.tipo === 'golem'));
    posicionar(obter(c.estado.entidades.find(e => e.id === g.corpoId)),4,5);
    const amigo = c.boneco(4,6);
    amigo.equipe = c.j.equipe;
    const fim = ticksDe(10000);
    for (const e of [c.j,amigo,c.fora]) {
      e.hp -= 10;
      for (const tipo of ['bonus_dano','sangrando'] as const) aplicarEfeito(c.estado,ctx,e,construirEfeito(tipo,{duracaoMs:10000}),c.j,null,c.eventos);
    }
    const antes = c.a.hp;
    c.rodar(ticksDe(r.pulsoMs)+1);
    for (const e of [c.j,amigo]) {
      expect(e.hp).toBeGreaterThan(e.hpMax-10);
      expect(e.efeitos.find(f=>f.tipo==='sangrando')?.ateTick).toBe(fim-ticksDe(r.forja.purificarMs));
      expect(e.efeitos.find(f=>f.tipo==='bonus_dano')?.ateTick).toBe(fim);
    }
    expect(c.fora.hp).toBe(c.fora.hpMax-10);
    expect(c.a.hp).toBeLessThan(antes);
  });

  it('no PvP o sagrado poupa o grupo e não cura nem purifica o adversário da mesma equipe', () => {
    const c = cena(['forja_de_auras','cura_sagrado']);
    c.hit('forja_de_auras');
    c.soltar('cura_sagrado');
    const g = obter(c.estado.encantos?.find(e => e.tipo === 'golem'));
    posicionar(obter(c.estado.entidades.find(e => e.id === g.corpoId)),4,5);
    const pvp = { ...ctx, modo:{ ...ctx.modo, fogoAmigo:true } };
    c.j.grupo = c.b.grupo = 'grupo';
    for (const e of [c.a,c.b]) {
      e.equipe = c.j.equipe;
      e.hp = 1000;
      aplicarEfeito(c.estado,pvp,e,construirEfeito('sangrando',{duracaoMs:10000}),c.j,null,c.eventos);
    }
    c.estado.tick = g.proximo;
    processarEncantos(c.estado,pvp,c.eventos);
    expect(c.a.hp).toBeLessThan(1000);
    expect(c.a.efeitos.find(f=>f.tipo==='sangrando')?.ateTick).toBe(ticksDe(10000));
    expect(c.b.hp).toBeGreaterThan(1000);
  });

  it('uma cura comum só ativa a Forja quando o lançamento se completa', () => {
    const c = cena(['forja_de_auras','cura_sagrado']);
    c.hit('forja_de_auras');
    c.j.hp--;
    expect(iniciarAcao(c.estado,ctx,c.j,'cura_sagrado',c.j.id,c.eventos)).toBe(true);
    expect(c.estado.encantos).toHaveLength(1);
    c.sim(110);
    expect(c.estado.encantos?.find(e=>e.tipo==='golem')).toMatchObject({elemento:'sagrado'});
  });

  it('o Mago não pode ativar o terreno de outro conjurador', () => {
    const c = cena(['olho_do_ciclone']);
    c.hit('olho_do_ciclone');
    const olho = obter(c.estado.encantos?.[0]);
    olho.donoId = c.b.id;
    c.soltar('projetil_gelo');
    c.hit('projetil_fogo');
    expect(olho).toMatchObject({tipo:'olho',marcas:[]});
    expect(c.estado.encantos).toHaveLength(1);
  });

  it('dois lançamentos no Olho sem acertar criam um tornado que aceita o próximo elemento', () => {
    const c = cena(['olho_do_ciclone']);
    c.hit('olho_do_ciclone');
    const id = c.soltar('projetil_gelo',c.fora);
    c.hit('projetil_gelo',c.a,id);
    c.soltar('nova_glacial');
    expect(c.estado.encantos?.[0]).toMatchObject({tipo:'olho',marcas:[{alvoId:c.j.id}]});
    c.soltar('projetil_fogo',c.fora);
    expect(c.estado.encantos?.find(e=>e.tipo==='tornado')).toMatchObject({x:c.j.x,y:c.j.y,elemento:'vento'});
    c.soltar('raio_em_cadeia',c.fora);
    expect(c.estado.encantos?.find(e=>e.tipo==='tornado')?.elemento).toBe('raio');
  });

  it.each([['fogo','chama'],['terra','rocha'],['gelo','gelo']] as const)('o funil de %s carrega o material por toda a volta em 2D e 3D', (elemento, material) => {
    for (const reduzido of [true,false]) {
      const quadrantes = new Set<number>();
      montarCiclone(elemento,15,.35,reduzido,(forma,_cor,x,_h,z) => {
        if (forma === material) quadrantes.add(Math.sign(x)*2+Math.sign(z));
      });
      expect(quadrantes.size).toBe(4);
    }
  });

  it('a recarga inicial permite sobrepor dois Olhos e ativar os dois com o mesmo par de magias', () => {
    const c = cena(['olho_do_ciclone']);
    c.hit('olho_do_ciclone');
    const h = obter(habilidadeDoAtor(ctx,c.j,'olho_do_ciclone',0));
    c.rodar(ticksDe(h.recargaMs + h.conjuracaoMs + 1000));
    c.hit('olho_do_ciclone',c.b);
    expect(c.estado.encantos?.filter(e=>e.tipo==='olho')).toHaveLength(2);
    c.soltar('projetil_gelo');
    const id = c.soltar('projetil_fogo');
    c.hit('projetil_fogo',c.b,id);
    c.rodar(ticksDe(1000));
    const tornados = obter(c.estado.encantos);
    expect(tornados.map(e=>e.tipo)).toEqual(['tornado','tornado']);
    expect(new Set(tornados.map(e=>e.acaoId)).size).toBe(2);
    const a = obter(tornados[0]), b = obter(tornados[1]);
    expect(Math.hypot(a.x-b.x,a.y-b.y)).toBeGreaterThan(1);
    c.rodar(ticksDe(r.duracaoMs));
    expect(c.estado.encantos).toBeUndefined();
  });

  it('sem inimigos o tornado acompanha o Mago e ao reencontrá-los ataca o mais próximo', () => {
    const c = cena(['olho_do_ciclone']);
    c.hit('olho_do_ciclone');
    c.hit('projetil_gelo');
    c.hit('projetil_fogo');
    const t = obter(c.estado.encantos?.find(e=>e.tipo==='tornado'));
    c.rodar(1);
    c.a.morto = c.b.morto = c.fora.morto = true;
    c.j.x = 2;
    c.rodar(ticksDe(800));
    expect(Math.hypot(t.x-c.j.x,t.y-c.j.y)).toBeCloseTo(1);
    c.j.y = 7;
    c.rodar(ticksDe(800));
    expect(Math.hypot(t.x-c.j.x,t.y-c.j.y)).toBeCloseTo(1);
    const perto = c.boneco(3,9), fraco = c.boneco(8,6);
    fraco.hp = 10;
    c.rodar(ticksDe(1500));
    expect(t).toMatchObject({x:perto.x,y:perto.y});
    expect(perto.hp).toBeLessThan(perto.hpMax);
    expect(fraco.hp).toBe(10);
  });

  it.each([true,false])('combina lançamento e acerto dentro do Olho, lançamento primeiro = %s', primeiro => {
    const c = cena(['olho_do_ciclone']);
    c.hit('olho_do_ciclone');
    const deFora = () => {
      c.j.x = 1;
      const id = c.soltar('projetil_gelo',c.b);
      c.hit('projetil_gelo',c.b,id);
    };
    const deDentro = () => {
      c.j.x = 3;
      c.soltar('projetil_fogo',c.fora);
    };
    (primeiro ? deDentro : deFora)();
    expect(c.estado.encantos?.[0]?.tipo).toBe('olho');
    (primeiro ? deFora : deDentro)();
    expect(c.estado.encantos?.filter(e=>e.tipo==='tornado')).toHaveLength(1);
  });

  it('Monção e Elo respondem ao lançamento mesmo se a mira cair fora do terreno', () => {
    const c = cena(['moncao_arcana','elo_dos_astros']);
    c.hit('elo_dos_astros');
    c.soltar('moncao_arcana');
    c.j.x = c.a.x;
    c.soltar('raio_em_cadeia',c.fora);
    expect(c.estado.encantos?.find(e=>e.tipo==='chuva')?.elemento).toBe('raio');
    expect(c.estado.encantos?.find(e=>e.tipo==='elo')).toMatchObject({elemento:'raio',restantes:r.saltos-1});
    expect(c.estado.encantos?.filter(e=>e.tipo==='explosao')).toHaveLength(1);
  });

  it('por impacto a Forja exige outro alvo dentro do terreno e seus golens renovam o estado sem criar cópias', () => {
    const c = cena();
    c.hit('forja_de_auras');
    c.hit('projetil_fogo');
    c.hit('projetil_gelo',c.b);
    c.hit('projetil_fogo',c.fora);
    expect(c.estado.encantos?.map(e=>e.tipo)).toEqual(['forja']);
    c.hit('projetil_fogo',c.b);
    c.hit('projetil_fogo',c.b);
    expect(c.estado.encantos?.filter(e=>e.tipo==='golem')).toHaveLength(1);
    const antes = c.b.hp;
    c.rodar(1);
    expect(c.b.hp).toBeLessThan(antes);
    const depois = c.b.hp;
    c.rodar(ticksDe(r.pulsoMs));
    expect(c.b.hp).toBeLessThan(depois);
    expect(c.b.efeitos.find(e => e.tipo === 'queimando')?.origemId).toBe(c.j.id);
    expect(c.b.ultimoGolpe?.fonteId).toBe(c.j.id);
    const g = obter(c.estado.encantos?.find(e => e.tipo === 'golem'));
    expect(c.eventos.some(e => e.t === 'impacto' && e.fonteId === g.corpoId && e.alvoId === c.b.id)).toBe(true);
    c.rodar(ticksDe(r.forja.duracaoMs));
    expect(c.estado.encantos).toBeUndefined();
  });

  it('duas magias distintas no mesmo inimigo geram o tornado, que muda de alvo e absorve a chuva', () => {
    const c = cena(['olho_do_ciclone','moncao_arcana']);
    c.hit('olho_do_ciclone');
    c.hit('projetil_gelo');
    c.hit('nova_glacial');
    c.hit('projetil_fogo',c.b);
    expect(c.estado.encantos?.some(e => e.tipo==='tornado')).toBe(false);
    c.hit('projetil_fogo');
    c.b.hp = 90;
    c.soltar('moncao_arcana');
    c.rodar(3);
    const t = obter(c.estado.encantos?.find(e => e.tipo==='tornado'));
    expect(t.x).toBeGreaterThan(c.a.x);
    expect(t.elemento).toBe('fogo');
    c.hit('raio_em_cadeia', c.b);
    c.b.hp = 200;
    c.a.hp = 60;
    const x = t.x;
    c.rodar(2);
    expect(t.x).toBeLessThan(x);
    expect(t.elemento).toBe('raio');
    c.rodar(ticksDe(r.duracaoMs));
    expect(c.estado.encantos).toBeUndefined();
  });

  it('a chuva comum muda o tornado mesmo sem acertar ninguém, e ele mantém a cor ao sair do campo', () => {
    const c = cena(['olho_do_ciclone','chuva_raio']);
    c.hit('olho_do_ciclone');
    c.hit('projetil_gelo');
    c.hit('projetil_fogo');
    const t = obter(c.estado.encantos?.find(e => e.tipo === 'tornado'));
    c.soltar('chuva_raio');
    expect(t.elemento).toBe('raio');
    c.estado.camposTaticos = [{ id: novoId(c.estado), tipo: 'veneno', donoId: c.j.id, equipe: c.j.equipe,
      x: c.a.x, y: c.a.y, raio: 2, habilidadeId: 'campo_fogo', ateTick: 2, proximoPulso: 1, intervaloTicks: 1, efeito: null }];
    c.rodar(4);
    expect(t.elemento).toBe('fogo');
    expect(t).not.toHaveProperty('marcas');
  });

  it('o chão em brasa deixado pelo projétil de fogo não desfaz a Tempestade lançada depois', () => {
    const c = cena(['olho_do_ciclone','chuva_raio']);
    c.hit('olho_do_ciclone');
    c.hit('projetil_gelo');
    c.hit('projetil_fogo');
    const t = obter(c.estado.encantos?.find(e => e.tipo === 'tornado'));
    c.estado.camposTaticos = [{ id: novoId(c.estado), acaoId: novoId(c.estado), tipo: 'veneno', donoId: c.j.id, equipe: c.j.equipe,
      x: c.a.x, y: c.a.y, raio: 2, habilidadeId: 'campo_fogo', ateTick: 120, proximoPulso: 1, intervaloTicks: 1, efeito: null }];
    c.rodar(1);
    expect(t.elemento).toBe('fogo');
    c.soltar('chuva_raio');
    c.rodar(60);
    expect(t.elemento).toBe('raio');
  });

  it('uma única magia de área não faz a estrela saltar em cadeia nem gasta o prisma várias vezes', () => {
    const c = cena(['elo_dos_astros','prisma_de_eco']);
    c.hit('elo_dos_astros');
    c.soltar('prisma_de_eco');
    const acao = c.soltar('projetil_fogo',c.b);
    c.hit('projetil_fogo',c.b,acao);
    c.hit('projetil_fogo',c.a,acao);
    expect(c.estado.encantos?.filter(e=>e.tipo==='explosao')).toHaveLength(1);
    expect(c.estado.encantos?.find(e=>e.tipo==='elo')).toMatchObject({alvoId:c.b.id,restantes:r.saltos-1});
    expect(c.estado.encantos?.find(e=>e.tipo==='prisma')).toMatchObject({restantes:r.ondas-1});
    const hp = c.a.hp;
    c.rodar(1);
    expect(c.a.hp).toBeLessThan(hp);
  });

  it.each([[1,5],[12,6],[59,9],[60,10],[90,10]])('nível %i, lança com %i alvos distintos', (nivel, limite) => {
    expect(limiteDaLanca(r,nivel)).toBe(limite);
    const c = cena(['lanca_errante']);
    c.j.nivel = nivel;
    for (let i=0;i<8;i++) c.boneco(i+2,6);
    c.soltar('lanca_errante');
    const l = obter(lancaDoMago(c.estado,c.j));
    c.rodar(ticksDe(3000));
    expect(l.visitados).toEqual([]);
    c.rodar(ticksDe(r.vooMs));
    expect(new Set(l.visitados).size).toBe(limite);
    expect(lancaDoMago(c.estado,c.j)).toBeUndefined();
  });

  it('o segundo toque não gasta mana, respeita a fila manual e a réplica da rede', () => {
    const c = cena(['lanca_errante']);
    const usar = (alvo?: string) => iniciarAcao(c.estado,ctx,c.j,'lanca_errante',alvo,c.eventos);
    expect(usar()).toBe(true);
    c.sim(45);
    const gerador = new GeradorDePatches();
    const antes = clonarEstado(c.estado);
    gerador.gerar(antes);
    const mana = c.j.mana;
    expect(usar()).toBe(true);
    usar(c.b.id);
    usar(c.b.id);
    usar(c.j.id);
    expect(c.j.mana).toBe(mana);
    const l = obter(lancaDoMago(c.estado,c.j));
    expect(l.fila).toEqual([c.b.id]);
    expect(l.ateTick-l.disparo).toBe(ticksDe(3000));
    const replica = aplicarPatch(antes,gerador.gerar(clonarEstado(c.estado)));
    expect(replica.encantos).toEqual(c.estado.encantos);
    c.rodar(l.disparo-c.estado.tick+30);
    expect(l.visitados).toEqual([c.b.id]);
    usar(c.a.id);
    c.rodar(ticksDe(3000));
    expect(l.visitados).toEqual([c.b.id,c.a.id]);
    expect(lancaDoMago(c.estado,c.j)).toBeUndefined();
    expect(lancaDoMago(replica,c.j)?.fila).toEqual([c.b.id]);
  });

  it('cada par invoca as duas assinaturas na ultimate', () => {
    const tipos = ['golem','lanca','tornado','prisma','chuva','elo'];
    const pares = [...CONTEUDO.ultimates.values()].filter(u => u.classe === 'mago');
    expect(pares).toHaveLength(15);
    for (const u of pares) {
      const par = obter(u.par);
      const c = cena(par);
      c.j.cargaUltimate = ctx.balance.ultimate.max;
      expect(usarUltimate(c.estado,ctx,c.j,c.a.id,c.eventos),u.id).toBe(true);
      c.sim(ticksDe(obter(CONTEUDO.habilidades.get(u.id)).conjuracaoMs)+2);
      expect(c.estado.encantos?.map(e=>e.tipo),u.id).toEqual(expect.arrayContaining(par.map(id=>tipos[classe.exclusivas.indexOf(id)])));
    }
  });

  it.each([true, false])('migra a barra inicial salva e online, inclusive invertida, uma só vez (já conhece o Olho: %s)', conhece => {
    const c = cena(['lanca_errante','forja_de_auras']);
    const b = obter(c.j.bolsa);
    delete b.kitCiclone;
    if (!conhece) b.conhecidas = b.conhecidas.filter(h => h.id !== 'olho_do_ciclone');
    b.runas = { lanca_errante: 'fogo' };
    const antigo = structuredClone(b);
    for (const j of [obter(prepararMagos(c.estado,ctx).entidades[0]), obter(conferirPersonagem(c.j,ctx,'j','j')).entidade]) {
      const nova = obter(j.bolsa);
      expect(nova.barra.slice(0,3)).toEqual(['olho_do_ciclone','forja_de_auras','projetil_fogo']);
      expect(j.habilidades.slice(0,3)).toEqual(nova.barra.slice(0,3));
      expect(nova.conhecidas.filter(h => h.id === 'olho_do_ciclone')).toHaveLength(1);
      expect(nova.conhecidas.some(h => h.id === 'lanca_errante')).toBe(true);
      nova.barra[0] = 'lanca_errante';
      expect(obter(conferirPersonagem(j,ctx,'j','j')).entidade.bolsa?.barra[0]).toBe('lanca_errante');
    }
    expect(b).toEqual(antigo);
    b.barra[1] = 'elo_dos_astros';
    b.conhecidas.push({id:'elo_dos_astros',rank:1,caminhos:[]});
    const outra = obter(prepararMagos(c.estado,ctx).entidades[0]?.bolsa);
    expect(outra.barra).toEqual(b.barra);
    expect(outra.runas).toEqual(b.runas);
  });

  it('preserva livros e caminhos como comuns, transfere o par e as runas uma única vez', () => {
    for (const id of SUCESSORAS.keys()) {
      expect(ehDeAlgumaClasse(ctx,id)).toBe(false);
      expect(teclaRecusa(ctx,{classeId:'guerreiro'},3,id)).toBeNull();
      expect(obter(CONTEUDO.itens.get('livro_'+id)).classe).toBeUndefined();
    }
    const c = cena(), b = obter(c.j.bolsa);
    delete b.kitCiclone;
    b.conhecidas = ['nova_glacial','orbe_instavel','projetil_fogo'].map(id => ({id,rank:3,caminhos:['amplo']}));
    b.barra = ['nova_glacial','orbe_instavel','projetil_fogo',null,null,null];
    b.runas = { nova_glacial:'fogo' };
    const salvo = prepararMagos(c.estado,ctx);
    const nova = obter(salvo.entidades[0]?.bolsa);
    expect(nova.barra).toEqual(['olho_do_ciclone','elo_dos_astros','projetil_fogo','nova_glacial','orbe_instavel',null]);
    expect(nova.runas).toEqual({olho_do_ciclone:'fogo'});
    expect(nova.conhecidas[0]).toMatchObject({id:'nova_glacial',rank:3,rankHerdado:3,caminhos:['amplo']});
    expect(prepararMagos(salvo,ctx)).toEqual(salvo);
  });
});
