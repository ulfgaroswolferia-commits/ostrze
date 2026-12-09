"""Importer i wypalacz AA dla modeli z Meshy.ai (.glb) + animacji (.glb/.fbx) -> sprite'y Ostrze 2.5D.

Użycie:
  .\\tools\\blender\\run.ps1 import_meshy.py --id hero_ostrze_sword --glb model.glb ^
      --clips-dir clips/ --weapon sword --frame-size 256 --target-height 88
"""
import argparse
import math
import os
import re
import sys
from dataclasses import dataclass, replace

import bpy
from mathutils import Euler, Matrix, Vector

_BLENDER_TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if _BLENDER_TOOLS_DIR not in sys.path:
    sys.path.insert(0, _BLENDER_TOOLS_DIR)

from postacie.wspolne import fauna_anim, kamera, podglad, scena, sprite
from postacie.wspolne.animacja import krzywe, ustaw_akcje
from postacie.wspolne.ustawienia import Ustawienia

# Nazwy klipów, które w silniku Ostrze odtwarzają się w pętli (reszta to jednorazowe: atak, hit, śmierć)
KLIPY_PETLA = {
    'idle', 'idle_explore', 'idle_combat', 'idle_alert',
    'walk', 'walk_prowl', 'stealth_walk', 'run', 'run_gallop',
}

# Kandydaci na kość prawej dłoni (Meshy / Mixamo / nasz rig)
KOSCI_DLONI_R = (
    'mixamorig:RightHand', 'mixamorig_RightHand', 'RightHand',
    'hand_R', 'Hand_R', 'R_Hand', 'socket_hand_R',
)

# Kandydaci na kość bioder/korzenia do zerowania Root Motion XY (cykle w miejscu)
KOSCI_ROOT_XY = (
    'mixamorig:Hips', 'mixamorig_Hips', 'Hips', 'hips', 'pelvis', 'Pelvis', 'root', 'Root',
)


@dataclass
class KlipMeta:
    nazwa: str
    klatki: int
    petla: bool


# Presety Tierów z decyzji /grill-me (jakość AA vs waga /dist/ ~75-90 MB)
TIER_PRESETS = {
    'S': {'frame_size': 256, 'webp_quality': 84, 'normal_quality': 82},  # Bohaterowie + 5 Bossów
    'A': {'frame_size': 192, 'webp_quality': 84, 'normal_quality': 82},  # Bestie + towarzysze bojowi
    'B': {'frame_size': 192, 'webp_quality': 84, 'normal_quality': 82},  # NPC cywilni (Idle_Explore + Walk)
    'C': {'frame_size': 128, 'webp_quality': 84, 'normal_quality': 82},  # Fauna ambientowa (kruk/szczur/kura)
}


