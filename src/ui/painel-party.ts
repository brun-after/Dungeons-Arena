// 16/12/2026. Party na Jornada. Atualiza as fichas sem apagar a seleção ou roubar o foco de quem digita.
import { t } from '../i18n';
import { faixaDeJogo } from './aviso';
import type { AvisoDoMundo, MembroVisto } from '../mundo/avisos';
import { isolado, lerDesafio, MODALIDADES, timeDe, type Modalidade, type PlacarDesafio } from '../mundo/desafio';
import { lerLugar } from '../mundo/lugares';
import { direcaoGeografica, rumoNaTela } from '../mundo/orientacao';
import { icone } from './icones';
import type { OpcoesAcampamentosELoot } from './mundo-acampamentos-loot';
import { botao, campoNumero, dialogo, entradaDaParty, linhaDeAcoes, paragrafo, subtitulo, type Dialogo } from './mundo-dialogos';
import { tempoCurto } from './painel-acampamentos';
import './painel-party.css';

type Grupo = Extract<AvisoDoMundo, { tipo: 'grupo' }>;
type Aviso = Extract<AvisoDoMundo, { tipo: 'desafio' | 'erroDesafio' | 'grupo' }>;
const bloco = (classe: string) => Object.assign(document.createElement('div'), { className: classe });
const texto = (valor: string) => Object.assign(document.createElement('span'), { textContent: valor });
const acao = (rotulo: string, fazer: () => void) => botao(rotulo, fazer, false, 'botao-cabecalho');
const titulo = (modo: Modalidade) => t(`party.modo.${modo}`);
const equipe = (time: string) => t('party.time', { time });

function selecionar(nome: string, itens: readonly string[], rotulo: (id: string) => string) {
  const seletor = document.createElement('select');
  seletor.setAttribute('aria-label', nome);
  for (const id of itens) seletor.add(new Option(rotulo(id), id));
  return seletor;
}

