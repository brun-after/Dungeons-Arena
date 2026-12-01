import { expect, it } from 'vitest';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { criarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { basicoSecundario } from '../../src/progression/armas';
import { dispararGanchosDe, passivosDe } from '../../src/progression/ganchos-do-portador';
import { faseDoSaque } from '../../src/render/vivos/saque-secundario';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function jogador(classe: string, id = classe) {
  const def = ctx.conteudo.classes.get(classe);
  if (!def) throw Error(classe);
  return criarJogador(def,id,3,3,ctx.balance);
}
const hab = (id: string) => {
  const h = ctx.conteudo.habilidades.get(id);
  if (!h) throw Error(id);
  return h;
};

it('a peça inicial de cada classe ocupa o slot de apoio e deixa o básico da mão principal ativo', () => {
  for (const [classe, item] of Object.entries({guerreiro:'escudo_madeira',arqueiro:'aljava_do_batedor',mago:'astrolabio_de_palma',necromante:'lanterna_das_animas',aventureiro:'carretel_de_travessia'})) {
    const e=jogador(classe);
    expect(e.bolsa?.equipamento.arma_secundaria?.itemId).toBe(item);
    expect(basicoSecundario(ctx,e)).toBeNull();
  }
});

it('o escudo protege na investida, a aljava marca no tiro carregado e o carretel acompanha o ataque da fera',()=>{
  const estado=criarEstado({semente:1,faseId:'teste'});
  for (const [classe, id, status, momento] of [
    ['guerreiro','investida_de_escudo','escudo','aoUsarHabilidade'],
    ['arqueiro','flecha_perfurante','marca_cacador','aoAcertar'],
    ['aventureiro','mergulho','acelerado','aoUsarHabilidade']
  ] as const) {
    const e=jogador(classe), alvo=jogador('mago','alvo');
    estado.entidades=[e,alvo];
    dispararGanchosDe(estado,ctx,e,momento,{hab:hab('tiro'),outro:alvo},[]);
    const afetado=classe==='arqueiro'?alvo:e;
    expect(afetado.efeitos.some(f=>f.tipo===status)).toBe(false);
    dispararGanchosDe(estado,ctx,e,momento,{hab:hab(id),outro:alvo},[]);
    expect(afetado.efeitos.some(f=>f.tipo===status)).toBe(true);
  }
});

it('o astrolábio acrescenta uma perfuração apenas enquanto equipado',()=>{
  const mago=jogador('mago');
  const equipado=passivosDe(ctx,mago).atravessaMagico;
  if (mago.bolsa) mago.bolsa.equipamento.arma_secundaria = null;
  expect(equipado-passivosDe(ctx,mago).atravessaMagico).toBe(1);
});

it('a lanterna protege o servo do dono dentro do raio da Colheita',()=>{
  const estado=criarEstado({semente:1,faseId:'teste'});
  const dono=jogador('necromante'), servo=jogador('guerreiro','servo'), fora=jogador('guerreiro','longe');
  servo.invocacao={donoId:dono.id,expiraTick:9999,dominado:false,comportamento:'agressivo',avatar:false,golpesRestantes:0,abates:0,criadoTick:0,nivelDominacao:0,necromancia:'servo'};
  fora.x=10;
  estado.entidades=[dono,servo,fora];
  dispararGanchosDe(estado,ctx,dono,'aoUsarHabilidade',{hab:hab('ceifa_de_almas')},[]);
  expect(servo.efeitos.some(f=>f.tipo==='escudo')).toBe(true);
  expect(fora.efeitos.some(f=>f.tipo==='escudo')).toBe(false);
});

it('saca, sustenta e guarda a reserva apenas na ação secundária',()=>{
  const g={esquerda:true,preparo:null,desdeMs:0,comPreparo:false,variacao:0};
  expect([0,45,100,300,400].map(desdeMs=>faseDoSaque({...g,desdeMs},true))).toEqual([0,0.5,1,expect.closeTo(0.203,1),0]);
  expect(faseDoSaque({...g,desdeMs:100,esquerda:false},true)).toBe(0);
  expect(faseDoSaque({...g,desdeMs:100},false)).toBe(0);
});
