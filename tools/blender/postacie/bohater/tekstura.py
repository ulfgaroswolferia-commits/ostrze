"""Materiały bohatera: `ubranie` (strefy na jednej bryle ciała), `plaszcz`, proste `wlosy`, `stal`, `skora_ciemna`.

Maski liczone z `poz0` (pozycja spoczynkowa po dosunięciu do ziemi), więc punkty z punkty_stawow dostają `dz`.
"""
import math

from mathutils import Vector

from ..wspolne import material as M
from .params import kierunek_miecza, punkty_stawow

SLOTY = ('ubranie', 'plaszcz', 'wlosy', 'stal', 'skora_ciemna')
SLOT_CZESCI = {'cialo': 'ubranie', 'kciuki': 'ubranie', 'poly': 'ubranie', 'stojka': 'ubranie',
               'plaszcz': 'plaszcz', 'kaptur': 'plaszcz', 'pelerynka': 'plaszcz',
               'wlosy': 'wlosy', 'pochwa': 'skora_ciemna', 'cholewy': 'skora_ciemna'}   # miecz: wg miejsca


def _pikowanie(d, poz, rozmiar):
    """Zwraca wąski szew i łagodną wypukłość wnętrza każdego pola."""
    k = math.pi / rozmiar
    x, y, z = (M.skladowa(d, poz, o) for o in 'xyz')
    poziom = M.dzialanie(d, 'ADD', x, y)               # biegnie dookoła tułowia (przód + boki)
    nierownosc = M.szum_kierunkowy(d, poz, (21, 21, 21), 2.0)
    z = M.dzialanie(d, 'ADD', z, M.dzialanie(d, 'MULTIPLY', nierownosc, 0.006))
    linie = []
    for znak in (1, -1):
        a = M.dzialanie(d, 'ADD', M.dzialanie(d, 'MULTIPLY', poziom, znak), z)
        s = M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SINE', M.dzialanie(d, 'MULTIPLY', a, k), 0.0), 0.0)
        linie.append(s)
    najblizsza = M.dzialanie(d, 'MINIMUM', *linie)
    szew = M.maska_zakres(d, najblizsza, 0.18, 0.04)
    wnetrze = M.dzialanie(d, 'MULTIPLY', *linie)
    return szew, wnetrze


def _lerp(d, a, b, maska):
    """Liczba: a przy masce 0, b przy masce 1 (a, b — liczby albo gniazda)."""
    return M.dzialanie(d, 'ADD', a, M.dzialanie(d, 'MULTIPLY', M.dzialanie(d, 'SUBTRACT', b, a), maska))


def _ziarno_skory(d, poz):
    """Ziarno skóry: drobny, nieregularny szum (0..1) — kolor ±, wypukłość."""
    return M.szum_kierunkowy(d, poz, (90, 90, 90), 8.0)


def _wlokna(d, poz):
    """Tkanina: podłużne włókna i przecierki wzdłuż pionu (0..1)."""
    return M.dzialanie(d, 'MULTIPLY', M.szum_kierunkowy(d, poz, (160, 160, 18), 4.0),
                       M.dzialanie(d, 'ADD', 0.6, M.dzialanie(d, 'MULTIPLY',
                                                              M.szum_kierunkowy(d, poz, (25, 25, 6), 2.0), 0.8)))


def _faktura_koloru(d, kol, szum, sila):
    """Kolor przemnożony przez 1 ± sila wg szumu (0..1) — nieregularność materiału."""
    return M.jasnosc(d, kol, M.dzialanie(d, 'ADD', 1.0 - sila, M.dzialanie(d, 'MULTIPLY', szum, 2 * sila)))


def _suma(d, *maski):
    wynik = maski[0]
    for m in maski[1:]:
        wynik = M.dzialanie(d, 'MAXIMUM', wynik, m)
    return wynik


