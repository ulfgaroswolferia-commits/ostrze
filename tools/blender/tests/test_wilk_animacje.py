import unittest

import bpy
from mathutils import Vector

from postacie.wspolne import animacja, scena
from postacie.wspolne.ustawienia import Ustawienia
from postacie.wilk import animacje, bryla, szkielet
from postacie.wilk.params import ParamsWilk

KLIPY = [('Idle_Alert', 48, True), ('Walk_Prowl', 24, True), ('Run_Gallop', 14, True),
         ('Attack_Bite_Pounce', 20, False), ('Hit_Recoil', 12, False), ('Death_Collapse', 22, False)]


def siatka_w_klatce(siatka, klatka):
    bpy.context.scene.frame_set(klatka)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = siatka.evaluated_get(dg)
    me = ev.to_mesh()
    wsp = [ev.matrix_world @ v.co for v in me.vertices]
    ev.to_mesh_clear()
    return wsp


def pola_ciala(siatka, klatka):
    nr = list(siatka['czesci']).index('cialo')
    czesc = siatka.data.attributes['czesc'].data
    sciany = [p.index for p in siatka.data.polygons if all(czesc[v].value == nr for v in p.vertices)]
    bpy.context.scene.frame_set(klatka)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = siatka.evaluated_get(dg)
    me = ev.to_mesh()
    pola = [me.polygons[i].area for i in sciany]
    ev.to_mesh_clear()
    return pola


