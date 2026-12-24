import { ONDA_MS, PAVIO_MS } from '../combat/flechas-impacto';
import type { Ponta } from '../combat/flechas';
import { fracaoDoArco } from '../combat/projeteis-variacoes';
import { celulaOcupada } from '../combat/geometria';
import { tracarArco } from './arco';
import { corpoDeVidro, desenharArmadilhaEspecial } from './bestiario-chao';
import { desenharFlechaEmVoo, tipoDaFlecha } from './flecha-em-voo';
import { desenharSerrilhado } from './serrilhado-em-voo';
import { alturaDoArco, desenharFrascoEmVoo, ehFrasco, fracaoDoVoo } from './frasco-em-voo';
import { corpoDaEntrega, desenharPecaDoLivro } from './materia-da-entrega';
import { vooDeMateria } from './materia-em-voo';
import { pontoDaChuva } from '../combat/mira-da-chuva';
import { armadilhaExposta, ehArmadilhaDeLivro } from './armadilhas-visual';
import { teiaNaLuz } from '../combat/visibilidade-teia';
import { celulasDoFenomeno } from '../combat/fusao/figura';
// Telegrafia no chão e projéteis (§1.3 pilar 2, §2.6): toda ação ofensiva mostra, durante a
// conjuração, onde vai cair. Uma área se enche até o impacto; um alvo individual recebe um aviso nos pés.
// Depois do lançamento, o projétil fica visível durante a viagem. Só lê o estado.
// Marco 13 (14/10/2026): a telegrafia do chão segue a matriz do plano; o projétil, em pé, é projetado.
// Marco 14 (14/10/2026): a habilidade vem pela chave da ação; linha, cone e ao redor desenham as mesmas células
// que a simulação atinge (combat/formas.ts); as de suporte ficam na cor própria.
// Ajuste de 15/10/2026 (D-060): a área deixa de ser a hitbox pintada. Vira uma mancha orgânica que cobre as células
// (render/formas-visuais.ts): preenchimento suave na cor do elemento, borda na cor da equipe e o miolo crescendo até
// o impacto. "Mostrar a área exata" (Configurações) desenha as células por cima.
// Marco 11A (16/10/2026, D-066): com partículas ligadas, nada de forma plana — a área enche de luz na cor do elemento
// (mais densa conforme o impacto chega) e o contorno é feito de pontos na cor de quem ataca.

import { naRunaDaSkill } from './vfx/transmutacao';
import { COR_DA_RUNA } from './vfx/manifestacao-runa';
import { retratoDaMistura, trocaDaMistura } from './vfx/manifestacao-mistura';
import { MarcasDeFilo } from './marcas-de-filo';
import { Graphics, type Container } from 'pixi.js';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { DT_MS } from '../core/loop';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { celulasDaForma, deSuporte, deslocaQuemConjura } from '../combat/formas';
import { relacao } from '../modos/relacao';
import { CELULA_PX } from './camera-calculo';
import { contornoDaArea, escalarContorno, type Contorno } from './formas-visuais';
import type { SistemaParticulas } from './particulas';
import { centroDaCelula, centroNoChao, type Projecao } from './projecao';
import { visualDe } from './visual-habilidade';
import { ASSINATURAS } from './vfx/assinaturas';
import { assinaturaDe } from './vfx/resolver';
import type { Celula } from '../core/comandos';

/** De quanto em quanto tempo cada ação solta as partículas da telegrafia. */
const INTERVALO_TELEGRAFO_MS = 70;

const sortear = <T>(lista: readonly T[]): T | undefined => lista[Math.floor(Math.random() * lista.length)];

/** As células da área que tocam uma de fora (o contorno, em células). */
function bordaDe(celulas: readonly Celula[]): Celula[] {
  const dentro = new Set(celulas.map((c) => `${c.x},${c.y}`));
  return celulas.filter((c) => !dentro.has(`${c.x + 1},${c.y}`) || !dentro.has(`${c.x - 1},${c.y}`) || !dentro.has(`${c.x},${c.y + 1}`) || !dentro.has(`${c.x},${c.y - 1}`));
}

const COR_HOSTIL = 0xff5a3c;
const COR_PROPRIA = 0x5dade2;

