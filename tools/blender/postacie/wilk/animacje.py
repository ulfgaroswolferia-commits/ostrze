"""Animacje wilka etapu 1 (spec 5.6) jako funkcje czasu t ∈ [0, 1].

Znaki obrotów (lokalna oś X kości ≈ światowa X): dla kości skierowanych do przodu (kręgosłup, szyja,
głowa, żuchwa) +X opuszcza czubek; dla ogona +X podnosi czubek; +Z obraca czubek w stronę -X.
"""
import math

from mathutils import Vector

from ..wspolne.animacja import Klip, Poza, wypal_klip
from ..wspolne.animacja import cel_chodu as _cel_chodu
from ..wspolne.animacja import gladko as _gladko
from ..wspolne.animacja import klucze as _klucze
from .szkielet import konce_lap, nogi_wilka

TAU = 2 * math.pi

# chody: fazy łap (ułamek cyklu), udział podparcia
FAZY_PROWL = {'LH': 0.0, 'LF': 0.25, 'RH': 0.5, 'RF': 0.75}
FAZY_GALOP = {'LH': 0.0, 'RH': 0.1, 'RF': 0.45, 'LF': 0.55}     # galop rotacyjny
BETA_PROWL, BETA_GALOP = 0.65, 0.3


def chod(p, nazwa):
    """(fazy, udział podparcia, długość kroku) chodu — używane też w testach."""
    if nazwa == 'Walk_Prowl':
        return FAZY_PROWL, BETA_PROWL, p.dl_kroku_prowl
    return FAZY_GALOP, BETA_GALOP, p.dl_kroku_galop


def _ogon_kolysanie(t, amp, czest=1):
    return {'tail_01': (0, 0, amp * math.sin(TAU * czest * t)),
            'tail_02': (0, 0, 1.2 * amp * math.sin(TAU * czest * t - 0.7)),
            'tail_03': (0, 0, 1.4 * amp * math.sin(TAU * czest * t - 1.4))}


