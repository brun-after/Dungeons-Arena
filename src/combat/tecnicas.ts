import { AJUSTES_DUPLAS, AJUSTES_VIAS } from '../progression/ajustes-vias';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { subclasseDe, type Poder } from '../progression/subclasses';
import { hibrido, TECNICAS, type AcaoTecnica, type Condicao, type EstadoTecnica } from '../progression/tecnicas';
import { ehBasico } from './basico';
import { resolverHabilidade } from './compilar-habilidade';
import { acaoBloqueada } from './efeitos';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { tiroLivre } from './linha-de-tiro';
import { alvoOfensivoValido } from './selecao-de-alvos';
import { aplicar, ativar, distancia, escudo, noImpacto, type Uso } from './subclasses';

function memoria(e: Entidade, id: string): EstadoTecnica {
  const t = e.tecnica;
  if (t?.id === id) return t;
  return e.tecnica = { id, ate: 0, pronta: t?.pronta ?? 0, dupla: t?.dupla ?? 0, modo: 0, valor: 0, pulso: 0,
    salvacao: t?.salvacao ?? 0 };
}

const potencia = (e: Entidade) => 3 + Math.ceil(e.nivel / 3);
type Ponto = { x: number; y: number };
const perto = (a: Entidade, p: Ponto, r: number) => chebyshev(celulaOcupada(a), p) <= r;
const amigos = ({ estado, ctx, e }: Uso, p: Ponto, r: number) => estado.entidades.filter(a =>
  vivo(a) && perto(a, p, r) && podeAjudar(e, a, ctx.modo) && !podeFerir(e, a, ctx.modo));
const inimigos = ({ estado, ctx, e }: Uso, p: Ponto, r: number) => estado.entidades.filter(a =>
  perto(a, p, r) && alvoOfensivoValido(estado, ctx, e, a) && tiroLivre(estado, ctx, p, celulaOcupada(a)));
const servos = (u: Uso) => amigos(u, celulaOcupada(u.e), 8).filter(a => a.invocacao?.donoId === u.e.id)
  .sort((a, b) => b.hpMax - a.hpMax);
function presa(u: Uso, raio = 6) {
  return inimigos(u, celulaOcupada(u.e), raio).sort((a, b) =>
    Number(b.id === u.e.alvoSelecionado) - Number(a.id === u.e.alvoSelecionado) || distancia(u.e, a) - distancia(u.e, b))[0];
}

function ferir(u: Uso, a: Entidade, n: number) {
  if (n > 0 && alvoOfensivoValido(u.estado, u.ctx, u.e, a)) aplicar(u, a, 'dano_direto', 0, 0, Math.ceil(n));
}

function explodir(u: Uso, p: Ponto, dano: number, poder?: Poder, raio = 2) {
  for (const a of inimigos(u, p, raio)) {
    if (poder) noImpacto(u, poder, a, dano);
    ferir(u, a, dano);
  }
}

function zona(u: Uso, t: EstadoTecnica, tipo: string, p: Ponto, dano = potencia(u.e), ms = 8000) {
  const zonas = t.zonas ??= [];
  if (zonas.length >= 10) zonas.shift();
  zonas.push({ x: p.x, y: p.y, tipo, dano, ate: u.estado.tick + ticksDe(ms),
    pulso: u.estado.tick + (tipo === 'meteoro' || tipo.startsWith('solo-') ? ticksDe(700) : 0) });
}

function marcar(u: Uso, a: Entidade, tipo: string, n = 1) {
  const lista = a.marcasEstilo ??= [];
  let m = lista.find(x => x.dono === u.e.id && x.tipo === tipo);
  const tick = u.estado.tick;
  if (!m) {
    m = { dono: u.e.id, tipo, ate: 0, nivel: 0, pulso: tick + ticksDe(2000) };
    lista.push(m);
  }
  m.nivel = Math.min(3, (m.ate > tick ? m.nivel : 0) + n);
  m.ate = tick + ticksDe(8000);
}

function copiarCondicoes(u: Uso, a: Entidade, b: Entidade) {
  const lista = { queimando: 'fogo', resfriado: 'frio', envenenado: 'praga', sangrando: 'corte',
    eletrizado: 'raio', exposto: 'expor', enraizado: 'raiz', silenciar: 'silencio' } as const;
  for (const [tipo, poder] of Object.entries(lista)) {
    if (a.efeitos.some(x => x.tipo === tipo && x.ateTick > u.estado.tick)) noImpacto(u, poder, b, 0);
  }
}

function espalhar(u: Uso, a: Entidade, tipo: string, nivel: number) {
  for (const b of inimigos(u, celulaOcupada(a), 2)) {
    if (a === b) continue;
    marcar(u, b, tipo);
    if (tipo === 'maldicao') copiarCondicoes(u, a, b);
    noImpacto(u, tipo === 'praga' ? 'praga' : 'expor', b, 0);
    ferir(u, b, potencia(u.e) * nivel);
  }
}

function eclipse(u: Uso, criar: boolean) {
  const alvos = inimigos(u, celulaOcupada(u.e), 7);
  const marcas = alvos.map(a => a.marcasEstilo?.find(m => m.tipo === 'maldicao' && m.dono === u.e.id && m.ate > u.estado.tick));
  for (const m of marcas) if (m) m.ate = 0;
  alvos.forEach((a, i) => {
    const nivel = marcas[i]?.nivel ?? (criar ? 1 : 0);
    if (!nivel) return;
    espalhar(u, a, 'maldicao', nivel);
    ferir(u, a, potencia(u.e) * nivel * 2);
  });
}

