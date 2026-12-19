import { AJUSTES_DUPLAS, AJUSTES_VIAS } from '../progression/ajustes-vias';
import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { msDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { PODERES, subclasseDe } from '../progression/subclasses';
import { hibrido, TECNICAS, type AcaoTecnica } from '../progression/tecnicas';

function botao(pai: HTMLElement, nome: string, clicar: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = nome;
  b.onclick = clicar;
  pai.append(b);
  return b;
}

export function painelTecnicas(ui: HTMLElement, ctx: ContextoSimulacao, emitir: (c: Comando) => void, chip: HTMLButtonElement) {
  const painel = document.createElement('section');
  painel.className = 'painel-tecnicas';
  painel.hidden = true;
  const titulo = document.createElement('strong');
  const dica = document.createElement('p');
  const status = document.createElement('p');
  const botoes = document.createElement('div');
  const sinergia = document.createElement('p');
  function mostrar(aberto: boolean) {
    painel.hidden = !aberto;
    chip.setAttribute('aria-expanded', String(aberto));
  }
  chip.onclick = () => { mostrar(!!painel.hidden); };
  botao(painel, 'Fechar', () => { mostrar(false); });
  painel.append(titulo, dica, status, botoes, sinergia);
  ui.append(painel);
  const controles = new Map<AcaoTecnica, HTMLButtonElement>();
  for (const acao of ['principal', 'segunda', 'terceira', 'hibrido'] as const) {
    controles.set(acao, botao(botoes, '', () => { emitir({ t: 'tecnicaEstilo', acao }); }));
  }
  return (e: Entidade | undefined, tick: number) => {
    if (painel.hidden) return;
    if (!e) { mostrar(false); return; }
    const s = subclasseDe(ctx, e);
    if (!s || s.grau < 45 || !vivo(e)) { mostrar(false); return; }
    const id = s.estilo.id;
    const via = TECNICAS[id];
    if (!via) return;
    const par = hibrido(s);
    const t = e.tecnica?.id === id ? e.tecnica : undefined;
    const segundos = (ate = 0) => Math.max(0, Math.ceil(msDe(ate - tick) / 1000));
    const ativo = (t?.ate ?? 0) > tick;
    const soltar = ativo && ['mira_firme', 'artilheiro', 'guardiao', 'condensador', 'ocultista'].includes(id);
    titulo.textContent = s.estilo.nome + ' · ' + via.nome;
    const ajuste = AJUSTES_VIAS[id];
    const dupla = par && AJUSTES_DUPLAS[par.nome];
    const bonus = (a: { dano: number; protecao: number }) =>
      'Por 8 s, +' + String(a.dano) + '% de dano e ' + String(a.protecao) + '% de proteção.';
    dica.textContent = via.dica + (ajuste ? ' ' + bonus(ajuste) : '');
    const info: string[] = [];
    if (ativo) info.push(t?.ate === Number.MAX_SAFE_INTEGER ? 'Vínculo ativo' : 'Ativo por ' + String(segundos(t?.ate)) + ' s');
    if (t?.carga) info.push('Carga ' + String(Math.min(100, Math.round(msDe(t.carga) / 15))) + '%');
    if (t?.valor) info.push('Acúmulo ' + String(Math.floor(t.valor)));
    if (id === 'mestre_de_elite') info.push('Partes ' + String(t?.partes ?? 0) + ' · Enxertos ' + [t?.garras ?? 0, t?.casco ?? 0, t?.pernas ?? 0].join('/'));
    if (id === 'ceifador') info.push('Almas ' + String(t?.partes ?? 0));
    if (id === 'pergaminhista') info.push('Páginas ' + String(e.bolsa?.paginas?.length ?? 0) + '/3');
    if (t?.modo && ['flecheiro_arcano', 'runico'].includes(id)) info.push(['', 'Gelo', 'Raio', 'Fogo'][t.modo] ?? '');
    status.textContent = info.join(' · ');
    sinergia.textContent = par && dupla ? [par.especial, ...par.poderes.map(p => PODERES[p]),
      bonus(dupla), 'Substitui o bônus da via principal.',
      par.reacao ? 'Intervalo entre reações de ' + String(dupla.intervaloMs / 1000).replace('.', ',') + ' s.' : '',
    ].filter(Boolean).join(' ') : '';
    const nomes: Partial<Record<AcaoTecnica, string>> = { principal: soltar ? 'Liberar' : via.botao };
    if (id === 'mestre_de_elite') { nomes.segunda = 'Carapaça'; nomes.terceira = 'Pernas'; }
    if (id === 'senhor_da_horda') { nomes.segunda = 'Defender'; nomes.terceira = 'Sacrificar servos'; }
    if (id === 'comandante') nomes.segunda = 'Defender';
    if (par) nomes.hibrido = par.nome;
    for (const [acao, b] of controles) {
      const espera = segundos(acao === 'hibrido' ? t?.dupla : soltar ? 0 : t?.pronta);
      b.hidden = !nomes[acao];
      b.disabled = espera > 0;
      b.textContent = (nomes[acao] ?? '') + (espera ? ' · ' + String(espera) + ' s' : '');
    }
  };
}
