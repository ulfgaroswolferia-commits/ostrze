import math
import unittest

import bpy
from mathutils import Vector

from postacie.wspolne import scena
from postacie.wilk import bryla, szkielet
from postacie.wilk.params import ParamsWilk

KOSCI_SPEC = {
    'root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'neck_02', 'head', 'jaw', 'ear_L', 'ear_R',
    'tail_01', 'tail_02', 'tail_03', 'tail_04',
} | {f'{k}_{s}' for s in 'LR' for k in ('scapula', 'upper_arm', 'forearm', 'wrist', 'paw_front',
                                         'thigh', 'shin', 'hock', 'paw_hind')}


def pola_scian_ciala(obj):
    """Pola ścian należących do części 'cialo' (wszystkie wierzchołki ściany z części 0)."""
    nr = list(obj['czesci']).index('cialo')
    czesc = obj.data.attributes['czesc'].data
    sciany = [p.index for p in obj.data.polygons if all(czesc[v].value == nr for v in p.vertices)]
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    pola = [me.polygons[i].area for i in sciany]
    ev.to_mesh_clear()
    return pola


class TestRigWilka(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.p = ParamsWilk()
        cls.arm, cls.siatka = szkielet.zbuduj_rig(cls.p, bryla.zbuduj_bryle(cls.p))

    def tearDown(self):
        for pb in self.arm.pose.bones:
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = (0, 0, 0)

    def test_nazwy(self):
        self.assertEqual({b.name for b in self.arm.data.bones}, KOSCI_SPEC)

    def test_root_w_zerze(self):
        self.assertLess(self.arm.data.bones['root'].head_local.length, 1e-6)

    def test_wagi(self):
        for v in self.siatka.data.vertices:
            self.assertGreater(sum(g.weight for g in v.groups), 0.0, v.index)

    def test_wagi_sztywne(self):
        grupy = {g.index: g.name for g in self.siatka.vertex_groups}
        nazwy_czesci = list(self.siatka['czesci'])
        czesc = self.siatka.data.attributes['czesc'].data
        for nazwa_czesci, kosc in (('zuchwa', 'jaw'), ('kryza', 'neck_02'), ('policzki', 'head')):
            nr = nazwy_czesci.index(nazwa_czesci)
            indeksy = [i for i in range(len(czesc)) if czesc[i].value == nr]
            self.assertGreater(len(indeksy), 0)
            for i in indeksy:
                wagi = {grupy[g.group]: round(g.weight, 6) for g in self.siatka.data.vertices[i].groups if g.weight > 0}
                self.assertEqual(wagi, {kosc: 1.0}, (nazwa_czesci, i))

    def test_cialo_bez_zuchwy_i_uszu(self):
        # recenzja #1: wierzchołki ciała nie mogą mieć wag w jaw / ear_*
        nr = list(self.siatka['czesci']).index('cialo')
        czesc = self.siatka.data.attributes['czesc'].data
        zakazane = {self.siatka.vertex_groups[n].index for n in ('jaw', 'ear_L', 'ear_R')
                    if n in self.siatka.vertex_groups}
        for v in self.siatka.data.vertices:
            if czesc[v.index].value == nr:
                self.assertFalse(any(g.group in zakazane and g.weight > 0 for g in v.groups), v.index)

    def test_kosci_w_bryle(self):
        ws = [v.co for v in self.siatka.data.vertices]
        mn = Vector([min(w[i] for w in ws) - 0.03 for i in range(3)])
        mx = Vector([max(w[i] for w in ws) + 0.03 for i in range(3)])
        for b in self.arm.data.bones:
            if any(k in b.name for k in ('upper_arm', 'forearm', 'wrist', 'paw', 'thigh', 'shin', 'hock')):
                h = b.head_local
                self.assertTrue(all(mn[i] <= h[i] <= mx[i] for i in range(3)), b.name)

    def test_bez_rozdarc(self):
        przed = pola_scian_ciala(self.siatka)
        self.assertGreater(len(przed), 100)
        for nazwa, kat in (('hock_L', -40), ('spine_02', 20)):
            pb = self.arm.pose.bones[nazwa]
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = (math.radians(kat), 0, 0)
        po = pola_scian_ciala(self.siatka)
        for a, b in zip(przed, po):
            if a > 1e-8:
                self.assertTrue(0.25 <= b / a <= 4.0, b / a)
