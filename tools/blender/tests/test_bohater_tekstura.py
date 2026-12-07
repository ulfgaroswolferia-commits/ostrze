import math
import os
import tempfile
import unittest

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

from postacie.wspolne import kamera, scena
from postacie.wspolne.ustawienia import Ustawienia
from postacie.bohater import bryla, szkielet, tekstura
from postacie.bohater.params import ParamsBohater, kierunek_miecza, punkty_stawow

ROZM = 256     # jak klatka arkusza (przy 128 px postać ma ~100 px i pikowanie się zlewa)


def render(arm, siatka, kierunek, u, tmp):
    """Render z kierunku; zwraca (rgba, rzut) — rzut(punkt modelu) -> (kolumna, wiersz) piksela."""
    obrot = (0, 0, math.radians(kamera.kat_obrotu(kierunek, u)))
    arm.rotation_euler = obrot
    bpy.context.view_layer.update()
    pts = [siatka.matrix_world @ v.co for v in siatka.data.vertices]
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:     # kamery zostają (rzut poprzednich widoków)
        bpy.data.objects.remove(o)
    kamera.zbuduj_kamere(kamera.dopasuj_kadr(pts, u), u)
    rgba, _ = scena.renderuj(os.path.join(tmp, f'k{kierunek}.exr'))
    s = bpy.context.scene
    kam = s.camera
    macierz = arm.matrix_world.copy()

    def rzut(punkt):
        w = world_to_camera_view(s, kam, macierz @ punkt)
        return int(w.x * ROZM), int((1 - w.y) * ROZM)
    return rgba, rzut


class TestTeksturaBohatera(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scena.wyczysc()
        cls.u = Ustawienia(klatka=ROZM)
        scena.ustaw_scene(cls.u)
        cls.p = ParamsBohater()
        czesci = bryla.zbuduj_bryle(cls.p)
        cls.dz = czesci['cialo']['dz']
        cls.arm, cls.siatka = szkielet.zbuduj_rig(cls.p, czesci)
        tekstura.przypisz(cls.p, cls.siatka)
        cls.pkt = {k: Vector(v) + Vector((0, 0, cls.dz)) for k, v in punkty_stawow(cls.p).items()}
        cls.tmp = tempfile.mkdtemp()
        cls.przod = render(cls.arm, cls.siatka, 2, cls.u, cls.tmp)
        cls.bok = render(cls.arm, cls.siatka, 0, cls.u, cls.tmp)

    def jasnosc(self, widok, punkt, okno=1):
        """Jasność (liniowo, średnia RGB) w oknie (2·okno+1)² wokół rzutu punktu modelu."""
        obraz, rzut = widok
        c, r = rzut(punkt)
        o = obraz[r - okno:r + okno + 1, c - okno:c + okno + 1]
        self.assertGreater(o[..., 3].min(), 0.5, punkt)
        return o[..., :3].mean(axis=-1)

    def test_sloty(self):
        mapa = {'cialo': {'ubranie'}, 'kciuki': {'ubranie'}, 'poly': {'ubranie'}, 'stojka': {'ubranie'},
                'plaszcz': {'plaszcz'}, 'kaptur': {'plaszcz'}, 'pelerynka': {'plaszcz'},
                'wlosy': {'wlosy'}, 'pochwa': {'skora_ciemna'}, 'cholewy': {'skora_ciemna'},
                'miecz': {'stal', 'skora_ciemna'}}
        nazwy = list(self.siatka['czesci'])
        cz = self.siatka.data.attributes['czesc'].data
        uzyte = {}
        for poly in self.siatka.data.polygons:
            n = nazwy[cz[poly.vertices[0]].value]
            uzyte.setdefault(n, set()).add(self.siatka.material_slots[poly.material_index].material.name)
        self.assertEqual(uzyte, mapa)

    def test_twarz_jasniejsza(self):
        twarz = self.jasnosc(self.przod, self.pkt['glowa'] + Vector((0, 0, -0.02))).mean()
        kaftan = self.jasnosc(self.przod, self.pkt['kregoslup_3'] + Vector((0, 0, -0.04))).mean()
        self.assertGreater(twarz, 2 * kaftan, (twarz, kaftan))

    # punkty pomiaru na przedniej powierzchni: kamera patrzy z góry (30°), punkt ze środka ciała
    # rzutowałby się na przód tułowia ~7 cm wyżej

    def test_pas(self):
        pas = Vector((0.07, -0.08, self.p.pas_z + self.dz))     # obok klamry na środku
        a = self.jasnosc(self.przod, pas).mean()
        b = self.jasnosc(self.przod, pas + Vector((0, -0.005, 0.08))).mean()
        self.assertLess(a, 0.75 * b, (a, b))

    def test_pikowanie(self):
        def faktura(o):         # druga różnica pikseli: szwy (wysoka częstotliwość), bez gładkiego cieniowania
            return (np.abs(o[:, 2:] - 2 * o[:, 1:-1] + o[:, :-2]).mean()
                    + np.abs(o[2:] - 2 * o[1:-1] + o[:-2]).mean())
        kaftan = self.jasnosc(self.przod, Vector((0.04, -0.105, self.pkt['kregoslup_2'].z + 0.02)), okno=4)
        # Okno musi leżeć poniżej brzegu otwartych pół, na odsłoniętych spodniach.
        udo = self.jasnosc(self.przod, self.pkt['biodro_L'] + Vector((0, -0.075, -0.26)), okno=4)
        self.assertGreater(faktura(kaftan), 1.5 * faktura(udo), (faktura(kaftan), faktura(udo)))

    def test_ostrze_jasne(self):
        jelec, koniec = self.pkt['jelec'], self.pkt['koniec_ostrza']
        ostrze = self.jasnosc(self.bok, (jelec + koniec) / 2, okno=0).mean()
        kaftan = self.jasnosc(self.bok, self.pkt['kregoslup_3'] + Vector((0, -0.05, -0.04))).mean()
        self.assertGreater(ostrze, kaftan, (ostrze, kaftan))
