"""Build wilka: model, rig, materiał, animacje, arkusze sprite'ów, .glb, .blend i podgląd.

    .\\run.ps1 build_wilk.py [--wyjscie DIR] [--szybko] [--klipy Walk_Prowl,Run_Gallop]

--szybko: tylko kierunki 0, 2, 6 (prawo, do widza, od widza); kadr i tak liczony z 8 kierunków.
--klipy: podzbiór klipów (do iteracji; skala kadru liczona tylko z wybranych klipów).
"""
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from postacie.wspolne import build  # noqa: E402
from postacie.wilk import animacje, bryla, szkielet, tekstura  # noqa: E402
from postacie.wilk.params import ParamsWilk  # noqa: E402

P = ParamsWilk()
MODEL = build.Model(
    nazwa='wolf_ostrze', nazwa_arkuszy='wolf_ostrze', nazwa_glb='wolf_ostrze', wysokosc_px=68,
    zbuduj_rig=lambda: szkielet.zbuduj_rig(P, bryla.zbuduj_bryle(P)),
    przypisz_material=lambda siatka: tekstura.przypisz(P, siatka),
    klipy=lambda: animacje.klipy_wilka(P),
    nogi=szkielet.nogi_wilka,
    kolory_glb={'futro': P.boki, 'paszcza': P.paszcza, 'kly': P.kly})


def zbuduj(wyjscie, szybko=False, klipy=None):
    build.zbuduj(MODEL, wyjscie, szybko=szybko, klipy=klipy)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    w, s, k = build.argumenty(argv, os.path.join(ROOT, 'assets-3d', MODEL.nazwa))
    zbuduj(w, szybko=s, klipy=k)
