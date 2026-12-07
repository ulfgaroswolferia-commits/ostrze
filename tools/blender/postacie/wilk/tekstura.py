"""Materiał futra wilka (warstwy spec 3.2/3.3) na pozycji spoczynkowej `poz0`."""
from ..wspolne import material as M
from .params import punkty_stawow

SLOTY = ('futro', 'paszcza', 'kly')


def material_futra(p, dz=0.0):
    """dz: przesunięcie bryły do ziemi — punkty z punkty_stawow są sprzed niego, `poz0` po nim."""
    pkt = {k: (v[0], v[1], v[2] + dz) for k, v in punkty_stawow(p).items()}
    m, d, bsdf = M.nowy_material('futro')
    poz = M.wejscie_poz0(d)
    x, y, z = (M.skladowa(d, poz, o) for o in 'xyz')

    # 1. boki, 2. czaprak na grzbiecie (+ ciemniejszy pas wzdłuż kręgosłupa)
    kol = M.mieszaj(d, M.kolor(d, p.boki), M.kolor(d, p.boki_jasne), M.szum_kierunkowy(d, poz, (6, 1.5, 6)))
    # uwaga deva #3: czaprak niżej na boki i ciemniejszy (głównie `grzbiet`, jaśniejsze tylko smugi)
    czaprak = M.maska_zakres(d, z, 0.50 + dz, 0.62 + dz)
    kol = M.mieszaj(d, kol, M.mieszaj(d, M.kolor(d, p.grzbiet), M.kolor(d, p.grzbiet_jasny),
                                      M.maska_zakres(d, M.szum_kierunkowy(d, poz, (10, 2, 10)), 0.55, 0.8)), czaprak)
    ax = M.dzialanie(d, 'ABSOLUTE', x, 0.0)
    pas = M.dzialanie(d, 'MULTIPLY', M.maska_zakres(d, ax, 0.06, 0.02), M.maska_zakres(d, z, 0.66, 0.74))
    kol = M.mieszaj(d, kol, M.kolor(d, p.grzbiet), pas)

    # 3. jasny spód: łapy i podbrzusze, pierś, spód pyska
    spod = M.maska_zakres(d, z, 0.50, 0.40)
    piers = M.dzialanie(d, 'MULTIPLY', M.maska_zakres(d, y, -0.22, -0.32), M.maska_zakres(d, z, 0.66, 0.56))
    pysk = M.dzialanie(d, 'MULTIPLY', M.maska_zakres(d, y, -0.58, -0.64), M.maska_zakres(d, z, 0.80, 0.76))
    jasne = M.dzialanie(d, 'MAXIMUM', M.dzialanie(d, 'MAXIMUM', spod, piers), pysk)
    kol = M.mieszaj(d, kol, M.mieszaj(d, M.kolor(d, p.podbrzusze), M.kolor(d, p.podbrzusze_jasne),
                                      M.szum_kierunkowy(d, poz, (8, 3, 8))), jasne)

    # 4. pasma sierści: szum rozciągnięty wzdłuż ciała (Y), jaśniejsze końcówki
    siersc = M.szum_kierunkowy(d, poz, (45, 6, 45), 6.0)
    pasma = M.dzialanie(d, 'ADD', M.dzialanie(d, 'MULTIPLY', M.maska_zakres(d, siersc, 0.3, 0.7), 0.5), 0.72)
    kol = M.jasnosc(d, kol, pasma)

    # 5. ciemne plamy: nos, obwódki oczu, koniec ogona; w obwódkach bursztynowe oczy (uwaga deva #3)
    nos = M.maska_zakres(d, y, pkt['nos'][1] + 0.05, pkt['nos'][1] + 0.02)

    def para(r):
        return M.dzialanie(d, 'MAXIMUM', M.maska_kula(d, poz, pkt['oko_L'], r), M.maska_kula(d, poz, pkt['oko_P'], r))
    ogon_koniec = M.maska_kula(d, poz, pkt['ogon_3'], 0.07)
    ciemne = M.dzialanie(d, 'MAXIMUM', M.dzialanie(d, 'MAXIMUM', nos, para(0.026)), ogon_koniec)
    kol = M.mieszaj(d, kol, M.kolor(d, p.ciemne), ciemne)
    kol = M.mieszaj(d, kol, M.kolor(d, p.oczy), para(0.015))

    # 6. cieniowanie malarskie: AO w kolorze + wmalowany cień przy łopatkach (uwaga deva #3)
    lopatki = M.dzialanie(d, 'MAXIMUM', M.maska_kula(d, poz, (0.12, -0.22, 0.58 + dz), 0.10, 0.6),
                          M.maska_kula(d, poz, (-0.12, -0.22, 0.58 + dz), 0.10, 0.6))
    kol = M.jasnosc(d, kol, M.dzialanie(d, 'SUBTRACT', 1.0, M.dzialanie(d, 'MULTIPLY', lopatki, 0.3)))
    kol = M.ao_w_kolorze(d, kol, 0.4)
    d.links.new(kol, bsdf.inputs['Base Color'])

    bump = d.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.25
    d.links.new(siersc, bump.inputs['Height'])
    d.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value = 0.85
    bsdf.inputs['Sheen Weight'].default_value = 0.3
    return m


def przypisz(p, siatka):
    """Sloty futro/paszcza/kly; ściana dostaje slot wg części (atrybut `czesc`)."""
    siatka.data.materials.clear()
    siatka.data.materials.append(material_futra(p, siatka.get('dz', 0.0)))
    siatka.data.materials.append(M.material_prosty('paszcza', p.paszcza))
    siatka.data.materials.append(M.material_prosty('kly', p.kly))
    nazwy = list(siatka['czesci'])
    slot_czesci = [SLOTY.index('paszcza') if n == 'wnetrze_pyska' else SLOTY.index('kly') if n.startswith('kly')
                   else 0 for n in nazwy]
    czesc = siatka.data.attributes['czesc'].data
    for poly in siatka.data.polygons:
        poly.material_index = slot_czesci[czesc[poly.vertices[0]].value]
