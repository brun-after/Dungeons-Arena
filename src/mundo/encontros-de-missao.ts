import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo, type ObjetoNoMundo } from '../core/estado';
import { criarRng, escolher, hashTexto, inteiro } from '../core/rng';
import { criarInimigo } from '../entities/fabrica';
import { vivo, type Entidade } from '../entities/entidade';
import { colocarEm } from '../coop/sala-campanha';
import { caminho } from '../world/navegacao';
import { novoObjeto } from '../world/objeto-novo';
import { pararMovimento, planejarIrPara } from '../world/movimento';
import { idDoInimigo } from '../world/populacao';
import type { PapelDeEncontro } from './gerar-missoes';
import type { RegiaoDoMundo } from './reino';
import type { Lugar } from './lugares';
import type { AvisoDoMundo } from './avisos';
import type { Balcao } from './balcao';

const JANELA = 15 * 60_000;
const distancia = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

interface Encontro {
  papel: PapelDeEncontro;
  nome: string;
  fala: string;
  regiao: RegiaoDoMundo;
  objeto: ObjetoNoMundo;
  ator?: Entidade;
  ate: number;
  limite: number;
  janela: number;
  inscritos: Set<string>;
}
const falas = {
  viajante: 'Cubra meu flanco um instante. Tenho trabalho para quem sabe se defender.',
  refugiado: 'Por favor, aqui! Ouvi passos atrás de mim. Não consigo atravessar sozinho.',
  emissario: 'Você também ouviu a fenda. Aproxime-se enquanto minha luz ainda alcança este lugar.',
  pacto: 'Guarde a lâmina. Aceite meu pedido e deixarei a passagem aberta. Se preferir lutar, ataque.',
};

/** Um encontro por região e janela na sala. Todos veem o mesmo ator e disputam as mesmas vagas. */
export class EncontrosDeMissao {
  private readonly ativos = new Map<string, Encontro>();
  private readonly tentativas = new Map<string, number>();
  private readonly origens = new Map<string, { x: number; y: number }>();
  private proposPacto = false;
  pactuado = false;

  atualizar(estado: EstadoJogo, ctx: ContextoSimulacao, lugar: Lugar, semente: string, agora: number,
    jogadores: readonly Entidade[], regiaoDe: (e: { x: number; y: number }) => RegiaoDoMundo | null, anunciar?: (aviso: AvisoDoMundo) => void): void {
    const janela = Math.floor(agora / JANELA);
    if (estado.tick % 90 === 0 && jogadores.length) this.moverAndarilhos(estado, ctx, jogadores);
    for (const [id, e] of this.ativos) {
      if (agora >= e.ate || e.ator && (!vivo(e.ator) || !buscarEntidade(estado, e.ator.id))) {
        this.retirar(estado, id, e);
        continue;
      }
      if (!e.ator) continue;
      e.objeto.x = e.ator.x; e.objeto.y = e.ator.y;
      // O objeto que abre o quadro acompanha o ator a cada 15 ticks. Pare a rota antes
      // de entrar no alcance de conversa, inclusive se outro jogador já estiver lendo.
      const perto = jogadores.some(j => distancia(j, e.objeto) <= Math.max(3, ctx.balance.economia.alcanceInteracao));
      if (e.papel === 'viajante') e.ator.emDialogo = perto;
      if (perto && (e.papel === 'viajante' || e.papel === 'refugiado')) {
        pararMovimento(e.ator);
      } else if (e.papel === 'refugiado') {
        const perigo = estado.entidades.find(m => m.equipe === 'inimigos' && vivo(m) && distancia(m, e.objeto) <= 8);
        if (perigo) {
          const dx = Math.sign(e.ator.x - perigo.x), dy = Math.sign(e.ator.y - perigo.y);
          planejarIrPara(e.ator, { x: e.ator.x + dx * 3, y: e.ator.y + dy * 3 }, ctx, estado.tick, []);
        }
      }
    }
    for (const j of jogadores) {
      const r = regiaoDe(j);
      if (!r) continue;
      const rng = criarRng(hashTexto(`${semente}/${r.id}/${janela}`));
      let papel: PapelDeEncontro, ator: Entidade | undefined;
      let x = j.x, y = j.y;
      if (lugar.tipo === 'masmorra') {
        const i = ctx.fase.portaSaida?.bossIndice;
        if (this.proposPacto || i === undefined || estado.saidaAberta || hashTexto(semente + lugar.masmorra.id + String(janela)) % 4 !== 0) continue;
        ator = buscarEntidade(estado, idDoInimigo(i));
        if (!ator || !vivo(ator) || ator.hp > ator.hpMax * 0.75 || distancia(ator, j) > 12) continue;
        this.proposPacto = true;
        papel = 'pacto'; x = ator.x; y = ator.y;
        ator.emDialogo = true;
        pararMovimento(ator);
      } else {
        if (lugar.tipo === 'covil' || this.tentativas.get(r.id) === janela) continue;
        if (r.vila && distancia(r.vila, j) < r.vila.raio + 8) continue;
        papel = escolher(rng, ['viajante', 'refugiado', 'emissario'] as const);
        if (papel === 'emissario') {
          x += inteiro(rng, 4, 9) * (inteiro(rng, 0, 1) ? 1 : -1);
          y += inteiro(rng, -6, 6);
        } else {
          if (papel === 'refugiado' && !r.estruturas.length) continue;
          const perigo = estado.entidades.find(m => m.equipe === 'inimigos' && vivo(m) && !m.invocacao && distancia(j, m) <= 16 && regiaoDe(m)?.id === r.id);
          if (!perigo) continue;
          x = perigo.x + (Math.sign(j.x - perigo.x) || 1) * 2;
          y = perigo.y + Math.sign(j.y - perigo.y) * 2;
        }
        if (caminho(ctx.fase, j, { x, y }, 24).status !== 'alcancado' || regiaoDe({ x, y })?.id !== r.id) continue;
        this.tentativas.set(r.id, janela);
        if (papel !== 'emissario') {
          const candidatos = [...ctx.conteudo.presets.values()].filter(p => papel === 'refugiado' ? p.invocacao?.comportamento === 'escoltado' : !p.invocacao && p.arquetipo === 'atirador' && p.habilidades.length);
          if (!candidatos.length) continue;
          const p = escolher(rng, candidatos);
          ator = criarInimigo(p, `encontro-${estado.proximoId++}`, x, y, ctx.balance, { nivel: Math.max(r.nivel[0], j.nivel) });
          if (papel === 'viajante') ator.classeId = escolher(rng, [...ctx.conteudo.classes.keys()]);
          ator.equipe = j.equipe;
          ator.xpBase = 0;
          ator.emDialogo = papel === 'refugiado';
          colocarEm(ator, { x, y });
          estado.entidades.push(ator);
        }
      }
      const id = `encontro_${papel}_${hashTexto(semente + r.id).toString(36)}_${janela}`;
      const nome = papel === 'pacto' ? (ator?.nome ?? 'Guardião') : papel === 'emissario' ? 'A Voz da Alvorada' : escolher(rng, ['Iara', 'Mirna', 'Roan', 'Avel', 'Celeste', 'Bento']);
      if (ator) ator.nome = nome;
      const objeto = novoObjeto(id, 'npc', x, y, { ref: 'andarilho:' + id, itemId: papel === 'emissario' ? 'mago' : ator?.preset ?? 'gente' });
      estado.objetos.push(objeto);
      const criado: Encontro = { papel, nome, fala: falas[papel], objeto, regiao: r, ...(ator && { ator }), janela,
        ate: papel === 'pacto' ? agora + 45_000 : Math.min((janela + 1) * JANELA, agora + inteiro(rng, 4, 9) * 60_000),
        limite: papel === 'refugiado' || papel === 'pacto' ? 1 : inteiro(rng, 2, 5), inscritos: new Set() };
      this.ativos.set(id, criado);
      if (papel === 'emissario' || papel === 'pacto') anunciar?.({ tipo: 'encontroMissao', nome, regiao: r.nome, ate: criado.ate, vagas: criado.limite });
    }
  }