const corDe = (hex: string) => Number.parseInt(hex.slice(1), 16);

function corDaPonta(p: Ponta) {
  return p.elemento ? COR_DA_RUNA[p.elemento] : p.id === 'flecha_explosiva' ? 0xff7048 :
    p.id === 'marca_do_cacador' ? 0x9bef8e : 0xffdf69;
}

export class CamadaTelegrafia {
  private readonly chao = new Graphics();
  private readonly voo = new Graphics();
  /** Contorno por ação (o mesmo do começo ao fim da conjuração). */
  private readonly contornos = new Map<number, Contorno>();
  /** Marco 11A: última emissão de partículas por ação (telegrafia em partículas). */
  private readonly ultimaEmissao = new Map<number, number>();
  /** Marco 45 (16/11/2026, D-182): a fenda de Filo e as marcas dos chefes no chão. */
  private readonly filo = new MarcasDeFilo();
  /** Marco 60 (05/12/2026, D-215): o caminho total de cada frasco em voo (a parábola sai da fração já feita). */
  private readonly voosDeFrasco = new Map<number, number>();

  constructor(
    camadaChao: Container,
    camadaVoo: Container,
    private readonly projecao: () => Projecao,
    /** Ajuste de 15/10/2026: desenhar também as células exatas da hitbox. */
    private readonly areaExata: () => boolean = () => false,
    /** Marco 11A: com partículas (qualidade acima do mínimo), a forma do ataque é toda partícula. */
    private readonly particulas: SistemaParticulas | null = null,
    private readonly vooNoGrimorio = false,
  ) {
    camadaChao.addChild(this.chao);
    camadaVoo.addChild(this.voo);
  }

  desenhar(estado: EstadoJogo, ctx: ContextoSimulacao, idLocal: string, alpha: number): void {
    const chao = this.chao.clear();
    const voo = this.voo.clear();
    const local = estado.entidades.find((e) => e.id === idLocal);
    if (local?.miraChuva) {
      const mira = local.miraChuva;
      const centro = pontoDaChuva(estado, ctx, local, mira);
      const proj = this.projecao();
      const ponto = (x: number, y: number) => centroNoChao(proj, x, y);
      const r = mira.raio + 0.5;
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        const x = Math.max(-0.5, Math.min(ctx.fase.largura - 0.5, centro.x + dx * r));
        const y = Math.max(-0.5, Math.min(ctx.fase.altura - 0.5, centro.y + dy * r));
        const a = ponto(x - dx * 0.48, y), b = ponto(x, y), c = ponto(x, y - dy * 0.48);
        chao.moveTo(a.x, a.y).lineTo(b.x, b.y).lineTo(c.x, c.y).stroke({ color: 0xffdf93, width: 3 });
      }
      const p = ponto(centro.x, centro.y);
      chao.circle(p.x, p.y, 7).stroke({ color: 0xffdf93, width: 2.6 });
    }
    const tickVisual = estado.tick + alpha;
    if (estado.flechasCravadas?.length) {
      const proj = this.projecao();
      const achatamento = proj.visao === 'iso' ? 0.52 : 1;
      const pavios = new Map<string, number>();
      for (const f of estado.flechasCravadas) {
        const c = centroNoChao(proj, f.x, f.y);
        const cor = corDaPonta(f.ponta);
        if (f.explodiu) {
          const t = Math.min(1, Math.max(0, (tickVisual - f.tick) * DT_MS / ONDA_MS));
          const raio = (f.raio + 0.5) * CELULA_PX * (1 - (1 - t) ** 2);
          chao.ellipse(c.x, c.y, raio, raio * achatamento).fill({ color: cor, alpha: 0.14 * (1 - t) })
            .stroke({ color: cor, width: 3, alpha: 1 - t });
          chao.ellipse(c.x, c.y, raio * 0.8, raio * achatamento * 0.8).stroke({ color: 0xffffff, width: 1.5, alpha: 0.7 * (1 - t) });
          continue;
        }
        const falta = Math.max(0, (f.tick - tickVisual) * DT_MS / PAVIO_MS);
        const chave = f.alvoId ?? String(f.x) + ',' + String(f.y);
        const i = pavios.get(chave) ?? 0;
        pavios.set(chave, i + 1);
        const cx = c.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 21;
        const y = c.y - (f.alvoId ? CELULA_PX * 0.8 : 4);
        voo.moveTo(cx, y).lineTo(cx + 12, y - 12).stroke({ color: 0xffd590, width: 2 });
        voo.circle(cx, y, 5 + 1.5 * Math.sin(falta * 28)).fill({ color: cor, alpha: 0.95 });
        voo.arc(cx, y, 9, -Math.PI / 2, Math.PI * (2 * falta - 0.5)).stroke({ color: 0xffecaa, width: 2.5 });
        if (local && f.donoId === idLocal) {
          const destino = centroNoChao(proj, f.x + Math.sign(f.x - local.x), f.y + Math.sign(f.y - local.y));
          const ang = Math.atan2(destino.y - c.y, destino.x - c.x);
          const dx = Math.cos(ang), dy = Math.sin(ang);
          const x = c.x + 22 * dx, z = c.y + 22 * dy;
          chao.moveTo(x - dx * 9 - dy * 6, z - dy * 9 + dx * 6).lineTo(x, z)
            .lineTo(x - dx * 9 + dy * 6, z - dy * 9 - dx * 6).stroke({ color: cor, width: 3, alpha: 0.95 });
        }
      }
    }
    for (const a of estado.armadilhas) {
      if (a.habilidadeId !== 'armar_teia') continue;
      if (armadilhaExposta(a, idLocal, local) || teiaNaLuz(estado, ctx, a)) desenharArmadilhaEspecial(chao, centroDaCelula(a.x, a.y), a.habilidadeId, a.inerteAteTick > estado.tick);
    }
    const agora = performance.now();
    this.filo.desenhar(chao, estado, ctx, agora, this.projecao());
    const p = this.particulas && this.particulas.limite > 0 ? this.particulas : null;
    const vez = (id: number, intervalo: number) => {
      if (agora - (this.ultimaEmissao.get(id) ?? -Infinity) < intervalo) return false;
      this.ultimaEmissao.set(id, agora);
      return true;
    };

