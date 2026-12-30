import { BALANCE_PADRAO } from '../src/core/contexto';
import { contaSocial } from './conta-social';
import { depositarNoBanco } from '../src/mundo/banco';
import { acampamentosValidos } from '../src/mundo/acampamento-sala';
import { separarCota } from '../src/mundo/acampamento-party';
import type { FichaDoMundo } from '../src/mundo/ficha-mundo';
import type { PersistenciaMundo } from './persistencia-mundo';

// A ficha de origem continua sendo o endereço do save. A autorização e a unicidade são da conta.
export async function carregarAcampamentos(p: PersistenciaMundo, agora: number) {
  const linhas = await p.listarAcampados?.() ?? [];
  if (!linhas.length) return linhas;
  const contas = await p.contasDosPersonagens?.() ?? new Map<string,string>();
  const ocupados = new Set<string>();
  const porDono = new Map(linhas.map(l => [l.ficha.personagem.bolsa.personagemId, l]));
  const resgate = (f: FichaDoMundo) => f.bauResgate ??= { itens: [], ouro: 0, origens: [] };
  // Cada gravação externa exige a versão lida. Um destinatário também pode ter um acampamento a migrar.
  const gravadas = new Set<string>();
  async function salvar(conta: string, slot: number, ficha: FichaDoMundo) {
    const id = ficha.personagem.bolsa.personagemId;
    if (gravadas.has(id)) {
      const atual = await p.carregar(conta, slot);
      if (!atual || atual.personagem.bolsa.personagemId !== id) throw new Error('personagem_alterado');
    }
    await p.gravar(conta, slot, ficha);
    gravadas.add(id);
  }
  async function localizar(id: string) {
    const linha = porDono.get(id);
    if (linha) return linha;
    const conta = contas.get(id);
    if (!conta) return;
    for (const { slot } of await p.listar(conta)) {
      const ficha = await p.carregar(conta, slot);
      if (ficha?.personagem.bolsa.personagemId !== id) continue;
      const encontrada = { identidade: conta + '#' + String(slot), ficha };
      porDono.set(id, encontrada);
      return encontrada;
    }
    return undefined;
  }
  for (const { identidade, ficha } of linhas.sort((a,b) => a.identidade.localeCompare(b.identidade,'en',{numeric:true}))) {
    const [conta = '',slot] = identidade.split('#');
    const dono = ficha.personagem.bolsa.personagemId;
    const ativos = acampamentosValidos(ficha,agora);
    const manter = [];
    let mudou = false;
    for (const [indice, a] of ativos.entries()) {
      const c = a.compartilhado;
      const duplicado = ocupados.has(conta);
      if (!a.individual || duplicado) {
        mudou = true;
        const destino = resgate(ficha);
        depositarNoBanco(destino, a.caixa.itens, a.caixa.ouro);
        a.caixa = { itens: [], ouro: 0 };
        if (c) {
          // Grave o crédito junto ao recibo antes de limpar a origem. Repetir após queda não duplica pilhas.
          for (const id of Object.keys(c.cotas ?? {})) {
            if (id === dono) continue;
            const itens = separarCota(c, id);
            if (!itens.length) continue;
            const outra = await localizar(id);
            if (!outra) { depositarNoBanco(destino, itens, 0); continue; }
            const credito = resgate(outra.ficha);
            const origem = [dono, a.regiao, indice].join('/');
            if (credito.origens.includes(origem)) continue;
            depositarNoBanco(credito, itens, 0);
            credito.origens.push(origem);
            const [usuario = '', posicao] = outra.identidade.split('#');
            await salvar(usuario, Number(posicao), outra.ficha);
          }
          if (c.bau) depositarNoBanco(destino, c.bau.itens, c.bau.ouro);
          delete c.bau;
          delete c.cotas;
          c.usuarios = [];
          c.mesclados = (c.mesclados ?? []).filter(k => contas.get(k) !== conta);
          c.barracas = (c.barracas ?? []).filter(b => c.mesclados?.length && (b.dono === dono || c.mesclados.includes(b.dono)));
          c.acessos = Object.fromEntries(Object.entries(c.acessos ?? {}).filter(([k,v]) => (v === 'gestao' || c.mesclados?.includes(k)) && contas.get(k) !== conta));
          const vistos = new Set<string>();
          c.contas = Object.fromEntries(Object.keys(c.acessos).flatMap(k => {
            const usuario = contas.get(k);
            const social = c.contas?.[k] ?? (usuario && contaSocial(usuario));
            if (!social || (vistos.has(social) && !c.mesclados?.includes(k))) return [];
            vistos.add(social);
            return [[k, social]];
          }));
          c.acessos = Object.fromEntries(Object.entries(c.acessos).filter(([k]) => c.contas?.[k] || c.mesclados?.includes(k)));
        }
        if (a.mesclado && contas.get(a.mesclado.dono) === conta) delete a.mesclado;
        if (!a.mesclado) delete ficha.barraca;
        a.individual = true;
        a.ateMs = Math.max(a.ateMs, agora + BALANCE_PADRAO.mundo.acampamento.duraMin * 60000);
      }
      if (duplicado) {
        for (const d of a.dropsNoChao ?? []) if (!d.ateMs || d.ateMs > agora) depositarNoBanco(resgate(ficha), [{ ...d, invId: '' }], 0);
        continue;
      }
      ocupados.add(conta);
      manter.push(a);
    }
    if (mudou) {
      delete ficha.acampamento;
      ficha.acampamentos = manter;
      acampamentosValidos(ficha, agora);
      await salvar(conta, Number(slot), ficha);
    }
  }
  return linhas;
}
