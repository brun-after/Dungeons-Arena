// O pedido do quadro do personagem 3D (22/11/2026, D-202: saiu de palco-vivo.ts, que chegou ao teto de linhas).

import type { Animal } from '../../combat/druida/dados';
import { ehAnimalPuro, ehQuimera } from './druida/modelo-da-forma';
import { ehDoOrango } from './druida/orango/skin';
import { manejoDaArma } from './manejo/manejo';
import { quimeraEmpunha } from './druida/quimera';
import type { AparenciaEquipada } from '../../entities/entidade';
import type { Equipamento3d } from '../adornos';
import { direcaoDoAngulo, type EstadoPersonagem } from '../quadros-personagem';
import type { PedidoVivo } from './classes-vivas';
import { GUIA } from './conjuracao-guia';
import { grauDe } from '../../progression/graus';
import { pecasDoPedido, realceDe } from './vestes-vivas';

/** O pedido do quadro a partir do que o desenho das entidades já calcula (sprites.ts). */
export function pedidoVivo(
  id: string,
  modelo: string,
  aparencia: AparenciaEquipada | null | undefined,
  equipamento: Equipamento3d | null,
  estado: EstadoPersonagem,
  tempoMs: number,
  fracao: number,
  angulo: number,
  golpe?: PedidoVivo['golpe'],
): PedidoVivo {
  // O Bebedor já tem preparação e impacto na garra. A fração vem do atlas.
  // Sem o gesto de arma, o elenco não soma recuo, guarda ou espelhamento ao clipe.
  if (modelo === 'skin:necromante-vazio') {
    const rumo = direcaoDoAngulo(angulo) * Math.PI / 4;
    return { id, modelo, pecas: {}, estado, tempoMs, fracao, angulo: rumo, arma: null, secundaria: null };
  }
  // 06/11/2026: com skin (a chave `skin:<id>`), prevalece a skin: sem peças e sem armas do equipamento (a skin tem a dela).
  // Marco 61 (D-223): o Druida em forma animal também (o equipamento some; os efeitos ficam).
  // 26/12/2026 (D-248): e a quimera do Orango, que é a skin dele na aura dos dois animais.
  if ((modelo.startsWith('skin:') && modelo !== GUIA) || ehAnimalPuro(modelo) || ehDoOrango(modelo)) {
    // 26/12/2026 (D-252): a arma equipada não aparece, mas muda o jeito de usar a arma da skin.
    const manejo = modelo.startsWith('skin:') ? manejoDaArma(estado, aparencia?.arma, golpe) : undefined;
    return { id, modelo, pecas: {}, estado, tempoMs, fracao, angulo, golpe, arma: null, secundaria: null, manejo };
  }
  // Marco 46 (D-189): cada peça pelo propósito, estilo, marca e grau dela; o realce pelo grau, conjunto e elemento.
  const arma = equipamento?.arma.modelo ? equipamento.arma : null;
  const secundaria = equipamento?.secundaria ?? null;
  const desenhos={...aparencia?.desenhos};
  if (!desenhos.arma_principal && aparencia?.arma) desenhos.arma_principal='arma-'+aparencia.arma;
  if (!desenhos.arma_secundaria && aparencia?.secundaria) desenhos.arma_secundaria=aparencia.secundaria==='escudo'?'escudo-medieval':'arma-'+aparencia.secundaria;
  if (!desenhos.arma_principal && arma) {
    const inicial: Record<string,string> = {guerreiro:'espada_curta',arqueiro:'arco_simples',mago:'tomo_aprendiz',necromante:'cajado_aprendiz',aventureiro:'garras',alquimista:'ombreira',tecnoartifice:'nucleo'};
    const padrao = inicial[modelo === GUIA ? 'mago' : modelo];
    if(padrao) desenhos.arma_principal='arma-'+padrao;
  }
  if (modelo === GUIA) {
    const armas: typeof desenhos = {};
    if (desenhos.arma_principal) armas.arma_principal = desenhos.arma_principal;
    if (desenhos.arma_secundaria) armas.arma_secundaria = desenhos.arma_secundaria;
    return { id, modelo, pecas: {}, estado, tempoMs, fracao, angulo, golpe, arma, secundaria,
      desenhos: armas, acabamentos: aparencia?.acabamentos, grauDoApoio: grauDe(aparencia?.raridadeSecundaria) };
  }
  const realce = realceDe(aparencia, modelo);
  // Só no servidor de desenvolvimento: `&vestir=N` veste todas as peças (e as armas) no grau N, para revisar o visual.
  const vestir = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('vestir') ?? Number.NaN) : Number.NaN;
  const forcar = vestir >= 0 && vestir <= 5;
  // Marco 61 (D-223): a quimera do Druida veste só o peitoral e a capa (cabeça, braços e pernas são do animal), e as garras vão na pegada
  // do corpo (só o urso as empunha na mão).
  if (!forcar && ehQuimera(modelo)) {
    const pecas = Object.fromEntries(Object.entries(pecasDoPedido(aparencia, 'aventureiro')).filter(([peca]) => peca === 'corpo' || peca === 'capa'));
    const empunha = quimeraEmpunha(modelo.split(':')[1] as Animal);
    return { id, modelo, desenhos: empunha ? desenhos : {}, pecas, realce: realceDe(aparencia, 'aventureiro'), estado, tempoMs, fracao, angulo, golpe, arma: empunha ? arma : null, secundaria: empunha ? secundaria : null };
  }
  const pecas = pecasDoPedido(aparencia, modelo, forcar ? vestir : undefined);
  // O kit antigo sem desenho usa o capuz aberto, ajustado ao rosto do Druida.
  if (modelo === 'aventureiro' && !desenhos.cabeca && /^batedor\.simples\.[^.]+\.[01]$/.test(pecas.cabeca ?? '')) desenhos.cabeca = 'fixo-capuz_couro';
  if (forcar) {
    return { id, modelo, desenhos, grauDoApoio: grauDe(aparencia?.raridadeSecundaria), acabamentos:aparencia?.acabamentos, pecas, realce, estado, tempoMs, fracao, angulo, golpe, arma: arma && { ...arma, grau: vestir }, secundaria: secundaria && { ...secundaria, grau: vestir } };
  }
  return { id, modelo, desenhos, grauDoApoio: grauDe(aparencia?.raridadeSecundaria), acabamentos:aparencia?.acabamentos, pecas, realce, estado, tempoMs, fracao, angulo, golpe, arma, secundaria };
}
