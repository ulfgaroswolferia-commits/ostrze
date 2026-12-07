"""Bryły z grafu Skin, płaty futra, stożki, łączenie obiektów."""
from dataclasses import dataclass

import bmesh
import bpy
from mathutils import Matrix, Vector


@dataclass
class Wezel:
    nazwa: str
    poz: tuple
    r: tuple          # promienie Skin: (szerokość X, wysokość)
    rodzic: object    # nazwa węzła rodzica albo None


def _nowy_obiekt(nazwa, bm):
    me = bpy.data.meshes.new(nazwa)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(nazwa, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _zastosuj_modyfikatory(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    nowa = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    stara = obj.data
    obj.modifiers.clear()
    obj.data = nowa
    bpy.data.meshes.remove(stara)
    nowa.name = obj.name


def z_grafu(nazwa, wezly, subsurf=1):
    """Siatka z grafu węzłów (Skin + Subsurf). Pierwszy węzeł jest korzeniem."""
    bm = bmesh.new()
    vs = {w.nazwa: bm.verts.new(w.poz) for w in wezly}
    for w in wezly:
        if w.rodzic is not None:
            bm.edges.new((vs[w.rodzic], vs[w.nazwa]))
    obj = _nowy_obiekt(nazwa, bm)
    obj.modifiers.new("skin", 'SKIN')
    dane = obj.data.skin_vertices[0].data
    for i, w in enumerate(wezly):
        dane[i].radius = w.r
    dane[0].use_root = True
    if subsurf:
        obj.modifiers.new("subsurf", 'SUBSURF').levels = subsurf
    _zastosuj_modyfikatory(obj)
    obj.data.shade_smooth()
    return obj


def _probkuj(punkty, n):
    """n+1 punktów równomiernie po długości łamanej."""
    dl = [0.0]
    for a, b in zip(punkty, punkty[1:]):
        dl.append(dl[-1] + (b - a).length)
    wynik = []
    for i in range(n + 1):
        s = dl[-1] * i / n
        for j in range(len(punkty) - 1):
            if s <= dl[j + 1] or j == len(punkty) - 2:
                odc = dl[j + 1] - dl[j]
                f = 0.0 if odc == 0 else (s - dl[j]) / odc
                wynik.append(punkty[j].lerp(punkty[j + 1], min(max(f, 0.0), 1.0)))
                break
    return wynik


def plat_zabkowany(nazwa, baza, kierunek, dlugosc, zeby, grubosc=0.01):
    """Pas trójkątnych zębów futra wyrastających z łamanej `baza` w stronę `kierunek` (zamknięta bryła)."""
    kier = Vector(kierunek).normalized()
    s = _probkuj([Vector(p) for p in baza], zeby)
    szczyty = [(s[i] + s[i + 1]) / 2 + kier * dlugosc for i in range(zeby)]
    doliny = [s[i] + kier * dlugosc * 0.25 for i in range(1, zeby)]
    obrys = list(s)
    for i in range(zeby - 1, -1, -1):
        obrys.append(szczyty[i])
        if i > 0:
            obrys.append(doliny[i - 1])
    os_bazy = (s[-1] - s[0]).normalized()
    n = os_bazy.cross(kier).normalized() * (grubosc / 2)

    bm = bmesh.new()
    przod = [bm.verts.new(p + n) for p in obrys]
    tyl = [bm.verts.new(p - n) for p in obrys]
    bm.faces.new(przod)
    bm.faces.new(list(reversed(tyl)))
    k = len(obrys)
    for i in range(k):
        j = (i + 1) % k
        bm.faces.new((przod[i], tyl[i], tyl[j], przod[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return _nowy_obiekt(nazwa, bm)


def stozek(nazwa, podstawa, wierzcholek, r, segmenty=8):
    podstawa, wierzcholek = Vector(podstawa), Vector(wierzcholek)
    os_ = wierzcholek - podstawa
    bm = bmesh.new()
    obrot = os_.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
    mat = Matrix.Translation((podstawa + wierzcholek) / 2) @ obrot
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segmenty, radius1=r, radius2=0.0,
                          depth=os_.length, matrix=mat)
    return _nowy_obiekt(nazwa, bm)


def zapisz_poz0(obj):
    """Atrybut punktowy `poz0` = bieżące współrzędne wierzchołków (pozycja spoczynkowa dla masek materiału)."""
    me = obj.data
    if 'poz0' in me.attributes:
        me.attributes.remove(me.attributes['poz0'])
    atr = me.attributes.new('poz0', 'FLOAT_VECTOR', 'POINT')
    wsp = [0.0] * (len(me.vertices) * 3)
    me.vertices.foreach_get('co', wsp)
    atr.data.foreach_set('vector', wsp)


def polacz(nazwa, objs):
    """Łączy obiekty w jeden (grupy wierzchołków i atrybuty zachowane), transformacje zastosowane."""
    for o in objs:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=list(objs),
                                   selected_objects=list(objs)):
        bpy.ops.object.join()
    wynik = objs[0]
    wynik.name = nazwa
    wynik.data.name = nazwa
    return wynik


def trojkaty(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)
