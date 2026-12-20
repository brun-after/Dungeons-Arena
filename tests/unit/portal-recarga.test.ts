import { afterEach, expect, it, vi } from 'vitest';
import { abrirPortal } from '../../src/ui/mundo-paineis';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function abrirDuranteRecarga() {
  vi.useFakeTimers();
  // O relógio da sala está atrasado em relação ao do aparelho.
  const horaDaSala = () => Date.now() - 60_000;
  const criar = (tag: string) => {
    const alvo = new EventTarget();
    return Object.assign(alvo, {
      tag, textContent: '', disabled: false, isConnected: true,
      append: vi.fn(), setAttribute: vi.fn(), showModal: vi.fn(),
      close() { alvo.dispatchEvent(new Event('close')); },
      remove() { this.isConnected = false; },
    });
  };
  const elementos: ReturnType<typeof criar>[] = [];
  vi.stubGlobal('document', {
    body: criar('body'),
    createElement: (tag: string) => {
      const el = criar(tag);
      elementos.push(el);
      return el;
    },
  });
  const viajar = vi.fn();
  abrirPortal({
    tipo: 'portais', livreEm: horaDaSala() + 1500, temPergaminho: true,
    destinos: [{ nome: 'Vila', regiao: 'vila', custo: 10, aceitaPedra: true }],
  }, horaDaSala, viajar);
  const recarga = elementos.find(el => el.textContent.includes('recarrega'));
  const ouro = elementos.find(el => el.tag === 'button' && el.textContent.includes('de ouro'));
  const pedra = elementos.find(el => el.textContent === 'Usar pedra de retorno');
  if (!recarga || !ouro || !pedra) throw new Error('Controles do portal ausentes');
  return { recarga, ouro, pedra, viajar };
}

it('libera o pagamento em ouro no fim da recarga sem precisar reabrir o portal', () => {
  const { recarga, ouro, viajar } = abrirDuranteRecarga();
  expect(recarga.textContent).toContain('2 s');
  vi.advanceTimersByTime(1499);
  expect(recarga.textContent).toContain('1 s');
  expect(ouro.disabled).toBe(true);
  vi.advanceTimersByTime(1);
  expect(recarga.isConnected).toBe(false);
  expect(ouro.disabled).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
  ouro.dispatchEvent(new Event('click'));
  expect(viajar).toHaveBeenCalledWith('vila', 'ouro');
});

it('permite a pedra durante a recarga e cancela a contagem ao fechar a janela', () => {
  const { pedra, viajar } = abrirDuranteRecarga();
  expect(pedra.disabled).toBe(false);
  pedra.dispatchEvent(new Event('click'));
  expect(viajar).toHaveBeenCalledWith('vila', 'pergaminho');
  expect(vi.getTimerCount()).toBe(0);
});
