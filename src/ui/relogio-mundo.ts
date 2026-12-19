// O relógio do Mundo (marco 42, 15/11/2026, D-176): a fase do dia e quanto falta para a próxima, e um aviso quando a
// noite cai ou o dia nasce. A hora sai de mundo/ciclo.ts (a mesma conta do servidor).

import { horaDoMundo, type FaseDoDia, type RegrasDoCiclo } from '../mundo/ciclo';
import { calendarioDasVilas, proximasAberturas, type RegrasDoCalendario } from '../mundo/calendario-vilas';
import type { Reino } from '../mundo/reino';
import { t } from '../i18n';
import { agoraDoMundo } from './hora-do-mundo';

// Sem emoji (o teste sem-emoji): o ícone da fase é um ponto de cor no CSS (`data-fase`).

/**
 * 14/12/2026 (D-229): cada cidade abre no seu dia; o relógio diz quais estão abertas hoje ou qual abre primeiro (o
 * `title` lista o calendário de todas).
 */
export function textoDosPortoes(agora: number, reino: Reino, ciclo: RegrasDoCiclo, calendario: RegrasDoCalendario): { curto: string; completo: string } {
  const aberturas = proximasAberturas(agora, reino, ciclo, calendario);
  const nome = (id: string) => { const r = reino.regioes.find((x) => x.id === id); return r?.vila?.nome ?? r?.nome ?? id; };
  const hoje = aberturas.filter((a) => a.emDias === 0).map((a) => nome(a.regiao));
  const proxima = aberturas.find((a) => a.emDias > 0);
  const curto = hoje.length
    ? t('mundo.portoes.abertas', { nomes: hoje.join(', ') })
    : proxima ? t('mundo.portoes.proxima', { nome: nome(proxima.regiao), dias: proxima.emDias }) : '';
  const completo = aberturas.map((a) => (a.emDias === 0 ? t('mundo.portoes.linhaAberta', { nome: nome(a.regiao) }) : t('mundo.portoes.linha', { nome: nome(a.regiao), dias: a.emDias }))).join('\n');
  return { curto, completo };
}

export function criarRelogioDoMundo(ciclo: RegrasDoCiclo, avisar: (texto: string) => void, relogio = agoraDoMundo, portoes?: { reino: Reino; calendario: RegrasDoCalendario; ir?: () => void }): { elemento: HTMLElement; destruir: () => void } {
  const el = document.createElement('div');
  el.className = 'relogio-mundo';
  const texto = document.createElement('span');
  texto.setAttribute('role','timer');
  const ir = document.createElement('button');
  ir.type = 'button';
  ir.className = 'ir-cidade';
  ir.textContent = 'Ir';
  ir.title = 'Ver cidades abertas, rotas e portais';
  ir.hidden = true;
  ir.onclick = () => { portoes?.ir?.(); };
  el.append(texto,ir);
  let anterior: FaseDoDia | null = null;
  const atualizar = () => {
    const agora = relogio();
    const hora = horaDoMundo(agora, ciclo);
    const min = Math.max(1, Math.ceil((hora.fim - agora) / 60_000));
    let linha = `${t(`mundo.hora.${hora.fase}`)} · ${t('mundo.hora.falta', { min })}`;
    if (portoes) {
      const p = textoDosPortoes(agora, portoes.reino, ciclo, portoes.calendario);
      if (p.curto) linha += ` · ${p.curto}`;
      ir.hidden = !portoes.ir || !calendarioDasVilas(agora,portoes.reino,ciclo,portoes.calendario).abertas.length;
      el.title = p.completo;
    }
    if (texto.textContent !== linha) texto.textContent = linha;
    el.dataset.fase = hora.fase;
    if (anterior !== null && anterior !== hora.fase && (hora.fase === 'noite' || hora.fase === 'dia')) avisar(t(`mundo.hora.aviso.${hora.fase}`));
    anterior = hora.fase;
  };
  atualizar();
  const timer = setInterval(atualizar, 5000);
  return { elemento: el, destruir: () => { clearInterval(timer); } };
}
