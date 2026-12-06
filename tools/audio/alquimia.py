"""Sons do Alquimista (marco 60, 05/12/2026, D-215): o vidro que quebra, o giz que risca o círculo e o acorde que se
resolve ao liberar.

Sintetizados aqui, só com a biblioteca padrão, como os do Necromante (tools/audio/necromancia.py, de onde vêm o
envelope, os filtros e a gravação): WAV mono de 32 kHz com pico de -5 dBFS, determinísticos (semente fixa).

    python tools/audio/alquimia.py

Gera em public/audio/ e atualiza o manifesto (fonte `alquimia`, CC0, com `adaptacao`):
- alq_vidro-1/2: o frasco quebrando (o tinido agudo do vidro, o estalo e os cacos que tilintam depois);
- alq_giz-1/2: o giz riscando a pedra (o ruído áspero que agarra e solta), ao inscrever o círculo;
- alq_acorde-1/2: o acorde suspenso que se resolve, com timbre de sino, ao liberar o círculo.
"""

import hashlib
import json
import math
import random
from pathlib import Path

from necromancia import SAIDA, TAXA, PassaBaixa, envelope, eco, gravar


class PassaAlta:
    """O agudo: o sinal menos o grave de um polo."""

    def __init__(self, corte):
        self.grave = PassaBaixa(corte)

    def __call__(self, x):
        return x - self.grave(x)


def vidro(semente):
    rng = random.Random(semente)
    dur = 0.6
    s = [0.0] * int(dur * TAXA)
    # O tinido: parciais inarmônicas agudas que somem depressa.
    for f, g, queda in ((2900, 0.5, 22), (4310, 0.4, 28), (5870, 0.3, 34), (7020, 0.2, 40)):
        f *= rng.uniform(0.96, 1.04)
        for i in range(len(s)):
            t = i / TAXA
            s[i] += math.sin(2 * math.pi * f * t) * g * math.exp(-t * queda)
    # O estalo: ruído agudo curto.
    alta = PassaAlta(1500)
    for i in range(int(0.03 * TAXA)):
        s[i] += alta(rng.uniform(-1, 1)) * 1.4 * math.exp(-i / (0.006 * TAXA))
    # Os cacos: tilintares pequenos espalhados depois.
    for _ in range(rng.randint(6, 9)):
        inicio = int(rng.uniform(0.04, 0.4) * TAXA)
        f = rng.uniform(3500, 8000)
        g = rng.uniform(0.15, 0.35)
        for j in range(int(0.05 * TAXA)):
            if inicio + j >= len(s):
                break
            s[inicio + j] += math.sin(2 * math.pi * f * j / TAXA) * g * math.exp(-j / (0.008 * TAXA))
    return s


def giz(semente):
    rng = random.Random(semente)
    dur = 0.5
    s = []
    corpo = PassaBaixa(3800)
    alta = PassaAlta(900)
    fase = 0.0
    for i in range(int(dur * TAXA)):
        t = i / TAXA
        # O agarra-e-solta do giz: pulsos de 45 a 70 por segundo, irregulares.
        fase += 2 * math.pi * (45 + 25 * math.sin(t * 7 + semente)) / TAXA
        pega = 0.35 + 0.65 * max(0.0, math.sin(fase)) ** 3
        ruido = alta(corpo(rng.uniform(-1, 1)))
        s.append(ruido * 2.4 * pega * envelope(t, 0.02, dur, 0.12))
    return s


def sino(f, t):
    """Um tom de sino macio: a fundamental e duas parciais que somem antes."""
    return (math.sin(2 * math.pi * f * t) + 0.35 * math.sin(2 * math.pi * f * 2.01 * t) * math.exp(-t * 3)
            + 0.15 * math.sin(2 * math.pi * f * 3.02 * t) * math.exp(-t * 5))


def acorde(raiz):
    dur = 1.5
    troca = 0.32
    # Suspenso (raiz, quarta, quinta) que resolve na terça maior (raiz, terça, quinta, oitava).
    antes = (1.0, 4 / 3, 3 / 2)
    depois = (1.0, 5 / 4, 3 / 2, 2.0)
    s = []
    for i in range(int(dur * TAXA)):
        t = i / TAXA
        if t < troca:
            v = sum(sino(raiz * k, t) for k in antes) / len(antes) * envelope(t, 0.01, troca, 0.06)
        else:
            u = t - troca
            v = sum(sino(raiz * k, u) for k in depois) / len(depois) * math.exp(-u * 2.2) * min(1.0, u / 0.015)
        s.append(v)
    return eco(s, 0.13, 0.3, 2)


def main():
    sons = {
        'alq_vidro-1': vidro(601),
        'alq_vidro-2': vidro(602),
        'alq_giz-1': giz(701),
        'alq_giz-2': giz(702),
        'alq_acorde-1': acorde(392.0),
        'alq_acorde-2': acorde(349.2),
    }
    manifesto_caminho = SAIDA / 'manifesto.json'
    manifesto = json.loads(manifesto_caminho.read_text(encoding='utf-8'))
    manifesto['fontes']['alquimia'] = {
        'autor': 'Dungeons Dimensions',
        'titulo': 'Sons do Alquimista (sintetizados por tools/audio/alquimia.py)',
        'pagina': 'https://github.com/brun-after/Dungeons-Arena/blob/main/tools/audio/alquimia.py',
        'licenca': 'CC0-1.0',
        'licencaUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
    }
    script = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    for nome, amostras in sons.items():
        caminho, duracao = gravar(nome, amostras)
        manifesto['arquivos'][nome] = {
            'arquivo': caminho.name,
            'fonte': 'alquimia',
            'original': 'alquimia.py',
            'tipo': 'efeito',
            'duracao': round(duracao, 3),
            'sha256': hashlib.sha256(caminho.read_bytes()).hexdigest(),
            'originalSha256': script,
            'adaptacao': 'sintetizado: WAV mono de 32 kHz, pico de -5 dBFS',
        }
    for som in ('alq_vidro', 'alq_giz', 'alq_acorde'):
        manifesto['efeitos'][som] = [f'{som}-1', f'{som}-2']
    manifesto_caminho.write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
