import { desenhoDeAljava, habilidadesDosInstrumentos, instrumentoDoDesenho, ehVariante } from '../../data/instrumentos';
import type { Bone, Object3D } from 'three';
import { armarCorda, type FaseDoArco } from './corda-do-arco';
import { armaPorBasico } from '../../data/basicos-do-arsenal';
import type { PedidoVivo } from './palco-vivo';

// Clipe, rotação do peito, abertura do braço, dobra do cotovelo, giro do punho
// e inclinação da arma longa no preparo e na soltura (radianos).
type Gesto = readonly [string, number, number, number, number, number, number];
const gestos: Readonly<Record<string,Gesto>> = {
  espada_curta:['Sword_Regular_A',0.18,0.12,0.20,-0.22,0,0], espada:['Sword_Regular_B',0.52,-0.22,0.24,0.54,0,0],
  machado:['TreeChopping_Loop',0.46,-0.50,0.36,-0.40,0,0], montante:['Sword_Regular_C',0.61,-0.28,0.48,0.36,0,0],
  clava:['Sword_Attack',0.23,-0.63,0.57,-0.27,0,0], sabre:['Sword_Regular_A',-0.32,0.25,-0.17,0.72,0,0],
  mangual:['Melee_Hook',0.64,0.37,0.45,-0.82,0,0], rapieira:['Punch_Jab',-0.29,0.12,-0.38,0.13,0,0],
  lanca:['Punch_Cross',0.32,0.13,-0.48,0.20,0.82,0.88],
  besta:['Pistol_Shoot',0.13,-0.16,0.24,-0.12,0,0],
  arco_simples:['Pistol_Shoot',0.24,0.19,0.38,0.14,-0.14,0.14],
  arco:['Pistol_Shoot',0.48,0.32,0.59,0.13,-0.28,0.07], composto:['Pistol_Shoot',0.31,0.17,0.45,-0.19,-0.15,0.21],
  arcocurto:['Pistol_Shoot',0.21,0.37,0.26,0.33,-0.52,0.27], elfico:['Pistol_Shoot',0.36,-0.19,0.50,-0.16,-0.33,-0.13],
  chifre:['Pistol_Shoot',0.42,0.26,0.47,0.23,0.28,-0.26], arcoguerra:['Pistol_Shoot',0.55,-0.34,0.65,-0.21,-0.48,0.39],
  arcocaca:['Pistol_Shoot',0.20,0.41,0.40,-0.24,0.31,0.16],
  chakram:['Sword_Regular_B',0.58,0.31,-0.23,0.78,0,0], adaga:['OverhandThrow',0.16,-0.31,0.33,0.21,0,0],
  machadinha:['OverhandThrow',0.38,-0.48,0.52,-0.34,0,0], shuriken:['Punch_Cross',0.24,0.22,-0.29,0.72,0,0],
  duplo:['Sword_Regular_A',-0.42,0.42,0.37,0.55,0,0], arpeu:['OverhandThrow',0.61,-0.15,0.47,-0.63,0,0],
  falcoeiro:['OverhandThrow',-0.27,-0.34,0.41,0.47,0,0], serrilhado:['Melee_Hook',0.50,0.34,-0.22,-0.61,0,0],
  bumerangue:['OverhandThrow',0.29,0.18,0.32,0.45,0,0],
  tomo:['Spell_Simple_Shoot',0.15,0.13,0.33,0.21,0,0], tomo_aprendiz:['Spell_Simple_Shoot',0.09,0.08,0.19,0.15,0,0],
  codice:['Spell_Simple_Shoot',-0.22,-0.24,0.38,-0.36,0,0], mares:['Spell_Simple_Shoot',0.46,0.36,0.26,0.54,0,0],
  estelar:['Spell_Simple_Shoot',0.18,-0.44,0.34,0.28,0,0], prisma:['Spell_Simple_Shoot',-0.26,0.27,-0.30,0.33,0,0],
  espelhos:['Spell_Simple_Shoot',-0.37,0.28,0.44,-0.45,0,0], orbital:['Spell_Simple_Shoot',0.51,0.24,0.33,0.71,0,0],
  vazio:['Spell_Simple_Shoot',-0.32,-0.26,0.54,-0.27,0,0],
  cajado:['Spell_Simple_Shoot',0.32,-0.38,0.28,-0.24,-0.57,0.44], cajado_aprendiz:['Spell_Simple_Shoot',0.18,-0.23,0.21,-0.12,-0.34,0.27],
  praga:['Spell_Simple_Shoot',-0.31,0.29,0.43,0.33,0.43,-0.37], foice:['Sword_Regular_B',0.56,0.34,0.28,0.61,-0.92,1.12],
  cova:['Spell_Simple_Shoot',0.16,-0.55,0.37,-0.32,-0.31,0.79], lamento:['Spell_Simple_Shoot',-0.36,-0.41,0.28,0.47,-0.81,0.22],
  sanguineo:['Spell_Simple_Shoot',0.44,0.24,0.44,-0.32,0.36,0.73], espectro:['Spell_Simple_Shoot',-0.25,0.42,-0.32,0.32,-0.46,-0.25],
  colheita:['Sword_Regular_C',0.65,-0.36,0.31,-0.58,-1.14,0.87],
  // Marco 60 (05/12/2026, D-215): o Alquimista lança o frasco; a ombreira mais pesada abre mais o braço.
  ombreira:['OverhandThrow',0.22,0.14,0.30,0.36,0,0], ombreiralatao:['OverhandThrow',0.31,-0.12,0.36,0.28,0,0],
  ombreiracobre:['OverhandThrow',0.40,0.22,0.27,-0.31,0,0], ombreiraprata:['OverhandThrow',-0.24,0.31,0.42,0.52,0,0],
  ombreiraoricalco:['OverhandThrow',0.52,-0.36,0.48,-0.42,0,0], bandoleira:['OverhandThrow',0.18,0.38,0.22,0.61,0,0],
  cinturao:['Punch_Cross',0.27,0.19,-0.33,0.44,0,0], alforje:['OverhandThrow',-0.33,-0.27,0.51,0.37,0,0],
  // Marco 63 (23/12/2026, D-239): o Artífice manda o Núcleo com a mão aberta e o chama de volta.
  nucleo:['Spell_Simple_Shoot',0.21,0.17,0.24,0.31,0,0],
  nucleoferro:['Spell_Simple_Shoot',0.34,-0.22,0.31,0.22,0,0],
  giroscopio:['Spell_Simple_Shoot',-0.23,0.26,0.35,0.44,0,0],
  astrolabio:['Spell_Simple_Shoot',0.17,-0.36,0.29,-0.27,0,0],
  bobinado:['Spell_Simple_Shoot',0.39,0.19,-0.24,0.38,0,0],
  quartzo:['Spell_Simple_Shoot',-0.29,-0.21,0.41,0.26,0,0],
  geodo:['Spell_Simple_Shoot',0.45,0.31,0.21,-0.34,0,0],
  relicario:['Spell_Simple_Shoot',0.13,-0.47,0.37,0.19,0,0],
  fulguria:['Spell_Simple_Shoot',0.53,0.24,0.46,0.63,0,0],
  // Marco 61 (12/12/2026, D-223): as garras do Druida rasgam de perto (soco, gancho e o rasgo de cima a baixo).
  garras:['Punch_Cross',0.34,0.21,-0.31,0.58,0,0], serrilha:['Melee_Hook',0.47,0.33,-0.18,-0.66,0,0],
  ossada:['Punch_Jab',0.21,-0.18,-0.42,0.36,0,0], espinheiro:['Melee_Hook',-0.36,0.28,0.24,0.62,0,0],
  gemeas:['Punch_Cross',-0.41,0.36,-0.26,-0.48,0,0], raizame:['Sword_Attack',0.29,-0.52,0.49,-0.31,0,0],
  presa:['Punch_Jab',0.56,0.14,-0.37,0.71,0,0], rochedo:['Sword_Attack',0.62,-0.64,0.58,-0.36,0,0],
  vendaval:['Melee_Hook',0.66,0.41,0.33,-0.74,0,0],
};
const gestosFixos: Readonly<Record<string,Gesto>> = {
  'fixo-machado_orc': ['TreeChopping_Loop', 0.68, -0.71, 0.52, -0.48, 0, 0],
  'fixo-adaga': ['OverhandThrow', -0.19, -0.17, 0.47, 0.62, 0, 0],
  'fixo-arco_de_madeira_antiga': ['Pistol_Shoot', 0.49, -0.13, 0.62, -0.26, -0.32, 0.24],
};
const gestosPorForma = new Map<string,Gesto>();
for (const arma of armaPorBasico.values()) {
  const g = gestos[arma.id];
  if (!g) continue;
  const [clipe, peito, braco, cotovelo, punho, recuo, impacto] = g;
  const arco = clipe === 'Pistol_Shoot', lancada = arma.familia === 'arremesso';
  // A forma épica arma o golpe junto ao corpo. A lendária abre a guarda lateralmente.
  // A última antecipa a rotação do peito e termina com extensão do braço.
  const chave = 'arma-' + arma.id + '~';
  gestosPorForma.set(chave + 'epica', [clipe, peito*0.82, braco-0.14, cotovelo+0.16, punho+0.07, recuo-0.12, impacto]);
  gestosPorForma.set(chave + 'lendaria', [clipe, peito+0.16, braco+0.19, cotovelo*0.76, punho-(arco ? 0.06 : 0.19), recuo, impacto+0.12]);
  gestosPorForma.set(chave + 'ultima', [clipe, peito+(lancada ? -0.27 : 0.26), braco-0.08, cotovelo-0.21, punho+(arco ? -0.12 : 0.24), recuo-0.17, impacto+0.21]);
}
export function gestoDoPedido(p: PedidoVivo) {
  if (!['guerreiro','arqueiro','mago','necromante','aventureiro','alquimista','tecnoartifice','skin:mago-guia'].includes(p.modelo)) return;
  const habilidade = p.golpe?.habilidade;
  const basico = habilidade ? armaPorBasico.get(habilidade) : undefined;
  if (habilidade && !basico) return;
  const desenho = p.desenhos?.[p.golpe?.esquerda ? 'arma_secundaria' : 'arma_principal'];
  const id = desenho?.split('~')[0]?.replace(/^arma-/, '');
  const proprio = desenho ? gestosFixos[desenho] ?? gestosPorForma.get(desenho) : undefined;
  const gesto = proprio ?? gestos[basico?.id ?? id ?? ''];
  return gesto && basico?.voo === 'aura' && basico.familia === 'lamina' ? estocando(gesto) : gesto;
}
// D-251 (26/12/2026): com a lâmina, o Arqueiro estoca na direção do alvo (a aura sai da ponta), com o peito do golpe dela.
const estocados = new Map<Gesto, Gesto>();
function estocando(g: Gesto): Gesto {
  let novo = estocados.get(g);
  if (!novo) estocados.set(g, novo = g[0].startsWith('Punch') ? g : ['Punch_Jab', g[1], 0.12, -0.38, 0.13, g[5], g[6]]);
  return novo;
}
export function faseDoGesto(p: PedidoVivo) {
  const g=p.golpe;
  if (!g || g.desdeMs===null) {
    const t=Math.max(0,Math.min(1,g?.preparo ?? p.fracao));
    return { carga: Math.sin(Math.PI*Math.min(1,t/0.99)) + 0.6*t, solta:t**4 };
  }
  const t=Math.max(0,g.desdeMs);
  const sai=g.comPreparo?1:Math.min(1,t/120);
  const volta=Math.max(0,1-Math.max(0,t-(g.comPreparo?65:185))/250);
  return { carga:(g.comPreparo?0.6:0.6+0.4*(1-sai))*volta, solta:sai*volta };
}
export function posarGesto(ossos: readonly Bone[], p: PedidoVivo, gesto: Gesto) {
  const {carga,solta}=faseDoGesto(p);
  const [,peito,braco,cotovelo,punho]=gesto;
  const lado=p.golpe?.esquerda?'l':'r', sinal=lado==='r'?1:-1;
  const oposto=lado==='r'?'l':'r';
  for(const osso of ossos) {
    if(osso.name==='spine_02') osso.rotateY(sinal*peito*(carga-1.4*solta));
    if(osso.name==='upperarm_'+lado) osso.rotateZ(sinal*braco*(carga-solta));
    if(osso.name==='lowerarm_'+lado) osso.rotateY(sinal*cotovelo*(carga-1.5*solta));
    if(osso.name==='hand_'+lado) osso.rotateX(punho*(carga-1.6*solta));
    if(gesto[0]==='Pistol_Shoot' && osso.name==='upperarm_'+oposto) osso.rotateZ(-sinal*(0.24+carga*0.42)*Math.min(1,carga+solta));
    if(gesto[0]==='Pistol_Shoot' && osso.name==='lowerarm_'+oposto) osso.rotateY(sinal*cotovelo*(carga-solta)*1.55);
  }
}

