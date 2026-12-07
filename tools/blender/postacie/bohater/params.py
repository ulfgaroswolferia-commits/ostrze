"""Parametry bohatera: wymiary, punkty stawów (wspólne dla bryły i kości), barwy, ruch.

Układ: przód -Y, góra +Z, lewa strona postaci +X (sufiks L), prawa -X (sufiks P).
Poza spoczynkowa „A”: ramiona 40° od tułowia, łokcie ugięte 10° w przód.
Wymiary kalibrowane na siatce: Skin + Subsurf zmniejsza promienie o ok. 8%.
"""
import math
from dataclasses import dataclass, field

from mathutils import Vector


@dataclass(frozen=True)
class ParamsBohater:
    wzrost: float = 1.80
    # miecz: głowica 0.04 + rękojeść 0.17 + jelec 0.04 + ostrze 0.80 = 1.05
    dl_glowicy: float = 0.04
    dl_rekojesci: float = 0.17
    gr_jelca: float = 0.04
    dl_ostrza: float = 0.80
    szer_jelca: float = 0.20
    kat_miecza: float = 30.0          # ostrze w przód i w dół, stopnie pod poziom
    kat_ramion: float = 40.0          # poza A: ramię od pionu
    # promienie Skin (szerokość X, głębokość Y dla pionowych łańcuchów)
    # 2026-12-03 (uwaga użytkownika: „patyczak z zapałek”): masywniejszy tułów, barki, kończyny, dłonie i stopy
    r: dict = field(default_factory=lambda: {
        'miednica': (0.17, 0.115), 'kregoslup_1': (0.16, 0.11), 'kregoslup_2': (0.18, 0.12),
        'kregoslup_3': (0.20, 0.13), 'szyja': (0.052, 0.065), 'podbrodek': (0.046, 0.05),
        'glowa': (0.088, 0.098), 'czubek': (0.062, 0.062),
        'bark': (0.08, 0.08), 'lokiec': (0.055, 0.055), 'nadgarstek': (0.04, 0.04),
        # dłoń płaska i smukła (była grubą kulą — „rękawica”)
        'dlon': (0.043, 0.022), 'palce': (0.036, 0.018),
        'biodro': (0.10, 0.10), 'kolano': (0.066, 0.066), 'kostka': (0.05, 0.05),
        'pieta': (0.045, 0.04), 'palce_stopy': (0.055, 0.04),
    })
    # barwy (spec 4.3 + decyzja 12 planu 1B)
    skora: str = '#C59B7B'
    skora_cien: str = '#8A644B'
    skora_ciemna: str = '#3A2B20'
    skora_ciemna_jasna: str = '#523B2B'
    kaftan: str = '#3D2C20'             # ciemny jak na obrazku referencyjnym (prawie czarnobrązowy)
    pas: str = '#1C140F'                # wyraźnie ciemniejszy od pikowanego kaftana (czytelny w 88 px)
    spodnie: str = '#2F2F2C'            # ciemnografitowa wełna (obrazek referencyjny)
    buty: str = '#4E3524'               # brązowa skóra — od spodni odcina barwa i połysk (uwaga użytkownika)
    karwasze: str = '#463326'
    plaszcz: str = '#2D302B'
    plaszcz_jasny: str = '#43463F'
    stal: str = '#8E959B'
    stal_cien: str = '#4A5056'
    drewno: str = '#5B402A'
    wlosy: str = '#1D1B1A'
    # strefy materiału (wysokości w pozie spoczynkowej, przed dosunięciem do ziemi)
    pas_z: float = 1.04
    pas_szer: float = 0.07              # szerokość pasa (+20% względem realizmu, spec 3.1)
    kaftan_dol: float = 0.76            # kaftan (i jego poły) schodzi do połowy uda
    # poły kaftana: bryła poniżej pasa rozszerzająca się w dół (sylwetka stroju, nie obcisłe body)
    poly_dol: float = 0.78
    poly_r_gora: tuple = (0.185, 0.13)
    poly_r_dol: tuple = (0.245, 0.175)
    kolnierz_z: float = 1.56            # powyżej: skóra twarzy (barki i szyja w kaftanie — nie „suknia balowa”)
    stojka_z: tuple = (1.49, 1.575)     # dół, góra stójki
    stojka_r: tuple = (0.072, 0.07)     # promień u góry (X, Y)
    stojka_r_dol: tuple = (0.085, 0.082)
    # pelerynka: płaszcz zarzucony na barki — profil (z, rx, ry) od szyi przez wierzch barków do krótkiego
    # opadu; przód otwarty (jak na obrazku referencyjnym)
    pelerynka_profil: tuple = ((1.545, 0.095, 0.085), (1.525, 0.19, 0.13), (1.49, 0.265, 0.165),
                               (1.44, 0.295, 0.185), (1.395, 0.315, 0.20))
    pelerynka_otwarcie: float = 130.0
    buty_z: float = 0.43
    pikowanie: float = 0.065            # wielkość rombu pikowania [m] — drobne, tylko na tułowiu
    # ruch (decyzja 6) — wykonawca stroi w granicach test_zasieg_ik
    # 2026-12-03: z odbiciem z palców (Noga.przetaczanie) dłuższy krok i miednica wyżej — bez „dreptania”
    dl_kroku_walk: float = 0.60
    obnizenie_walk: float = 0.03
    wys_kroku_walk: float = 0.09
    beta_walk: float = 0.60
    dl_kroku_run: float = 0.70          # droga stopy w podparciu (krok z fazą lotu jest dłuższy)
    obnizenie_run: float = 0.02         # w biegu się nie kuca: noga podporowa prawie prosta (docs/running.jpg)
    wys_kroku_run: float = 0.25         # pięta w przenoszeniu do ~0,4 m (pod pośladek)
    beta_run: float = 0.30
    pochylenie_run: float = 9.0         # spec 4.6: ~12°; sekwencja biegu: tułów prawie pionowy
    wypad: float = 0.30


