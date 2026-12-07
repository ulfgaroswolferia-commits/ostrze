import glob
import json
import os
import tempfile
import unittest

import bpy

import build_bohater
from postacie.wspolne import kamera, scena
from postacie.wspolne.ustawienia import Ustawienia
from tests.test_bohater_rig import KOSCI_SPEC

KLIPY = ['Walk', 'Attack_Sword']


def bajty(sciezka):
    import OpenImageIO as oiio
    return oiio.ImageBuf(sciezka).get_pixels(oiio.UINT8)


class TestBuildBohatera(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.katalog = tempfile.mkdtemp()
        build_bohater.zbuduj(cls.katalog, szybko=True, klipy=KLIPY)
        # Stały kadr bohatera wynika z pozy spoczynkowej, niezależnie od klipów i --szybko.
        siatka = bpy.data.objects['hero_ostrze_mesh']
        u = Ustawienia()
        spoczynek = [v.co for v in siatka.data.vertices]
        cls.kotwica = kamera.kotwica(kamera.kadr_dla_wysokosci(spoczynek, (), u, 180), u)
        scena.wyczysc()
        bpy.ops.import_scene.gltf(filepath=os.path.join(cls.katalog, 'hero_ostrze_sword.glb'))
        cls.arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        cls.siatka = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == cls.arm)

    def test_glb_klipy(self):
        self.assertEqual(sorted(a.name for a in bpy.data.actions), sorted(KLIPY))
        nazwy = {b.name for b in self.arm.data.bones}
        self.assertTrue(KOSCI_SPEC <= nazwy, KOSCI_SPEC - nazwy)

    def test_glb_skala(self):
        self.arm.animation_data.action = None
        for pb in self.arm.pose.bones:
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
        bpy.context.view_layer.update()
        wsp = [self.siatka.matrix_world @ v.co for v in self.siatka.data.vertices]
        self.assertTrue(1.77 <= max(w.z for w in wsp) <= 1.83, max(w.z for w in wsp))
        self.assertAlmostEqual(min(w.z for w in wsp), 0.0, delta=0.01)

    def test_glb_petla(self):
        akcja = bpy.data.actions['Walk']
        self.arm.animation_data.action = akcja
        if akcja.slots:
            self.arm.animation_data.action_slot = akcja.slots[0]
        p0, p1 = (int(x) for x in akcja.frame_range)
        poz = {}
        for f in (p0, p1):
            bpy.context.scene.frame_set(f)
            poz[f] = {pb.name: (self.arm.matrix_world @ pb.tail).copy() for pb in self.arm.pose.bones}
        for nazwa in poz[p0]:
            self.assertLess((poz[p0][nazwa] - poz[p1][nazwa]).length, 0.002, nazwa)

    def test_pliki(self):
        s = os.path.join(self.katalog, 'sprites')
        for k in KLIPY:
            for przyrostek in ('.webp', '__normal.webp', '.json'):
                self.assertTrue(os.path.isfile(os.path.join(s, f'hero_ostrze_sword__{k}{przyrostek}')), (k, przyrostek))
        for nazwa in ('preview/contact_sheet.png', 'preview/podglad.html', 'hero_ostrze.blend'):
            self.assertTrue(os.path.isfile(os.path.join(self.katalog, nazwa)), nazwa)

    def test_json(self):
        for k in KLIPY:
            with open(os.path.join(self.katalog, 'sprites', f'hero_ostrze_sword__{k}.json'), encoding='utf-8') as f:
                j = json.load(f)
            self.assertEqual(j['model'], 'hero_ostrze_sword')
            self.assertEqual(j['targetHeightPx'], 88)

    def test_kadr_stala_wysokosc(self):
        with open(os.path.join(self.katalog, 'sprites', 'hero_ostrze_sword__Walk.json'), encoding='utf-8') as f:
            j = json.load(f)
        self.assertAlmostEqual(j['anchorX'], round(self.kotwica[0], 4), delta=1e-4)
        self.assertAlmostEqual(j['anchorY'], round(self.kotwica[1], 4), delta=1e-4)

    def test_margines(self):
        for js in glob.glob(os.path.join(self.katalog, 'sprites', '*.json')):
            with open(js, encoding='utf-8') as f:
                j = json.load(f)
            ark = bajty(js[:-5] + '.webp')
            r = j['frameW']
            for y in range(0, ark.shape[0], r):
                for x in range(0, ark.shape[1], r):
                    a = ark[y:y + r, x:x + r, 3]
                    brzeg = max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max())
                    self.assertLessEqual(int(brzeg), 13, (os.path.basename(js), y // r, x // r))