class TestAnimacjeWilka(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.p = ParamsWilk()
        cls.u = Ustawienia()
        cls.arm, cls.siatka = szkielet.zbuduj_rig(cls.p, bryla.zbuduj_bryle(cls.p))
        animacje.wypal_wszystkie(cls.arm, cls.p, cls.u, cls.siatka)

    def test_lista_klipow(self):
        self.assertEqual([(k.nazwa, k.klatki, k.petla) for k in animacje.klipy_wilka(self.p)], KLIPY)
        self.assertEqual(sorted(a.name for a in bpy.data.actions), sorted(n for n, _, _ in KLIPY))

    def test_petle(self):
        for nazwa, n, petla in KLIPY:
            if not petla:
                continue
            animacja.ustaw_akcje(self.arm, nazwa)
            for pb in self.arm.pose.bones:
                a = animacja.pozycja_kosci(self.arm, pb.name, 0, ogon=True)
                b = animacja.pozycja_kosci(self.arm, pb.name, n, ogon=True)
                self.assertLess((a - b).length, 0.002, (nazwa, pb.name))

    def test_w_miejscu(self):
        for nazwa, n, _ in KLIPY:
            animacja.ustaw_akcje(self.arm, nazwa)
            for k in range(0, n, 3):
                self.assertLess(animacja.pozycja_kosci(self.arm, 'root', k).length, 1e-6)

    def test_lapy_na_ziemi(self):
        konce = szkielet.konce_lap(self.p)
        for nazwa in ('Walk_Prowl', 'Run_Gallop'):
            fazy, beta, dl = animacje.chod(self.p, nazwa)
            n = animacja.ustaw_akcje(self.arm, nazwa)
            v_klatka = dl / (beta * n)
            for noga, kosc in szkielet.KONCE_NOG.items():
                podparcie = [i for i in range(n + 1) if ((i / n - fazy[noga]) % 1.0) < beta]
                pary = [(i, i + 1) for i in podparcie if i + 1 in podparcie]
                self.assertGreater(len(pary), 0, (nazwa, noga))
                for i, j in pary:
                    a = animacja.pozycja_kosci(self.arm, kosc, i, ogon=True)
                    b = animacja.pozycja_kosci(self.arm, kosc, j, ogon=True)
                    self.assertAlmostEqual(a.z, konce[noga].z, delta=0.01, msg=(nazwa, noga, i))
                    self.assertAlmostEqual(b.y - a.y, v_klatka, delta=0.15 * v_klatka, msg=(nazwa, noga, i))

    def test_bez_przenikania(self):
        for nazwa, n, _ in KLIPY:
            animacja.ustaw_akcje(self.arm, nazwa)
            for k in range(0, n, 2):
                self.assertGreaterEqual(min(w.z for w in siatka_w_klatce(self.siatka, k)), -0.02, (nazwa, k))

    def test_atak_paszcza(self):
        animacja.ustaw_akcje(self.arm, 'Attack_Bite_Pounce')

        def kat(k):
            bpy.context.scene.frame_set(k)
            g = self.arm.pose.bones['head']
            z = self.arm.pose.bones['jaw']
            return (g.tail - g.head).angle(z.tail - z.head)

        spoczynek = (self.arm.data.bones['head'].tail_local - self.arm.data.bones['head'].head_local).angle(
            self.arm.data.bones['jaw'].tail_local - self.arm.data.bones['jaw'].head_local)
        import math
        for k in range(6, 11):
            self.assertGreaterEqual(math.degrees(kat(k) - spoczynek), 30.0, k)

    def test_atak_powrot_bez_poslizgu(self):
        # recenzja #4: łapa stojąca na ziemi nie może jechać po ziemi w powrocie po skoku
        konce = szkielet.konce_lap(self.p)
        animacja.ustaw_akcje(self.arm, 'Attack_Bite_Pounce')
        for noga, kosc in szkielet.KONCE_NOG.items():
            poz = [animacja.pozycja_kosci(self.arm, kosc, k, ogon=True) for k in range(11, 20)]
            for a, b in zip(poz, poz[1:]):
                if a.z < konce[noga].z + 0.01 and b.z < konce[noga].z + 0.01:
                    self.assertLess((b - a).xy.length, 0.01, (noga, a, b))

    def test_smierc_na_ziemi(self):
        # recenzja #5: w każdej klatce ciało opiera się o ziemię (nie wisi, nie przenika)
        n = animacja.ustaw_akcje(self.arm, 'Death_Collapse')
        for k in range(n):
            mz = min(w.z for w in siatka_w_klatce(self.siatka, k))
            self.assertTrue(-0.02 <= mz <= 0.03, (k, mz))

    def test_smierc_nogi_ugiete(self):
        # recenzja #5: przy upadku łapy się uginają (koniec nogi bliżej barku/biodra niż w spoczynku)
        n = animacja.ustaw_akcje(self.arm, 'Death_Collapse')
        for noga, (gora, kosc) in {'LF': ('upper_arm_L', 'paw_front_L'), 'RH': ('thigh_R', 'paw_hind_R')}.items():
            b = self.arm.data.bones
            spoczynek = (b[kosc].tail_local - b[gora].head_local).length
            d = (animacja.pozycja_kosci(self.arm, kosc, n - 1, ogon=True)
                 - animacja.pozycja_kosci(self.arm, gora, n - 1)).length
            self.assertLess(d, 0.85 * spoczynek, noga)

    def test_smierc_lezy(self):
        n = animacja.ustaw_akcje(self.arm, 'Death_Collapse')
        wsp = siatka_w_klatce(self.siatka, n - 1)
        self.assertLess(max(w.z for w in wsp), 0.45)
        self.assertTrue(-0.02 <= min(w.z for w in wsp) <= 0.03, min(w.z for w in wsp))

    def test_smierc_zad_bez_kantu(self):
        # uwaga deva #4: w końcowej pozie upadku brak kanciastego załamania przy zadzie
        # (był płaski koniec Skin: kąt normalnych sąsiednich ścian 168°)
        import math
        from collections import defaultdict
        n = animacja.ustaw_akcje(self.arm, 'Death_Collapse')
        bpy.context.scene.frame_set(n - 1)
        nr = list(self.siatka['czesci']).index('cialo')
        cz = self.siatka.data.attributes['czesc'].data
        pel = self.arm.data.bones['pelvis'].head_local
        sc = [q.index for q in self.siatka.data.polygons
              if all(cz[v].value == nr for v in q.vertices) and (q.center - pel).length < 0.25]
        ev = self.siatka.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        kr = defaultdict(list)
        for i in sc:
            for k in me.polygons[i].edge_keys:
                kr[k].append(i)
        kat = max(math.degrees(me.polygons[a].normal.angle(me.polygons[b].normal))
                  for a, b in (f for f in kr.values() if len(f) == 2))
        ev.to_mesh_clear()
        self.assertLessEqual(kat, 150)

    def test_galop_bez_rozdarc(self):
        animacja.ustaw_akcje(self.arm, 'Run_Gallop')
        self.arm.animation_data.action = None
        for pb in self.arm.pose.bones:      # bez akcji poza zostaje z poprzedniej ewaluacji — zeruj jawnie
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
        bpy.context.scene.frame_set(0)
        spoczynek = pola_ciala(self.siatka, 0)
        animacja.ustaw_akcje(self.arm, 'Run_Gallop')
        for k in (0, 4, 7, 10):
            for a, b in zip(spoczynek, pola_ciala(self.siatka, k)):
                if a > 1e-8:
                    self.assertTrue(0.25 <= b / a <= 4.0, (k, b / a))
