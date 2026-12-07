import math
import unittest

import bpy
from mathutils import Vector

from postacie.wspolne import bryly, rig, scena
from postacie.wspolne.bryly import Wezel
from postacie.wspolne.rig import Kosc


def zdeformowane(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    wsp = [ev.matrix_world @ v.co for v in me.vertices]
    ev.to_mesh_clear()
    return wsp


class TestRig(unittest.TestCase):
    def setUp(self):
        scena.wyczysc()
        self.kosci = [Kosc('a', (0, 0, 0), (0, 0, 0.4), None),
                      Kosc('b', (0, 0, 0.4), (0, 0, 0.8), 'a'),
                      Kosc('c', (0, 0, 0.8), (0, 0, 1.2), 'b')]
        self.arm = rig.zbuduj_armature('arm', self.kosci)
        self.walec = bryly.z_grafu('walec', [Wezel('0', (0, 0, 0), (0.1, 0.1), None),
                                             Wezel('1', (0, 0, 0.6), (0.1, 0.1), '0'),
                                             Wezel('2', (0, 0, 1.2), (0.1, 0.1), '1')])
        rig.wagi_auto(self.walec, self.arm)

    def test_hierarchia(self):
        kosci = self.arm.data.bones
        self.assertIsNone(kosci['a'].parent)
        self.assertEqual(kosci['b'].parent.name, 'a')
        self.assertEqual(kosci['c'].parent.name, 'b')

    def test_wszystkie_wazone(self):
        for v in self.walec.data.vertices:
            self.assertGreater(sum(g.weight for g in v.groups), 0.0)

    def test_wyklucz_nie_wraca(self):
        # recenzja #1: fallback nie może przywracać wag wykluczonych kości
        scena.wyczysc()
        arm = rig.zbuduj_armature('arm', self.kosci)
        walec = bryly.z_grafu('walec', [Wezel('0', (0, 0, 0), (0.1, 0.1), None),
                                        Wezel('1', (0, 0, 0.6), (0.1, 0.1), '0'),
                                        Wezel('2', (0, 0, 1.2), (0.1, 0.1), '1')])
        rig.wagi_auto(walec, arm, wyklucz=('c',))
        g = walec.vertex_groups.get('c')
        if g is not None:
            for v in walec.data.vertices:
                self.assertFalse(any(x.group == g.index and x.weight > 0 for x in v.groups), v.index)
        for v in walec.data.vertices:
            self.assertGreater(sum(x.weight for x in v.groups), 0.0)

    def test_wagi_gladkie(self):
        # plan 1B Task 1: płat 10×10 nad łańcuchem a-b-c; ≤ 2 grupy, suma 1, maks. waga w kości pod spodem
        import bmesh
        bm = bmesh.new()
        for i in range(10):
            for j in range(10):
                bm.verts.new((-0.2 + 0.04 * i, 0.1, 0.06 + 0.12 * j))
        me = bpy.data.meshes.new('plat')
        bm.to_mesh(me)
        bm.free()
        plat = bpy.data.objects.new('plat', me)
        bpy.context.scene.collection.objects.link(plat)
        rig.wagi_gladkie(plat, self.arm, ['a', 'b', 'c'], n=2)
        nazwy = {g.index: g.name for g in plat.vertex_groups}
        for v in plat.data.vertices:
            wagi = {nazwy[g.group]: g.weight for g in v.groups if g.weight > 0}
            self.assertLessEqual(len(wagi), 2)
            self.assertAlmostEqual(sum(wagi.values()), 1.0, delta=1e-6)
            if abs(v.co.z - 0.6) < 0.07:
                self.assertEqual(max(wagi, key=wagi.get), 'b', v.co)

    def test_deformacja(self):
        przed = zdeformowane(self.walec)
        pb = self.arm.pose.bones['c']
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (math.radians(45), 0, 0)
        po = zdeformowane(self.walec)
        i = max(range(len(przed)), key=lambda k: przed[k].z)
        self.assertGreater((po[i] - przed[i]).length, 0.05)
