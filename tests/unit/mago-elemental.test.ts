import { describe, expect, it } from 'vitest';
import { GeradorDePatches, aplicarPatch } from '../../src/arena/patches';
import { fonteDaHabilidade, iniciarAcao, usarUltimate } from '../../src/combat/acao';
import { aplicarImpacto } from '../../src/combat/golpe';
import { lancaDoMago, limiteDaLanca, processarEncantos, lancamentoDoMago } from '../../src/combat/mago';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { clonarEstado, criarEstado, novoId } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { ehDeAlgumaClasse, teclaRecusa } from '../../src/progression/habilidades-classe';
import { prepararMagos, SUCESSORAS } from '../../src/save/migracao-mago';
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
  const hit = (id: string, alvo = a) => { aplicarImpacto(estado,ctx,alvo,{ acaoId: novoId(estado), fonte: fonte(id), hab: hab(id), indice: 0 },eventos); };
  const soltar = (id: string) => { lancamentoDoMago(estado,ctx,j,hab(id),novoId(estado),fonte(id),a,eventos); };
  const rodar = (n: number) => { for (let i=0;i<n;i++) { processarEncantos(estado,ctx,eventos); estado.tick++; } };
  const sim = (n: number) => { for (let i=0;i<n;i++) simular(estado,ctx,[],eventos,DT_MS); };
  return { estado,j,a,b,fora,eventos,hit,soltar,rodar,sim,boneco };
}

describe('Encantamentos do Mago', () => {
  it('a Forja exige outro alvo dentro do terreno e seus golens renovam o estado sem criar cópias', () => {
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
    expect(c.b.efeitos.some(e => e.tipo === 'queimando')).toBe(true);
    c.rodar(ticksDe(r.terrenoMs));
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
    c.soltar('projetil_fogo');
    c.hit('projetil_fogo', c.b);
    expect(c.estado.encantos?.find(e=>e.tipo==='elo')).toMatchObject({alvoId:c.b.id,restantes:r.saltos-1});
    expect(c.estado.encantos?.find(e=>e.tipo==='prisma')).toMatchObject({restantes:r.ondas-1});
    const hp = c.a.hp;
    c.rodar(1);
    expect(c.a.hp).toBeLessThan(hp);
  });

  it.each([[1,5],[12,6],[59,9],[60,10],[90,10]])('nível %i, lança com %i alvos distintos', (nivel, limite) => {
    expect(limiteDaLanca(r,nivel)).toBe(limite);
    const c = cena();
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
    const c = cena();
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

  it('preserva livros e caminhos como comuns, transfere o par e as runas uma única vez', () => {
    for (const id of SUCESSORAS.keys()) {
      expect(ehDeAlgumaClasse(ctx,id)).toBe(false);
      expect(teclaRecusa(ctx,{classeId:'guerreiro'},3,id)).toBeNull();
      expect(obter(CONTEUDO.itens.get('livro_'+id)).classe).toBeUndefined();
    }
    const c = cena(), b = obter(c.j.bolsa);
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
