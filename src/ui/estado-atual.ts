import { REGISTRO_EFEITOS } from '../combat/registro-efeitos';
import { msDe, ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { beneficio, SONO_MAXIMO } from '../progression/descanso';
import { nomeDoEfeito, descreverEfeito } from './descrever';
import { icone } from './icones';
import { dialogo, type Dialogo } from './mundo-dialogos';
import { relogio } from './tempo';

const pct = (valor: number) => valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';

export function textoSono(e: Entidade, tick: number) {
  const b = beneficio(e, tick);
  if (!b) return '';
  if (!b.fase) return 'Compreensão +' + pct(b.estudo) + ' · Regeneração de mana +' + pct(b.mana) +
    ' em queda · Restam ' + relogio(msDe(b.tempo));
  const proximo = b.fase.estudo === 30 ? 'Bônus máximo' : 'Estudo +' + pct(b.estudo + 10);
  return b.fase.nome + ' · Estudo +' + pct(b.estudo) + ' · ' +
    (b.tempo >= SONO_MAXIMO ? 'Descanso completo' : proximo + ' em ' + relogio(msDe(b.fase.proximo - b.tempo))) +
    ' · Ao acordar, compreensão +' + pct(10 * b.carga) + ' e regeneração de mana +' + pct(30 * b.carga) +
    ' por 10 min. Mova-se ou interaja novamente para acordar.';
}

export class EstadoAtual {
  private janela: Dialogo | null = null;
  private jogador?: Entidade;
  private tick = 0;
  private ultimo = -1;
  private classe = '';
  readonly sono = document.createElement('button');

  constructor(private barras: HTMLElement, private nomeDe: (id: string) => string | null, private extras: () => string[]) {
    barras.tabIndex = 0;
    barras.setAttribute('role', 'button');
    barras.setAttribute('aria-label', 'Abrir estado atual');
    barras.setAttribute('aria-haspopup', 'dialog');
    barras.title = 'Estado atual e efeitos';
    this.sono.type = 'button';
    this.sono.hidden = true;
    this.sono.className = 'sono-hud';
    barras.addEventListener('click', this.abrir);
    this.sono.addEventListener('click', this.abrir);
    barras.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.abrir(); }
    });
  }

  readonly abrir = () => {
    if (!this.jogador || this.janela?.el.open) return;
    const d = dialogo('Estado atual');
    this.janela = d;
    d.el.classList.add('estado-atual');
    d.el.addEventListener('close', () => { if (this.janela === d) this.janela = null; });
    this.desenhar();
  };

  destruir() { this.janela?.fechar(); }

  atualizar(e: Entidade, tick: number, classe: string) {
    this.jogador = e;
    this.tick = tick;
    this.classe = classe;
    const mudou = !!(e.sono || e.descanso) === this.sono.hidden;
    if (!mudou && tick >= this.ultimo && tick - this.ultimo < ticksDe(250)) return;
    this.ultimo = tick;
    const b = beneficio(e, tick);
    this.sono.hidden = !b;
    if (b) {
      const titulo = textoSono(e, tick);
      if (titulo !== this.sono.title) {
        this.sono.title = titulo;
        this.sono.replaceChildren(icone(b.fase ? 'efeito_adormecido' : 'efeito_descansado'),
          ' +' + pct(b.estudo) + (b.fase ? ' · ' + b.fase.nome : ' · Mana +' + pct(b.mana)));
      }
    }
    if (this.janela?.el.open) this.desenhar();
  }

  private desenhar() {
    const e = this.jogador, d = this.janela;
    if (!e || !d) return;
    const frag = document.createDocumentFragment();
    function linha(titulo: string, detalhe: string, simbolo: string, estilo = '') {
      const item = document.createElement('div');
      item.className = 'estado-linha ' + estilo;
      const nome = document.createElement('strong'), info = document.createElement('span');
      nome.textContent = titulo;
      info.textContent = detalhe;
      item.append(icone(simbolo), nome, info);
      frag.append(item);
    }
    const dados = [...this.barras.querySelectorAll<HTMLElement>('.barra:not([hidden])')].map(b =>
      b.classList.contains('classe') ? this.classe : b.dataset.valor);
    linha(e.nome + ' · Nível ' + String(e.nivel), dados.filter(Boolean).join('\n').replace(/Nv\. \d+ · /, ''), 'elmo', 'recursos');
    for (const extra of this.extras()) if (extra) linha('Classe', extra, 'estrela');
    const sono = textoSono(e, this.tick);
    if (sono) linha(e.sono ? 'Descansando' : 'Descanso da barraca', sono, e.sono ? 'efeito_adormecido' : 'efeito_descansado', 'positivo');
    const ativos = e.efeitos.filter(f => f.ateTick > this.tick);
    for (const f of ativos) {
      const def = REGISTRO_EFEITOS[f.tipo];
      const duracaoMs = msDe(f.ateTick - this.tick);
      const origem = this.nomeDe(f.origemId);
      linha((def.positivo ? 'Benefício · ' : 'Penalidade · ') + nomeDoEfeito(f.tipo) +
        (f.acumulos > 1 ? ' ×' + String(f.acumulos) : '') + ' · ' + relogio(duracaoMs),
        descreverEfeito({ ...f, duracaoMs }) + (origem ? ' · ' + origem : ''), def.icone, def.positivo ? 'positivo' : 'negativo');
    }
    for (const b of e.buffsArmados) linha('Preparado · ' + nomeDoEfeito(b.efeito.tipo),
      descreverEfeito(b.efeito) + ' · Ative em combate em até ' + relogio(msDe(b.ateTick - this.tick)), REGISTRO_EFEITOS[b.efeito.tipo].icone);
    if (e.refugio) linha('Refúgio', 'Carga de proteção disponível', 'refugio');
    if (!ativos.length && !sono && !e.refugio && !e.buffsArmados.length) linha('Efeitos', 'Nenhum efeito ativo.', 'relogio');
    d.corpo.replaceChildren(frag);
  }
}
