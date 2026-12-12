import { idGerada } from '../../../src/combat/chave-habilidade';
import { resolverHabilidade } from '../../../src/combat/compilar-habilidade';
import { armaPorBasico } from '../../../src/data/basicos-do-arsenal';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../../../tests/apoio/fases';
import { classeDoPortador } from './portadores';
import skills from '../../../src/data/skills.json';
import ultimates from '../../../src/data/ultimates.json';

export const ctx = contexto(faseDeTexto(SALA_ABERTA));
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
// Marco 59 (06/12/2026, D-214): a ultimate é de uma classe e de um par de skills dela; a etapa é `<ultimate>_n`.
export function familiaDaProva(id:string): string | undefined {
  if(CONTEUDO.ultimates.has(id))return id;
  const base=/^(.*)_\d+$/.exec(id)?.[1];
  return base && CONTEUDO.ultimates.has(base) ? base : undefined;
}
function parDaFamilia(id:string) {
  const familia=familiaDaProva(id);
  const u=familia ? CONTEUDO.ultimates.get(familia) : undefined;
  return u ? {classe:u.classe,par:[(u.par ?? ["",""])[0],(u.par ?? ["",""])[1]] as [string,string],reserva:false} : undefined;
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
  return origens;
}
export function catalogo(): Caso[] {
  const registros: Caso[] = [];
  const origens=origensDasEtapas();
  for (const [id, def] of CONTEUDO.definicoes) {
    if (def.fusao || CONTEUDO.alquimia.legado.has(id)) continue;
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
