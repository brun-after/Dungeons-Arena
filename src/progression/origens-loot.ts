import type { ContextoSimulacao } from '../core/contexto';
import type { Bolsa, Entidade } from '../entities/entidade';
import { aleatorio, escolher, criarRng, inteiro, type EstadoRng } from '../core/rng';
import { FAMILIAS_DE_ARMA, type FamiliaDeArma } from './armas';
import type { Raridade } from '../modos/modo';
import type { Item, NomeAtributo } from './itens';
import { NOMES_ATRIBUTOS } from './itens';
import { idItemBase, type BaseComFormas } from './gerar-item-base';
import { pesosDoPedido, raridadePorPeso, type PerfilDeSorteio } from './sorteio-pecas';

type Ctx = Pick<ContextoSimulacao,'conteudo'>;
type Tema = { familias: readonly [FamiliaDeArma,FamiliaDeArma]; escola: string };
const temas: [RegExp,Tema][] = [
  [/esqueleto|necromante|fantasma|espectro|oss(o|u)|sepulcr/, { familias:['cajado','tomo'], escola:'trevas' }],
  [/goblin|duende|arremessador|saqueador/, { familias:['lamina','arremesso'], escola:'fisico' }],
  [/lobo|urso|fera|falcao|harpia/, { familias:['garras','arco'], escola:'natureza' }],
  [/runista|estatua|geodo|pedrico|golem|telecine/, { familias:['tomo','nucleo'], escola:'telecinese' }],
  [/vampiro|bruxa|sangu|morcego/, { familias:['cajado','lamina'], escola:'oculto' }],
  [/maquin|bobina|cobre|engrenagem|automato|voltaico|broca/, { familias:['nucleo','ombreira'], escola:'raio' }],
  [/aranha|veneno|colmeia|vespa|esporeiro|slime/, { familias:['ombreira','arremesso'], escola:'veneno' }],
  [/gelo|gelad|neve|glacial|floquinho/, { familias:['arco','tomo'], escola:'gelo' }],
  [/dragao|fogo|chama|brasa|cinza/, { familias:['lamina','ombreira'], escola:'fogo' }],
  [/orc|troll|ogro|gigante/, { familias:['garras','lamina'], escola:'terra' }],
];
export const temaDe = (preset: string) => temas.find(([re])=>re.test(preset))?.[1];
export const familiasEmPortugues: Record<FamiliaDeArma,string> = {
  lamina:'Lâminas',arco:'Arcos',tomo:'Tomos',cajado:'Cajados',arremesso:'Arremessos',
  garras:'Garras',ombreira:'Ombreiras',nucleo:'Núcleos',
};

export function escolaDe(i: Item): string {
  const h = i.ensina ?? '';
  if (/^telecinese_/.test(h)) return 'telecinese';
  if (/^forma_|flecha|aguia|tiro|cacador/.test(h)) return 'natureza';
  if (/psiquico|funesto|sepulcral|almas|funebre|cadaver|profano/.test(h)) return 'oculto';
  if (/^construto_/.test(h)) return 'raio';
  if (/^circulo_/.test(h)) return 'veneno';
  return /_(fogo|gelo|trevas|raio|fisico|sagrado|terra|veneno)$/.exec(h)?.[1] ?? 'tecnica';
}

function indexar(ctx: Ctx) {
  const armas = new Map<FamiliaDeArma, BaseComFormas[]>();
  const acessorios: BaseComFormas[] = [];
  for (const b of ctx.conteudo.itensComFormas.bases.values()) {
    if (b.slot === 'arma_principal' && b.arma) {
      const familia = ctx.conteudo.armas.familias.get(b.arma);
      if (familia) armas.set(familia,[...armas.get(familia) ?? [], b]);
    } else if (['anel','amuleto','arma_secundaria'].includes(b.slot)) acessorios.push(b);
  }
  const itens = [...ctx.conteudo.itens.values()].filter(i=>i.dropavel);
  const livros = itens.filter(i=>i.tipo==='livro' && i.ensina);
  const escolas = new Map<string, Item[]>();
  for (const i of livros) escolas.set(escolaDe(i),[...escolas.get(escolaDe(i)) ?? [],i]);
  const consumiveis = itens.filter(i=>i.tipo==='consumivel');
  const fixos = itens.filter(i=>i.tipo==='equipamento' && (i.slotPadrao==='arma_secundaria' || i.slotPadrao==='anel' || i.slotPadrao==='amuleto'));
  return { armas, acessorios, livros, escolas, consumiveis, fixos };
}
const indices = new WeakMap<Ctx['conteudo'], ReturnType<typeof indexar>>();
export function catalogoLoot(ctx: Ctx) {
  let lista = indices.get(ctx.conteudo);
  if (!lista) { lista = indexar(ctx); indices.set(ctx.conteudo,lista); }
  return lista;
}

