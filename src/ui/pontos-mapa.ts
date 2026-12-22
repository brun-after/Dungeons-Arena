import type { AtlasDoCliente } from '../mundo/atlas-cliente';
import type { Fase } from '../world/fase';
import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
import type { Ponto } from './referencias-mapa';

/** As estrelas antigas já estão em coordenadas da área, inclusive o deslocamento do conteúdo. */
export function pontosDoMapa(atlas: AtlasDoCliente | null, fase: Fase, lugar: string) {
  const listas = new Map<string, Ponto[]>();
  const global = (id: string, p: Ponto) => {
    const a = atlas?.atlas.areas.get(id.slice('regiao:'.length));
    return { x: p.x + (a?.x ?? 0), y: p.y + (a?.y ?? 0) };
  };
  const local = (p: Ponto) => {
    const id = atlas?.areaEm(p.x, p.y);
    const a = id && atlas?.atlas.areas.get(id);
    return a ? { lugar: 'regiao:' + id, ponto: { x: p.x - a.x, y: p.y - a.y } } : { lugar, ponto: p };
  };
  const chave = (id: string) => 'mapa:pontos:' + id;
  const lista = (id: string) => {
    const anterior = listas.get(id);
    if (anterior) return anterior;
    const a = atlas?.atlas.areas.get(id.slice('regiao:'.length)) ?? fase;
    let pontos: Ponto[] = [];
    try {
      const v: unknown = JSON.parse(lerOpcao(chave(id)) ?? '[]');
      if (Array.isArray(v)) pontos = v.filter((p: unknown): p is Ponto => typeof p === 'object' && p !== null
        && 'x' in p && 'y' in p && typeof p.x === 'number' && typeof p.y === 'number'
        && p.x >= 0 && p.y >= 0 && p.x < a.largura && p.y < a.altura).slice(0, 50);
    } catch { /* Armazenamento opcional. */ }
    listas.set(id, pontos);
    return pontos;
  };
  const visiveis = () => {
    const locais = atlas ? Array.from(atlas.regioes.keys(), id => 'regiao:' + id) : [lugar];
    return locais.flatMap(id => lista(id).map(p => global(id, p)));
  };
  const alterar = (p: Ponto, remover: boolean) => {
    const alvo = local(p), pontos = lista(alvo.lugar);
    const i = pontos.findIndex(q => q.x === alvo.ponto.x && q.y === alvo.ponto.y);
    if (remover && i >= 0) pontos.splice(i, 1);
    else if (!remover && i < 0 && pontos.length < 50) pontos.push(alvo.ponto);
    else return false;
    try { salvarOpcao(chave(alvo.lugar), JSON.stringify(pontos)); } catch { /* Só nesta abertura. */ }
    return true;
  };
  return { visiveis, global, local, alterar };
}
