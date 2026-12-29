import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { termos, textos as t } from '../i18n/maestria-classe';
import { bonusMaestria, daMaestria, duracaoMaestria, inicioMaestria, maestrias, nivelLendario, opcoesValidas, type EfeitoMaestria } from '../progression/maestria-classe';
import './maestria-classe.css';

function criar<K extends keyof HTMLElementTagNameMap>(tag: K, texto = '') {
  const el = document.createElement(tag);
  el.textContent = texto;
  return el;
}

const numero = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

export function painelMaestria(ctx: ContextoSimulacao, e: Entidade, id: string, emitir: (cmd: Comando) => void) {
  const ficha = maestrias.get(id);
  const c = daMaestria(ctx, e, id);
  if (!c || !ficha) return;
  const r = ctx.balance.maestriaClasse;
  const nivel = nivelLendario(r);
  const ativa = e.nivel >= nivel;
  const bonus = bonusMaestria(r, e.nivel);
  const escolhidas = opcoesValidas(r, e.nivel, c.maestria);
  const permite = ctx.modo.comandosDeRede.includes('escolherMaestria');
  const grupo = t.grupo + String(r.raio) + t.celulas;
  function descrever(k: EfeitoMaestria, lendaria: boolean) {
    const texto = termos[k][1];
    if (k === 'integridade' || k === 'duracao') return texto + ' +' + String(k === 'integridade' ? r.integridadePct : r.duracaoPecaPct) + '%';
    const { n, escala, ms, destino } = r.efeitos[k];
    const valor = escala === 'nivel' ? Math.max(1, Math.round((lendaria ? nivel : e.nivel) * n / 100)) : n;
    const unidade = escala === 'pct' ? '%' : escala === 'vida' ? t.vida : '';
    const duracao = ms ? ' · ' + numero(duracaoMaestria(r, ms, lendaria) / 1000) + ' s' : '';
    const quem = destino === 'grupo' ? grupo : destino === 'alvo' ? t.alvo : t.dono;
    return texto + (valor ? ' · ' + String(valor) + unidade : '') + duracao + ' · ' + quem;
  }
  const painel = criar('section');
  painel.className = 'maestria-classe';
  const topo = criar('h4', t.titulo);
  const tipo = ficha.escolhas[0]?.includes('integridade') ? t.peca : t.potencia;
  topo.append(criar('span', bonus ? '+' + numero(bonus) + '%' + tipo : t.antes + String(inicioMaestria(r))));
  painel.append(topo, criar('p', permite ? t.aviso : t.bloqueado));
  if (ficha.apoio && bonus) {
    const todos = ficha.apoio === 'baluarte' || ficha.apoio === 'socorro';
    const protecao = ficha.apoio === 'baluarte' || ficha.apoio === 'barreira';
    painel.append(criar('p', t.apoio + ' · ' + (todos ? grupo : t.dono) + ' · ' + numero(r.apoioPct * bonus / 100) + t.vida + (protecao ? t.protecao : t.cura)));
  }
  for (const [i, marco] of r.marcos.entries()) {
    const linha = criar('fieldset');
    linha.append(criar('legend', t.nivel + String(marco)));
    const opcoes = criar('div');
    for (const [j, k] of (ficha.escolhas[i] ?? []).entries()) {
      const botao = criar('button');
      const marcada = escolhidas[i] === j + 1;
      botao.type = 'button';
      botao.dataset.chave = ['maestria', id, marco, j + 1].join('-');
      botao.setAttribute('aria-pressed', String(marcada));
      botao.disabled = !permite || marco > e.nivel;
      botao.append(criar('strong', termos[k][0] + (marcada ? t.escolhida : '')), criar('span', descrever(k, ativa)));
      botao.addEventListener('click', () => { emitir({ t: 'escolherMaestria', id, marco, opcao: j + 1 }); });
      opcoes.append(botao);
    }
    linha.append(opcoes);
    painel.append(linha);
  }
  const final = criar('div');
  final.className = ativa ? 'lendaria ativa' : 'lendaria';
  final.append(criar('strong', (ativa ? t.ativa : t.futura) + ' · ' + String(nivel) + ' · ' + ficha.nome));
  for (const efeito of ficha.lendaria) final.append(criar('p', descrever(efeito, true)));
  final.append(criar('p', '+' + String(r.duracaoLendariaPct) + t.tempo));
  painel.append(final);
  return painel;
}
