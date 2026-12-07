import json
import math
import os
import tempfile
import unittest

import bmesh
import bpy
import numpy as np
from mathutils import Vector

from postacie.wspolne import bryly, kamera, rig, scena, sprite
from postacie.wspolne.animacja import Klip, Poza, wypal_klip
from postacie.wspolne.bryly import Wezel
from postacie.wspolne.material import material_prosty
from postacie.wspolne.rig import Kosc
from postacie.wspolne.ustawienia import Ustawienia


def wczytaj_bajty(sciezka):
    import OpenImageIO as oiio
    return oiio.ImageBuf(sciezka).get_pixels(oiio.UINT8)


def postac_testowa():
    arm = rig.zbuduj_armature('postac', [Kosc('root', (0, 0, 0), (0, 0, 0.2), None, deform=False),
                                         Kosc('cialo', (0, 0, 0.1), (0, 0, 1.8), 'root')])
    walec = bryly.z_grafu('walec', [Wezel('a', (0, 0, 0.0), (0.25, 0.15), None),
                                    Wezel('b', (0, 0, 1.8), (0.25, 0.15), 'a')])
    walec.data.materials.append(material_prosty('m', '#6D6A62'))
    rig.wagi_auto(walec, arm)
    return arm, walec


def klip(n, nazwa):
    return Klip(nazwa, n, False, lambda t: Poza(obroty={'cialo': (10 * t, 0, 0)}))


def plaszczyzna_do_kamery(u, emisja_hex=None):
    obrot = kamera.macierz_widoku(u).to_3x3()
    bm = bmesh.new()
    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        bm.verts.new(obrot @ Vector((x, y, 0)))
    bm.faces.new(bm.verts)
    me = bpy.data.meshes.new('plaszczyzna')
    bm.to_mesh(me)
    obj = bpy.data.objects.new('plaszczyzna', me)
    bpy.context.scene.collection.objects.link(obj)
    if emisja_hex:
        m = bpy.data.materials.new('emisja')
        m.use_nodes = True
        d = m.node_tree
        d.nodes.clear()
        e = d.nodes.new('ShaderNodeEmission')
        e.inputs['Color'].default_value = (*scena.hex_na_rgb(emisja_hex), 1.0)
        d.links.new(e.outputs[0], d.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
        me.materials.append(m)
    kamera.zbuduj_kamere(kamera.dopasuj_kadr([obj.matrix_world @ v.co for v in me.vertices], u), u)
    return obj


class TestArkusz(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.u = Ustawienia(klatka=64, kierunki=(0, 2))
        scena.ustaw_scene(cls.u)
        cls.arm, cls.walec = postac_testowa()
        nogi = {}
        wypal_klip(cls.arm, nogi, klip(4, 'Krotki'), cls.u)
        wypal_klip(cls.arm, nogi, klip(20, 'Dlugi'), cls.u)
        cls.punkty = sprite.zbierz_punkty(cls.arm, cls.walec, ['Krotki', 'Dlugi'], cls.u)
        cls.kadr = kamera.dopasuj_kadr(cls.punkty, cls.u)
        cls.stary_tmp = os.path.join(tempfile.gettempdir(), 'sprite_klatka.exr')
        if os.path.exists(cls.stary_tmp):
            os.remove(cls.stary_tmp)
        kamera.zbuduj_kamere(cls.kadr, cls.u)
        cls.tmp = tempfile.mkdtemp()
        meta = {'targetHeightPx': 88}
        cls.json4 = sprite.wypal_arkusz(cls.arm, 'test', klip(4, 'Krotki'), cls.kadr, cls.u, cls.tmp, meta)
        cls.json20 = sprite.wypal_arkusz(cls.arm, 'test', klip(20, 'Dlugi'), cls.kadr, cls.u, cls.tmp, meta)
        cls.kolor4 = wczytaj_bajty(os.path.join(cls.tmp, 'test__Krotki.webp'))
        cls.normal4 = wczytaj_bajty(os.path.join(cls.tmp, 'test__Krotki__normal.webp'))

    def test_zbierz_punkty_kazda_klatka(self):
        # recenzja #6: kadr z każdej klatki (nie co drugiej)
        self.assertEqual(len(self.punkty), (4 + 20) * 2 * len(self.walec.data.vertices))

    def test_brak_wspolnego_pliku(self):
        # recenzja #3: równoległe buildy nie mogą dzielić pliku tymczasowego
        self.assertFalse(os.path.exists(self.stary_tmp))

    def test_wymiary(self):
        self.assertEqual(self.kolor4.shape[:2], (64 * 2, 64 * 4))
        self.assertEqual(self.normal4.shape[:2], (64 * 2, 64 * 4))

    def test_siatka_kolumn(self):
        arkusz = wczytaj_bajty(os.path.join(self.tmp, 'test__Dlugi.webp'))
        self.assertEqual(arkusz.shape[:2], (64 * 2 * 2, 64 * 16))
        self.assertEqual(self.json20['columns'], 16)
        self.assertEqual(self.json20['rowsPerDirection'], 2)

    def test_przezroczystosc(self):
        for r in range(2):
            for c in range(4):
                k = self.kolor4[r * 64:(r + 1) * 64, c * 64:(c + 1) * 64]
                for y, x in ((0, 0), (0, 63), (63, 0), (63, 63)):
                    self.assertEqual(k[y, x, 3], 0, (r, c, y, x))

    def test_json(self):
        with open(os.path.join(self.tmp, 'test__Krotki.json'), encoding='utf-8') as f:
            j = json.load(f)
        self.assertEqual(j, self.json4)
        self.assertEqual((j['model'], j['clip'], j['fps'], j['loop'], j['frames']), ('test', 'Krotki', 24, False, 4))
        self.assertEqual((j['frameW'], j['frameH'], j['columns'], j['rowsPerDirection']), (64, 64, 4, 1))
        self.assertEqual(j['directions'], [0, 2])
        self.assertEqual(j['targetHeightPx'], 88)
        ax, ay = kamera.kotwica(self.kadr, self.u)
        self.assertAlmostEqual(j['anchorX'], ax, places=4)
        self.assertAlmostEqual(j['anchorY'], ay, places=4)


class TestZapis(unittest.TestCase):
    def setUp(self):
        scena.wyczysc()
        self.u = Ustawienia(klatka=64)
        scena.ustaw_scene(self.u)
        self.tmp = tempfile.mkdtemp()

    def test_kolor_palety(self):
        plaszczyzna_do_kamery(self.u, '#6D6A62')
        rgba, _ = scena.renderuj(os.path.join(self.tmp, 'k.exr'))
        sciezka = os.path.join(self.tmp, 'k.webp')
        sprite.zapisz_webp(rgba, sciezka, dane=False)
        px = wczytaj_bajty(sciezka)[32, 32]
        for a, b in zip(px[:3], (0x6D, 0x6A, 0x62)):
            self.assertAlmostEqual(int(a), b, delta=2)

    def test_normal_plaska(self):
        plaszczyzna_do_kamery(self.u)
        rgba, nrm = scena.renderuj(os.path.join(self.tmp, 'n.exr'))
        sciezka = os.path.join(self.tmp, 'n.webp')
        sprite.zapisz_webp(sprite.normalne_kamery(nrm, rgba[..., 3], self.u), sciezka, dane=True)
        px = wczytaj_bajty(sciezka)[32, 32]
        for a, b in zip(px[:3], (128, 128, 255)):
            self.assertAlmostEqual(int(a), b, delta=2)
