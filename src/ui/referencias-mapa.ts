import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import type { AvisoDoMundo, MembroVisto } from '../mundo/avisos';
import type { HistoricoMapa } from './entradas-mapa';
import { paraOAtlas } from '../mundo/atlas';
import type { AtlasDoCliente } from '../mundo/atlas-cliente';
import type { Reino } from '../mundo/reino';
import { REF_ERRANTE } from '../mundo/objetos-mundo';
import { REF_NOTURNO } from '../mundo/vila-noite';
import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
import type { PontoDeAcampamento } from './mundo-continuo-tela';
import { AZUL_BARRACA, type TipoDeMarco } from './marcos-do-mapa';

export interface Ponto { x: number; y: number }
export type Rumo = 'meu' | 'party' | 'aliado' | 'mercador' | 'cidade';
export type Camada = Rumo | 'servicos' | 'entradas' | 'ninhos' | 'inimigos' | 'marcas' | 'fogueiras';
export type Setas = Record<Rumo, boolean>;
export type Camadas = Record<Camada, boolean>;
export interface ReferenciasMapa {
  abrirAliado?: import('./pedras-party').AbrirAliado;
  historico: HistoricoMapa;
  atlas: AtlasDoCliente | null;
  lugar: () => string;
  observarMapa?: ((centro: Ponto | null) => void) | undefined;
  acampamentos: () => readonly PontoDeAcampamento[];
  membros: () => readonly MembroVisto[];
  setas: Setas;
}

export function atualizarHistorico(historico: HistoricoMapa, aviso: AvisoDoMundo): void {
  if (aviso.tipo === 'progressoMasmorras') historico.masmorras = aviso.masmorras;
  if (aviso.tipo === 'lugar') historico.descobertas = aviso.descobertas;
  if (aviso.tipo === 'descoberta' && !historico.descobertas.includes(aviso.lugar)) historico.descobertas.push(aviso.lugar);
}

export interface Referencia extends Ponto {
  tipo: Rumo;
  nome: string;
  cor: string;
  abrir?: () => void;
}

const CHAVE = 'mapa:setas';
export function lerSetas(): Setas {
  const setas = { meu: true, party: true, aliado: true, mercador: false, cidade: false };
  try {
    const opcoes = JSON.parse(lerOpcao(CHAVE) ?? '{}') as Partial<Setas>;
    for (const chave of Object.keys(setas) as Rumo[]) {
      const valor = opcoes[chave];
      if (typeof valor === 'boolean') setas[chave] = valor;
    }
  } catch { /* Mantém os padrões se o armazenamento estiver indisponível. */ }
  return setas;
}

export function camadasIniciais(): Camadas {
  return { meu: true, party: true, aliado: true, mercador: true, cidade: true, servicos: true,
    entradas: true, ninhos: true, inimigos: true, marcas: true, fogueiras: true };
}

export function grupoDoMarco(tipo: TipoDeMarco): Camada {
  switch (tipo) {
    case 'ninho': case 'caca': return 'ninhos';
    case 'saida': case 'portao': case 'masmorra': return 'entradas';
    case 'fogueira': case 'acampamento': return 'fogueiras';
    case 'chefe': return 'inimigos';
    case 'noturno': return 'mercador';
    default: return 'servicos';
  }
}

/** As duas colunas são independentes. Só os rumos acompanham o jogador nas próximas aberturas. */
export function menuDoMapa(setas: Setas, camadas: Camadas, mudou: () => void): HTMLDetailsElement {
  const menu = document.createElement('details');
  menu.className = 'filtros-mapa';
  const titulo = document.createElement('summary');
  titulo.textContent = 'Setas e filtros';
  menu.append(titulo);
  const tabela = document.createElement('div');
  tabela.className = 'escolhas-mapa';
  for (const texto of ['Mostrar', 'Setas no minimapa', 'Neste mapa']) {
    const cab = document.createElement('strong');
    cab.textContent = texto;
    tabela.append(cab);
  }
  const linha = (chave: Camada, nome: string) => {
    const legenda = document.createElement('span');
    legenda.textContent = nome;
    tabela.append(legenda);
    for (const mini of [true, false]) {
      const label = document.createElement('label');
      tabela.append(label);
      if (mini && !(chave in setas)) continue;
      const caixa = document.createElement('input');
      caixa.type = 'checkbox';
      caixa.checked = mini ? setas[chave as Rumo] : camadas[chave];
      caixa.disabled = !mini && chave === 'aliado';
      caixa.setAttribute('aria-label', (mini ? 'Seta no minimapa de ' : 'Mostrar no mapa · ') + nome);
      caixa.addEventListener('change', () => {
        if (mini) {
          setas[chave as Rumo] = caixa.checked;
          try { salvarOpcao(CHAVE, JSON.stringify(setas)); } catch { /* Local à sessão. */ }
        } else camadas[chave] = caixa.checked;
        mudou();
      });
      label.append(caixa);
    }
  };
  linha('meu', 'Meus acampamentos');
  linha('party', 'Acampamentos da equipe');
  linha('aliado', 'Aliados');
  linha('mercador', 'Mercador mais próximo');
  linha('cidade', 'Cidade mais próxima');
  linha('servicos', 'Serviços e pedras');
  linha('entradas', 'Entradas e saídas');
  linha('ninhos', 'Ninhos');
  linha('inimigos', 'Inimigos e chefes');
  linha('fogueiras', 'Fogueiras');
  linha('marcas', 'Pontos salvos');
  menu.append(tabela);
  return menu;
}

