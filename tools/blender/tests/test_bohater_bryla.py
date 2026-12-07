import itertools
import unittest

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from postacie.wspolne import bryly, scena
from postacie.bohater import bryla
from postacie.bohater.params import ParamsBohater, punkty_stawow


def wsp(obj):
    return [obj.matrix_world @ v.co for v in obj.data.vertices]


class TestBrylaBohatera(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.p = ParamsBohater()
        cls.pkt = punkty_stawow(cls.p)
        cls.czesci = bryla.zbuduj_bryle(cls.p)
        cls.cialo = wsp(cls.czesci['cialo'])

    def _przekroj(self, z, tol=0.02):
        return [w for w in self.cialo if abs(w.z - z) < tol and abs(w.x) < 0.15]

    def test_wzrost(self):
        z = max(w.z for w in self.cialo + wsp(self.czesci['wlosy']))
        self.assertAlmostEqual(z, 1.80, delta=0.03)

    def test_glowa(self):
        dz = self.czesci['cialo']['dz']
        pz = self.pkt['podbrodek'][2] + dz
        self.assertTrue(0.20 <= max(w.z for w in self.cialo) - pz <= 0.26, max(w.z for w in self.cialo) - pz)

        def szer(z):        # wąski pas ±1 cm: ±2 cm pod brodą łapie już nasadę szyi przy barkach
            x = [w.x for w in self._przekroj(z, tol=0.01)]
            return max(x) - min(x)
        # pod brodą węziej niż głowa (szyja człowieka ≈ 0,7 szerokości głowy)
        self.assertLess(szer(pz), 0.70 * szer(self.pkt['glowa'][2] + dz))

    def test_na_ziemi(self):
        self.assertAlmostEqual(min(w.z for w in self.cialo), 0.0, delta=0.005)
        stopy = [Vector(self.pkt[k]) for k in ('pieta_L', 'pieta_P', 'palce_stopy_L', 'palce_stopy_P')]
        s = sum(stopy, Vector()) / 4
        self.assertAlmostEqual(s.x, 0.0, delta=0.03)
        self.assertAlmostEqual(s.y, 0.0, delta=0.03)

    def test_miecz(self):
        m = wsp(self.czesci['miecz'])
        dl = max((a - b).length for a, b in itertools.combinations(m, 2))
        self.assertAlmostEqual(dl, 1.05, delta=0.02)
        self.assertGreater(min(w.z for w in m), 0.05)

    def test_plaszcz_nie_w_ciele(self):
        bvh = BVHTree.FromObject(self.czesci['cialo'], __import__('bpy').context.evaluated_depsgraph_get())
        for v in wsp(self.czesci['plaszcz']):
            c, n, _, d = bvh.find_nearest(v)
            self.assertGreater((v - c).dot(n), 0.0, v)
            self.assertGreaterEqual(d, 0.008, v)

    def test_plaszcz_nie_z_przodu(self):
        y_bark = self.pkt['bark_L'][1]
        self.assertGreaterEqual(min(w.y for w in wsp(self.czesci['plaszcz'])), y_bark - 0.02)

    def test_symetria(self):
        xs = [w.x for w in self.cialo]
        self.assertAlmostEqual(max(xs), -min(xs), delta=0.01)
        zl = max(w.z for w in self.cialo if w.x > 0.05)
        zp = max(w.z for w in self.cialo if w.x < -0.05)
        self.assertAlmostEqual(zl, zp, delta=0.01)

    def test_budzet(self):
        t = sum(bryly.trojkaty(o) for o in self.czesci.values())
        self.assertTrue(3000 <= t <= 12000, t)
