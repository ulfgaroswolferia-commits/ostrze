"""Szkielet bohatera (nazwy kości ze spec 4.5), wagi i poza bazowa animacji."""
from mathutils import Vector

from ..wspolne import bryly, rig
from ..wspolne.animacja import Noga, Poza
from ..wspolne.rig import Kosc
from .params import kierunek_miecza, punkty_stawow

STRONY = (('L', 'L'), ('R', 'P'))       # (sufiks kości, sufiks punktu)
KOLUMNY = ('L', 'C', 'R')
PLASZCZ = [f'cloak_{c}_0{r}' for c in KOLUMNY for r in (1, 2, 3)]
KONCE_NOG = {'L': 'toe_L', 'R': 'toe_R'}

# części doczepiane: wagi sztywne (decyzja 11 planu 1B)
WAGI_SZTYWNE = {'miecz': 'hand_R', 'pochwa': 'pelvis', 'wlosy': 'head'}


def kosci_bohatera(p, dz=0.0):
    pkt = {k: Vector(v) + Vector((0, 0, dz)) for k, v in punkty_stawow(p).items()}
    z = Vector((0, 0, 1))
    bark_z = pkt['bark_L'].z + 0.02
    k = [
        Kosc('root', (0, 0, 0), (0, 0, 0.2), None, deform=False),
        Kosc('bow_string', (0, 0, 0), (0, 0, 0.05), 'root', deform=False),
        Kosc('pelvis', pkt['miednica'], pkt['kregoslup_1'], 'root'),
        Kosc('spine_01', pkt['kregoslup_1'], pkt['kregoslup_2'], 'pelvis'),
        Kosc('spine_02', pkt['kregoslup_2'], pkt['kregoslup_3'], 'spine_01'),
        Kosc('spine_03', pkt['kregoslup_3'], Vector((0, 0, bark_z)), 'spine_02'),
        Kosc('neck_01', Vector((0, 0, bark_z)), Vector((0, 0, pkt['podbrodek'].z)), 'spine_03'),
        Kosc('head', Vector((0, 0, pkt['podbrodek'].z)), pkt['czubek'], 'neck_01'),
        Kosc('socket_back', pkt['kregoslup_3'] + Vector((0, 0.12, 0)), pkt['kregoslup_3'] + Vector((0, 0.12, 0.15)),
             'spine_03', deform=False),
    ]
    for ks, ps in STRONY:
        k += [
            Kosc(f'clavicle_{ks}', pkt[f'obojczyk_{ps}'], pkt[f'bark_{ps}'], 'spine_03'),
            Kosc(f'upperarm_{ks}', pkt[f'bark_{ps}'], pkt[f'lokiec_{ps}'], f'clavicle_{ks}'),
            Kosc(f'forearm_{ks}', pkt[f'lokiec_{ps}'], pkt[f'nadgarstek_{ps}'], f'upperarm_{ks}'),
            Kosc(f'hand_{ks}', pkt[f'nadgarstek_{ps}'], pkt[f'dlon_{ps}'], f'forearm_{ks}'),
            Kosc(f'fingers_{ks}', pkt[f'dlon_{ps}'], pkt[f'palce_{ps}'], f'hand_{ks}'),
            Kosc(f'thumb_{ks}', pkt[f'dlon_{ps}'], pkt[f'kciuk_{ps}'], f'hand_{ks}'),
            Kosc(f'thigh_{ks}', pkt[f'biodro_{ps}'], pkt[f'kolano_{ps}'], 'pelvis'),
            Kosc(f'calf_{ks}', pkt[f'kolano_{ps}'], pkt[f'kostka_{ps}'], f'thigh_{ks}'),
        ]
        kostka, palce = pkt[f'kostka_{ps}'], pkt[f'palce_stopy_{ps}']
        przod_stopy = Vector((kostka.x, palce.y + 0.07, palce.z + 0.025))
        k += [Kosc(f'foot_{ks}', kostka, przod_stopy, f'calf_{ks}'),
              Kosc(f'toe_{ks}', przod_stopy, palce, f'foot_{ks}')]
    d = kierunek_miecza(p)
    k.append(Kosc('socket_hand_R', pkt['rekojesc'], pkt['rekojesc'] + d * 0.1, 'hand_R', deform=False))
    k.append(Kosc('socket_hand_L', pkt['dlon_L'], pkt['dlon_L'] - z * 0.1, 'hand_L', deform=False))
    for c in KOLUMNY:
        for r in (1, 2, 3):
            k.append(Kosc(f'cloak_{c}_0{r}', pkt[f'plaszcz_{c}_{r - 1}'], pkt[f'plaszcz_{c}_{r}'],
                          'spine_03' if r == 1 else f'cloak_{c}_0{r - 1}'))
    return k