export function aliadoDaParty(eu: Entidade | undefined, e: Entidade): boolean {
  return !!eu?.grupo && eu.id !== e.id && e.arquetipo === 'jogador' && e.grupo === eu.grupo;
}

export function maisProximo<T extends Ponto>(de: Ponto, pontos: readonly T[]): T | undefined {
  let menor = Infinity, alvo: T | undefined;
  for (const p of pontos) {
    const d = (p.x - de.x) ** 2 + (p.y - de.y) ** 2;
    if (d < menor) { alvo = p; menor = d; }
  }
  return alvo;
}

export function cidadesDoMapa(reino: Reino, refs: ReferenciasMapa): Referencia[] {
  return reino.regioes.flatMap(r => {
    if (!r.vila) return [];
    const area = refs.atlas?.atlas.areas.get(r.id);
    if (!area && refs.lugar() !== 'regiao:' + r.id) return [];
    const { x, y } = area ? paraOAtlas(area, r.vila.x, r.vila.y) : r.vila;
    return [{ x, y, tipo: 'cidade', nome: r.vila.nome, cor: '#ffe0a3' }];
  });
}

/** Pontos da ficha vêm no quadrado original, entidades e lojas já no referencial da simulação. */
export function referenciasVivas(refs: ReferenciasMapa, estado: EstadoJogo | null, eu: Entidade | undefined, cidades: readonly Referencia[]): Referencia[] {
  const pontos: Referencia[] = [];
  for (const a of refs.acampamentos()) {
    const area = refs.atlas?.atlas.areas.get(a.regiao);
    if (!area && refs.lugar() !== 'regiao:' + a.regiao) continue;
    const { x, y } = area ? paraOAtlas(area, a.x, a.y) : a;
    pontos.push({ x, y, tipo: a.barraca ? 'party' : 'meu', cor: a.cor ?? AZUL_BARRACA,
      nome: a.barraca ? a.nomeParty ?? a.criador ?? 'Equipe' : 'Meu acampamento', ...(a.abrir && { abrir: a.abrir }) });
  }
  if (!estado || !eu) return pontos;
  const aliados = estado.entidades.filter(e => aliadoDaParty(eu, e));
  const aliado = (p: Ponto, nome: string, m?: MembroVisto) => {
    const abrir = refs.abrirAliado;
    pontos.push({ x: p.x, y: p.y, tipo: 'aliado', cor: '#6edbff', nome,
      ...(abrir && m?.personagemId && !m.eu && m.lugar && { abrir: () => { abrir(m); } }) });
  };
  const membro = (id: string) => refs.membros().find(m => !m.eu && m.atual?.id === id &&
    (refs.atlas ? m.lugar?.startsWith('regiao:') : m.lugar === refs.lugar()));
  for (const e of aliados) aliado(e, e.nome, membro(e.id));
  for (const e of estado.aliadosMapa ?? []) aliado(e, e.nome, membro(e.id));
  for (const m of refs.membros()) {
    const a = m.atual;
    if (m.eu || !a || !m.lugar || a.id === eu.id || m.nome === eu.nome || aliados.some(e => e.id === a.id || e.nome === m.nome)
      || estado.aliadosMapa?.some(e => e.id === a.id || e.nome === m.nome)) continue;
    const area = refs.atlas?.atlas.areas.get(a.lugar.slice('regiao:'.length));
    if (area && a.lugar.startsWith('regiao:')) aliado(paraOAtlas(area, a.x, a.y), m.nome, m);
    else if (a.lugar === refs.lugar()) aliado(a, m.nome, m);
  }
  const cidade = maisProximo(eu, cidades);
  if (cidade) pontos.push(cidade);
  const mercador = maisProximo(eu, estado.objetos.filter(o => o.tipo === 'loja' && (o.ref === REF_ERRANTE || o.ref === REF_NOTURNO || o.ref === 'mercador')));
  if (mercador) pontos.push({ x: mercador.x, y: mercador.y, tipo: 'mercador', cor: '#ffbd63',
    nome: mercador.ref === REF_NOTURNO ? 'Mercador noturno' : 'Mercador ambulante' });
  return pontos;
}
