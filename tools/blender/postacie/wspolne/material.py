"""Pomocniki budowy drzew węzłów materiałów (bez logiki konkretnego modelu)."""
import bpy

from .scena import hex_na_rgb


def nowy_material(nazwa):
    """Materiał z pustym drzewem: Principled BSDF -> Material Output. Zwraca (materiał, drzewo, bsdf)."""
    m = bpy.data.materials.new(nazwa)
    m.use_nodes = True
    d = m.node_tree
    d.nodes.clear()
    wyj = d.nodes.new('ShaderNodeOutputMaterial')
    bsdf = d.nodes.new('ShaderNodeBsdfPrincipled')
    d.links.new(bsdf.outputs['BSDF'], wyj.inputs['Surface'])
    return m, d, bsdf


def wejscie_poz0(d):
    """Wektor pozycji spoczynkowej (atrybut `poz0`) — maski nie pływają po animowanej siatce."""
    a = d.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'poz0'
    return a.outputs['Vector']


def skladowa(d, wektor, os):
    sep = d.nodes.new('ShaderNodeSeparateXYZ')
    d.links.new(wektor, sep.inputs[0])
    return sep.outputs[os.upper()]


def maska_zakres(d, wartosc, a0, a1):
    """Płynne przejście 0 -> 1 gdy wartość idzie od a0 do a1 (a0 > a1 odwraca kierunek)."""
    m = d.nodes.new('ShaderNodeMapRange')
    m.interpolation_type = 'SMOOTHSTEP'
    m.clamp = True
    d.links.new(wartosc, m.inputs['Value'])
    m.inputs['From Min'].default_value = a0
    m.inputs['From Max'].default_value = a1
    return m.outputs['Result']


def maska_kula(d, wektor, srodek, r, miekkosc=0.3):
    """1 wewnątrz kuli o promieniu r, płynnie do 0 na zewnątrz."""
    v = d.nodes.new('ShaderNodeVectorMath')
    v.operation = 'DISTANCE'
    d.links.new(wektor, v.inputs[0])
    v.inputs[1].default_value = srodek
    return maska_zakres(d, v.outputs['Value'], r * (1 + miekkosc), r)


def wzdluz_odcinka(d, wektor, a, b):
    """Rzut punktu na odcinek a→b: 0 w a, 1 w b (bez obcinania) — maski na ukośnych kończynach."""
    ax, ay, az = a
    os_ = (b[0] - ax, b[1] - ay, b[2] - az)
    dl2 = sum(c * c for c in os_)
    rozn = d.nodes.new('ShaderNodeVectorMath')
    rozn.operation = 'SUBTRACT'
    d.links.new(wektor, rozn.inputs[0])
    rozn.inputs[1].default_value = a
    il = d.nodes.new('ShaderNodeVectorMath')
    il.operation = 'DOT_PRODUCT'
    d.links.new(rozn.outputs['Vector'], il.inputs[0])
    il.inputs[1].default_value = tuple(c / dl2 for c in os_)
    return il.outputs['Value']


def dzialanie(d, op, a, b):
    m = d.nodes.new('ShaderNodeMath')
    m.operation = op
    for i, x in enumerate((a, b)):
        if isinstance(x, (int, float)):
            m.inputs[i].default_value = x
        else:
            d.links.new(x, m.inputs[i])
    return m.outputs['Value']


def szum_kierunkowy(d, wektor, skala, szczegol=4.0):
    """Szum rozciągnięty: skala (sx, sy, sz) — mała skala w osi = długie pasma wzdłuż niej."""
    mn = d.nodes.new('ShaderNodeVectorMath')
    mn.operation = 'MULTIPLY'
    d.links.new(wektor, mn.inputs[0])
    mn.inputs[1].default_value = skala
    n = d.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 1.0
    n.inputs['Detail'].default_value = szczegol
    d.links.new(mn.outputs['Vector'], n.inputs['Vector'])
    return n.outputs['Fac']


def kolor(d, h):
    c = d.nodes.new('ShaderNodeRGB')
    c.outputs[0].default_value = (*hex_na_rgb(h), 1.0)
    return c.outputs[0]


def mieszaj(d, a, b, maska):
    """Kolor: maska=0 -> a, maska=1 -> b."""
    m = d.nodes.new('ShaderNodeMix')
    m.data_type = 'RGBA'
    d.links.new(maska, m.inputs['Factor'])
    d.links.new(a, m.inputs['A'])
    d.links.new(b, m.inputs['B'])
    return m.outputs['Result']


def jasnosc(d, kol, wspolczynnik):
    """Kolor przemnożony przez wartość (socket albo liczba)."""
    m = d.nodes.new('ShaderNodeMix')
    m.data_type = 'RGBA'
    m.blend_type = 'MULTIPLY'
    m.inputs['Factor'].default_value = 1.0
    d.links.new(kol, m.inputs['A'])
    c = d.nodes.new('ShaderNodeCombineXYZ')
    for i in range(3):
        if isinstance(wspolczynnik, (int, float)):
            c.inputs[i].default_value = wspolczynnik
        else:
            d.links.new(wspolczynnik, c.inputs[i])
    d.links.new(c.outputs[0], m.inputs['B'])
    return m.outputs['Result']


def ao_w_kolorze(d, kol, sila):
    """Kolor przyciemniony w zagłębieniach (węzeł Ambient Occlusion)."""
    ao = d.nodes.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.15
    mn = d.nodes.new('ShaderNodeMapRange')
    d.links.new(ao.outputs['AO'], mn.inputs['Value'])
    mn.inputs['To Min'].default_value = 1.0 - sila
    mn.inputs['To Max'].default_value = 1.0
    return jasnosc(d, kol, mn.outputs['Result'])


def material_prosty(nazwa, h):
    """Principled z samym kolorem bazowym (do .glb)."""
    m, d, bsdf = nowy_material(nazwa)
    bsdf.inputs['Base Color'].default_value = (*hex_na_rgb(h), 1.0)
    bsdf.inputs['Roughness'].default_value = 0.85
    return m
