import './retorta.css';
import { nomeDaSequencia } from '../combat/alquimista/sequencias';
import { retortaDe } from '../combat/alquimista/oficio';
import { alcanceDe, custoDaHabilidade, recargaRestante } from '../combat/acao';
import { comandoDaFormula, equipadas, noLimiteDeBombas, nucleosAtivos } from '../combat/alquimista/controles';
import { alquimista, comPavio, controlavel, formulaDe, idFormula, PAVIO_ALIADO_MS, type Formula, type Preparo } from '../combat/alquimista/tipos';
import { celulaOcupada, chebyshev } from '../combat/geometria';
import { tiroLivre } from '../combat/linha-de-tiro';
import { habilidadeDoAtor } from '../combat/perfil';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { DT_MS } from '../core/loop';
import { ticksDe } from '../core/tempo';
import type { Habilidade } from '../combat/habilidades';
import type { Entidade } from '../entities/entidade';
import type { MiraAlquimica } from '../render/vfx/ultimates/retorta3d';
import type { AlvoDeSuporte } from './alvo-suporte';
import { receita } from './formulas-alquimicas';
import type { EstadoBotao } from './habilidades';
import { corDaFormula, desenhoDaRetorta } from './vidraria';

const CURTO: Record<Formula,string> = {
  resina:'Resina', eter:'Éter', fulminato:'Fulminato', cristal:'Cristal', mercurio:'Mercúrio', oleo:'Óleo', enxofre:'Enxofre',
};
const EFEITO: Record<string,string> = {
  'Resina Viva':'Gruda no alvo', 'Éter Abissal':'Atrai e implode', 'Cristal de Cisão':'Espalha fragmentos',
  'Enxofre Faminto':'Persegue alvos', 'Mercúrio Elástico':'Ricocheteia', 'Óleo Glacial':'Faz deslizar', Fulminato:'Empurra ao detonar',
  'Núcleo Gravitacional':'Atrai tudo para a vítima', 'Massa Compacta':'Prende o grupo', Enxame:'Cacos perseguem o grupo',
  'Constelação':'Cria focos de atração', Bombardeio:'Explode em sequência', 'Prisma Saltador':'Cacos ricocheteiam',
  'Granizo Rasteiro':'Abre trilhas de gelo', 'Campo Minado':'Espalha minas adesivas', 'Estrela Faminta':'Persegue e arrasta',
  'Pavio Vivo':'Persegue o alvo mais quente', 'Caçador de Ecos':'Ricocheteia até a presa', Serpente:'Persegue pelo chão',
  Parasita:'Gruda e persegue', Colapso:'Puxa e explode', 'Buraco Negro Errante':'Ricocheteia e atrai',
  'Redemoinho Glacial':'Arrasta para o centro', 'Canhão de Demolição':'Onda a cada quique',
  'Rastro de Pólvora':'Incendeia a trilha', Napalm:'Gruda e incendeia', Avalanche:'Desliza e ricocheteia',
  'Borracha Viva':'Gruda e rebate', 'Verniz de Captura':'Desliza e endurece',
};
const BEBIDA: Record<string,string> = {
  'Resina Viva':'Rastro adesivo', 'Éter Abissal':'Atrai inimigos ao andar', 'Cristal de Cisão':'Libera cacos ao sofrer golpes',
  'Enxofre Faminto':'Investe em fontes de calor', 'Mercúrio Elástico':'Ricocheteia e atropela',
  'Óleo Glacial':'Desliza sobre obstáculos baixos', Fulminato:'Explode ao se deslocar',
  'Núcleo Gravitacional':'Armadura de destroços', Enxame:'Cristais perseguem inimigos',
  'Constelação':'Cristais desviam tiros', Bombardeio:'Libera bombas ao sofrer golpes', 'Prisma Saltador':'Cacos rebatem ao receber dano',
  'Granizo Rasteiro':'Deixa cristais pelo caminho', 'Campo Minado':'Espalha minas ao sofrer golpes', 'Estrela Faminta':'Investe e puxa a presa',
  'Pavio Vivo':'Investe e explode', 'Caçador de Ecos':'Rebate rumo à presa', Serpente:'Persegue deixando óleo',
  Parasita:'Gruda bombas ao investir', Colapso:'Puxa e explode ao correr', 'Buraco Negro Errante':'Ricocheteia arrastando inimigos',
  'Redemoinho Glacial':'Deixa uma trilha que puxa', 'Canhão de Demolição':'Explode a cada ricochete',
  'Rastro de Pólvora':'Deixa uma trilha explosiva', Napalm:'Passos incendiários', Avalanche:'Rebate e acelera',
  'Borracha Viva':'Carrega e arremessa uma presa', 'Verniz de Captura':'Captura ao deslizar',
};
const REACOES: Record<string,string> = {
  nucleo_gravitacional:'Núcleo Gravitacional', massa_compacta:'Massa Compacta', barril_vivo:'Barril Vivo',
  chuva_de_piche:'Chuva de Piche', estilhaco_de_retorno:'Estilhaço de Retorno', bilhares_de_vidro:'Bilhares de Vidro',
  rastro_de_caca_alquimico:'Rastro de Caça', trilha_marcada:'Trilha Marcada', orbita_de_prata:'Órbita de Prata', varredura:'Varredura',
};
const segundos = (ticks: number) => String(Math.ceil(ticks*DT_MS/1000)) + 's';