function hibrida(u: Uso, t: EstadoTecnica, nome: string, poderes: Poder[]) {
  const impactos: Poder[] = [];
  for (const p of poderes) ativar(u, p, impactos);
  for (const a of inimigos(u, celulaOcupada(u.e), 4)) {
    for (const p of impactos) noImpacto(u, p, a, potencia(u.e));
  }
  t.par = nome;
  t.parAte = u.estado.tick + ticksDe(8000);
  t.dupla = u.estado.tick + ticksDe(20000);
  if (nome === 'Arauto do Caos') eclipse(u, true);
  if (nome === 'Predador Elemental') zona(u, t, 'elemental', celulaOcupada(presa(u) ?? u.e));
}

function configurar(u: Uso, id: string, acao: AcaoTecnica, skill?: string) {
  const b = u.e.bolsa;
  if (!b || !skill || u.e.acao?.habilidadeId === skill || !b.conhecidas.some(c => c.id === skill)) return;
  const h = resolverHabilidade(u.ctx, skill);
  if (!h || h.passiva || ehBasico(u.e, skill)) return;
  if (acao === 'original') {
    if (b.variantes) b.variantes = Object.fromEntries(Object.entries(b.variantes).filter(([k]) => k !== skill));
  } else if (acao === 'variante') (b.variantes ??= {})[skill] = id;
  else if (id === 'pergaminhista') {
    const paginas = b.paginas ??= [];
    if (paginas.includes(skill)) b.paginas = paginas.filter(x => x !== skill);
    else if (paginas.length < 3 && u.e.habilidades.includes(skill)) paginas.push(skill);
  }
}

function ordenar(u: Uso, t: EstadoTecnica, modo: number) {
  const grupo = servos(u);
  const alvo = presa(u);
  if (alvo && modo === 1) t.alvo = alvo.id;
  for (const a of grupo) {
    if (modo === 3) {
      explodir(u, celulaOcupada(a), potencia(u.e) * 2);
      a.hp = 0;
    } else if (modo === 2) {
      escudo(u, a, 20, 6000);
      aplicar(u, a, 'intercepta', 6000, 0, 4);
    } else if (alvo) {
      if (a.ia) a.ia.alvoId = alvo.id;
      aplicar(u, a, 'bonus_dano', 6000, 25);
      if (distancia(a, alvo) <= 3) ferir(u, alvo, potencia(u.e));
    }
  }
  if (modo === 2) escudo(u, u.e, Math.min(25, grupo.length * 5), 6000);
  t.modo = modo;
}

function enxertar(u: Uso, t: EstadoTecnica, modo: number) {
  const servo = servos(u)[0];
  if (!servo) return;
  t.vinculo = servo.id;
  const chave = modo === 1 ? 'garras' : modo === 2 ? 'casco' : 'pernas';
  if ((t.partes ?? 0) > 0 && (t[chave] ?? 0) < 3) {
    t[chave] = (t[chave] ?? 0) + 1;
    t.partes = (t.partes ?? 0) - 1;
  }
  aplicar(u, servo, 'bonus_dano', 10000, 20 + 10 * (t.garras ?? 0));
  escudo(u, servo, 10 + 5 * (t.casco ?? 0), 10000);
  aplicar(u, servo, 'acelerado', 10000, 10 + 10 * (t.pernas ?? 0));
}

