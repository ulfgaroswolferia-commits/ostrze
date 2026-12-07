"""Armatura z definicji kości, wagi automatyczne i sztywne."""
from dataclasses import dataclass

import bpy
from mathutils import Vector
from mathutils.geometry import intersect_point_line


@dataclass
class Kosc:
    nazwa: str
    glowa: tuple
    ogon: tuple
    rodzic: object = None
    deform: bool = True


def zbuduj_armature(nazwa, kosci):
    dane = bpy.data.armatures.new(nazwa)
    obj = bpy.data.objects.new(nazwa, dane)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = dane.edit_bones
    for k in kosci:
        b = eb.new(k.nazwa)
        b.head, b.tail = k.glowa, k.ogon
        b.use_deform = k.deform
    for k in kosci:
        if k.rodzic:
            eb[k.nazwa].parent = eb[k.rodzic]
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def _odleglosc_do_kosci(punkt, kosc):
    h, t = kosc.head_local, kosc.tail_local
    rzut, f = intersect_point_line(punkt, h, t)
    if f < 0:
        rzut = h
    elif f > 1:
        rzut = t
    return (punkt - rzut).length


def wygladz_wagi(siatka, powtorzenia=4, sila=0.5, grupy=None):
    """Wygładzenie wag (spec 4.5: poprawki wag w stawach) — deformacja rozkłada się na więcej ścian.

    grupy: wygładzane tylko te grupy (reszta bez zmian, potem normalizacja); None = wszystkie.
    """
    # operator vertex_group_smooth działa tylko w trybie malowania wag — laplasjan w numpy po krawędziach
    import numpy as np
    me = siatka.data
    nv, vgs = len(me.vertices), list(siatka.vertex_groups)
    w = np.zeros((nv, len(vgs)))
    for v in me.vertices:
        for g in v.groups:
            w[v.index, g.group] = g.weight
    kr = np.array([e.vertices[:] for e in me.edges])
    stopien = np.bincount(kr.ravel(), minlength=nv).astype(float)[:, None]
    kol = [j for j, g in enumerate(vgs) if grupy is None or g.name in grupy]
    for _ in range(powtorzenia):
        suma = np.zeros_like(w)
        np.add.at(suma, kr[:, 0], w[kr[:, 1]])
        np.add.at(suma, kr[:, 1], w[kr[:, 0]])
        nowe = (1 - sila) * w + sila * suma / np.maximum(stopien, 1)
        w[:, kol] = nowe[:, kol]
    w[w < 1e-3] = 0.0
    w /= np.maximum(w.sum(axis=1, keepdims=True), 1e-9)
    for j, g in enumerate(vgs):
        zero = np.nonzero(w[:, j] == 0)[0].tolist()
        if zero:
            g.remove(zero)
        for i in np.nonzero(w[:, j])[0].tolist():
            g.add([i], float(w[i, j]), 'REPLACE')


def wagi_auto(siatka, armatura, wyklucz=()):
    """Wagi ARMATURE_AUTO; grupy z `wyklucz` usuwane; wierzchołki bez wagi -> najbliższa kość deformująca."""
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    siatka.select_set(True)
    armatura.select_set(True)
    bpy.context.view_layer.objects.active = armatura
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for nazwa in wyklucz:
        g = siatka.vertex_groups.get(nazwa)
        if g:
            siatka.vertex_groups.remove(g)
    deform = [b for b in armatura.data.bones if b.use_deform and b.name not in wyklucz]
    for v in siatka.data.vertices:
        if sum(g.weight for g in v.groups) > 0:
            continue
        najblizsza = min(deform, key=lambda b: _odleglosc_do_kosci(v.co, b))
        grupa = siatka.vertex_groups.get(najblizsza.name) or siatka.vertex_groups.new(name=najblizsza.name)
        grupa.add([v.index], 1.0, 'REPLACE')


def wagi_sztywne(obj, kosc):
    """Cały obiekt w grupie `kosc` z wagą 1."""
    g = obj.vertex_groups.get(kosc) or obj.vertex_groups.new(name=kosc)
    g.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')


def wagi_gladkie(obj, armatura, kosci, n=2):
    """Każdy wierzchołek dzieli wagę między `n` najbliższych kości z listy (∝ 1/d², suma 1) — bez schodków."""
    bones = [armatura.data.bones[k] for k in kosci]
    for v in obj.data.vertices:
        p = obj.matrix_world @ v.co
        odl = sorted((max(_odleglosc_do_kosci(p, b), 1e-4), b.name) for b in bones)[:n]
        w = [1.0 / d ** 2 for d, _ in odl]
        s = sum(w)
        for (_, nazwa), wi in zip(odl, w):
            g = obj.vertex_groups.get(nazwa) or obj.vertex_groups.new(name=nazwa)
            g.add([v.index], wi / s, 'REPLACE')


def wagi_najblizsza(obj, armatura, kosci):
    """Każdy wierzchołek z wagą 1 w najbliższej kości spośród `kosci`."""
    bones = [armatura.data.bones[k] for k in kosci]
    for v in obj.data.vertices:
        b = min(bones, key=lambda b: _odleglosc_do_kosci(obj.matrix_world @ v.co, b))
        g = obj.vertex_groups.get(b.name) or obj.vertex_groups.new(name=b.name)
        g.add([v.index], 1.0, 'REPLACE')