def klipy_wilka(p):
    konce = konce_lap(p)

    def idle(t):
        oddech = math.sin(TAU * 2 * t)
        ob = {'spine_02': (1.5 * oddech, 0, 0), 'spine_03': (-1.0 * oddech, 0, 0),
              'neck_01': (-6 + 2 * math.sin(TAU * t), 0, 0),
              'head': (2 * math.sin(TAU * 4 * t), 0, 5 * math.sin(TAU * t)),
              'ear_L': (6 * max(0.0, math.sin(TAU * 3 * t)), 0, 0),
              'ear_R': (6 * max(0.0, math.sin(TAU * 3 * t + 1.0)), 0, 0)}
        ob.update(_ogon_kolysanie(t, 10, 2))
        return Poza(obroty=ob, cele={n: tuple(v) for n, v in konce.items()})

    def prowl(t):
        ob = {'neck_01': (p.pochylenie_glowy_prowl * 0.7, 0, 0),
              'head': (p.pochylenie_glowy_prowl * 0.3 + 2 * math.sin(TAU * 2 * t), 0, 0),
              'spine_02': (0, 0, 3 * math.sin(TAU * t))}
        ob.update(_ogon_kolysanie(t, 6))
        cele = {n: _cel_chodu(t, FAZY_PROWL[n], BETA_PROWL, p.dl_kroku_prowl, p.wys_kroku, konce[n])
                for n in konce}
        return Poza(obroty=ob, pelvis=(0, 0, -p.obnizenie_prowl + 0.01 * math.cos(TAU * 2 * t)), cele=cele)

    def galop(t):
        zgiecie = math.sin(TAU * (t - 0.2))           # + zebranie, - wyprost
        ob = {'spine_01': (5 * zgiecie, 0, 0), 'spine_02': (4 * zgiecie, 0, 0), 'spine_03': (3 * zgiecie, 0, 0),
              'neck_01': (-8 * zgiecie, 0, 0), 'head': (-4 * zgiecie, 0, 0),
              'tail_01': (-10 + 12 * math.sin(TAU * t - 1.0), 0, 0), 'tail_02': (8 * math.sin(TAU * t - 1.8), 0, 0)}
        cele = {n: _cel_chodu(t, FAZY_GALOP[n], BETA_GALOP, p.dl_kroku_galop, p.wys_kroku_galop, konce[n])
                for n in konce}
        return Poza(obroty=ob, pelvis=(0, 0, -p.obnizenie_galop + 0.015 * math.sin(TAU * 2 * t)), cele=cele)

    zero = {k: (0.0, 0.0, 0.0) for k in ('pelvis', 'spine', 'neck', 'head', 'ears', 'przod', 'tyl')}
    atak_klucze = {
        0: dict(zero),
        4: {**zero, 'pelvis': (0.0, 0.06, -0.10), 'neck': (12.0, 0, 0), 'ears': (-30.0, 0, 0),
            'spine': (-4.0, 0, 0), 'tyl': (0.0, 0.0, 0.0)},
        8: {**zero, 'pelvis': (0.0, -0.30, 0.10), 'neck': (-6.0, 0, 0), 'head': (-6.0, 0, 0), 'ears': (-30.0, 0, 0),
            'spine': (3.0, 0, 0), 'przod': (0.0, -0.45, 0.25), 'tyl': (0.0, 0.05, 0.12)},
        11: {**zero, 'pelvis': (0.0, -0.30, -0.04), 'neck': (6.0, 0, 0), 'ears': (-20.0, 0, 0),
             'przod': (0.0, -0.30, 0.0), 'tyl': (0.0, -0.20, 0.0)},
        19: dict(zero),
    }

    def atak(t):
        k = t * 19
        w = _klucze(k, atak_klucze)
        szczeka = 38.0 * (_gladko((k - 4) / 2) - _gladko((k - 10) / 2))
        ob = {'spine_02': w['spine'], 'neck_01': w['neck'], 'head': w['head'], 'jaw': (szczeka, 0, 0),
              'ear_L': w['ears'], 'ear_R': w['ears']}
        cele = {}
        for n, v in konce.items():
            d = Vector(w['przod'] if n.endswith('F') else w['tyl'])
            if k > 11:      # powrót po lądowaniu: krok wstecz w łuku (przód 11–15, tył 15–19), bez ślizgu po ziemi
                a, b = (11, 15) if n.endswith('F') else (15, 19)
                start = Vector(atak_klucze[11]['przod'] if n.endswith('F') else atak_klucze[11]['tyl'])
                f = min(max((k - a) / (b - a), 0.0), 1.0)
                d = start * (1 - _gladko(f)) + Vector((0, 0, p.wys_kroku * math.sin(math.pi * f)))
            cele[n] = tuple(v + d)
        return Poza(obroty=ob, pelvis=w['pelvis'], cele=cele)

    traf_klucze = {0: {'pelvis': (0, 0, 0), 'kark': (0, 0, 0), 'lapa': (0, 0, 0)},
                   3: {'pelvis': (0, 0.06, 0.0), 'kark': (-14.0, 0, 10.0), 'lapa': (0, 0.04, 0.12)},
                   11: {'pelvis': (0, 0, 0), 'kark': (0, 0, 0), 'lapa': (0, 0, 0)}}

    def trafienie(t):
        w = _klucze(t * 11, traf_klucze)
        ob = {'spine_03': (w['kark'][0] * 0.5, 0, 0), 'neck_01': w['kark'], 'head': (w['kark'][0] * 0.6, 0, 0)}
        cele = {n: tuple(v) for n, v in konce.items()}
        cele['LF'] = tuple(konce['LF'] + Vector(w['lapa']))
        return Poza(obroty=ob, pelvis=w['pelvis'], cele=cele)

    def smierc(t):
        """Upadek w fazach z przesunięciem (2026-12-03: wcześniej sztywny przewrót „jak zabawka”).

        kl 0–3 cios (głowa w górę), 1–7 uginają się tylne nogi, 4–10 przednie i klatka opada,
        8–15 przewrót na bok przyspiesza (grawitacja), 15–21 odbicie i wiotczenie; głowa i ogon spóźnione.
        """
        k = t * 21
        cios = math.sin(math.pi * min(max(k / 4, 0.0), 1.0))
        tyl = _gladko((k - 1) / 6)
        przod = _gladko((k - 4) / 6)
        x = min(max((k - 8) / 7, 0.0), 1.0)
        kat = 90.0 * x * x                                   # ease-in: spada coraz szybciej
        po = max(k - 15, 0.0)
        kat += 7.0 * math.sin(math.pi * po / 3) * math.exp(-po / 2.5) if po > 0 else 0.0   # odbicie
        wiotko = _gladko((k - 14) / 6)                       # po uderzeniu nogi się rozluźniają
        glowa_opad = _gladko((k - 12) / 7)                   # głowa ląduje po ciele
        glowa_odbicie = 6 * math.sin(math.pi * min(max((k - 18) / 3, 0.0), 1.0))
        skret = -10 * math.sin(math.pi * x)                  # przód spóźnia się za zadem w przewrocie
        ob = {'spine_02': (4 * przod, skret * 0.5, 0), 'spine_03': (6 * przod, skret, 0),
              'neck_01': (-14 * cios + 18 * przod + 10 * glowa_opad, 0, 8 * glowa_opad),
              'head': (-8 * cios + 15 * glowa_opad - glowa_odbicie, 0, 0),
              'jaw': (12 * wiotko, 0, 0),
              'tail_01': (-25 * tyl - 10 * wiotko, 0, 12 * wiotko), 'tail_02': (-10 * wiotko, 0, 8 * wiotko)}
        for s, z in (('L', 1.0), ('R', -1.0)):    # strony różnią się, żeby nogi nie pracowały jak lustrzane
            ob[f'upper_arm_{s}'] = (45 * przod - (15 + 5 * z) * wiotko, 0, 0)
            ob[f'forearm_{s}'] = (-90 * przod + (35 + 10 * z) * wiotko, 0, 0)
            ob[f'thigh_{s}'] = (-35 * tyl + (10 - 4 * z) * wiotko, 0, 0)
            ob[f'shin_{s}'] = (80 * tyl - (30 + 8 * z) * wiotko, 0, 0)
        # wysokość ciała ustawia wypal_klip (do_ziemi): najniższy punkt siatki zawsze na ziemi
        return Poza(obroty=ob, obroty_swiat={'pelvis': [('Y', -kat)]})   # przewrót wokół osi -Y armatury

    return [Klip('Idle_Alert', 48, True, idle), Klip('Walk_Prowl', 24, True, prowl),
            Klip('Run_Gallop', 14, True, galop), Klip('Attack_Bite_Pounce', 20, False, atak),
            Klip('Hit_Recoil', 12, False, trafienie), Klip('Death_Collapse', 22, False, smierc, do_ziemi=True)]


def wypal_wszystkie(arm, p, u, siatka):
    nogi = nogi_wilka()
    return [wypal_klip(arm, nogi, k, u, siatka) for k in klipy_wilka(p)]
