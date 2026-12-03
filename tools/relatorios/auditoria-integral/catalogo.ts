import { idGerada } from '../../../src/combat/chave-habilidade';
import { resolverHabilidade } from '../../../src/combat/compilar-habilidade';
import { armaPorBasico } from '../../../src/data/basicos-do-arsenal';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../../../tests/apoio/fases';
import { classeDoPortador } from './portadores';
import skills from '../../../src/data/skills.json';
import ultimates from '../../../src/data/ultimates.json';

export const ctx = contexto(faseDeTexto(SALA_ABERTA));
export const EXCLUIDAS = ['flecha_arcana', 'lanca_tempestuosa', 'ciclone_flamejante', 'cadeia_sombria'];
export interface Caso {
  id: string;
  nome: string;
  grupo: string;
  classe: string;
  preset: string | null;
  forma: string;
  presets?: string[];
  afinidades?: string[];
  legado?: string;
  disparadores?: string[];
  par?: [string,string];
  reserva?: boolean;
}
const donoDe = (id: string) => [...CONTEUDO.classes.values()].find(c => c.exclusivas.includes(id) || c.saidas.includes(id));
const criaturasDe = (id: string) => [...CONTEUDO.presets.values()].filter(p => p.habilidades.includes(id) || p.ataqueBasico === id || p.habilidadesPorNivel.some(h => h.id === id));
export function familiaDaProva(id:string): string | undefined {
  if(id==='fusao_invocacao_no_fim')return 'ult_execucao_presa';
  if(CONTEUDO.ultimates.has(id))return id;
  if(id.endsWith('_1') && CONTEUDO.ultimates.has(id.slice(0,-2)))return id.slice(0,-2);
  return undefined;
}
function parDaFamilia(id:string) {
  const familia=familiaDaProva(id);
  const u=familia && CONTEUDO.ultimates.get(familia);
  if(!u)return;
  const [a,b]=u.papeis;
  const ordem=id==='fusao_invocacao_no_fim'?['aventureiro']:['guerreiro','mago','arqueiro','aventureiro','necromante'];
  for(const classe of ordem){
    const lista=CONTEUDO.classes.get(classe)?.exclusivas??[];
    const primeiro=lista.find(s=>CONTEUDO.definicoes.get(s)?.base.papel===a);
    const segundo=lista.find(s=>s!==primeiro && CONTEUDO.definicoes.get(s)?.base.papel===b);
    if(primeiro && segundo)return {classe,par:[primeiro,segundo] as [string,string],reserva:false};
  }
  const ids=[...CONTEUDO.definicoes.values()].map(d=>d.base);
  const primeiro=ids.find(h=>h.papel===a), segundo=ids.find(h=>h.papel===b && h.id!==primeiro?.id);
  if(!primeiro||!segundo)throw Error('Família sem par técnico: '+id);
  return {classe:id==='ult_matilha'?'necromante':'guerreiro',par:[primeiro.id,segundo.id] as [string,string],reserva:true};
}
function origensDasEtapas() {
  const origens = new Map<string, { nomes:Set<string>; classes:Set<string> }>();
  const registrar = (id:string,nome:string,classe?:string) => {
    const o=origens.get(id) ?? {nomes:new Set<string>(),classes:new Set<string>()};
    o.nomes.add(nome); if(classe)o.classes.add(classe); origens.set(id,o);
  };
  const visitar = (valor:unknown,nome:string,classe?:string) => {
    if(!valor || typeof valor!=='object')return;
    if('ref' in valor && typeof valor.ref==='string' && CONTEUDO.definicoes.get(valor.ref)?.interna) registrar(valor.ref,nome,classe);
    for(const filho of Object.values(valor)) visitar(filho,nome,classe);
  };
  for(const h of [...skills.habilidades,...ultimates.habilidades]) visitar(h,h.id,classeDoPortador(ctx,h.id));
  for(const [id,c] of CONTEUDO.combosAssinados) for(const f of c.fases) registrar(f.ref,id,c.classe);
  for(const [classe,v] of CONTEUDO.veiculos) for(const id of Object.values(v.etapas??{})) registrar(id,'Veículo de '+classe,classe);
  for(const f of ultimates.fusoes) visitar(f,'Eixos '+f.eixos.join(' + '));
  return origens;
}
export function catalogo(): Caso[] {
  const registros: Caso[] = [];
  const origens=origensDasEtapas();
  for (const [id, def] of CONTEUDO.definicoes) {
    if (def.fusao || EXCLUIDAS.includes(id)) continue;
    const h = def.base;
    const migrada = CONTEUDO.legadoDeSkills.get(id);
    const classe = donoDe(id);
    const presets = criaturasDe(id).map(p => p.id);
    const afinidades = [...CONTEUDO.afinidades.elementos].filter(([,a]) => a.habilidade===id).map(([elemento])=>elemento);
    const criatura = presets[0] ?? (id==='toque_funesto' ? 'goblin' : undefined);
    const arma = armaPorBasico.get(id);
    const grupo = h.passiva ? 'passivas' : CONTEUDO.ultimates.has(id) ? 'ultimates' : def.interna ? 'etapas' :
      classe?.exclusivas.includes(id) ? 'classes' : arma || def.basico && !criatura ? 'arsenal' : def.nucleo ? 'comuns' :
      criatura ? 'criaturas' : 'legadas';
    const origem=def.interna?origens.get(id):undefined;
    registros.push({ id, nome: h.nome, classe: id==='fusao_invocacao_no_fim' ? 'aventureiro' : classeDoPortador(ctx,id) ?? classe?.id ?? Array.from(origem?.classes ?? [])[0] ?? 'guerreiro',
      preset: grupo === 'criaturas' ? criatura ?? null : null, grupo, forma: h.politicaImpacto + '/' + h.tipoArea,
      ...(presets.length ? {presets} : {}), ...(afinidades.length?{afinidades}:{}),
      ...(origem?{disparadores:[...origem.nomes]}:{}),
      ...parDaFamilia(id),
      ...(migrada ? {legado:'Migrada para ' + migrada} :
        CONTEUDO.skillsQueSairam.has(id) ? {legado:'Removida do kit da classe'} : {}) });
  }
  for (const [classe, movimentos] of CONTEUDO.movimentos) {
    for (const m of movimentos) registros.push({ id: m.id, nome: m.id.replaceAll('_', ' '), classe, preset: null, grupo: 'movimentos', forma: m.tipo });
  }
  const formas = new Set<string>();
  for (let i = 1; i <= 3000 && formas.size < 30; i++) {
    const id = idGerada(Math.imul(i, 2654435761) >>> 0, 4);
    const h = resolverHabilidade(ctx, id);
    if (!h) throw Error('Semente inválida ' + id);
    const forma = (h.elemento ?? 'fisico') + '/' + (h.tipoArea === 'nenhuma' ? h.politicaImpacto : h.tipoArea);
    if (formas.has(forma)) continue;
    formas.add(forma);
    registros.push({ id, nome: h.nome, classe: 'mago', preset: null, grupo: 'geradas', forma });
  }
  return registros.sort((a,b) => a.grupo.localeCompare(b.grupo) || a.id.localeCompare(b.id));
}