    const vistas = new Set<number>();
    // Laços, círculos em vigília e pulsos já lançados continuam legíveis depois da conjuração.
    for (const f of estado.fases ?? []) {
      if (!f.pulso) continue;
      const h = resolverHabilidade(ctx, f.chave);
      if (!h?.fenomeno) continue;
      const raio = (f.pulso.raio + 0.35) * CELULA_PX;
      const dono = estado.entidades.find(e => e.id === f.atorId);
      const centro = h.fenomeno.ancora === 'corpo' && dono ? dono : f;
      const ponto = centroDaCelula(centro.x, centro.y);
      chao.circle(ponto.x, ponto.y, raio).stroke({ color: visualDe(h).cor, width: 1.5, alpha: 0.48 });
    }
    for (const e of estado.entidades) {
      const a = e.acao;
      if (!a) continue;
      const base = resolverHabilidade(ctx, a.chave);
      const hab = base && a.raioCombo ? { ...base, raioArea: a.raioCombo } : base;
      if (!hab || hab.politicaImpacto === 'proprio') continue;
      const cor = deSuporte(hab) || (local && relacao(local, e, ctx.modo) === 'proprio') ? COR_PROPRIA : COR_HOSTIL;
      const fracao = Math.min(1, Math.max(0, (tickVisual - a.inicioTick) / Math.max(1, a.lancamentoTick - a.inicioTick)));

      if (hab.politicaImpacto === 'area') {
        // Marco 22: as áreas do Aventureiro partem do falcão (a mesma origem do núcleo).
        const de = celulaOcupada(e);
        // Marco 26 (29/10/2026, D-125): a linha da investida mostra a trajetória pelas paredes, como o núcleo a acerta.
        const fase = ctx.fase;
        const pelaParede = ctx.balance.movimento.dashAtravessaParedes && deslocaQuemConjura(hab) ? (c: { x: number; y: number }) => c.x < 0 || c.y < 0 || c.x >= fase.largura || c.y >= fase.altura : undefined;
        const mira = { x: a.alvoX, y: a.alvoY };
        const celulas = hab.fenomeno ? celulasDoFenomeno(hab, hab.fenomeno.figuras[0] ?? 'disco', de, mira) : celulasDaForma(hab, de, mira, fase, pelaParede);
        let contorno = this.contornos.get(a.acaoId);
        if (!contorno) {
          // Linha e cone saem de quem conjura (o miolo cresce a partir dele); as demais são redondas.
          const origem = centroDaCelula(de.x, de.y);
          const desenho = hab.tipoArea === 'linha' ? { tipo: 'faixa' as const, origem } : hab.tipoArea === 'cone' ? { tipo: 'leque' as const, origem } : { tipo: 'radial' as const };
          contorno = contornoDaArea(celulas, a.acaoId, desenho);
          this.contornos.set(a.acaoId, contorno);
        }
        vistas.add(a.acaoId);
        if (contorno.pontos.length === 0) continue;
        const elemento = hab.elemento ? ctx.conteudo.elementos.get(hab.elemento)?.cor : undefined;
        const fundo = elemento ? corDe(elemento) : visualDe(hab).cor;
        if (p) {
          // A área em partículas: o miolo enche conforme o impacto chega; a borda, em pontos na cor de quem ataca.
          // Marco 24 (25/10/2026, D-098): em volta de quem age, a área é um círculo (não o quadrado das células).
          if (hab.tipoArea === 'ao_redor' && vez(a.acaoId, INTERVALO_TELEGRAFO_MS)) {
            const r = hab.raioArea + 0.45;
            for (let i = 0; i < 4 + Math.round(6 * fracao); i++) {
              const t = Math.random() * Math.PI * 2;
              p.emitir('borda', de.x + Math.cos(t) * r, de.y + Math.sin(t) * r, cor);
            }
            for (let i = 0; i < 2 + Math.round(4 * fracao); i++) {
              const t = Math.random() * Math.PI * 2;
              const d = Math.sqrt(Math.random()) * r * 0.9;
              p.emitir('telegrafo', de.x + Math.cos(t) * d, de.y + Math.sin(t) * d, fundo);
            }
          } else if (vez(a.acaoId, INTERVALO_TELEGRAFO_MS)) {
            const miolo = Math.min(celulas.length, 2 + Math.round(10 * fracao));
            for (let i = 0; i < miolo; i++) {
              const c = sortear(celulas);
              if (c) p.emitir('telegrafo', c.x, c.y, fundo);
            }
            const borda = bordaDe(celulas);
            for (let i = 0; i < Math.min(borda.length, 3 + Math.round(3 * fracao)); i++) {
              const c = sortear(borda);
              if (c) p.emitir('borda', c.x, c.y, cor);
            }
          }
          if (this.areaExata()) {
            for (const c of celulas) chao.rect(c.x * CELULA_PX + 2, c.y * CELULA_PX + 2, CELULA_PX - 4, CELULA_PX - 4).stroke({ width: 1, color: cor, alpha: 0.6 });
          }
          continue;
        }
        // Preenchimento suave: camadas concêntricas mais densas no centro; a borda diz de quem é.
        chao.poly(escalarContorno(contorno, 1)).fill({ color: fundo, alpha: 0.1 });
        chao.poly(escalarContorno(contorno, 0.72)).fill({ color: fundo, alpha: 0.07 });
        chao.poly(escalarContorno(contorno, 0.42)).fill({ color: fundo, alpha: 0.06 });
        chao.poly(escalarContorno(contorno, 1)).stroke({ width: 2, color: cor, alpha: 0.75 });
        // O miolo cresce do centro até cobrir a área no tick do impacto: a contagem visível.
        if (fracao > 0) chao.poly(escalarContorno(contorno, fracao)).fill({ color: fundo, alpha: 0.22 });
        if (this.areaExata()) {
          for (const c of celulas) chao.rect(c.x * CELULA_PX + 2, c.y * CELULA_PX + 2, CELULA_PX - 4, CELULA_PX - 4).stroke({ width: 1, color: cor, alpha: 0.6 });
        }
      } else {
        const alvo = a.alvoId ? estado.entidades.find((x) => x.id === a.alvoId) : undefined;
        const x = alvo?.x ?? a.alvoX, y = alvo?.y ?? a.alvoY;
        const centro = centroNoChao(this.projecao(), x, y);
        const rumo = Math.atan2(e.y - y, e.x - x);
        const raio = CELULA_PX * (0.49 - 0.14 * fracao);
        // Os arcos se fecham sobre a presa. A abertura maior olha para quem está conjurando.
        for (const lado of [-1, 1]) {
          const ang = rumo + lado * Math.PI * 0.60;
          const abertura = 0.58 + fracao * 0.47;
          tracarArco(chao, centro.x, centro.y, raio, ang - abertura, ang + abertura,
            { width: 1.6, color: cor, alpha: 0.48 + 0.34 * fracao });
        }
      }
    }

