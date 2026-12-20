import { expect, it } from 'vitest';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { habilidadesDosInstrumentos, type VarianteDeInstrumento } from '../../src/data/instrumentos';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { basicoSecundario } from '../../src/progression/armas';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const casos = [
  ['guerreiro', 'broquel_da_contramare', 'aparando', 'heroi'],
  ['guerreiro', 'paves_do_campanario', 'escudo', 'aliado'],
  ['arqueiro', 'aljava_da_urze', 'enraizado', 'alvo'],
  ['arqueiro', 'aljava_do_eclipse', 'cego', 'alvo'],
  ['mago', 'diapasao_de_geada', 'resfriado', 'vizinho'],
  ['mago', 'ampulheta_da_imobilidade', 'congelado', 'alvo'],
  ['necromante', 'turibulo_de_cicuta', 'envenenado', 'alvo'],
  ['necromante', 'regente_do_ossuario', 'frenesi', 'servo'],
  ['aventureiro', 'laco_das_tres_luas', 'sem_ataque', 'alvo'],
  ['aventureiro', 'trompa_da_alvorada', 'purificado', 'heroi'],
] as const;

function combater(classe: string, item: VarianteDeInstrumento, equipado: boolean, esperado: string, destinatario: string) {
  const estado = criarEstado({semente: 4, faseId: ctx.fase.id});
  const def = ctx.conteudo.classes.get(classe), orc = ctx.conteudo.presets.get('orc');
  if (!def || !orc) throw Error(classe);
  const id = habilidadesDosInstrumentos[item];
  const heroi = comKit(criarJogador(def, 'heroi', 4, 5, ctx.balance), [id]);
  if (!heroi.bolsa) throw Error(classe);
  if (equipado) heroi.bolsa.equipamento.arma_secundaria = { invId: 'reliquia', itemId: item, qtd: 1, ref: null };
  heroi.nivel = 24;
  // Com a Mira cheia a flecha acerta. A rolagem do básico precede a da ponta preparada.
  if (classe === 'arqueiro') heroi.mira = { desdeTick: -600 };
  heroi.mana = heroi.manaMax = 200;
  const alvo = criarInimigo(orc, 'alvo', 5, 5, ctx.balance);
  const vizinho = criarInimigo(orc, 'vizinho', 6, 5, ctx.balance);
  for (const inimigo of [alvo, vizinho]) {
    inimigo.ia = null;
    inimigo.hp = inimigo.hpMax = 2000;
  }
  estado.entidades.push(heroi, alvo, vizinho);
  if (destinatario === 'aliado') estado.entidades.push(criarJogador(def,'aliado',4,6,ctx.balance));
  expect(basicoSecundario(ctx,heroi)).toBeNull();
  if (esperado === 'purificado') {
    for (const tipo of ['resfriado','exposto','envenenado'] as const)
      aplicarEfeito(estado,ctx,heroi,construirEfeito(tipo,{duracaoMs:10000}),alvo,heroi,[]);
  }
  const mira = ctx.conteudo.habilidades.get(id)?.politicaAlvo === 'hostil' ? {alvo:alvo.id} : {};
  for (let n = 0; n < 150; n++) {
    // As aljavas dependem do disparo do básico depois de preparar a flecha.
    const comandos = n === 0 ? [{tick:estado.tick, entidadeId:heroi.id, cmd:{t:'usarHabilidade' as const, id, ...mira}}]
      : n === 1 && heroi.flechasProntas ? [{tick:estado.tick, entidadeId:heroi.id, cmd:{t:'autoAtaque' as const, ligado:true}}] : [];
    simular(estado,ctx,comandos,[],DT_MS);
    const e = destinatario === 'servo'
      ? estado.entidades.find(x=>x.invocacao?.donoId===heroi.id && x.invocacao.necromancia==='servo')
      : estado.entidades.find(x=>x.id===destinatario);
    if (esperado === 'purificado') {
      if (heroi.efeitos.filter(f=>['resfriado','exposto','envenenado'].includes(f.tipo)).length === 1) return true;
    } else if (e?.efeitos.some(f=>f.tipo===esperado)) return true;
  }
  return false;
}

it.each(casos)('%s ativa %s pelo comando de combate', (classe,item,status,alvo)=>{
  expect(combater(classe,item,true,status,alvo)).toBe(true);
  expect(combater(classe,item,false,status,alvo)).toBe(false);
});