export function usarTecnica(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[], acao: AcaoTecnica, skill?: string) {
  const s = subclasseDe(ctx, e);
  if (!s || !vivo(e) || s.grau < 45) return;
  const id = s.estilo.id;
  const tick = estado.tick;
  if (acao === 'variante' || acao === 'original' || acao === 'gravar') {
    if (s.grau >= 65 || acao === 'gravar') configurar({ estado, ctx, e, saida, acaoId: 0 }, id, acao, skill);
    return;
  }
  if (acaoBloqueada(e, tick, 'fisico') || acaoBloqueada(e, tick, 'magico')) return;
  const t = memoria(e, id);
  if (acao === 'hibrido') {
    const par = hibrido(s);
    if (par && tick >= t.dupla) hibrida({ estado, ctx, e, saida, acaoId: novoId(estado) }, t, par.nome, par.poderes);
    return;
  }
  const modo = acao === 'segunda' ? 2 : acao === 'terceira' ? 3 : 1;
  if (modo > 1 && !['mestre_de_elite', 'senhor_da_horda', 'comandante'].includes(id)) return;
  if (modo === 3 && id === 'comandante') return;
  const carregavel = id === 'artilheiro' || id === 'mira_firme';
  if (carregavel && t.ate > tick) {
    t.ate = tick;
    return;
  }
  const liberar = (id === 'ocultista' || id === 'guardiao' || id === 'condensador') && t.ate > tick;
  if (!liberar && tick < t.pronta) return;
  const u = { estado, ctx, e, saida, acaoId: novoId(estado) };
  const ponto = celulaOcupada(e);
  if (liberar) {
    if (id === 'ocultista') { eclipse(u, false); t.ate = tick; return; }
    explodir(u, ponto, potencia(e) + t.valor, id === 'guardiao' ? 'repulsao' : 'raiz', 3);
    t.valor = 0;
    t.ate = tick;
    return;
  }
  if (id === 'pacto_de_sangue' && e.hp <= Math.ceil(e.hpMax * 0.07)) return;
  if (id === 'pergaminhista' && !e.bolsa?.paginas?.length) return;
  if (['senhor_da_horda', 'mestre_de_elite'].includes(id) && !servos(u).length) return;
  const alterna = ['runico', 'flecheiro_arcano'].includes(id);
  const permanente = ['encantador', 'mestre_de_feras', 'mestre_de_elite'].includes(id);
  const ajuste = AJUSTES_VIAS[id];
  if (!ajuste) return;
  t.pronta = tick + ticksDe(ajuste.recargaMs);
  t.posturaAte = tick + ticksDe(8000);
  t.ate = permanente ? Number.MAX_SAFE_INTEGER : tick + ticksDe(id === 'duelista' ? 1000 : 8000);
  t.pulso = tick;
  if (!alterna) {
    t.modo = modo;
    t.valor = 0;
    delete t.alvo;
    delete t.anterior;
    delete t.penultima;
  }
  switch (id) {
    case 'artilheiro': case 'mira_firme':
      delete t.retendo;
      delete t.carga;
      escudo(u, e, id === 'mira_firme' ? 12 : 6, 2200);
      if (id === 'mira_firme') aplicar(u, e, 'firme', 2000, 60);
      break;
    case 'ocultista': {
      const alvos = inimigos(u, ponto, 6);
      for (const a of alvos) marcar(u, a, 'maldicao');
      if (alvos.length) escudo(u, e, Math.min(12, alvos.length * 6), 4000);
      break;
    }
    case 'encantador': {
      const aliado = amigos(u, ponto, 6).filter(a => a !== e && !a.invocacao).sort((a, b) => distancia(e, a) - distancia(e, b))[0];
      t.vinculo = aliado?.id ?? e.id;
      ativar(u, 'inspirar', []);
      break;
    }
    case 'guardiao': ativar(u, 'barreira', []); break;
    case 'lamina_runica': ativar(u, 'pressa', []); escudo(u, e, 12, 4000); break;
    case 'atirador': ativar(u, 'rajada', []); break;
    case 'inabalavel': zona(u, t, id, ponto); break;
    case 'cacador': zona(u, t, 'laco', celulaOcupada(presa(u, 5) ?? e)); break;
    case 'flecheiro_arcano': case 'runico': t.modo = t.modo % (id === 'runico' ? 2 : 3) + 1; break;
    case 'carniceiro': ativar(u, 'furor', []); break;
    case 'duelista': ativar(u, 'aparo', []); break;
    case 'comandante':
      zona(u, t, modo === 1 ? 'ataque' : 'defesa', ponto);
      if (modo === 1) ativar(u, 'firme', []);
      break;
    case 'baluarte': ativar(u, 'interceptar', []); ativar(u, 'escudo', []); break;
    case 'senhor_da_horda': ordenar(u, t, modo); break;
    case 'mestre_de_elite': enxertar(u, t, modo); break;
    case 'pestilento': {
      const alvo = presa(u);
      if (alvo) { marcar(u, alvo, 'praga'); noImpacto(u, 'praga', alvo, 0); }
      break;
    }
    case 'pacto_de_sangue': e.hp -= Math.ceil(e.hpMax * 0.07); aplicar(u, e, 'recuperar_recurso', 0, 30); break;
    case 'ceifador':
      escudo(u, e, 10, 4000);
      for (const a of inimigos(u, ponto, 4)) {
        const n = potencia(e) * (3 + (t.partes ?? 0));
        ferir(u, a, a.hp * 4 <= a.hpMax ? n * 3 : n);
      }
      t.partes = 0;
      break;
    case 'mestre_de_feras': t.vinculo = servos(u)[0]?.id ?? e.id; ativar(u, 'bando', []); break;
    case 'batedor':
      for (const a of inimigos(u, ponto, 6)) noImpacto(u, 'marca', a, 0);
      aplicar(u, e, 'invisivel', 3000);
      t.ate = tick + ticksDe(3000);
      break;
    case 'implacavel': ativar(u, 'pressa', []); break;
    case 'sobrevivente': zona(u, t, e.hp * 2 < e.hpMax ? 'abrigo' : 'laco', ponto); break;
    case 'pergaminhista': t.fila = [...(e.bolsa?.paginas ?? [])]; break;
    case 'prismatico': ativar(u, 'perfurar', []); break;
    case 'hermetico': ativar(u, 'limpar', []); zona(u, t, 'selo', ponto); break;
    case 'artifice': zona(u, t, 'torre', ponto); break;
    case 'condensador': ativar(u, 'area', []); break;
    case 'andarilho_de_prata': ativar(u, 'pressa', []); break;
  }
}

