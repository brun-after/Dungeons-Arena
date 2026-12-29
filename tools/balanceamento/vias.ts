import { BotDeDuelo, CONTEUDO, TICKS_POR_S, contextoDoCenario, inimigo, jogadorTipico, mundo } from './cenarios';
import { subclasseDe } from '../../src/progression/subclasses';
import { hibrido, type AcaoTecnica } from '../../src/progression/tecnicas';
import { recalcularFicha } from '../../src/progression/derivados';
import { pontosAteONivel, tetoDoAtributo } from '../../src/progression/nivel';
import { vivo, type Atributos, type Entidade } from '../../src/entities/entidade';
import type { ContextoSimulacao } from '../../src/core/contexto';

export interface Perfil {
  classe: string;
  via: string;
  outra?: string;
  nome: string;
  atributos: Atributos;
  livres: number;
  nivel: number;
}

export function perfis(nivel: number) {
  const ctx = contextoDoCenario();
  const perfis: Perfil[] = [];
  for (const [classe, estilos] of CONTEUDO.estilos) {
    const e = jogadorTipico(ctx, classe, nivel);
    const inicial = CONTEUDO.classes.get(classe)?.atributos;
    if (!e.bolsa || !inicial) throw Error(classe);
    const chaves = Object.keys(inicial) as (keyof Atributos)[];
    const pontos = pontosAteONivel(nivel, ctx.balance.xp);
    for (const via of estilos) for (const outra of [undefined, ...estilos]) {
      if (via === outra) continue;
      const principal = chaves.find(a => (via.pesos[a] ?? 0) > 0.5);
      const segunda = chaves.find(a => ((outra ?? via).pesos[a] ?? 0) > (outra ? 0.5 : 0) && a !== principal);
      if (!principal || !segunda) throw Error(via.id);
      let melhor = Infinity;
      let ficha: Perfil | undefined;
      // Reserva os demais pontos por igual. Testa o radar real, inclusive a inclinação e os pesos compartilhados.
      for (let p = 100; p >= 68; p -= 4) for (let q = outra ? 96 : 64; q >= (outra ? 44 : 24); q -= 4) {
        const a = { ...inicial, [principal]: p, [segunda]: q };
        const resto = pontos - p - q + inicial[principal] + inicial[segunda];
        if (resto < 0) continue;
        chaves.filter(k => k !== principal && k !== segunda).forEach((k, i) => { a[k] += Math.floor((resto + i) / 4); });
        // Se uma terceira via entrar na janela de sinergia, transfere os pontos que a alimentam.
        const custoExtra = () => estilos.reduce((n, v) => {
          if (v === via || v === outra) return n;
          const soma = chaves.reduce((acc, k) => acc + Math.max(0, a[k] - 10) * (v.pesos[k] ?? 0), 0);
          return n + Math.max(0, soma - 40) ** 2;
        }, 0);
        let livres = 0;
        if (!outra) {
          for (let i = 0; i < 60; i++) {
            let menor = custoExtra();
            if (!menor) break;
            let troca: (keyof Atributos)[] = [];
            for (const de of chaves) for (const para of chaves) {
              if (de === principal || de === segunda || a[de] <= inicial[de] || para === principal || para === segunda || a[para] >= ctx.balance.atributos.maximo) continue;
              a[de]--; a[para]++;
              const valor = custoExtra();
              a[de]++; a[para]--;
              if (valor < menor) { menor = valor; troca = [de, para]; }
            }
            const [de, para] = troca;
            if (!de || !para) break;
            a[de]--; a[para]++;
          }
          // Com 297 pontos, gastar tudo pode forçar uma dupla. Se a redistribuição
          // não bastar, deixe livres os pontos que ativariam outro estilo.
          while (custoExtra() > 0) {
            let menor = custoExtra();
            let retirar: keyof Atributos | undefined;
            for (const k of chaves) {
              if (k === principal || k === segunda || a[k] <= inicial[k]) continue;
              a[k]--;
              const valor = custoExtra();
              a[k]++;
              if (valor < menor) { menor = valor; retirar = k; }
            }
            if (!retirar) break;
            a[retirar]--;
            livres++;
          }
        }
        if (chaves.some(k => a[k] > tetoDoAtributo(nivel, ctx.balance, inicial[k]))) continue;
        e.bolsa.atributosBase = a;
        e.atributos = { ...a };
        const s = subclasseDe(ctx, e);
        if (!s || s.estilo.id !== via.id || s.parceiro?.id !== outra?.id || s.grau < 65) continue;
        const custo = Math.abs(s.grau - (outra ? 80 : 90)) * 10 + Math.abs(p - 94) + Math.abs(q - (outra ? 76 : 52));
        if (!ficha || livres < ficha.livres || (livres === ficha.livres && custo < melhor)) {
          melhor = custo;
          ficha = { classe, via: via.id, ...(outra && { outra: outra.id }), nome: hibrido(s)?.nome ?? via.nome, nivel, atributos: a, livres };
        }
      }
      if (!ficha) throw Error('Ficha inalcançável ' + via.id + '/' + (outra?.id ?? '-') + ' ' + String(nivel));
      // A busca acima usa uma margem e passos de quatro. Teste cada ponto restante
      // com o radar do jogo, inclusive nos dois atributos que a busca fixou.
      if (ficha.livres) for (const k of [principal, segunda, ...chaves]) {
        while (ficha.livres > 0 && ficha.atributos[k] < tetoDoAtributo(nivel, ctx.balance, inicial[k])) {
          const a: Atributos = { ...ficha.atributos, [k]: ficha.atributos[k] + 1 };
          e.bolsa.atributosBase = a;
          e.atributos = { ...a };
          const s = subclasseDe(ctx, e);
          if (!s || s.estilo.id !== via.id || s.parceiro || s.grau < 65) break;
          ficha.atributos = a;
          ficha.livres--;
        }
      }
      perfis.push(ficha);
    }
  }
  return perfis;
}

