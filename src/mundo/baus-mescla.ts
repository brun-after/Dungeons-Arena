import type { AcampamentoDaFicha, CaixaAberta } from './acampamento-sala';
import type { SalaDaParty } from './acampamento-party-sala';
import type { AcaoDoMundo } from './acoes';

type Camp = AcampamentoDaFicha;
type Vinculo = { origem: Camp['mesclado']; destino: Camp['mesclado'] };
export type Selecao = { dono: string; objetoId: string; alvo?: string };
export type PedidoBau = Extract<AcaoDoMundo, { a:'acampamento'; op:'abrirBau' | 'liberarBau' | 'fecharBau' }>;
export interface PainelBaus {
  meu: string;
  titulo: string;
  membros: { chave: string; nome: string; liberado: boolean; abrir: boolean }[];
}

// O consentimento vale somente enquanto os dois vínculos com a mesma fogueira forem os originais.
const permissoes = new WeakMap<Camp, WeakMap<Camp, Vinculo>>();
function liberou(origem: Camp, destino: Camp) {
  const v = permissoes.get(origem)?.get(destino);
  return !!v && v.origem === origem.mesclado && v.destino === destino.mesclado;
}

export function bausDaMescla(sala: SalaDaParty, base: Camp, sel: Selecao, acesso: CaixaAberta,
  disponivel: (id: string) => boolean, pedido?: PedidoBau): CaixaAberta | null {
  const grupo = base.compartilhado?.grupo;
  const ids = [sel.dono, ...base.compartilhado?.mesclados ?? []];
  const proprio = acesso.a;
  const participa = (id: string) => {
    const a = sala.fichaDoDono(id)?.acampamento;
    return !!grupo && sala.grupoAtual(id) === grupo && ids.includes(id) &&
      (a === base || (a?.mesclado?.dono === sel.dono && a.mesclado.grupo === grupo && a.mesclado.regiao === base.regiao));
  };
  if (ids.length < 2 || !participa(sel.dono) || !participa(acesso.dono)) return pedido || sel.alvo ? null : acesso;
  if (pedido) {
    if (!participa(pedido.chave)) return null;
    const outro = sala.fichaDoDono(pedido.chave)?.acampamento;
    if (!outro) return null;
    if (pedido.op === 'abrirBau') {
      if (outro === proprio) delete sel.alvo;
      else if (disponivel(pedido.chave) && liberou(outro, proprio)) sel.alvo = pedido.chave;
      else return null;
    } else {
      if (outro === proprio) return null;
      const lista = permissoes.get(proprio) ?? new WeakMap<Camp, Vinculo>();
      if (pedido.op === 'liberarBau') lista.set(outro, { origem: proprio.mesclado, destino: outro.mesclado });
      else lista.delete(outro);
      permissoes.set(proprio, lista);
      delete sel.alvo;
    }
  }
  const membros = ids.flatMap(chave => {
    const f = sala.fichaDoDono(chave);
    const a = f?.acampamento;
    if (!f || !a || a === proprio || !participa(chave)) return [];
    return [{ chave, nome:f.personagem.nome, liberado:liberou(proprio,a), abrir:disponivel(chave) && liberou(a,proprio) }];
  });
  const selecionado = membros.find(m => m.chave === sel.alvo && m.abrir);
  const mesclaBaus = { meu: acesso.dono, membros, titulo: selecionado ? 'Baú de ' + selecionado.nome : 'Meu baú pessoal' };
  if (!sel.alvo) return { ...acesso, mesclaBaus };
  const a = selecionado && sala.fichaDoDono(selecionado.chave)?.acampamento;
  return a ? { ...acesso, a, dono:sel.alvo, propria:false, gere:false, mesclaBaus } : null;
}