def kierunek_miecza(p):
    a = math.radians(p.kat_miecza)
    return Vector((0.0, -math.cos(a), -math.sin(a)))


def punkty_stawow(p):
    """Jedno źródło pozycji: węzły bryły i głowy/ogony kości (poza A, przed dosunięciem do ziemi)."""
    pkt = {
        'miednica': (0.0, 0.0, 0.98), 'kregoslup_1': (0.0, 0.0, 1.08), 'kregoslup_2': (0.0, 0.0, 1.22),
        'kregoslup_3': (0.0, 0.0, 1.36), 'szyja': (0.0, 0.0, 1.52), 'podbrodek': (0.0, -0.035, 1.555),
        'glowa': (0.0, 0.0, 1.665), 'czubek': (0.0, 0.01, 1.765),
    }
    ar = math.radians(p.kat_ramion)
    ramie = Vector((math.sin(ar), 0.0, -math.cos(ar)))
    przedramie = Vector((math.sin(ar), -math.sin(math.radians(10)), -math.cos(ar))).normalized()
    for s, x in (('L', 1.0), ('P', -1.0)):
        def lustro(v):
            return (v[0] * x, v[1], v[2])
        bark = Vector((0.21, 0.0, 1.43))
        lokiec = bark + 0.30 * ramie
        nadgarstek = lokiec + 0.26 * przedramie
        dlon = nadgarstek + 0.07 * przedramie
        palce = nadgarstek + 0.15 * przedramie
        kciuk = dlon + Vector((-0.015, -0.055, 0.02))
        pkt.update({
            f'obojczyk_{s}': lustro((0.03, 0.0, 1.43)), f'bark_{s}': lustro(bark), f'lokiec_{s}': lustro(lokiec),
            f'nadgarstek_{s}': lustro(nadgarstek), f'dlon_{s}': lustro(dlon), f'palce_{s}': lustro(palce),
            f'kciuk_{s}': lustro(kciuk),
            f'biodro_{s}': lustro((0.10, 0.0, 0.94)), f'kolano_{s}': lustro((0.10, -0.01, 0.50)),
            f'kostka_{s}': lustro((0.10, 0.04, 0.08)), f'pieta_{s}': lustro((0.10, 0.10, 0.005)),
            f'palce_stopy_{s}': lustro((0.10, -0.13, 0.005)),
        })
    # płaszcz: kolumny L/C/R, rzędy 0 (barki) .. 3 (połowa łydki); boki za ramionami
    rzedy = (1.42, 1.08, 0.70, 0.32)
    for r, z in enumerate(rzedy):
        f = r / 3
        pkt[f'plaszcz_C_{r}'] = (0.0, 0.20 + 0.06 * f, z)
        pkt[f'plaszcz_L_{r}'] = (0.27 + 0.06 * f, 0.13 + 0.05 * f, z)
        pkt[f'plaszcz_R_{r}'] = (-(0.27 + 0.06 * f), 0.13 + 0.05 * f, z)
    # miecz w prawej dłoni (środek rękojeści = środek dłoni)
    d = kierunek_miecza(p)
    dlon = Vector(pkt['dlon_P'])
    jelec = dlon + d * (p.dl_rekojesci / 2 + p.gr_jelca / 2)
    pkt['rekojesc'] = tuple(dlon)
    pkt['jelec'] = tuple(jelec)
    pkt['koniec_ostrza'] = tuple(jelec + d * (p.gr_jelca / 2 + p.dl_ostrza))
    pkt['glowica'] = tuple(dlon - d * (p.dl_rekojesci / 2 + p.dl_glowicy))
    # pochwa przy lewym biodrze, odchylona do tyłu o 25°
    a = math.radians(25)
    gora = Vector((0.25, 0.06, 0.97))       # poza połami kaftana
    pkt['pochwa_gora'] = tuple(gora)
    pkt['pochwa_dol'] = tuple(gora + 0.82 * Vector((0.0, math.sin(a), -math.cos(a))))
    return pkt
