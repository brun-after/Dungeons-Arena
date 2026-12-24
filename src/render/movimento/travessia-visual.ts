import type { Animal } from '../../combat/druida/dados';
import type { Entidade, PontoVisual } from '../../entities/entidade';
import type { Escalada } from '../../world/escalada';
import { centroDaCelula, type Projecao } from '../projecao';

export interface TravessiaVisual extends PontoVisual {
  percurso: Escalada;
  classe: string;
  t: number;
  alturaPx: number;
  alfa: number;
  animal?: Animal;
  reduzido: boolean;
}

export function rampa(a: number, b: number, t: number) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export function escaladaNoQuadro(e: Entidade, p: PontoVisual) {
  return p.escaladaRemota === undefined ? e.escalada : p.escaladaRemota;
}

// A posição interpolada já inclui a predição do cliente ou o atraso do remoto.
// Inverte a curva de andarNaTravessia sem criar um segundo relógio de animação.
export function tempoNaBorda(s: Escalada, p: PontoVisual): number {
  const dx = s.paraX - s.deX, dy = s.paraY - s.deY;
  const u = ((p.x - s.deX) * dx + (p.y - s.deY) * dy) / (dx * dx + dy * dy || 1);
  const f = Math.min(1, Math.max(0, u));
  return s.tipo === 'subir' ? Math.sqrt(f) : f;
}

/** A câmera acompanha o desnível, sem copiar o salto nem a troca brusca de chão na borda. */
export function compensarBorda(proj: Projecao, s: Escalada, p: PontoVisual): number {
  const altura = (x: number, y: number) => {
    const c = centroDaCelula(x, y);
    return proj.alturaDoChao(c.x, c.y);
  };
  const de = altura(s.deX, s.deY), para = altura(s.paraX, s.paraY);
  return de + (para - de) * rampa(0, 1, tempoNaBorda(s, p)) - altura(p.x, p.y);
}

export function travessiaVisual(e: Entidade, s: Escalada, pos: PontoVisual, chao: (x: number, y: number) => number, reduzido: boolean): TravessiaVisual {
  const classe = e.bolsa?.classeId ?? e.classeId ?? '';
  const t = tempoNaBorda(s, pos);
  const sobe = s.tipo === 'subir';
  const de = chao(s.deX, s.deY), para = chao(s.paraX, s.paraY);
  const h = para - de;
  const vigor = reduzido ? 0.5 : 1;
  // Na subida ganha altura antes de cruzar a face. Na descida primeiro sai da borda.
  let u: number, z: number;
  let alfa = 1;
  switch (classe) {
    case 'mago': {
      // Enquanto some, a runa de chegada permanece no patamar de destino.
      u = rampa(.43, .57, t);
      alfa = 1 - rampa(.24, .43, t) + rampa(.57, .81, t);
      z = de + h * u + 7 * vigor * (1 - alfa);
      break;
    }
    case 'arqueiro': {
      const puxao = sobe ? rampa(.22, .94, t) : rampa(.43, .98, t);
      u = sobe ? puxao * puxao : rampa(.03, .56, t);
      z = de + h * (sobe ? 1 - (1 - puxao) ** 3 : puxao) + vigor * (sobe ? 10 : 4) * Math.sin(Math.PI * (sobe ? puxao : t));
      break;
    }
    case 'necromante':
    case 'alquimista': {
      const vapor = classe === 'necromante';
      alfa = 1 - rampa(.06, .32, t) + rampa(.68, .96, t);
      u = rampa(.26, .74, t);
      z = de + h * u + (vapor ? 6 : 2) * vigor * (1 - alfa);
      break;
    }
    // Marco 63 (23/12/2026, D-237): o Núcleo do Artífice o ergue em linha reta, atravessa e o pousa, como um elevador.
    case 'tecnoartifice': {
      const sobeAte = Math.max(de, para) + 5 * vigor;
      const erguer = rampa(.04, .44, t), pousar = rampa(.6, .97, t);
      u = rampa(.36, .68, t);
      z = de + (sobeAte - de) * erguer + (para - sobeAte) * pousar;
      break;
    }
    case 'aventureiro': {
      const apoio = rampa(.32, .94, t);
      if (sobe) {
        u = .14 * rampa(0, .35, t) + .86 * rampa(.39, .99, t);
        const salto = rampa(0, .39, t);
        z = de + h * (.16 * salto + .84 * (1 - (1 - apoio) ** 3))
          + vigor * (12 * Math.sin(Math.PI * salto) + 24 * Math.sin(Math.PI * apoio));
      } else {
        u = rampa(0, .64, t);
        z = de + h * rampa(.33, .95, t) + vigor * (11 * Math.sin(Math.PI * t) + 5 * Math.sin(Math.PI * apoio));
      }
      break;
    }
    default: {
      const p = rampa(.06, .94, t);
      u = sobe ? p * p : 1 - (1 - p) ** 2;
      const arco = classe === 'guerreiro' ? (sobe ? 24 : 14) : 9;
      z = de + h * (sobe ? 1 - (1 - p) ** 3 : p ** 3) + vigor * arco * 4 * p * (1 - p);
    }
  }
  const x = s.deX + (s.paraX - s.deX) * u, y = s.deY + (s.paraY - s.deY) * u;
  return { classe, percurso: s, t, x, y, alturaPx: z - chao(x, y), alfa, reduzido };
}
