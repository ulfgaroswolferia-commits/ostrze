"""Animacja proceduralna: pozy jako funkcje czasu, analityczne IK nóg, kluczowanie FK do akcji.

Bez ograniczeń IK Blendera i bez nla.bake: każda klatka jest liczona w Pythonie i kluczowana wprost
na kościach (rotation_quaternion; pelvis także location).
"""
import math
from dataclasses import dataclass, field
from typing import Callable

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector


@dataclass
class Noga:
    kosci: tuple          # łańcuch od kości górnej do końcowej
    zgiecie: int          # +1/-1: stały kierunek zgięcia stawu w płaszczyźnie YZ
    ik_od: int = 0        # indeks pierwszej z dwóch kości IK; wcześniejsze FK, późniejsze w orientacji spoczynkowej
    przetaczanie: bool = False   # cel poza zasięgiem płaskiej stopy: pięta się unosi (odbicie z palców)


@dataclass
class Poza:
    obroty: dict = field(default_factory=dict)     # kość -> Euler XYZ (stopnie), lokalnie
    pelvis: tuple = (0.0, 0.0, 0.0)                # przesunięcie miednicy w przestrzeni armatury
    cele: dict = field(default_factory=dict)       # noga -> pozycja końca nogi (przestrzeń armatury)
    # kość -> [(oś 'X'|'Y'|'Z' armatury, stopnie), ...]; oś w układzie spoczynkowym, przenoszona przez rodzica
    obroty_swiat: dict = field(default_factory=dict)


@dataclass
class Klip:
    nazwa: str
    klatki: int
    petla: bool
    poza: Callable
    do_ziemi: bool = False      # po ustawieniu pozy dosuń ciało (miednicę) tak, by najniższy punkt siatki był na Z=0


OSIE = {'X': Vector((1, 0, 0)), 'Y': Vector((0, 1, 0)), 'Z': Vector((0, 0, 1))}


def gladko(x):
    """Smoothstep na [0, 1] (wartości poza przedziałem obcinane)."""
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def klucze(klatka, klucze_):
    """Interpolacja słowników krotek między klatkami kluczowymi (smoothstep)."""
    klatki = sorted(klucze_)
    if klatka <= klatki[0]:
        return dict(klucze_[klatki[0]])
    for a, b in zip(klatki, klatki[1:]):
        if klatka <= b:
            f = gladko((klatka - a) / (b - a))
            ka, kb = klucze_[a], klucze_[b]
            return {k: tuple(x + (y - x) * f for x, y in zip(ka[k], kb[k])) for k in ka}
    return dict(klucze_[klatki[-1]])


def cel_chodu(t, faza, beta, dl, wys, spoczynek):
    """Podparcie: stopa na ziemi, liniowo do tyłu (+Y); przenoszenie: łuk do przodu."""
    s = (t - faza) % 1.0
    if s < beta:
        dy, dz = -dl / 2 + dl * s / beta, 0.0
    else:
        w = (s - beta) / (1 - beta)
        dy, dz = dl / 2 - dl * (0.5 - 0.5 * math.cos(math.pi * w)), wys * math.sin(math.pi * w)
    return (spoczynek.x, spoczynek.y + dy, spoczynek.z + dz)


def ik_dwie_kosci(dl_a, dl_b, cel_2d, zgiecie):
    """Kąty w płaszczyźnie (stopnie): (kierunek pierwszej kości od osi u, zgięcie stawu; 0 = wyprost)."""
    u, v = cel_2d
    d = math.hypot(u, v)
    baza = math.atan2(v, u)
    d = max(min(d, dl_a + dl_b), abs(dl_a - dl_b) + 1e-6)
    if d >= dl_a + dl_b - 1e-9:
        return math.degrees(baza), 0.0
    alfa = math.acos(max(-1.0, min(1.0, (dl_a ** 2 + d ** 2 - dl_b ** 2) / (2 * dl_a * d))))
    wnetrze = math.acos(max(-1.0, min(1.0, (dl_a ** 2 + dl_b ** 2 - d ** 2) / (2 * dl_a * dl_b))))
    return math.degrees(baza + zgiecie * alfa), -zgiecie * math.degrees(math.pi - wnetrze)


def _odswiez():
    bpy.context.view_layer.update()


def _ustaw_orientacje(pb, obrot3):
    """Orientacja kości w przestrzeni armatury (głowa zostaje), potem odświeżenie."""
    pb.matrix = Matrix.Translation(pb.head.copy()) @ obrot3.to_4x4()
    _odswiez()


def _ustaw_kierunek(pb, kierunek):
    r = pb.bone.matrix_local.to_3x3()
    q = r.col[1].normalized().rotation_difference(Vector(kierunek).normalized())
    _ustaw_orientacje(pb, q.to_matrix() @ r)


