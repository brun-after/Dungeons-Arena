import { criarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { filtroPadrao, pegarLoot } from '../../src/progression/filtro-loot';
import { faixaSuperior, organizarTopoNoToque } from '../../src/ui/aviso';
import { criarEscolhaDeRenascer } from '../../src/ui/escolha-renascer';
import { criarLootProximo } from '../../src/ui/loot-proximo';
import { criarPrompt } from '../../src/ui/prompt';
import '../../src/ui/loot-acampamentos.css';
import { novoObjeto } from '../../src/world/objeto-novo';
import { largarItem } from '../../src/world/objetos';
import { contexto, faseDeTexto, SALA_ABERTA } from './fases';

/** Cenários locais exclusivos do build de testes, sem depender do relógio de renascimento da sala. */
export function montar(raiz: HTMLElement, morte: boolean) {
  document.body.classList.add('toque');
  const ui = document.createElement('div');
  ui.className = 'camada-ui';
  raiz.append(ui);
  if (morte) {
    criarEscolhaDeRenascer(ui, a => { if (a.a === 'renascer') raiz.dataset.destino = a.onde; }, () => ({
      dungeon: 'Ruínas', save: 'Vila central',
      acampamentos: Array.from({ length: 18 }, (_, i) => ({ id: 'acampamento:' + String(i), nome: 'Patrulha do Norte · ' + String(i) })),
    })).abrir();
    return;
  }
  const cabecalho = document.createElement('div');
  cabecalho.className = 'cabecalho';
  cabecalho.append(Object.assign(document.createElement('div'), { className: 'titulo-cabecalho' }));
  ui.append(cabecalho);
  organizarTopoNoToque(ui, cabecalho, document.createElement('div'), document.createElement('div'));
  faixaSuperior(ui).append(Object.assign(document.createElement('div'), { className: 'aviso', textContent: 'Aviso de combate '.repeat(20) }));
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const classe = ctx.conteudo.classes.get('mago');
  if (!classe) throw Error('Mago ausente');
  const eu = criarJogador(classe, 'p1', 2, 2, ctx.balance);
  estado.entidades.push(eu);
  const ref = 'acampamento:' + (eu.bolsa?.personagemId || eu.id);
  estado.objetos.push(novoObjeto('base', 'fogueira', 2, 2, { ref, protecao: { circulo: false, selos: [] } }),
    novoObjeto('base_caixa', 'caixa_acampamento', 3, 2, { ref }), novoObjeto('base_totem', 'totem_acampamento', 2, 3, { ref }));
  const prompt = criarPrompt(ctx, eu.id, true, () => '', {
    estado: () => estado, interagir: () => { raiz.dataset.interacao = 'sim'; },
  });
  prompt.atualizar(estado, 0);
  faixaSuperior(ui).append(prompt.elemento);
  for (let i = 0; i < 10; i++) largarItem(estado, 'pocao_vida', 1 + i % 5, 4 + Math.floor(i / 5), []);
  largarItem(estado, 'espada_curta', 6, 2, []);
  const filtro = { ...filtroPadrao(ctx.balance.coletaLoot), equipamentos: false, consumiveis: true };
  criarLootProximo({
    ctx, estado: () => estado, idLocal: eu.id, raiz: ui, celulaDoCursor: () => null,
    config: { botao: document.createElement('button'), filtro: () => filtro, sincronizar: () => undefined },
    tocarObjeto: id => { raiz.dataset.objeto = id; },
    emitir: c => { if (c.t === 'pegarLoot') pegarLoot(estado, ctx, eu, c.objetoId, []); },
  });
}
