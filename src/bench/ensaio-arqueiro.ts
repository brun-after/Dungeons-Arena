// O ensaio do Arqueiro no Mundo local (26/12/2026, D-251), para ver a mira, os tiros, o espelho e as armas na luz do jogo:
//   ?bench=mundo&classe=arqueiro&tiro=olho_de_aguia[,flecha_explosiva]   solta as skills em sequência em três bonecos
//   `&segura=1` puxa a corda até o fim antes de soltar; `&segura=2` nunca solta (a linha de mira parada)
//   `&espelho=1` deixa a Linha do Espelho de pé entre ele e os bonecos (`&giro=90` a vira, em graus; `&giro=todos` a
//   ergue de novo em cada um dos oito rumos, com o boneco do lado certo)
//   `&armas=espada,lanca,cajado,tomo`   um Arqueiro com cada arma, atirando num boneco
//   uma ultimate em `tiro` sai pela tecla dela, com o círculo
//   `&congela=N` para a simulação N tiques depois de cada começo de ciclo (o desenho segue vivo)

import { estenderEspelho } from '../combat/linha-do-espelho';
import type { ComandoDoTick } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { criarInimigo, criarJogador } from '../entities/fabrica';
import { passavel } from '../world/fase';

/** O tamanho do ciclo de cada skill e quanto a corda fica puxada, em tiques. */
/** Quantos tiques a Linha do Espelho fica em cada rumo, no `giro=todos`. */
const VOLTA = 180;
const CICLO = 150, CICLO_ULTIMATE = 420, PUXADA = 62, LONGE = 4;

export interface EnsaioDoArqueiro {
  comandos: () => ComandoDoTick[];
  /** A simulação está parada neste ponto (só o desenho anda)? */
  parado: () => boolean;
}