export function criarPainelParty(o: OpcoesAcampamentosELoot) {
  const b = o.ctx.balance.mundo.desafios;
  const id = () => o.euAgora()?.id;
  let grupo: Grupo = { tipo: 'grupo', id: null, membros: [] };
  let atual: PlacarDesafio | null = null;
  let ultimo = '';
  let janela: Dialogo | null = null;
  let relogio: ReturnType<typeof setInterval> | null = null;
  let sumir: ReturnType<typeof setTimeout> | null = null;
  let modo: Modalidade = 'abates';
  const escolhas = new Map<string, string>();
  const faixa = bloco('party-placar');
  const fichas = bloco('party-fichas'), detalhe = bloco('party-detalhe'), aviso = bloco('party-aviso');
  aviso.setAttribute('role', 'status');
  const consultar = () => { o.enviar({ a: 'grupo', op: 'consultar' }); };
  const criatura = (preset: string) => o.ctx.conteudo.presets.get(preset)?.nome ?? preset;
  const lugar = (m: MembroVisto) => {
    const l = m.lugar && lerLugar(o.reino, m.lugar);
    if (!l) return t('mundo.grupo.foraDoJogo');
    return l.tipo === 'regiao' ? l.regiao.nome : l.tipo === 'masmorra' ? l.masmorra.nome : l.tipo === 'covil' ? l.covil.nome : o.reino.nome;
  };
  const explicacao = (m: Modalidade) => t(`party.explicar.${m}`, { dist: b.distanciaBaus, n: b.distanciaPvp,
    s: b.defesaS, escudo: b.escudoS, raio: m === 'baus' ? b.revelarBau : b.renovarRaio });
  const permitido = (m: MembroVisto) => !!m.atual?.id && m.atual.hp > 0 && m.lugar?.startsWith('regiao:') && m.lugar === o.lugarAgora();

  function membros() {
    const linhas = grupo.membros.map(m => {
      const a = m.atual, chave = a?.id, eu = m.eu ?? (!!chave && chave === id());
      const linha = bloco('party-membro');
      const nome = bloco('party-nome');
      const jogador = texto(m.nome);
      if (m.lider) jogador.prepend(icone('coroa'), ' ');
      nome.append(jogador, texto(t('party.nivel', { n: m.nivel })));
      const pos = a ? ` · ${a.x}, ${a.y}` : '';
      const ficha = bloco('party-ficha');
      ficha.append(nome, texto(lugar(m) + pos));
      if (a) {
        const vida = bloco('party-vida');
        const barra = document.createElement('progress');
        barra.max = a.hpMax;
        barra.value = a.hp;
        const hp = t('party.vida', { hp: Math.ceil(a.hp), max: a.hpMax });
        barra.setAttribute('aria-label', hp);
        vida.append(barra, texto(hp));
        ficha.append(vida);
      }
      linha.append(ficha);
      if (!atual && !eu && m.personagemId && m.lugar && a && a.hp > 0) {
        const viajar = botao('Ir até ou convocar', () => { o.abrirAliado(m, fechar); }, false, 'botao-cabecalho');
        viajar.setAttribute('aria-label', 'Ir até ou convocar ' + m.nome);
        viajar.addEventListener('click', ev => { ev.stopPropagation(); });
        ficha.append(viajar);
      }
      if (eu) linha.append(texto(modo === 'times' && !atual ? equipe('A') : t('party.eu')));
      else if (!atual && chave && permitido(m)) {
        if (modo === 'times') {
          const time = selecionar(t('party.equipe', { nome: m.nome }), ['', 'A', 'B'], x => x ? equipe(x) : '—');
          time.value = escolhas.get(chave) ?? '';
          time.onchange = () => { if (time.value) escolhas.set(chave, time.value); else escolhas.delete(chave); };
          linha.append(time);
        } else {
          const marcar = document.createElement('input');
          marcar.type = modo === 'duelo' ? 'radio' : 'checkbox';
          marcar.name = 'desafiado';
          marcar.checked = escolhas.has(chave);
          marcar.setAttribute('aria-label', m.nome);
          marcar.onchange = () => {
            if (modo === 'duelo') escolhas.clear();
            if (marcar.checked) escolhas.set(chave, 'A'); else escolhas.delete(chave);
          };
          linha.onclick = ev => { if (ev.target !== marcar) marcar.click(); };
          linha.classList.add('selecionavel');
          linha.append(marcar);
        }
      } else if (!atual) {
        if (chave) escolhas.delete(chave);
        linha.append(texto(t('party.fora')));
      }
      return linha;
    });
    // Preserva o controle nativo, inclusive uma lista de times aberta no celular.
    if (linhas.length === fichas.children.length && linhas.every((_, i) =>
      fichas.children[i]?.getAttribute('data-chave') === chaveLinha(i))) {
      linhas.forEach((l, i) => { if (l.firstChild) fichas.children[i]?.firstChild?.replaceWith(l.firstChild); });
    } else {
      linhas.forEach((l, i) => { l.dataset.chave = chaveLinha(i); });
      fichas.replaceChildren(...linhas);
    }
  }

  function chaveLinha(i: number) {
    const m = grupo.membros[i];
    return m ? [m.nome, m.atual?.id, permitido(m), modo, !!atual].join('/') : '';
  }

  function configurar() {
    detalhe.replaceChildren(paragrafo(explicacao(modo)), paragrafo(t(modo === 'abates' || modo === 'tempo' ? 'party.publico' : 'party.privado')));
    const campos = bloco('party-campos');
    const abates = campoNumero(t('party.meta'), 10, 1, b.abatesMax);
    const tempo = campoNumero(t('party.tempo'), 120, b.tempoMinS, b.tempoMaxS);
    const meta = campoNumero(t('party.baus'), 3, 1, b.bausMax);
    const total = campoNumero(t('party.total'), 6, 1, b.bausMax);
    const alvo = selecionar(t('party.alvo'), b.caca, criatura);
    if (modo === 'abates') campos.append(abates.el);
    if (modo === 'tempo') campos.append(tempo.el);
    if (modo === 'baus') campos.append(meta.el, total.el);
    if (modo === 'caca') campos.append(texto(t('party.alvo')), alvo);
    detalhe.append(campos, botao(t('party.desafiar'), () => {
      const convidados = grupo.membros.flatMap(m => m.atual?.id && permitido(m) && escolhas.has(m.atual.id) ? [m.atual.id] : []);
      const regras = modo === 'abates' ? { modo, meta: abates.valor() } : modo === 'tempo' ? { modo, segundos: tempo.valor() }
        : modo === 'baus' ? { modo, meta: meta.valor(), total: total.valor() } : modo === 'caca' ? { modo, preset: alvo.value }
        : modo === 'times' ? { modo, timeB: convidados.filter(x => escolhas.get(x) === 'B') } : { modo };
      const pedido = lerDesafio({ op: 'convidar', convidados, regras });
      if (!pedido || [...campos.querySelectorAll('input')].some(i => !i.value || !i.reportValidity())) {
        aviso.textContent = t('party.invalido');
        return;
      }
      aviso.textContent = '';
      o.enviar(pedido);
    }));
  }

  function resumo(p: PlacarDesafio) {
    const r = p.regras;
    const objetivo = r.modo === 'abates' ? t('party.objetivo.abates', { n: r.meta }) : r.modo === 'tempo' ? t('party.objetivo.tempo', { n: r.segundos })
      : r.modo === 'baus' ? t('party.objetivo.baus', { n: r.meta, total: r.total }) : r.modo === 'caca' ? criatura(r.preset) : '';
    return [titulo(r.modo), objetivo, p.regiao].filter(Boolean).join(' · ');
  }

  function placar(p: PlacarDesafio, painel: HTMLElement, completo: boolean) {
    const eu = p.membros.find(m => m.id === id()), autor = p.membros[0];
    const convite = p.fase === 'convite';
    // A contagem muda a cada segundo. Manter os botões montados preserva o toque e o foco.
    const chave = [p.id, p.fase, eu?.aceitou, p.defesa?.perto].join('/');
    let dados = painel.querySelector<HTMLElement>('.party-resumo');
    if (!dados || dados.dataset.chave !== chave) {
      dados = bloco('party-resumo');
      dados.dataset.chave = chave;
      const responder = (op: 'sair' | 'aceitar' | 'renovar') => { o.enviar({ a: 'desafio', id: p.id, op }); };
      const acoes = linhaDeAcoes();
      if (p.defesa && p.regras.modo === 'acampamento') {
        const perto = p.defesa.perto;
        acoes.append(botao(t(perto ? 'party.renovar' : 'party.renovarPerto'), () => { responder('renovar'); }, !perto, 'botao-cabecalho'));
      }
      if (convite && !eu?.aceitou) acoes.append(acao(t('party.aceitar'), () => { responder('aceitar'); }));
      acoes.append(acao(t(convite ? eu?.aceitou ? 'party.cancelar' : 'party.recusar' : 'party.encerrar'), () => { responder('sair'); }));
      painel.replaceChildren(dados, acoes);
    }
    const nome = resumo(p) + (p.segundos !== undefined ? ' · ' + tempoCurto(p.segundos * 1000) : '');
    dados.replaceChildren(subtitulo(nome));
    if (convite) {
      dados.append(texto(eu?.aceitou ? t('party.aguardando') : t('party.convite', { nome: autor?.nome ?? '' })));
      if (completo) dados.append(paragrafo(explicacao(p.regras.modo)), paragrafo(t(isolado(p.regras) ? 'party.privado' : 'party.publico')));
    }
    const pontos = bloco('party-pontos');
    for (const m of p.membros) {
      const time = timeDe(p.regras, m.id, autor?.id ?? '');
      const valor = convite ? t(m.aceitou ? 'party.confirmado' : 'party.pendente') :
        !m.vivo ? t('party.eliminado') : time ? t('party.emJogo') : String(m.pontos);
      const item = texto([time, m.nome, valor].filter(Boolean).join(' '));
      item.dataset.time = time;
      if (m === eu) item.className = 'eu';
      pontos.append(item);
    }
    dados.append(pontos);
    if (p.pista) {
      const { dx, dy } = p.pista;
      const origem = { x: 0, y: 0 }, destino = { x: dx, y: dy };
      const n = Math.round(Math.hypot(dx, dy));
      const pista = texto(n ? t('party.pista', { direcao: direcaoGeografica(origem, destino), n }) : t('party.aqui'));
      if (n) {
        const seta = icone('seta_direita');
        seta.style.transform = `rotate(${rumoNaTela(origem, destino)}rad)`;
        pista.prepend(seta, ' ');
      }
      dados.append(pista);
    }
    const a = p.defesa;
    if (a) {
      const estado = p.regras.modo === 'npc' ? t(a.movel ? 'party.movel' : 'party.parado') : t('party.escudo', { s: a.escudoS });
      dados.append(texto([t('party.onda', { n: a.onda }), t('party.vida', { hp: Math.ceil(a.hp), max: a.max }), estado].join(' · ')));
    }
  }

  function montar() {
    const corpo = janela?.corpo;
    if (!corpo) return;
    corpo.replaceChildren();
    if (atual) { placar(atual, detalhe, true); corpo.append(detalhe); }
    if (!atual && !grupo.id) corpo.append(paragrafo(t('party.vazia')));
    if (o.abrirAmigos && !atual && (!grupo.id || grupo.membros.some(m => m.eu && m.lider))) {
      corpo.append(acao(t('social.chamarAmigos'), () => { fechar(); o.abrirAmigos?.(); }));
    }
    if (!grupo.id) {
      corpo.append(subtitulo('Criar ou entrar por código'), botao(t('mundo.grupo.criarCodigo'), () => { o.enviar({ a: 'grupo', op: 'criar_codigo' }); }),
        linhaDeAcoes(...entradaDaParty(codigo => { o.enviar({ a: 'grupo', op: 'entrar_codigo', codigo }); }, 'botao-cabecalho')));
    } else {
      corpo.append(subtitulo(t('party.membros', { n: grupo.membros.length, max: o.ctx.balance.mundo.grupo.max })));
      if (grupo.nome) corpo.append(subtitulo(grupo.nome));
      if (grupo.membros.some(m => m.eu && m.lider)) {
        const nome = document.createElement('input');
        nome.setAttribute('aria-label', 'Nome da party');
        nome.maxLength = 28;
        nome.required = true;
        nome.pattern = '[\\p{L}\\p{N}][\\p{L}\\p{N} \\-]{2,27}';
        nome.title = 'Use de 3 a 28 letras, números, espaços ou hífens.';
        nome.value = grupo.nome ?? '';
        corpo.append(linhaDeAcoes(nome, acao('Renomear party', () => {
          if (nome.reportValidity()) o.enviar({ a: 'grupo', op: 'nomear', nome: nome.value.trim() });
        })));
      }
      if (grupo.codigo) corpo.append(texto(t('mundo.grupo.codigo', { codigo: grupo.codigo })));
      membros();
      corpo.append(fichas);
      if (!atual) corpo.append(acao('Sair da party', () => { o.enviar({ a: 'grupo', op: 'sair' }); }));
      if (!atual && grupo.membros.length < 2) corpo.append(paragrafo(t('party.solo')));
      else if (!atual) {
        const modos = bloco('party-modos');
        for (const m of MODALIDADES) {
          const btn = acao(titulo(m), () => {
            if (m === modo) return;
            if (modo === 'times' || m === 'times' || m === 'duelo') escolhas.clear();
            modo = m;
            aviso.textContent = '';
            for (const x of modos.children) x.setAttribute('aria-pressed', String(x === btn));
            membros();
            configurar();
          });
          btn.setAttribute('aria-pressed', String(m === modo));
          modos.append(btn);
        }
        configurar();
        corpo.append(subtitulo(t('party.novo')), paragrafo(t('party.regras')), modos, detalhe);
      }
    }
    corpo.append(aviso);
    if (ultimo && !atual) {
      const anteriores = document.createElement('details');
      anteriores.className = 'detalhes-missao';
      anteriores.append(Object.assign(document.createElement('summary'),{ textContent: t('party.anterior') }),paragrafo(ultimo));
      corpo.append(anteriores);
    }
  }

  function fechar() {
    if (relogio) clearInterval(relogio);
    relogio = null;
    janela?.fechar();
    janela = null;
  }

  const abrir = () => {
    if (janela) return;
    janela = dialogo(t('party.titulo'), fechar, 'party');
    janela.el.classList.add('painel-party');
    aviso.textContent = '';
    montar();
    consultar();
    relogio = setInterval(consultar, 1000);
  };

  function receber(a: Aviso) {
    if (a.tipo === 'grupo') {
      const mudou = grupo.id !== a.id || grupo.nome !== a.nome || grupo.codigo !== a.codigo || grupo.membros.length !== a.membros.length;
      grupo = a;
      if (mudou) aviso.textContent = '';
      if (janela) { if (mudou) montar(); else membros(); }
      return;
    }
    if (a.tipo === 'erroDesafio') {
      aviso.textContent = t(`party.erro.${a.motivo}`, { n: b.distanciaPvp });
      if (!janela && atual) faixa.append(aviso);
      return;
    }
    if (sumir) clearTimeout(sumir);
    const p = a.placar, mudou = atual?.fase !== p.fase;
    atual = p.fase === 'fim' ? null : p;
    if (!faixa.isConnected) faixaDeJogo(o.camada.querySelector<HTMLElement>('.camada-ui') ?? o.camada).append(faixa);
    if (p.fim) {
      const nomes = p.membros.filter(m => p.vencedores.includes(m.id)).map(m => m.nome).join(', ');
      ultimo = [resumo(p), t(`party.fim.${p.fim}`, { nomes }), p.membros.map(m => m.nome + ' ' + String(m.pontos)).join(' · ')].join(' — ');
      faixa.replaceChildren(texto(ultimo));
      sumir = setTimeout(() => { faixa.remove(); }, 7000);
      escolhas.clear();
    } else {
      placar(p, faixa, false);
      if (mudou && p.fase === 'jogando') fechar();
    }
    if (mudou) montar();
    else if (janela && atual) placar(atual, detalhe, true);
  }

  return { botao: acao(t('party.titulo'), abrir), receber,
    recusa: (msg: string) => { if (janela) aviso.textContent = msg; },
    jogando: () => atual?.fase === 'jogando',
    privado: () => atual?.fase === 'jogando' && isolado(atual.regras),
    destruir: () => { fechar(); if (sumir) clearTimeout(sumir); faixa.remove(); } };
}