function custo(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, f: Formula) {
  const h = habilidadeDoAtor(ctx,j,idFormula(f),s.tick);
  return h ? custoDaHabilidade(ctx,j,h).custoMana : 0;
}

export function botaoDaFormula(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, f: Formula, mira?: MiraAlquimica, faltaMana = false): Partial<EstadoBotao> {
  const acao = comandoDaFormula(s,ctx,j,f);
  const restante = recargaRestante(s,j.id,idFormula(f));
  const tempo = restante ? segundos(restante) : '';
  if (acao === 'atrair' || acao === 'repelir' || acao === 'aguardar') {
    const controle = { recarga:0, semMana:false, mana:0, economia:0, maximo:false, tempo };
    if (acao === 'aguardar') return { ...controle, legenda:'Limite', dica:'Limite de bombas. Use Detonar no terceiro movimento.' };
    const puxar = acao === 'atrair';
    const dica = puxar ? 'Puxe as bombas e os inimigos grudados até você.' : 'Empurre as bombas e os inimigos grudados para longe.';
    const aviso = tempo ? 'Recarga de ' + CURTO[f] + ' · ' + tempo : 'Limite de bombas. Use Detonar para liberar espaço.';
    return { ...controle, legenda:puxar ? 'Atrair' : 'Repelir',
      icone:puxar ? 'hab_telecinese_puxao':'hab_onda_de_repulsao', dica:dica + ' ' + aviso };
  }
  if (acao === 'recarga' || acao === 'ruptura') {
    const rotulo = acao === 'ruptura' ? 'Ruptura' : tempo;
    return { legenda:rotulo, dica:CURTO[f] + ' · ' + rotulo, semMana:false };
  }
  const p = j.retorta?.preparo;
  const ligada = acao === 'lancar';
  const r = receita(p ? (ligada ? p : { a:p.a,b:f }) : { a:f });
  const legenda = ligada ? (mira?.aliado ? 'Imbuir' : 'Lançar') : p ? 'Misturar' : CURTO[f];
  const dica = ligada ? legenda : p ? 'Misturar' : 'Preparar';
  return { ligada, legenda, semMana:ligada && faltaMana, dica:dica + ' · ' + r.nome + '\n' + r.jogar + '\nBeber · Regenera vida. ' + r.beber + '\nEm aliado · ' + r.aliado };
}

