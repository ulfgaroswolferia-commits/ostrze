"""Wspólny build modelu: rig, materiał, animacje, arkusze sprite'ów, .glb, .blend i podgląd."""
import json
import os
import time
from dataclasses import dataclass
from typing import Callable

import bpy

from . import animacja, eksport, kamera, podglad, scena, sprite
from .ustawienia import Ustawienia


@dataclass
class Model:
    nazwa: str                      # .blend
    nazwa_arkuszy: str              # {nazwa_arkuszy}__{klip}.webp/.json, pole `model` w JSON
    nazwa_glb: str
    wysokosc_px: int                # targetHeightPx
    zbuduj_rig: Callable            # () -> (armatura, siatka)
    przypisz_material: Callable     # (siatka) -> None
    klipy: Callable                 # () -> list[Klip]
    nogi: Callable                  # () -> dict[str, Noga]
    kolory_glb: dict
    kolekcje: dict = None           # nazwa kolekcji .blend -> nazwy części (organizacja pliku)
    # stała skala kadru: stojąca postać ma tyle px w klatce (None = dopasowanie do obwiedni wszystkich póz)
    wysokosc_w_klatce_px: int = None


def _kolekcje(model, arm, siatka):
    """Kolekcje w .blend (tylko organizacja pliku). Części są scalone w jedną siatkę, więc armatura
    i siatka trafiają do pierwszej kolekcji, a każda kolekcja ma listę swoich części we właściwości `czesci`."""
    if not model.kolekcje:
        return
    for i, (nazwa, czesci) in enumerate(model.kolekcje.items()):
        kol = bpy.data.collections.new(nazwa)
        bpy.context.scene.collection.children.link(kol)
        kol['czesci'] = list(czesci)
        if i == 0:
            for obj in (arm, siatka):
                kol.objects.link(obj)


def zbuduj(model, wyjscie, szybko=False, klipy=None, u=None):
    czasy = []
    start = time.time()

    def etap(nazwa):
        nonlocal start
        czasy.append((nazwa, time.time() - start))
        print(f'[build] {nazwa}: {czasy[-1][1]:.1f} s', flush=True)
        start = time.time()

    if u is None:
        u = Ustawienia(kierunki=(0, 2, 6)) if szybko else Ustawienia()
    scena.wyczysc()
    scena.ustaw_scene(u)
    arm, siatka = model.zbuduj_rig()
    model.przypisz_material(siatka)
    etap('model')

    lista = [k for k in model.klipy() if not klipy or k.nazwa in klipy]
    nogi = model.nogi()
    for k in lista:
        animacja.wypal_klip(arm, nogi, k, u, siatka)
    etap('animacje')

    # kadr zawsze z 8 kierunków: arkusze z --szybko mają tę samą skalę i margines co pełny build
    pelne = Ustawienia()
    punkty = sprite.zbierz_punkty(arm, siatka, [k.nazwa for k in lista], pelne)
    if model.wysokosc_w_klatce_px:
        arm.animation_data.action = None
        for pb in arm.pose.bones:
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
        bpy.context.view_layer.update()
        spoczynek = [siatka.matrix_world @ v.co for v in siatka.data.vertices]
        kadr = kamera.kadr_dla_wysokosci(spoczynek, punkty, u, model.wysokosc_w_klatce_px)
    else:
        kadr = kamera.dopasuj_kadr(punkty, u)
    kamera.zbuduj_kamere(kadr, u)
    katalog_sprite = os.path.join(wyjscie, 'sprites')
    jsony = []
    for k in lista:
        sprite.wypal_arkusz(arm, model.nazwa_arkuszy, k, kadr, u, katalog_sprite,
                            {'targetHeightPx': model.wysokosc_px})
        jsony.append(os.path.join(katalog_sprite, f'{model.nazwa_arkuszy}__{k.nazwa}.json'))
        etap(f'arkusz {k.nazwa}')

    eksport.eksportuj_glb(arm, siatka, model.kolory_glb, os.path.join(wyjscie, f'{model.nazwa_glb}.glb'))
    _kolekcje(model, arm, siatka)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(wyjscie, f'{model.nazwa}.blend'), copy=True)
    etap('glb + blend')

    podglad.contact_sheet(jsony, model.wysokosc_px, os.path.join(wyjscie, 'preview', 'contact_sheet.png'))
    podglad.strona_html(katalog_sprite, os.path.join(wyjscie, 'preview', 'podglad.html'),
                        skala_docelowa=_skala_docelowa(jsony[0], model.wysokosc_px))
    etap('podgląd')
    print(f'[build] razem: {sum(c for _, c in czasy):.1f} s', flush=True)


def _skala_docelowa(sciezka_json, wysokosc_px):
    """Skala, przy której postać w klatce 0 (kierunek S) ma docelową wysokość."""
    with open(sciezka_json, encoding='utf-8') as f:
        j = json.load(f)
    arkusz = podglad._wczytaj(sciezka_json[:-5] + '.webp')
    d = j['directions'].index(2) if 2 in j['directions'] else 0
    return wysokosc_px / podglad._wysokosc_sylwetki(podglad._klatka(arkusz, j, d, 0))


def argumenty(argv, domyslne_wyjscie):
    wyjscie, szybko, klipy = domyslne_wyjscie, False, None
    i = 0
    while i < len(argv):
        if argv[i] == '--wyjscie':
            wyjscie = argv[i + 1]
            i += 1
        elif argv[i] == '--szybko':
            szybko = True
        elif argv[i] == '--klipy':
            klipy = argv[i + 1].split(',')
            i += 1
        i += 1
    return wyjscie, szybko, klipy
