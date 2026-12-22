// 22/12/2026. O relógio e a visibilidade são os do diretor. Cada câmera recebe
// um quadro em células, usado pela malha 3D ou pelas texturas do Pixi.
import { vetorDoOlhar } from '../../combat/orientacao';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import type { Barramento } from '../../core/events';
import type { P } from './cena';
import type { DiretorVfx } from './diretor';
import { pintarExtraordinaria } from './extraordinarias2d';

type Evento = EventosDaSimulacao['extraordinaria'];

export interface QuadroExtraordinario {
  tipo: Evento['tipo'];
  fase: Evento['fase'];
  de: P;
  ate: P;
  raio: number;
  t: number;
  placas: number;
  angulo: number;
  simples: boolean;
  ritual?: Evento['ritual'];
}

interface Vinculo {
  placas: number;
  ativo: boolean;
  angulo: number;
}

function chave(ev: Evento) {
  const id = ev.tipo + '/' + ev.fonteId;
  if (ev.tipo === 'procedural') return id + '/' + String(ev.acaoId ?? ev.ritual?.semente);
  if (ev.tipo === 'coroa' || ev.tipo === 'supernova') return id + '/' + String(ev.x) + '/' + String(ev.y);
  if (ev.tipo === 'pacto') return id + '/' + (ev.origemId ?? '');
  return id;
}

export function ligarExtraordinarias(bus: Barramento<EventosDaSimulacao>, diretor: DiretorVfx, estado: () => EstadoJogo, no3d?: () => boolean) {
  const ligados = new Map<string, Vinculo>();
  bus.on('extraordinaria', ev => {
    if (ev.tipo === 'procedural' && !ev.ritual) return;
    const c = diretor.cena();
    const id = chave(ev);
    const anterior = ligados.get(id);
    const inicio = ev.fase === 'inicio';
    // A raiz de gelo persiste sob as passagens sucessivas durante os dois segundos.
    const encerraRitual = ev.tipo === 'procedural' && !(ev.ritual?.raiz && ev.ritual.runa === 'gelo');
    const encerra = ev.fase === 'fim' || (ev.fase === 'impacto' && (encerraRitual || ev.tipo === 'retorno' || ev.tipo === 'supernova'));
    if (anterior && (inicio || encerra)) {
      anterior.ativo = false;
      ligados.delete(id);
    }
    const de = { x: ev.x, y: ev.y };
    const ate = { x: ev.destinoX, y: ev.destinoY };
    const angulo = Math.atan2(ate.y - de.y, ate.x - de.x);
    const vinculo: Vinculo = { placas: inicio ? 3 : anterior?.placas ?? 3, ativo: true, angulo: inicio ? angulo : anterior?.angulo ?? angulo };
    if (inicio) {
      // A troca de cena ou o teto do diretor podem descartar animações antes de aoFim.
      if (ligados.size >= 48) {
        const maisAntigo = ligados.keys().next().value;
        if (maisAntigo) {
          const vencido = ligados.get(maisAntigo);
          if (vencido) vencido.ativo = false;
          ligados.delete(maisAntigo);
        }
      }
      ligados.set(id, vinculo);
    }
    if (anterior && ev.tipo === 'fortaleza' && ev.fase === 'impacto') anterior.placas = Math.max(0, anterior.placas - 1);
    const q: QuadroExtraordinario = {
      tipo: ev.tipo, fase: ev.fase, de, ate, raio: ev.raio, angulo, placas: vinculo.placas, t: 0,
      simples: c.reduzido || c.particulas.limite === 0,
      ritual: ev.ritual,
    };
    c.tocar({
      // Os eventos instantâneos não prolongam a regra, apenas deixam o estilhaço cair.
      ms: ev.duracaoMs > 0 ? ev.duracaoMs : 420,
      desenhar(t, _ms, p) {
        if (!vinculo.ativo || t >= 1) return false;
        const guarda = ev.tipo === 'fortaleza' && inicio;
        const origemId = ev.origemId ?? (guarda ? ev.fonteId : undefined);
        const destinoId = ev.destinoId ?? (ev.tipo === 'retorno' && inicio ? ev.fonteId : undefined);
        const origem = origemId ? c.ondeEsta(origemId) : de;
        const destino = destinoId ? c.ondeEsta(destinoId) : ate;
        // O fio acompanha só posições que a câmera pode revelar.
        if (!origem || !destino) return undefined;
        if (guarda) {
          const ator = buscarEntidade(estado(), ev.fonteId);
          if (ator) {
            const [x, y] = vetorDoOlhar(ator);
            vinculo.angulo = Math.atan2(y, x);
          }
        }
        q.t = t;
        // Um rompimento cai no ponto do evento. O pulso de cura acompanha o vínculo.
        const seguir = (inicio && (ev.tipo !== 'procedural' || ev.ritual?.raiz)) || (ev.tipo === 'pacto' && ev.fase === 'impacto');
        q.de = seguir ? origem : de;
        q.ate = seguir ? destino : ate;
        q.placas = vinculo.placas;
        q.angulo = ev.tipo === 'fortaleza' && ev.fase !== 'impacto' ? vinculo.angulo :
          ev.tipo === 'pacto' || ev.tipo === 'floresta' ? Math.atan2(q.ate.y - q.de.y, q.ate.x - q.de.x) : angulo;
        if (no3d?.()) {
          if (p.espaco.extraordinarias.length < 48) p.espaco.extraordinarias.push(q);
        } else pintarExtraordinaria(c, p, q);
        return undefined;
      },
      aoFim() { if (ligados.get(id) === vinculo) ligados.delete(id); },
    });
  });
}
