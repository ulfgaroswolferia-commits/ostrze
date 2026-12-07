import glob
import os
import tempfile
import unittest

import bpy
from mathutils import Vector

import build_wilk
from postacie.wspolne import scena
from tests.test_wilk_rig import KOSCI_SPEC

KLIPY = ['Walk_Prowl', 'Attack_Bite_Pounce']


def bajty(sciezka):
    import OpenImageIO as oiio
    return oiio.ImageBuf(sciezka).get_pixels(oiio.UINT8)


class TestBuild(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.katalog = tempfile.mkdtemp()
        build_wilk.zbuduj(cls.katalog, szybko=True, klipy=KLIPY)
        scena.wyczysc()
        bpy.ops.import_scene.gltf(filepath=os.path.join(cls.katalog, 'wolf_ostrze.glb'))
        cls.arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        # importer glTF dodaje też 'Icosphere' (kształt kości) — bierzemy siatkę podpiętą pod armaturę
        cls.siatka = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == cls.arm)
        assert cls.siatka.name == 'wolf_ostrze_mesh', cls.siatka.name

    def test_glb_klipy(self):
        self.assertEqual(sorted(a.name for a in bpy.data.actions), sorted(KLIPY))
        self.assertTrue(KOSCI_SPEC <= {b.name for b in self.arm.data.bones}, KOSCI_SPEC - {b.name for b in self.arm.data.bones})

    def test_glb_skala(self):
        self.arm.animation_data.action = None
        bpy.context.view_layer.update()
        wsp = [self.siatka.matrix_world @ v.co for v in self.siatka.data.vertices]
        self.assertTrue(0.85 <= max(w.z for w in wsp) <= 1.05, max(w.z for w in wsp))
        self.assertAlmostEqual(min(w.z for w in wsp), 0.0, delta=0.01)

    def test_glb_petla(self):
        akcja = bpy.data.actions['Walk_Prowl']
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
                self.assertTrue(os.path.isfile(os.path.join(s, f'wolf_ostrze__{k}{przyrostek}')), (k, przyrostek))
        for nazwa in ('preview/contact_sheet.png', 'preview/podglad.html', 'wolf_ostrze.blend'):
            self.assertTrue(os.path.isfile(os.path.join(self.katalog, nazwa)), nazwa)

    def test_margines(self):
        import json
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

    def test_html(self):
        with open(os.path.join(self.katalog, 'preview', 'podglad.html'), encoding='utf-8') as f:
            html = f.read()
        for webp in glob.glob(os.path.join(self.katalog, 'sprites', '*.webp')):
            if not webp.endswith('__normal.webp'):
                self.assertIn(os.path.basename(webp), html)
