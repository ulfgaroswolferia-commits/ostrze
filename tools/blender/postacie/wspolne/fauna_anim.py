"""Proceduralny rig analityczny (bez Bone Heat) i klipy animacji dla 3D fauny z Meshy (Tier C).

Obsługiwane presety (`--fauna-preset`):
- `crow`    (`kruk_ostrze`):  Idle_Perch, Takeoff, Fly_Away
- `rat`     (`szczur_lochy`): Idle_Sniff, Scurry_Run
- `chicken` (`kura_wies`):    Idle_Peck, Walk_Scratch, Scatter_Flap
- `deer`    (`jelonek_las`):  Idle_Graze, Alert_HeadUp, Bound_Flee
"""
import math
from dataclasses import dataclass

import bpy
from mathutils import Vector


@dataclass
class KlipFauny:
    nazwa: str
    klatki: int
    petla: bool


def _smoothstep(edge0, edge1, x):
    if edge1 == edge0:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def _granice_swiat(siatki):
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


def zbuduj_rig_fauny(siatki, korzen, preset):
    """Tworzy lekką armaturę (body, head, tail + opcjonalnie wing_L/wing_R) z analitycznymi wagami."""
    mins, maxs = _granice_swiat(siatki)
    size = maxs - mins
    cx = 0.5 * (mins.x + maxs.x)
    cy = 0.5 * (mins.y + maxs.y)
    h = max(1e-4, size.z)
    ly = max(1e-4, size.y)
    lx = max(1e-4, size.x)

    arm_data = bpy.data.armatures.new(f'fauna_rig_{preset}')
    arm = bpy.data.objects.new(f'fauna_rig_{preset}', arm_data)
    arm.rotation_mode = 'XYZ'
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')

    eb = arm_data.edit_bones
    is_bird = preset in ('crow', 'chicken')

    # 1. Body (root pivot near lower-mid center of mass)
    b_body = eb.new('body')
    b_body.head = Vector((cx, cy, mins.z + h * (0.28 if is_bird else 0.35)))
    b_body.tail = Vector((cx, cy - ly * 0.15, mins.z + h * (0.58 if is_bird else 0.55)))

    # 2. Head / Neck (front is -Y in Blender Ostrze convention)
    b_head = eb.new('head')
    b_head.parent = b_body
    head_z = mins.z + h * (0.62 if preset == 'deer' else (0.56 if is_bird else 0.42))
    b_head.head = Vector((cx, mins.y + ly * 0.34, head_z))
    b_head.tail = Vector((cx, mins.y + ly * 0.08, mins.z + h * 0.88))

    # 3. Tail (rear is +Y)
    b_tail = eb.new('tail')
    b_tail.parent = b_body
    tail_z = mins.z + h * (0.34 if is_bird else 0.42)
    b_tail.head = Vector((cx, maxs.y - ly * 0.32, tail_z))
    b_tail.tail = Vector((cx, maxs.y - ly * 0.05, tail_z - h * 0.08))

    # 4. Wings for birds (crow / chicken)
    if is_bird:
        for side, sign in (('wing_L', 1.0), ('wing_R', -1.0)):
            bw = eb.new(side)
            bw.parent = b_body
            bw.head = Vector((cx + sign * lx * 0.16, cy - ly * 0.04, mins.z + h * 0.54))
            bw.tail = Vector((cx + sign * lx * 0.48, cy + ly * 0.12, mins.z + h * 0.42))

    bpy.ops.object.mode_set(mode='OBJECT')

    # Switch pose bones to XYZ Euler for clean keyframing
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'

    # Bake current world transform of meshes onto mesh data and parent cleanly to arm
    for s in siatki:
        mw = s.matrix_world.copy()
        s.parent = None
        s.matrix_world = mw
        s.parent = arm
        s.matrix_parent_inverse = arm.matrix_world.inverted()

        # Assign smooth analytical vertex weights (never fails on non-manifold Meshy meshes)
        vgroups = {name: s.vertex_groups.new(name=name) for name in arm.data.bones.keys()}
        for v in s.data.vertices:
            p = mw @ v.co
            ny = (p.y - mins.y) / ly  # 0 = front (-Y), 1 = back (+Y)
            nz = (p.z - mins.z) / h   # 0 = feet, 1 = top
            nx = (p.x - cx) / max(1e-4, 0.5 * lx)  # -1 = right (-X), +1 = left (+X)

            if preset == 'deer':
                w_head = _smoothstep(0.46, 0.22, ny) * _smoothstep(0.46, 0.66, nz)
                w_tail = _smoothstep(0.74, 0.94, ny) * _smoothstep(0.35, 0.55, nz)
            elif preset == 'rat':
                w_head = _smoothstep(0.38, 0.14, ny) * _smoothstep(0.18, 0.42, nz)
                w_tail = _smoothstep(0.62, 0.80, ny)
            else:  # crow / chicken
                w_head = _smoothstep(0.44, 0.20, ny) * _smoothstep(0.50, 0.74, nz)
                w_tail = _smoothstep(0.64, 0.88, ny) * _smoothstep(0.10, 0.40, nz)

            w_wl = 0.0
            w_wr = 0.0
            if is_bird:
                mid_z = _smoothstep(0.22, 0.42, nz) * _smoothstep(0.84, 0.62, nz)
                mid_y = _smoothstep(0.16, 0.34, ny) * _smoothstep(0.86, 0.66, ny)
                wing_mask = mid_z * mid_y
                w_wl = wing_mask * _smoothstep(0.22, 0.62, nx)
                w_wr = wing_mask * _smoothstep(0.22, 0.62, -nx)

            w_other = w_head + w_tail + w_wl + w_wr
            if w_other > 0.92:
                scale = 0.92 / w_other
                w_head *= scale
                w_tail *= scale
                w_wl *= scale
                w_wr *= scale
                w_body = 0.08
            else:
                w_body = 1.0 - w_other

            vgroups['body'].add([v.index], w_body, 'REPLACE')
            if w_head > 1e-4:
                vgroups['head'].add([v.index], w_head, 'REPLACE')
            if w_tail > 1e-4:
                vgroups['tail'].add([v.index], w_tail, 'REPLACE')
            if is_bird:
                if w_wl > 1e-4:
                    vgroups['wing_L'].add([v.index], w_wl, 'REPLACE')
                if w_wr > 1e-4:
                    vgroups['wing_R'].add([v.index], w_wr, 'REPLACE')

        mod = s.modifiers.new(name='FaunaArmature', type='ARMATURE')
        mod.object = arm

    # Remove the unused empty root
    if korzen is not None and korzen != arm and korzen.name in bpy.data.objects:
        bpy.data.objects.remove(korzen, do_unlink=True)

    return arm, h


