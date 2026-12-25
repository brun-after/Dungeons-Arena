// A montagem dos corpos em fatias (24/12/2026, D-241). Ler o modelo, esculpir a veste e fundir as peças de quem nunca foi
// visto leva centenas de milissegundos na página, e caía tudo em poucos quadros. Aqui o trabalho se divide em etapas, e
// entre elas a página desenha: a soma é a mesma, mas nenhum quadro paga a conta inteira.
//   - Etapas: um trabalho que para em cada `yield`, onde um quadro pode passar;
//   - respirar: a vez de cada montagem. Todas dividem a mesma fatia, para dois modelos novos não caírem no mesmo quadro.

/** Um trabalho em etapas: em cada `yield` a página pode desenhar um quadro. */
export type Etapas<T> = Generator<undefined, T, undefined>;

/** Faz todas as etapas de uma vez (no carregamento, nos testes e onde não há quadro para segurar). */
export function concluir<T>(etapas: Etapas<T>): T {
  for (;;) {
    const r = etapas.next();
    if (r.done) return r.value;
  }
}

/** Quanto a montagem trabalha antes de ceder a vez (ms) e quanto espera por ela de novo: cabe um quadro no meio. */
const FATIA_MS = 10;
const FOLGA_MS = 16;

const espera: (() => void)[] = [];
let fimDaFatia = 0;
let marcada = false;

function marcar(): void {
  if (marcada || espera.length === 0) return;
  marcada = true;
  setTimeout(() => {
    marcada = false;
    fimDaFatia = performance.now() + FATIA_MS;
    espera.shift()?.();
    marcar();
  }, FOLGA_MS);
}

/** Entre duas etapas: segue na hora enquanto a fatia não acaba; depois, espera um quadro e a vez de quem chegou antes. */
export function respirar(): Promise<void> {
  if (performance.now() < fimDaFatia) return Promise.resolve();
  return new Promise<void>((seguir) => {
    espera.push(seguir);
    marcar();
  });
}
