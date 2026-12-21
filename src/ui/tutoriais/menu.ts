import { conteudoOficial } from '../../core/conteudo';
import { BALANCE_PADRAO } from '../../core/contexto';
import { PRESETS_QUALIDADE } from '../../render/qualidade';
import { lerPreferencias } from '../../plataforma/preferencias';
import { contextoTreino } from '../treino/simulacao';
import { criarCentral } from './central';

let central: ReturnType<typeof criarCentral> | undefined;

export function abrirTutoriais() {
  const reduzido = () => {
    const p = lerPreferencias().movimentoReduzido;
    return p === 'sempre' || p === 'sistema' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  central ??= criarCentral(contextoTreino({ conteudo:conteudoOficial(), balance:BALANCE_PADRAO }),
    { qualidade:() => PRESETS_QUALIDADE.medio, reduzido }, () => {});
  central.abrir();
}