// A preparação normal termina primeiro. Apenas a extensão opcional consome esta janela.
export function reter(e: Entidade, h: Habilidade, tick: number) {
  const t = e.tecnica;
  const a = e.acao;
  if (!t || !a || !h.formulaDano || (t.id !== 'mira_firme' && (t.id !== 'artilheiro' || h.tipoAtaque !== 'magico' || ehBasico(e, h.id)))) return false;
  if (t.retendo !== a.acaoId) {
    if (tick >= t.ate) return false;
    t.retendo = a.acaoId;
    t.carga = 0;
  }
  if (tick >= t.ate || (t.carga ?? 0) >= ticksDe(1500)) {
    t.ate = tick;
    return false;
  }
  t.carga = (t.carga ?? 0) + 1;
  a.lancamentoTick++;
  a.impactoPrevistoTick++;
  return true;
}

export function lancarTecnica(u: Uso, h: Habilidade, poderes: Poder[], mira: Ponto) {
  const { e, ctx, estado, acaoId } = u;
  const tick = estado.tick;
  const s = subclasseDe(ctx, e);
  if (!s || s.grau < 45) return { h };
  const id = s.estilo.id;
  const variante = s.grau >= 65 && e.bolsa?.variantes?.[h.id] === id ? id : undefined;
  if (!variante && !e.tecnica && id !== 'ceifador' && id !== 'mestre_de_elite') return { h };
  const t = memoria(e, id);
  if (variante) {
    for (const p of TECNICAS[id]?.poderes ?? []) {
      if (p === 'area') h = { ...h, raioArea: Math.min(5, h.raioArea + 1) };
      else ativar(u, p, poderes);
    }
    if (id === 'guardiao') t.escudo = tick + ticksDe(4000);
    if (id === 'lamina_runica') t.onda = tick + ticksDe(6000);
    if (id === 'encantador') {
      const aliado = amigos(u, mira, 0)[0] ?? e;
      t.aura = aliado.id;
      zona(u, t, 'brasas', celulaOcupada(aliado), 0, 5000);
    }
    if (id === 'artilheiro' && !h.formulaDano) zona(u, t, 'meteoro', mira, potencia(e), 2200);
  }
  const carregada = acaoId === t.retendo;
  if (carregada) {
    const carga = (t.carga ?? 0) / ticksDe(1500);
    h = { ...h, multDano: h.multDano * (1 + carga * 0.6), raioArea: h.raioArea + Math.floor(carga * 2) };
    if (id === 'artilheiro' && s.grau >= 85 && h.tags.includes('ultimate')) zona(u, t, 'meteoro', mira, potencia(e) * 2, 3500);
    if (id === 'mira_firme' && carga >= 0.5) {
      ativar(u, 'critico', []);
      t.ultima = acaoId;
    }
    delete t.retendo;
    delete t.carga;
  }
  let eco: Entidade | undefined;
  if ((carregada || t.ate > tick) && !ehBasico(e, h.id)) {
    if (id === 'artilheiro' && s.grau >= 65 && h.politicaImpacto === 'area' && !variante) {
      zona(u, t, 'solo-' + (h.elemento ?? 'fogo'), mira, potencia(e), 2500);
    }
    if (id === 'lamina_runica') t.elemento = h.elemento ?? 'raio';
    if (s.grau >= 85 && h.tags.includes('ultimate')) {
      if (id === 'ocultista') zona(u, t, 'eclipse', mira, 0, 5000);
      if (id === 'guardiao') { ativar(u, 'barreira', []); zona(u, t, 'defesa', celulaOcupada(e), 0, 6000); }
      if (id === 'encantador') ativar(u, 'curar', []);
      if (id === 'lamina_runica') {
        t.onda = tick + ticksDe(6000);
        t.danca = 3;
        t.pulso = tick;
      }
    }
    if (id === 'lamina_runica') t.valor = potencia(e) * 3;
    if (id === 'encantador' && t.vinculo) {
      const aliado = buscarEntidade(estado, t.vinculo);
      if (aliado && vivo(aliado) && distancia(e, aliado) <= 8 && podeAjudar(e, aliado, ctx.modo)) {
        const origem = celulaOcupada(aliado);
        if (h.formulaDano && !(variante && h.id === 'bola_de_fogo')) {
          const a = inimigos(u, origem, 6).sort((a, b) => distancia(a, aliado) - distancia(b, aliado))[0];
          if (a) {
            eco = a;
            u.saida.push({ t: 'faseLancada', tick, acaoId, fonteId: e.id, habilidadeId: h.id, chave: h.chave,
              origem, mira: celulaOcupada(a), celulas: [celulaOcupada(a)] });
          }
        } else escudo(u, aliado, 8, 4000);
      }
    }
  }
  const substitui = h.id === 'bola_de_fogo' && !!variante && ['encantador', 'guardiao', 'lamina_runica'].includes(id);
  return { h, variante, eco, substitui };
}

function reagir(u: Uso, t: EstadoTecnica, alvo: Entidade, dano: number, ...condicoes: Condicao[]) {
  const tick = u.estado.tick;
  if ((t.parAte ?? 0) <= tick || (t.reacao ?? 0) > tick) return;
  const s = subclasseDe(u.ctx, u.e);
  const par = s ? hibrido(s) : undefined;
  if (!par?.reacao || par.nome !== t.par || !condicoes.includes(par.reacao[0])) return;
  t.reacao = tick + ticksDe(AJUSTES_DUPLAS[par.nome]?.intervaloMs ?? 2000);
  const impactos: Poder[] = [];
  ativar(u, par.reacao[1], impactos);
  for (const p of impactos) {
    if (vivo(alvo)) noImpacto(u, p, alvo, dano);
    else explodir(u, celulaOcupada(alvo), 0, p);
  }
}

