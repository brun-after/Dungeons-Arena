import { ehObjeto, type Objeto } from '../core/validar';

// A ficha do Mundo guarda só a bolsa, sem o saldo de mana. O crédito pré-pago
// continua expresso em frações de um ponto, agora dez vezes menor.
export function migrarCreditoMana(bolsa: Objeto): Objeto {
  if (!ehObjeto(bolsa.creditoMana)) return bolsa;
  const creditoMana = Object.fromEntries(Object.entries(bolsa.creditoMana)
    .map(([id, valor]) => [id, typeof valor === 'number' ? valor * 10 : valor]));
  return { ...bolsa, creditoMana };
}

// Os efeitos podem estar ativos, dentro de outro efeito ou aguardando impacto.
// Converta só quantidades fixas. Percentuais e o valor de orbes de vida não mudam.
export function migrarEfeitosDeMana(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(migrarEfeitosDeMana);
  if (!ehObjeto(v)) return v;
  const novo: Objeto = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, migrarEfeitosDeMana(x)]));
  if (typeof v.valor === 'number' && (v.tipo === 'recuperar_recurso' || (v.tipo === 'orbe_recurso' && v.modo === 'abs'))) {
    novo.valor = Math.round(v.valor * 10);
  }
  return novo;
}

function migrarEstado(v: unknown): unknown {
  if (!ehObjeto(v) || !Array.isArray(v.entidades)) return v;
  const entidades = v.entidades.map((e: unknown) => {
    if (!ehObjeto(e) || typeof e.mana !== 'number' || typeof e.manaMax !== 'number') return e;
    const novo: Objeto & { mana: number; manaMax: number } = { ...e, manaMax: Math.round(e.manaMax * 10), mana: Math.round(e.mana * 10) };
    if (ehObjeto(e.bolsa)) novo.bolsa = migrarCreditoMana(e.bolsa);
    if (ehObjeto(e.descanso) && typeof e.descanso.fracaoMana === 'number') {
      const acumulado = e.descanso.fracaoMana * 10;
      novo.mana = Math.min(novo.manaMax, novo.mana + Math.floor(acumulado));
      novo.descanso = { ...e.descanso, fracaoMana: acumulado % 1 };
    }
    return novo;
  });
  return migrarEfeitosDeMana({ ...v, entidades });
}

/** Campanha da versão 34 para a 35. O esquema do save garante que a conversão ocorra uma única vez. */
export function migrarMana(r: Objeto): Objeto {
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, fase]) => [id, migrarEstado(fase)]))
    : r.fasesVisitadas;
  return { ...r, estado: migrarEstado(r.estado), fasesVisitadas };
}
