import { capacidadeDaPlaca, vidaDaPlaca, imuneNaTroca, totalPlacas, placasRestantes, protegidoPorObjetivos, vinculoDoChefe } from '../entities/criaturas/placas-vida';
import { ticksDe } from '../core/tempo';
import { grauDoSelo } from '../progression/vestes';
import { grauVisivel, seloFerreiro } from './insignia';
// Quadro do alvo (ajuste de 15/10/2026, D-065): nome, nível, vida e o cadeado quando travado, no alto da tela.
// Marco 23 (24/10/2026, D-092): o alvo afim mostra o que absorve e a que é fraco.
// Some sem alvo. Só reescreve o DOM quando algo muda; o leitor de tela ouve a troca de alvo e a trava, não cada dano.

import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { classeDoHp } from './hud';
import { icone } from './icones';

export class QuadroAlvo {
  readonly elemento = document.createElement('div');
  private readonly nome = document.createElement('span');
  private readonly cadeado = document.createElement('span');
  private readonly vida = document.createElement('div');
  private readonly placas = document.createElement('span');
  private readonly ficha = document.createElement('button');
  private readonly preenchimento = document.createElement('div');
  /** Texto anunciado (alvo e trava); muda só quando um dos dois muda. */
  private readonly anuncio = document.createElement('span');
  private ultimo = '';
  private readonly afinidade = document.createElement('span');

  constructor(private readonly descreverAfinidade: (alvo: Entidade) => string | null = () => null,
    private readonly inspecao?: { temFicha: (eu: Entidade, e: Entidade) => boolean; abrirCriatura: (e: Entidade) => void }) {
    this.elemento.className = 'quadro-alvo';
    this.elemento.hidden = true;
    this.nome.className = 'nome-alvo';
    this.cadeado.className = 'cadeado-alvo';
    this.cadeado.append(icone('cadeado'));
    this.cadeado.setAttribute('aria-hidden', 'true');
    this.vida.className = 'barra vida';
    this.vida.setAttribute('aria-hidden', 'true');
    this.preenchimento.className = 'preenchimento';
    this.vida.append(this.preenchimento);
    this.placas.className = 'placas-alvo';
    this.placas.hidden = true;
    this.anuncio.className = 'so-leitor';
    this.anuncio.setAttribute('aria-live', 'polite');
    this.afinidade.className = 'afinidade-alvo';
    this.ficha.type = 'button';
    this.ficha.className = 'ponto-monstruario';
    this.ficha.textContent = 'i';
    this.elemento.append(this.cadeado, this.nome, this.ficha, this.vida, this.placas, this.afinidade, this.anuncio);
  }

