"""Parametry wilka: wymiary, punkty stawów (wspólne dla bryły i kości), paleta, ruch.

Układ: przód -Y, góra +Z, lewa strona wilka +X (sufiks _L / L), prawa -X (_R / P).
Wymiary kalibrowane na siatce: Skin + Subsurf zmniejsza promienie o ok. 8%.
"""
import math
from dataclasses import dataclass, field


@dataclass(frozen=True)
class ParamsWilk:
    # wymiary ze spec 5.2
    wys_klebu: float = 0.85
    dl_tulowia: float = 1.30
    dl_ogona: float = 0.45
    zad_y: float = 0.52                 # tylna krawędź zadu (czubek nosa = zad_y − dl_tulowia)
    # ogon: długości odcinków (suma = dl_ogona) i kąty w dół od poziomu
    ogon_odcinki: tuple = (0.16, 0.16, 0.13)
    ogon_katy: tuple = (40.0, 58.0, 68.0)      # 2026-12-03: gruba kita zwisa w dół, nie poziomo jak u lisa
    # promienie Skin (szerokość X, wysokość Z) — kształt sylwetki
    r: dict = field(default_factory=lambda: {
        'zad': (0.13, 0.15), 'zad_koniec': (0.09, 0.10), 'ledzwie': (0.10, 0.11), 'srodek': (0.12, 0.18),
        'klatka': (0.14, 0.26), 'klab': (0.13, 0.20), 'piers': (0.12, 0.18),
        # 2026-12-03: głowa wilka, nie charta — szeroka czaszka, masywny tępy pysk
        'szyja_1': (0.12, 0.15), 'szyja_2': (0.085, 0.13), 'glowa': (0.14, 0.12),
        'jarzmo': (0.05, 0.06),             # kości policzkowe: boczne narożniki „rombu” głowy
        'pysk': (0.075, 0.065), 'nos': (0.05, 0.045),
        # 2026-12-03: masywniejsze nogi i łapy (były „chartowe”)
        'ramie': (0.09, 0.10), 'lokiec': (0.06, 0.06), 'nadgarstek': (0.044, 0.038), 'lapa_p': (0.055, 0.035),
        'biodro': (0.11, 0.13), 'kolano': (0.08, 0.08), 'skok': (0.044, 0.038), 'lapa_t': (0.055, 0.035),
        'ogon_nasada': (0.06, 0.06), 'ogon': (0.10, 0.10), 'ogon_koniec': (0.04, 0.04),
    })
    # paleta HEX ze spec 5.3
    grzbiet: str = '#3C3E3B'
    grzbiet_jasny: str = '#4E4E49'
    boki: str = '#6D6A62'
    boki_jasne: str = '#8B8579'
    podbrzusze: str = '#A69E90'
    podbrzusze_jasne: str = '#BFB7A7'
    ciemne: str = '#1D1B1A'
    oczy: str = '#D89A36'               # uwaga deva #3: jaśniejszy bursztyn (spec 5.3: #C98A2E)
    paszcza: str = '#6E2C2B'
    kly: str = '#D6CEBC'
    # ruch (Task 7) — prędkość wyliczana z długości kroku i czasu cyklu
    dl_kroku_prowl: float = 0.30
    dl_kroku_galop: float = 0.40        # ograniczone zasięgiem przedniej nogi
    wys_kroku: float = 0.08
    wys_kroku_galop: float = 0.12
    obnizenie_prowl: float = 0.04       # skradanie: ciało niżej
    obnizenie_galop: float = 0.05
    pochylenie_glowy_prowl: float = 15.0


def punkty_stawow(p):
    """Jedno źródło pozycji: węzły grafu bryły i głowy/ogony kości."""
    nos_y = p.zad_y - p.dl_tulowia      # dl_tulowia = od czubka nosa do tyłu zadu (decyzja w ledgerze)
    pkt = {
        'zad': (0.0, p.zad_y, 0.60),
        # kręgosłup (od zadu do piersi)
        'zad_wezel': (0.0, 0.40, 0.60),
        'ledzwie': (0.0, 0.22, 0.64),
        'srodek': (0.0, 0.02, 0.61),
        'klatka': (0.0, -0.14, 0.57),
        'klab': (0.0, -0.22, 0.67),
        'piers': (0.0, -0.31, 0.58),
        # szyja i głowa
        'szyja_1': (0.0, -0.38, 0.74),
        'szyja_2': (0.0, -0.47, 0.80),
        'glowa': (0.0, -0.57, 0.83),
        'pysk': (0.0, -0.70, 0.77),
        'nos': (0.0, nos_y, 0.765),
        'zuchwa_0': (0.0, -0.60, 0.725),
        'zuchwa_1': (0.0, -0.75, 0.70),
        'wnetrze_0': (0.0, -0.61, 0.75),
        'wnetrze_1': (0.0, -0.72, 0.73),
        'kiel_gorny': (0.03, -0.745, 0.725),
        'kiel_dolny': (0.024, -0.725, 0.70),
        'kryza_y': (0.0, -0.40, 0.0),
        'policzek': (0.15, -0.575, 0.81),
    }
    for s, x in (('L', 1.0), ('P', -1.0)):
        pkt.update({
            f'ramie_{s}': (0.12 * x, -0.29, 0.48),
            f'lokiec_{s}': (0.12 * x, -0.20, 0.30),
            f'nadgarstek_{s}': (0.11 * x, -0.29, 0.10),
            f'lapa_P{s}': (0.11 * x, -0.34, 0.005),
            f'biodro_{s}': (0.10 * x, 0.38, 0.58),
            f'kolano_{s}': (0.12 * x, 0.25, 0.37),
            f'skok_{s}': (0.11 * x, 0.42, 0.19),
            f'lapa_T{s}': (0.11 * x, 0.34, 0.005),
            f'jarzmo_{s}': (0.15 * x, -0.585, 0.81),
            # oko na powierzchni głowy u nasady pyska (zmierzone promieniem na bryle; test_oczy_na_glowie)
            f'oko_{s}': (0.055 * x, -0.630, 0.852),
            f'ucho_{s}': (0.09 * x, -0.55, 0.89),
            f'ucho_czubek_{s}': (0.14 * x, -0.52, 1.02),
        })
    # ogon od górnej-tylnej krawędzi zadu, odcinki pod rosnącym kątem w dół
    x, y, z = 0.0, p.zad_y - 0.06, 0.66
    pkt['ogon_0'] = (x, y, z)
    for i, (dl, kat) in enumerate(zip(p.ogon_odcinki, p.ogon_katy), start=1):
        a = math.radians(kat)
        y, z = y + dl * math.cos(a), z - dl * math.sin(a)
        pkt[f'ogon_{i}'] = (x, y, z)
    return pkt
