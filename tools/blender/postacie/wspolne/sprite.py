"""Wypalanie arkuszy sprite'ów: render klatek (kolor + normalne), siatka arkusza, zapis WebP, JSON."""
import json
import math
import os
import shutil
import tempfile

import bpy
import numpy as np
from mathutils import Matrix

from . import kamera, scena
from .animacja import ustaw_akcje


def zbierz_punkty(arm, siatka, klipy, u):
    """Wierzchołki siatki w każdej klatce wszystkich klipów, obrócone dla każdego kierunku z u.kierunki."""
    obroty = [Matrix.Rotation(math.radians(kamera.kat_obrotu(k, u)), 3, 'Z') for k in u.kierunki]
    stary = arm.rotation_euler.copy()
    arm.rotation_euler = (0, 0, 0)
    punkty = []
    for nazwa in klipy:
        n = ustaw_akcje(arm, nazwa)
        for klatka in range(n):
            bpy.context.scene.frame_set(klatka)
            dg = bpy.context.evaluated_depsgraph_get()
            ev = siatka.evaluated_get(dg)
            me = ev.to_mesh()
            wsp = [ev.matrix_world @ v.co for v in me.vertices]
            ev.to_mesh_clear()
            for r in obroty:
                punkty.extend(r @ w for w in wsp)
    arm.rotation_euler = stary
    return punkty


def normalne_kamery(normalne_swiat, alfa, u):
    """Normalne świata -> przestrzeń kamery (X w prawo, Y w górę, Z do widza), kodowanie n*0.5+0.5, alfa."""
    r = np.array(kamera.macierz_widoku(u).to_3x3())          # kamera -> świat
    n = normalne_swiat @ r                                     # (świat -> kamera) = r^T n, wierszowo
    dl = np.linalg.norm(n, axis=-1, keepdims=True)
    n = np.where(dl > 1e-6, n / np.maximum(dl, 1e-6), 0.0)
    wynik = np.zeros(normalne_swiat.shape[:2] + (4,), dtype=np.float32)
    wynik[..., :3] = (n * 0.5 + 0.5) * alfa[..., None]         # premultiplied, jak kolor z renderu
    wynik[..., 3] = alfa
    return wynik


def zapisz_webp(rgba, sciezka, dane, quality=100):
    """Zapis WebP przez save_render. rgba: HxWx4 premultiplied, wiersz 0 = góra.

    dane=False: kolor liniowy, widok Standard (paleta sRGB bez przekłamań).
    dane=True: wartości zapisywane wprost (Non-Color, widok Raw) — normal mapa.
    """
    h, w = rgba.shape[:2]
    img = bpy.data.images.new('zapis', w, h, alpha=True, float_buffer=True)
    try:
        img.colorspace_settings.name = 'Non-Color' if dane else 'Linear Rec.709'
        img.alpha_mode = 'PREMUL'
        img.pixels.foreach_set(np.ascontiguousarray(rgba[::-1], dtype=np.float32).ravel())
        s = bpy.context.scene
        f = s.render.image_settings
        stary_widok = s.view_settings.view_transform
        f.media_type = 'IMAGE'
        f.file_format = 'WEBP'
        f.color_mode = 'RGBA'
        f.quality = int(quality)
        s.view_settings.view_transform = 'Raw' if dane else 'Standard'
        try:
            img.save_render(sciezka, scene=s)
        finally:
            s.view_settings.view_transform = stary_widok
    finally:
        bpy.data.images.remove(img)


def wypal_arkusz(arm, model, klip, kadr, u, katalog, meta):
    """Renderuje klip we wszystkich kierunkach (kamera już w scenie), zapisuje arkusze i JSON; zwraca JSON."""
    os.makedirs(katalog, exist_ok=True)
    n = klip.klatki
    kolumny = min(n, u.max_kolumn)
    wiersze_kier = math.ceil(n / kolumny)
    rozm = u.klatka
    kolor = np.zeros((len(u.kierunki) * wiersze_kier * rozm, kolumny * rozm, 4), dtype=np.float32)
    normal = np.zeros_like(kolor)
    katalog_tmp = tempfile.mkdtemp(prefix='sprite_')       # własny na wywołanie: równoległe buildy się nie mieszają
    tmp = os.path.join(katalog_tmp, 'klatka.exr')

    ustaw_akcje(arm, klip.nazwa)
    stary = arm.rotation_euler.copy()
    try:
        for d, k in enumerate(u.kierunki):
            arm.rotation_euler = (0, 0, math.radians(kamera.kat_obrotu(k, u)))
            for i in range(n):
                bpy.context.scene.frame_set(i)
                rgba, nrm = scena.renderuj(tmp)
                w, c = d * wiersze_kier + i // kolumny, i % kolumny
                kolor[w * rozm:(w + 1) * rozm, c * rozm:(c + 1) * rozm] = rgba
                normal[w * rozm:(w + 1) * rozm, c * rozm:(c + 1) * rozm] = normalne_kamery(nrm, rgba[..., 3], u)
    finally:
        arm.rotation_euler = stary
        shutil.rmtree(katalog_tmp, ignore_errors=True)

    baza = os.path.join(katalog, f'{model}__{klip.nazwa}')
    zapisz_webp(kolor, baza + '.webp', dane=False, quality=u.webp_quality)
    zapisz_webp(normal, baza + '__normal.webp', dane=True, quality=u.normal_quality)
    ax, ay = kamera.kotwica(kadr, u)
    dane_json = {'model': model, 'clip': klip.nazwa, 'fps': u.fps, 'loop': klip.petla, 'frames': n,
                 'frameW': rozm, 'frameH': rozm, 'columns': kolumny, 'rowsPerDirection': wiersze_kier,
                 'directions': list(u.kierunki), 'anchorX': round(ax, 4), 'anchorY': round(ay, 4),
                 'targetHeightPx': meta['targetHeightPx']}
    with open(baza + '.json', 'w', encoding='utf-8') as f:
        json.dump(dane_json, f, indent=2)
    return dane_json
