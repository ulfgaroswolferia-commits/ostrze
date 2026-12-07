import math
import unittest

import bpy
from mathutils import Vector

from postacie.wspolne import animacja, rig, scena
from postacie.wspolne.animacja import Klip, Noga, Poza
from postacie.wspolne.rig import Kosc
from postacie.wspolne.ustawienia import Ustawienia


def noga_testowa():
    return rig.zbuduj_armature('arm', [
        Kosc('root', (0, 0, 0), (0, 0, 0.2), None, deform=False),
        Kosc('biodro', (0, 0, 1.2), (0, 0, 1.0), 'root'),
        Kosc('udo', (0, 0, 1.0), (0, 0.05, 0.5), 'biodro'),
        Kosc('lydka', (0, 0.05, 0.5), (0, 0, 0.1), 'udo'),
        Kosc('stopa', (0, 0, 0.1), (0, -0.1, 0.0), 'lydka'),
    ])


NOGI = {'noga': Noga(kosci=('udo', 'lydka', 'stopa'), zgiecie=1, ik_od=0)}


def cel(t):
    return (0.0, 0.2 * math.sin(2 * math.pi * t), 0.05 + 0.05 * (1 - math.cos(2 * math.pi * t)))


KROK = Klip('Krok', 8, True, lambda t: Poza(obroty={'biodro': (5 * math.sin(2 * math.pi * t), 0, 0)},
                                              cele={'noga': cel(t)}))
STOP = Klip('Stoj', 4, False, lambda t: Poza(obroty={'biodro': (20 * t, 0, 0)}))


class TestIkMatematyka(unittest.TestCase):
    def test_ik_matematyka(self):
        _, staw = animacja.ik_dwie_kosci(1.0, 1.0, (0.0, math.sqrt(2)), 1)
        self.assertAlmostEqual(abs(staw), 90.0, delta=0.1)
        _, staw = animacja.ik_dwie_kosci(1.0, 1.0, (0.0, 3.0), 1)
        self.assertAlmostEqual(staw, 0.0, delta=1e-6)

    def test_ik_zgiecie_stale(self):
        znaki = set()
        for i in range(10):
            _, staw = animacja.ik_dwie_kosci(1.0, 1.0, (0.3 + 0.1 * i, -1.2), -1)
            znaki.add(math.copysign(1, staw))
        self.assertEqual(len(znaki), 1)