export function posarBracoDeApoio(ossos: readonly Bone[], p: PedidoVivo, ativo: boolean) {
  if (!ativo || !p.golpe) return;
  const {carga,solta} = faseDoGesto(p);
  const instrumento = instrumentoDoDesenho(p.desenhos?.arma_secundaria);
  const especial = instrumento && ehVariante(instrumento) && p.golpe.habilidade === habilidadesDosInstrumentos[instrumento];
  const defesa = p.secundaria?.modelo === 'escudo' && (especial || p.golpe.habilidade === 'investida_de_escudo');
  const flecha = desenhoDeAljava(p.desenhos?.arma_secundaria) && (especial || gestoDoPedido(p)?.[0] === 'Pistol_Shoot');
  const progressao = p.golpe.desdeMs === null ? (p.golpe.preparo ?? 0)/0.3 : p.golpe.comPreparo ? 1 : p.golpe.desdeMs/90;
  const alcance = (p.golpe.esquerda || flecha) && progressao < 1 ? Math.sin(Math.PI*Math.max(0,progressao)) : 0;
  if (!defesa && !alcance) return;
  for (const b of ossos) {
    if (b.name === 'upperarm_l') {
      b.rotateZ(-(defesa ? 0.55*(carga+solta) : alcance*0.82));
      b.rotateY(defesa ? 0.28*solta : -0.44*alcance);
    }
    if (b.name === 'lowerarm_l') b.rotateY(defesa ? 0.46*carga : 0.79*alcance);
  }
}