function ativa(t: EstadoTecnica, tick: number, nome: string) {
  return t.par === nome && (t.parAte ?? 0) > tick;
}

export function defenderTecnica(u: Uso, agressor: Entidade, dano: number, bloqueio: number, aparou: boolean) {
  const { e, estado, ctx } = u;
  const tick = estado.tick;
  if (!podeFerir(agressor, e, ctx.modo)) return dano;
  const t = e.tecnica;
  if (t) {
    reagir(u, t, agressor, dano, 'defesa');
    if (e.hp < e.hpMax / 2) reagir(u, t, agressor, dano, 'ferido');
    if ((t.escudo ?? 0) > tick && bloqueio > 0) {
      delete t.escudo;
      explodir(u, celulaOcupada(e), potencia(e) * 2, 'fogo');
    }
    if (aparou && t.id === 'duelista' && tick < t.ate) {
      t.ate = tick;
      ferir(u, agressor, potencia(e) * 2);
      ativar(u, 'critico', []);
    }
    if (aparou && ativa(t, tick, 'Esgrimista Arcano')) {
      noImpacto(u, 'raio', agressor, 0);
      ferir(u, agressor, potencia(e) * 3);
    }
    if (bloqueio || aparou) {
      if (ativa(t, tick, 'Colosso')) aplicar(u, e, 'bonus_dano', 5000, 30);
      if (ativa(t, tick, 'Cavaleiro Arcano') || (t.id === 'baluarte' && t.ate > tick)) {
        t.forca = Math.min(e.hpMax / 4, (t.forca ?? 0) + bloqueio + (aparou ? potencia(e) : 0));
      }
    }
  }
  if (!dano && !bloqueio) return dano;
  for (const a of estado.entidades) {
    const m = a.tecnica;
    if (!m || !vivo(a) || distancia(a, e) > 3 || !podeAjudar(a, e, ctx.modo) || podeFerir(a, e, ctx.modo)) continue;
    if ((bloqueio || dano) && ativa(m, tick, 'Templário Astral')) ferir({ ...u, e: a }, agressor, (bloqueio + dano) * 0.25);
    if (!dano || m.ate <= tick) continue;
    if (m.id === 'baluarte' && a !== e && !e.invocacao) {
      const n = Math.min(a.hp - 1, Math.ceil(dano * 0.35));
      a.hp -= n;
      dano -= n;
      m.forca = Math.floor(Math.min(a.hpMax / 4, (m.forca ?? 0) + n));
    }
    if (m.id !== 'guardiao') continue;
    // A reserva de mana cresce bem menos que a vida. Converta por nível e
    // limite o custo por golpe para sobrar mana para conjurar e evitar a morte.
    const taxa = 1 + Math.floor(a.nivel / 6);
    const gasto = Math.min(Math.floor(a.mana), Math.max(4, Math.ceil(a.manaMax / 4)), Math.ceil(dano * 0.4 / taxa));
    const n = Math.min(Math.ceil(dano * 0.4), gasto * taxa);
    a.mana -= gasto;
    dano -= n;
    m.valor = Math.floor(Math.min(a.hpMax / 3, m.valor + n));
    if (a === e && dano >= e.hp && e.mana > 0 && tick >= (m.salvacao ?? 0)) {
      e.mana = 0;
      m.salvacao = tick + ticksDe(90000);
      return e.hp - 1;
    }
  }
  return dano;
}

function combinar(u: Uso, alvo: Entidade) {
  const tem = (tipo: string) => alvo.efeitos.some(f => f.tipo === tipo && f.ateTick > u.estado.tick);
  if (tem('queimando') && tem('envenenado')) explodir(u, celulaOcupada(alvo), potencia(u.e), 'fogo');
  if ((tem('resfriado') || tem('congelado')) && tem('eletrizado')) aplicar(u, alvo, 'congelado', 800);
  if (tem('sangrando')) { noImpacto(u, 'expor', alvo, 0); ferir(u, alvo, potencia(u.e)); }
}

