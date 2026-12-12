// O diagnóstico (`?diag=1`) e, desde 07/12/2026 (D-219), o relatório de desempenho por fase (`?perf=1`).

export const textosDesempenho = {
  'diag.rotulo': 'Diagnóstico',
  // 10/12/2026 (D-221): a cena do mundo em three.js, só no computador com placa de vídeo.
  'config.cena3d': 'Mundo em 3D (vale ao entrar no jogo de novo)',
  'config.cena3dCelular': 'Mundo em 3D no celular (teste; desliga sozinho se o aparelho não aguentar; vale ao entrar de novo)',
  'config.relatorioDesempenho': 'Relatório de desempenho por fase (vale ao entrar no jogo de novo)',
  'perf.rotulo': 'Desempenho por fase',
  'perf.fases': 'quadro {quadro} ms · sim {simulacao} · rede {rede} · interface {interface} · efeitos {efeitos} · cenário {cenario} · gpu {gpu} · fora {fora} · travadas {travadas}',
  'perf.copiar': 'Copiar relatório',
  'perf.baixar': 'Baixar',
  'perf.enviar': 'Enviar',
  'perf.copiado': 'Relatório copiado',
  'perf.enviado': 'Relatório enviado. Obrigado!',
  'perf.falhou': 'Não deu para enviar; use Copiar ou Baixar',
  'perf.comentario': 'O que você estava fazendo quando travou? (opcional)',
} as const;
