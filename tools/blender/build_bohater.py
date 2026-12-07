"""Build bohatera z mieczem: model, rig, materiały, animacje, arkusze sprite'ów, .glb, .blend i podgląd.

    .\\run.ps1 build_bohater.py [--wyjscie DIR] [--szybko] [--klipy Walk,Attack_Sword]

--szybko: tylko kierunki 0, 2, 6 (prawo, do widza, od widza); kadr i tak liczony z 8 kierunków.
--klipy: podzbiór klipów (do iteracji; skala kadru liczona tylko z wybranych klipów).
"""
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from postacie.wspolne import build  # noqa: E402
from postacie.bohater import animacje, bryla, szkielet, tekstura  # noqa: E402
from postacie.bohater.params import ParamsBohater  # noqa: E402

P = ParamsBohater()
_stan = {'dz': 0.0}         # przesunięcie bryły do ziemi z ostatniego zbuduj_rig (cele stóp w klipach)


def _rig():
    czesci = bryla.zbuduj_bryle(P)
    _stan['dz'] = czesci['cialo']['dz']
    return szkielet.zbuduj_rig(P, czesci)


MODEL = build.Model(
    # gra: maks. zbliżenie 163 px; w klatce 256 stojący bohater ~180 px (wskazówka developera) — bez powiększania
    nazwa='hero_ostrze', nazwa_arkuszy='hero_ostrze_sword', nazwa_glb='hero_ostrze_sword', wysokosc_px=88,
    wysokosc_w_klatce_px=180,
    zbuduj_rig=_rig,
    przypisz_material=lambda siatka: tekstura.przypisz(P, siatka),
    klipy=lambda: animacje.klipy_bohatera(P, _stan['dz']),
    nogi=szkielet.nogi_bohatera,
    kolory_glb={'ubranie': P.kaftan, 'plaszcz': P.plaszcz, 'wlosy': P.wlosy, 'stal': P.stal,
                'skora_ciemna': P.skora_ciemna},
    kolekcje={'Hero_Base': ['cialo', 'kciuki', 'wlosy', 'cholewy', 'kaptur', 'poly', 'stojka',
                            'pelerynka', 'plaszcz'],
              'Loadout_Sword': ['miecz', 'pochwa']})


def zbuduj(wyjscie, szybko=False, klipy=None):
    build.zbuduj(MODEL, wyjscie, szybko=szybko, klipy=klipy)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    w, s, k = build.argumenty(argv, os.path.join(ROOT, 'assets-3d', MODEL.nazwa))
    zbuduj(w, szybko=s, klipy=k)