class TestWypalanie(unittest.TestCase):
    def setUp(self):
        scena.wyczysc()
        self.u = Ustawienia()
        self.arm = noga_testowa()

    def test_akcja(self):
        akcja = animacja.wypal_klip(self.arm, NOGI, KROK, self.u)
        self.assertEqual(akcja.name, 'Krok')
        krzywe = animacja.krzywe(akcja)
        self.assertGreater(len(krzywe), 0)
        klatki = sorted({round(k.co.x) for fc in krzywe for k in fc.keyframe_points})
        self.assertEqual(klatki, list(range(0, 9)))
        akcja2 = animacja.wypal_klip(self.arm, NOGI, STOP, self.u)
        klatki2 = sorted({round(k.co.x) for fc in animacja.krzywe(akcja2) for k in fc.keyframe_points})
        self.assertEqual(klatki2, list(range(0, 4)))

    def test_cel_osiagniety(self):
        animacja.wypal_klip(self.arm, NOGI, KROK, self.u)
        animacja.ustaw_akcje(self.arm, 'Krok')
        for k in range(8):
            koniec = animacja.pozycja_kosci(self.arm, 'stopa', k, ogon=True)
            self.assertLess((koniec - Vector(cel(k / 8))).length, 0.005, k)

    def test_jedna_akcja_na_klip(self):
        animacja.wypal_klip(self.arm, NOGI, KROK, self.u)
        animacja.wypal_klip(self.arm, NOGI, STOP, self.u)
        self.assertEqual(sorted(a.name for a in bpy.data.actions), ['Krok', 'Stoj'])

    def test_dwa_klipy_przelaczanie(self):
        animacja.wypal_klip(self.arm, NOGI, KROK, self.u)
        animacja.wypal_klip(self.arm, NOGI, STOP, self.u)
        self.assertEqual(animacja.ustaw_akcje(self.arm, 'Stoj'), 4)
        a = animacja.pozycja_kosci(self.arm, 'stopa', 3, ogon=True)
        self.assertEqual(animacja.ustaw_akcje(self.arm, 'Krok'), 8)
        b = animacja.pozycja_kosci(self.arm, 'stopa', 3, ogon=True)
        self.assertGreater((a - b).length, 0.01)

    def test_obroty_swiat(self):
        # plan 1B decyzja 5: obroty wokół osi armatury, niezależnie od orientacji kości
        scena.wyczysc()
        arm = rig.zbuduj_armature('arm', [
            Kosc('root', (0, 0, 0), (0, 0, 0.2), None, deform=False),
            Kosc('pion', (0, 0, 1.0), (0, 0, 1.5), 'root'),
            Kosc('poziom', (1, 0, 1.0), (1.5, 0, 1.0), 'root')])
        przypadki = [({'pion': [('Z', 90)]}, 'pion', (0, 0, 1.5)),
                     ({'pion': [('X', 30)]}, 'pion', (0, -0.5 * math.sin(math.radians(30)),
                                                     1.0 + 0.5 * math.cos(math.radians(30)))),
                     ({'poziom': [('X', 90)]}, 'poziom', (1.5, 0, 1.0)),
                     ({'poziom': [('Z', 90)]}, 'poziom', (1.0, 0.5, 1.0))]
        for i, (obr, kosc, oczek) in enumerate(przypadki):
            klip = Klip(f'K{i}', 2, False, lambda t, o=obr: Poza(obroty_swiat=o))
            animacja.wypal_klip(arm, {}, klip, self.u)
            animacja.ustaw_akcje(arm, klip.nazwa)
            ogon = animacja.pozycja_kosci(arm, kosc, 0, ogon=True)
            self.assertLess((ogon - Vector(oczek)).length, 0.001, (obr, ogon))

    def test_pomocniki_ruchu(self):
        # przeniesione z wilka: klucze, gladko, cel_chodu
        self.assertEqual(animacja.gladko(0.5), 0.5)
        self.assertEqual(animacja.klucze(5, {0: {'a': (0.0,)}, 10: {'a': (2.0,)}})['a'], (1.0,))
        p = animacja.cel_chodu(0.0, 0.0, 0.5, 0.4, 0.1, Vector((0, 0, 0)))
        self.assertAlmostEqual(p[1], -0.2)

    def test_przetaczanie_stopy(self):
        # cel poza zasięgiem płaskiej stopy: z przetaczaniem pięta się unosi, a palce dochodzą do celu
        dalekie = Noga(kosci=('udo', 'lydka', 'stopa'), zgiecie=1, ik_od=0, przetaczanie=True)
        cel_daleko = (0.0, 0.25, 0.0)    # płaska stopa: kostka 0,97 m od biodra > noga 0,905 m
        klip = Klip('Odbicie', 2, False, lambda t: Poza(cele={'noga': cel_daleko}))
        animacja.wypal_klip(self.arm, {'noga': dalekie}, klip, self.u)
        animacja.ustaw_akcje(self.arm, 'Odbicie')
        koniec = animacja.pozycja_kosci(self.arm, 'stopa', 0, ogon=True)
        self.assertLess((koniec - Vector(cel_daleko)).length, 0.005, koniec)
        pieta = animacja.pozycja_kosci(self.arm, 'stopa', 0)
        self.assertGreater(pieta.z, 0.12)            # pięta uniesiona (w spoczynku 0,10)

    def test_root_bez_kluczy(self):
        akcja = animacja.wypal_klip(self.arm, NOGI, KROK, self.u)
        self.assertFalse(any('"root"' in fc.data_path for fc in animacja.krzywe(akcja)))
