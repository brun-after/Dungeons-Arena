// O painel Acampamentos (06/12/2026, D-218), no lugar do botão Acampar: montar um acampamento aqui e, para cada um do
// jogador, a saúde (o círculo e o selo), o fogo, se está sob ataque e quanto aguenta no ritmo de agora, e a ida direta
// por fragmentos de portal. Aberto, pede o resumo de novo a cada `RELEITURA_MS` (o ataque muda rápido). A sala
// confere tudo (os fragmentos, o acampamento, a dungeon).

import { CORES, FORMATOS, type MinhaBarraca } from '../mundo/barracas';
import { t } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import type { ResumoDeAcampamento } from '../mundo/painel-acampamentos';
import { limitesDasCriaturas, type Reino } from '../mundo/reino';
import { niveisDoPortal } from './niveis-portal';
import { duracaoLegivel } from './tempo';
import { SELOS } from '../mundo/selos';
import { botao, dialogo, paragrafo, type Dialogo } from './mundo-dialogos';

const RELEITURA_MS = 2000;

export interface OpcoesDoPainelDeAcampamentos {
  marcar: (r: ResumoDeAcampamento) => void;
  enviar: (acao: AcaoDoMundo) => void;
  reino: Reino;
  /** Quantos fragmentos de portal há na mochila agora. */
  fragmentos: () => number;
  /** Quantos a ida custa (`portalTemporario.fragmentosAcampamento`). */
  custo: number;
  /** A região onde o jogador está (null numa dungeon), para o « você está aqui ». */
  regiaoAqui: () => string | null;
  /** Dá para acampar aqui (a região aberta). */
  podeAcampar: () => boolean;
}

export interface PainelDeAcampamentos {
  detalhe: (destino: string) => void;
  botao: HTMLButtonElement;
  receber: (a: Extract<AvisoDoMundo, { tipo: 'acampamentos' }>) => void;
}

/** O tempo em « 1 min 20 s » ou « 45 s ». */
export function tempoCurto(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(s / 60);
  return min > 0 ? `${String(min)} min${s % 60 ? ` ${String(s % 60)} s` : ''}` : `${String(s)} s`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = classe;
  e.textContent = texto;
  return e;
}

function editar(b: MinhaBarraca, destino: string, o: OpcoesDoPainelDeAcampamentos) {
  const d = dialogo('Minha barraca');
  const formato = el('select','botao-menu');
  formato.ariaLabel = 'Formato da barraca';
  for (const f of FORMATOS) formato.add(new Option(({ arco:'Arco',triangular:'Triangular',pavilhao:'Pavilhão' })[f],f,false,b.formato === f));
  const aberta = el('input','');
  aberta.type = 'checkbox';
  aberta.checked = b.aberta;
  const porta = el('label','');
  porta.append(aberta,' Entrada aberta');
  const cores = el('div','paleta-lona');
  let { dx,dy,cor } = b;
  const grade = el('div','grade-barraca');
  const raio = Math.ceil(b.raio)-1;
  grade.style.gridTemplateColumns = 'repeat('+String(raio*2+1)+',minmax(24px,1fr))';
  const pintar = () => {
    for (const botao of cores.children) botao.setAttribute('aria-pressed',String(botao.getAttribute('value') === String(cor)));
    for (const casa of grade.querySelectorAll('button')) {
      const aqui = casa.value === [dx,dy].join(',');
      const fogo = casa.value === '0,0';
      casa.classList.toggle('fogo',fogo);
      casa.setAttribute('aria-pressed',String(aqui));
      casa.ariaLabel = fogo ? 'Fogueira' : (aqui ? 'Minha barraca em ' : 'Posição ') + casa.value;
      casa.textContent = !fogo && casa.disabled ? '·' : '';
      casa.style.background = aqui ? '#'+cor.toString(16).padStart(6,'0') : '';
    }
  };
  CORES.forEach((c,i) => {
    const b = botao('',() => { cor = c; pintar(); },false,'amostra-lona');
    b.value = String(c);
    b.ariaLabel = ['Petróleo','Carmim','Azul','Violeta','Verde','Ocre','Marfim','Grafite'][i] ?? '';
    b.style.background = '#'+c.toString(16).padStart(6,'0');
    cores.append(b);
  });
  for (let y = -raio; y <= raio; y++) for (let x = -raio; x <= raio; x++) {
    const fora = Math.hypot(x,y) >= b.raio;
    const casa = botao('',() => { dx = x; dy = y; pintar(); },fora || b.ocupadas.some(p => p.x === x && p.y === y),'casa-barraca');
    casa.value = [x,y].join(',');
    if (fora) casa.style.visibility = 'hidden';
    grade.append(casa);
  }
  pintar();
  d.corpo.append(formato,porta,cores,paragrafo('Escolha a posição em relação à fogueira. Os pontos indicam lugares ocupados.'),grade,
    paragrafo('Após salvar, você poderá editar novamente em cinco dias de jogo.'),
    botao('Salvar barraca',() => {
      o.enviar({ a:'acampamentos', op:'editar', destino, estilo:{ dx,dy,cor,aberta:aberta.checked,formato:FORMATOS.find(x => x === formato.value) ?? 'arco' } });
      d.fechar();
    }));
}