  atualizar(jogador: Entidade | undefined, alvo: Entidade | undefined, tick = 0): void {
    const visivel = !!jogador && !!alvo && !alvo.morto;
    const travado = visivel && jogador.alvoTravado;
    const temFicha = visivel && !!this.inspecao?.temFicha(jogador, alvo);
    const grau = visivel ? grauVisivel(alvo) : 0;
    const distancia = visivel && grauDoSelo(jogador.bolsa?.equipamento.cabeca?.itemId, 14)
      ? Math.max(Math.abs(alvo.x - jogador.x), Math.abs(alvo.y - jogador.y)) : null;
    const total = visivel ? totalPlacas(alvo) : 1;
    const restantes = visivel ? placasRestantes(alvo, total) : 0;
    const placa = visivel && restantes ? vidaDaPlaca(alvo) : 0;
    const escudo = visivel && protegidoPorObjetivos(alvo) ? vinculoDoChefe(alvo.preset) : undefined;
    const vinculos = visivel ? alvo.criatura?.vinculosVivos : undefined;
    const objetivo = visivel ? alvo.criatura?.vinculo : undefined;
    const decimos = visivel && imuneNaTroca(alvo,tick) ? Math.ceil(((alvo.criatura?.imunePlacaAte ?? tick) - tick) / ticksDe(100)) : 0;
    const chave = visivel ? `${alvo.id}/${alvo.hp}/${alvo.hpMax}/${alvo.nivel}/${travado}/${temFicha}/${alvo.preset}/${String(grau)}/${String(distancia)}/${total}/${restantes}/${placa}/${decimos}/${escudo ?? ''}/${String(vinculos ?? '')}/${objetivo ?? ''}` : '';
    if (chave === this.ultimo) return;
    const anterior = this.ultimo.split('/');
    this.ultimo = chave;
    this.elemento.hidden = !visivel;
    this.elemento.dataset.travado = String(travado);
    if (!visivel) return;
    const texto = t('hud.alvo', { nome: alvo.nome, nivel: alvo.nivel });
    this.nome.textContent = distancia === null ? texto : texto + ' · ' + String(distancia) + (distancia === 1 ? ' casa' : ' casas');
    if (grau) this.nome.append(seloFerreiro(grau));
    this.ficha.hidden = !temFicha;
    this.ficha.title = `Ver ${alvo.nome} no Monstruário`;
    this.ficha.setAttribute('aria-label', this.ficha.title);
    this.ficha.onclick = temFicha ? () => { this.inspecao?.abrirCriatura(alvo); } : null;
    const afinidade = this.descreverAfinidade(alvo);
    this.afinidade.hidden = !afinidade;
    this.afinidade.textContent = afinidade ?? '';
    if (alvo.afinidade) this.afinidade.dataset.elemento = alvo.afinidade.elemento;
    this.cadeado.hidden = !travado;
    const fracao = alvo.hp / Math.max(1, alvo.hpMax);
    this.preenchimento.style.width = `${fracao * 100}%`;
    this.vida.dataset.faixa = classeDoHp(fracao);
    this.placas.hidden = total <= 1 && !objetivo && !escudo;
    this.elemento.dataset.vinculo = escudo ? 'protegido' : objetivo ? 'objetivo' : '';
    this.vida.dataset.imune = this.placas.dataset.imune = String(decimos > 0);
    this.vida.dataset.placas = String(restantes > 0);
    this.vida.style.setProperty('--placas', String(total));
    this.vida.style.setProperty('--reserva', String(100 * (restantes - 1 + placa / capacidadeDaPlaca(alvo)) / total) + '%');
    if (escudo || objetivo) {
      const nomes = { torre: ['torre', 'torres'], pilar: ['pilar', 'pilares'], subchefe: ['tenente', 'tenentes'] };
      const aviso = escudo ? 'Imune · ' + (vinculos ? String(vinculos) + ' ' : '') + (nomes[escudo][vinculos === 1 ? 0 : 1] ?? '')
        : objetivo === 'subchefe' ? 'Tenente' : 'Reparável';
      this.placas.textContent = aviso;
      this.placas.title = escudo ? aviso + ' · Derrube os alvos dourados para atingir as placas' : 'Protege o chefe enquanto estiver de pé';
      this.placas.setAttribute('aria-label', this.placas.title);
    } else if (total > 1) {
      const prazo = decimos ? ' · Imune ' + (decimos / 10).toFixed(1).replace('.',',') + ' s' : '';
      const reserva = restantes ? String(placa) + '/' + String(capacidadeDaPlaca(alvo)) + ' PV' : '';
      this.placas.textContent = restantes ? String(restantes) + '/' + String(total) + (prazo || ' · ' + reserva) : 'Sem placas';
      this.placas.title = String(restantes) + ' de ' + String(total) + ' placas · ' + reserva + prazo;
      this.placas.setAttribute('aria-label',this.placas.title);
    }
    if (anterior[0] !== alvo.id || anterior[4] !== String(travado)) {
      this.anuncio.textContent = travado ? t('hud.alvoTravado', { nome: alvo.nome }) : texto;
    }
  }
}