def _iloczyn(d, *maski):
    wynik = maski[0]
    for m in maski[1:]:
        wynik = M.dzialanie(d, 'MULTIPLY', wynik, m)
    return wynik


def _faldy_rekawow(d, poz, pkt, tulow):
    """Fałdy skośne względem rękawa, zbierające się przy łokciu i mankiecie."""
    marszczenie = M.szum_kierunkowy(d, poz, (15, 13, 19), 2.0)
    faldy = []
    for s in ('L', 'P'):
        t = M.wzdluz_odcinka(d, poz, pkt[f'bark_{s}'], pkt[f'nadgarstek_{s}'])
        lokiec = _iloczyn(d, M.maska_zakres(d, t, 0.26, 0.42), M.maska_zakres(d, t, 0.74, 0.57))
        mankiet = _iloczyn(d, M.maska_zakres(d, t, 0.71, 0.86), M.maska_zakres(d, t, 1.01, 0.94))
        faza = M.dzialanie(d, 'ADD', M.dzialanie(d, 'MULTIPLY', t, 37.0),
                           M.dzialanie(d, 'MULTIPLY', marszczenie, 7.0))
        garb = M.maska_zakres(d, M.dzialanie(d, 'SINE', faza, 0.0), -0.5, 0.95)
        faldy.append(_iloczyn(d, _suma(d, lokiec, mankiet), garb))
    return _iloczyn(d, _suma(d, *faldy), M.dzialanie(d, 'SUBTRACT', 1.0, tulow))


