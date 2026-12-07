import unittest

import bpy
from mathutils import Vector

from postacie.wspolne import animacja, scena
from postacie.wspolne.animacja import Poza
from postacie.bohater import bryla, szkielet
from postacie.bohater.params import ParamsBohater

KOSCI_SPEC = {'root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'socket_back', 'bow_string'} | {
    f'{k}_{s}' for s in 'LR' for k in ('clavicle', 'upperarm', 'forearm', 'hand', 'thumb', 'fingers',
                                       'thigh', 'calf', 'foot', 'toe', 'socket_hand')} | {
    f'cloak_{c}_0{r}' for c in 'LCR' for r in (1, 2, 3)}
NIEDEFORMUJACE = {'root', 'socket_hand_R', 'socket_hand_L', 'socket_back', 'bow_string'}


def siatka_czesci(siatka, nazwa):
    """Indeksy wierzchołków części i ich bieżące (zdeformowane) pozycje."""
    nr = list(siatka['czesci']).index(nazwa)
    cz = siatka.data.attributes['czesc'].data
    idx = [i for i in range(len(cz)) if cz[i].value == nr]
    dg = bpy.context.evaluated_depsgraph_get()
    ev = siatka.evaluated_get(dg)
    me = ev.to_mesh()
    poz = [ev.matrix_world @ me.vertices[i].co for i in idx]
    ev.to_mesh_clear()
    return idx, poz


def pola(siatka, nazwa):
    nr = list(siatka['czesci']).index(nazwa)
    cz = siatka.data.attributes['czesc'].data
    sciany = [p.index for p in siatka.data.polygons if all(cz[v].value == nr for v in p.vertices)]
    dg = bpy.context.evaluated_depsgraph_get()
    ev = siatka.evaluated_get(dg)
    me = ev.to_mesh()
    wynik = [me.polygons[i].area for i in sciany]
    ev.to_mesh_clear()
    return wynik


class TestRigBohatera(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.p = ParamsBohater()
        cls.arm, cls.siatka = szkielet.zbuduj_rig(cls.p, bryla.zbuduj_bryle(cls.p))

    def pozuj(self, obroty_swiat):
        animacja._ustaw_poze(self.arm, {}, Poza(obroty_swiat=obroty_swiat))
        bpy.context.view_layer.update()

    def tearDown(self):
        self.pozuj({})

    def test_nazwy(self):
        nazwy = {b.name for b in self.arm.data.bones}
        self.assertTrue(KOSCI_SPEC <= nazwy, KOSCI_SPEC - nazwy)
        self.assertEqual({b.name for b in self.arm.data.bones if not b.use_deform}, NIEDEFORMUJACE)

    def test_wagi(self):
        for v in self.siatka.data.vertices:
            self.assertGreater(sum(g.weight for g in v.groups), 0.0, v.index)

    def test_sztywne(self):
        for czesc, kosc, obrot in (('miecz', 'hand_R', [('X', 60)]), ('wlosy', 'head', [('Z', 40)])):
            _, przed = siatka_czesci(self.siatka, czesc)
            self.pozuj({kosc: obrot})
            _, po = siatka_czesci(self.siatka, czesc)
            glowa = self.arm.matrix_world @ self.arm.pose.bones[kosc].head
            glowa0 = self.arm.data.bones[kosc].head_local
            ruch = max((a - b).length for a, b in zip(przed, po))
            self.assertGreater(ruch, 0.02, czesc)
            for a, b in zip(przed, po):
                self.assertAlmostEqual((a - glowa0).length, (b - glowa).length, delta=0.001)
            self.pozuj({})

    def test_zgiecia(self):
        # łokieć zginany po zejściu z pozy A do pozy bazowej (w pozie A oś X nie jest osią stawu)
        baza = szkielet.poza_bazowa().obroty_swiat
        self.pozuj(baza)
        przed = pola(self.siatka, 'cialo')
        self.pozuj({**baza, 'forearm_R': [('X', -90)], 'calf_L': [('X', 90)], 'spine_02': [('X', 25)]})
        po = pola(self.siatka, 'cialo')
        for a, b in zip(przed, po):
            if a > 1e-8:
                # fałda po wewnętrznej stronie stawu przy 90° zgniata kilka ścian do ~0,15 — nie znika (≥ 0,1)
                self.assertTrue(0.1 <= b / a <= 4.0, b / a)

    def test_plaszcz_gladki(self):
        idx, przed = siatka_czesci(self.siatka, 'plaszcz')
        pola_przed = pola(self.siatka, 'plaszcz')
        # sąsiednie kolumny o 10° różnicy (ruch płaszcza: kolumny różnią się o ±0,5 skrętu tułowia, ~±4°)
        self.pozuj({'cloak_C_02': [('X', 30)], 'cloak_L_02': [('X', 20)], 'cloak_R_02': [('X', 20)]})
        _, po = siatka_czesci(self.siatka, 'plaszcz')
        przes = {i: (b - a) for i, a, b in zip(idx, przed, po)}
        self.assertGreater(max(v.length for v in przes.values()), 0.05)
        for a, b in zip(pola_przed, pola(self.siatka, 'plaszcz')):
            if a > 1e-8:
                self.assertTrue(0.25 <= b / a <= 4.0, b / a)
        me = self.siatka.data
        for e in me.edges:
            i, j = e.vertices
            if i in przes and j in przes:
                dl = (me.vertices[i].co - me.vertices[j].co).length
                # sztywny obrót o 30° daje 2·sin(15°)·dł ≈ 0,52·dł (z mieszaniem rzędów ~0,6);
                # schodek na granicy kości — ponad 1·dł
                self.assertLessEqual((przes[i] - przes[j]).length, 0.8 * dl + 1e-4, (i, j))

    def test_stopy(self):
        for s in 'LR':
            z = self.arm.data.bones[f'toe_{s}'].tail_local.z
            self.assertTrue(0.005 <= z <= 0.03, z)
