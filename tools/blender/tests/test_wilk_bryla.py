import unittest

from mathutils import Vector

from postacie.wspolne import bryly, scena
from postacie.wilk import bryla
from postacie.wilk.params import ParamsWilk, punkty_stawow


class TestBrylaWilka(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.p = ParamsWilk()
        cls.pkt = punkty_stawow(cls.p)
        cls.czesci = bryla.zbuduj_bryle(cls.p)
        cialo = cls.czesci['cialo']
        cls.wsp = [cialo.matrix_world @ v.co for v in cialo.data.vertices]

    def test_klab(self):
        ky = self.pkt['klab'][1]
        z = max(w.z for w in self.wsp if abs(w.y - ky) < 0.08)
        self.assertAlmostEqual(z, 0.85, delta=0.03)

    def test_tulow(self):
        # dl_tulowia = od czubka nosa do tyłu zadu (ruling Task 3)
        self.assertAlmostEqual(abs(self.pkt['zad'][1] - self.pkt['nos'][1]), 1.30, delta=0.01)

    def test_ogon(self):
        ogon = [Vector(self.pkt[f'ogon_{i}']) for i in range(4)]
        self.assertAlmostEqual(sum((b - a).length for a, b in zip(ogon, ogon[1:])), 0.45, delta=0.01)

    def test_na_ziemi(self):
        self.assertAlmostEqual(min(w.z for w in self.wsp), 0.0, delta=0.005)
        lapy = [Vector(self.pkt[k]) for k in ('lapa_PL', 'lapa_PP', 'lapa_TL', 'lapa_TP')]
        srodek = sum(lapy, Vector()) / 4
        self.assertAlmostEqual(srodek.x, 0.0, delta=0.02)
        self.assertAlmostEqual(srodek.y, 0.0, delta=0.02)

    def test_przod_minus_y(self):
        najdalej = min(self.wsp, key=lambda w: w.y)
        self.assertLess((najdalej - Vector(self.pkt['nos'])).length, 0.05)

    def test_budzet(self):
        self.assertLessEqual(sum(bryly.trojkaty(o) for o in self.czesci.values()), 10000)

    def _przekroj(self, y, tol=0.02):
        return [w for w in self.wsp if abs(w.y - y) < tol]

    def test_czaszka_szeroka(self):
        # 2026-12-03: głowa jak u charta — czaszka wilka wyraźnie szersza od szyi
        czaszka = max(abs(w.x) for w in self._przekroj(self.pkt['glowa'][1]))
        self.assertGreaterEqual(czaszka, 0.11)

    def test_glowa_romb(self):
        # 2026-12-03: z góry głowa jak romb — najszersza przy uszach, zwęża się do szyi i do pyska
        def szer(y):
            return max(abs(w.x) for w in self._przekroj(y) if w.z > 0.6)
        czaszka = szer(self.pkt['glowa'][1])
        self.assertGreaterEqual(czaszka / szer(self.pkt['szyja_2'][1]), 1.4)
        self.assertGreaterEqual(czaszka / szer(self.pkt['pysk'][1]), 1.8)

    def test_pysk_masywny(self):
        przekroj = self._przekroj(self.pkt['pysk'][1], tol=0.04)   # ±2 cm trafia za mało wierzchołków
        self.assertGreaterEqual(max(w.z for w in przekroj) - min(w.z for w in przekroj), 0.11)

    def test_ogon_puszysty_bez_grzebienia(self):
        # 2026-12-03: ząbkowane płaty wyglądały jak grzebień; ogon to gruba kita odsunięta od zadu
        self.assertNotIn('ogon_platy', self.czesci)
        o2 = Vector(self.pkt['ogon_2'])
        grubosc = max(abs(w.x) for w in self.wsp if (w - o2).length < 0.12 and w.y > o2.y - 0.03)
        self.assertGreaterEqual(grubosc, 0.075)
        # koniec kity wyraźnie za stawem skokowym (nie przyklejony do nóg)
        self.assertGreaterEqual(self.pkt['ogon_3'][1] - self.pkt['skok_L'][1], 0.25)

    def test_lapy_masywne(self):
        # 2026-12-03: nogi charta za cienkie (było 6,9 cm); przedramię w połowie ≥ 8 cm
        # (grubsze przeguby zgniatają siatkę w galopie)
        a, b = Vector(self.pkt['lokiec_L']), Vector(self.pkt['nadgarstek_L'])
        s = (a + b) / 2
        x = [w.x for w in self.wsp if abs(w.z - s.z) < 0.015 and abs(w.y - s.y) < 0.08 and w.x > 0.03]
        self.assertGreaterEqual(max(x) - min(x), 0.08)

    def test_oczy_na_glowie(self):
        # uwaga deva #3: punkty oczu (maska koloru) muszą leżeć na powierzchni głowy
        from mathutils.bvhtree import BVHTree
        import bpy
        bvh = BVHTree.FromObject(self.czesci['cialo'], bpy.context.evaluated_depsgraph_get())
        dz = self.czesci['cialo']['dz']
        for s in ('L', 'P'):
            oko = Vector(self.pkt[f'oko_{s}']) + Vector((0, 0, dz))
            self.assertLess(bvh.find_nearest(oko)[3], 0.01, s)

    def test_futro_przylega(self):
        # uwaga deva #2: kryza i policzki bez ostrych, odstających trójkątów
        from mathutils.bvhtree import BVHTree
        import bpy
        bvh = BVHTree.FromObject(self.czesci['cialo'], bpy.context.evaluated_depsgraph_get())
        for n in ('kryza', 'policzki'):
            d = max(bvh.find_nearest(self.czesci[n].matrix_world @ v.co)[3] for v in self.czesci[n].data.vertices)
            self.assertLessEqual(d, 0.04, n)

    def test_symetria(self):
        xs = [w.x for w in self.wsp]
        self.assertAlmostEqual(max(xs), -min(xs), delta=0.01)
