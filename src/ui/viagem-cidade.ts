import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { t } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { duracaoDoCiclo } from '../mundo/ciclo';
import { AJUDAS_POR_PONTO, type EntradaVila } from '../mundo/reputacao';
import { PORTAL_TEMPORARIO } from '../mundo/objetos-mundo';
import type { DestinoNoMapa } from '../mundo/orientacao';
import { fragmentosNaMochila } from '../mundo/painel-acampamentos';
import { limitesDasCriaturas, territorioDoLugar, type Reino, type RegiaoDoMundo } from '../mundo/reino';
import { niveisDoPortal } from './niveis-portal';
import { distanciasDasCidades, estimativaDaRegiao, type MediaRegional } from '../mundo/viagem-cidade';
import { botao, dialogo, linhaDeAcoes, paragrafo, type Dialogo } from './mundo-dialogos';
import './viagem-cidade.css';

interface Opcoes {
  ctx: ContextoSimulacao;
  reino: Reino;
  agora: () => number;
  lugar: () => string;
  jogador: () => Entidade | undefined;
  emitir: (cmd: Comando) => void;
  enviar: (acao: AcaoDoMundo) => void;
  marcar: (destino: DestinoNoMapa) => void;
}

const numero = new Intl.NumberFormat('pt-BR',{ maximumFractionDigits:1 });