def nogi_bohatera():
    # kolano w przód; przetaczanie: odbicie z palców (dłuższy krok bez kucania — nie „dreptanie”)
    return {s: Noga((f'thigh_{s}', f'calf_{s}', f'foot_{s}', f'toe_{s}'), zgiecie=-1, ik_od=0, przetaczanie=True)
            for s in 'LR'}


def konce_stop(p, dz=0.0):
    kosci = {k.nazwa: k for k in kosci_bohatera(p, dz)}
    return {s: Vector(kosci[kosc].ogon) for s, kosc in KONCE_NOG.items()}


OPUSZCZENIE_RAMION = 32.0       # poza A (40° od tułowia) -> ok. 8° od tułowia


def zgiecie_lokcia(s, kat):
    """Zgięcie łokcia w przód (kat < 0) wokół osi stawu po opuszczeniu ramienia z pozy A.

    Oś X pozy spoczynkowej jest po opuszczeniu ramienia przechylona o 32°, więc zwykły obrót wokół X
    wyrzucałby przedramię na bok (bieg „z rękami na boki”). Sprzężenie obrotem wokół Y ją prostuje.
    """
    a = OPUSZCZENIE_RAMION if s == 'L' else -OPUSZCZENIE_RAMION
    return [('Y', a), ('X', kat), ('Y', -a)]


def poza_bazowa():
    """Wspólny start klipów (decyzja 4): ramiona opuszczone z pozy A do ~12° od tułowia, łokcie 15°."""
    # znaki: obrót wokół +Y opuszcza ramię lewe (+X), podnosi prawe (−X); −X zgina łokieć w przód
    # 2026-12-03: ramiona bliżej tułowia (lewa „odstawała”), dłonie zaciśnięte w pięść (palce podwinięte)
    return Poza(obroty_swiat={
        'upperarm_L': [('Y', OPUSZCZENIE_RAMION)], 'upperarm_R': [('Y', -OPUSZCZENIE_RAMION)],
        'forearm_L': zgiecie_lokcia('L', -12), 'forearm_R': zgiecie_lokcia('R', -15),
        'fingers_L': [('X', -45)], 'fingers_R': [('X', -55)],      # lekko podkurczone, nie kula
    })


def zbuduj_rig(p, czesci):
    """Zwraca (armatura 'hero_ostrze', siatka 'hero_ostrze_mesh')."""
    dz = czesci['cialo'].get('dz', 0.0)
    arm = rig.zbuduj_armature('hero_ostrze', kosci_bohatera(p, dz))
    kolejnosc = ['cialo'] + [n for n in czesci if n != 'cialo']
    for nr, nazwa in enumerate(kolejnosc):
        obj = czesci[nazwa]
        bryly.zapisz_poz0(obj)
        atr = obj.data.attributes.new('czesc', 'INT', 'POINT')
        atr.data.foreach_set('value', [nr] * len(obj.data.vertices))
        if nazwa == 'cialo':
            rig.wagi_auto(obj, arm, wyklucz=tuple(PLASZCZ) + ('thumb_L', 'thumb_R'))
        elif nazwa in WAGI_SZTYWNE:
            rig.wagi_sztywne(obj, WAGI_SZTYWNE[nazwa])
        elif nazwa == 'kciuki':
            rig.wagi_najblizsza(obj, arm, ['thumb_L', 'thumb_R'])
        elif nazwa == 'cholewy':
            rig.wagi_najblizsza(obj, arm, ['calf_L', 'calf_R'])
        elif nazwa == 'plaszcz':
            rig.wagi_gladkie(obj, arm, PLASZCZ + ['spine_03'], n=3)
        elif nazwa == 'pelerynka':
            rig.wagi_gladkie(obj, arm, ['spine_03', 'clavicle_L', 'clavicle_R', 'neck_01'], n=2)
        elif nazwa == 'stojka':
            rig.wagi_gladkie(obj, arm, ['spine_03', 'neck_01'], n=2)
        elif nazwa == 'poly':
            rig.wagi_gladkie(obj, arm, ['pelvis', 'thigh_L', 'thigh_R'], n=2)
        elif nazwa == 'kaptur':
            rig.wagi_gladkie(obj, arm, ['spine_03', 'neck_01', 'clavicle_L', 'clavicle_R'], n=2)
        else:
            raise ValueError(f'brak reguły wag dla części {nazwa}')
    siatka = bryly.polacz('hero_ostrze_mesh', [czesci[n] for n in kolejnosc])
    siatka['czesci'] = kolejnosc
    if not any(m.type == 'ARMATURE' for m in siatka.modifiers):
        siatka.modifiers.new('armature', 'ARMATURE').object = arm
    siatka.parent = arm
    return arm, siatka