def _key_bone(pb, frame, loc=None, rot_deg=None, scale=None):
    if loc is not None:
        pb.location = loc
        pb.keyframe_insert(data_path='location', frame=frame)
    if rot_deg is not None:
        pb.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        pb.keyframe_insert(data_path='rotation_euler', frame=frame)
    if scale is not None:
        pb.scale = scale
        pb.keyframe_insert(data_path='scale', frame=frame)


def _stworz_klip(arm, nazwa, klatki, petla, funkcja_klatki):
    if arm.animation_data is None:
        arm.animation_data_create()
    akcja = bpy.data.actions.new(nazwa)
    arm.animation_data.action = akcja
    if hasattr(arm.animation_data, 'action_slot') and akcja.slots:
        arm.animation_data.action_slot = akcja.slots[0]

    # Reset all pose bones before keying
    for pb in arm.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)

    for i in range(klatki):
        t = (i / float(klatki)) if petla else (i / float(max(1, klatki - 1)))
        funkcja_klatki(arm.pose.bones, i, t)

    akcja['klatki'] = klatki
    akcja['petla'] = petla
    akcja.use_fake_user = True
    return KlipFauny(nazwa=nazwa, klatki=klatki, petla=petla)


def zbuduj_klipy_fauny(arm, h, preset):
    """Generuje komplet klipów dla danego presetu fauny i zwraca listę KlipFauny."""
    klipy = []

    if preset == 'crow':
        def idle_perch(bones, f, t):
            s = math.sin(2.0 * math.pi * t)
            s2 = math.sin(4.0 * math.pi * t)
            # Subtle breathing + alert head look side-to-side
            _key_bone(bones['body'], f, loc=(0, 0, 0.012 * h * s), rot_deg=(2.5 * s, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(-4.0 * s2, 5.0 * s, 18.0 * math.sin(2.0 * math.pi * t)))
            _key_bone(bones['tail'], f, rot_deg=(-5.0 * s, 0, 0))
            _key_bone(bones['wing_L'], f, rot_deg=(0, 2.0 * abs(s), 0))
            _key_bone(bones['wing_R'], f, rot_deg=(0, -2.0 * abs(s), 0))

        def takeoff(bones, f, t):
            # Crouch (0..0.3) -> explosive leap + wing flare (0.3..1.0)
            if t < 0.3:
                u = t / 0.3
                dz = -0.10 * h * math.sin(math.pi * 0.5 * u)
                pitch = 16.0 * u
                wing = 14.0 * u
            else:
                u = (t - 0.3) / 0.7
                dz = (-0.10 + 0.52 * u) * h
                pitch = 16.0 - 38.0 * u
                wing = 14.0 + 48.0 * math.sin(math.pi * min(1.0, u * 1.25))
            _key_bone(bones['body'], f, loc=(0, 0, dz), rot_deg=(pitch, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(-pitch * 0.5, 0, 0))
            _key_bone(bones['tail'], f, rot_deg=(12.0 * t, 0, 0))
            _key_bone(bones['wing_L'], f, rot_deg=(8.0 * t, -wing, 12.0 * t), scale=(1.0 + 0.32 * t, 1.0, 1.0))
            _key_bone(bones['wing_R'], f, rot_deg=(8.0 * t, wing, -12.0 * t), scale=(1.0 + 0.32 * t, 1.0, 1.0))

        def fly_away(bones, f, t):
            flap = math.sin(2.0 * math.pi * t)
            lift = -math.cos(2.0 * math.pi * t)
            _key_bone(bones['body'], f, loc=(0, 0, (0.28 + 0.14 * lift) * h), rot_deg=(-18.0 + 8.0 * flap, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(12.0 - 4.0 * flap, 0, 0))
            _key_bone(bones['tail'], f, rot_deg=(8.0 - 10.0 * flap, 0, 0))
            _key_bone(bones['wing_L'], f, rot_deg=(10.0, -28.0 + 42.0 * flap, 15.0), scale=(1.34, 1.0, 1.0))
            _key_bone(bones['wing_R'], f, rot_deg=(10.0, 28.0 - 42.0 * flap, -15.0), scale=(1.34, 1.0, 1.0))

        klipy.append(_stworz_klip(arm, 'Idle_Perch', 16, True, idle_perch))
        klipy.append(_stworz_klip(arm, 'Takeoff', 10, False, takeoff))
        klipy.append(_stworz_klip(arm, 'Fly_Away', 12, True, fly_away))

    elif preset == 'rat':
        def idle_sniff(bones, f, t):
            s = math.sin(2.0 * math.pi * t)
            twitch = math.sin(6.0 * math.pi * t)
            _key_bone(bones['body'], f, loc=(0, 0, 0.015 * h * s), rot_deg=(2.0 * s, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(-8.0 - 6.0 * twitch, 0, 12.0 * s))
            _key_bone(bones['tail'], f, rot_deg=(0, 0, 14.0 * s))

        def scurry_run(bones, f, t):
            s = math.sin(2.0 * math.pi * t)
            hop = abs(math.sin(2.0 * math.pi * t))
            _key_bone(bones['body'], f, loc=(0, 0, 0.08 * h * hop), rot_deg=(9.0 * s, 5.0 * s, 6.0 * s))
            _key_bone(bones['head'], f, rot_deg=(-7.0 * s, 0, -8.0 * s))
            _key_bone(bones['tail'], f, rot_deg=(6.0 * hop, 0, 24.0 * s))

        klipy.append(_stworz_klip(arm, 'Idle_Sniff', 14, True, idle_sniff))
        klipy.append(_stworz_klip(arm, 'Scurry_Run', 10, True, scurry_run))

    elif preset == 'chicken':
        def idle_peck(bones, f, t):
            # Sharp peck dip around t=0.45..0.65
            peck = math.exp(-((t - 0.52) / 0.11) ** 2)
            breath = math.sin(2.0 * math.pi * t)
            _key_bone(bones['body'], f, loc=(0, 0, -0.04 * h * peck + 0.01 * h * breath), rot_deg=(20.0 * peck, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(34.0 * peck - 4.0 * breath, 0, 10.0 * breath * (1.0 - peck)))
            _key_bone(bones['tail'], f, rot_deg=(-12.0 * peck + 4.0 * breath, 0, 0))
            _key_bone(bones['wing_L'], f, rot_deg=(0, 3.0 * peck, 0))
            _key_bone(bones['wing_R'], f, rot_deg=(0, -3.0 * peck, 0))

        def walk_scratch(bones, f, t):
            s = math.sin(2.0 * math.pi * t)
            bob = abs(math.sin(2.0 * math.pi * t))
            _key_bone(bones['body'], f, loc=(0, 0, 0.04 * h * bob), rot_deg=(5.0 * bob, 8.0 * s, 5.0 * s))
            _key_bone(bones['head'], f, rot_deg=(-10.0 * math.sin(4.0 * math.pi * t), 0, -6.0 * s))
            _key_bone(bones['tail'], f, rot_deg=(6.0 * bob, 0, -10.0 * s))
            _key_bone(bones['wing_L'], f, rot_deg=(0, -6.0 * bob, 0))
            _key_bone(bones['wing_R'], f, rot_deg=(0, 6.0 * bob, 0))

        def scatter_flap(bones, f, t):
            flap = math.sin(2.0 * math.pi * t)
            hop = abs(math.sin(2.0 * math.pi * t))
            _key_bone(bones['body'], f, loc=(0, 0, 0.18 * h * hop), rot_deg=(-10.0 + 10.0 * flap, 10.0 * flap, 0))
            _key_bone(bones['head'], f, rot_deg=(-14.0, 0, 12.0 * flap))
            _key_bone(bones['tail'], f, rot_deg=(-16.0 * hop, 0, 0))
            _key_bone(bones['wing_L'], f, rot_deg=(6.0, -34.0 + 30.0 * flap, 12.0), scale=(1.22, 1.0, 1.0))
            _key_bone(bones['wing_R'], f, rot_deg=(6.0, 34.0 - 30.0 * flap, -12.0), scale=(1.22, 1.0, 1.0))

        klipy.append(_stworz_klip(arm, 'Idle_Peck', 18, True, idle_peck))
        klipy.append(_stworz_klip(arm, 'Walk_Scratch', 14, True, walk_scratch))
        klipy.append(_stworz_klip(arm, 'Scatter_Flap', 10, True, scatter_flap))

    elif preset == 'deer':
        def idle_graze(bones, f, t):
            dip = 0.5 - 0.5 * math.cos(2.0 * math.pi * t)
            chew = math.sin(6.0 * math.pi * t)
            _key_bone(bones['body'], f, loc=(0, 0, -0.025 * h * dip), rot_deg=(7.0 * dip, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(36.0 * dip + 3.0 * chew, 0, 6.0 * math.sin(2.0 * math.pi * t)))
            _key_bone(bones['tail'], f, rot_deg=(-4.0 * dip, 0, 8.0 * math.sin(4.0 * math.pi * t)))

        def alert_headup(bones, f, t):
            snap = _smoothstep(0.0, 0.45, t)
            _key_bone(bones['body'], f, loc=(0, 0, 0.03 * h * snap), rot_deg=(-6.0 * snap, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(24.0 * (1.0 - snap) - 10.0 * snap, 0, 14.0 * snap))
            _key_bone(bones['tail'], f, rot_deg=(-18.0 * snap, 0, 0))

        def bound_flee(bones, f, t):
            arc = math.sin(math.pi * t)
            pitch = math.cos(2.0 * math.pi * t)
            _key_bone(bones['body'], f, loc=(0, 0, 0.18 * h * arc), rot_deg=(-14.0 * pitch, 0, 0))
            _key_bone(bones['head'], f, rot_deg=(10.0 * pitch - 6.0, 0, 0))
            _key_bone(bones['tail'], f, rot_deg=(-20.0 - 10.0 * arc, 0, 0))

        klipy.append(_stworz_klip(arm, 'Idle_Graze', 20, True, idle_graze))
        klipy.append(_stworz_klip(arm, 'Alert_HeadUp', 14, False, alert_headup))
        klipy.append(_stworz_klip(arm, 'Bound_Flee', 12, True, bound_flee))

    else:
        raise ValueError(f'Nieznany preset fauny: {preset}')

    return klipy