export function impactoTecnica(u: Uso, a: Entidade, h: Habilidade, dano: number, costas: boolean, variante?: string) {
  const { e, estado, ctx, acaoId } = u;
  const tick = estado.tick;
  if (!vivo(e) || !podeFerir(e, a, ctx.modo)) return;
  if ((e.brasasAte ?? 0) > tick) noImpacto(u, 'fogo', a, dano);
  if (e.invocacao) {
    const dono = buscarEntidade(estado, e.invocacao.donoId);
    const m = dono?.tecnica;
    if (dono && vivo(dono) && m) {
      reagir({ ...u, e: dono }, m, a, dano, 'servo');
      if (ativa(m, tick, 'Legião da Peste')) noImpacto(u, 'praga', a, dano);
      if (m.id === 'mestre_de_elite' && m.vinculo === e.id && m.ate > tick) {
        if (m.garras) noImpacto(u, 'corte', a, dano);
        if (m.casco) escudo(u, e, m.casco * 2, 2000);
        if (m.pernas) aplicar(u, e, 'acelerado', 2000, m.pernas * 10);
        if ((m.garras ?? 0) + (m.casco ?? 0) + (m.pernas ?? 0) >= 3 && tick >= m.pulso) {
          explodir(u, celulaOcupada(a), potencia(dono), 'expor');
          m.pulso = tick + ticksDe(4000);
        }
      }
    }
    if (dono && vivo(dono) && m?.id === 'mestre_de_feras' && m.vinculo === e.id && m.alvo === a.id && m.ate > tick) {
      aplicar(u, e, 'cura', 0, 2);
      aplicar(u, dono, 'cura', 0, 2);
      ferir(u, a, dano * 0.25);
    }
  }
  const t = e.tecnica;
  if (!t) return;
  const basico = ehBasico(e, h.id);
  const p = celulaOcupada(a);
  if ((t.parAte ?? 0) > tick) {
    reagir(u, t, a, dano, basico ? 'basico' : 'magia', e.direcao === 'parado' && !e.caminho.length ? 'parado' : 'movimento');
    if (distancia(e, a) <= 2) reagir(u, t, a, dano, 'perto');
    if (distancia(e, a) >= 4) reagir(u, t, a, dano, 'longe');
    if (ativa(t, tick, 'Arauto do Caos') && h.politicaImpacto === 'area' && t.ultima !== acaoId) {
      t.ultima = acaoId;
      eclipse(u, false);
    }
    if (ativa(t, tick, 'Lorde Vampírico') && tick >= (t.reacao ?? 0)) {
      // Funciona também contra uma única presa, sem depender da morte de lacaios.
      const dreno = Math.min(dano, Math.ceil(e.hpMax * 0.06));
      ferir(u, a, dreno);
      aplicar(u, e, 'cura', 0, 0, dreno);
      t.reacao = tick + ticksDe(AJUSTES_DUPLAS[t.par ?? '']?.intervaloMs ?? 1600);
    }
    if (ativa(t, tick, 'Predador Elemental') && basico && a.id === t.alvo && tick >= (t.reacao ?? 0)) {
      t.reacao = tick + ticksDe(AJUSTES_DUPLAS[t.par ?? '']?.intervaloMs ?? 2500);
      noImpacto(u, 'raio', a, dano);
      combinar(u, a);
    }
  }
  if (variante === 'artilheiro' && t.ultima !== acaoId) {
    t.ultima = acaoId;
    zona(u, t, 'solo-' + (h.elemento ?? 'fogo'), p, Math.max(1, Math.ceil(dano * 0.3)), 2200);
  }
  if (t.id === 'ocultista' && (variante === t.id || tick < t.ate || ativa(t, tick, 'Arauto do Caos'))) {
    marcar(u, a, 'maldicao', variante ? 2 : 1);
    combinar(u, a);
  }
  if ((t.onda ?? 0) > tick && basico) {
    delete t.onda;
    explodir(u, p, potencia(e), 'fogo');
  }
  if (t.forca && ((t.id === 'baluarte' && tick < t.ate) || (ativa(t, tick, 'Cavaleiro Arcano') && distancia(e, a) <= 2))) {
    ferir(u, a, t.forca);
    delete t.forca;
  }
  if (t.id === 'mira_firme' && t.ultima === acaoId) {
    delete t.ultima;
    ferir(u, a, a.hp * 5 <= a.hpMax ? Math.min(a.hp, dano * 3) : dano * 0.35);
  }
  if (t.ate <= tick) return;
  switch (t.id) {
    case 'lamina_runica':
      if (basico && t.valor && distancia(e, a) <= 3) {
        explodir(u, p, t.valor, elemento(t.elemento), 1);
        t.valor = 0;
      }
      break;
    case 'atirador':
      if (basico && t.ultima !== acaoId) {
        t.ultima = acaoId;
        aplicar(u, e, 'ab_recarga', 2000, Math.min(42, 18 + ++t.valor * 4));
        if (t.valor % 3 === 0) explodir(u, p, dano * 0.5);
      }
      break;
    case 'cacador': if (a.id === t.alvo) ferir(u, a, dano * 0.3); break;
    case 'runico': case 'flecheiro_arcano':
      noImpacto(u, t.modo === 1 ? 'frio' : t.modo === 2 ? 'raio' : 'fogo', a, dano);
      if (t.alvo === a.id && t.valor !== t.modo) explodir(u, p, potencia(e), t.modo === 3 ? 'fogo' : 'raio');
      t.alvo = a.id;
      t.valor = t.modo;
      break;
    case 'carniceiro': {
      const sede = 1 - e.hp / e.hpMax;
      ferir(u, a, dano * sede * 0.6);
      aplicar(u, e, 'cura', 0, 0, Math.ceil(dano * sede * 0.35));
      break;
    }
    case 'pestilento': marcar(u, a, 'praga'); noImpacto(u, 'praga', a, 0); break;
    case 'ceifador':
      if (a.hp * 2 <= a.hpMax && tick >= t.pulso) {
        ferir(u, a, potencia(e) * (a.hp * 4 <= a.hpMax ? 3 : 2));
        t.pulso = tick + ticksDe(1500);
      }
      break;
    case 'pacto_de_sangue':
      if (!t.alvo || !estado.entidades.some(x => x.id === t.alvo && vivo(x))) t.alvo = a.id;
      if (t.alvo === a.id) {
        aplicar(u, e, 'cura', 0, 0, Math.ceil(dano * 0.3));
        if (tick >= t.pulso) {
          ferir(u, a, potencia(e) + Math.ceil(e.hpMax * 0.02));
          t.pulso = tick + ticksDe(1800);
        }
      }
      break;
    case 'mestre_de_feras': {
      t.alvo = a.id;
      const fera = t.vinculo && buscarEntidade(estado, t.vinculo);
      if (fera && fera !== e && fera.ia && vivo(fera)) fera.ia.alvoId = a.id;
      if (fera === e && e.formaCorpo) noImpacto(u, 'roubo', a, dano);
      break;
    }
    case 'batedor': ferir(u, a, dano * (costas ? 0.75 : 0.35)); t.ate = tick; break;
    case 'implacavel':
      if (t.ultima !== acaoId) {
        t.ultima = acaoId;
        if (t.penultima && t.anterior !== h.id && t.penultima !== h.id && t.penultima !== t.anterior) {
          explodir(u, p, dano, 'repulsao');
          delete t.penultima;
          delete t.anterior;
        } else {
          if (t.anterior) t.penultima = t.anterior;
          t.anterior = h.id;
        }
      }
      break;
    case 'prismatico': {
      const elemento = h.elemento ?? 'fisico';
      if (t.anterior && t.anterior !== elemento) explodir(u, p, dano * 0.4, 'raio');
      t.anterior = elemento;
      break;
    }
    case 'condensador':
      if (!basico && t.ultima !== acaoId) { t.ultima = acaoId; t.valor = Math.min(t.valor + potencia(e), potencia(e) * 5); }
      break;
  }
}