function cartao(r: ResumoDeAcampamento, o: OpcoesDoPainelDeAcampamentos, fechar: () => void): HTMLElement {
  const c = el('section', `cartao-acampamento${r.atacado ? ' atacado' : ''}`);
  const regiao = o.reino.regioes.find(local => local.id === r.regiao);
  c.append(el('h3', 'subtitulo-modal', `${regiao?.nome ?? r.regiao} (${String(r.x)}, ${String(r.y)})`));
  if (r.cor) c.style.borderLeft = '4px solid ' + r.cor;
  c.append(paragrafo([r.nomeParty ?? (r.barraca ? 'Party' : 'Sua conta'), r.criador ?? r.dono?.personagem].filter(Boolean).join(' · ')),
    el('strong', 'tempo-camp', r.protegidoMs ? 'Proteção dos selos · ' + duracaoLegivel(r.protegidoMs) + ' · ' + String(r.selos) + ' na fila' : 'Sem proteção de selos'));
  const barra = el('div', 'saude-acampamento');
  barra.setAttribute('role', 'meter');
  barra.setAttribute('aria-valuemin', '0');
  barra.setAttribute('aria-valuemax', '100');
  barra.setAttribute('aria-valuenow', String(r.saudePct));
  const cheio = el('span', 'saude-cheia');
  cheio.style.width = `${String(Math.max(0, Math.min(100, r.saudePct)))}%`;
  barra.append(cheio, el('span', 'saude-texto', t('acampamentos.saude', { pct: r.saudePct })));
  const detalhes = [
    t('acampamentos.circulo', { atual: r.circulo, max: r.circuloMax }),
    r.selo ? t('acampamentos.selo', { nome: SELOS[r.selo.tipo].nome.split(' · ')[0] ?? r.selo.tipo, vida: r.selo.vida, max: r.selo.vidaMax }) : t('acampamentos.semSelo'),
    t(r.aceso ? 'acampamentos.aceso' : 'acampamentos.apagado'),
  ];
  c.append(barra, paragrafo(detalhes.join(' · '), 'detalhe-acampamento'));
  const estado = r.atacado ? (r.resisteMs === 0 ? t('acampamentos.caiu') : r.resisteMs !== null ? `${t('acampamentos.atacado')} · ${t('acampamentos.resiste', { tempo: tempoCurto(r.resisteMs) })}` : t('acampamentos.atacado')) : t('acampamentos.calmo');
  const linha = paragrafo(estado, r.atacado ? 'alerta-acampamento' : 'detalhe-acampamento');
  if (r.atacado) linha.setAttribute('role', 'alert');
  c.append(linha);
  const tem = o.fragmentos();
  if (o.regiaoAqui() === r.regiao) c.append(paragrafo(t('acampamentos.aqui'), 'detalhe-acampamento'));
  c.append(botao('Ir para…', () => {
    const d = dialogo(r.barraca ? 'Acampamento de ' + (r.criador ?? 'amigo') : 'Meu acampamento');
    if (regiao) d.corpo.append(paragrafo(regiao.nome + ' · ' + niveisDoPortal(limitesDasCriaturas(o.reino, regiao))));
    d.corpo.append(botao('Marcar no mapa', () => { o.marcar(r); d.fechar(); fechar(); }),
      botao('Usar portal · ' + String(o.custo) + ' fragmentos', () => {
        o.enviar({ a:'acampamentos', op:'ir', regiao:r.regiao, ...(r.destino && { destino:r.destino }), ...(r.barraca && { party:true }) });
        d.fechar(); fechar();
      },tem < o.custo),paragrafo('Você tem ' + String(tem) + ' fragmentos.'));
  }));
  const { minhaBarraca, destino } = r;
  if (minhaBarraca && destino) c.append(botao(minhaBarraca.espera ? 'Editar em '+tempoCurto(minhaBarraca.espera) : 'Editar minha barraca',
    () => { editar(minhaBarraca,destino,o); },minhaBarraca.espera > 0));
  return c;
}

