import unittest

import bmesh
import bpy
from mathutils import Vector

from postacie.wspolne import bryly, scena
from postacie.wspolne.bryly import Wezel


def granice(obj):
    ws = [obj.matrix_world @ v.co for v in obj.data.vertices]
    return (Vector((min(w.x for w in ws), min(w.y for w in ws), min(w.z for w in ws))),
            Vector((max(w.x for w in ws), max(w.y for w in ws), max(w.z for w in ws))))


def wyspy(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    nieodwiedzone, ile = set(bm.verts), 0
    while nieodwiedzone:
        ile += 1
        stos = [nieodwiedzone.pop()]
        while stos:
            v = stos.pop()
            for e in v.link_edges:
                o = e.other_vert(v)
                if o in nieodwiedzone:
                    nieodwiedzone.remove(o)
                    stos.append(o)
    bm.free()
    return ile


class TestBryly(unittest.TestCase):
    def setUp(self):
        scena.wyczysc()

    def test_graf_prosty(self):
        obj = bryly.z_grafu("g", [Wezel("a", (0, 0, 0), (0.1, 0.1), None),
                                  Wezel("b", (0, 0, 0.5), (0.1, 0.1), "a"),
                                  Wezel("c", (0, 0, 1.0), (0.1, 0.1), "b")])
        mn, mx = granice(obj)
        self.assertAlmostEqual(mn.z, 0.0, delta=0.03)
        self.assertAlmostEqual(mx.z, 1.0, delta=0.03)
        self.assertTrue(0.08 <= mx.x <= 0.10, mx.x)

    def test_graf_rozgalezienie(self):
        obj = bryly.z_grafu("y", [Wezel("a", (0, 0, 0), (0.1, 0.1), None),
                                  Wezel("b", (0, 0, 0.5), (0.1, 0.1), "a"),
                                  Wezel("l", (-0.3, 0, 0.9), (0.08, 0.08), "b"),
                                  Wezel("p", (0.3, 0, 0.9), (0.08, 0.08), "b")])
        self.assertEqual(wyspy(obj), 1)
        self.assertGreater(bryly.trojkaty(obj), 0)

    def test_plat(self):
        baza = [Vector((0, 0, 0)), Vector((0.1, 0, 0)), Vector((0.2, 0, 0))]
        obj = bryly.plat_zabkowany("p", baza, Vector((0, 0, 1)), 0.15, zeby=5)
        self.assertGreaterEqual(bryly.trojkaty(obj), 10)
        mn, mx = granice(obj)
        self.assertAlmostEqual(mx.z - mn.z, 0.15, delta=0.01)

    def test_poz0(self):
        obj = bryly.z_grafu("g", [Wezel("a", (0, 0, 0), (0.1, 0.1), None),
                                  Wezel("b", (0, 0, 0.5), (0.1, 0.1), "a")])
        bryly.zapisz_poz0(obj)
        stare = [v.co.copy() for v in obj.data.vertices]
        for v in obj.data.vertices:
            v.co.z += 1.0
        atr = obj.data.attributes['poz0']
        for i, s in enumerate(stare):
            self.assertAlmostEqual((Vector(atr.data[i].vector) - s).length, 0.0, places=6)

    def test_polacz(self):
        a = bryly.stozek("a", Vector((0, 0, 0)), Vector((0, 0, 0.2)), 0.05)
        b = bryly.stozek("b", Vector((1, 0, 0)), Vector((1, 0, 0.2)), 0.05)
        a.vertex_groups.new(name="grupa_a").add(list(range(len(a.data.vertices))), 1.0, 'REPLACE')
        suma = bryly.trojkaty(a) + bryly.trojkaty(b)
        obj = bryly.polacz("ab", [a, b])
        self.assertEqual(len([o for o in bpy.data.objects if o.type == 'MESH']), 1)
        self.assertEqual(bryly.trojkaty(obj), suma)
        self.assertIn("grupa_a", obj.vertex_groups)