export function morteTecnica(estado: EstadoJogo, ctx: ContextoSimulacao, vitima: Entidade, autor: string | undefined, saida: EventoSimulacao[]) {
  const tick = estado.tick;
  const quem = autor && buscarEntidade(estado, autor);
  for (const e of estado.entidades) {
    const t = e.tecnica;
    if (!t || !vivo(e)) continue;
    const u = { estado, ctx, e, saida, acaoId: 0 };
    if (vitima.invocacao?.donoId === e.id && ativa(t, tick, 'Legião da Peste')) {
      explodir(u, celulaOcupada(vitima), potencia(e) * 2, 'praga');
    }
    if (!podeFerir(e, vitima, ctx.modo)) continue;
    for (const m of vitima.marcasEstilo ?? []) {
      if (m.dono === e.id && m.ate > tick) espalhar(u, vitima, m.tipo, m.nivel);
    }
    if (vitima.invocacao || distancia(e, vitima) > 8) continue;
    if (quem === e || (quem && quem.invocacao?.donoId === e.id)) reagir(u, t, vitima, 0, 'abate');
    if (t.id === 'ceifador' || (t.id === 'mestre_de_elite' && (quem === e || (quem && quem.invocacao?.donoId === e.id)))) {
      t.partes = Math.min(5, (t.partes ?? 0) + 1);
    }
    if (ativa(t, tick, 'Lorde Vampírico')) { ativar(u, 'vigor', []); ativar(u, 'mana', []); }
  }
}

function elemento(id?: string): Poder {
  switch (id) {
    case 'fogo': return 'fogo';
    case 'gelo': return 'frio';
    case 'veneno': return 'praga';
    case 'psiquico': return 'silencio';
    case 'terra': return 'raiz';
    case 'vento': return 'repulsao';
    case 'sagrado': return 'expor';
    case 'trevas': return 'roubo';
    default: return 'raio';
  }
}

function terrenos(u: Uso, t: EstadoTecnica) {
  const tick = u.estado.tick;
  t.zonas = t.zonas?.filter(z => {
    if (tick >= z.ate) return false;
    if (tick < z.pulso) return true;
    z.pulso = tick + ticksDe(1000);
    switch (z.tipo) {
      case 'laco': case 'elemental': {
        const a = inimigos(u, z, 1)[0];
        if (!a) { z.pulso = tick + 1; return true; }
        t.alvo = a.id;
        noImpacto(u, 'raiz', a, 0);
        if (z.tipo === 'elemental') { aplicar(u, a, 'congelado', 1000); noImpacto(u, 'raio', a, 0); }
        ferir(u, a, z.dano * 2);
        return false;
      }
      case 'inabalavel':
        if (!perto(u.e, z, 0)) return false;
        aplicar(u, u.e, 'firme', 1100, 80);
        aplicar(u, u.e, 'ab_recarga', 1100, 35);
        break;
      case 'torre': {
        const a = inimigos(u, z, 5).sort((a, b) => chebyshev(celulaOcupada(a), z) - chebyshev(celulaOcupada(b), z))[0];
        if (a) ferir(u, a, z.dano);
        break;
      }
      case 'eclipse': {
        const grupo = inimigos(u, z, 2);
        for (const a of grupo) {
          marcar(u, a, 'maldicao');
          for (const b of grupo) if (b !== a) copiarCondicoes(u, a, b);
        }
        break;
      }
      case 'meteoro': explodir(u, z, z.dano, 'fogo'); break;
      case 'prata': explodir(u, z, z.dano, 'frio', 0); break;
      default:
        if (z.tipo.startsWith('solo-')) {
          explodir(u, z, z.dano, elemento(z.tipo.slice(5)));
          return true;
        }
        if (z.tipo === 'brasas') {
          const aliado = t.aura && buscarEntidade(u.estado, t.aura);
          if (!aliado || !vivo(aliado) || !podeAjudar(u.e, aliado, u.ctx.modo)) return false;
          Object.assign(z, celulaOcupada(aliado));
          explodir(u, z, potencia(u.e), 'fogo', 1);
        }
        if (z.tipo === 'selo') explodir(u, z, 0, 'frio');
        for (const a of amigos(u, z, 2)) {
          if (z.tipo === 'abrigo') aplicar(u, a, 'cura', 0, 3);
          if (z.tipo === 'ataque') {
            const alinhado = a.x === z.x || a.y === z.y;
            aplicar(u, a, 'bonus_dano', 1200, alinhado ? 25 : 12);
          }
          if (z.tipo === 'selo' || z.tipo === 'defesa') escudo(u, a, perto(a, z, 1) ? 6 : 3, 1200);
          if (z.tipo === 'brasas') { aplicar(u, a, 'bonus_dano', 1200, 15); a.brasasAte = tick + ticksDe(1200); }
        }
    }
    return true;
  }) ?? [];
}