def _parsuj_arg(argv):
    p = argparse.ArgumentParser(description='Import Meshy GLB + AA lookdev + 8-dir sprite bake')
    p.add_argument('--id', required=True, help='ID modelu w silniku (np. hero_ostrze_sword)')
    p.add_argument('--glb', required=True, help='Ścieżka do zrigowanego .glb z Meshy')
    p.add_argument('--clips-dir', default='', help='Katalog z dodatkowymi klipami .glb/.fbx')
    p.add_argument('--out-dir', required=True, help='Katalog wyjściowy na .webp/.json')
    p.add_argument('--preview-dir', default='', help='Katalog na contact_sheet.png i podgląd HTML')
    p.add_argument('--tier', default='S', choices=['S', 'A', 'B', 'C'],
                   help='Tier rozdzielczości (S=256px, A/B=192px, C=128px)')
    p.add_argument('--height', type=float, default=1.75, help='Docelowa wysokość postaci w metrach')
    p.add_argument('--yaw-deg', type=float, default=0.0, help='Korekta obrotu wokół Z (stopnie)')
    p.add_argument('--frame-size', type=int, default=0, help='Nadpisanie boku klatki (0 = wg --tier)')
    p.add_argument('--target-height', type=int, default=88, help='Docelowa wysokość sylwetki w grze (px)')
    p.add_argument('--webp-quality', type=int, default=0, help='Nadpisanie jakości WebP albedo (0 = wg --tier)')
    p.add_argument('--normal-quality', type=int, default=0, help='Nadpisanie jakości WebP normal (0 = wg --tier)')
    p.add_argument('--weapon', default='none', choices=['none', 'sword', 'spear'],
                   help='Proceduralna ostra broń (gdy brak --weapon-glb)')
    p.add_argument('--weapon-glb', default='', help='Opcjonalny osobny plik .glb z bronią')
    p.add_argument('--fauna-preset', default='',
                   choices=['', 'crow', 'rat', 'chicken', 'deer', 'quadruped_combat', 'viper_combat', 'wisp_combat'],
                   help='Proceduralny rig i klipy dla 3D fauny (Tier C) i bestii niehumanoidalnych (Tier A)')
    p.add_argument('--szybko', action='store_true', help='Tryb szybki (kierunki 0, 2, 6)')
    p.add_argument('--no-ao', action='store_true', help='Pomiń wpiekanie AO w shaderze')
    p.add_argument('--hue-shift', type=float, default=0.5, help='Przesunięcie barwy HSV (0.5 = bez zmian)')
    p.add_argument('--sat-mult', type=float, default=1.0, help='Mnożnik nasycenia HSV (1.0 = bez zmian)')
    p.add_argument('--val-mult', type=float, default=1.0, help='Mnożnik jasności HSV (1.0 = bez zmian)')
    p.add_argument('--tint', default='', help='Opcjonalny tint hex #RRGGBB (mnożony z Base Color)')
    p.add_argument('--tint-strength', type=float, default=0.35, help='Siła tintu 0..1 (domyślnie 0.35)')
    return p.parse_args(argv)


def _importuj_plik(sciezka):
    przed = set(bpy.data.objects)
    przed_akcje = set(bpy.data.actions)
    ext = os.path.splitext(sciezka)[1].lower()
    if ext in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=sciezka)
    elif ext == '.fbx':
        bpy.ops.import_scene.fbx(filepath=sciezka, automatic_bone_orientation=True)
    else:
        raise ValueError(f'Nieobsługiwany format pliku 3D: {sciezka}')
    nowe_obj = [o for o in bpy.data.objects if o not in przed]
    nowe_akcje = [a for a in bpy.data.actions if a not in przed_akcje]
    return nowe_obj, nowe_akcje


def _granice_siatek(siatki):
    mins = Vector((float('inf'), float('inf'), float('inf')))
    maxs = Vector((float('-inf'), float('-inf'), float('-inf')))
    dg = bpy.context.evaluated_depsgraph_get()
    for s in siatki:
        ev = s.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            p = ev.matrix_world @ v.co
            mins.x = min(mins.x, p.x)
            mins.y = min(mins.y, p.y)
            mins.z = min(mins.z, p.z)
            maxs.x = max(maxs.x, p.x)
            maxs.y = max(maxs.y, p.y)
            maxs.z = max(maxs.z, p.z)
        ev.to_mesh_clear()
    return mins, maxs


def normalizuj_postac(korzen, siatki, wys_docelowa=1.75, yaw_deg=0.0):
    """Normalizuje skalę do `wys_docelowa`, centruje XY na (0,0) i osadza stopy na Z=0."""
    # glTF 2.0 importuje armatury jako QUATERNION — przełączamy na XYZ, aby obrót kierunków w sprite.py działał!
    if korzen.rotation_mode != 'XYZ':
        q = korzen.rotation_quaternion.copy() if korzen.rotation_mode == 'QUATERNION' else korzen.rotation_euler.to_quaternion()
        korzen.rotation_mode = 'XYZ'
        korzen.rotation_euler = q.to_euler('XYZ')
    bpy.context.view_layer.update()
    if abs(yaw_deg) > 1e-4:
        korzen.rotation_euler.z += math.radians(yaw_deg)
        bpy.context.view_layer.update()

    mins, maxs = _granice_siatek(siatki)
    wys = max(1e-4, maxs.z - mins.z)
    skala = wys_docelowa / wys
    korzen.scale = tuple(c * skala for c in korzen.scale)
    bpy.context.view_layer.update()

    mins, maxs = _granice_siatek(siatki)
    cx = 0.5 * (mins.x + maxs.x)
    cy = 0.5 * (mins.y + maxs.y)
    korzen.location.x -= cx
    korzen.location.y -= cy
    korzen.location.z -= mins.z
    bpy.context.view_layer.update()
    return skala