export function criarPainelDeAcampamentos(o: OpcoesDoPainelDeAcampamentos): PainelDeAcampamentos {
  let foco: string | null = null;
  let aberto: Dialogo | null = null;
  let relogio: ReturnType<typeof setInterval> | null = null;
  let ultimo: ResumoDeAcampamento[] | null = null;
  const pedir = () => { o.enviar({ a: 'acampamentos', op: 'ver' }); };
  const parar = () => {
    if (relogio) clearInterval(relogio);
    relogio = null;
    aberto = null;
    foco = null;
  };
  const fechar = () => { aberto?.fechar(); parar(); };
  const desenhar = () => {
    if (!aberto) return;
    const mover = ultimo?.some(r => !r.barraca || r.mescla);
    const acampar = botao(mover ? 'Mover acampamento para cá' : t('acampamentos.acampar'), () => {
      if (ultimo?.some(r => r.mescla)) {
        const d = dialogo('Mover acampamento para cá');
        const moverParaCa = (convidar: boolean) => {
          o.enviar({ a: 'acampar', mover: true, ...(convidar && { convidar: true }) });
          d.fechar();
          fechar();
        };
        d.corpo.append(paragrafo('Custa 1 Pedra do Chamado. Quem não aceitar fica no local atual.'),
          botao('Mover e convidar os participantes', () => { moverParaCa(true); }),
          botao('Mover só o meu', () => { moverParaCa(false); }), botao('Cancelar', d.fechar));
        return;
      }
      o.enviar(mover ? { a: 'acampar', mover: true } : { a: 'acampar' });
      fechar();
    }, !ultimo || !o.podeAcampar());
    acampar.title = mover ? 'Custa 1 Pedra do Chamado da mochila. Seu baú e suas defesas vão junto. Apenas fora de combate.' : t('acampamentos.acamparDica');
    const lista = el('div', 'lista-acampamentos');
    if (foco) {
      const camp = ultimo?.find(r => r.destino === foco);
      aberto.corpo.replaceChildren(camp ? cartao(camp, o, fechar) : paragrafo('Acampamento indisponível.'),
        botao('Todos os acampamentos', () => { foco = null; desenhar(); }));
      return;
    }
    if (!ultimo) lista.append(paragrafo(t('acampamentos.carregando')));
    else if (ultimo.length === 0) lista.append(paragrafo(t('acampamentos.vazio')));
    else for (const r of ultimo) lista.append(cartao(r, o, fechar));
    const n = o.fragmentos();
    const viagem = n >= o.custo ? 'Você tem ' + String(n) + ' fragmentos.' : (o.custo - n === 1 ? 'Falta 1 fragmento.' : 'Faltam ' + String(o.custo - n) + ' fragmentos.');
    aberto.corpo.replaceChildren(paragrafo(acampar.title,'detalhe-acampamento'), acampar,
      paragrafo('Viajar até um acampamento custa ' + String(o.custo) + ' fragmentos de portal. ' + viagem,'viagem-acampamento'), lista);
  };
  const abrir = () => {
    if (aberto) return;
    const d = dialogo(t('acampamentos.titulo'), parar, 'acampamentos');
    d.el.classList.add('painel-acampamentos');
    aberto = d;
    // O diálogo fechado por outro caminho (a cena desmontou) também para a releitura.
    d.el.addEventListener('close', () => { if (aberto === d) parar(); });
    desenhar();
    pedir();
    relogio = setInterval(() => { if (aberto?.el.isConnected) pedir(); else parar(); }, RELEITURA_MS);
  };
  const b = botao(t('acampamentos.botao'), abrir, false, 'botao-cabecalho');
  b.title = t('acampamentos.dica');
  return {
    detalhe: destino => { foco = destino; abrir(); },
    botao: b,
    receber: (a) => {
      if (!a.resumo) return;
      ultimo = a.resumo;
      desenhar();
    },
  };
}
