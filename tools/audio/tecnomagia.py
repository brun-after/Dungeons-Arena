"""Sons do Artífice (marco 63, 23/12/2026, D-236): a catraca que encaixa a peça, o vapor da máquina e a sucata que cai.

Sintetizados aqui, só com a biblioteca padrão, como os do Alquimista (tools/audio/alquimia.py) e os do Necromante (de
onde vêm o envelope, os filtros e a gravação): WAV mono de 32 kHz com pico de -5 dBFS, determinísticos (semente fixa).

    python tools/audio/tecnomagia.py

Gera em public/audio/ e atualiza o manifesto (fonte `tecnomagia`, CC0, com `adaptacao`):
- tec_encaixe-1/2: os dentes da catraca que aceleram e o latão que trava (vestir, plantar, encaixar, entrar);
- tec_vapor-1/2: o baque do pistão e o jato de vapor (a máquina se monta, salta ou se abre);
- tec_sucata-1/2: a peça que cede e as engrenagens que caem e rolam (desmontar, quebrar, desabar).
"""

import hashlib
import json
import math
import random
from pathlib import Path

from alquimia import PassaAlta
from necromancia import SAIDA, TAXA, PassaBaixa, envelope, gravar


def latao(s, inicio, f, g, queda, rng):
    """Uma batida de latão: parciais inarmônicas que somem depressa, com o estalo do contato."""
    for k, peso in ((1.0, 1.0), (1.51, 0.6), (2.34, 0.42), (3.77, 0.25)):
        w = 2 * math.pi * f * k * rng.uniform(0.985, 1.015)
        for j in range(int(5.5 / queda * TAXA)):
            i = inicio + j
            if i >= len(s):
                break
            t = j / TAXA
            s[i] += math.sin(w * t) * g * peso * math.exp(-t * queda * (0.7 + 0.3 * k))
    alta = PassaAlta(2200)
    for j in range(int(0.006 * TAXA)):
        if inicio + j < len(s):
            s[inicio + j] += alta(rng.uniform(-1, 1)) * g * 0.9 * math.exp(-j / (0.0015 * TAXA))


def encaixe(semente):
    rng = random.Random(semente)
    s = [0.0] * int(0.62 * TAXA)
    # Os dentes: cada um mais perto do outro.
    t, passo = 0.0, 0.062
    for i in range(5):
        latao(s, int(t * TAXA), 1850 + 90 * i, 0.22 + 0.03 * i, 75, rng)
        t += passo
        passo *= 0.8
    # A trava: o latão grosso que fecha, com o corpo grave da peça.
    latao(s, int(t * TAXA), 610 if semente % 2 else 560, 0.75, 13, rng)
    ini = int(t * TAXA)
    for j in range(int(0.12 * TAXA)):
        u = j / TAXA
        s[ini + j] += math.sin(2 * math.pi * (150 - 420 * u) * u) * 0.7 * math.exp(-u * 32)
    return s


def vapor(semente):
    rng = random.Random(semente)
    dur = 0.95
    s = []
    corpo, alta = PassaBaixa(5200), PassaAlta(1100)
    grave = PassaBaixa(210)
    for i in range(int(dur * TAXA)):
        t = i / TAXA
        # O baque do pistão, e por cima o jato que abre depressa e se esvai com um tremor de válvula.
        baque = math.sin(2 * math.pi * (92 - 60 * t) * t) * math.exp(-t * 17) + grave(rng.uniform(-1, 1)) * 2.2 * math.exp(-t * 24)
        u = max(0.0, t - 0.05)
        jato = alta(corpo(rng.uniform(-1, 1))) * envelope(u, 0.05, dur - 0.05, 0.5) * math.exp(-u * 2.9)
        jato *= 0.84 + 0.16 * math.sin(2 * math.pi * 31 * t)
        s.append(baque * 0.95 + jato * 1.25)
    return s


def sucata(semente):
    rng = random.Random(semente)
    s = [0.0] * int(1.05 * TAXA)
    # A peça cede: um rangido curto e o tombo.
    latao(s, 0, 330, 0.7, 11, rng)
    latao(s, int(0.035 * TAXA), 470, 0.45, 16, rng)
    # As engrenagens: cada uma quica três vezes, mais depressa e mais baixo.
    for _ in range(6):
        t, passo, g = rng.uniform(0.09, 0.4), rng.uniform(0.1, 0.17), rng.uniform(0.2, 0.36)
        f = rng.uniform(1100, 2700)
        for _ in range(4):
            if t < 1.0:
                latao(s, int(t * TAXA), f * rng.uniform(0.98, 1.02), g, 34, rng)
            t += passo
            passo *= 0.62
            g *= 0.6
    return s


def main():
    sons = {
        'tec_encaixe-1': encaixe(811),
        'tec_encaixe-2': encaixe(812),
        'tec_vapor-1': vapor(821),
        'tec_vapor-2': vapor(822),
        'tec_sucata-1': sucata(831),
        'tec_sucata-2': sucata(832),
    }
    manifesto_caminho = SAIDA / 'manifesto.json'
    manifesto = json.loads(manifesto_caminho.read_text(encoding='utf-8'))
    manifesto['fontes']['tecnomagia'] = {
        'autor': 'Dungeons Dimensions',
        'titulo': 'Sons do Artífice (sintetizados por tools/audio/tecnomagia.py)',
        'pagina': 'https://github.com/brun-after/Dungeons-Arena/blob/main/tools/audio/tecnomagia.py',
        'licenca': 'CC0-1.0',
        'licencaUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
    }
    script = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    for nome, amostras in sons.items():
        caminho, duracao = gravar(nome, amostras)
        manifesto['arquivos'][nome] = {
            'arquivo': caminho.name,
            'fonte': 'tecnomagia',
            'original': 'tecnomagia.py',
            'tipo': 'efeito',
            'duracao': round(duracao, 3),
            'sha256': hashlib.sha256(caminho.read_bytes()).hexdigest(),
            'originalSha256': script,
            'adaptacao': 'sintetizado: WAV mono de 32 kHz, pico de -5 dBFS',
        }
    for som in ('tec_encaixe', 'tec_vapor', 'tec_sucata'):
        manifesto['efeitos'][som] = [f'{som}-1', f'{som}-2']
    manifesto_caminho.write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
