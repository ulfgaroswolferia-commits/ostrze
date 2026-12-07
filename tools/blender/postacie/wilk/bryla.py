"""Bryła wilka: ciało z grafu Skin + części doczepiane (żuchwa, uszy, kryza, płaty ogona, kły)."""
import bpy
from mathutils import Matrix, Vector

from ..wspolne import bryly
from ..wspolne.bryly import Wezel
from .params import punkty_stawow


def _graf_ciala(p, pkt):
    r = p.r
    w = []

    def dodaj(nazwa, klucz_r, rodzic, punkt=None):
        w.append(Wezel(nazwa, pkt[punkt or nazwa], r[klucz_r], rodzic))

    dodaj('zad_wezel', 'zad', None)
    dodaj('zad', 'zad_koniec', 'zad_wezel')         # zaokrąglony tył zadu (bez płaskiej zaślepki — kant w upadku)
    dodaj('ledzwie', 'ledzwie', 'zad_wezel')
    dodaj('srodek', 'srodek', 'ledzwie')
    dodaj('klatka', 'klatka', 'srodek')
    dodaj('klab', 'klab', 'klatka')
    dodaj('piers', 'piers', 'klab')
    dodaj('szyja_1', 'szyja_1', 'klab')
    dodaj('szyja_2', 'szyja_2', 'szyja_1')
    dodaj('glowa', 'glowa', 'szyja_2')
    dodaj('pysk', 'pysk', 'glowa')
    dodaj('nos', 'nos', 'pysk')
    for s in ('L', 'P'):
        dodaj(f'jarzmo_{s}', 'jarzmo', 'glowa')
        dodaj(f'ramie_{s}', 'ramie', 'klatka')
        dodaj(f'lokiec_{s}', 'lokiec', f'ramie_{s}')
        dodaj(f'nadgarstek_{s}', 'nadgarstek', f'lokiec_{s}')
        dodaj(f'lapa_P{s}', 'lapa_p', f'nadgarstek_{s}')
        dodaj(f'biodro_{s}', 'biodro', 'zad_wezel')
        dodaj(f'kolano_{s}', 'kolano', f'biodro_{s}')
        dodaj(f'skok_{s}', 'skok', f'kolano_{s}')
        dodaj(f'lapa_T{s}', 'lapa_t', f'skok_{s}')
    dodaj('ogon_0', 'ogon_nasada', 'zad_wezel')
    dodaj('ogon_1', 'ogon', 'ogon_0')
    dodaj('ogon_2', 'ogon', 'ogon_1')
    dodaj('ogon_3', 'ogon_koniec', 'ogon_2')
    return w


def _v(pkt, k):
    return Vector(pkt[k])


def zbuduj_bryle(p):
    """Części wilka (dict nazwa -> obiekt), wspólnie przesunięte: min Z ciała = 0."""
    pkt = punkty_stawow(p)
    c = {'cialo': bryly.z_grafu('cialo', _graf_ciala(p, pkt))}

    c['zuchwa'] = bryly.z_grafu('zuchwa', [
        Wezel('z0', pkt['zuchwa_0'], (0.06, 0.035), None),
        Wezel('z1', pkt['zuchwa_1'], (0.04, 0.025), 'z0')])
    c['wnetrze_pyska'] = bryly.z_grafu('wnetrze_pyska', [
        Wezel('w0', pkt['wnetrze_0'], (0.045, 0.03), None),
        Wezel('w1', pkt['wnetrze_1'], (0.035, 0.022), 'w0')])

    uszy = [bryly.stozek(f'ucho_{s}', _v(pkt, f'ucho_{s}'), _v(pkt, f'ucho_czubek_{s}'), 0.05, 6)
            for s in ('L', 'P')]
    c['uszy'] = bryly.polacz('uszy', uszy)

    # kryza: pierścień zębów wokół karku skierowany do tyłu + policzki
    ky = pkt['kryza_y'][1]
    kryza = [bryly.plat_zabkowany('kryza_kark', [Vector((0.12, ky, 0.64)), Vector((0.09, ky, 0.82)),
                                                  Vector((0.0, ky, 0.87)), Vector((-0.09, ky, 0.82)),
                                                  Vector((-0.12, ky, 0.64))],
                                  # uwaga deva #2: krótsze, gęstsze zęby przylegające do karku (były ostre trójkąty)
                                  Vector((0, 1, -0.3)), 0.06, zeby=18, grubosc=0.02)]
    c['kryza'] = bryly.polacz('kryza', kryza)
    px, py, pz = pkt['policzek']
    c['policzki'] = bryly.polacz('policzki', [
        # 2026-12-03: kępki odstają na boki — boczne narożniki „rombu” głowy widzianej z przodu
        bryly.plat_zabkowany(f'policzek_{s}', [Vector((px * x, py, pz + 0.03)),
                                               Vector((px * x - 0.01 * x, py + 0.02, pz - 0.06))],
                             Vector((0.5 * x, 1.0, -0.15)), 0.03, zeby=4, grubosc=0.015)
        for s, x in (('L', 1), ('P', -1))])

    # ogon: gruba kita z grafu ciała (bez ząbkowanych płatów — wyglądały jak grzebień, 2026-12-03)

    gx, gy, gz = pkt['kiel_gorny']
    dx, dy, dz_ = pkt['kiel_dolny']
    c['kly_gorne'] = bryly.polacz('kly_gorne', [
        bryly.stozek(f'kiel_g_{s}', Vector((gx * x, gy, gz)), Vector((gx * x, gy, gz - 0.035)), 0.008, 5)
        for s, x in (('L', 1), ('P', -1))])
    c['kly_dolne'] = bryly.polacz('kly_dolne', [
        bryly.stozek(f'kiel_d_{s}', Vector((dx * x, dy, dz_)), Vector((dx * x, dy, dz_ + 0.03)), 0.007, 5)
        for s, x in (('L', 1), ('P', -1))])

    # sloty materiałów: futro / paszcza / kly
    for nazwa, obj in c.items():
        slot = 'paszcza' if nazwa == 'wnetrze_pyska' else 'kly' if nazwa.startswith('kly') else 'futro'
        obj['slot'] = slot

    # wspólne przesunięcie: min Z ciała = 0
    dz = -min((c['cialo'].matrix_world @ v.co).z for v in c['cialo'].data.vertices)
    for obj in c.values():
        obj.data.transform(Matrix.Translation((0, 0, dz)))
    c['cialo']['dz'] = dz
    return c