export function livroDe(ctx: Ctx,rng: EstadoRng, preset: string) {
  const { livros, escolas } = catalogoLoot(ctx);
  const locais = escolas.get(temaDe(preset)?.escola ?? '');
  return livros.length ? escolher(rng, locais?.length && aleatorio(rng)<0.5 ? locais : livros) : null;
}

export function familiaSorteada(rng: EstadoRng, preset: string, natural?: FamiliaDeArma) {
  const sorte = aleatorio(rng);
  if (sorte >= 0.95 && natural) return { familia:natural, pessoal:true };
  const tema = temaDe(preset);
  if (sorte>=0.75 && sorte<0.95 && tema) {
    const n = aleatorio(rng);
    const familia = n<0.35 ? tema.familias[0] : n<0.70 ? tema.familias[1] :
      escolher(rng,FAMILIAS_DE_ARMA.filter(f=>!tema.familias.includes(f)));
    return { familia, pessoal:false };
  }
  return { familia:escolher(rng,FAMILIAS_DE_ARMA), pessoal:false };
}

export function focoDe(ctx: Ctx,b?: Bolsa): NomeAtributo | undefined {
  if (!b) return;
  const a = ctx.conteudo.classes.get(b.classeId)?.atributos;
  if (!a) return;
  const investido = (n: NomeAtributo) => b.atributosBase[n]-a[n];
  const max = Math.max(0,...NOMES_ATRIBUTOS.map(investido));
  const nomes = NOMES_ATRIBUTOS.filter(n=>investido(n)===max);
  return max>0 && nomes.length===1 ? nomes[0] : undefined;
}

// A primeira leitura do gerador do item escolhe o par. Rejeição 1:2 mantém o ID autossuficiente.
export function sementeDeAtributos(rng: EstadoRng, pares: readonly NomeAtributo[][], foco?: NomeAtributo) {
  let s = inteiro(rng,0,0x7fffffff);
  if (foco && pares.some(p=>p.includes(foco))) {
    for(let i=0;i<24;i++){
      if (pares[inteiro(criarRng(s),0,pares.length-1)]?.includes(foco) || aleatorio(rng)<0.5) break;
      s = inteiro(rng,0,0x7fffffff);
    }
  }
  return s;
}

export function equipamentoDe(ctx: Ctx, rng: EstadoRng, nivel: number, qualidade: Raridade, familia?: FamiliaDeArma, b?: Bolsa) {
  const indice = catalogoLoot(ctx);
  const lista = familia ? indice.armas.get(familia) : indice.acessorios;
  if (!lista?.length) return null;
  const base = escolher(rng,lista);
  const forma = qualidade==='epico'?'epica':qualidade==='lendario'?'lendaria':'comum';
  const el = base.elementos.length && aleatorio(rng)<0.3 ? escolher(rng,base.elementos) : null;
  const s = sementeDeAtributos(rng,base.atributos,focoDe(ctx,b));
  const id = idItemBase(base.base,forma,el,Math.max(1,Math.min(100,nivel)),s);
  return qualidade==='raro'||qualidade==='incomum' ? id.replace('_comum_', '_'+qualidade+'_') : id;
}

export function perfilComum(n: number,elite=false): PerfilDeSorteio {
  const [comum=0,incomum=0,raro=0,epico=0,lendario=0] = elite ? [15,43,34,7.5,0.5] :
    n<=10 ? [67,26,6.5,0.5,0] : n<=30 ? [57,32,10,0.95,0.05] : n<=60 ? [49,35,14,1.9,0.1] : [43,37,17,2.8,0.2];
  return { quantidade:1, folgaNivel:elite?[0,1]:[-1,1], crescePorNivel:false,
    pesoRaridade:{ comum,incomum,raro,epico,lendario,ultima:0 } };
}

export function equipamentoDoEncontro(ctx: ContextoSimulacao,rng: EstadoRng,e: Pick<Entidade,'arquetipo'|'nivel'|'preset'|'elite'>, bonus: number, arma:boolean,b?: Bolsa) {
  const regras = ctx.conteudo.sorteio;
  const chefe = e.arquetipo==='boss' ? regras.perfis.get(ctx.modo.chefeMaior?regras.loot.chefeMaior:regras.loot.chefe) : undefined;
  const perfil = chefe ?? perfilComum(e.nivel,e.elite);
  const raridade = raridadePorPeso(rng,pesosDoPedido(ctx,{ nivel:e.nivel,perfil,bonusRaridadePct:bonus }));
  const nivel = e.nivel + inteiro(rng,...perfil.folgaNivel);
  if (!arma && aleatorio(rng)<0.35) {
    const fixos = catalogoLoot(ctx).fixos.filter(i=>i.raridade===raridade && i.nivelMinimo<=Math.max(1,nivel));
    if (fixos.length) return escolher(rng,fixos).id;
  }
  const alvo = arma ? familiaSorteada(rng,e.preset,b && ctx.conteudo.armas.naturalDaClasse.get(b.classeId)) : null;
  return equipamentoDe(ctx,rng,nivel,raridade,alvo?.familia,(alvo?.pessoal ?? (aleatorio(rng)<0.05))?b:undefined);
}
