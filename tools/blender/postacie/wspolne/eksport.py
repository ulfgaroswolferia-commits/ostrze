"""Eksport .glb: siatka + rig + wszystkie akcje, materiały uproszczone do koloru bazowego."""
import bpy

from .material import material_prosty


def eksportuj_glb(arm, siatka, kolory, sciezka):
    """kolory: nazwa slotu -> hex. Eksport na kopii siatki, oryginał bez zmian."""
    nazwa_siatki = siatka.name
    siatka.name = nazwa_siatki + '_oryginal'          # kopia w .glb ma nosić oryginalną nazwę
    kopia = siatka.copy()
    kopia.data = siatka.data.copy()
    kopia.name = nazwa_siatki
    bpy.context.scene.collection.objects.link(kopia)
    for i, slot in enumerate(kopia.material_slots):
        nazwa = slot.material.name if slot.material else 'futro'
        kopia.data.materials[i] = material_prosty(f'{nazwa}_glb', kolory.get(nazwa, '#808080'))
    ad = arm.animation_data
    aktywna = ad.action if ad else None
    if ad:
        ad.action = None
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    arm.select_set(True)
    kopia.select_set(True)
    try:
        bpy.ops.export_scene.gltf(filepath=sciezka, export_format='GLB', use_selection=True,
                                  export_animation_mode='ACTIONS', export_apply=False)
    finally:
        if ad:
            ad.action = aktywna
        dane = kopia.data
        bpy.data.objects.remove(kopia)
        bpy.data.meshes.remove(dane)
        siatka.name = nazwa_siatki