/** Abrir Cidades só consulta. Criar e gastar o portal são duas escolhas distintas. */
export function viagemCidade(o: Opcoes) {
  const { reino, ctx } = o;
  const regras = ctx.balance.mundo;
  const custo = regras.portalTemporario.fragmentosAcampamento;
  let entradas: EntradaVila[] = [];
  const dia = duracaoDoCiclo(regras.ciclo);
  const dias = (a: EntradaVila) => Math.max(0, Math.ceil((a.passeAte - o.agora()) / dia));
  const portais = (j:Entidade) => j.bolsa?.mochila.reduce((n,i)=>n + (i.itemId === PORTAL_TEMPORARIO ? i.qtd : 0),0) ?? 0;
  let janela: Dialogo | undefined;
  let guarda: Dialogo | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let medias: MediaRegional[] = [];
  let assinatura = '';
  let retorno = '';
  let pendente: { tipo:'criar' | 'abrir'; destino:string; ate:number } | undefined;
  let consulta = 0;
  function fechar() {
    clearInterval(timer);
    janela?.fechar();
    guarda?.fechar();
    guarda = janela = pendente = undefined;
  }
  function falarComGuarda(a: EntradaVila) {
    const j = o.jogador();
    if (!j?.bolsa || !vivo(j)) return;
    fechar();
    const nome = reino.regioes.find(r => r.id === a.regiao)?.vila?.nome ?? a.regiao;
    const d = dialogo('Guarda de ' + nome, fechar);
    guarda = d;
    d.el.classList.add('guarda-portao');
    timer = setInterval(() => {
      const atual = o.jogador();
      if (!d.el.isConnected || !atual || !vivo(atual)) fechar();
    }, 500);
    if (!a.ouro) {
      d.corpo.append(paragrafo(a.visita ? 'Sua visita já está liberada. Pode passar.' :
        a.passeAte ? 'Seu passe do reino está válido. Pode passar.' : 'Entrada livre. Pode passar.'));
      return;
    }
    const falta = a.ouro - j.bolsa.ouro;
    const pagar = botao('Pagar ' + String(a.ouro) + ' de ouro e entrar', () => {
      fechar();
      o.enviar({ a: 'entrarVila', regiao: a.regiao, ouro: a.ouro });
    }, falta > 0);
    d.corpo.append(paragrafo('A entrada custa ' + String(a.ouro) + ' de ouro. A visita termina quando você se afasta da cidade.'));
    if (falta > 0) d.corpo.append(paragrafo('Faltam ' + String(falta) + ' de ouro.'));
    d.corpo.append(linhaDeAcoes(pagar, botao('Voltar', fechar)));
  }
  function desenhar() {
    if (!janela) return;
    const j = o.jogador();
    if (!j?.bolsa || !vivo(j)) { fechar(); return; }
    if (pendente && Date.now() > pendente.ate) {
      pendente = undefined;
      retorno = 'Sem resposta. Confira o estoque antes de tentar de novo.';
    }
    const origem = o.lugar();
    const n = portais(j);
    const fragmentos = fragmentosNaMochila(j);
    const estado = JSON.stringify([origem,entradas,entradas.map(dias),j.bolsa.ouro,n,fragmentos,medias,pendente,retorno]);
    if (estado === assinatura) return;
    assinatura = estado;
    const distancias = distanciasDasCidades(reino,origem);
    const exterior = origem.startsWith('regiao:');
    const cidades = reino.regioes.filter(r=>r.vila).sort((a,b)=>(distancias.get(a.id) ?? Infinity)-(distancias.get(b.id) ?? Infinity));
    const foco = document.activeElement instanceof HTMLButtonElement ? document.activeElement.dataset.viagem : undefined;
    const estoque = paragrafo('Portais na mochila · ' + String(n) + '     |     Fragmentos · ' + String(fragmentos) + '/' + String(custo),'estoque-viagem');
    const aviso = paragrafo(retorno,'aviso-viagem');
    aviso.setAttribute('role','status');
    const corpo = janela.corpo;
    corpo.replaceChildren(estoque,aviso);
    const regra = regras.entradaVilas;
    corpo.append(paragrafo('Cada missão entregue para a região reduz a entrada em ' + String(regra.descontoPorMissao) +
      ' de ouro. Ajudar um NPC a vencer um inimigo rende ' + numero.format(1 / AJUDAS_POR_PONTO) + ' de reputação na vila mais próxima. Matar um NPC em área de PvP livre custa 1 ponto na vila mais próxima. Pegue patrulhas na Vila do Centro. Para entrar, fale com um dos guardas do portão. O transporte é cobrado à parte.', 'regiao-cidade'));
    if (!exterior) corpo.append(paragrafo('A distância parte da saída. Volte ao exterior para abrir um portal.'));
    const podeCriar = fragmentos >= custo;
    const faltam = custo - fragmentos;
    const criar = botao(podeCriar ? 'Criar 1 portal por ' + String(custo) + ' fragmentos' :
      faltam === 1 ? 'Falta 1 fragmento para criar' : 'Faltam ' + String(faltam) + ' fragmentos para criar',() => {
      if (pendente) return;
      pendente = { tipo:'criar',destino:'',ate:Date.now()+10000 };
      retorno = 'Preparando o portal…';
      desenhar();
      o.emitir({ t:'criarPortais', qtd:1 });
    },!podeCriar || !!pendente);
    criar.dataset.viagem = 'criar';
    corpo.append(criar);
    for (const r of cidades) {
      const vila = r.vila;
      if (!vila) continue;
      const local = 'regiao:' + r.id;
      const card = document.createElement('article');
      card.className = 'destino-cidade';
      card.dataset.cidade = r.id;
      const titulo = document.createElement('h3');
      titulo.textContent = vila.nome;
      const distancia = distancias.get(r.id);
      const mesmaRegiao = exterior ? '0 regiões de distância · Você já está nesta região' : '0 regiões de distância a partir da saída';
      const trecho = distancia === undefined ? 'Sem rota a pé' : distancia === 0 ? mesmaRegiao
        : distancia === 1 ? '1 região de distância' : String(distancia) + ' regiões de distância';
      const media = medias.find(m=>m.regiao === r.id);
      const nome = territorioDoLugar(reino,r.id).nome + (r.nome === vila.nome ? '' : ' · ' + r.nome);
      const nivel = niveisDoPortal(limitesDasCriaturas(reino, r)) + ' · Média ' + numero.format(media?.nivel ?? estimativaDaRegiao(r)) +
        (media ? ' (' + String(media.quantidade) + (media.quantidade === 1 ? ' inimigo)' : ' inimigos)') : ' (estimativa pelas faixas da região)');
      const marcar = botao('Marcar no mapa',()=>{
        fechar();
        o.marcar({ lugar:local, nome:vila.nome, ponto:{ x:vila.x, y:vila.y } });
      });
      marcar.dataset.viagem = 'marcar-' + r.id;
      const abrir = botao('Abrir portal para ' + vila.nome,()=>{ usar(r); },!!pendente || !exterior || !n);
      abrir.dataset.viagem = 'abrir-' + r.id;
      card.append(titulo,paragrafo(nome,'regiao-cidade'),paragrafo(trecho,'distancia-cidade'),paragrafo(nivel,'nivel-cidade'),linhaDeAcoes(marcar,abrir));
      const a = entradas.find(a => a.regiao === r.id);
      if (a) {
        const preco = a.ouro ? 'Entrada · ' + String(a.ouro) + ' de ouro' : a.visita ? 'Visita liberada' : 'Entrada livre';
        const motivo = a.passeAte ? ' · Passe do reino · ' + String(dias(a)) + ' dia(s) de jogo restantes' : '';
        const progresso = r.id === reino.inicio ? 'Sempre aberta' : 'Missões entregues · ' + String(a.missoes) +
          (a.ajudas ? ' · Ajudas a NPCs · ' + String(a.ajudas) : '') +
          (a.penalidades ? ' · Penalidades por NPCs · −' + String(a.penalidades) : '') +
          (a.penalidades || a.ajudas ? ' · Reputação · ' + numero.format(a.missoes - a.penalidades + (a.ajudas ?? 0) / AJUDAS_POR_PONTO) : '');
        titulo.after(paragrafo(preco + motivo, 'entrada-cidade'), paragrafo(progresso, 'regiao-cidade'));
      }
      corpo.append(card);
    }
    corpo.append(paragrafo('Abrir consome 1 portal e substitui o anterior. Interaja com a passagem em até ' + String(regras.portalTemporario.duracaoS) + ' s para atravessar.','regiao-cidade'));
    if (foco) corpo.querySelector<HTMLButtonElement>('[data-viagem="' + CSS.escape(foco) + '"]')?.focus({ preventScroll:true });
  }
  function usar(r: RegiaoDoMundo) {
    const j = o.jogador();
    if (!j || !r.vila || pendente || !o.lugar().startsWith('regiao:') || portais(j) < 1) { desenhar(); return; }
    const destino = 'regiao:' + r.id;
    pendente = { tipo:'abrir', destino, ate:Date.now()+10000 };
    retorno = 'Abrindo portal para ' + r.vila.nome + '…';
    desenhar();
    // A ação recebe o ponto local. A sala converte para o atlas e escolhe a célula livre.
    o.enviar({ a:'portal', lugar:destino, x:r.vila.x, y:r.vila.y });
  }
  function consultar() {
    consulta = Date.now();
    o.enviar({ a:'niveisCidades' });
  }
  return {
    abrir() {
      if (janela || guarda) return;
      assinatura = retorno = '';
      medias = [];
      janela = dialogo('Cidades e reputação',fechar);
      janela.el.classList.add('viagem-cidade');
      timer = setInterval(()=>{
        if (!janela?.el.isConnected) { fechar(); return; }
        if (Date.now() - consulta >= 15000) consultar();
        desenhar();
      },500);
      desenhar();
      consultar();
    },
    receber(a: AvisoDoMundo) {
      if (a.tipo === 'guarda') { falarComGuarda(a.entrada); return; }
      if (a.tipo === 'acessoVilas') {
        const comprou = a.entradas.some(x => x.visita && entradas.some(y => y.regiao === x.regiao && y.ouro > 0));
        entradas = a.entradas;
        ctx.modo.vilasFechadas = entradas.filter(x => x.ouro > 0).map(x => x.regiao);
        ctx.modo.vilasAbertas = entradas.filter(x => !x.ouro).map(x => x.regiao);
        if (comprou) fechar();
        else desenhar();
        return;
      }
      if (!janela) return;
      if (a.tipo === 'niveisCidades') { medias = a.medias; desenhar(); }
      if (pendente?.tipo !== 'abrir') return;
      if (a.tipo === 'portalAberto' && a.destino === pendente.destino) fechar();
      else if (a.tipo === 'recusa') { pendente = undefined; retorno = 'O portal não abriu. Confira a região e a mochila.'; desenhar(); }
    },
    evento(ev: EventoSimulacao) {
      if (pendente?.tipo !== 'criar' || (ev.t !== 'portaisCriados' && ev.t !== 'itemRecusado') || ev.id !== o.jogador()?.id) return;
      pendente = undefined;
      retorno = ev.t === 'portaisCriados' ? 'Portal criado. Escolha a cidade para abrir a passagem.' : t(`item.${ev.motivo}` as const);
      desenhar();
    },
    fechar,
  };
}