def material_ubrania(p, dz=0.0):
    pkt = {k: Vector(v) + Vector((0, 0, dz)) for k, v in punkty_stawow(p).items()}
    m, d, bsdf = M.nowy_material('ubranie')
    poz = M.wejscie_poz0(d)
    x, y, z = (M.skladowa(d, poz, o) for o in 'xyz')
    ax = M.dzialanie(d, 'ABSOLUTE', x, 0.0)

    szew, wypelnienie = _pikowanie(d, poz, p.pikowanie)
    ziarno = _ziarno_skory(d, poz)
    wlokna = _wlokna(d, poz)
    # Gruba tkanina z krzyżującymi się włóknami i nierównym wybarwieniem.
    osnowa = M.szum_kierunkowy(d, poz, (115, 115, 24), 2.0)
    watek = M.szum_kierunkowy(d, poz, (24, 24, 120), 2.0)
    splot = M.dzialanie(d, 'MULTIPLY', osnowa, watek)
    przetarcia = M.maska_zakres(d, M.szum_kierunkowy(d, poz, (22, 22, 17), 3.0), 0.22, 0.78)
    kaftan = M.mieszaj(d, M.kolor(d, p.kaftan), M.kolor(d, '#69503C'), _lerp(d, 0.20, 0.85, przetarcia))
    kaftan = _faktura_koloru(d, kaftan, splot, 0.48)
    tulow = M.maska_zakres(d, ax, 0.245, 0.215)
    szew = M.dzialanie(d, 'MULTIPLY', szew, tulow)
    kol = M.mieszaj(d, kaftan, M.kolor(d, '#5F4534'), M.dzialanie(d, 'MULTIPLY', szew, 0.23))
    faldy_rekawow = _faldy_rekawow(d, poz, pkt, tulow)
    kol = M.jasnosc(d, kol, _lerp(d, 1.0, 1.32, faldy_rekawow))

    # 1b. znaki kaftana (uwaga użytkownika: „nie widać, że to kaftan”): listwa zapięcia z przodu od stójki
    #     do dołu poł, kołki zapięcia, ciemniejsze obszycie dołu poł
    przod = M.maska_zakres(d, y, 0.0, -0.04)
    w_kaftanie = _iloczyn(d, M.maska_zakres(d, z, p.kaftan_dol + dz - 0.005, p.kaftan_dol + dz + 0.005),
                          M.maska_zakres(d, z, p.kolnierz_z + dz + 0.03, p.kolnierz_z + dz))
    listwa = _iloczyn(d, przod, w_kaftanie, M.maska_zakres(d, ax, 0.022, 0.014))
    kol = M.mieszaj(d, kol, M.kolor(d, '#140E0A'), listwa)
    for i in range(5):
        zk = p.pas_z + dz + 0.10 + i * 0.085
        kol = M.mieszaj(d, kol, M.kolor(d, '#9C7A45'),
                        _iloczyn(d, przod, M.maska_kula(d, poz, (0.0, -0.14, zk), 0.05, 0.1),
                                 M.maska_zakres(d, ax, 0.016, 0.01),
                                 M.maska_zakres(d, M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SUBTRACT', z, zk), 0.0),
                                                0.014, 0.008)))
    obszycie = _iloczyn(d, M.maska_zakres(d, z, p.kaftan_dol + dz + 0.045, p.kaftan_dol + dz + 0.035),
                        M.maska_zakres(d, z, p.kaftan_dol + dz - 0.01, p.kaftan_dol + dz))
    kol = M.mieszaj(d, kol, M.kolor(d, p.skora_ciemna), obszycie)

    # 2. karwasze na przedramionach (ramiona w pozie A: |x| > 0.3)
    karwasze = _iloczyn(d, M.maska_zakres(d, ax, 0.28, 0.32), _suma(d, *[
        _iloczyn(d, M.maska_zakres(d, M.wzdluz_odcinka(d, poz, pkt[f'lokiec_{s}'], pkt[f'nadgarstek_{s}']), 0.35, 0.42),
                 M.maska_zakres(d, M.wzdluz_odcinka(d, poz, pkt[f'lokiec_{s}'], pkt[f'nadgarstek_{s}']), 1.02, 0.95))
        for s in ('L', 'P')]))
    kol = M.mieszaj(d, kol, M.kolor(d, p.karwasze), karwasze)

    # 3. spodnie poniżej kaftana, buty poniżej cholew
    spodnie = M.maska_zakres(d, z, p.kaftan_dol + dz + 0.01, p.kaftan_dol + dz - 0.01)
    welna = M.mieszaj(d, M.kolor(d, p.spodnie), M.kolor(d, p.skora_ciemna), M.szum_kierunkowy(d, poz, (6, 6, 2)))
    kol = M.mieszaj(d, kol, _faktura_koloru(d, welna, wlokna, 0.14), spodnie)          # wełna: włókna, przecierki
    buty = M.maska_zakres(d, z, p.buty_z + dz + 0.01, p.buty_z + dz - 0.01)
    # buty: skóra z ziarnem i poziomymi zagnieceniami przy kostce
    zagniecenia = _iloczyn(d, M.szum_kierunkowy(d, poz, (6, 6, 70), 2.0),
                           M.maska_zakres(d, z, 0.30 + dz, 0.12 + dz))
    but = _faktura_koloru(d, M.kolor(d, p.buty), ziarno, 0.15)
    but = M.mieszaj(d, but, M.kolor(d, '#120C08'), M.maska_zakres(d, zagniecenia, 0.45, 0.7))
    paski_butow = _suma(d, *[
        M.maska_zakres(d, M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SUBTRACT', z, poziom + dz), 0.0),
                      0.019, 0.014)
        for poziom in (0.32, 0.39)
    ])
    but = M.mieszaj(d, but, M.kolor(d, '#372318'), paski_butow)
    kol = M.mieszaj(d, kol, but, buty)

    # 4. pas z klamrą (tylko tułów, |x| < 0.25)
    pz = p.pas_z + dz
    pas = _iloczyn(d, M.maska_zakres(d, z, pz - p.pas_szer / 2 - 0.006, pz - p.pas_szer / 2),
                   M.maska_zakres(d, z, pz + p.pas_szer / 2 + 0.006, pz + p.pas_szer / 2),
                   M.maska_zakres(d, ax, 0.25, 0.22))
    kol = M.mieszaj(d, kol, M.kolor(d, p.pas), pas)
    od_pasa = M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SUBTRACT', z, pz), 0.0)
    klamra = _iloczyn(d, przod, M.maska_zakres(d, ax, 0.041, 0.036),
                     M.maska_zakres(d, od_pasa, 0.028, 0.023))
    otwor = _iloczyn(d, M.maska_zakres(d, ax, 0.026, 0.020),
                    M.maska_zakres(d, od_pasa, 0.014, 0.010))
    ramka = _iloczyn(d, klamra, M.dzialanie(d, 'SUBTRACT', 1.0, otwor))
    kol = M.mieszaj(d, kol, M.kolor(d, '#967551'), ramka)

    # 5. skóra: szyja i twarz nad kołnierzem, dłonie
    glowa = M.maska_zakres(d, z, p.kolnierz_z + dz - 0.01, p.kolnierz_z + dz + 0.01)
    dlonie = _suma(d, *[M.maska_kula(d, poz, pkt[f'dlon_{s}'], 0.075, 0.15) for s in ('L', 'P')])
    skora = M.mieszaj(d, M.kolor(d, p.skora), M.kolor(d, p.skora_cien),
                      M.maska_zakres(d, M.szum_kierunkowy(d, poz, (12, 12, 12)), 0.3, 0.9))
    kol = M.mieszaj(d, kol, skora, _suma(d, glowa, dlonie))
    # Wąska linia powiek i łuk brwiowy, z miękkim cieniem pod nimi.
    g = pkt['glowa']
    od_oka_x = M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SUBTRACT', ax, 0.032), 0.0)
    przod_twarzy = M.maska_zakres(d, y, g.y - 0.043, g.y - 0.057)
    od_oka_z = M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SUBTRACT', z, g.z + 0.009), 0.0)
    oczodol = _iloczyn(d, przod_twarzy, M.maska_zakres(d, od_oka_x, 0.021, 0.012),
                      M.maska_zakres(d, od_oka_z, 0.018, 0.008))
    kol = M.mieszaj(d, kol, M.kolor(d, p.skora_cien), M.dzialanie(d, 'MULTIPLY', oczodol, 0.45))
    rog_oka = M.dzialanie(d, 'MULTIPLY', M.dzialanie(d, 'MULTIPLY', od_oka_x, od_oka_x), 23.0)
    obrys_oka = M.dzialanie(d, 'ADD', od_oka_z, rog_oka)
    powieki = _iloczyn(d, przod_twarzy, M.maska_zakres(d, obrys_oka, 0.009, 0.006))
    oko = _iloczyn(d, przod_twarzy, M.maska_zakres(d, obrys_oka, 0.0052, 0.0035))
    teczowka = _iloczyn(d, oko, M.maska_zakres(d, od_oka_x, 0.008, 0.006))
    kol = M.mieszaj(d, kol, M.kolor(d, '#684637'), powieki)
    kol = M.mieszaj(d, kol, M.kolor(d, '#AD9B86'), oko)
    kol = M.mieszaj(d, kol, M.kolor(d, '#3F3126'), teczowka)
    luk_brwi = M.dzialanie(d, 'ADD', g.z + 0.017, M.dzialanie(d, 'MULTIPLY', ax, 0.20))
    od_brwi = M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SUBTRACT', z, luk_brwi), 0.0)
    brwi = _iloczyn(d, przod_twarzy, M.maska_zakres(d, od_oka_x, 0.023, 0.015),
                   M.maska_zakres(d, od_brwi, 0.006, 0.003))
    kol = M.mieszaj(d, kol, M.kolor(d, '#3C2A20'), brwi)
    od_ust = M.dzialanie(d, 'ABSOLUTE', M.dzialanie(d, 'SUBTRACT', z, g.z - 0.043), 0.0)
    usta = _iloczyn(d, M.maska_zakres(d, y, g.y - 0.069, g.y - 0.08),
                    M.maska_zakres(d, ax, 0.027, 0.015), M.maska_zakres(d, od_ust, 0.008, 0.004))
    kol = M.mieszaj(d, kol, M.kolor(d, '#996955'), M.dzialanie(d, 'MULTIPLY', usta, 0.65))

    # 6. zabrudzenie ku dołowi i AO
    brud = M.maska_zakres(d, z, 0.55 + dz, 0.05 + dz)
    kol = M.jasnosc(d, kol, M.dzialanie(d, 'SUBTRACT', 1.0, M.dzialanie(d, 'MULTIPLY', brud, 0.25)))
    kol = M.ao_w_kolorze(d, kol, 0.3)
    d.links.new(kol, bsdf.inputs['Base Color'])

    # wypukłości pikowania tylko na kaftanie (nie na spodniach, skórze i karwaszach)
    def odwrot(maska):
        return M.dzialanie(d, 'SUBTRACT', 1.0, maska)
    kaftan_maska = _iloczyn(d, odwrot(spodnie), odwrot(glowa), odwrot(dlonie), odwrot(karwasze), odwrot(pas))
    spodnie_welna = _iloczyn(d, spodnie, odwrot(buty))
    tkanina = _suma(d, kaftan_maska, spodnie_welna)
    skora_wyr = _suma(d, buty, karwasze, pas)
    pikowanie = _iloczyn(d, wypelnienie, tulow, kaftan_maska, 0.70)
    faktura = M.dzialanie(d, 'ADD', _iloczyn(d, splot, kaftan_maska, 0.45),
                          _iloczyn(d, wlokna, spodnie_welna, 0.40))
    wysokosc = M.dzialanie(d, 'ADD', pikowanie, faktura)
    wysokosc = M.dzialanie(d, 'ADD', wysokosc, _iloczyn(d, ziarno, skora_wyr, 0.25))
    wysokosc = M.dzialanie(d, 'ADD', wysokosc, _iloczyn(d, faldy_rekawow, kaftan_maska, 1.15))
    detale = _suma(d, listwa, obszycie, ramka, _iloczyn(d, paski_butow, buty))
    wysokosc = M.dzialanie(d, 'ADD', wysokosc, M.dzialanie(d, 'MULTIPLY', detale, 0.25))
    bump = d.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.55
    bump.inputs['Distance'].default_value = 0.006
    d.links.new(wysokosc, bump.inputs['Height'])
    d.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    # połysk odróżnia materiały: skóra lekko błyszczy, tkanina matowa z „meszkiem”, skóra ciała pośrodku
    szorstkosc = _lerp(d, 0.88, 0.65, skora_wyr)
    szorstkosc = _lerp(d, szorstkosc, _lerp(d, 0.82, 0.98, splot), tkanina)
    szorstkosc = _lerp(d, szorstkosc, 0.72, _suma(d, glowa, dlonie))
    d.links.new(szorstkosc, bsdf.inputs['Roughness'])
    d.links.new(M.dzialanie(d, 'MULTIPLY', tkanina, 0.2), bsdf.inputs['Sheen Weight'])
    return m


