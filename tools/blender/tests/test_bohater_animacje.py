import math
import unittest
from collections import defaultdict

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from postacie.wspolne import animacja, scena
from postacie.wspolne.animacja import Poza
from postacie.wspolne.ustawienia import Ustawienia
from postacie.bohater import animacje, bryla, szkielet
from postacie.bohater.params import ParamsBohater

KLIPY = [('Idle_Explore', 48, True), ('Walk', 24, True), ('Run', 16, True),
         ('Attack_Sword', 20, False), ('Hit_Recoil', 12, False), ('Death_Collapse', 24, False)]


def zdeformowana(siatka):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = siatka.evaluated_get(dg)
    me = ev.to_mesh()
    wsp = [ev.matrix_world @ v.co for v in me.vertices]
    ev.to_mesh_clear()
    return wsp


def indeksy_czesci(siatka, nazwa):
    nr = list(siatka['czesci']).index(nazwa)
    cz = siatka.data.attributes['czesc'].data
    return [i for i in range(len(cz)) if cz[i].value == nr]


def bvh_czesci(siatka, nazwa, wsp):
    idx = set(indeksy_czesci(siatka, nazwa))
    mapa = {}
    verts, polys = [], []
    for p in siatka.data.polygons:
        if all(v in idx for v in p.vertices):
            polys.append([mapa.setdefault(v, len(mapa)) for v in p.vertices])
    odwr = sorted(mapa, key=mapa.get)
    verts = [wsp[i] for i in odwr]
    return BVHTree.FromPolygons(verts, polys)


