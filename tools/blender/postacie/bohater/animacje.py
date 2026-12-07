"""Animacje bohatera etapu 1 (spec 4.6) jako funkcje czasu t ∈ [0, 1] + wtórny ruch płaszcza.

Obroty podawane wokół osi armatury (Poza.obroty_swiat): X — pochylenie / wymach (+ czubek kości w tył,
dla kości pionowej + pochyla w przód), Y — przechył / odwodzenie, Z — skręt (+ obraca przód w lewo, ku +X).
Każdy klip startuje z pozy bazowej (szkielet.poza_bazowa).
"""
import math

from ..wspolne.animacja import Klip, Poza, cel_chodu, gladko, klucze, wypal_klip
from .szkielet import konce_stop, nogi_bohatera, poza_bazowa, zgiecie_lokcia

TAU = 2 * math.pi
FAZY = {'L': 0.0, 'R': 0.5}
KOLUMNY = ('L', 'C', 'R')


def chod(p, nazwa):
    """(fazy, udział podparcia, długość kroku) — używane też w testach."""
    if nazwa == 'Walk':
        return FAZY, p.beta_walk, p.dl_kroku_walk
    return FAZY, p.beta_run, p.dl_kroku_run


def polacz(*slowniki):
    """Łączy słowniki obroty_swiat: listy obrotów tej samej kości są składane po kolei."""
    wynik = {}
    for s in slowniki:
        for k, v in s.items():
            wynik.setdefault(k, []).extend(v)
    return wynik


def ruch_plaszcza(tulow, t, petla, odchyl, amplituda, opoznienie=0.08):
    """Kości cloak_* (obroty_swiat). tulow(t) -> (pochylenie X [°], skręt Z [°]) tułowia.

    Rząd 1 kompensuje pochylenie tułowia z opóźnieniem (płaszcz wisi z barków i dziedziczy pochylenie:
    tułów w przód wychyla dół płaszcza w tył, tułów w tył — na nogi; dlatego −pochylenie) i odchyla się
    o `odchyl` od pionu świata (ruch do przodu); rzędy w dół falują; boczne kolumny lekko kontrują skręt.
    """
    def czas(x):
        return x % 1.0 if petla else max(x, 0.0)
    poch, skret = tulow(czas(t - opoznienie))
    wynik = {}
    for c in KOLUMNY:
        for r in (1, 2, 3):
            lista = []
            if r == 1:
                lista.append(('X', odchyl - poch))      # recenzja końcowa #1: było + (płaszcz w nogach)
                if c != 'C':
                    lista.append(('Z', -0.5 * skret))
            lista.append(('X', amplituda * r * math.sin(TAU * (t - 0.1 * r))))
            wynik[f'cloak_{c}_0{r}'] = lista
    return wynik


PRZOD_BIEGU = 0.35      # w biegu stopa ląduje blisko pod ciałem (35% kroku z przodu), odbija się daleko z tyłu


def _cel_biegu(t, faza, beta, dl, wys, spoczynek):
    """Bieg: podparcie od 0,35·dl z przodu do 0,65·dl z tyłu (stopa ląduje prawie pod ciałem — w zasięgu nogi),
    w przenoszeniu pięta najpierw wybija w górę za plecami, dopiero potem stopa idzie w przód (nie dreptanie)."""
    s = (t - faza) % 1.0
    if s < beta:
        dy = -PRZOD_BIEGU * dl + dl * s / beta
        return (spoczynek.x, spoczynek.y + dy, spoczynek.z)
    # tor stopy w przenoszeniu wg sekwencji biegu (docs/running.jpg): odbicie z tyłu -> pięta wysoko pod
    # pośladek -> kolano w przód, podudzie zwisa -> opadanie stopy przed lądowaniem (ułamki: dy · dl, dz · wys)
    w = (s - beta) / (1 - beta)
    tor = {0.0: {'p': ((1 - PRZOD_BIEGU), 0.0)}, 0.35: {'p': (0.45, 1.35)},
           0.70: {'p': (-0.10, 1.2)}, 1.0: {'p': (-PRZOD_BIEGU, 0.0)}}
    fy, fz = klucze(w, tor)['p']
    return (spoczynek.x, spoczynek.y + fy * dl, spoczynek.z + max(fz * wys, 0.0))


def _luk(k, a, b, przesun, wys):
    """Przeniesienie stopy łukiem między klatkami a..b: (dy, dz) jako ułamek drogi."""
    f = min(max((k - a) / (b - a), 0.0), 1.0)
    return przesun * gladko(f), wys * math.sin(math.pi * f)


