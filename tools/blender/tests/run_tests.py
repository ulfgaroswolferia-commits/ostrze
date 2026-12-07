"""Uruchamia testy unittest wewnątrz Blendera.

Argument po `--` to wzorzec doklejany do `test_` (np. `potok_kamera`). Uruchomienie 0 testów to błąd.
"""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

argumenty = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
wzorzec = argumenty[0] if argumenty else ''

zestaw = unittest.defaultTestLoader.discover(
    os.path.join(ROOT, 'tests'), pattern=f'test_{wzorzec}*.py', top_level_dir=ROOT)
wynik = unittest.TextTestRunner(verbosity=2).run(zestaw)

if not wynik.wasSuccessful():
    raise RuntimeError("testy nie przeszly")
if wynik.testsRun == 0:
    raise RuntimeError(f"nie uruchomiono zadnego testu (wzorzec: test_{wzorzec}*.py)")