export function animarEmpunhadura(extras: readonly Object3D[],p: PedidoVivo,ativo: boolean) {
  const g=p.golpe, lado=g?.esquerda?'l':'r';
  for(const extra of extras) {
    if(!extra.name.startsWith('arma-equipada-')) continue;
    const dispara=ativo && extra.name.endsWith(lado);
    const tempo=g?.desdeMs ?? null;
    const arremesso=dispara && (p.estado==='golpeArremesso' || (g?.habilidade && armaPorBasico.get(g.habilidade)?.familia==='arremesso'));
    const soltura=g?.comPreparo?0:120;
    extra.visible=!(arremesso && tempo!==null && tempo>=soltura && tempo<soltura+150);
    const corda=extra.userData.corda as Object3D | undefined;
    if(corda) {
      const atira=dispara && (p.estado==='golpeDisparo'||gestoDoPedido(p)?.[0]==='Pistol_Shoot');
      armarCorda(corda,atira?faseDoArco(tempo,g?.preparo ?? p.fracao,soltura):null);
    }
  }
}

// 14/12/2026: o tiro em três tempos. No preparo, o primeiro terço encaixa a flecha (o braço vai à aljava, em
// posarBracoDeApoio) e o resto puxa a corda; no tiro sem preparo, o mesmo cabe antes da soltura. Depois, o tremor.
function faseDoArco(tempo: number | null, preparo: number, soltura: number): FaseDoArco {
  const limite = (x: number) => Math.max(0, Math.min(1, x));
  if (tempo === null) return { encaixe: limite(preparo / 0.3), puxada: limite((preparo - 0.3) / 0.7), soltaMs: null };
  if (tempo < soltura) {
    const t = tempo / soltura;
    return { encaixe: limite(t / 0.35), puxada: limite((t - 0.35) / 0.65), soltaMs: null };
  }
  return { encaixe: 1, puxada: 1, soltaMs: tempo - soltura };
}