class TestAnimacjeBohatera(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.p = ParamsBohater()
        cls.u = Ustawienia()
        czesci = bryla.zbuduj_bryle(cls.p)
        cls.dz = czesci['cialo']['dz']
        cls.arm, cls.siatka = szkielet.zbuduj_rig(cls.p, czesci)
        animacje.wypal_wszystkie(cls.arm, cls.p, cls.u, cls.siatka)
        b = cls.arm.data.bones
        cls.dl_nogi = b['thigh_L'].length + b['calf_L'].length

    def poz(self, kosc, klatka, ogon=False):
        return animacja.pozycja_kosci(self.arm, kosc, klatka, ogon)

    def test_lista_klipow(self):
        self.assertEqual([(k.nazwa, k.klatki, k.petla) for k in animacje.klipy_bohatera(self.p)], KLIPY)
        self.assertEqual(sorted(a.name for a in bpy.data.actions), sorted(n for n, _, _ in KLIPY))

    def test_poza_bazowa(self):
        # ramiona opuszczone z pozy A, łokcie zgięte w przód (nie w tył)
        self.arm.animation_data.action = None
        animacja._ustaw_poze(self.arm, {}, szkielet.poza_bazowa())
        bpy.context.view_layer.update()
        for s in 'LR':
            dlon = self.arm.pose.bones[f'hand_{s}'].tail
            lokiec = self.arm.pose.bones[f'forearm_{s}'].head
            self.assertLess(abs(dlon.x), 0.36, s)
            self.assertLess(dlon.y, lokiec.y - 0.02, s)
        animacja._ustaw_poze(self.arm, {}, Poza())

    def test_petle(self):
        for nazwa, n, petla in KLIPY:
            if petla:
                animacja.ustaw_akcje(self.arm, nazwa)
                for pb in self.arm.pose.bones:
                    self.assertLess((self.poz(pb.name, 0, True) - self.poz(pb.name, n, True)).length, 0.002,
                                    (nazwa, pb.name))

    def test_w_miejscu(self):
        for nazwa, n, _ in KLIPY:
            animacja.ustaw_akcje(self.arm, nazwa)
            for k in range(0, n, 3):
                self.assertLess(self.poz('root', k).length, 1e-6)

    def test_stopy_na_ziemi(self):
        konce = szkielet.konce_stop(self.p, self.dz)
        for nazwa in ('Walk', 'Run'):
            fazy, beta, dl = animacje.chod(self.p, nazwa)
            n = animacja.ustaw_akcje(self.arm, nazwa)
            v = dl / (beta * n)
            for s, kosc in szkielet.KONCE_NOG.items():
                podparcie = [i for i in range(n + 1) if ((i / n - fazy[s]) % 1.0) < beta]
                pary = [(i, i + 1) for i in podparcie if i + 1 in podparcie]
                self.assertGreater(len(pary), 0, (nazwa, s))
                for i, j in pary:
                    a, b = self.poz(kosc, i, True), self.poz(kosc, j, True)
                    self.assertAlmostEqual(a.z, konce[s].z, delta=0.01, msg=(nazwa, s, i))
                    self.assertAlmostEqual(b.y - a.y, v, delta=0.15 * v, msg=(nazwa, s, i))

    def test_zasieg_ik(self):
        for nazwa in ('Walk', 'Run'):
            n = animacja.ustaw_akcje(self.arm, nazwa)
            for k in range(n):
                for s in 'LR':
                    d = (self.poz(f'thigh_{s}', k) - self.poz(f'foot_{s}', k)).length
                    self.assertLessEqual(d, 0.995 * self.dl_nogi, (nazwa, k, s))

    def test_bieg_lot(self):
        konce = szkielet.konce_stop(self.p, self.dz)
        n = animacja.ustaw_akcje(self.arm, 'Run')
        lot = [k for k in range(n) if all(self.poz(f'toe_{s}', k, True).z > konce[s].z + 0.015 for s in 'LR')]
        self.assertGreaterEqual(len(lot), 2, lot)
        katy = []
        for k in range(n):
            w = self.poz('neck_01', k) - self.poz('pelvis', k)
            katy.append(math.degrees(w.angle(Vector((0, 0, 1)))))
        self.assertAlmostEqual(sum(katy) / n, self.p.pochylenie_run, delta=4.0)

    def test_bez_przenikania(self):
        for nazwa, n, _ in KLIPY:
            animacja.ustaw_akcje(self.arm, nazwa)
            for k in range(0, n, 2):
                bpy.context.scene.frame_set(k)
                self.assertGreaterEqual(min(w.z for w in zdeformowana(self.siatka)), -0.02, (nazwa, k))

    def test_zamach_i_ciecie(self):
        animacja.ustaw_akcje(self.arm, 'Attack_Sword')
        miecz = indeksy_czesci(self.siatka, 'miecz')

        def koniec(k):
            bpy.context.scene.frame_set(k)
            w = zdeformowana(self.siatka)
            r = self.poz('hand_R', k)
            return max((w[i] for i in miecz), key=lambda v: (v - r).length)
        k5 = koniec(5)
        self.assertGreater(k5.y, self.poz('hand_R', 5).y + 0.3, k5)
        self.assertLess(k5.z, self.poz('head', 5).z, k5)
        k9 = koniec(9)
        self.assertLess(k9.z, self.p.pas_z + self.dz, k9)
        self.assertLess(k9.y, -0.3, k9)

    def test_ostrze_poza_tulowiem(self):
        animacja.ustaw_akcje(self.arm, 'Attack_Sword')
        miecz = indeksy_czesci(self.siatka, 'miecz')
        for k in range(5, 13):
            bpy.context.scene.frame_set(k)
            w = zdeformowana(self.siatka)
            bvh = bvh_czesci(self.siatka, 'cialo', w)
            for i in miecz:
                c, n, _, d = bvh.find_nearest(w[i])
                if d < 0.05:
                    self.assertGreaterEqual((w[i] - c).dot(n), 0.0, (k, i))

    def test_plaszcz_za_nogami(self):
        grupy = {g.index: g.name for g in self.siatka.vertex_groups}
        nogi = [v.index for v in self.siatka.data.vertices
                if sum(g.weight for g in v.groups if grupy[g.group].startswith(('thigh_', 'calf_'))) > 0.5
                and v.index in set(indeksy_czesci(self.siatka, 'cialo'))]
        plaszcz = indeksy_czesci(self.siatka, 'plaszcz')
        # recenzja końcowa #1: wszystkie klipy poza upadkiem (w Hit_Recoil płaszcz wchodził w nogi)
        for nazwa in ('Idle_Explore', 'Walk', 'Run', 'Attack_Sword', 'Hit_Recoil'):
            n = animacja.ustaw_akcje(self.arm, nazwa)
            for k in range(n):
                bpy.context.scene.frame_set(k)
                w = zdeformowana(self.siatka)
                zmin, zmax = min(w[i].z for i in plaszcz), max(w[i].z for i in plaszcz)
                bvh = bvh_czesci(self.siatka, 'plaszcz', w)
                # noga za płaszczem = promień z nogi w przód (−Y) trafia w płaszcz
                for i in nogi:
                    if abs(w[i].x) < 0.15 and zmin < w[i].z < zmax:
                        trafienie = bvh.ray_cast(w[i], Vector((0, -1, 0)), 1.0)
                        self.assertIsNone(trafienie[0], (nazwa, k, i, w[i]))

    def test_plaszcz_bez_rozdarc(self):
        nr = list(self.siatka['czesci']).index('plaszcz')
        cz = self.siatka.data.attributes['czesc'].data
        sciany = [p.index for p in self.siatka.data.polygons if all(cz[v].value == nr for v in p.vertices)]

        def pola():
            ev = self.siatka.evaluated_get(bpy.context.evaluated_depsgraph_get())
            me = ev.to_mesh()
            w = [me.polygons[i].area for i in sciany]
            ev.to_mesh_clear()
            return w
        self.arm.animation_data.action = None
        animacja._ustaw_poze(self.arm, {}, Poza())
        bpy.context.view_layer.update()
        spoczynek = pola()
        for nazwa, klatki in (('Run', (0, 4, 8, 12)), ('Death_Collapse', (23,))):
            animacja.ustaw_akcje(self.arm, nazwa)
            for k in klatki:
                bpy.context.scene.frame_set(k)
                for a, b in zip(spoczynek, pola()):
                    if a > 1e-8:
                        self.assertTrue(0.25 <= b / a <= 4.0, (nazwa, k, b / a))

    def test_smierc(self):
        n = animacja.ustaw_akcje(self.arm, 'Death_Collapse')
        cialo = indeksy_czesci(self.siatka, 'cialo')
        for k in range(n):
            bpy.context.scene.frame_set(k)
            mz = min(w.z for w in zdeformowana(self.siatka))
            self.assertTrue(-0.02 <= mz <= 0.03, (k, mz))
        bpy.context.scene.frame_set(n - 1)
        w = zdeformowana(self.siatka)
        self.assertLess(max(v.z for v in w), 0.65)     # leży: grubość tułowia z płaszczem (masywniejsza sylwetka)
        self.assertLessEqual(min(w[i].z for i in cialo), 0.05)
        d = (self.poz('thigh_L', 7) - self.poz('foot_L', 7)).length
        self.assertLess(d, 0.85 * self.dl_nogi)

    def test_plaszcz_nad_biodrami_po_upadku(self):
        n = animacja.ustaw_akcje(self.arm, 'Death_Collapse')
        ubranie = indeksy_czesci(self.siatka, 'cialo') + indeksy_czesci(self.siatka, 'poly')
        for k in range(n - 6, n):
            bpy.context.scene.frame_set(k)
            w = zdeformowana(self.siatka)
            plaszcz = bvh_czesci(self.siatka, 'plaszcz', w)
            for i in ubranie:
                v = w[i]
                trafienie, _, _, _ = plaszcz.ray_cast(Vector((v.x, v.y, 2)), Vector((0, 0, -1)))
                if trafienie is not None:
                    self.assertLessEqual(v.z - trafienie.z, 0.002, (k, i))
