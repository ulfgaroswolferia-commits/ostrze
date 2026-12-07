"""Kamera izometryczna 2:1: kierunki postaci, kadr, kotwica, budowa kamery i światła."""
import math
from dataclasses import dataclass

import bpy
from mathutils import Euler, Vector

from .scena import hex_na_rgb


def kat_obrotu(k, u):
    """Obrót postaci wokół Z (stopnie) dla kierunku k. k=2: przód -Y do kamery; k=0: patrzy w prawo ekranu."""
    return u.kierunek0 + u.znak_kierunku * k * 45.0


def macierz_widoku(u):
    """Obrót kamery (kamera -> świat): patrzy w +Y, nachylona o `elewacja` w dół."""
    return Euler((math.radians(90.0 - u.elewacja), 0.0, 0.0)).to_matrix().to_4x4()


def _rzut(p, u):
    v = macierz_widoku(u).to_3x3().transposed() @ Vector(p)
    return v.x, v.y


@dataclass
class Kadr:
    skala: float            # ortho_scale kamery (bok kwadratowej klatki w metrach)
    srodek_y_ekranu: float  # pionowa współrzędna ekranu, na którą celuje środek kadru


def dopasuj_kadr(punkty, u):
    """Poziomo centruje na rzucie (0,0,0), pionowo na środek obwiedni; skala z większego wymiaru."""
    rzuty = [_rzut(p, u) for p in punkty]
    xs = [r[0] for r in rzuty]
    ys = [r[1] for r in rzuty]
    wysokosc = max(ys) - min(ys)
    szerokosc = 2.0 * max(abs(x) for x in xs)
    return Kadr(skala=max(wysokosc, szerokosc) / u.wypelnienie,
                srodek_y_ekranu=(max(ys) + min(ys)) / 2.0)


def kadr_dla_wysokosci(spoczynek, wszystkie, u, wysokosc_px):
    """Kadr o stałej skali: stojąca postać (punkty `spoczynek`) ma `wysokosc_px` w klatce u.klatka,
    wyśrodkowana pionowo (pozy wychodzące poza klatkę łapie test marginesu — animacje muszą się zmieścić)."""
    ys = [_rzut(p, u)[1] for p in spoczynek]
    wysokosc_m = max(ys) - min(ys)
    return Kadr(skala=wysokosc_m * u.klatka / wysokosc_px, srodek_y_ekranu=(max(ys) + min(ys)) / 2.0)


def kotwica(kadr, u):
    """Rzut punktu (0,0,0) jako ułamek klatki: (od lewej, od góry)."""
    return 0.5, 0.5 + kadr.srodek_y_ekranu / kadr.skala


def zbuduj_kamere(kadr, u, odleglosc=20.0):
    obrot = macierz_widoku(u).to_3x3()
    przod = obrot @ Vector((0, 0, -1))
    gora = obrot @ Vector((0, 1, 0))

    dane = bpy.data.cameras.new("kamera")
    dane.type = 'ORTHO'
    dane.ortho_scale = kadr.skala
    dane.clip_end = odleglosc * 3
    cam = bpy.data.objects.new("kamera", dane)
    cam.rotation_euler = macierz_widoku(u).to_euler()
    cam.location = gora * kadr.srodek_y_ekranu - przod * odleglosc
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    # Słońce: z przodu-lewej widza (od strony kamery, obrócone w lewo), elewacja nad horyzontem.
    az, el = math.radians(u.slonce_azymut), math.radians(u.slonce_elewacja)
    od_swiatla = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    sl = bpy.data.lights.new("slonce", 'SUN')
    sl.color = hex_na_rgb(u.slonce_kolor)
    sl.energy = u.slonce_moc
    slonce = bpy.data.objects.new("slonce", sl)
    slonce.rotation_euler = (-od_swiatla).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(slonce)

    swiat = bpy.context.scene.world or bpy.data.worlds.new("swiat")
    bpy.context.scene.world = swiat
    swiat.use_nodes = True
    tlo = swiat.node_tree.nodes.get('Background')
    tlo.inputs['Color'].default_value = (*hex_na_rgb(u.swiat_kolor), 1.0)
    tlo.inputs['Strength'].default_value = u.swiat_moc
    return cam