export type Cenario = 'chefe' | 'grupo' | 'duelo';
export function montar(ctx: ContextoSimulacao, p: Perfil, x: number) {
  const j = jogadorTipico(ctx, p.classe, p.nivel, 'j1', x);
  if (!j.bolsa) throw Error(p.nome);
  j.bolsa.atributosBase = { ...p.atributos };
  j.bolsa.pontosAtributo = p.livres;
  recalcularFicha(j, ctx);
  j.hp = j.hpMax;
  j.mana = j.manaMax;
  const s = subclasseDe(ctx, j);
  if (!s || s.estilo.id !== p.via || s.parceiro?.id !== p.outra || s.grau < 65) throw Error(p.nome);
  return j;
}

function comando(j: Entidade, tick: number, p: Perfil): AcaoTecnica | undefined {
  const t = j.tecnica;
  if (!t || tick >= t.pronta) return 'principal';
  if (tick >= t.ate) return;
  if (['condensador', 'guardiao', 'ocultista'].includes(p.via) && t.ate - tick <= 3 * TICKS_POR_S) return 'principal';
  return (t.carga ?? 0) >= TICKS_POR_S ? 'principal' : undefined;
}

export function combate(p: Perfil, c: Cenario, semente: number) {
  const pvp = c === 'duelo';
  const ctx = contextoDoCenario(pvp ? 'mundo' : 'campanha');
  const troca = pvp && (semente >>> 4) % 2 === 0;
  const j = montar(ctx, p, troca ? 10 : 6);
  const alvos = pvp ? [jogadorTipico(ctx, p.classe, p.nivel, 'j2', troca ? 6 : 10)] :
    c === 'chefe' ? [inimigo(ctx, 'boss', p.nivel, 'chefe', 9)] :
      ['esqueleto', 'goblin', 'cultista'].map((id, i) => inimigo(ctx, id, p.nivel, id, 9, i + 8));
  const time = c === 'grupo' ? [j, jogadorTipico(ctx, 'guerreiro', p.nivel, 'aliado', 7, 8)] : [j];
  if (pvp) {
    j.equipe = 'equipe-a';
    for (const a of alvos) a.equipe = 'equipe-b';
  }
  const m = mundo(ctx, semente, [...time, ...alvos]);
  for (const e of pvp ? [j, ...alvos] : time) m.bots.push(new BotDeDuelo(e.id));
  const emitir = (acao: AcaoTecnica, habilidade?: string) => {
    m.comandar(j.id, { t: 'tecnicaEstilo', acao, ...(habilidade && { habilidade }) });
  };
  for (const id of j.habilidades) {
    emitir('variante', id);
    if (p.via === 'pergaminhista') emitir('gravar', id);
  }
  let usou = false;
  let dupla = false;
  const limite = 14 * TICKS_POR_S;
  const acabou = () => !vivo(j) || !alvos.some(vivo);
  while (m.estado.tick < limite && !acabou()) {
    const tick = m.estado.tick;
    const acao = comando(j, tick, p);
    if (acao && !(p.via === 'pacto_de_sangue' && j.mana === j.manaMax && tick < TICKS_POR_S)) emitir(acao);
    if (p.outra && !dupla) emitir('hibrido');
    m.rodar(TICKS_POR_S / 4, acabou);
    usou ||= (j.tecnica?.pronta ?? 0) > tick;
    dupla ||= (j.tecnica?.dupla ?? 0) > tick;
  }
  const fracao = (a: Entidade) => vivo(a) ? a.hp / a.hpMax : 0;
  const vida = time.reduce((n, a) => n + fracao(a), 0) / time.length;
  const dano = 1 - alvos.reduce((n, a) => n + fracao(a), 0) / alvos.length;
  const tempo = m.estado.tick / TICKS_POR_S;
  const venceu = !alvos.some(vivo) && vivo(j);
  const saldo = (dano + vida + (venceu ? 1 : !vivo(j) ? -1 : 0) * (1 - m.estado.tick / limite)) / 2;
  return { saldo, dano, vida, tempo, venceu, usou, dupla };
}