  private moverAndarilhos(estado: EstadoJogo, ctx: ContextoSimulacao, jogadores: readonly Entidade[]): void {
    for (const o of estado.objetos) {
      if (!o.ref?.startsWith('andarilho:') || o.objetoId.startsWith('encontro_')) continue;
      const perto = jogadores.some(j => distancia(j, o) <= 24);
      if (!perto || jogadores.some(j => distancia(j, o) <= 4)) continue;
      const origem = this.origens.get(o.objetoId) ?? { x: o.x, y: o.y };
      this.origens.set(o.objetoId, origem);
      const rng = criarRng(hashTexto(o.objetoId + String(Math.floor(estado.tick / 360))));
      const alvo = { x: origem.x + inteiro(rng, -3, 3), y: origem.y + inteiro(rng, -3, 3) };
      const passo = caminho(ctx.fase, o, alvo, 10).passos[0];
      if (passo) { o.x = passo.x; o.y = passo.y; }
    }
  }

  oferta(estado: EstadoJogo, id: string, identidade: string, agora: number) {
    const e = this.ativos.get(id);
    if (!e || agora >= e.ate || e.ator && !vivo(e.ator)) return null;
    const encontro: NonNullable<Balcao['encontro']> = {
      papel: e.papel, ate: e.ate, janela: e.janela,
      ...(e.papel === 'refugiado' && e.ator && { protegido: e.ator }),
      vagas: e.inscritos.has(identidade) ? 0 : e.limite - e.inscritos.size,
      aceitar: () => {
        if (this.ativos.get(id) !== e || e.inscritos.has(identidade) || e.inscritos.size >= e.limite) return;
        e.inscritos.add(identidade);
        if (e.papel === 'pacto') {
          this.pactuado = true;
          estado.saidaAberta = true;
          estado.entidades = estado.entidades.filter(a => a !== e.ator);
        }
        if (e.inscritos.size >= e.limite) this.retirar(estado, id, e);
      },
    };
    return { encontro, regiao: e.regiao, falante: { nome: e.nome, fala: e.fala } };
  }

  interromperPacto(estado: EstadoJogo, atingido: string): void {
    for (const [id, e] of this.ativos) if (e.papel === 'pacto' && e.ator?.id === atingido) this.retirar(estado, id, e);
  }

  private retirar(estado: EstadoJogo, id: string, e: Encontro): void {
    estado.objetos = estado.objetos.filter(o => o.objetoId !== id);
    if (e.ator) {
      if (e.papel === 'pacto') delete e.ator.emDialogo;
      else estado.entidades = estado.entidades.filter(a => a !== e.ator);
    }
    this.ativos.delete(id);
  }
}