def klipy_bohatera(p, dz=0.0):
    """dz: przesunięcie bryły do ziemi (siatka['dz']) — cele stóp w tej samej przestrzeni co armatura."""
    konce = konce_stop(p, dz)
    baza = poza_bazowa().obroty_swiat

    def cel(s, dy=0.0, dz=0.0, dx=0.0):
        k = konce[s]
        return (k.x + dx, k.y + dy, k.z + dz)

    # --- Idle_Explore -------------------------------------------------------------------------
    def idle(t):
        oddech = math.sin(TAU * 2 * t)
        ob = polacz(baza, {
            'clavicle_L': [('Y', -2 * oddech)], 'clavicle_R': [('Y', 2 * oddech)],
            'spine_03': [('X', -1.5 * oddech), ('Z', -7)],
            'head': [('Z', 12 * math.sin(TAU * t)), ('X', 3 * math.sin(TAU * 2 * t + 1))],
            'forearm_R': zgiecie_lokcia('R', -10),
        }, ruch_plaszcza(lambda x: (-1.5 * math.sin(TAU * 2 * x), 0.0), t, True, 0.0, 1.5))
        return Poza(obroty_swiat=ob, pelvis=(0, 0, -0.022 - 0.005 * (1 - math.cos(TAU * 2 * t))),
                    cele={'L': cel('L', -0.12), 'R': cel('R', 0.08)})

    # --- Walk / Run ---------------------------------------------------------------------------
    def chod_klip(nazwa):
        bieg = nazwa == 'Run'
        fazy, beta, dl = chod(p, nazwa)
        wys = p.wys_kroku_run if bieg else p.wys_kroku_walk
        obn = p.obnizenie_run if bieg else p.obnizenie_walk
        wymach = 35 if bieg else 25
        lokiec = -75 if bieg else -5         # + poza bazowa (−12): w biegu ~90°, pięść przy tułowiu
        # pochylenie biegu głównie z bioder (miednica), kręgosłup tylko lekko — inaczej „złamany w krzyżu”;
        # wektor miednica→szyja: lean_miednicy + 1,47·lean_kręgu
        # bieg: tułów prawie pionowy, ~9° (sekwencja biegu w docs/running.jpg)
        lean_m, lean_k = (6.0, 2.0) if bieg else (0.0, 0.0)
        kiwanie = 2.5 if bieg else 1.0          # tułów kiwa się w przód/tył 2× na cykl (w rytm kroków)
        opad = 4.0 if bieg else 3.0             # opadanie biodra nogi w powietrzu (przechył miednicy)
        # skręt bioder mały (chód „jak Travolta”), barki kontrują biodra i idą z ręką; głowa patrzy w przód
        skret_bioder, skret_barkow = (5, 10) if bieg else (3, 4)
        wymach_r = 0.5 * wymach if bieg else 0.25 * wymach

        def tulow(x):
            return lean_m + 1.47 * lean_k, skret_barkow * math.cos(TAU * x)

        def poza(t):
            c, s = math.cos(TAU * t), math.sin(TAU * t)
            kiw = kiwanie * math.cos(TAU * 2 * t)
            ob = polacz(baza, {
                # faza: t=0 lewa stopa z przodu (lewe biodro w przód), lewa ręka z tyłu (lewy bark w tył)
                'pelvis': [('X', lean_m), ('Z', -skret_bioder * c), ('Y', -opad * s)],
                'spine_01': [('X', lean_k + kiw)],
                'spine_02': [('X', lean_k), ('Y', 0.6 * opad * s)],
                'spine_03': [('X', lean_k), ('Z', skret_barkow * c), ('Y', 0.4 * opad * s)],
                'head': [('X', -0.6 * (lean_m + lean_k) - kiw), ('Z', -(skret_barkow - skret_bioder) * c)],
                'clavicle_L': [('Z', 3 * c)], 'clavicle_R': [('Z', 3 * c)],
                'upperarm_L': [('X', wymach * c)],
                'upperarm_R': [('X', -wymach_r * c)],
                # łokieć zgina się w osi stawu — ręce pracują w przód i w tył przy tułowiu, nie na boki
                'forearm_L': zgiecie_lokcia('L', lokiec),
                # ręka z mieczem luźniej zgięta: ostrze w przód i w dół, nie pionowo w górę
                'forearm_R': zgiecie_lokcia('R', -20 if bieg else lokiec),
                'hand_R': [('X', 25 if bieg else 0)],      # w biegu ostrze bardziej w dół (mieści się w klatce)
            # bieg 22° od pionu (wcześniej ~52° przez błąd znaku); mniej — wybijana pięta chowa się za płaszczem
            }, ruch_plaszcza(tulow, t, True, 22.0 if bieg else 8.0, 2.0 if bieg else 1.5))
            if bieg:    # odbicie: najniżej w połowie podparcia, najwyżej w fazie lotu
                bob = -0.025 * math.cos(TAU * 2 * (t - beta / 2))
            else:
                bob = 0.012 * math.cos(TAU * 2 * t)
            cele = {s: (_cel_biegu if bieg else cel_chodu)(t, fazy[s], beta, dl, wys, konce[s]) for s in 'LR'}
            return Poza(obroty_swiat=ob, pelvis=(0, 0, -obn + bob), cele=cele)
        return poza

    # --- Attack_Sword (20 klatek: 0..19) ------------------------------------------------------
    atak = {
        0: {'skret': (0.0,), 'poch': (0.0,), 'ramie': (0.0, -32.0, 0.0), 'przedr': (-15.0,), 'dlon': (0.0,),
            'lewe': (0.0,), 'pelvis': (0.0, 0.0, 0.0)},
        # Zamach wokół biodra utrzymuje sztych poniżej głowy i mieści się w kadrze 180 px.
        2: {'skret': (-10.0,), 'poch': (-2.0,), 'ramie': (-1.0, -56.0, -24.0), 'przedr': (-116.0,), 'dlon': (-31.0,),
            'lewe': (-8.0,), 'pelvis': (0.0, 0.02, -0.01)},
        5: {'skret': (-25.0,), 'poch': (-4.0,), 'ramie': (9.0, -51.0, -15.0), 'przedr': (-71.0,), 'dlon': (-40.0,),
            'lewe': (-15.0,), 'pelvis': (0.0, 0.04, -0.02)},
        # cięcie: ostrze w przód i w dół, mocno w poprzek ciała (w lewo) — mniej wysunięte do przodu
        9: {'skret': (12.0,), 'poch': (8.0,), 'ramie': (10.0, -26.0, 55.0), 'przedr': (-55.0,), 'dlon': (13.0,),
            'lewe': (25.0,), 'pelvis': (0.0, -0.10, -0.07)},
        12: {'skret': (14.0,), 'poch': (8.0,), 'ramie': (6.0, -32.0, 32.0), 'przedr': (-27.0,), 'dlon': (5.0,),
             'lewe': (25.0,), 'pelvis': (0.0, -0.10, -0.07)},
        19: {'skret': (0.0,), 'poch': (0.0,), 'ramie': (0.0, -32.0, 0.0), 'przedr': (-15.0,), 'dlon': (0.0,),
             'lewe': (0.0,), 'pelvis': (0.0, 0.0, 0.0)},
    }

    def atak_poza(t):
        k = t * 19
        w = klucze(k, atak)
        rx, ry, rz = w['ramie']
        ob = polacz({k_: v for k_, v in baza.items() if k_ not in ('upperarm_R', 'forearm_R')}, {
            'spine_02': [('X', w['poch'][0] / 2), ('Z', w['skret'][0])],
            'spine_03': [('X', w['poch'][0] / 2), ('Z', w['skret'][0])],
            'upperarm_R': [('Y', ry), ('X', rx), ('Z', rz)],
            'forearm_R': [('X', w['przedr'][0])],
            'hand_R': [('X', w['dlon'][0])],
            'upperarm_L': [('X', w['lewe'][0])],
        }, ruch_plaszcza(lambda x: (klucze(x * 19, atak)['poch'][0], klucze(x * 19, atak)['skret'][0] * 2),
                         t, False, 6.0, 1.0))
        if k <= 12:
            dy, dz = _luk(k, 5, 9, -p.wypad, 0.08)
        else:
            dy, dz = _luk(k, 13, 19, p.wypad, 0.06)
            dy -= p.wypad
        return Poza(obroty_swiat=ob, pelvis=w['pelvis'], cele={'L': cel('L', dy, dz), 'R': cel('R')})

    # --- Hit_Recoil (12 klatek: 0..11) --------------------------------------------------------
    traf = {0: {'s2': (0.0,), 's3': (0.0,), 'glowa': (0.0,), 'ramie': (-32.0,), 'pelvis': (0.0, 0.0, 0.0)},
            3: {'s2': (-7.0,), 's3': (-8.0,), 'glowa': (-20.0,), 'ramie': (0.0,), 'pelvis': (0.0, 0.06, -0.02)},
            11: {'s2': (0.0,), 's3': (0.0,), 'glowa': (0.0,), 'ramie': (-32.0,), 'pelvis': (0.0, 0.0, 0.0)}}

    def traf_poza(t):
        k = t * 11
        w = klucze(k, traf)
        ob = polacz({k_: v for k_, v in baza.items() if k_ != 'upperarm_R'}, {
            'spine_02': [('X', w['s2'][0])], 'spine_03': [('X', w['s3'][0])], 'head': [('X', w['glowa'][0])],
            'upperarm_R': [('Y', w['ramie'][0])],
        }, ruch_plaszcza(lambda x: (klucze(x * 11, traf)['s2'][0] + klucze(x * 11, traf)['s3'][0], 0.0),
                         t, False, 0.0, 1.0))
        if k <= 5:
            dy, dz = _luk(k, 1, 4, 0.15, 0.06)
        else:
            dy, dz = _luk(k, 6, 10, -0.15, 0.05)
            dy += 0.15
        return Poza(obroty_swiat=ob, pelvis=w['pelvis'], cele={'L': cel('L'), 'R': cel('R', dy, dz)})

    # --- Death_Collapse (24 klatki: 0..23), fazy jak upadek wilka -------------------------------
    # Pada w przód i lekko na lewy bok, ląduje na brzuchu: płaszcz przykrywa plecy. Przy czystym upadku
    # na bok płat za plecami zostaje pionową „ścianą” (obrót wokół osi Y nie kładzie płaszczyzny XZ).
    def smierc(t):
        k = t * 23
        cios = math.sin(math.pi * min(max(k / 4, 0.0), 1.0))
        kolana = gladko((k - 2) / 7)
        x = min(max((k - 8) / 8, 0.0), 1.0)
        kat = 90.0 * x * x                                   # ease-in: pada coraz szybciej
        po = max(k - 16, 0.0)
        if po > 0:
            kat += 6.0 * math.sin(math.pi * po / 3) * math.exp(-po / 2.5)       # odbicie
        wiotko = gladko((k - 15) / 7)
        glowa = gladko((k - 12) / 8)
        ob = polacz(baza, {
            'pelvis': [('X', 10 * kolana + 0.85 * kat), ('Y', kat / 9)],
            'spine_02': [('X', 8 * kolana - 6 * wiotko)],
            'neck_01': [('X', -12 * cios + 10 * kolana - 25 * glowa), ('Z', 30 * glowa)],   # głowa w bok na ziemi
            'head': [('X', -10 * cios - 10 * glowa)],
            # nogi prostują się po upadku (leży, stopy nie sterczą)
            'thigh_L': [('X', -75 * kolana + 75 * wiotko)], 'thigh_R': [('X', -70 * kolana + 62 * wiotko)],
            'calf_L': [('X', 110 * kolana - 100 * wiotko)], 'calf_R': [('X', 105 * kolana - 85 * wiotko)],
            # ręce wzdłuż ciała; miecz wyrównany z przedramieniem leży płasko przy nodze (nie wbity sztychem,
            # nie wyrzucony daleko przed głowę — leżąca postać mieści się w klatce)
            'upperarm_R': [('X', 10 * x), ('Y', -15 * wiotko)], 'upperarm_L': [('X', 10 * x), ('Y', 20 * wiotko)],
            'forearm_R': [('X', 5 * x)], 'forearm_L': [('X', -20 * wiotko)],
            'hand_R': [('X', 47 * x + 23 * wiotko)],
        }, ruch_plaszcza(lambda x: (0.0, 0.0), t, False, 0.0, 1.0),     # leżąc płaszcz nie kompensuje pochylenia
            # Pierwszy rząd zostaje nad biodrami, końcówka opada niżej ku nogom.
            {f'cloak_{c}_0{r}': [('X', -a * wiotko)] for c in KOLUMNY for r, a in ((1, 1), (2, 6), (3, 4))})
        return Poza(obroty_swiat=ob, pelvis=(0.0, -0.16 * x, 0.0))    # leżąca postać wyśrodkowana w klatce

    return [Klip('Idle_Explore', 48, True, idle), Klip('Walk', 24, True, chod_klip('Walk')),
            Klip('Run', 16, True, chod_klip('Run')), Klip('Attack_Sword', 20, False, atak_poza),
            Klip('Hit_Recoil', 12, False, traf_poza), Klip('Death_Collapse', 24, False, smierc, do_ziemi=True)]


def wypal_wszystkie(arm, p, u, siatka):
    nogi = nogi_bohatera()
    return [wypal_klip(arm, nogi, k, u, siatka) for k in klipy_bohatera(p, siatka.get('dz', 0.0))]
