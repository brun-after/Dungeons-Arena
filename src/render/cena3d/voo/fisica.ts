// A física do que voa (27/12/2026, D-255): a lança, a seta e a agulha não são uma peça rígida que desliza. São uma haste com
// peso: a ponta vai por onde a simulação manda e o resto do corpo a persegue por molas, então ela verga ao sair da mão,
// chicoteia na curva e fica tremendo quando crava. Só números (sem three), para o teste conferir.

export interface P3 { x: number; y: number; z: number }

/** Os nós da haste: 0 é a ponta e o último, a cauda. Quatro bastam para uma curva inteira. */
export const NOS = 4;
const PASSO_S = 1 / 120;
/** O quadro que demora mais que isto não empurra a haste de uma vez. */
const MAIOR_QUADRO_S = 0.1;

export const soma = (a: P3, b: P3, k: number): P3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const tamanho = (a: P3): number => Math.hypot(a.x, a.y, a.z);
export const unidade = (a: P3, reserva: P3 = { x: 1, y: 0, z: 0 }): P3 => {
  const n = tamanho(a);
  return n > 1e-6 ? { x: a.x / n, y: a.y / n, z: a.z / n } : { ...reserva };
};

/** O lado e o alto de quem olha para `d` (o alto é o do mundo, menos o que `d` já aponta). */
export function eixos(d: P3): { lado: P3; cima: P3 } {
  const lado = unidade({ x: -d.z, y: 0, z: d.x });
  return { lado, cima: { x: lado.y * d.z - lado.z * d.y, y: lado.z * d.x - lado.x * d.z, z: lado.x * d.y - lado.y * d.x } };
}

/** Um corpo reto: a ponta a `comprimento` da cauda, no rumo `d`. */
export const reta = (cauda: P3, d: P3, comprimento: number): P3[] => [1, 2 / 3, 1 / 3, 0].map((k) => soma(cauda, d, comprimento * k));
/** Da cauda `de` à ponta `ate`, com o meio puxado por `torta`. */
export const ligar = (de: P3, ate: P3, torta?: P3): P3[] => [1, 2 / 3, 1 / 3, 0].map((k) => {
  const p = { x: de.x + (ate.x - de.x) * k, y: de.y + (ate.y - de.y) * k, z: de.z + (ate.z - de.z) * k };
  return torta ? soma(p, torta, 4 * k * (1 - k)) : p;
});

/** Um valor que persegue outro com inércia (mola com amortecimento): passa um pouco do ponto e volta. */
export class Mola {
  v = 0;
  constructor(public x: number, private readonly rigidez: number, private readonly freio: number) {}