export function ensaioDoArqueiro(estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, jogador: Entidade, params: URLSearchParams): EnsaioDoArqueiro | null {
  const lista = (nome: string) => (params.get(nome) ?? '').split(',').filter(Boolean);
  const classe = conteudo.classes.get('arqueiro'), boneco = conteudo.presets.get('boneco');
  const tiros = lista('tiro').filter((id) => conteudo.definicoes.has(id)), armas = lista('armas'), espelho = params.get('espelho') === '1';
  if (!classe || !boneco || jogador.classeId !== 'arqueiro' || (!tiros.length && !armas.length && !espelho)) return null;
  const lugares: { m: Entidade; x: number; y: number }[] = [];
  const alvoEm = (id: string, x: number, y: number): Entidade | null => {
    if (!passavel(ctx.fase, x, y)) return null;
    const m = criarInimigo(boneco, id, x, y, ctx.balance, { nivel: 3 });
    m.controlador = 'remoto';
    m.hpMax = m.hp = 1_000_000;
    estado.entidades.push(m);
    lugares.push({ m, x, y });
    return m;
  };
  jogador.hpMax = jogador.hp = 5000;
  // De lado na tela (a câmera olha a diagonal): o tiro corre da esquerda para a direita.
  const passo = 4;
  const alvos = [[passo, -passo], [passo + 1, -passo], [passo, -passo - 1]].map(([dx = 0, dy = 0], i) => alvoEm(`alvo-${i}`, jogador.x + dx, jogador.y + dy));
  for (const id of tiros) if (!jogador.habilidades.includes(id)) jogador.habilidades.push(id);
  const ciclo = tiros.some((id) => conteudo.ultimates.has(id)) ? CICLO_ULTIMATE : CICLO;
  const atiradores: [Entidade, Entidade][] = [];
  for (const [i, arma] of armas.entries()) {
    const basico = conteudo.armas.armas.get(arma)?.basico;
    // Em filas de lado, uma embaixo da outra na tela.
    const fila = 2 + 2 * i, x = jogador.x + fila - 2, y = jogador.y + fila + 2;
    if (!basico || !passavel(ctx.fase, x, y)) continue;
    const e = criarJogador(classe, `ensaio-arma-${arma}`, x, y, ctx.balance), alvo = alvoEm(`alvo-${arma}`, x + LONGE, y - LONGE);
    e.controlador = 'remoto';
    e.grupo = jogador.grupo = 'ensaio';
    e.bolsa = null;
    e.ataqueBasico = conteudo.armas.arremesso.porGolpe.get(basico) ?? basico;
    e.aparencia = { arma, secundaria: null, cabeca: null, corpo: null, capa: null, formaArma: null, elementoArma: null, formaMaxima: null };
    estado.entidades.push(e);
    if (alvo) atiradores.push([e, alvo]);
  }
  const todos = params.get('giro') === 'todos', graus = todos ? 0 : Number(params.get('giro') ?? 0);
  const segura = Number(params.get('segura') ?? 0), congela = Number(params.get('congela') ?? 0), inicio = estado.tick;
  const manter = () => {
    for (const { m, x, y } of lugares) Object.assign(m, { x, y, px: x, py: y, hp: m.hpMax });
    jogador.mana = jogador.manaMax;
    if (!espelho) return;
    const t = estado.tick - inicio, volta = Math.floor(t / VOLTA), giro = ((graus + (todos ? 45 * volta : 0) - 45) * Math.PI) / 180;
    const linha = estenderEspelho(ctx, jogador, { dx: Math.cos(giro), dy: Math.sin(giro) }, ctx.balance.movimentoClasse.espelho.distancia, estado.tick, 5000);
    const antes = jogador.movimentoClasse ?? { ativo: 'linha_do_espelho', cargas: {} };
    const desdeTick = todos ? inicio + volta * VOLTA : inicio;
    jogador.movimentoClasse = { ...antes, linha: { ...linha, desdeTick, ateTick: todos ? desdeTick + VOLTA : linha.ateTick } };
    if (todos && lugares[0]) Object.assign(lugares[0], { x: jogador.px + Math.cos(giro) * passo, y: jogador.py + Math.sin(giro) * passo });
  };
  return {
    parado: () => congela > 0 && estado.tick - inicio >= congela,
    comandos: () => {
      manter();
      const t = estado.tick - inicio, k = t % ciclo, id = tiros[Math.floor(t / ciclo) % tiros.length], alvo = alvos[0], par = id ? conteudo.ultimates.get(id)?.par : null;
      const saida: ComandoDoTick[] = [];
      const manda = (cmd: ComandoDoTick['cmd'], quem = jogador) => saida.push({ tick: estado.tick, entidadeId: quem.id, cmd });
      if (par && alvo) {
        // A ultimate sai pela tecla dela, com o par na barra e o medidor cheio: é o que abre o círculo.
        if (k === 1 && jogador.bolsa) {
          estado.recargas = {};
          jogador.bolsa.barra.splice(0, 2, ...par);
          jogador.cargaUltimate = ctx.balance.ultimate.max;
          manda({ t: 'usarUltimate', alvo: alvo.id });
        }
      } else if (id && alvo) {
        if (k === 1) {
          estado.recargas = {};
          manda({ t: 'selecionarAlvo', alvo: alvo.id });
          manda({ t: 'usarHabilidade', id, alvo: alvo.id, ...(segura && { pressao: 'iniciar' as const }) });
        } else if (segura === 1 && k === PUXADA) manda({ t: 'usarHabilidade', id, pressao: 'soltar' });
        else if (segura !== 2 && k > PUXADA + 12 && k % 6 === 0) manda({ t: 'ataqueBasico', alvo: alvo.id });
      } else if (alvo && espelho && t % 6 === 5) manda({ t: 'ataqueBasico', alvo: alvo.id });
      if (t % 6 === 5) for (const [e, a] of atiradores) manda({ t: 'ataqueBasico', alvo: a.id }, e);
      return saida;
    },
  };
}
