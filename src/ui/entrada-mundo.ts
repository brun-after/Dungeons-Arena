import { buscarEntidade } from '../core/estado';
import { t, type ChaveTexto } from '../i18n';
import type { ClienteArena } from '../net/cliente';
import { conectarMundo, type PedidoDoMundo } from '../plataforma/transporte-colyseus';
import type { MundoContinuoNaTela } from './mundo-continuo-tela';

// 09/11/2026 (D-144): 20 s (a sala nova pode estar nascendo: gerar a região leva tempo no servidor).
const ESPERA_ENTRADA_MS = 20_000;
/** Quanto a entrada espera a região de onde o personagem está chegar do trabalhador. */
export const ESPERA_REGIAO_MS = 30_000;

/** Espera o bemVindo (ou a recusa) da sala. */
export async function esperarEntrada(eu: ClienteArena): Promise<boolean> {
  const inicio = Date.now();
  while (!eu.conectado && eu.erro === null && Date.now() - inicio < ESPERA_ENTRADA_MS) {
    await new Promise((r) => setTimeout(r, 30));
  }
  return eu.conectado;
}

/** Marco 55 (D-208): espera o personagem aparecer no estado e a região de onde ele está chegar do trabalhador. */
export async function esperarRegiaoDoJogador(eu: ClienteArena, noAtlas: MundoContinuoNaTela): Promise<boolean> {
  const inicio = Date.now();
  const achar = () => (eu.previsto && eu.entidadeId ? buscarEntidade(eu.previsto, eu.entidadeId) : undefined);
  let e = achar();
  while (!e && Date.now() - inicio < ESPERA_ENTRADA_MS) {
    await new Promise((r) => setTimeout(r, 30));
    e = achar();
  }
  return e ? await noAtlas.esperarRegiao(e.x, e.y, ESPERA_REGIAO_MS) : false;
}

export function motivoDoErro(e: unknown): string {
  const texto = e instanceof Error ? e.message : '';
  const conhecido = ['sem_conta', 'ja_jogando', 'sem_personagem', 'fora_da_vila_salva', 'bilhete_invalido'].find((m) => texto.includes(m));
  return conhecido ? t(`mundo.erro.${conhecido}` as ChaveTexto) : t('mundo.falha');
}

/** 09/11/2026 (D-144): as recusas que não melhoram tentando de novo (o resto é rede, sala nascendo ou saindo). */
const RECUSAS_DEFINITIVAS = ['sem_conta', 'sem_personagem', 'fora_da_vila_salva', 'bilhete_invalido'];
const TENTATIVAS_DE_ENTRADA = 3;
const ESPERA_AQUECER_MS = 60_000;

/**
 * 09/11/2026 (D-144): conecta com novas tentativas. A troca de sala caía na tela de erro por uma falha passageira
 * (a sala antiga ainda soltando o personagem, a nova nascendo, a rede do celular piscando).
 */
export async function conectarComTentativas(servidor: string, token: string, pedido: PedidoDoMundo): Promise<Awaited<ReturnType<typeof conectarMundo>>> {
  if (servidor === 'lan') return (await import('../plataforma/lan')).conectarLan(token, pedido);
  let ultimoErro: unknown = null;
  const inicio = Date.now();
  // Marco 55 (D-208): o servidor que acabou de subir monta o atlas (~20 s) e responde `mundo_aquecendo` até lá.
  const aquecendo = () => ultimoErro instanceof Error && ultimoErro.message.includes('mundo_aquecendo') && Date.now() - inicio < ESPERA_AQUECER_MS;
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_ENTRADA || aquecendo(); tentativa++) {
    if (tentativa > 0) await new Promise((r) => setTimeout(r, aquecendo() ? 1500 : 600 * tentativa));
    try {
      return await conectarMundo(servidor, token, pedido);
    } catch (e) {
      ultimoErro = e;
      const texto = e instanceof Error ? e.message : '';
      if (RECUSAS_DEFINITIVAS.some((m) => texto.includes(m))) break;
    }
  }
  throw ultimoErro instanceof Error ? ultimoErro : new Error('falha');
}