export function criarPainelRetorta(ui: HTMLElement, ctx: ContextoSimulacao, suporte: AlvoDeSuporte) {
  const painel = document.createElement('div');
  painel.className = 'painel-retorta';
  painel.setAttribute('role','status');
  painel.hidden = true;
  const vidro = document.createElement('span');
  const linhas = document.createElement('div');
  const titulo = document.createElement('strong');
  const dica = document.createElement('span');
  const estado = document.createElement('small');
  const beber = document.createElement('em');
  linhas.append(titulo,dica,beber);
  painel.append(vidro,linhas,estado);
  ui.append(painel);
  let ultimo = '';
  let mira: MiraAlquimica | undefined;
  let faltaMana = false;
  const mostrar = (p: Preparo, nome: string, texto: string, fase: string, alerta = false) => {
    painel.hidden = false;
    const efeito = mira && BEBIDA[nome] ? 'Beber · Cura até 2× · ' + BEBIDA[nome] : '';
    if (beber.textContent !== efeito) beber.textContent = efeito;
    const chave = p.a + (p.b ?? '');
    if (ultimo !== chave) {
      vidro.replaceChildren(desenhoDaRetorta(p));
      painel.style.setProperty('--a',corDaFormula(p.a));
      painel.style.setProperty('--b',corDaFormula(p.b ?? p.a));
      ultimo = chave;
    }
    if (titulo.textContent !== nome) titulo.textContent = nome;
    if (dica.textContent !== texto) dica.textContent = texto;
    if (estado.textContent !== fase) estado.textContent = fase;
    painel.classList.toggle('alerta',alerta);
  };
  function proxima(s: EstadoJogo, j: Entidade, p: Preparo) {
    if (p.b) return;
    for (const id of equipadas(j)) {
      const f = id && formulaDe(id);
      if (!f || f === p.a || recargaRestante(s,j.id,id)) continue;
      const sequencia = nomeDaSequencia(p.a,f);
      if (sequencia && REACOES[sequencia]) return CURTO[f] + ' forma ' + REACOES[sequencia];
    }
    return;
  }
  const atualizar = (s: EstadoJogo, j?: Entidade) => {
    mira = undefined;
    faltaMana = false;
    if (!j || !alquimista(j) || j.morto) { painel.hidden = true; return; }
    const r = j.retorta;
    const p = r?.preparo;
    const acao = j.acao?.uso;
    const bomba = s.bombas?.find(b=>b.donoId===j.id && controlavel(b)) ?? s.bombas?.find(b=>b.donoId===j.id && !b.detonar);
    const limite = noLimiteDeBombas(s,ctx,j);
    const polo = nucleosAtivos(s,j)[0];
    const campo = polo ?? s.residuos?.find(b=>b.donoId===j.id && b.ateTick>s.tick);
    const mutacao = r?.mutacoes?.find(m=>m.ateTick>s.tick);
    if (p) {
      const nome = receita(p).nome;
      if (limite) {
        mostrar(p,nome + ' em mãos','Use Beber ou libere espaço com Detonar.','Limite de bombas');
        return;
      }
      const id = idFormula(p.a);
      const h = habilidadeDoAtor(ctx,j,id,s.tick);
      const alvo = suporte.alvoPara(id);
      const aliado = typeof alvo === 'string' ? buscarEntidade(s,alvo) : null;
      const c = aliado ? celulaOcupada(aliado) : typeof alvo === 'object' ? alvo : null;
      if (c) mira = { ...p, x:c.x,y:c.y, aliado:!!aliado, ajusteRaio:(h?.raioArea??2)-2 };
      const total = custo(s,ctx,j,p.a) + (p.b ? custo(s,ctx,j,p.b) : 0);
      faltaMana = j.mana < total;
      const fora = c && aliado && h && chebyshev(celulaOcupada(j),c)>alcanceDe(ctx,j,h,s.tick);
      const bloqueio = c && !tiroLivre(s,ctx,j,c);
      const vitima = c && s.entidades.find(e=>!e.morto && j!==e && e.x===c.x && e.y===c.y);
      const destino = aliado ? aliado.nome : (vitima?.nome ?? 'Chão');
      const contato = c && !aliado && !p.b && s.residuos?.find(o=>o.donoId===j.id && !o.b && o.ateTick>s.tick &&
        Math.hypot(o.x-c.x,o.y-c.y)<=o.raio && tiroLivre(s,ctx,o,c) && nomeDaSequencia(o.a,p.a));
      const seq = contato && nomeDaSequencia(contato.a,p.a);
      const instrucao = aliado ? 'Imbuir e prender bomba (' + String(PAVIO_ALIADO_MS / 1000) + ' s)' : seq ? 'Pode formar ' + (REACOES[seq] ?? seq) : EFEITO[nome];
      const texto = fora ? 'Aliado fora de alcance' : bloqueio ? 'Obstáculo na trajetória' : destino + ' · ' + (instrucao ?? '');
      const mana = faltaMana ? 'Falta mana' : String(total) + ' mana';
      const aviso = r.pressao + Math.round((p.b ? 30 : 18)*(retortaDe(ctx,j)==='contencao' ? 0.75 : 1)) >= 100;
      mostrar(p,nome,texto,aviso && !faltaMana ? 'Ruptura!' : mana,fora || bloqueio || faltaMana || aviso);
      return;
    }
    if (acao) {
      const verbo = acao.beber ? 'Bebendo' : acao.aliado ? 'Imbuindo' : 'Lançando';
      mostrar(acao,receita(acao).nome,verbo,acao.comando ?? '');
      return;
    }
    if (r?.reacao && s.tick-r.reacao.tick < ticksDe(1800)) {
      const nome = REACOES[r.reacao.id] ?? r.reacao.id;
      mostrar(campo ?? bomba ?? {a:'resina'},nome,EFEITO[nome] ?? 'Contato entre fórmulas','Reação');
      return;
    }
    if (bomba) {
      const alvo = bomba.presa && buscarEntidade(s,bomba.presa);
      const pousou = !bomba.vx && !bomba.vy && s.tick >= bomba.chegada;
      const modo = bomba.acionarEm ? 'Detonando' : alvo ? (bomba.transportada ? 'Com ' : 'Presa em ') + alvo.nome : bomba.fixada ? 'Fixada no cenário'
        : bomba.captura !== undefined ? 'Em órbita' : pousou ? 'No chão' : bomba.controle === 'atrair' ? 'Voltando'
        : bomba.controle === 'repelir' ? 'Repelida' : bomba.fragmento ? 'Fragmentos' : 'Em voo';
      const controle = controlavel(bomba) && (limite || equipadas(j).some(id => id && recargaRestante(s,j.id,id)));
      const combinar = !limite && !bomba.transportada && (bomba.presa || bomba.fixada) ? proxima(s,j,bomba) : undefined;
      const aderidos = bomba.aderidos?.length ?? 0;
      const grupo = aderidos > 0 ? ' +' + String(aderidos) : '';
      const ultimo = alvo && !bomba.transportada && bomba.controle;
      const instabilidade = bomba.instabilidade ? ' · Instabilidade +' + String(bomba.instabilidade * 10) + '%' : '';
      const dica = controle ? (ultimo ? (ultimo === 'atrair' ? 'Atraída' : 'Repelida') : 'Reposicione ou detone') : combinar ?? 'Use Detonar';
      const tempo = bomba.transportada ? 'Cai em ' + segundos(bomba.ateTick-s.tick)
        : comPavio(bomba) ? segundos(bomba.ateTick-s.tick) : '';
      mostrar(bomba,limite ? 'Limite de bombas' : receita(bomba).nome,bomba.acionarEm ? modo : modo + grupo + instabilidade + ' · ' + dica,tempo);
      return;
    }
    if (campo) {
      const nome = (campo.combo && REACOES[campo.combo]) || receita(campo).nome;
      const detalhe = proxima(s,j,campo) ?? (polo ? 'Atraindo até a implosão' : EFEITO[nome]);
      mostrar(campo,nome,detalhe ?? 'Campo ativo',segundos(campo.ateTick-s.tick));
      return;
    }
    if (mutacao) {
      const nome = receita(mutacao).nome;
      const dupla = r?.curas?.filter(c => c.ateTick > s.tick).length === 2;
      mostrar(mutacao,nome,(dupla ? 'Regeneração 2× · ' : 'Regeneração · ') + (BEBIDA[nome] ?? 'Mutação ativa'),segundos(mutacao.ateTick-s.tick));
      return;
    }
    const aliado = s.entidades.find(e=>!e.morto && e.retorta?.imbuida?.donoId===j.id);
    const dose = aliado?.retorta?.imbuida;
    if (aliado && dose) {
      mostrar(dose,receita(dose).nome,aliado.nome + ' · ' + String(dose.cargas) + (dose.cargas===1?' ataque imbuído':' ataques imbuídos'),segundos(dose.ateTick-s.tick));
      return;
    }
    // A introdução pulável agora fica no tutorial. Este painel só acompanha o combate.
    painel.hidden = true;
  };
  function botao(s: EstadoJogo, j: Entidade, h: Habilidade) {
    const f = formulaDe(h.id);
    return f && alquimista(j) ? botaoDaFormula(s,ctx,j,f,mira,faltaMana) : undefined;
  }
  function posicionar(pai: HTMLElement) {
    if (painel.parentElement !== pai) pai.append(painel);
  }
  return { atualizar, botao, posicionar, get mira() { return mira; } };
}
