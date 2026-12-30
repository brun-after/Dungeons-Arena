import { expect, it } from 'vitest';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { criarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { basicoSecundario } from '../../src/progression/armas';
import { dispararGanchosDe, passivosDe } from '../../src/progression/ganchos-do-portador';
import { faseDoSaque } from '../../src/render/vivos/saque-secundario';
import { instrumentosBasicos, habilidadesDosInstrumentos } from '../../src/data/instrumentos';
import { sortearItem } from '../../src/progression/sorteio';
import { comprar } from '../../src/progression/loja';
import { novoObjeto } from '../../src/world/objeto-novo';
import fase01 from '../../src/data/fases/fase-01.json';
import fase02 from '../../src/data/fases/fase-02.json';
import central from '../../src/data/mundo/reino-central.json';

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

function equiparApoio(e: ReturnType<typeof jogador>, itemId: string) {
  if (!e.bolsa) throw Error('Jogador sem bolsa');
  e.bolsa.equipamento.arma_secundaria = { itemId, invId: 'apoio', qtd: 1, ref: null };
}

it('cada classe começa apenas com sua arma principal equipada', () => {
  for (const classe of ctx.conteudo.classes.values()) {
    const e = jogador(classe.id);
    if (!e.bolsa) throw Error(classe.id);
    expect(Object.values(e.bolsa.equipamento).filter(Boolean)).toEqual([expect.objectContaining({ itemId: classe.armaInicial })]);
    expect(e.bolsa.equipamento.arma_principal?.itemId).toBe(classe.armaInicial);
    expect(e.bolsa.mochila.every(i => ctx.conteudo.itens.get(i.itemId)?.tipo !== 'equipamento')).toBe(true);
    expect(basicoSecundario(ctx, e)).toBeNull();
  }
});

const apoios = ['escudo_madeira', ...instrumentosBasicos, ...Object.keys(habilidadesDosInstrumentos)];

it('a loja inicial exclui apoios avançados mesmo em um catálogo antigo, e o ferreiro vende o que está exposto', () => {
  const campanha = [...fase01.objetos, ...fase02.objetos].filter(o => o.tipo === 'loja').flatMap(o => o.estoque ?? []);
  for (const itemId of apoios) {
    expect(campanha).toContain(itemId);
    const estado = criarEstado({ semente: 1, faseId: 'teste' });
    const loja = novoObjeto('ferreiro', 'loja', 3, 3, { itens: central.lojas.ferreiro });
    estado.objetos.push(loja);
    const e = jogador('guerreiro');
    if (!e.bolsa) throw Error('Jogador sem bolsa');
    e.bolsa.ouro = 10000;
    e.interacao = { tipo: 'loja', objetoId: loja.objetoId, ateTick: 100 };
    const apoio=ctx.conteudo.itens.get(itemId);
    if(!apoio) throw Error(itemId);
    comprar(estado, ctx, e, itemId, []);
    const permitido=apoio.nivelMinimo<=2 && apoio.raridade!=='lendario';
    expect(e.bolsa.mochila.some(i=>i.itemId===itemId),itemId).toBe(permitido);
    if (!permitido) {
      expect(e.bolsa.ouro).toBe(10000);
      loja.ref='ferreiro';
      loja.itens=[itemId];
      comprar(estado,ctx,e,itemId,[]);
    }
    expect(e.bolsa.mochila.some(i => i.itemId === itemId), itemId).toBe(true);
  }
});

it('sorteia todas as peças de apoio com os pesos oficiais de loot', () => {
  const estado = criarEstado({ semente: 196, faseId: 'teste' });
  const faltam = new Set(apoios);
  for (let i = 0; i < 20000 && faltam.size; i++) {
    const item = sortearItem(estado, ctx, i % 2 === 0, 24);
    if (item) faltam.delete(item.id);
  }
  expect([...faltam]).toEqual([]);
});

it('o escudo protege na investida, a aljava marca no tiro carregado e o carretel acompanha a forma de falcão',()=>{
  const estado=criarEstado({semente:1,faseId:'teste'});
  for (const [classe, itemId, id, status, momento] of [
    ['guerreiro','escudo_madeira','investida_de_escudo','escudo','aoUsarHabilidade'],
    ['arqueiro','aljava_do_batedor','flecha_perfurante','marca_cacador','aoAcertar'],
    ['aventureiro','carretel_de_travessia','forma_falcao','acelerado','aoUsarHabilidade']
  ] as const) {
    const e=jogador(classe), alvo=jogador('mago','alvo');
    equiparApoio(e, itemId);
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
  equiparApoio(mago, 'astrolabio_de_palma');
  const equipado=passivosDe(ctx,mago).atravessaMagico;
  if (mago.bolsa) mago.bolsa.equipamento.arma_secundaria = null;
  expect(equipado-passivosDe(ctx,mago).atravessaMagico).toBe(1);
});

it('a lanterna protege o servo do dono dentro do raio da Colheita',()=>{
  const estado=criarEstado({semente:1,faseId:'teste'});
  const dono=jogador('necromante'), servo=jogador('guerreiro','servo'), fora=jogador('guerreiro','longe');
  equiparApoio(dono, 'lanterna_das_animas');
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
