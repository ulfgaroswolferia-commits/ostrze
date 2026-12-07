"""Bryła bohatera: ciało z grafu Skin (ubranie w materiale) + części zmieniające sylwetkę
(kciuki, włosy, wywinięte cholewy, kaptur, płaszcz, miecz, pochwa)."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from ..wspolne import bryly
from ..wspolne.bryly import Wezel
from .params import kierunek_miecza, punkty_stawow

STRONY = (('L', 1.0), ('P', -1.0))


def _graf_ciala(p, pkt):
    r = p.r
    w = []

    def dodaj(nazwa, rodzic):
        klucz = nazwa[:-2] if nazwa[-2:] in ('_L', '_P') else nazwa     # promień wspólny dla stron
        w.append(Wezel(nazwa, pkt[nazwa], r[klucz], rodzic))

    dodaj('miednica', None)
    dodaj('kregoslup_1', 'miednica')
    dodaj('kregoslup_2', 'kregoslup_1')
    dodaj('kregoslup_3', 'kregoslup_2')
    dodaj('szyja', 'kregoslup_3')
    dodaj('podbrodek', 'szyja')
    dodaj('glowa', 'podbrodek')
    dodaj('czubek', 'glowa')
    for s, _ in STRONY:
        dodaj(f'bark_{s}', 'kregoslup_3')
        dodaj(f'lokiec_{s}', f'bark_{s}')
        dodaj(f'nadgarstek_{s}', f'lokiec_{s}')
        dodaj(f'dlon_{s}', f'nadgarstek_{s}')
        dodaj(f'palce_{s}', f'dlon_{s}')
        dodaj(f'biodro_{s}', 'miednica')
        dodaj(f'kolano_{s}', f'biodro_{s}')
        dodaj(f'kostka_{s}', f'kolano_{s}')
        dodaj(f'palce_stopy_{s}', f'kostka_{s}')
        dodaj(f'pieta_{s}', f'kostka_{s}')
    return w


def _skrzynka(bm, srodek, osie):
    """Prostopadłościan: osie = [(wektor jednostkowy, połowa wymiaru)] × 3."""
    (a, ha), (b, hb), (c, hc) = osie
    v = [bm.verts.new(srodek + a * ha * i + b * hb * j + c * hc * k)
         for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    for sc in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([v[i] for i in sc])


def _miecz(p, pkt):
    d = kierunek_miecza(p)
    t = Vector((1.0, 0.0, 0.0))                # grubość ostrza
    w = t.cross(d).normalized()                # szerokość ostrza (płaszczyzna pionowa)
    dlon, jelec, koniec = Vector(pkt['rekojesc']), Vector(pkt['jelec']), Vector(pkt['koniec_ostrza'])
    glowica = Vector(pkt['glowica'])
    bm = bmesh.new()
    _skrzynka(bm, glowica + d * p.dl_glowicy / 2, [(d, p.dl_glowicy / 2), (w, 0.022), (t, 0.022)])
    _skrzynka(bm, dlon, [(d, p.dl_rekojesci / 2), (w, 0.016), (t, 0.016)])
    _skrzynka(bm, jelec, [(d, p.gr_jelca / 2), (w, p.szer_jelca / 2), (t, 0.018)])
    # ostrze: prostokąt u nasady, zwężenie w 80% długości, sztych
    baza = jelec + d * (p.gr_jelca / 2)
    srodek = baza + d * (0.8 * p.dl_ostrza)
    pierscienie = []
    for c, sw in ((baza, 0.026), (srodek, 0.02)):
        pierscienie.append([bm.verts.new(c + w * sw * i + t * 0.004 * j) for i, j in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    sztych = bm.verts.new(koniec)
    a, b = pierscienie
    bm.faces.new(list(reversed(a)))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new((b[i], b[j], sztych))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bryly._nowy_obiekt('miecz', bm)


def _pochwa(pkt):
    gora, dol = Vector(pkt['pochwa_gora']), Vector(pkt['pochwa_dol'])
    a = (dol - gora).normalized()
    t = Vector((1.0, 0.0, 0.0))
    w = a.cross(t).normalized()
    bm = bmesh.new()
    _skrzynka(bm, (gora + dol) / 2, [(a, (dol - gora).length / 2), (w, 0.034), (t, 0.016)])
    return bryly._nowy_obiekt('pochwa', bm)


def _rura(nazwa, z_gora, z_dol, r_gora, r_dol, srodek_y=0.0, segmenty=20, rzedy=5,
          grubosc=0.012, otwarcie=0.0):
    """Otwarta rura eliptyczna z grubością (poły kaftana, stójka) — promienie (X, Y) interpolowane w Z."""
    profil = [(z_gora + (z_dol - z_gora) * j / rzedy,
               r_gora[0] + (r_dol[0] - r_gora[0]) * j / rzedy,
               r_gora[1] + (r_dol[1] - r_gora[1]) * j / rzedy) for j in range(rzedy + 1)]
    return _rura_profil(nazwa, profil, srodek_y, segmenty, grubosc, otwarcie)


def _rura_profil(nazwa, profil, srodek_y=0.0, segmenty=20, grubosc=0.012, otwarcie=0.0):
    """Rura eliptyczna wg profilu [(z, rx, ry), ...] z grubością; `otwarcie` [°] — przerwa z przodu (−Y)."""
    bm = bmesh.new()
    pelna = otwarcie <= 0
    start = -math.pi / 2 + math.radians(otwarcie) / 2
    zakres = 2 * math.pi - math.radians(otwarcie)
    n = segmenty if pelna else segmenty + 1
    pierscienie = []
    for z, rx, ry in profil:
        katy = [start + zakres * i / segmenty for i in range(n)]
        pierscienie.append([bm.verts.new((rx * math.cos(a), srodek_y + ry * math.sin(a), z)) for a in katy])
    for a, b in zip(pierscienie, pierscienie[1:]):
        for i in range(segmenty):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    obj = bryly._nowy_obiekt(nazwa, bm)
    m = obj.modifiers.new('grubosc', 'SOLIDIFY')
    m.thickness = grubosc
    m.offset = 0.0
    bryly._zastosuj_modyfikatory(obj)
    obj.data.shade_smooth()
    return obj


def _plaszcz(pkt, kolumny=7, wiersze=11, grubosc=0.015):
    """Płat z siatki kontrolnej 3 × 4 (L/C/R × rzędy), interpolowany, z grubością (Solidify)."""
    def punkt(u, v):                        # u ∈ [-1, 1] (R..L), v ∈ [0, 3] (rzędy)
        r0 = min(int(v), 2)
        f = v - r0
        wiersz = []
        for s in ('R', 'C', 'L'):
            a, b = Vector(pkt[f'plaszcz_{s}_{r0}']), Vector(pkt[f'plaszcz_{s}_{r0 + 1}'])
            wiersz.append(a.lerp(b, f))
        pr, pc, pl = wiersz                 # parabola przez trzy punkty
        return pc + (pl - pr) * (u / 2) + (pl + pr - 2 * pc) * (u * u / 2)

    bm = bmesh.new()
    vs = [[bm.verts.new(punkt(-1 + 2 * i / (kolumny - 1), 3 * j / (wiersze - 1))) for i in range(kolumny)]
          for j in range(wiersze)]
    for j in range(wiersze - 1):
        for i in range(kolumny - 1):
            bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    obj = bryly._nowy_obiekt('plaszcz', bm)
    m = obj.modifiers.new('grubosc', 'SOLIDIFY')
    m.thickness = grubosc
    m.offset = 0.0
    bryly._zastosuj_modyfikatory(obj)
    return obj


def _profil_twarzy(cialo, glowa):
    """Modeluje grzbiet nosa, oczodoły, kości policzkowe i brodę w jednej siatce."""
    _, y, z = glowa
    for v in cialo.data.vertices:
        x, vy, vz = v.co
        if vy >= y - 0.025 or abs(vz - z) > 0.085:
            continue
        h = vz - z
        nos = math.exp(-(x / 0.017) ** 2 - ((h + 0.012) / 0.025) ** 2)
        oczodol = math.exp(-((abs(x) - 0.033) / 0.018) ** 2 - ((h - 0.012) / 0.012) ** 2)
        policzek = math.exp(-((abs(x) - 0.049) / 0.016) ** 2 - ((h + 0.017) / 0.019) ** 2)
        broda = math.exp(-(x / 0.033) ** 2 - ((h + 0.060) / 0.014) ** 2)
        przod = min(1.0, (y - 0.025 - vy) / 0.032)
        v.co.y += przod * (0.008 * oczodol - 0.024 * nos - 0.012 * policzek - 0.013 * broda)
    cialo.data.update()


def zbuduj_bryle(p):
    """Części bohatera (dict nazwa -> obiekt), wspólnie przesunięte: min Z ciała = 0."""
    pkt = punkty_stawow(p)
    # subsurf 2: postać jest wyższa niż wilk w kadrze (88 px), głowa i dłonie potrzebują gęstszej siatki
    c = {'cialo': bryly.z_grafu('cialo', _graf_ciala(p, pkt), subsurf=2)}
    _profil_twarzy(c['cialo'], pkt['glowa'])
    c['kciuki'] = bryly.polacz('kciuki', [
        bryly.stozek(f'kciuk_{s}', Vector(pkt[f'dlon_{s}']), Vector(pkt[f'kciuk_{s}']), 0.017, 6) for s, _ in STRONY])

    # 2026-12-03 (uwaga użytkownika: „za bardzo wygolona”): półdługie włosy — czapa schodzi nisko na tył
    # i boki głowy, kosmyki opadają do linii szczęki i na kark, krótka grzywka (podstawy płatów w czapie)
    # czubek: szeroka kopuła (wąski węzeł dawał „kok”); kosmyki i kark przylegają do głowy (nie „nauszniki”)
    wlosy = [bryly.z_grafu('wlosy_baza', [Wezel('w0', (0.0, 0.045, 1.625), (0.094, 0.082), None),
                                          Wezel('w1', (0.0, 0.022, 1.70), (0.103, 0.113), 'w0'),
                                          Wezel('w2', (-0.014, 0.014, 1.779), (0.083, 0.092), 'w1')], subsurf=2)]
    for v in wlosy[0].data.vertices:
        x, y, z = v.co
        gora = max(0.0, min(1.0, (z - 1.69) / 0.06))
        v.co.z += gora * (0.005 * math.sin(104 * x - 44 * y) + 0.003 * math.sin(165 * x + 28 * y))
    wlosy[0].data.update()
    wlosy.append(bryly.plat_zabkowany('kark', [Vector((-0.085, 0.095, 1.64)), Vector((0.085, 0.095, 1.64))],
                                      Vector((0, 0.12, -1)), 0.090, zeby=5, grubosc=0.016))
    for s, x in STRONY:
        wlosy.append(bryly.plat_zabkowany(f'kosmyki_{s}', [Vector((0.088 * x, -0.03, 1.70)),
                                                            Vector((0.088 * x, 0.07, 1.70))],
                                          Vector((-0.20 * x, 0.3, -1)), 0.082, zeby=4, grubosc=0.012))
    wlosy.append(bryly.plat_zabkowany('grzywka', [Vector((-0.065, -0.064, 1.747)),
                                                Vector((-0.012, -0.078, 1.743)),
                                                Vector((0.062, -0.058, 1.729))],
                                      Vector((0.55, -0.2, -1)), 0.024, zeby=3, grubosc=0.012))
    c['wlosy'] = bryly.polacz('wlosy', wlosy)

    cholewy = []
    for s, _ in STRONY:
        k, s_ = Vector(pkt[f'kolano_{s}']), Vector(pkt[f'kostka_{s}'])
        na = k.lerp(s_, (k.z - 0.43) / (k.z - s_.z))
        pod = k.lerp(s_, (k.z - 0.36) / (k.z - s_.z))
        # wyraźny wywinięty kołnierz cholewy (odcina but od spodni)
        cholewy.append(bryly.z_grafu(f'cholewa_{s}', [Wezel('c0', tuple(pod), (0.072, 0.072), None),
                                                       Wezel('c1', tuple(na), (0.082, 0.082), 'c0')]))
    c['cholewy'] = bryly.polacz('cholewy', cholewy)

    c['kaptur'] = bryly.z_grafu('kaptur', [Wezel('k0', (0.17, 0.07, 1.46), (0.05, 0.05), None),
                                            Wezel('k1', (0.0, 0.12, 1.49), (0.06, 0.06), 'k0'),
                                            Wezel('k2', (-0.17, 0.07, 1.46), (0.05, 0.05), 'k1')])
    # poły kaftana od pasa do połowy uda (sylwetka stroju, nie obcisłe body)
    c['poly'] = _rura('poly', p.pas_z - 0.02, p.poly_dol, p.poly_r_gora, p.poly_r_dol, otwarcie=34.0)
    # stójka: kaftan zapinany pod szyję
    c['stojka'] = _rura('stojka', p.stojka_z[1], p.stojka_z[0], p.stojka_r, p.stojka_r_dol,
                        srodek_y=0.005, segmenty=16, rzedy=2, grubosc=0.01)
    # pelerynka: górna część płaszcza okrywa barki aż do ramion (jak na obrazku referencyjnym),
    # rozszerza się od szyi w dół; ramiona w pozie A wychodzą spod jej dolnej krawędzi
    c['pelerynka'] = _rura_profil('pelerynka', p.pelerynka_profil, srodek_y=0.02, segmenty=24, grubosc=0.014,
                                  otwarcie=p.pelerynka_otwarcie)
    c['plaszcz'] = _plaszcz(pkt)
    c['miecz'] = _miecz(p, pkt)
    c['pochwa'] = _pochwa(pkt)

    dz = -min((c['cialo'].matrix_world @ v.co).z for v in c['cialo'].data.vertices)
    for obj in c.values():
        obj.data.transform(Matrix.Translation((0, 0, dz)))
    c['cialo']['dz'] = dz           # kości dostają to samo przesunięcie (szkielet.zbuduj_rig)
    return c