def _parsuj_hex_rgb(hex_str):
    s = (hex_str or '').strip().lstrip('#')
    if len(s) != 6:
        return None
    try:
        r = int(s[0:2], 16) / 255.0
        g = int(s[2:4], 16) / 255.0
        b = int(s[4:6], 16) / 255.0
        # sRGB -> linear approximation for Blender shader input
        return (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)
    except ValueError:
        return None


def zastosuj_shader_aa(siatki, uzyj_ao=True, hue_shift=0.5, sat_mult=1.0, val_mult=1.0, tint_hex='', tint_strength=0.35):
    """Malarski lookdev AA (styl Pillars of Eternity / Diablo II: Resurrected):
    - zmatowienie tkanin i skóry (zero plastikowego połysku PBR),
    - wpieczenie Ambient Occlusion w kolor bazowy dla głębi fałd,
    - lekka korekta kontrastu i obniżenie Specular IOR Level dla niemetalicznych materiałów,
    - opcjonalny recolor HSV + tint (darmowe warianty postaci).
    """
    tint_rgba = _parsuj_hex_rgb(tint_hex)
    przetworzone = set()
    for s in siatki:
        for slot in s.material_slots:
            mat = slot.material
            if not mat or mat.name in przetworzone or not mat.use_nodes or not mat.node_tree:
                continue
            przetworzone.add(mat.name)
            nt = mat.node_tree
            nodes = nt.nodes
            links = nt.links
            bsdf = next((n for n in nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf is None:
                continue

            # 1. Obniżenie plastikowego połysku na tkaninach i skórze
            if 'Specular IOR Level' in bsdf.inputs:
                bsdf.inputs['Specular IOR Level'].default_value = 0.28

            # 2. Remap Roughness: matowe tkaniny/skóra (0.55..0.95), metal zachowuje ostry blik
            r_in = bsdf.inputs.get('Roughness')
            if r_in is not None:
                if r_in.is_linked:
                    orig_r = r_in.links[0].from_socket
                    links.remove(r_in.links[0])
                    mr = nodes.new('ShaderNodeMapRange')
                    mr.location = (bsdf.location.x - 280, bsdf.location.y - 140)
                    mr.inputs['From Min'].default_value = 0.0
                    mr.inputs['From Max'].default_value = 1.0
                    mr.inputs['To Min'].default_value = 0.54
                    mr.inputs['To Max'].default_value = 0.96
                    links.new(orig_r, mr.inputs['Value'])
                    links.new(mr.outputs['Result'], r_in)
                else:
                    r_in.default_value = max(0.68, float(r_in.default_value))

            # 3. Malarskie Ambient Occlusion + subtelne nasycenie + opcjonalny recolor w Base Color
            bc_in = bsdf.inputs.get('Base Color')
            if bc_in is not None and uzyj_ao:
                hsv = nodes.new('ShaderNodeHueSaturation')
                hsv.location = (bsdf.location.x - 540, bsdf.location.y + 180)
                hsv.inputs['Hue'].default_value = float(hue_shift)
                hsv.inputs['Saturation'].default_value = 1.08 * float(sat_mult)
                hsv.inputs['Value'].default_value = 0.96 * float(val_mult)

                if bc_in.is_linked:
                    orig_bc = bc_in.links[0].from_socket
                    links.remove(bc_in.links[0])
                    links.new(orig_bc, hsv.inputs['Color'])
                else:
                    hsv.inputs['Color'].default_value = tuple(bc_in.default_value)

                color_out = hsv.outputs['Color']
                if tint_rgba is not None and tint_strength > 0.0:
                    mix_tint = nodes.new('ShaderNodeMix')
                    mix_tint.data_type = 'RGBA'
                    mix_tint.blend_type = 'MULTIPLY'
                    mix_tint.location = (bsdf.location.x - 360, bsdf.location.y + 180)
                    mix_tint.inputs['Factor'].default_value = max(0.0, min(1.0, float(tint_strength)))
                    mix_tint.inputs['B'].default_value = tint_rgba
                    links.new(color_out, mix_tint.inputs['A'])
                    color_out = mix_tint.outputs['Result']

                ao = nodes.new('ShaderNodeAmbientOcclusion')
                ao.samples = 16
                ao.location = (bsdf.location.x - 360, bsdf.location.y + 360)
                ao.inputs['Distance'].default_value = 0.32

                mix_ao = nodes.new('ShaderNodeMix')
                mix_ao.data_type = 'RGBA'
                mix_ao.blend_type = 'MULTIPLY'
                mix_ao.location = (bsdf.location.x - 180, bsdf.location.y + 220)
                mix_ao.inputs['Factor'].default_value = 0.42

                links.new(color_out, mix_ao.inputs['A'])
                links.new(ao.outputs['AO'], mix_ao.inputs['B'])
                links.new(mix_ao.outputs['Result'], bc_in)


def _znajdz_kosc(arm, kandydaci):
    if arm is None:
        return None
    for nazwa in kandydaci:
        if nazwa in arm.pose.bones:
            return nazwa
    # Dopasowanie bez rozróżniania wielkości liter / prefiksu
    mapa = {b.name.lower().split(':')[-1]: b.name for b in arm.pose.bones}
    for nazwa in kandydaci:
        klucz = nazwa.lower().split(':')[-1]
        if klucz in mapa:
            return mapa[klucz]
    return None


def _zbuduj_material_stali(nazwa='stal_broni', kolor=(0.62, 0.65, 0.70, 1.0), metallic=0.88, rough=0.28):
    mat = bpy.data.materials.new(nazwa)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = kolor
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = rough
    return mat


def _utworz_bron_proceduralna(typ):
    """Tworzy ostrą, sztywną broń (miecz lub włócznię) o heroicznych proporcjach pod izometrię."""
    if typ == 'none':
        return None
    stal = _zbuduj_material_stali('bron_stal', (0.66, 0.69, 0.74, 1.0), 0.90, 0.25)
    drewno = _zbuduj_material_stali('bron_drewno', (0.24, 0.14, 0.08, 1.0), 0.0, 0.78)
    mosiadz = _zbuduj_material_stali('bron_mosiadz', (0.64, 0.49, 0.22, 1.0), 0.85, 0.34)

    czesci = []
    if typ == 'sword':
        # Rękojeść
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.022, depth=0.22, location=(0, 0, 0.0))
        rekoj = bpy.context.active_object
        rekoj.data.materials.append(drewno)
        czesci.append(rekoj)
        # Jelec
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.12))
        jelec = bpy.context.active_object
        jelec.scale = (0.14, 0.03, 0.022)
        jelec.data.materials.append(mosiadz)
        czesci.append(jelec)
        # Głownia (lekko poszerzona pod czytelność w 256px)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.56))
        ostrze = bpy.context.active_object
        ostrze.scale = (0.042, 0.012, 0.86)
        ostrze.data.materials.append(stal)
        czesci.append(ostrze)
    elif typ == 'spear':
        # Drzewce
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.019, depth=2.05, location=(0, 0, 0.35))
        drzewce = bpy.context.active_object
        drzewce.data.materials.append(drewno)
        czesci.append(drzewce)
        # Grot włóczni
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.042, radius2=0.002, depth=0.34,
                                        location=(0, 0, 1.52))
        grot = bpy.context.active_object
        grot.scale = (1.0, 0.35, 1.0)
        grot.data.materials.append(stal)
        czesci.append(grot)

    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for c in czesci:
        c.select_set(True)
    bpy.context.view_layer.objects.active = czesci[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if len(czesci) > 1:
        bpy.ops.object.join()
    bron = bpy.context.active_object
    bron.name = f'bron_{typ}'
    return bron


def _normalizuj_bron_glb(bron_obj, dlugosc_docelowa=1.10, uchwyt_ulamek=0.16):
    """Normalizuje zaimportowaną broń 3D: długość w metrach, rękojeść w (0,0,0), ostrze w +Z."""
    if not bron_obj:
        return
    bpy.context.view_layer.update()
    mins, maxs = _granice_siatek(bron_obj)
    rozmiar = maxs - mins
    dl = max(1e-4, rozmiar.z, rozmiar.x, rozmiar.y)
    skala = dlugosc_docelowa / dl
    cx = 0.5 * (mins.x + maxs.x)
    cy = 0.5 * (mins.y + maxs.y)
    cz = mins.z + uchwyt_ulamek * rozmiar.z
    for b in bron_obj:
        me = b.data
        m = b.matrix_world.copy()
        for v in me.vertices:
            p = m @ v.co
            v.co = Vector(((p.x - cx) * skala, (p.y - cy) * skala, (p.z - cz) * skala))
        me.update()
        b.matrix_world = Matrix.Identity(4)


def podepnij_bron(arm, typ_broni='none', sciezka_glb=''):
    kosc = _znajdz_kosc(arm, KOSCI_DLONI_R)
    if not kosc:
        return []
    bron_obj = []
    if sciezka_glb and os.path.exists(sciezka_glb):
        nowe, _ = _importuj_plik(sciezka_glb)
        bron_obj = [o for o in nowe if o.type == 'MESH']
        dl_docelowa = 2.15 if typ_broni == 'spear' else 1.10
        uchwyt = 0.42 if typ_broni == 'spear' else 0.16
        _normalizuj_bron_glb(bron_obj, dlugosc_docelowa=dl_docelowa, uchwyt_ulamek=uchwyt)
    elif typ_broni != 'none':
        b = _utworz_bron_proceduralna(typ_broni)
        if b:
            bron_obj = [b]

    # Socket przypięty do HEAD kości dłoni (ignoruje dowolną długość ogona kości liścia z glTF i skalę 0.01 armatury!)
    socket = bpy.data.objects.new('socket_bron', None)
    bpy.context.scene.collection.objects.link(socket)
    c_loc = socket.constraints.new('COPY_LOCATION')
    c_loc.target = arm
    c_loc.subtarget = kosc
    c_loc.head_tail = 0.0
    c_rot = socket.constraints.new('COPY_ROTATION')
    c_rot.target = arm
    c_rot.subtarget = kosc

    for b in bron_obj:
        b.parent = socket
        b.matrix_parent_inverse = Matrix.Identity(4)
        b.scale = (1.0, 1.0, 1.0)
        b.location = (0.0, 0.06, -0.02)
        b.rotation_euler = Euler((math.radians(-85.0), 0.0, 0.0), 'XYZ')
    return bron_obj


def _norm_kosc(nazwa):
    n = nazwa.lower()
    for pref in ('mixamorig:', 'mixamorig_'):
        if n.startswith(pref):
            n = n[len(pref):]
    n = re.sub(r'spine0(\d)', r'spine\1', n)
    return n


def _dopasuj_nazwy_kosci_akcji(akcja, arm):
    """Mapuje ścieżki FCurve (np. `Hips`/`Spine01`) na rzeczywiste nazwy kości armatury (`mixamorig:Hips`/`mixamorig:Spine1`).
    Przy cross-rig transferze usuwa krzywe `.location` i `.scale` kości (zostawia wyłącznie rotacje),
    aby różnice skali/spoczynku szkieletów nie wyrzucały postaci poza kadr."""
    if akcja is None or arm is None:
        return
    istniejace = set(arm.data.bones.keys())
    mapa = {_norm_kosc(b): b for b in istniejace}
    wzor = re.compile(r'^pose\.bones\["([^"]+)"\](.*)$')
    zmapowano = False
    for fc in krzywe(akcja):
        m = wzor.match(fc.data_path)
        if not m:
            continue
        kosc, reszta = m.group(1), m.group(2)
        if kosc in istniejace:
            continue
        cel = mapa.get(_norm_kosc(kosc))
        if cel:
            fc.data_path = f'pose.bones["{cel}"]{reszta}'
            zmapowano = True
    if zmapowano:
        for warstwa in getattr(akcja, 'layers', ()):
            for pas in warstwa.strips:
                for slot in akcja.slots:
                    cb = pas.channelbag(slot)
                    if not cb:
                        continue
                    do_usuniecia = [
                        fc for fc in cb.fcurves
                        if fc.data_path.endswith('.location') or fc.data_path.endswith('.scale')
                    ]
                    for fc in do_usuniecia:
                        cb.fcurves.remove(fc)


def _wyzeruj_root_xy(akcja, arm):
    """Zeruje przesunięcie XY kości bioder/korzenia oraz usuwa krzywe obiektowe (scale/rot/loc armatury)."""
    if akcja is None:
        return
    # Usuń krzywe obiektowe (np. scale=(1,1,1) z glTF, które psułyby normalizację skali 0.01 armatury!)
    for warstwa in getattr(akcja, 'layers', ()):
        for pas in warstwa.strips:
            for slot in akcja.slots:
                cb = pas.channelbag(slot)
                if not cb:
                    continue
                do_usuniecia = [fc for fc in cb.fcurves if not fc.data_path.startswith('pose.bones[')]
                for fc in do_usuniecia:
                    cb.fcurves.remove(fc)

    kosc_root = _znajdz_kosc(arm, KOSCI_ROOT_XY)
    if not kosc_root:
        return
    sciezka = f'pose.bones["{kosc_root}"].location'
    for fc in krzywe(akcja):
        if fc.data_path == sciezka and fc.array_index in (0, 1):
            if fc.keyframe_points:
                baz = fc.keyframe_points[0].co.y
                for kp in fc.keyframe_points:
                    kp.co.y = baz
                    kp.handle_left.y = baz
                    kp.handle_right.y = baz


def _dlugosc_akcji(akcja):
    f0, f1 = akcja.frame_range
    return max(1, int(round(f1 - f0)))


def _zarejestruj_akcje(akcja, nazwa, klatki, petla):
    akcja.name = nazwa
    akcja['klatki'] = klatki
    akcja['petla'] = petla
    akcja.use_fake_user = True
    return KlipMeta(nazwa=nazwa, klatki=klatki, petla=petla)


def wczytaj_klipy(arm, katalog_klipow):
    """Zbiera klipy z katalogu `--clips-dir` (.glb/.fbx) lub z już osadzonych akcji w `.glb`."""
    klipy = []
    if katalog_klipow and os.path.isdir(katalog_klipow):
        for plik in sorted(os.listdir(katalog_klipow)):
            ext = os.path.splitext(plik)[1].lower()
            if ext not in ('.glb', '.gltf', '.fbx'):
                continue
            nazwa = os.path.splitext(plik)[0]
            sciezka = os.path.join(katalog_klipow, plik)
            nowe_obj, nowe_akcje = _importuj_plik(sciezka)
            if nowe_akcje:
                akcja = nowe_akcje[0]
                _dopasuj_nazwy_kosci_akcji(akcja, arm)
                _wyzeruj_root_xy(akcja, arm)
                klatki = min(48, max(2, _dlugosc_akcji(akcja)))
                klipy.append(_zarejestruj_akcje(akcja, nazwa, klatki, nazwa.lower() in KLIPY_PETLA))
            # Usuń tymczasowe obiekty z zaimportowanego klipu, zostaw samą akcję
            for o in nowe_obj:
                bpy.data.objects.remove(o, do_unlink=True)

    # Jeśli nie podano zewnętrznych klipów, wykorzystaj akcje wbudowane w główny .glb
    if not klipy and bpy.data.actions:
        for akcja in list(bpy.data.actions):
            _wyzeruj_root_xy(akcja, arm)
            klatki = min(48, max(2, _dlugosc_akcji(akcja)))
            klipy.append(_zarejestruj_akcje(akcja, akcja.name, klatki, akcja.name.lower() in KLIPY_PETLA))

    # Jeśli .glb jest statyczny (brak akcji), utwórz 1-klatkowy klip Idle_Explore
    if not klipy:
        akcja = bpy.data.actions.new('Idle_Explore')
        if arm and arm.animation_data is None:
            arm.animation_data_create()
        klipy.append(_zarejestruj_akcje(akcja, 'Idle_Explore', 1, True))

    return klipy


def zbierz_punkty_wiele(korzen, arm, siatki, klipy, u):
    """Zbiera wierzchołki wszystkich siatek w kluczowych klatkach klipów dla stabilnego kadru."""
    obroty = [Matrix.Rotation(math.radians(kamera.kat_obrotu(k, u)), 3, 'Z') for k in u.kierunki]
    stary = korzen.rotation_euler.copy()
    korzen.rotation_euler = (0, 0, 0)
    punkty = []
    for klip in klipy:
        if arm and klip.nazwa in bpy.data.actions:
            ustaw_akcje(arm, klip.nazwa)
        krok = max(1, klip.klatki // 6)
        for klatka in range(0, klip.klatki, krok):
            bpy.context.scene.frame_set(klatka)
            dg = bpy.context.evaluated_depsgraph_get()
            for s in siatki:
                ev = s.evaluated_get(dg)
                me = ev.to_mesh()
                wsp = [ev.matrix_world @ v.co for v in me.vertices]
                ev.to_mesh_clear()
                for r in obroty:
                    punkty.extend(r @ w for w in wsp)
    korzen.rotation_euler = stary
    return punkty


def _dodaj_rim_light():
    """Subtelny chłodny rim light (Painted PBR) z tyłu-prawej dla wyraźnej sylwetki w lochach i w nocy."""
    az, el = math.radians(-140.0), math.radians(32.0)
    od_swiatla = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    rim = bpy.data.lights.new('rim_light_aa', 'SUN')
    rim.color = scena.hex_na_rgb('#C9DCF5')
    rim.energy = 0.65
    obj = bpy.data.objects.new('rim_light_aa', rim)
    obj.rotation_euler = (-od_swiatla).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def zbuduj_z_meshy(args):
    preset = TIER_PRESETS[args.tier]
    frame_size = args.frame_size if args.frame_size > 0 else preset['frame_size']
    webp_q = args.webp_quality if args.webp_quality > 0 else preset['webp_quality']
    normal_q = args.normal_quality if args.normal_quality > 0 else preset['normal_quality']
    u = Ustawienia(
        klatka=frame_size,
        kierunki=(0, 2, 6) if args.szybko else (0, 1, 2, 3, 4, 5, 6, 7),
        webp_quality=webp_q,
        normal_quality=normal_q,
    )
    scena.wyczysc()
    scena.ustaw_scene(u)

    nowe_obj, _ = _importuj_plik(args.glb)
    arm = next((o for o in nowe_obj if o.type == 'ARMATURE'), None)
    wszystkie_meshe = [o for o in nowe_obj if o.type == 'MESH']
    if arm is not None:
        # Odfiltruj pomocnicze siatki kształtów kości tworzone przez importer glTF (np. Icosphere bez rodzica/ARMATURE)
        siatki = [
            o for o in wszystkie_meshe
            if o.parent == arm or any(m.type == 'ARMATURE' for m in o.modifiers)
        ]
        for smiec in wszystkie_meshe:
            if smiec not in siatki:
                bpy.data.objects.remove(smiec, do_unlink=True)
        if not siatki:
            siatki = [o for o in wszystkie_meshe if o.name in bpy.data.objects]
    else:
        siatki = wszystkie_meshe
    if not siatki:
        raise RuntimeError(f'Plik {args.glb} nie zawiera żadnej siatki (MESH).')

    # Utwórz wspólny korzeń (Empty) lub użyj armatury jako korzenia obrotu/skali
    if arm is not None:
        korzen = arm
    else:
        korzen = bpy.data.objects.new(f'{args.id}_root', None)
        bpy.context.scene.collection.objects.link(korzen)
        for s in siatki:
            if s.parent is None:
                s.parent = korzen

    normalizuj_postac(korzen, siatki, wys_docelowa=args.height, yaw_deg=args.yaw_deg)
    zastosuj_shader_aa(
        siatki,
        uzyj_ao=not args.no_ao,
        hue_shift=args.hue_shift,
        sat_mult=args.sat_mult,
        val_mult=args.val_mult,
        tint_hex=args.tint,
        tint_strength=args.tint_strength,
    )

    if args.fauna_preset and arm is None:
        arm, fauna_h = fauna_anim.zbuduj_rig_fauny(siatki, korzen, args.fauna_preset)
        korzen = arm
        klipy = fauna_anim.zbuduj_klipy_fauny(arm, fauna_h, args.fauna_preset)
        wszystkie_siatki = siatki
    else:
        bron_siatki = podepnij_bron(arm, args.weapon, args.weapon_glb)
        wszystkie_siatki = siatki + bron_siatki
        klipy = wczytaj_klipy(arm, args.clips_dir)

    # Kadr z supersamplingiem (~64% wysokości klatki, np. ~164px w 256px) oparty o stojący klip Idle
    wysokosc_render_px = max(args.target_height, int(round(frame_size * 0.64)))
    klip_bazowy = next((k for k in klipy if k.nazwa.lower().startswith('idle')), klipy[0])
    spoczynek = zbierz_punkty_wiele(korzen, arm, siatki, [klip_bazowy], replace(u, kierunki=(2,)))
    wszystkie = zbierz_punkty_wiele(korzen, arm, wszystkie_siatki, klipy, u)
    kadr = kamera.kadr_dla_wysokosci(spoczynek, wszystkie, u, wysokosc_render_px)
    # Zabezpieczenie dla długich zwierząt poziomych i długiej broni (włócznia, skrzydła, rogi):
    # nigdy nie przycinaj końcówek na krawędziach kadru (dodajemy 6% bezpiecznego marginesu)
    kadr_fit = kamera.dopasuj_kadr(wszystkie, u)
    skala_bezpieczna = kadr_fit.skala * 1.06
    if skala_bezpieczna > kadr.skala:
        kadr = kamera.Kadr(skala=skala_bezpieczna, srodek_y_ekranu=kadr_fit.srodek_y_ekranu)
    kamera.zbuduj_kamere(kadr, u)
    _dodaj_rim_light()

    meta = {'targetHeightPx': args.target_height}
    os.makedirs(args.out_dir, exist_ok=True)
    arkusze_json = []
    for klip in klipy:
        # sprite.wypal_arkusz obraca `arm` — jeśli brak armatury, przekaż `korzen`
        obiekt_obrotu = arm if arm is not None else korzen
        sprite.wypal_arkusz(obiekt_obrotu, args.id, klip, kadr, u, args.out_dir, meta)
        arkusze_json.append(os.path.join(args.out_dir, f'{args.id}__{klip.nazwa}.json'))

    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        podglad.contact_sheet(
            arkusze_json,
            args.target_height,
            os.path.join(args.preview_dir, 'contact_sheet.png'),
        )
        podglad.strona_html(
            args.out_dir,
            os.path.join(args.preview_dir, 'index.html'),
            skala_docelowa=args.target_height / float(frame_size),
        )

    print(f'[import_meshy] OK: wypalono {len(klipy)} klipów (Tier {args.tier}, {frame_size}px, WebP q={webp_q}/{normal_q}) dla "{args.id}" -> {args.out_dir}')
    return arkusze_json


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    args = _parsuj_arg(argv)
    zbuduj_z_meshy(args)


if __name__ == '__main__':
    main()
