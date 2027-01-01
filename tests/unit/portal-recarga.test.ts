import { afterEach, expect, it, vi } from 'vitest';
import { destinosDosPortais } from '../../src/mundo/destinos-portais';
import { limitesDasCriaturas, reinoDoConteudo } from '../../src/mundo/reino';
import { abrirPortal } from '../../src/ui/mundo-paineis';
import { CONTEUDO } from '../apoio/fases';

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
      tag, className: '', textContent: '', value: '', hidden: false, disabled: false, isConnected: true,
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
  const destinos = destinosDosPortais(reinoDoConteudo(CONTEUDO), 'vila_do_centro', [], [], () => 10);
  abrirPortal({
    tipo: 'portais', livreEm: horaDaSala() + 1500, temPergaminho: true,
    destinos: [{ nome: 'Vila', regiao: 'vila', custo: 10, aceitaPedra: true }, ...destinos],
  }, horaDaSala, viajar);
  const recarga = elementos.find(el => el.textContent.includes('recarrega'));
  const ouro = elementos.find(el => el.tag === 'button' && el.textContent.includes('de ouro'));
  const pedra = elementos.find(el => el.textContent === 'Usar pedra de retorno');
  if (!recarga || !ouro || !pedra) throw new Error('Controles do portal ausentes');
  return { recarga, ouro, pedra, viajar, elementos };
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

it('filtra a linha inteira sem perder a recarga, o pagamento ou a correspondência entre vila e região', () => {
  const { elementos, viajar, pedra } = abrirDuranteRecarga();
  const campo = elementos.find(el => el.tag === 'input');
  const vazio = elementos.find(el => el.textContent.includes('Nenhum destino'));
  const linhas = elementos.filter(el => el.className === 'acoes-slot');
  if (!campo || !vazio) throw new Error('Busca ausente');
  const buscar = (valor: string) => {
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    return linhas.filter(el => !el.hidden);
  };
  const pedravale = buscar('  ENCOSTA   DO LESTE ');
  expect(pedravale).toHaveLength(1);
  expect(linhas.find(el => el.append.mock.calls.some(([b]) => b === pedra))?.hidden).toBe(true);
  expect(buscar('pedravale')).toContain(pedravale[0]);
  expect(buscar('pantano das mascaras')).toHaveLength(1);
  expect(buscar('sem destino')).toHaveLength(0);
  expect(vazio.hidden).toBe(false);
  expect(buscar('')).toHaveLength(linhas.length);
  expect(vazio.hidden).toBe(true);
  const ouro = elementos.find(el => el.textContent.includes('Encosta do Leste'));
  if (!ouro) throw new Error('Pedravale ausente');
  const reino = reinoDoConteudo(CONTEUDO);
  const encosta = reino.regioes.find(r => r.id === 'encosta_do_leste');
  if (!encosta) throw new Error('Região ausente');
  expect(ouro.textContent).toContain('Inimigos Nv. ' + limitesDasCriaturas(reino, encosta).join('–'));
  expect(ouro.disabled).toBe(true);
  vi.advanceTimersByTime(1500);
  buscar('encosta');
  ouro.dispatchEvent(new Event('click'));
  expect(viajar).toHaveBeenCalledWith('encosta_do_leste', 'ouro');
});
