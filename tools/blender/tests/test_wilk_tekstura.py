import math
import os
import tempfile
import unittest

import bpy
import numpy as np

from postacie.wspolne import kamera, scena
from postacie.wspolne.ustawienia import Ustawienia
from postacie.wilk import bryla, szkielet, tekstura
from postacie.wilk.params import ParamsWilk


class TestTekstura(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.u = Ustawienia(klatka=64)
        scena.ustaw_scene(cls.u)
        cls.p = ParamsWilk()
        cls.arm, cls.siatka = szkielet.zbuduj_rig(cls.p, bryla.zbuduj_bryle(cls.p))
        tekstura.przypisz(cls.p, cls.siatka)
        cls.arm.rotation_euler = (0, 0, math.radians(kamera.kat_obrotu(0, cls.u)))
        bpy.context.view_layer.update()
        pts = [cls.siatka.matrix_world @ v.co for v in cls.siatka.data.vertices]
        kamera.zbuduj_kamere(kamera.dopasuj_kadr(pts, cls.u), cls.u)
        cls.tmp = tempfile.mkdtemp()
        cls.rgba, cls.normalne = scena.renderuj(os.path.join(cls.tmp, 'klatka.exr'))

    def test_sloty(self):
        nazwy = [s.material.name if s.material else None for s in self.siatka.material_slots]
        self.assertEqual(sorted(nazwy), ['futro', 'kly', 'paszcza'])
        for poly in self.siatka.data.polygons:
            self.assertLess(poly.material_index, 3)
        uzyte = {self.siatka.material_slots[p.material_index].material.name for p in self.siatka.data.polygons}
        self.assertEqual(uzyte, {'futro', 'kly', 'paszcza'})

    def test_render_niepusty(self):
        self.assertEqual(self.rgba.shape, (64, 64, 4))
        self.assertEqual(self.normalne.shape, (64, 64, 3))
        self.assertGreater(self.rgba[28:36, 28:36, 3].max(), 0.5)
        self.assertEqual(self.rgba[0, 0, 3], 0.0)

    def test_oczy_bursztynowe(self):
        # uwaga deva #3: oko widoczne — kolor #D89A36 w materiale futra
        from postacie.wspolne.scena import hex_na_rgb
        rgb = hex_na_rgb(self.p.oczy)
        kolory = [tuple(n.outputs[0].default_value)[:3] for n in bpy.data.materials['futro'].node_tree.nodes
                  if n.type == 'RGB']
        self.assertTrue(any(all(abs(a - b) < 1e-4 for a, b in zip(k, rgb)) for k in kolory))
        self.assertEqual(self.p.oczy.upper(), '#D89A36')

    def test_czaprak_ciemniejszy(self):
        alfa = self.rgba[..., 3] > 0.5
        wiersze = np.where(alfa.any(axis=1))[0]
        gora, dol = wiersze.min(), wiersze.max()
        cw = (dol - gora) // 4
        lum = self.rgba[..., :3] @ np.array([0.2126, 0.7152, 0.0722])
        g = lum[gora:gora + cw][alfa[gora:gora + cw]].mean()
        d = lum[dol - cw:dol + 1][alfa[dol - cw:dol + 1]].mean()
        # górna ćwiartka sylwetki (z głową i uszami) ciemniejsza od dolnej o połowę;
        # po uwadze deva #3 stosunek 0,46 (przed 0,47) — przyciemnienie czapraka oceniane wzrokowo
        self.assertLess(g, 0.5 * d, (g, d, g / d))