def material_plaszcza(p, dz=0.0):
    m, d, bsdf = M.nowy_material('plaszcz')
    poz = M.wejscie_poz0(d)
    z = M.skladowa(d, poz, 'z')
    kol = M.mieszaj(d, M.kolor(d, p.plaszcz), M.kolor(d, p.plaszcz_jasny),
                    M.maska_zakres(d, M.szum_kierunkowy(d, poz, (14, 14, 1.5)), 0.35, 0.75))   # wełna, pionowe smugi
    wlokna = _wlokna(d, poz)
    kol = _faktura_koloru(d, kol, wlokna, 0.15)                                                 # splot, przecierki
    bump = d.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.3
    d.links.new(wlokna, bump.inputs['Height'])
    d.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Sheen Weight'].default_value = 0.15                                             # lekki meszek wełny
    ciemniej = M.maska_zakres(d, z, 0.9 + dz, 0.3 + dz)                                         # brud w dół
    kol = M.jasnosc(d, kol, M.dzialanie(d, 'SUBTRACT', 1.0, M.dzialanie(d, 'MULTIPLY', ciemniej, 0.3)))
    zapinka = M.maska_kula(d, poz, (0.16, 0.03, 1.46 + dz), 0.03, 0.2)
    kol = M.mieszaj(d, kol, M.kolor(d, p.stal), zapinka)
    kol = M.ao_w_kolorze(d, kol, 0.3)
    d.links.new(kol, bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.95
    return m


def material_skory(p):
    """Wyroby skórzane (cholewy, pochwa, rękojeść): ziarno, nierówny kolor, lekki połysk."""
    m, d, bsdf = M.nowy_material('skora_ciemna')
    poz = M.wejscie_poz0(d)
    ziarno = _ziarno_skory(d, poz)
    kol = M.mieszaj(d, M.kolor(d, p.skora_ciemna), M.kolor(d, p.skora_ciemna_jasna),
                    M.maska_zakres(d, M.szum_kierunkowy(d, poz, (10, 10, 10)), 0.4, 0.8))
    kol = _faktura_koloru(d, kol, ziarno, 0.15)
    d.links.new(M.ao_w_kolorze(d, kol, 0.3), bsdf.inputs['Base Color'])
    bump = d.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.25
    d.links.new(ziarno, bump.inputs['Height'])
    d.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value = 0.55
    return m


def material_wlosow(p):
    m, d, bsdf = M.nowy_material('wlosy')
    poz = M.wejscie_poz0(d)
    pasma = M.szum_kierunkowy(d, poz, (75, 38, 9))
    kolor = _faktura_koloru(d, M.kolor(d, p.wlosy), pasma, 0.36)
    d.links.new(kolor, bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.76
    bump = d.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.18
    d.links.new(pasma, bump.inputs['Height'])
    d.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def material_stali(p):
    m, d, bsdf = M.nowy_material('stal')
    bsdf.inputs['Base Color'].default_value = (*M.hex_na_rgb(p.stal), 1.0)
    bsdf.inputs['Metallic'].default_value = 0.85
    bsdf.inputs['Roughness'].default_value = 0.42
    return m


def _slot_miecza(p, pkt, srodek):
    """Rękojeść (owinięta skórą) — skora_ciemna, reszta miecza — stal."""
    d = kierunek_miecza(p)
    w = srodek - pkt['rekojesc']
    wzdluz = w.dot(d)
    w_bok = (w - d * wzdluz).length
    return 'skora_ciemna' if abs(wzdluz) <= p.dl_rekojesci / 2 + 1e-3 and w_bok < 0.02 else 'stal'


def przypisz(p, siatka):
    """Sloty materiałów; ściana dostaje slot z mapy części (miecz: wg położenia na mieczu)."""
    dz = siatka.get('dz', 0.0)
    pkt = {k: Vector(v) + Vector((0, 0, dz)) for k, v in punkty_stawow(p).items()}
    me = siatka.data
    me.materials.clear()
    for m in (material_ubrania(p, dz), material_plaszcza(p, dz), material_wlosow(p),
              material_stali(p), material_skory(p)):
        me.materials.append(m)
    nazwy = list(siatka['czesci'])
    czesc = me.attributes['czesc'].data
    for poly in me.polygons:
        n = nazwy[czesc[poly.vertices[0]].value]
        slot = _slot_miecza(p, pkt, poly.center) if n == 'miecz' else SLOT_CZESCI[n]
        poly.material_index = SLOTY.index(slot)
