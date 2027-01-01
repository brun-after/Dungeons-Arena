import { expect, it, vi } from 'vitest';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import type { EstadoJogo } from '../../src/core/estado';
import { normalizarPreferencias } from '../../src/plataforma/preferencias';
import type { CamadaNumeros } from '../../src/render/numeros';
import { ligarFeedback } from '../../src/ui/feedback';

vi.mock('../../src/render/numeros', () => ({ ESCALONAMENTO_MS: 80 }));

function combate() {
  const bus = new Barramento<EventosDaSimulacao>();
  const prefs = normalizarPreferencias({});
  const mostrar = vi.fn<CamadaNumeros['mostrar']>(), mostrarDado = vi.fn(), registrar = vi.fn();
  const estado = { entidades: [{ id: 'eu', x: 1, y: 2 }, { id: 'alvo', x: 3, y: 4 }] } as EstadoJogo;
  const feedback = ligarFeedback({
    bus, preferencias: () => prefs, estado: () => estado, idLocal: 'eu',
    numeros: { mostrar, mostrarDado }, hud: { registrar }, agora: () => 0, itens: new Map(), aviso: vi.fn(),
  });
  const golpe = (dados: Partial<EventosDaSimulacao['impacto']>) => {
    bus.emitir('impacto', { t: 'impacto', tick: 1, acaoId: 1, fonteId: 'eu', alvoId: 'alvo', habilidadeId: 'golpe',
      chave: 'golpe', dano: 10, cura: 0, d20: 10, mult: 1, falha: false, critico: false, imune: false, indice: 0, sinergias: [], ...dados });
  };
  const emitir = () => {
    mostrar.mockClear();
    mostrarDado.mockClear();
    golpe({ penetracaoDefesa: 10 });
    golpe({ d20: 20, mult: 2, critico: true, dano: 20, fonteId: 'alvo', alvoId: 'eu' });
    golpe({ d20: 1, mult: 0, falha: true, dano: 0 });
    golpe({ d20: 0, dano: 0, cura: 6 });
    const efeito = { t: 'efeitoResultado', tick: 1, origemId: 'eu', alvoId: 'alvo', dano: 3, cura: 0, mana: 0 } as const;
    bus.emitir('efeitoResultado', { ...efeito, tipo: 'sangrando' });
    bus.emitir('efeitoResultado', { ...efeito, tipo: 'dano_direto' });
    bus.emitir('efeitoResultado', { ...efeito, tipo: 'cura', dano: 0, cura: 4 });
    bus.emitir('coletou', { t: 'coletou', tick: 1, id: 'eu', objetoId: 'orbe', itemId: null, tipo: 'orbe_hp', ganho: 8 });
    return mostrar.mock.calls.map(([texto]) => texto);
  };
  return { prefs, emitir, registrar, mostrarDado, feedback };
}

it('perfis antigos mostram acertos e falhas críticas e curas, mantendo o registro do dano comum', () => {
  const c = combate();
  expect(c.emitir()).toEqual(['20!', '0', '+6', '+4', '+8']);
  expect(c.mostrarDado).toHaveBeenCalledTimes(2);
  expect(c.registrar).toHaveBeenCalledWith(expect.stringContaining('Penetração de Defesa'));
  expect(c.feedback.impactos()).toBe(4);
});

it('alterna as categorias durante a partida, inclusive dano contínuo, reações e cura por orbe', () => {
  const c = combate();
  c.prefs.numerosCriticos = false;
  expect(c.emitir()).toEqual(['+6', '+4', '+8']);
  expect(c.mostrarDado).not.toHaveBeenCalled();
  c.prefs.numerosCura = false;
  expect(c.emitir()).toEqual([]);
  c.prefs.numerosCriticos = true;
  expect(c.emitir()).toEqual(['20!', '0']);
  c.prefs.numerosDano = true;
  expect(c.emitir()).toEqual(['10 PEN', '20!', '0', '3', '3']);
});
