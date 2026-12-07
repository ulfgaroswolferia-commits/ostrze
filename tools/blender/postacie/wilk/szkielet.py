"""Szkielet wilka (nazwy kości ze spec 5.5) i podpięcie siatki."""
import bpy
from mathutils import Vector

from ..wspolne import bryly, rig
from ..wspolne.rig import Kosc
from .params import punkty_stawow

STRONY = (('L', 'L', 1.0), ('R', 'P', -1.0))   # (sufiks kości, sufiks punktu, znak X)


def _po_lamanej(punkty, f):
    """Punkt na łamanej w ułamku f jej długości."""
    dl = [0.0]
    for a, b in zip(punkty, punkty[1:]):
        dl.append(dl[-1] + (b - a).length)
    s = dl[-1] * f
    for j in range(len(punkty) - 1):
        if s <= dl[j + 1] + 1e-9:
            t = (s - dl[j]) / (dl[j + 1] - dl[j])
            return punkty[j].lerp(punkty[j + 1], t)
    return punkty[-1]


def kosci_wilka(p):
    pkt = {k: Vector(v) for k, v in punkty_stawow(p).items()}
    k = [
        Kosc('root', (0, 0, 0), (0, 0, 0.25), None, deform=False),
        Kosc('pelvis', pkt['zad_wezel'], pkt['ledzwie'], 'root'),
        Kosc('spine_01', pkt['ledzwie'], pkt['srodek'], 'pelvis'),
        Kosc('spine_02', pkt['srodek'], pkt['klatka'], 'spine_01'),
        Kosc('spine_03', pkt['klatka'], pkt['klab'], 'spine_02'),
        Kosc('neck_01', pkt['klab'], pkt['szyja_1'], 'spine_03'),
        Kosc('neck_02', pkt['szyja_1'], pkt['szyja_2'], 'neck_01'),
        Kosc('head', pkt['szyja_2'], pkt['nos'], 'neck_02'),
        Kosc('jaw', pkt['zuchwa_0'], pkt['zuchwa_1'], 'head'),
    ]
    for ks, ps, x in STRONY:
        k.append(Kosc(f'ear_{ks}', pkt[f'ucho_{ps}'], pkt[f'ucho_czubek_{ps}'], 'head'))
    ogon = [pkt[f'ogon_{i}'] for i in range(4)]
    for i in range(4):
        k.append(Kosc(f'tail_{i + 1:02d}', _po_lamanej(ogon, i / 4), _po_lamanej(ogon, (i + 1) / 4),
                      'pelvis' if i == 0 else f'tail_{i:02d}'))
    for ks, ps, x in STRONY:
        lp, lt = pkt[f'lapa_P{ps}'], pkt[f'lapa_T{ps}']
        sp = Vector((lp.x, lp.y + 0.02, 0.03))     # staw między nadgarstkiem a łapą
        st = Vector((lt.x, lt.y + 0.02, 0.03))
        k += [
            Kosc(f'scapula_{ks}', Vector((0.07 * x, pkt['klab'].y + 0.02, 0.70)), pkt[f'ramie_{ps}'], 'spine_03'),
            Kosc(f'upper_arm_{ks}', pkt[f'ramie_{ps}'], pkt[f'lokiec_{ps}'], f'scapula_{ks}'),
            Kosc(f'forearm_{ks}', pkt[f'lokiec_{ps}'], pkt[f'nadgarstek_{ps}'], f'upper_arm_{ks}'),
            Kosc(f'wrist_{ks}', pkt[f'nadgarstek_{ps}'], sp, f'forearm_{ks}'),
            Kosc(f'paw_front_{ks}', sp, Vector((lp.x, lp.y - 0.05, 0.01)), f'wrist_{ks}'),
            Kosc(f'thigh_{ks}', pkt[f'biodro_{ps}'], pkt[f'kolano_{ps}'], 'pelvis'),
            Kosc(f'shin_{ks}', pkt[f'kolano_{ps}'], pkt[f'skok_{ps}'], f'thigh_{ks}'),
            Kosc(f'hock_{ks}', pkt[f'skok_{ps}'], st, f'shin_{ks}'),
            Kosc(f'paw_hind_{ks}', st, Vector((lt.x, lt.y - 0.05, 0.01)), f'hock_{ks}'),
        ]
    return k


KONCE_NOG = {'LF': 'paw_front_L', 'RF': 'paw_front_R', 'LH': 'paw_hind_L', 'RH': 'paw_hind_R'}


def nogi_wilka():
    from ..wspolne.animacja import Noga
    nogi = {}
    for s in ('L', 'R'):
        nogi[f'{s}F'] = Noga((f'scapula_{s}', f'upper_arm_{s}', f'forearm_{s}', f'wrist_{s}', f'paw_front_{s}'),
                             zgiecie=1, ik_od=1)        # łokieć do tyłu
        nogi[f'{s}H'] = Noga((f'thigh_{s}', f'shin_{s}', f'hock_{s}', f'paw_hind_{s}'),
                             zgiecie=-1, ik_od=0)       # kolano do przodu, staw skokowy do tyłu
    return nogi


def konce_lap(p):
    """Spoczynkowe pozycje końców nóg (ogony kości łap) w przestrzeni armatury."""
    kosci = {k.nazwa: k for k in kosci_wilka(p)}
    return {noga: Vector(kosci[kosc].ogon) for noga, kosc in KONCE_NOG.items()}


# reguły wag sztywnych dla części doczepianych (decyzja 9)
WAGI_CZESCI = {'zuchwa': 'jaw', 'kly_dolne': 'jaw', 'kly_gorne': 'head', 'wnetrze_pyska': 'head',
               'kryza': 'neck_02', 'policzki': 'head'}


def zbuduj_rig(p, czesci):
    """Zwraca (armatura 'wolf_ostrze', siatka 'wolf_ostrze_mesh')."""
    arm = rig.zbuduj_armature('wolf_ostrze', kosci_wilka(p))
    kolejnosc = ['cialo'] + [n for n in czesci if n != 'cialo']
    for nr, nazwa in enumerate(kolejnosc):
        obj = czesci[nazwa]
        bryly.zapisz_poz0(obj)
        atr = obj.data.attributes.new('czesc', 'INT', 'POINT')
        atr.data.foreach_set('value', [nr] * len(obj.data.vertices))
        if nazwa == 'cialo':
            rig.wagi_auto(obj, arm, wyklucz=('jaw', 'ear_L', 'ear_R'))
        elif nazwa in WAGI_CZESCI:
            rig.wagi_sztywne(obj, WAGI_CZESCI[nazwa])
        elif nazwa == 'uszy':
            rig.wagi_najblizsza(obj, arm, ['ear_L', 'ear_R'])
        else:
            raise ValueError(f'brak reguły wag dla części {nazwa}')
    siatka = bryly.polacz('wolf_ostrze_mesh', [czesci[n] for n in kolejnosc])
    siatka['czesci'] = kolejnosc
    if not any(m.type == 'ARMATURE' for m in siatka.modifiers):
        siatka.modifiers.new('armature', 'ARMATURE').object = arm
    siatka.parent = arm
    return arm, siatka