export function processarTecnicas(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[], recitar: (e: Entidade, id: string) => boolean) {
  const tick = estado.tick;
  for (const e of estado.entidades) {
    if (!vivo(e)) continue;
    if (e.marcasEstilo) {
      e.marcasEstilo = e.marcasEstilo.filter(m => m.ate > tick);
      for (const m of e.marcasEstilo) {
        if (m.tipo !== 'praga' || m.pulso > tick) continue;
        m.pulso = tick + ticksDe(2000);
        const dono = buscarEntidade(estado, m.dono);
        if (!dono || !vivo(dono)) continue;
        const u = { estado, ctx, e: dono, saida, acaoId: 0 };
        ferir(u, e, m.nivel * potencia(dono));
        const proximo = inimigos(u, celulaOcupada(e), 2).find(a => a !== e && !a.marcasEstilo?.some(x => x.dono === m.dono && x.tipo === m.tipo && x.ate > tick));
        if (proximo) marcar(u, proximo, m.tipo);
      }
    }
    const t = e.tecnica;
    if (!t) continue;
    const s = subclasseDe(ctx, e);
    if (!s || s.grau < 45 || s.estilo.id !== t.id) { delete e.tecnica; continue; }
    const u = { estado, ctx, e, saida, acaoId: 0 };
    if (t.par && t.par !== hibrido(s)?.nome) { delete t.par; delete t.parAte; }
    if (t.zonas?.length) terrenos(u, t);
    if (tick >= t.ate || t.pulso > tick || acaoBloqueada(e, tick, 'fisico')) continue;
    if (t.id === 'pergaminhista' && t.fila?.length && !e.acao && !e.canal && !acaoBloqueada(e, tick, 'magico')) {
      const id = t.fila.shift();
      if (id && e.habilidades.includes(id)) recitar(e, id);
      t.pulso = tick + ticksDe(300);
    }
    if (t.id === 'lamina_runica' && t.danca) {
      const a = inimigos(u, celulaOcupada(e), 4).find(x => x.id !== t.alvo);
      if (a) {
        const anterior = e.alvoSelecionado;
        e.alvoSelecionado = a.id;
        aplicar(u, e, 'saltar_ao_alvo', 0, 0, 4);
        e.alvoSelecionado = anterior;
        if (distancia(e, a) <= 2) explodir(u, celulaOcupada(a), potencia(e), elemento(t.elemento), 1);
        t.alvo = a.id;
      }
      t.danca--;
      t.pulso = tick + ticksDe(400);
    }
    if (t.id === 'andarilho_de_prata') {
      const p = celulaOcupada(e);
      const chave = String(p.x) + '/' + String(p.y);
      if (t.anterior !== chave) {
        zona(u, t, 'prata', p, potencia(e), 2500);
        t.anterior = chave;
        t.pulso = tick + ticksDe(250);
      }
    }
  }
}

export function simultaneo(e: Entidade, tick: number) {
  return e.tecnica?.id === 'lamina_runica' && e.tecnica.ate > tick && !!e.acao && !ehBasico(e, e.acao.habilidadeId);
}

export function miraDaVariante(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, h: Habilidade, alvo: string | Ponto | undefined) {
  if (h.id !== 'bola_de_fogo') return alvo;
  const id = e.bolsa?.variantes?.[h.id];
  const s = id && subclasseDe(ctx, e);
  if (!s || s.grau < 65 || s.estilo.id !== id) return alvo;
  if (id === 'guardiao' || id === 'lamina_runica') return celulaOcupada(e);
  if (id !== 'encantador') return alvo;
  const grupo = amigos({ estado, ctx, e, acaoId: 0, saida: [] }, celulaOcupada(e), h.alcanceCelulas);
  const escolhido = grupo.find(a => typeof alvo === 'object' ? perto(a, alvo, 0) : a.id === alvo);
  return celulaOcupada(escolhido ?? grupo.find(a => a.id === e.tecnica?.vinculo) ?? grupo.find(a => a !== e) ?? e);
}
