import os
import tempfile
import unittest

import bpy

from postacie.wspolne import bryly, build, rig, scena
from postacie.wspolne.animacja import Klip, Poza
from postacie.wspolne.bryly import Wezel
from postacie.wspolne.material import material_prosty
from postacie.wspolne.rig import Kosc
from postacie.wspolne.ustawienia import Ustawienia


def _rig():
    arm = rig.zbuduj_armature('atrapa', [Kosc('root', (0, 0, 0), (0, 0, 0.2), None, deform=False),
                                         Kosc('dol', (0, 0, 0), (0, 0, 0.5), 'root'),
                                         Kosc('gora', (0, 0, 0.5), (0, 0, 1.0), 'dol')])
    cialo = bryly.z_grafu('cialo', [Wezel('0', (0, 0, 0.005), (0.15, 0.15), None),
                                    Wezel('1', (0, 0, 1.0), (0.15, 0.15), '0')])
    bryly.zapisz_poz0(cialo)
    rig.wagi_auto(cialo, arm)
    cialo.modifiers.new('armature', 'ARMATURE').object = arm
    cialo.parent = arm
    cialo.name = 'atrapa_mesh'
    cialo['czesci'] = ['cialo']
    return arm, cialo


def _material(siatka):
    siatka.data.materials.append(material_prosty('ubranie', '#808080'))


MODEL = build.Model(
    nazwa='atrapa', nazwa_arkuszy='atrapa_x', nazwa_glb='atrapa_glb', wysokosc_px=50,
    zbuduj_rig=_rig, przypisz_material=_material,
    klipy=lambda: [Klip('Klip', 2, False, lambda t: Poza(obroty_swiat={'gora': [('X', 30 * t)]}))],
    nogi=lambda: {}, kolory_glb={'ubranie': '#808080'}, kolekcje={'Baza': ['cialo']})


class TestBuild(unittest.TestCase):
    def test_model_atrapa(self):
        scena.wyczysc()
        katalog = tempfile.mkdtemp()
        build.zbuduj(MODEL, katalog, u=Ustawienia(kierunki=(0,)))
        self.assertIn('Baza', bpy.data.collections)
        for nazwa in ('sprites/atrapa_x__Klip.webp', 'sprites/atrapa_x__Klip__normal.webp',
                      'sprites/atrapa_x__Klip.json', 'atrapa_glb.glb', 'atrapa.blend',
                      'preview/contact_sheet.png', 'preview/podglad.html'):
            self.assertTrue(os.path.isfile(os.path.join(katalog, nazwa)), nazwa)

    def test_argumenty(self):
        self.assertEqual(build.argumenty(['--szybko', '--klipy', 'A,B'], 'X'), ('X', True, ['A', 'B']))
        self.assertEqual(build.argumenty(['--wyjscie', 'Y'], 'X'), ('Y', False, None))
