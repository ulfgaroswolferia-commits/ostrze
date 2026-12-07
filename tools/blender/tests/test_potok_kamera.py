import math
import unittest

import bpy
from mathutils import Matrix, Vector

from postacie.wspolne.ustawienia import Ustawienia
from postacie.wspolne import kamera, scena


def rzut(p, u):
    """Współrzędne ekranu (metry, układ kamery) punktu p."""
    v = kamera.macierz_widoku(u).to_3x3().transposed() @ Vector(p)
    return v.x, v.y


class TestKamera(unittest.TestCase):
    def setUp(self):
        self.u = Ustawienia()

    def test_kat_obrotu(self):
        oczekiwane = {2: 0.0, 0: 90.0, 4: -90.0, 6: -180.0}
        for k, kat in oczekiwane.items():
            self.assertAlmostEqual((kamera.kat_obrotu(k, self.u) - kat) % 360.0, 0.0, places=6, msg=f"k={k}")

    def test_proporcja_2_1(self):
        r = 0.5 * math.sqrt(2)
        punkty = [(r, 0, 0), (-r, 0, 0), (0, r, 0), (0, -r, 0)]
        xs = [rzut(p, self.u)[0] for p in punkty]
        ys = [rzut(p, self.u)[1] for p in punkty]
        self.assertAlmostEqual((max(xs) - min(xs)) / (max(ys) - min(ys)), 2.0, places=3)

    def test_kadr_wysoki(self):
        k = kamera.dopasuj_kadr([Vector((0, 0, 0)), Vector((0, 0, 1))], self.u)
        self.assertAlmostEqual(k.skala, math.cos(math.radians(30)) / 0.80, places=6)

    def test_kadr_szeroki(self):
        k = kamera.dopasuj_kadr([Vector((-1, 0, 0)), Vector((1, 0, 0)), Vector((0, 0, 0.5))], self.u)
        self.assertAlmostEqual(k.skala, 2.0 / 0.80, places=6)

    def test_kadr_niesymetryczny(self):
        k = kamera.dopasuj_kadr([Vector((-0.2, 0, 0)), Vector((1.2, 0, 0))], self.u)
        self.assertAlmostEqual(k.skala, 2 * 1.2 / 0.80, places=6)

    def test_kotwica(self):
        k = kamera.dopasuj_kadr([Vector((0, 0, 0)), Vector((0, 0, 1))], self.u)
        ax, ay = kamera.kotwica(k, self.u)
        self.assertAlmostEqual(ax, 0.5, places=6)
        self.assertAlmostEqual(ay, 0.5 + (math.cos(math.radians(30)) / 2) / k.skala, places=6)


class TestScena(unittest.TestCase):
    def test_scena_kolor(self):
        scena.ustaw_scene(Ustawienia())
        self.assertEqual(bpy.context.scene.view_settings.view_transform, 'Standard')

    def test_wyczysc(self):
        me = bpy.data.meshes.new("x")
        bpy.context.scene.collection.objects.link(bpy.data.objects.new("x", me))
        scena.wyczysc()
        self.assertEqual(len(bpy.data.objects), 0)
        self.assertEqual(len(bpy.data.meshes), 0)
