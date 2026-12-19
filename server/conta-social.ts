import { createHash } from 'node:crypto';
import type { Mudancas, Vinculo } from '../src/mundo/rede-social';
import type { Pessoa } from '../src/mundo/vinculos';

// O id público não contém o login nem muda se o jogador apagar todos os slots.
export const contaSocial = (conta: string) => 'u-' + createHash('sha256').update('social:' + conta).digest('hex').slice(0, 40);

// Converte também os dois lados offline antes da primeira consulta. Uma amizade aceita
// prevalece sobre um pedido. Preserva guildas distintas antigas para não perder lideranças.
export function consolidar(lista: Vinculo[], contas: Map<string, string>): Mudancas {
  function pessoa(p: Pessoa) {
    const conta = contas.get(p.id);
    return conta ? { ...p, id: contaSocial(conta) } : p;
  }
  const unicos = (ps: Pessoa[]) => [...new Map(ps.map(pessoa).map(p => [p.id, p])).values()];
  const pares = new Map<string, Extract<Vinculo, { tipo: 'amizade' }>>();
  const excluir: string[] = [], gravar: Vinculo[] = [];
  for (const v of lista) {
    if (v.tipo === 'guilda') {
      const membros = unicos(v.membros);
      const convidados = unicos(v.convidados).filter(p => !membros.some(m => m.id === p.id));
      if ([...v.membros, ...v.convidados].some(p => contas.has(p.id))) gravar.push({ ...v, membros, convidados });
      continue;
    }
    const de = pessoa(v.de), para = pessoa(v.para);
    if (de.id === para.id) { excluir.push(v.id); continue; }
    const par = [de.id, para.id].sort().join('/');
    const anterior = pares.get(par);
    if (anterior && (anterior.aceita || !v.aceita)) { excluir.push(v.id); continue; }
    if (anterior) excluir.push(anterior.id);
    pares.set(par, { ...v, de, para });
  }
  const originais = new Map(lista.map(v => [v.id, v]));
  for (const v of pares.values()) {
    const original = originais.get(v.id);
    if (original?.tipo === 'amizade' && (original.de !== v.de || original.para !== v.para)) gravar.push(v);
  }
  return { gravar, excluir };
}
