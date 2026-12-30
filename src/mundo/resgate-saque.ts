import type { Conteudo } from '../core/conteudo';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { largarItem, largarOuro } from '../world/objetos';
import type { AcampamentoDaFicha } from './acampamento-sala';
import type { FichaDoMundo } from './ficha-mundo';
import { estruturaDoDestino, reinoDoConteudo, type Reino } from './reino';

import type { RegistroDeAcampamentos } from './sala-de-acampamentos';
import { derrubarCompartilhado } from './saque-compartilhado';

export interface RedeSaque {
  dono: string;
  registros: ReadonlyMap<string, RegistroDeAcampamentos>;
  salvar: ((r: RegistroDeAcampamentos) => void) | undefined;
}

const HORA = 3600000;
export interface Resgate {
  id: string;
  origem: string;
  invasor: string;
  destino: string;
  chefe: string;
  ate: number;
  aceita: boolean;
  carga: (AcampamentoDaFicha['caixa'] & { origem: string; invasor: string; ate: number })[];
}

export interface Pista { id: string; texto: string; aceita: boolean; ate: number }

export function limparResgates(lista: Resgate[], agora: number): void {
  for (const r of [...lista]) {
    if (!r.aceita) {
      r.carga = r.carga.filter(c => c.ate > agora);
      r.ate = Math.max(0, ...r.carga.map(c => c.ate));
    }
    if (r.ate <= agora) lista.splice(lista.indexOf(r), 1);
  }
}

export function saquear(a: AcampamentoDaFicha, agora: number, conteudo: Conteudo, invasor: string, nivel: number, lista: Resgate[], rede?: RedeSaque): boolean {
  const donos: { camp: AcampamentoDaFicha; lista: Resgate[]; registro?: RegistroDeAcampamentos }[] = [{ camp: a, lista }];
  if (rede) for (const id of new Set(a.compartilhado?.mesclados)) {
    const registro = rede.registros.get(id);
    if (!registro || id === rede.dono) continue;
    const f = registro.ficha;
    for (const camp of [f.acampamento, ...(f.acampamentos ?? [])]) {
      if (camp?.mesclado?.dono !== rede.dono || camp.mesclado.regiao !== a.regiao || camp.mesclado.grupo !== a.compartilhado?.grupo) continue;
      donos.push({ camp, lista: f.resgates ??= [], registro });
    }
  }
  const pessoais = donos.filter(({ camp }) => camp.caixa.ouro || camp.caixa.itens.length);
  const compartilhados = donos.filter(({ camp }) => camp.compartilhado?.bau?.ouro || camp.compartilhado?.bau?.itens.length);
  if (!pessoais.length && !compartilhados.length) return false;
  const dimensao = conteudo.presets.get(invasor)?.dimensao;
  if (!dimensao) return false;
  const reino = reinoDoConteudo(conteudo);
  const origem = reino.regioes.find(r => r.id === a.regiao);
  const alvo = reino.masmorras.flatMap(m => {
    if (m.dimensao !== dimensao || conteudo.presets.get(m.boss)?.dimensao !== dimensao) return [];
    const entrada = estruturaDoDestino(reino, m.id);
    if (entrada?.estrutura.tipo !== 'caverna') return [];
    const r = entrada.regiao;
    const distancia = origem ? Math.hypot(origem.gx - r.gx, origem.gy - r.gy) : 0;
    return [{ m, custo: Math.abs(m.nivel - nivel) + distancia }];
  }).sort((a, b) => a.custo - b.custo)[0]?.m;
  if (!alvo) return false;
  for (const { camp, lista: missoes } of pessoais) {
    limparResgates(missoes, agora);
    const lote = { origem: a.regiao, invasor, ate: agora + 24 * HORA, itens: camp.caixa.itens.splice(0), ouro: camp.caixa.ouro };
    camp.caixa.ouro = 0;
    const mesma = missoes.find(r => conteudo.presets.get(r.chefe)?.dimensao === dimensao);
    if (mesma) {
      mesma.carga.push(lote);
      if (!mesma.aceita) mesma.ate = Math.max(mesma.ate, lote.ate);
    } else {
      missoes.push({ id: 'saque-' + String(agora) + '-' + dimensao, origem: a.regiao, invasor,
        destino: alvo.id, chefe: alvo.boss, ate: lote.ate, aceita: false, carga: [lote] });
    }
  }
  for (const { camp } of compartilhados) {
    derrubarCompartilhado(a, agora, camp.compartilhado?.bau);
    if (camp.compartilhado) delete camp.compartilhado.cotas;
  }
  for (const { registro } of new Set([...pessoais, ...compartilhados])) if (registro) rede?.salvar?.(registro);
  return true;
}

export function aceitarResgate(lista: Resgate[], id: string, agora: number): boolean {
  limparResgates(lista, agora);
  const r = lista.find(x => x.id === id);
  if (!r || r.aceita || agora >= r.ate) return false;
  r.aceita = true;
  r.ate = agora + 12 * HORA;
  return true;
}

export function pistas(ficha: FichaDoMundo, reino: Reino, c: Conteudo, agora: number): Pista[] {
  const lista = ficha.resgates ?? [];
  limparResgates(lista, agora);
  return lista.flatMap(({ id, carga, destino, chefe, aceita, ate }) => {
    const local = estruturaDoDestino(reino, destino);
    if (!local) return [];
    const nome = (p: string) => c.presets.get(p)?.nome ?? p;
    const dim = c.dimensoes.get(c.presets.get(chefe)?.dimensao ?? '')?.nome ?? '';
    const total = new Set(carga.map(l => l.origem)).size;
    const locais = [...new Set(carga.map(l => nome(l.invasor) + ' em ' + (reino.regioes.find(r => r.id === l.origem)?.nome ?? l.origem)))];
    const texto = nome(chefe) + ' guarda o saque de ' + String(total) + (total === 1 ? ' acampamento' : ' acampamentos')
      + '. Saqueadores — ' + locais.join(', ') + '. Derrote o chefe em ' + local.estrutura.nome + ' (' + local.regiao.nome + ' · ' + dim + ') e recolha o saque no chão.';
    return [{ id, texto, aceita, ate: aceita ? ate : Math.min(...carga.map(l => l.ate)) }];
  });
}

export function soltarResgates(lista: Resgate[], agora: number, destino: string, chefe: string, estado: EstadoJogo,
  x: number, y: number, eventos: EventoSimulacao[]): void {
  limparResgates(lista, agora);
  for (const r of [...lista]) {
    if (!r.aceita || r.destino !== destino || r.chefe !== chefe) continue;
    lista.splice(lista.indexOf(r), 1);
    for (const caixa of r.carga) {
      for (const i of caixa.itens) largarItem(estado, i.itemId, x, y, eventos, i.qtd, undefined, i.ref, undefined, true);
      if (caixa.ouro) largarOuro(estado, caixa.ouro, x, y, eventos, true);
    }
  }
}
