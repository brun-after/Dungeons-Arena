import { contaSocial } from './conta-social';
import { depositarNoBanco } from '../src/mundo/banco';
import { acampamentosValidos } from '../src/mundo/acampamento-sala';
import { membrosDoAcampamento, tirarBarraca } from '../src/mundo/acampamento-party';
import type { PersistenciaMundo } from './persistencia-mundo';

// A ficha de origem continua sendo o endereço do save. A autorização e a unicidade são da conta.
export async function carregarAcampamentos(p: PersistenciaMundo, agora: number) {
  const linhas = await p.listarAcampados?.() ?? [];
  if (!linhas.length) return linhas;
  const contas = await p.contasDosPersonagens?.() ?? new Map<string,string>();
  const ocupados = new Set<string>();
  for (const { identidade,ficha } of linhas.sort((a,b) => a.identidade.localeCompare(b.identidade,'en',{numeric:true}))) {
    const [conta = '',slot] = identidade.split('#');
    const dono = ficha.personagem.bolsa.personagemId;
    const ativos = acampamentosValidos(ficha,agora);
    const manter = [];
    for (const a of ativos) {
      if (a.mesclado && contas.get(a.mesclado.dono) === conta) delete a.mesclado;
      const id = conta+'/'+a.regiao;
      if (ocupados.has(id)) {
        // Recolher duplicatas antigas e creditar os dois baús no mesmo save evita duplicação em reinícios.
        for (const caixa of [a.caixa,a.compartilhado?.bau]) if (caixa) depositarNoBanco(ficha.banco,caixa.itens,caixa.ouro);
        for (const d of a.dropsNoChao ?? []) if (!d.ateMs || d.ateMs > agora) depositarNoBanco(ficha.banco,[{ ...d,invId:'' }],0);
        continue;
      }
      ocupados.add(id);
      manter.push(a);
      const c = a.compartilhado;
      if (!c) continue;
      const vagas = new Map([[contaSocial(conta),dono]]);
      for (const k of membrosDoAcampamento(c,dono)) {
        const contaMembro = contas.get(k);
        const social = c.contas?.[k] ?? (contaMembro && contaSocial(contaMembro));
        if (!social) continue;
        const vaga = vagas.get(social);
        if (!vaga) {
          if (c.acessos?.[k]) { vagas.set(social,k); (c.contas ??= {})[k] = social; }
          continue;
        }
        if (vaga !== dono && c.acessos?.[k] === 'gestao') c.acessos[vaga] = 'gestao';
        if (c.cotas?.[k]) {
          const destino = c.cotas[vaga] ??= {};
          for (const [item,q] of Object.entries(c.cotas[k])) destino[item] = (destino[item] ?? 0)+q;
          c.cotas = Object.fromEntries(Object.entries(c.cotas).filter(([id]) => id !== k));
        }
        if (c.acessos) c.acessos = Object.fromEntries(Object.entries(c.acessos).filter(([id]) => id !== k));
        if (c.contas) c.contas = Object.fromEntries(Object.entries(c.contas).filter(([id]) => id !== k));
        if (vaga === dono) c.mesclados = c.mesclados?.filter(id => id !== k) ?? [];
        tirarBarraca(c,k);
      }
      if (c.barracas?.every(b => b.dono === dono)) c.barracas = [];
    }
    if (manter.length !== ativos.length) {
      delete ficha.acampamento;
      ficha.acampamentos = manter;
      acampamentosValidos(ficha,agora);
      await p.gravar(conta,Number(slot),ficha);
    }
  }
  return linhas;
}
