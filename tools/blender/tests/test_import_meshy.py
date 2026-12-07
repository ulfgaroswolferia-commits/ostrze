"""Test integracyjny importera Meshy (tools/blender/import_meshy.py) w Blenderze 5.3.0 bez klucza API."""
import json
import os
import shutil
import tempfile
import unittest

import bpy

import import_meshy
from postacie.wspolne import scena


def _utworz_testowy_glb(sciezka_glb):
    """Buduje mały zrigowany .glb (siatka + armatura z Hips i RightHand + akcja Idle_Explore)."""
    scena.wyczysc()
    arm_data = bpy.data.armatures.new('Armature')
    arm = bpy.data.objects.new('Armature', arm_data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    hips = arm_data.edit_bones.new('mixamorig:Hips')
    hips.head = (0, 0, 0.9)
    hips.tail = (0, 0, 1.3)
    hand = arm_data.edit_bones.new('mixamorig:RightHand')
    hand.head = (0.35, 0, 1.1)
    hand.tail = (0.45, 0, 1.0)
    hand.parent = hips
    bpy.ops.object.mode_set(mode='OBJECT')

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.22, depth=1.6, location=(0, 0, 0.8))
    mesh = bpy.context.active_object
    mesh.name = 'HeroBody'
    mat = bpy.data.materials.new('HeroCloth')
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (0.22, 0.28, 0.19, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.2  # celowo błyszczący, aby sprawdzić zmatowienie AA
    mesh.data.materials.append(mat)
    mesh.parent = arm

    # 2-klatkowa akcja Idle_Explore
    arm.animation_data_create()
    akcja = bpy.data.actions.new('Idle_Explore')
    arm.animation_data.action = akcja
    pb_hips = arm.pose.bones['mixamorig:Hips']
    pb_hips.location = (0.0, 0.0, 0.0)
    pb_hips.keyframe_insert('location', frame=0)
    pb_hips.location = (0.2, 0.3, 0.02)
    pb_hips.keyframe_insert('location', frame=2)

    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    arm.select_set(True)
    mesh.select_set(True)
    bpy.ops.export_scene.gltf(filepath=sciezka_glb, export_format='GLB', use_selection=True)


class TestImportMeshy(unittest.TestCase):
    def test_import_shader_aa_bron_i_wypalenie(self):
        tmp = tempfile.mkdtemp(prefix='test_meshy_')
        try:
            glb = os.path.join(tmp, 'rigged.glb')
            out_dir = os.path.join(tmp, 'sprites')
            prev_dir = os.path.join(tmp, 'preview')
            _utworz_testowy_glb(glb)

            args = import_meshy._parsuj_arg([
                '--id', 'test_meshy',
                '--glb', glb,
                '--out-dir', out_dir,
                '--preview-dir', prev_dir,
                '--frame-size', '128',
                '--target-height', '64',
                '--weapon', 'sword',
                '--szybko',
            ])
            arkusze = import_meshy.zbuduj_z_meshy(args)
            self.assertGreaterEqual(len(arkusze), 1)

            js_path = arkusze[0]
            self.assertTrue(os.path.exists(js_path))
            self.assertTrue(os.path.exists(js_path[:-5] + '.webp'))
            self.assertTrue(os.path.exists(js_path[:-5] + '__normal.webp'))
            self.assertTrue(os.path.exists(os.path.join(prev_dir, 'contact_sheet.png')))
            self.assertTrue(os.path.exists(os.path.join(prev_dir, 'index.html')))

            with open(js_path, encoding='utf-8') as f:
                meta = json.load(f)
            self.assertEqual(meta['frameW'], 128)
            self.assertEqual(meta['directions'], [0, 2, 6])
            self.assertEqual(meta['targetHeightPx'], 64)

            # Sprawdź, czy shader AA zmatowił Roughness i dodał Ambient Occlusion
            mat = bpy.data.materials.get('HeroCloth')
            self.assertIsNotNone(mat)
            types = {n.type for n in mat.node_tree.nodes}
            self.assertIn('AMBIENT_OCCLUSION', types)
            bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            self.assertGreaterEqual(bsdf.inputs['Roughness'].default_value, 0.65)
            # Sprawdź, czy broń została podpięta do kości dłoni
            bron = bpy.data.objects.get('bron_sword')
            self.assertIsNotNone(bron)
            self.assertEqual(bron.parent_type, 'BONE')
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    unittest.main()