    for (const id of this.contornos.keys()) if (!vistas.has(id)) this.contornos.delete(id);
    if (this.voosDeFrasco.size > 0) {
      const noAr = new Set(estado.projeteis.map((p) => p.id));
      for (const id of this.voosDeFrasco.keys()) if (!noAr.has(id)) this.voosDeFrasco.delete(id);
    }
    for (const id of this.ultimaEmissao.keys()) if (!vistas.has(id)) this.ultimaEmissao.delete(id);
    if (this.vooNoGrimorio) return;
    const proj = this.projecao();
    // No isométrico o projétil voa um pouco acima do chão (na altura do peito).
    const altura = proj.visao === 'iso' ? CELULA_PX * 0.45 : 0;
    const particulas = this.particulas && this.particulas.limite > 0 ? this.particulas : null;
    for (const p of estado.projeteis) {
      if ((p.var?.esperaAte ?? 0) > estado.tick || (p.saiEm ?? 0) > estado.tick) continue;
      if (ehArmadilhaDeLivro(p.habilidadeId) || vooDeMateria(p) || p.rota && corpoDaEntrega(p.habilidadeId)) continue;
      const avanco = (p.velocidade * alpha * DT_MS) / 1000;
      const c = centroDaCelula(p.x + p.dirX * avanco, p.y + p.dirY * avanco);
      const { x, y: yChao } = proj.projetar(c.x, c.y);
      const y = yChao - altura;
      const atras = proj.projetar(c.x - p.dirX * CELULA_PX * 0.6, c.y - p.dirY * CELULA_PX * 0.6);
      const dono = estado.entidades.find((e) => e.id === p.donoId);
      const cor = dono && local && relacao(local, dono, ctx.modo) === 'proprio' ? COR_PROPRIA : COR_HOSTIL;
      // Ajuste de 16/10/2026 (D-067): o corpo segue a forma do projétil — flecha orientada, teia ou o núcleo de luz.
      const hab = resolverHabilidade(ctx, p.chave);
      const visual = hab ? visualDe(hab) : null;
      const forma = visual?.projetil ?? 'orbe';
      const flecha = tipoDaFlecha(p.habilidadeId);
      if (p.habilidadeId === 'prisao_terra') {
        desenharPecaDoLivro(voo, p.habilidadeId, {x,y}, {x:atras.x,y:atras.y-altura}, 0);
        continue;
      }
      // Marco 60 (05/12/2026, D-215): o frasco do Alquimista sobe em arco e cai no alvo, girando.
      if (ehFrasco(p.habilidadeId)) {
        const total = this.voosDeFrasco.get(p.id) ?? p.restante + avanco;
        this.voosDeFrasco.set(p.id, total);
        const t = fracaoDoVoo(p.restante - avanco, total);
        const corDoLiquido = hab?.elemento ? COR_DA_RUNA[hab.elemento] : visual?.cor ?? 0x7fd37a;
        desenharFrascoEmVoo(voo, x, yChao, t, alturaDoArco(total), tickVisual * DT_MS * 0.012, corDoLiquido, proj.visao === 'iso' ? 1.15 : 1);
        continue;
      }
      if (p.habilidadeId === 'basico_serrilhado') {
        desenharSerrilhado(voo, x, y, tickVisual * DT_MS * .0039 * 2 * Math.PI);
        continue;
      }
      if (flecha && !hab?.elementosFusao?.length) {
        const arco = p.var?.distanciaDoArco;
        const t = fracaoDoArco(p, avanco) ?? 0;
        // 23/12/2026 (D-236): depois de pousar, a flecha que segue vai rente ao chão, sem apontar para baixo.
        const rente = t >= 1 && (p.var?.alemDaMira ?? 0) > 0;
        const alto = arco ? Math.min(48,11*arco) : 0;
        const declive = arco && !rente ? .6 * Math.PI * alto * Math.cos(t*Math.PI)/arco : 0;
        if (arco) voo.ellipse(x,yChao,3.5,1.6).fill({color:0x323329,alpha:.55});
        const pontaY = y - alto * Math.sin(t * Math.PI);
        const angulo = Math.atan2(yChao - atras.y - declive, x - atras.x);
        p.pontaArqueiro?.pontas.forEach((ponta, i) => {
          const corPonta = corDaPonta(ponta);
          const x0 = x - 9 * i * Math.cos(angulo), y0 = pontaY - 9 * i * Math.sin(angulo);
          voo.moveTo(x0, y0).lineTo(x0 - 11 * Math.cos(angulo), y0 - 11 * Math.sin(angulo)).stroke({ color: corPonta, width: 3, alpha: 0.85 });
          voo.circle(x0, y0, 4).fill({ color: corPonta, alpha: 0.6 });
        });
        desenharFlechaEmVoo(voo, x, pontaY, angulo, flecha);
        continue;
      }
      if (p.habilidadeId === 'projetil_fisico') {
        const ang = tickVisual * .28, dx = 8 * Math.cos(ang), dy = 8 * Math.sin(ang);
        voo.poly([x+dx,y+dy,x-dy*.3,y+dx*.3,x-dx,y-dy,x+dy*.3,y-dx*.3]).fill({ color: 0xcbd3dd }).stroke({ color: 0xffffff, width: 1 });
        continue;
      }
      if (corpoDeVidro(voo, p.habilidadeId, x, y, Math.atan2(yChao - atras.y, x - atras.x), tickVisual * DT_MS)) continue;
      if (particulas) {
        // Marco 26 (29/10/2026, D-124): o corpo da assinatura (bola de fogo, crânio, estaca de gelo, algema, gota).
        const def = hab ? ASSINATURAS[assinaturaDe(hab)] : undefined;
        const dir = { x: p.dirX, y: p.dirY };
        // D-174 (14/11/2026): com a runa de outro elemento, o corpo do projétil também é feito dele.
        // D-206, continuação (26/11/2026): o corpo da fusão também é feito da liga dos elementos dela.
        const retrato = retratoDaMistura(hab?.elementosFusao);
        const corpo = def?.corpo ? naRunaDaSkill(def.familia, retrato ? undefined : hab?.runa, def.corpo, visual?.cor ?? cor, retrato ? trocaDaMistura(retrato, def.familia) : null) : undefined;
        if (corpo) particulas.emitirLista(corpo.lista, p.x + p.dirX * avanco, p.y + p.dirY * avanco, corpo.cor, undefined, dir);
        else particulas.emitir(forma === 'flecha' ? 'projetil_flecha' : forma === 'teia' ? 'projetil_teia' : 'projetil', p.x + p.dirX * avanco, p.y + p.dirY * avanco, visual?.cor ?? cor, undefined, dir);
        continue;
      }
      // Sem partículas: o rastro curto atrás mostra a trajetória (2 px, como os outros traços de reserva).
      voo.moveTo(atras.x, atras.y - altura).lineTo(x, y).stroke({ width: 2, color: cor, alpha: 0.5 });
      if (forma === 'flecha') {
        const ang = Math.atan2(y - (atras.y - altura), x - atras.x);
        const ponta = (d: number, a: number) => ({ x: x + Math.cos(ang + a) * d, y: y + Math.sin(ang + a) * d });
        const e = ponta(6, Math.PI - 0.5);
        const dd = ponta(6, Math.PI + 0.5);
        voo.moveTo(e.x, e.y).lineTo(x, y).lineTo(dd.x, dd.y).stroke({ width: 2, color: 0xffffff, alpha: 0.9 });
      } else {
        voo.circle(x, y, 6).fill(cor).stroke({ width: 2, color: 0xffffff, alpha: 0.8 });
      }
      if (altura > 0) voo.ellipse(x, yChao, 5, 2.5).fill({ color: 0x000000, alpha: 0.3 });
    }
  }

  destruir(): void {
    this.chao.destroy();
    this.voo.destroy();
  }
}