def _rozwiaz_noge(arm, noga, cel):
    pbs = [arm.pose.bones[k] for k in noga.kosci]
    b1, b2 = pbs[noga.ik_od], pbs[noga.ik_od + 1]
    reszta = pbs[noga.ik_od + 2:]
    # końcówka łańcucha w spoczynku względem końca drugiej kości IK (sztywny odcinek łapy)
    offset = (pbs[-1].bone.tail_local - b2.bone.tail_local) if reszta else Vector()
    a = b1.head.copy()
    zasieg = 0.99 * (b1.bone.length + b2.bone.length)
    pochyl = Matrix.Identity(3)
    if noga.przetaczanie and reszta and (Vector(cel) - offset - a).length > zasieg:
        # obrót odcinka stopy wokół X przez palce (cel), aż kostka wejdzie w zasięg: dodatni — pięta w górę
        # (odbicie z palców, cel z tyłu), ujemny — palce w górę (lądowanie na pięcie, cel z przodu); najmniejszy kąt
        for kat in range(2, 72, 2):
            for znak in (1, -1):
                proba = Matrix.Rotation(math.radians(znak * kat), 3, 'X')
                if (Vector(cel) - proba @ offset - a).length <= zasieg:
                    pochyl = proba
                    break
            else:
                continue
            break
    t_ik = Vector(cel) - pochyl @ offset
    rel = t_ik - a
    ka, kb = ik_dwie_kosci(b1.bone.length, b2.bone.length, (rel.y, rel.z), noga.zgiecie)
    k1 = math.radians(ka)
    kier1 = Vector((0.0, math.cos(k1), math.sin(k1)))
    _ustaw_kierunek(b1, kier1)
    k2 = math.radians(ka + kb)
    _ustaw_kierunek(b2, Vector((0.0, math.cos(k2), math.sin(k2))))
    for pb in reszta:
        _ustaw_orientacje(pb, pochyl @ pb.bone.matrix_local.to_3x3())


def _ustaw_poze(arm, nogi, poza):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion()
        pb.location = (0, 0, 0)
    for nazwa, (rx, ry, rz) in poza.obroty.items():
        arm.pose.bones[nazwa].rotation_quaternion = Euler(
            (math.radians(rx), math.radians(ry), math.radians(rz))).to_quaternion()
    for nazwa, lista in poza.obroty_swiat.items():
        pb = arm.pose.bones[nazwa]
        r = pb.bone.matrix_local.to_3x3()
        q = Quaternion()
        for os_, kat in lista:
            q = Quaternion(OSIE[os_], math.radians(kat)) @ q
        pb.rotation_quaternion = (r.inverted() @ q.to_matrix() @ r).to_quaternion() @ pb.rotation_quaternion
    if 'pelvis' in arm.pose.bones and any(poza.pelvis):
        pb = arm.pose.bones['pelvis']
        pb.location = pb.bone.matrix_local.to_3x3().inverted() @ Vector(poza.pelvis)
    _odswiez()
    for nazwa_nogi, cel in poza.cele.items():
        _rozwiaz_noge(arm, nogi[nazwa_nogi], cel)


def _klatki_czasy(klip):
    if klip.petla:
        return [(i, i / klip.klatki) for i in range(klip.klatki + 1)]
    return [(i, i / (klip.klatki - 1)) for i in range(klip.klatki)]


def _min_z(siatka):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = siatka.evaluated_get(dg)
    me = ev.to_mesh()
    wynik = min((ev.matrix_world @ v.co).z for v in me.vertices)
    ev.to_mesh_clear()
    return wynik


def _docisnij(arm, siatka):
    pb = arm.pose.bones['pelvis']
    przesuniecie = pb.bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, -_min_z(siatka)))
    pb.location = pb.location + przesuniecie
    _odswiez()


def wypal_klip(arm, nogi, klip, u, siatka=None):
    """Kluczuje klip (decyzja 1: pętla 0..N z N=0, bez pętli 0..N-1); akcja na wyciszonej ścieżce NLA.

    Klip z `do_ziemi` wymaga `siatka` (do pomiaru najniższego punktu).
    """
    if klip.do_ziemi and siatka is None:
        raise ValueError(f'klip {klip.nazwa} wymaga siatki (do_ziemi)')
    stara = bpy.data.actions.get(klip.nazwa)
    if stara:
        bpy.data.actions.remove(stara)
    ad = arm.animation_data or arm.animation_data_create()
    ad.action = None
    deform = [pb for pb in arm.pose.bones if pb.bone.use_deform]
    for i, t in _klatki_czasy(klip):
        _ustaw_poze(arm, nogi, klip.poza(t))
        if klip.do_ziemi:
            _docisnij(arm, siatka)
        for pb in deform:
            pb.keyframe_insert('rotation_quaternion', frame=i, group=pb.name)
            if pb.name == 'pelvis':
                pb.keyframe_insert('location', frame=i, group=pb.name)
    akcja = ad.action
    akcja.name = klip.nazwa
    akcja['klatki'] = klip.klatki
    akcja['petla'] = klip.petla
    akcja.use_fake_user = True
    sciezka = ad.nla_tracks.new()
    sciezka.name = klip.nazwa
    sciezka.strips.new(klip.nazwa, 0, akcja)
    sciezka.mute = True
    ad.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = (0, 0, 0)
    return akcja


def krzywe(akcja):
    """F-krzywe akcji w Blenderze 5.x (akcje warstwowe ze slotami)."""
    wynik = []
    for warstwa in akcja.layers:
        for pas in warstwa.strips:
            for slot in akcja.slots:
                cb = pas.channelbag(slot)
                if cb:
                    wynik.extend(cb.fcurves)
    return wynik


def ustaw_akcje(arm, nazwa):
    """Aktywuje akcję klipu; zwraca liczbę klatek klipu."""
    akcja = bpy.data.actions[nazwa]
    ad = arm.animation_data or arm.animation_data_create()
    ad.action = akcja
    if akcja.slots and getattr(ad, 'action_slot', None) is None:
        ad.action_slot = akcja.slots[0]
    return int(akcja['klatki'])


def pozycja_kosci(arm, kosc, klatka, ogon=False):
    """Pozycja głowy (albo końca) kości w świecie w danej klatce."""
    bpy.context.scene.frame_set(klatka)
    pb = arm.pose.bones[kosc]
    return arm.matrix_world @ (pb.tail if ogon else pb.head)