  seguir(alvo: number, dt: number): number {
    for (let resta = Math.min(MAIOR_QUADRO_S, dt); resta > 0; resta -= PASSO_S) {
      const h = Math.min(PASSO_S, resta);
      this.v += ((alvo - this.x) * this.rigidez - this.v * this.freio) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Um rumo no espaço que gira com inércia até outro, sem estalar (a lança que escolhe o próximo alvo). */
export class Rumo {
  private readonly v: P3 = { x: 0, y: 0, z: 0 };
  constructor(public d: P3, private readonly rigidez: number, private readonly freio: number) {}

  seguir(alvo: P3, dt: number): P3 {
    for (let resta = Math.min(MAIOR_QUADRO_S, dt); resta > 0; resta -= PASSO_S) {
      const h = Math.min(PASSO_S, resta), d = this.d;
      let ex = alvo.x - d.x, ey = alvo.y - d.y, ez = alvo.z - d.z;
      // Meia-volta: sem um lado para escolher, a mola passaria por dentro de si mesma.
      if (d.x * alvo.x + d.y * alvo.y + d.z * alvo.z < -0.92) { ex += -d.z; ey += 0.35; ez += d.x; }
      this.v.x += (ex * this.rigidez - this.v.x * this.freio) * h;
      this.v.y += (ey * this.rigidez - this.v.y * this.freio) * h;
      this.v.z += (ez * this.rigidez - this.v.z * this.freio) * h;
      this.d = unidade(soma(d, this.v, h), d);
    }
    return this.d;
  }
}

export interface Feitio {
  /** Células, da ponta à cauda. */
  comprimento: number;
  /** Quanto a haste resiste a vergar (1/s²) e quanto o ar a acalma (1/s). */
  rigidez: number;
  freio: number;
}

/** A haste: a ponta é mandada, o corpo obedece com atraso e o comprimento não muda. */
export class Haste {
  readonly nos: P3[] = [];
  private readonly v: P3[] = [];

  constructor(ponta: P3, rumo: P3, readonly feitio: Feitio) {
    for (let i = 0; i < NOS; i++) {
      this.nos.push(soma(ponta, rumo, (-feitio.comprimento * i) / (NOS - 1)));
      this.v.push({ x: 0, y: 0, z: 0 });
    }
  }

  /** O rumo do corpo agora, da cauda à ponta. */
  rumo(): P3 {
    const a = this.nos[0], b = this.nos[NOS - 1];
    return a && b ? unidade({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }) : { x: 1, y: 0, z: 0 };
  }

  /** Quanto o corpo está torto: a maior distância de um nó à reta da ponta à cauda. */
  curva(): number {
    const a = this.nos[0], r = this.rumo();
    if (!a) return 0;
    return Math.max(...this.nos.map((n) => {
      const d = { x: n.x - a.x, y: n.y - a.y, z: n.z - a.z }, k = d.x * r.x + d.y * r.y + d.z * r.z;
      return tamanho(soma(d, r, -k));
    }));
  }

  /** Um tranco de lado (a soltura, a batida): dobra o meio para cá e a cauda para lá. */
  sacudir(lado: P3, forca: number): void {
    for (let i = 1; i < NOS; i++) {
      const v = this.v[i], k = i === NOS - 1 ? -1.25 : i === 1 ? 0.55 : 1;
      if (v) this.v[i] = soma(v, lado, forca * k);
    }
  }

  /** A ponta chegou em `ponta`, olhando para `rumo`: o resto do corpo anda `dt` segundos atrás dela. */
  seguir(ponta: P3, rumo: P3, dt: number): void {
    const { comprimento, rigidez, freio } = this.feitio, elo = comprimento / (NOS - 1);
    const de = this.nos[0] ?? ponta, tempo = Math.min(MAIOR_QUADRO_S, Math.max(0, dt)), passos = Math.max(1, Math.ceil(tempo / PASSO_S)), h = tempo / passos;
    const anda = { x: ponta.x - de.x, y: ponta.y - de.y, z: ponta.z - de.z };
    // O salto (o piscar, a volta de um quadro muito longo) leva a haste inteira, sem esticá-la.
    if (tamanho(anda) > 2.5 + comprimento) {
      for (const [i, n] of this.nos.entries()) this.nos[i] = soma(n, anda, 1);
      return;
    }
    for (let p = 1; p <= passos; p++) {
      const frente = soma(de, anda, p / passos);
      this.nos[0] = frente;
      for (let i = 1; i < NOS; i++) {
        const antes = this.nos[i], velha = this.v[i], anterior = this.nos[i - 1];
        if (!antes || !velha || !anterior) continue;
        const quer = soma(frente, rumo, -elo * i), v = {
          x: velha.x + ((quer.x - antes.x) * rigidez - velha.x * freio) * h,
          y: velha.y + ((quer.y - antes.y) * rigidez - velha.y * freio) * h,
          z: velha.z + ((quer.z - antes.z) * rigidez - velha.z * freio) * h,
        };
        const solto = soma(antes, v, h);
        // O elo não estica: o nó volta para o raio dele em volta do anterior, e a velocidade fica com o que sobrou.
        const preso = soma(anterior, unidade({ x: solto.x - anterior.x, y: solto.y - anterior.y, z: solto.z - anterior.z }, soma({ x: 0, y: 0, z: 0 }, rumo, -1)), elo);
        this.v[i] = h > 0 ? soma(v, { x: preso.x - solto.x, y: preso.y - solto.y, z: preso.z - solto.z }, 0.35 / h) : v;
        this.nos[i] = preso;
      }
    }
  }
}

/** Uma peça solta no ar: sai com uma velocidade, cai, gira e bate no chão uma vez. */
export function queda(altura: number, sobe: number, s: number, gravidade = 9.8, quique = 0.32): { alto: number; parou: boolean } {
  const bate = (sobe + Math.sqrt(sobe * sobe + 2 * gravidade * Math.max(0, altura))) / gravidade;
  if (s <= bate) return { alto: altura + sobe * s - (gravidade * s * s) / 2, parou: false };
  const volta = (gravidade * bate - sobe) * quique, t = s - bate, alto = volta * t - (gravidade * t * t) / 2;
  return { alto: Math.max(0, alto), parou: alto <= 0 };
}
